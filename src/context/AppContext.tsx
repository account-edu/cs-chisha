import React, { createContext, useContext, useState, useEffect } from 'react';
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
import { getUserSession, logoutUser, registerUser } from '../services/auth';

interface AppContextType {
  // Universities & Location hierarchy
  universities: University[];
  selectedUniversity: University;
  selectedCampus: Campus;
  selectedArea: CanteenArea | null;
  selectedCategory: AreaCategory | 'all';
  setUniversity: (univId: string) => void;
  setCampus: (campusId: string) => void;
  setArea: (areaId: string | null) => void;
  setSelectedCategory: (cat: AreaCategory | 'all') => void;

  // Stalls & Dishes
  stalls: Stall[];
  filteredStalls: Stall[];
  selectedStall: Stall | null;
  setSelectedStall: (stall: Stall | null) => void;

  // Reviews
  reviews: Review[];
  addReview: (review: Omit<Review, 'id' | 'createdAt' | 'upvotes' | 'downvotes' | 'replies' | 'status'>) => void;
  addReviewReply: (reviewId: string, content: string) => void;
  toggleUpvote: (reviewId: string) => void;
  toggleDownvote: (reviewId: string) => void;
  toggleFavoriteReview: (reviewId: string) => void;
  reportReview: (reviewId: string, reason: ReportItem['reason'], description: string) => void;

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
  updateTasteProfile: (profile: TasteProfile) => void;
  toggleFavoriteStall: (stallId: string) => void;
  toggleFavoriteDish: (dishId: string) => void;

  // Dining History
  diningHistory: DiningRecord[];
  addDiningRecord: (record: Omit<DiningRecord, 'id'>) => void;

  // Admin & Crowdsource
  inviteCodes: InviteCode[];
  generateInviteCodes: (universityName: string, canteenName: string, prefix: string, count: number) => string[];
  submissions: DishSubmission[];
  submitDish: (data: Omit<DishSubmission, 'id' | 'submittedAt' | 'status'>) => void;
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
  const [universities] = useState<University[]>(UNIVERSITIES_DATA);
  const [selectedUnivId, setSelectedUnivId] = useState<string>('shnu');
  const [selectedCampusId, setSelectedCampusId] = useState<string>('shnu-fengxian');
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>('area-dining');
  const [selectedCategory, setSelectedCategory] = useState<AreaCategory | 'all'>('all');

  // Stalls & reviews
  const [stalls, setStalls] = useState<Stall[]>(MOCK_STALLS);
  const [selectedStall, setSelectedStall] = useState<Stall | null>(null);
  const [reviews, setReviews] = useState<Review[]>(MOCK_REVIEWS);

  // User & Auth
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [diningHistory, setDiningHistory] = useState<DiningRecord[]>([]);

  // Admin & Invites & Reports
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>(INITIAL_INVITE_CODES);
  const [submissions, setSubmissions] = useState<DishSubmission[]>(INITIAL_SUBMISSIONS);
  const [reports, setReports] = useState<ReportItem[]>(INITIAL_REPORTS);

  // UI Modals
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [shareModalReview, setShareModalReview] = useState<Review | null>(null);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  useEffect(() => {
    let active = true;
    const loadStalls = () => getCampusStalls(selectedCampusId).then((campusStalls) => {
      if (active) setStalls(campusStalls);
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

  const selectedUniversity = universities.find((u) => u.id === selectedUnivId) || universities[0];
  const selectedCampus =
    selectedUniversity.campuses.find((c) => c.id === selectedCampusId) || selectedUniversity.campuses[0];
  const selectedArea = selectedCampus.canteenAreas.find((a) => a.id === selectedAreaId) || null;

  // Filter stalls based on current university, campus, area, category
  const filteredStalls = stalls.filter((stall) => {
    if (stall.universityId !== selectedUniversity.id) return false;
    if (stall.campusId !== selectedCampus.id) return false;
    if (selectedAreaId === 'area-dining' && !['area-ziteng', 'area-jingui', 'area-yulan', 'area-shida-xiaochu'].includes(stall.areaId)) return false;
    if (selectedAreaId && selectedAreaId !== 'area-dining' && stall.areaId !== selectedAreaId) return false;
    if (selectedCategory !== 'all' && stall.category !== selectedCategory) return false;
    return true;
  });

  const setUniversity = (univId: string) => {
    setSelectedUnivId(univId);
    const univ = universities.find((u) => u.id === univId);
    if (univ && univ.campuses.length > 0) {
      setSelectedCampusId(univ.campuses[0].id);
      if (univ.campuses[0].canteenAreas.length > 0) {
        setSelectedAreaId(univ.campuses[0].canteenAreas[0].id);
      } else {
        setSelectedAreaId(null);
      }
    }
  };

  const setCampus = (campusId: string) => {
    setSelectedCampusId(campusId);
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

  // Review interactions
  const addReview = (reviewData: Omit<Review, 'id' | 'createdAt' | 'upvotes' | 'downvotes' | 'replies' | 'status'>) => {
    const newRev: Review = {
      ...reviewData,
      id: `rev-${Date.now()}`,
      createdAt: '刚刚',
      upvotes: 0,
      downvotes: 0,
      replies: [],
      status: 'active',
      isUserUpvoted: false,
      isUserDownvoted: false,
    };
    setReviews((prev) => [newRev, ...prev]);
    showToast('评价发布成功！已实时展示于评论区与精选瀑布流', 'success');
  };

  const addReviewReply = (reviewId: string, content: string) => {
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    const newReply: ReviewReply = {
      id: `rep-${Date.now()}`,
      reviewId,
      userId: currentUser.id,
      userName: currentUser.name,
      userAvatar: currentUser.avatar,
      userRole: currentUser.role,
      content,
      createdAt: '刚刚',
      upvotes: 0,
    };
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, replies: [...r.replies, newReply] } : r))
    );
    showToast('回复成功', 'success');
  };

  const toggleUpvote = (reviewId: string) => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        const wasUpvoted = !!r.isUserUpvoted;
        return {
          ...r,
          isUserUpvoted: !wasUpvoted,
          upvotes: wasUpvoted ? r.upvotes - 1 : r.upvotes + 1,
          // cancel downvote if upvoting
          isUserDownvoted: wasUpvoted ? r.isUserDownvoted : false,
          downvotes: !wasUpvoted && r.isUserDownvoted ? Math.max(0, r.downvotes - 1) : r.downvotes,
        };
      })
    );
  };

  const toggleDownvote = (reviewId: string) => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        const wasDownvoted = !!r.isUserDownvoted;
        return {
          ...r,
          isUserDownvoted: !wasDownvoted,
          downvotes: wasDownvoted ? r.downvotes - 1 : r.downvotes + 1,
          isUserUpvoted: wasDownvoted ? r.isUserUpvoted : false,
          upvotes: !wasDownvoted && r.isUserUpvoted ? Math.max(0, r.upvotes - 1) : r.upvotes,
        };
      })
    );
  };

  const toggleFavoriteReview = (reviewId: string) => {
    setReviews((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        const willFav = !r.isFavorited;
        showToast(willFav ? '已加入我的收藏' : '已取消收藏', 'info');
        return { ...r, isFavorited: willFav };
      })
    );
  };

  const reportReview = (reviewId: string, reason: ReportItem['reason'], description: string) => {
    const rev = reviews.find((r) => r.id === reviewId);
    if (!rev) return;

    const newReport: ReportItem = {
      id: `rep-${Date.now()}`,
      reviewId,
      reporterId: currentUser?.id || 'anonymous',
      reporterName: currentUser?.name || '匿名同学',
      targetContent: rev.content.slice(0, 60) + (rev.content.length > 60 ? '...' : ''),
      stallName: rev.stallName,
      reason,
      description,
      reportedAt: new Date().toLocaleString(),
      status: 'pending',
    };

    setReports((prev) => [newReport, ...prev]);
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, isReported: true } : r)));
    showToast('举报已提交，后台管理员将严审恶意差评并依规处理', 'info');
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

  const updateTasteProfile = (profile: TasteProfile) => {
    if (!currentUser) return;
    setCurrentUser({
      ...currentUser,
      tasteProfile: profile,
    });
    showToast('个人口味画像已更新，AI 推荐将即刻适配新偏好', 'success');
  };

  const toggleFavoriteStall = (stallId: string) => {
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    const currentFavs = currentUser.favorites.stallIds;
    const exists = currentFavs.includes(stallId);
    const nextFavs = exists ? currentFavs.filter((id) => id !== stallId) : [...currentFavs, stallId];
    setCurrentUser({
      ...currentUser,
      favorites: {
        ...currentUser.favorites,
        stallIds: nextFavs,
      },
    });
    showToast(exists ? '已从关注店铺移除' : '已收藏该档口！', 'info');
  };

  const toggleFavoriteDish = (dishId: string) => {
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    const currentFavs = currentUser.favorites.dishIds;
    const exists = currentFavs.includes(dishId);
    const nextFavs = exists ? currentFavs.filter((id) => id !== dishId) : [...currentFavs, dishId];
    setCurrentUser({
      ...currentUser,
      favorites: {
        ...currentUser.favorites,
        dishIds: nextFavs,
      },
    });
    showToast(exists ? '已取消收藏菜品' : '已收藏菜品，AI 将优先推荐类似风味！', 'success');
  };

  const addDiningRecord = (record: Omit<DiningRecord, 'id'>) => {
    const newRecord: DiningRecord = {
      ...record,
      id: `dh-${Date.now()}`,
    };
    setDiningHistory((prev) => [newRecord, ...prev]);
    showToast('已记下一餐！AI 会据此动态调整下顿推荐', 'success');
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
        campus: selectedCampus.name,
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

  const submitDish = (data: Omit<DishSubmission, 'id' | 'submittedAt' | 'status'>) => {
    const newSub: DishSubmission = {
      ...data,
      id: `sub-${Date.now()}`,
      submittedAt: new Date().toLocaleString(),
      status: 'pending',
    };
    setSubmissions((prev) => [newSub, ...prev]);
    setIsContributeModalOpen(false);
    showToast('提交成功！已进入后台审核队列，审核通过后全员可见。', 'success');
  };

  const auditSubmission = (id: string, status: 'approved' | 'rejected') => {
    const sub = submissions.find((s) => s.id === id);
    if (!sub) return;

    setSubmissions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status } : s))
    );

    if (status === 'approved') {
      // Add dish to target stall
      const newDish: Dish = {
        id: `dish-crowd-${Date.now()}`,
        stallId: sub.stallId,
        stallName: sub.stallName,
        name: sub.dishName,
        price: sub.price,
        taste: sub.taste,
        tasteTags: [sub.taste.split('·')[0] || '特色'],
        ingredients: sub.ingredients,
        spicyLevel: 1,
        rating: 5.0,
        reviewCount: 1,
        recommendationRate: 100,
        imageUrl: sub.imageUrl,
        isAuditApproved: true,
        submittedBy: sub.submittedBy,
        mealTypes: ['lunch', 'dinner'],
      };

      setStalls((prev) =>
        prev.map((stall) =>
          stall.id === sub.stallId
            ? { ...stall, dishes: [newDish, ...stall.dishes] }
            : stall
        )
      );
      showToast(`审核已通过：${sub.dishName} 已上线至对应档口！`, 'success');
    } else {
      showToast(`已驳回菜品：${sub.dishName}`, 'info');
    }
  };

  const resolveReport = (reportId: string, action: 'delete_review' | 'dismiss') => {
    const rep = reports.find((r) => r.id === reportId);
    if (!rep) return;

    if (action === 'delete_review') {
      // Mark review as deleted
      setReviews((prev) => prev.filter((r) => r.id !== rep.reviewId));
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: 'approved_delete' } : r))
      );
      showToast('已确认违规！恶意差评已从社区永久下架删除。', 'success');
    } else {
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: 'rejected' } : r))
      );
      showToast('已驳回举报，该评价保留。', 'info');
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
        stalls,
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
