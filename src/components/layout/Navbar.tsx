import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Compass, Sparkles, MessageCircle, UserRound, Search, LogIn, LogOut, ChevronDown, Bookmark, Plus } from 'lucide-react';

interface NavbarProps {
  activeTab: 'explore' | 'ai' | 'reviews' | 'profile';
  setActiveTab: (tab: 'explore' | 'ai' | 'reviews' | 'profile') => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, searchQuery, setSearchQuery }) => {
  const { currentUser, isLoggedIn, openAuthModal, logout, setIsContributeModalOpen, setSelectedStall } = useApp();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const nav = [
    { id: 'explore', label: '找吃的', Icon: Compass },
    { id: 'ai', label: '下一顿', Icon: Sparkles },
    { id: 'reviews', label: '同学评价', Icon: MessageCircle },
    { id: 'profile', label: '我的', Icon: UserRound },
  ] as const;

  const go = (tab: NavbarProps['activeTab']) => { setActiveTab(tab); setSelectedStall(null); };
  const search = <div className="relative w-full md:max-w-[260px]">
    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
    <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="搜菜品、食材或窗口" className="w-full pl-9 pr-3 py-2 text-sm bg-[#f4f4f0] border border-transparent rounded-xl outline-none focus:bg-white focus:border-emerald-700/30 transition" />
  </div>;

  return <header className="sticky top-0 z-40 bg-[#faf9f6]/95 backdrop-blur border-b border-[#e9e8e2]">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="h-[68px] flex items-center justify-between gap-5">
        <button onClick={() => go('explore')} className="flex items-center gap-3 shrink-0 text-left">
          <span className="w-10 h-10 rounded-2xl bg-[#234b39] text-white grid place-items-center text-xl">食</span>
          <span><span className="block text-[17px] leading-5 font-bold tracking-tight text-[#202521]">吃啥</span><span className="text-[11px] text-slate-500">上师大 · 奉贤校区</span></span>
        </button>
        <div className="hidden md:block flex-1 max-w-[260px]">{search}</div>
        <nav className="hidden lg:flex items-center gap-1">
          {nav.map(({ id, label, Icon }) => <button key={id} onClick={() => go(id)} className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition ${activeTab === id ? 'bg-[#eaf0eb] text-[#234b39] font-semibold' : 'text-slate-600 hover:bg-white hover:text-slate-900'}`}><Icon className="w-4 h-4" />{label}</button>)}
        </nav>
        <div className="flex items-center gap-2">
          <button onClick={() => setIsContributeModalOpen(true)} className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-[#234b39] hover:bg-[#eaf0eb] transition"><Plus className="w-4 h-4" />分享菜单</button>
          {isLoggedIn && currentUser ? <div className="relative">
            <button onClick={() => setIsUserMenuOpen(!isUserMenuOpen)} className="flex items-center gap-2 rounded-full border border-[#e7e7e1] bg-white pl-1.5 pr-3 py-1.5 hover:border-slate-300">
              <img src={currentUser.avatar} alt="" className="w-7 h-7 rounded-full object-cover" />
              <span className="hidden sm:block text-sm font-medium text-slate-700">{currentUser.name}</span><ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {isUserMenuOpen && <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-slate-100 p-2 z-50">
              <div className="px-3 py-2"><p className="text-sm font-semibold">{currentUser.name}</p><p className="text-xs text-slate-500">{currentUser.department || '上师大同学'}</p></div>
              <button onClick={() => { go('profile'); setIsUserMenuOpen(false); }} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 rounded-lg flex gap-2"><Bookmark className="w-4 h-4" />我的收藏与偏好</button>
              <button onClick={() => { logout(); setIsUserMenuOpen(false); }} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 rounded-lg flex gap-2"><LogOut className="w-4 h-4" />退出登录</button>
            </div>}
          </div> : <button onClick={() => openAuthModal('login')} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#234b39] text-white text-sm font-medium hover:bg-[#193c2c] transition"><LogIn className="w-4 h-4" /><span>登录</span></button>}
        </div>
      </div>
      <div className="md:hidden pb-3">{search}</div>
      <nav className="lg:hidden flex items-center justify-around border-t border-[#eeede8] py-2">
        {nav.map(({ id, label, Icon }) => <button key={id} onClick={() => go(id)} className={`flex flex-col items-center gap-1 px-3 py-1 text-[11px] ${activeTab === id ? 'text-[#234b39] font-semibold' : 'text-slate-500'}`}><Icon className="w-[18px] h-[18px]" />{label}</button>)}
      </nav>
    </div>
  </header>;
};
