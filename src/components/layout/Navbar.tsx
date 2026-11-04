import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Compass, Sparkles, MessageCircle, UserRound, Search, LogIn, LogOut, ChevronDown, Bookmark, Plus, ShieldCheck, MapPin } from 'lucide-react';

interface NavbarProps {
  activeTab: 'explore' | 'ai' | 'reviews' | 'profile';
  setActiveTab: (tab: 'explore' | 'ai' | 'reviews' | 'profile') => void;
  exploreSubView: 'canteens' | 'map' | 'stalls';
  currentPlaceName?: string | null;
  currentStallName?: string | null;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onGoHome: () => void;
  onOpenMap: () => void;
  onBackFromStall: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  exploreSubView,
  currentPlaceName,
  currentStallName,
  searchQuery,
  setSearchQuery,
  onGoHome,
  onOpenMap,
  onBackFromStall,
}) => {
  const { currentUser, isLoggedIn, openAuthModal, logout, setIsContributeModalOpen, setSelectedStall, setIsAdminModalOpen } = useApp();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const dateStr = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date());

  const nav = [
    { id: 'explore', label: '发现', Icon: Compass },
    { id: 'ai', label: '下一顿', Icon: Sparkles },
    { id: 'reviews', label: '同学评价', Icon: MessageCircle },
    { id: 'profile', label: '我的', Icon: UserRound },
  ] as const;

  const go = (tab: NavbarProps['activeTab']) => {
    setActiveTab(tab);
    setSelectedStall(null);
  };

  // Determine dynamic breadcrumb text and action
  let breadcrumbContent: React.ReactNode = null;
  if (currentStallName) {
    breadcrumbContent = (
      <>
        <button
          onClick={onBackFromStall}
          className="text-[#647660] hover:text-[#234d40] hover:underline underline-offset-2 transition"
        >
          {currentPlaceName || '食堂'}
        </button>
        <span className="text-[#b1bba5]">/</span>
        <span className="font-bold text-[#234d40] truncate max-w-[130px]" title={currentStallName}>
          {currentStallName}
        </span>
      </>
    );
  } else if (activeTab === 'explore') {
    if (exploreSubView === 'map') {
      breadcrumbContent = (
        <span className="font-bold text-[#234d40]">校园地图</span>
      );
    } else if (exploreSubView === 'stalls') {
      breadcrumbContent = (
        <span className="font-bold text-[#234d40]">食堂窗口</span>
      );
    } else {
      breadcrumbContent = (
        <span className="font-bold text-[#234d40]">发现</span>
      );
    }
  } else if (activeTab === 'ai') {
    breadcrumbContent = <span className="font-bold text-[#234d40]">下一顿推荐</span>;
  } else if (activeTab === 'reviews') {
    breadcrumbContent = <span className="font-bold text-[#234d40]">同学评价</span>;
  } else if (activeTab === 'profile') {
    breadcrumbContent = <span className="font-bold text-[#234d40]">个人中心</span>;
  }

  return (
    <header className="sticky top-0 z-40 bg-[#fbfaf6]/95 backdrop-blur border-b border-[#e7e8df]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-[74px] flex items-center justify-between gap-3 sm:gap-4">
          {/* Brand & Breadcrumb (4317 Style) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button onClick={onGoHome} className="flex items-center gap-2.5 text-left group">
              <div className="w-10 h-10 rounded-xl bg-[#f2ead6] flex items-center justify-center border border-[#e5dfd0] shadow-sm group-hover:bg-[#ebdfc4] transition">
                <img src="/assets/bowl.svg" alt="吃啥" className="w-7 h-7 object-contain" />
              </div>
              <div>
                <span className="block text-[18px] sm:text-[19px] leading-5 font-bold tracking-tight text-[#253a32]">吃啥</span>
                <span className="text-[10px] text-[#78856e]">奉贤校园饮食指南</span>
              </div>
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#8c9a7d] pl-2 border-l border-[#e7e8df]">
              <span className="text-[#b1bba5]">/</span>
              {breadcrumbContent}
            </div>
          </div>

          {/* Search Box with Guaranteed Width to Avoid Clipping */}
          <div className="hidden md:flex items-center shrink-0 min-w-[200px] max-w-[270px]">
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b9880]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索食堂、窗口、菜品…"
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#fffefa] border border-[#e4e6da] rounded-full outline-none focus:border-[#9aa989] focus:ring-2 focus:ring-[#dce5d5]/40 transition text-[#253a32] placeholder:text-[#9aa18f]"
              />
            </div>
          </div>

          {/* Top Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 shrink-0">
            {nav.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => go(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs transition ${
                  activeTab === id && !currentStallName && (id !== 'explore' || exploreSubView === 'canteens')
                    ? 'bg-[#eaf0e5] text-[#234d40] font-bold'
                    : 'text-[#73806c] hover:bg-white hover:text-[#253a32]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
            <button
              onClick={onOpenMap}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs transition ${
                activeTab === 'explore' && exploreSubView === 'map' && !currentStallName
                  ? 'bg-[#eaf0e5] text-[#234d40] font-bold'
                  : 'text-[#73806c] hover:bg-white hover:text-[#253a32]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              校园地图
            </button>
          </nav>

          {/* Header Meta: Date + Profile Dropdown */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden 2xl:inline text-xs text-[#87937b]">{dateStr}</span>

            <button
              onClick={() => setIsContributeModalOpen(true)}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#234d40] hover:bg-[#eaf0e5] transition border border-[#d6deca]"
            >
              <Plus className="w-3.5 h-3.5" />
              资料共建
            </button>

            {isLoggedIn && currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="w-9 h-9 rounded-full bg-[#f3dec3] border-2 border-white shadow-sm flex items-center justify-center text-xs font-bold text-[#976c45] hover:ring-2 hover:ring-[#dce5d5]"
                >
                  {currentUser.name?.slice(0, 1) || '吃'}
                </button>
                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-[#fffefa] rounded-xl shadow-lg border border-[#e7e8df] p-2 z-50">
                    <div className="px-3 py-2 border-b border-[#f0f1e8]">
                      <p className="text-xs font-bold text-[#253a32]">{currentUser.name}</p>
                      <p className="text-[11px] text-[#8c9a7d]">{currentUser.department || '上师大同学'}</p>
                    </div>
                    <button
                      onClick={() => { go('profile'); setIsUserMenuOpen(false); }}
                      className="w-full text-left px-3 py-2 text-xs text-[#566b4e] hover:bg-[#eef1e8] rounded-lg flex items-center gap-2 transition"
                    >
                      <Bookmark className="w-3.5 h-3.5" />我的收藏与偏好
                    </button>
                    <button
                      onClick={() => { setIsContributeModalOpen(true); setIsUserMenuOpen(false); }}
                      className="w-full text-left px-3 py-2 text-xs text-[#566b4e] hover:bg-[#eef1e8] rounded-lg flex items-center gap-2 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />资料共建 / 投稿
                    </button>
                    <button
                      onClick={() => { setIsAdminModalOpen(true); setIsUserMenuOpen(false); }}
                      className="w-full text-left px-3 py-2 text-xs text-[#566b4e] hover:bg-[#eef1e8] rounded-lg flex items-center gap-2 transition"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />内容管理 (后台)
                    </button>
                    <button
                      onClick={() => { logout(); setIsUserMenuOpen(false); }}
                      className="w-full text-left px-3 py-2 text-xs text-[#bd4a2f] hover:bg-[#fee2e2]/40 rounded-lg flex items-center gap-2 transition mt-1 border-t border-[#f0f1e8] pt-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />退出登录
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsAdminModalOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1 text-xs text-[#78856e] hover:text-[#234d40] px-2 py-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  管理
                </button>
                <button
                  onClick={() => openAuthModal('login')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#234d40] text-white text-xs font-semibold hover:bg-[#1a3b31] transition shadow-sm"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>登录 / 注册</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Search */}
        <div className="md:hidden pb-3">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b9880]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索食堂、窗口或菜品…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#fffefa] border border-[#e4e6da] rounded-full outline-none text-[#253a32]"
            />
          </div>
        </div>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden flex items-center justify-around border-t border-[#e7e8df] py-2">
          {nav.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => go(id)}
              className={`flex flex-col items-center gap-1 px-3 py-1 text-[11px] ${
                activeTab === id && !currentStallName ? 'text-[#234d40] font-bold' : 'text-[#73806c]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              {label}
            </button>
          ))}
          <button
            onClick={onOpenMap}
            className={`flex flex-col items-center gap-1 px-3 py-1 text-[11px] ${
              activeTab === 'explore' && exploreSubView === 'map' && !currentStallName ? 'text-[#234d40] font-bold' : 'text-[#73806c]'
            }`}
          >
            <MapPin className="w-[18px] h-[18px]" />
            地图
          </button>
        </nav>
      </div>
    </header>
  );
};
