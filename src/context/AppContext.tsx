import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  University,
  Campus,
  CanteenArea,
  Stall,
  Dish,
  Review,
  ReviewReply,
  User,
  TasteProfile,
  InviteCode,
  DishSubmission,
  ReportItem,
  DiningRecord,
  AreaCategory,
  UserRole
} from '../types';
import {
  UNIVERSITIES_DATA,
  MOCK_STALLS,
  MOCK_REVIEWS,
  CURRENT_USER,
  MOCK_DINING_HISTORY,
  INITIAL_INVITE_CODES,
  INITIAL_SUBMISSIONS,
  INITIAL_REPORTS,
} from '../mock/data';
import { getCampusStalls } from '../services/campusData';
import { getUniversities } from '../services/universities';
import { getUserSession, logoutUser, registerUser } from '../services/auth';
import { getReviews, createReview, createReply, setVote, createReport, getReports, decideReport, createSubmission, getSubmissions, decideSubmission } from '../services/community';
import { saveTasteProfile, saveFavorite, getDiningHistory, saveDiningRecord } from '../services/profile';

interface AppContextType {
  // Universities & Location hierarchy
  universities: University[];
  selectedUniversity: University;
  selectedCampus: Campus | null;
  selectedArea: CanteenArea | null;
  selectedCategory: AreaCategory | 'all';
  setUniversity: (univId: string) => void;
  setCampus: (campusId: string) => void;
  setArea: (areaId: string | null) => void;
  setSelectedCategory: (cat: AreaCategory | 'all') => void;
  refreshUniversities: () => Promise<void>;

  // Stalls & Dishes
  stalls: Stall[];
  stallsReady: boolean;
  stallsError: boolean;
  filteredStalls: Stall[];
  selectedStall: Stall | null;
  setSelectedStall: (stall: Stall | null) => void;

  // Reviews
  reviews: Review[];
  addReview: (review: Omit<Review, 'id' | 'createdAt' | 'upvotes' | 'downvotes' | 'replies' | 'status'>) => Promise<boolean>;
  addReviewReply: (reviewId: string, content: string) => Promise<boolean>;
  toggleUpvote: (reviewId: string) => void;
  toggleDownvote: (reviewId: string) => void;
  toggleFavoriteReview: (reviewId: string) => void;
  reportReview: (reviewId: string, reason: ReportItem['reason'], description: string) => Promise<boolean>;

  // Auth & User Profile
  currentUser: User | null;
  isLoggedIn: boolean;
  login: (user: User) => void;
  logout: () => void;
  registerWithInvite: (
    code: string,
    name: string,
    role: UserRole,
    studentId: string,
    department: string,
    profile: TasteProfile,
    password: string
  ) => Promise<{ success: boolean; message: string }>;
  updateTasteProfile: (profile: TasteProfile) => Promise<boolean>;
  toggleFavoriteStall: (stallId: string) => void;
  toggleFavoriteDish: (dishId: string) => void;
  toggleFavoriteCanteen: (canteenId: string) => void;

  // Dining History
  diningHistory: DiningRecord[];
  addDiningRecord: (record: Omit<DiningRecord, 'id'>) => Promise<boolean>;

  // Admin & Crowdsource
  inviteCodes: InviteCode[];
  generateInviteCodes: (universityName: string, canteenName: string, prefix: string, count: number) => string[];
  submissions: DishSubmission[];
  submitDish: (data: Omit<DishSubmission, 'id' | 'submittedAt' | 'status'>) => Promise<boolean>;
  auditSubmission: (id: string, status: 'approved' | 'rejected') => void;
  reports: ReportItem[];
  resolveReport: (reportId: string, action: 'delete_review' | 'dismiss') => void;

  // Modals & UI States
  isAuthModalOpen: boolean;
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  authModalMode: 'login' | 'register';
  isAdminModalOpen: boolean;
  setIsAdminModalOpen: (open: boolean) => void;
  isAdminAuthenticated: boolean;
  setIsAdminAuthenticated: (authenticated: boolean) => void;
  isContributeModalOpen: boolean;
  setIsContributeModalOpen: (open: boolean) => void;
  shareModalReview: Review | null;
  setShareModalReview: (rev: Review | null) => void;
  toast: { text: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation & Location
  const [universities, setUniversities] = useState<University[]>(UNIVERSITIES_DATA);
  const [selectedUnivId, setSelectedUnivId] = useState<string>('shnu');
  const [selectedCampusId, setSelectedCampusId] = useState<string>('shnu-fengxian');
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>('area-dining');
  const [selectedCategory, setSelectedCategory] = useState<AreaCategory | 'all'>('all');

  // Stalls & reviews
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [stallsReady, setStallsReady] = useState(false);
  const [stallsError, setStallsError] = useState(false);
  const [selectedStall, setSelectedStall] = useState<Stall | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);

  // User & Auth
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [diningHistory, setDiningHistory] = useState<DiningRecord[]>([]);

  // Admin & Invites & Reports
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>(INITIAL_INVITE_CODES);
  const [submissions, setSubmissions] = useState<DishSubmission[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);

  const activeUserId = useRef<string | null>(null);
  activeUserId.current = currentUser?.id || null;

  // UI Modals
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [shareModalReview, setShareModalReview] = useState<Review | null>(null);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const refreshUniversities = async () => {
    try {
      const list = await getUniversities();
      if (Array.isArray(list) && list.length > 0) {
        setUniversities(list);
      }
    } catch {
      // Keep fallback UNIVERSITIES_DATA if request fails.
    }
  };

  useEffect(() => {
    void refreshUniversities();
    const handleUniversitiesUpdated = () => { void refreshUniversities(); };
    window.addEventListener('chisha:universities-updated', handleUniversitiesUpdated);
    return () => { window.removeEventListener('chisha:universities-updated', handleUniversitiesUpdated); };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedCampusId) {
      setStalls([]);
      setStallsReady(false);
      setStallsError(false);
      return () => { active = false; };
    }
    setStallsReady(false);
    setStallsError(false);
    const loadStalls = () => getCampusStalls(selectedCampusId).then((campusStalls) => {
      if (active) { setStalls(campusStalls); setStallsReady(true); setStallsError(false); }
    }).catch(() => {
      if (active) { showToast('窗口菜单暂时无法加载', 'error'); setStallsReady(false); setStallsError(true); }
    });
    loadStalls();
    window.addEventListener('chisha:catalog-updated', loadStalls);
    return () => { active = false; window.removeEventListener('chisha:catalog-updated', loadStalls); };
  }, [selectedCampusId]);

  useEffect(() => {
    let active = true;
    getUserSession().then((session) => {
      if (active && session.authenticated && session.user) {
        setCurrentUser(session.user);
        setIsLoggedIn(true);
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  useEffect(() => {
    let active = true;
    setReviews([]);
    if (!selectedCampusId) return () => { active = false; };
    getReviews(selectedCampusId).then(rows => { if (active) setReviews(rows); })
      .catch(() => { if (active) showToast('评价暂时无法加载，请稍后重试', 'error'); });
    return () => { active = false; };
  }, [selectedCampusId, currentUser?.id]);

  useEffect(() => {
    let active = true;
    setDiningHistory([]);
    if (currentUser) getDiningHistory().then(rows => { if (active) setDiningHistory(rows); }).catch(() => {
      if (active) showToast('就餐记录暂时无法加载', 'error');
    });
    return () => { active = false; };
  }, [currentUser?.id]);

  useEffect(() => {
    let active = true;
    setReports([]); setSubmissions([]);
    if (isAdminAuthenticated) Promise.all([getReports(), getSubmissions()]).then(([reports, submissions]) => {
      if (active) { setReports(reports); setSubmissions(submissions); }
    }).catch(() => { if (active) showToast('审核队列暂时无法加载', 'error'); });
    return () => { active = false; };
  }, [isAdminAuthenticated]);

  async function remote<T>(operation: () => Promise<T>, success?: string): Promise<T | null> {
    try {
      const result = await operation();
      if (success) showToast(success, 'success');
      return result;
    } catch (error) {
      showToast(error instanceof Error ? error.message : '保存失败，请稍后重试', 'error');
      return null;
    }
  }
  function ensureUser() {
    if (currentUser) return true;
    openAuthModal('login');
    return false;
  }
  const catalogChanged = () => window.dispatchEvent(new Event('chisha:catalog-updated'));

  const selectedUniversity = universities.find((u) => u.id === selectedUnivId) || universities[0];
  const selectedCampus =
    selectedUniversity.campuses.find((c) => c.id === selectedCampusId) || selectedUniversity.campuses[0] || null;
  const selectedArea = selectedCampus?.canteenAreas.find((a) => a.id === selectedAreaId) || null;

  // Filter stalls based on current university, campus, area, category
  const filteredStalls = stalls.filter((stall) => {
    if (!selectedCampus) return false;
    if (stall.universityId !== selectedUniversity.id) return false;
    if (stall.campusId !== selectedCampus.id) return false;
    if (selectedAreaId === 'area-dining' && !['area-hetang', 'area-ziteng', 'area-jingui', 'area-yulan', 'area-shida-xiaochu'].includes(stall.areaId)) return false;
    if (selectedAreaId && selectedAreaId !== 'area-dining' && stall.areaId !== selectedAreaId) return false;
    if (selectedCategory !== 'all' && stall.category !== selectedCategory) return false;
    return true;
  });

  const setUniversity = (univId: string) => {
    setSelectedUnivId(univId);
    setSelectedStall(null);
    const univ = universities.find((u) => u.id === univId);
    if (univ && univ.campuses.length > 0) {
      setSelectedCampusId(univ.campuses[0].id);
      if (univ.campuses[0].canteenAreas.length > 0) {
        setSelectedAreaId(univ.campuses[0].canteenAreas[0].id);
      } else {
        setSelectedAreaId(null);
      }
    } else {
      setSelectedCampusId('');
      setSelectedAreaId(null);
    }
  };

  const setCampus = (campusId: string) => {
    setSelectedCampusId(campusId);
    setSelectedStall(null);
    const campus = selectedUniversity.campuses.find((c) => c.id === campusId);
    if (campus && campus.canteenAreas.length > 0) {
      setSelectedAreaId(campus.canteenAreas[0].id);
    } else {
      setSelectedAreaId(null);
    }
  };

  const setArea = (areaId: string | null) => {
    setSelectedAreaId(areaId);
  };

  // Community changes are only shown after the server confirms persistence.
  const addReview = async (input: Omit<Review, 'id' | 'createdAt' | 'upvotes' | 'downvotes' | 'replies' | 'status'>) => {
    if (!ensureUser()) return false;
    const actor = activeUserId.current;
    const result = await remote(() => createReview(input), '评价已保存');
    if (!result || actor !== activeUserId.current) return false;
    setReviews(prev => [result, ...prev]); catalogChanged();
    return true;
  };
  const addReviewReply = async (id: string, content: string) => {
    if (!ensureUser()) return false;
    const actor = activeUserId.current;
    const result = await remote(() => createReply(id, content), '回复已保存');
    if (!result || actor !== activeUserId.current) return false;
    setReviews(prev => prev.map(r => r.id === id ? { ...r, replies: [...r.replies, result] } : r));
    return true;
  };
  const vote = async (id: string, direction: 'up' | 'down') => {
    if (!ensureUser()) return;
    const actor = activeUserId.current;
    const review = reviews.find(r => r.id === id);
    const clear = direction === 'up' ? review?.isUserUpvoted : review?.isUserDownvoted;
    const result = await remote(() => setVote(id, clear ? null : direction));
    if (result && actor === activeUserId.current) setReviews(prev => prev.map(r => r.id === id ? result : r));
  };
  const toggleUpvote = (id: string) => { void vote(id, 'up'); };
  const toggleDownvote = (id: string) => { void vote(id, 'down'); };
  const toggleFavoriteReview = async (id: string) => {
    if (!ensureUser()) return;
    const actor = activeUserId.current;
    const favorite = !reviews.find(r => r.id === id)?.isFavorited;
    const result = await remote(() => saveFavorite('review', id, favorite), favorite ? '已收藏评价' : '已取消收藏');
    if (result && actor === activeUserId.current) {
      setCurrentUser(prev => prev ? { ...prev, favorites: result } : prev);
      setReviews(prev => prev.map(r => r.id === id ? { ...r, isFavorited: favorite } : r));
    }
  };
  const reportReview = async (id: string, reason: ReportItem['reason'], description: string) => {
    if (!ensureUser()) return false;
    const actor = activeUserId.current;
    const result = await remote(() => createReport(id, reason, description), '举报已受理，等待核查');
    if (!result || actor !== activeUserId.current) return false;
    setReviews(prev => prev.map(r => r.id === id ? { ...r, isReported: true } : r));
    return true;
  };

  // Auth & Profile
  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  const login = (user: User) => {
    setCurrentUser(user);
    setIsLoggedIn(true);
    closeAuthModal();
    showToast(`欢迎回来，${user.name}！`, 'success');
  };

  const logout = () => {
    logoutUser().catch(() => undefined);
    setCurrentUser(null);
    setIsLoggedIn(false);
    showToast('已安全退出登录', 'info');
  };

  const registerWithInvite = (
    code: string,
    name: string,
    role: UserRole,
    studentId: string,
    department: string,
    profile: TasteProfile,
    password: string
  ) => {
    return registerUser({ inviteCode: code, name, studentId, department, tasteProfile: profile, password })
      .then((result) => {
        if (!result.authenticated || !result.user) return { success: false, message: '注册未完成，请检查邀请码或稍后重试。' };
        setCurrentUser(result.user);
        setIsLoggedIn(true);
        closeAuthModal();
        showToast(`注册成功，欢迎加入吃啥，${result.user.name}！`, 'success');
        return { success: true, message: '注册成功' };
      })
      .catch((error) => ({ success: false, message: error instanceof Error ? error.message : '注册失败，请稍后重试。' }));
  };

  const updateTasteProfile = async (profile: TasteProfile) => {
    if (!ensureUser()) return false;
    const actor = activeUserId.current;
    const result = await remote(() => saveTasteProfile(profile), '个人偏好已保存到账号');
    if (!result || actor !== activeUserId.current) return false;
    setCurrentUser(prev => prev ? { ...prev, tasteProfile: result.tasteProfile || profile } : prev);
    return true;
  };
  const favorite = async (kind: 'stall' | 'dish' | 'canteen', id: string) => {
    if (!currentUser) { openAuthModal('login'); return; }
    const actor = activeUserId.current;
    const key = kind === 'stall' ? 'stallIds' : kind === 'dish' ? 'dishIds' : 'canteenIds';
    const enabled = !(currentUser.favorites[key] ?? []).includes(id);
    const result = await remote(() => saveFavorite(kind, id, enabled), enabled ? '已保存收藏' : '已取消收藏');
    if (result && actor === activeUserId.current) setCurrentUser(prev => prev ? { ...prev, favorites: result } : prev);
  };
  const toggleFavoriteStall = (id: string) => { void favorite('stall', id); };
  const toggleFavoriteDish = (id: string) => { void favorite('dish', id); };
  const toggleFavoriteCanteen = (id: string) => { void favorite('canteen', id); };
  const addDiningRecord = async (input: Omit<DiningRecord, 'id'>) => {
    if (!ensureUser()) return false;
    const actor = activeUserId.current;
    const result = await remote(() => saveDiningRecord(input), '已保存这次就餐记录');
    if (!result || actor !== activeUserId.current) return false;
    setDiningHistory(prev => [result, ...prev]);
    return true;
  };

  // Admin Actions
  const generateInviteCodes = (
    universityName: string,
    canteenName: string,
    prefix: string,
    count: number
  ): string[] => {
    const generated: InviteCode[] = [];
    const dateStr = new Date().toISOString().split('T')[0];
    const generatedCodes: string[] = [];

    for (let i = 0; i < count; i++) {
      const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
      const code = `${prefix}-${randomHex}`;
      generatedCodes.push(code);
      generated.push({
        id: `inv-${Date.now()}-${i}`,
        code,
        university: universityName,
        campus: selectedCampus?.name || '',
        canteen: canteenName,
        issuedDate: dateStr,
        isUsed: false,
        status: 'active',
      });
    }

    setInviteCodes((prev) => [...generated, ...prev]);
    showToast(`成功批量生成 ${count} 个合规内测邀请码！`, 'success');
    return generatedCodes;
  };

  const submitDish = async (input: Omit<DishSubmission, 'id' | 'submittedAt' | 'status'>) => {
    if (!ensureUser()) return false;
    const result = await remote(() => createSubmission(input), '投稿已保存，等待管理员审核');
    if (!result) return false;
    setIsContributeModalOpen(false);
    return true;
  };
  const auditSubmission = async (id: string, status: 'approved' | 'rejected') => {
    const result = await remote(() => decideSubmission(id, status), '审核结果已保存');
    if (result) { setSubmissions(prev => prev.map(s => s.id === id ? result : s)); catalogChanged(); }
  };
  const resolveReport = async (id: string, action: 'delete_review' | 'dismiss') => {
    const notes = window.prompt('请填写本次处置的核查依据：');
    if (!notes?.trim()) return;
    const result = await remote(() => decideReport(id, action, notes), '处置结果已保存');
    if (!result) return;
    setReports(prev => prev.map(r => r.id === id ? result : r));
    if (action === 'delete_review') {
      setReviews(prev => prev.filter(r => r.id !== result.reviewId)); catalogChanged();
    }
  };

  return (
    <AppContext.Provider
      value={{
        universities,
        selectedUniversity,
        selectedCampus,
        selectedArea,
        selectedCategory,
        setUniversity,
        setCampus,
        setArea,
        setSelectedCategory,
        refreshUniversities,
        stalls,
        stallsReady,
        stallsError,
        filteredStalls,
        selectedStall,
        setSelectedStall,
        reviews,
        addReview,
        addReviewReply,
        toggleUpvote,
        toggleDownvote,
        toggleFavoriteReview,
        reportReview,
        currentUser,
        isLoggedIn,
        login,
        logout,
        registerWithInvite,
        updateTasteProfile,
        toggleFavoriteStall,
        toggleFavoriteDish,
        toggleFavoriteCanteen,
        diningHistory,
        addDiningRecord,
        inviteCodes,
        generateInviteCodes,
        submissions,
        submitDish,
        auditSubmission,
        reports,
        resolveReport,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        authModalMode,
        isAdminModalOpen,
        setIsAdminModalOpen,
        isAdminAuthenticated,
        setIsAdminAuthenticated,
        isContributeModalOpen,
        setIsContributeModalOpen,
        shareModalReview,
        setShareModalReview,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
