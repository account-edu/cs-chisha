import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Link, useRouter } from '../../context/RouterContext';
import { TasteProfile, UserRole } from '../../types';
import { inferMealType, MEAL_TYPE_LABELS, type MealType } from '../../services/mealTime';
import { canteenDirectory } from '../../data/canteenDirectory';
import {
  User,
  Settings,
  Heart,
  History,
  Sparkles,
  Save,
  Plus,
  Shield,
  GraduationCap,
  Ticket,
  ChevronRight,
  Flame,
  Check
} from 'lucide-react';

export const UserProfileView: React.FC = () => {
  const {
    currentUser,
    updateTasteProfile,
    diningHistory,
    addDiningRecord,
    stalls,
    openAuthModal,
    toggleFavoriteCanteen,
    reviews,
    toggleFavoriteReview,
  } = useApp();
  const { route, navigate } = useRouter();
  const openStall = (stall: { id: string }) => navigate({ name: 'stall', stallId: stall.id });

  const [activeTab, setActiveTab] = useState<'profile' | 'history' | 'favorites'>(
    route.name === 'me' && route.tab ? route.tab : 'profile'
  );
  const selectTab = (tab: 'profile' | 'history' | 'favorites') => {
    setActiveTab(tab);
    navigate({ name: 'me', tab }, { replace: true });
  };

  // Local state for taste profile editing
  const [profile, setProfile] = useState<TasteProfile>(
    currentUser?.tasteProfile || {
      spicyPreference: '微辣',
      favoriteFlavors: ['清淡', '鲜香'],
      dislikedIngredients: [],
      budgetRange: [10, 22],
      dietaryGoal: '常规均衡',
    }
  );

  const [newDislikeTag, setNewDislikeTag] = useState('');

  // Quick dining record input state
  const [showAddDiningModal, setShowAddDiningModal] = useState(false);
  const [newDiningDish, setNewDiningDish] = useState('');
  const [newDiningStall, setNewDiningStall] = useState(stalls[0]?.name || '校内食堂');
  const [newDiningPrice, setNewDiningPrice] = useState('15');
  const [newDiningRating, setNewDiningRating] = useState(5);
  const [newDiningComment, setNewDiningComment] = useState('');
  const [newDiningMealType, setNewDiningMealType] = useState<MealType>(() => inferMealType());

  useEffect(() => {
    setProfile(currentUser?.tasteProfile || {
      spicyPreference: '微辣', favoriteFlavors: [], dislikedIngredients: [],
      budgetRange: [1, 200], dietaryGoal: '常规均衡',
    });
    setShowAddDiningModal(false); setNewDiningComment('');
  }, [currentUser?.id, currentUser?.tasteProfile]);

  useEffect(() => {
    if (route.name === 'me') setActiveTab(route.tab ?? 'profile');
  }, [route]);

  if (!currentUser) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-3xl flex items-center justify-center mx-auto text-2xl">
          👤
        </div>
        <h2 className="text-xl font-bold text-slate-900">请先登录或验证内测邀请码</h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          登录后可记录个人口味习惯、管理就餐记录与收藏档口，获得按口味和预算的推荐。
        </p>
        <button
          onClick={() => openAuthModal('login')}
          className="px-6 py-2.5 bg-orange-600 text-white rounded-xl text-xs font-bold shadow-md hover:bg-orange-700 transition"
        >
          立即登录 / 邀请码注册
        </button>
      </div>
    );
  }

  const allFlavors = ['清淡', '鲜香', '葱油', '骨汤', '酱香', '麻辣', '酸辣', '微甜', '焦香', '黑胡椒'];
  const dietaryGoals: TasteProfile['dietaryGoal'][] = [
    '常规均衡',
    '高蛋白减脂',
    '养胃清淡',
    '放纵碳水',
    '经济实惠',
  ];

  const toggleFlavor = (flavor: string) => {
    const exists = profile.favoriteFlavors.includes(flavor);
    setProfile({
      ...profile,
      favoriteFlavors: exists
        ? profile.favoriteFlavors.filter((f) => f !== flavor)
        : [...profile.favoriteFlavors, flavor],
    });
  };

  const handleAddDislike = () => {
    if (newDislikeTag.trim() && !profile.dislikedIngredients.includes(newDislikeTag.trim())) {
      setProfile({
        ...profile,
        dislikedIngredients: [...profile.dislikedIngredients, newDislikeTag.trim()],
      });
      setNewDislikeTag('');
    }
  };

  const handleRemoveDislike = (tag: string) => {
    setProfile({
      ...profile,
      dislikedIngredients: profile.dislikedIngredients.filter((t) => t !== tag),
    });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateTasteProfile(profile);
  };

  const handleAddDiningSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDiningDish.trim()) return;

    const saved = await addDiningRecord({
      date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' }),
      mealType: newDiningMealType,
      stallName: newDiningStall,
      dishName: newDiningDish.trim(),
      price: Number(newDiningPrice),
      rating: newDiningRating,
      comment: newDiningComment,
    });

    if (!saved) return;
    setShowAddDiningModal(false);
    setNewDiningDish('');
    setNewDiningComment('');
  };

  // Get user favorite stalls
  const favoriteStallsList = stalls.filter((s) => currentUser.favorites.stallIds.includes(s.id));
  const favoriteDishesList = stalls.flatMap((s) => s.dishes).filter((d) => currentUser.favorites.dishIds.includes(d.id));
  const favoriteCanteensList = canteenDirectory.filter((c) => (currentUser.favorites.canteenIds ?? []).includes(c.id));
  const favoriteReviewsList = reviews.filter((review) => (currentUser.favorites.reviewIds ?? []).includes(review.id));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Profile Header Card */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center sm:items-start gap-6">
        <div className="relative">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-24 h-24 rounded-3xl object-cover ring-4 ring-orange-500/20"
          />
          <span className="absolute bottom-0 right-0 bg-orange-600 text-white p-1 rounded-lg text-xs">
            🎓
          </span>
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900">{currentUser.name}</h1>
            <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
              <span className="bg-orange-100 text-orange-800 text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5" />
                学生认证已激活
              </span>
              <span className="bg-slate-100 text-slate-600 text-xs px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Ticket className="w-3.5 h-3.5 text-orange-500" />
                内测码: {currentUser.inviteCodeUsed}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            {currentUser.university} · {currentUser.campus} · {currentUser.department} (学号: {currentUser.studentId})
          </p>

        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 text-sm font-bold pb-2">
        <button
          onClick={() => selectTab('profile')}
          className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
            activeTab === 'profile'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>口味偏好与饮食目标</span>
        </button>

        <button
          onClick={() => selectTab('history')}
          className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>就餐历史与打卡 ({diningHistory.length})</span>
        </button>

        <button
          onClick={() => selectTab('favorites')}
          className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
            activeTab === 'favorites'
              ? 'bg-orange-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>我的收藏夹 ({favoriteStallsList.length + favoriteDishesList.length + favoriteCanteensList.length + favoriteReviewsList.length})</span>
        </button>
      </div>

      {/* TAB 1: Taste Profile Editor */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-500" />
            <span>定制你的口味与预算偏好（用于下顿推荐）</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
            系统会按你的口味偏好、预算和忌口食材筛选菜品，并优先匹配喜欢的风味。
            </p>
          </div>

          {/* Spicy tolerance */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              辣度承受极限：
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['不辣', '微辣', '中辣', '特辣'] as const).map((lvl) => (
                <button
                  type="button"
                  key={lvl}
                  onClick={() => setProfile({ ...profile, spicyPreference: lvl })}
                  className={`p-3 rounded-xl text-xs font-bold border transition flex items-center justify-between ${
                    profile.spicyPreference === lvl
                      ? 'bg-orange-50 border-orange-500 text-orange-800 ring-2 ring-orange-200'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <span>{lvl}</span>
                  {profile.spicyPreference === lvl && <Check className="w-3.5 h-3.5 text-orange-600" />}
                </button>
              ))}
            </div>
          </div>

          {/* Dietary Goals */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              当前饮食诉求 / 目标：
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {dietaryGoals.map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => setProfile({ ...profile, dietaryGoal: g })}
                  className={`p-2.5 rounded-xl text-xs font-semibold border transition text-center ${
                    profile.dietaryGoal === g
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Favorite Flavors Multi-select */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              钟爱的风味标签 (可多选)：
            </label>
            <div className="flex flex-wrap gap-2">
              {allFlavors.map((flavor) => {
                const isSelected = profile.favoriteFlavors.includes(flavor);
                return (
                  <button
                    type="button"
                    key={flavor}
                    onClick={() => toggleFlavor(flavor)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      isSelected
                        ? 'bg-orange-500 border-orange-500 text-white'
                        : 'border-slate-200 hover:border-orange-300 text-slate-700 bg-white'
                    }`}
                  >
                    {flavor}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Disliked Ingredients Tag Editor */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
            过敏 / 忌口食材清单（推荐时优先避开）：
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {profile.dislikedIngredients.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-medium"
                >
                  <span>🚫 {tag}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDislike(tag)}
                    className="text-rose-400 hover:text-rose-700"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-2 max-w-sm">
              <input
                type="text"
                placeholder="添加忌口 (如: 香菜、花生、羊肉)..."
                value={newDislikeTag}
                onChange={(e) => setNewDislikeTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDislike();
                  }
                }}
                className="flex-1 text-xs px-3 py-2 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleAddDislike}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold"
              >
                添加
              </button>
            </div>
          </div>

          {/* Budget Range Slider */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-xs font-bold text-slate-700">单餐舒适预算区间：</label>
              <span className="text-xs font-bold text-orange-600">
                ¥{profile.budgetRange[0]} - ¥{profile.budgetRange[1]} 元
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs text-slate-400">¥8</span>
              <input
                type="range"
                min="8"
                max="40"
                step="1"
                value={profile.budgetRange[1]}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    budgetRange: [profile.budgetRange[0], parseInt(e.target.value)],
                  })
                }
                className="flex-1 accent-orange-600"
              />
              <span className="text-xs text-slate-400">¥40</span>
            </div>
          </div>

          {/* Save Button */}
          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              className="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 flex items-center gap-1.5 transition"
            >
              <Save className="w-4 h-4" />
              <span>保存个人口味画像</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: Dining History Timeline */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">过往就餐与真实反馈</h3>
              <p className="text-xs text-slate-500">
          每一条就餐记录都会保存下来，作为回顾饮食和调整推荐偏好的线索
              </p>
            </div>
            <button
              onClick={() => { setNewDiningMealType(inferMealType()); setShowAddDiningModal(true); }}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>记一餐打卡</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {diningHistory.map((rec) => (
              <div key={rec.id} className="py-3.5 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{rec.dishName}</span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                      {rec.stallName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 italic">
                    {rec.comment ? `“${rec.comment}”` : '无评价备注'}
                  </p>
                  <p className="text-[10px] text-slate-400">{rec.date}</p>
                </div>

                <div className="text-right">
                  <span className="text-sm font-bold text-orange-600">¥{rec.price}</span>
                  {rec.rating && (
                    <div className="text-amber-500 text-xs">
                      {'★'.repeat(rec.rating)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Favorites */}
      {activeTab === 'favorites' && (
        <div className="space-y-6">
          {/* Favorite Canteens */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              收藏的食堂 ({favoriteCanteensList.length})
            </h3>
            {favoriteCanteensList.length === 0 ? (
              <p className="text-xs text-slate-400">还没有收藏食堂，可在发现页的食堂卡片上点爱心收藏。</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {favoriteCanteensList.map((canteen) => (
                  <div
                    key={canteen.id}
                    className="p-3.5 rounded-2xl border border-slate-200 flex items-center gap-3 hover:border-orange-300 hover:bg-orange-50/20 transition"
                  >
                    <Link
                      to={{ name: 'canteen', canteenId: canteen.id }}
                      className="flex items-center gap-3 flex-1 min-w-0"
                      aria-label={`查看食堂：${canteen.name}`}
                    >
                      <span className="w-10 h-10 rounded-xl bg-[#eef1e6] text-[#234d40] font-bold flex items-center justify-center shrink-0">
                        {canteen.number}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[11px] font-semibold text-orange-600">食堂 · {canteen.badge}</span>
                        <span className="block font-bold text-slate-900 text-sm truncate">{canteen.name}</span>
                        <span className="block text-[11px] text-slate-400 truncate">{canteen.subtitle}</span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteCanteen(canteen.id)}
                      aria-label={`取消收藏${canteen.name}`}
                      className="shrink-0 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:border-rose-300 hover:text-rose-600 transition"
                    >
                      取消收藏
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Favorite Reviews */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              收藏的评价 ({favoriteReviewsList.length})
            </h3>
            {favoriteReviewsList.length === 0 ? (
              <p className="text-xs text-slate-400">还没有收藏评价，可在同学评价卡片上点收藏。</p>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {favoriteReviewsList.map((review) => (
                  <div
                    key={review.id}
                    className="p-3.5 rounded-2xl border border-slate-200 hover:border-orange-300 transition space-y-2"
                  >
                    <Link
                      to={{ name: 'review', reviewId: review.id }}
                      className="block space-y-1.5"
                      aria-label={`查看评价：${review.stallName}`}
                    >
                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className="font-semibold text-orange-600">{review.stallName}</span>
                        {review.dishName && <span className="text-slate-500">{review.dishName}</span>}
                        <span className="text-amber-500" aria-label={`评分 ${review.rating}`}>
                          {'★'.repeat(Math.round(review.rating))}
                          {'☆'.repeat(Math.max(0, 5 - Math.round(review.rating)))}
                        </span>
                        <span className="text-slate-400">{Number(review.rating).toFixed(1)} 分</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                        “{review.content}”
                      </p>
                    </Link>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{review.userName} · {review.createdAt}</span>
                      <button
                        type="button"
                        onClick={() => toggleFavoriteReview(review.id)}
                        aria-label={`取消收藏评价：${review.stallName}`}
                        className="shrink-0 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:border-rose-300 hover:text-rose-600 transition"
                      >
                        取消收藏
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Favorite Stalls */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              收藏的档口 ({favoriteStallsList.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {favoriteStallsList.map((stall) => (
                <div
                  key={stall.id}
                  onClick={() => openStall(stall)}
                  className="p-3.5 rounded-2xl border border-slate-200 hover:border-orange-300 flex items-center gap-3.5 cursor-pointer hover:bg-orange-50/20 transition"
                >
                  <img
                    src={stall.coverImage}
                    alt={stall.name}
                    className="w-14 h-14 rounded-xl object-cover"
                  />
                  <div className="flex-1 overflow-hidden">
                    <span className="text-xs font-semibold text-orange-600">
                      {stall.areaName} · {stall.windowNumber}
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm truncate">{stall.name}</h4>
                    <p className="text-xs text-slate-400">评分 {stall.rating} · 人均 ¥{stall.averagePrice}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              ))}
            </div>
          </div>

          {/* Favorite Dishes */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              收藏的菜品 ({favoriteDishesList.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {favoriteDishesList.map((dish) => (
                <Link
                  key={dish.id}
                  to={{ name: 'stall', stallId: dish.stallId }}
                  aria-label={`查看档口：${dish.stallName}`}
                  className="p-3 rounded-2xl border border-slate-200 flex items-center gap-3 hover:border-orange-300 hover:bg-orange-50/20 transition"
                >
                  <img
                    src={dish.imageUrl}
                    alt={dish.name}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                  <div className="overflow-hidden">
                    <h5 className="font-bold text-slate-900 text-xs truncate">{dish.name}</h5>
                    <p className="text-[11px] text-orange-600 font-bold">¥{dish.price}</p>
                    <p className="text-[10px] text-slate-400 truncate">{dish.stallName}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Dining Record Modal */}
      {showAddDiningModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="font-bold text-slate-900 text-base">记一顿饭打卡</h4>
              <button
                onClick={() => setShowAddDiningModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddDiningSubmit} className="py-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">吃了哪道菜 *</label>
                <input
                  type="text"
                  required
                  placeholder="例如：江西瓦罐排骨莲藕汤"
                  value={newDiningDish}
                  onChange={(e) => setNewDiningDish(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">档口 / 窗口</label>
                <input
                  type="text"
                  value={newDiningStall}
                  onChange={(e) => setNewDiningStall(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="dining-meal-type">餐次</label>
                <select
                  id="dining-meal-type"
                  aria-label="餐次"
                  value={newDiningMealType}
                  onChange={(e) => setNewDiningMealType(e.target.value as MealType)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                >
                  {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((meal) => (
                    <option key={meal} value={meal}>{MEAL_TYPE_LABELS[meal]}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">花费 (元)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={newDiningPrice}
                    onChange={(e) => setNewDiningPrice(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">满意度 (星)</label>
                  <select
                    value={newDiningRating}
                    onChange={(e) => setNewDiningRating(parseInt(e.target.value))}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                  >
                    <option value={5}>⭐⭐⭐⭐⭐ 5星超赞</option>
                    <option value={4}>⭐⭐⭐⭐ 4星不错</option>
                    <option value={3}>⭐⭐⭐ 3星普通</option>
                    <option value={2}>⭐⭐ 2星一般</option>
                    <option value={1}>⭐ 1星避雷</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">就餐感受 (选填)</label>
                <input
                  type="text"
                  placeholder="例如：汤底很浓郁，稍微有点烫..."
                  value={newDiningComment}
                  onChange={(e) => setNewDiningComment(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddDiningModal(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold"
                >
                  确认保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
