import React from 'react';
import { MapPin, ChevronRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface CampusHierarchySelectorProps {
  currentPlaceName?: string | null;
  currentStallName?: string | null;
  activeTab: 'explore' | 'ai' | 'reviews' | 'profile';
  exploreSubView: 'canteens' | 'map' | 'stalls';
  onNavigateHome: () => void;
  onNavigatePlace?: () => void;
  onOpenMap: () => void;
}

export const CampusHierarchySelector: React.FC<CampusHierarchySelectorProps> = ({
  currentPlaceName,
  currentStallName,
  activeTab,
  exploreSubView,
  onNavigateHome,
  onNavigatePlace,
  onOpenMap,
}) => {
  const { selectedUniversity, selectedCampus } = useApp();

  const isMapActive = exploreSubView === 'map' && activeTab === 'explore' && !currentStallName;

  return (
    <div className="border-b border-[#eeede8] bg-white/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center gap-1.5 text-xs text-slate-500 overflow-x-auto whitespace-nowrap">
        {/* Level 1: University */}
        <button
          onClick={onNavigateHome}
          className="flex items-center gap-1 hover:text-[#234d40] hover:underline underline-offset-4 font-medium transition"
          title="返回主页"
        >
          <MapPin className="w-3.5 h-3.5 text-[#47745a] shrink-0" />
          <span>{selectedUniversity?.name || '上海师范大学'}</span>
        </button>

        <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />

        {/* Level 2: Campus */}
        <button
          onClick={onNavigateHome}
          className="hover:text-[#234d40] hover:underline underline-offset-4 font-medium transition"
          title="返回奉贤校区"
        >
          <span>{selectedCampus?.name || '奉贤校区'}</span>
        </button>

        <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />

        {/* Level 3 & Level 4: Context-aware dynamic navigation */}
        {currentStallName ? (
          <>
            <button
              onClick={onNavigatePlace || onNavigateHome}
              className="hover:text-[#234d40] hover:underline underline-offset-4 text-slate-700 transition"
              title={`返回${currentPlaceName || '食堂'}`}
            >
              <span>{currentPlaceName || '食堂'}</span>
            </button>
            <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
            <span className="font-bold text-[#234d40]">{currentStallName}</span>
          </>
        ) : activeTab === 'explore' ? (
          exploreSubView === 'map' ? (
            <div className="flex items-center gap-1 font-semibold text-[#234d40]">
              <span>校园地图</span>
              {currentPlaceName && (
                <span className="text-slate-500 font-normal">· {currentPlaceName}</span>
              )}
            </div>
          ) : exploreSubView === 'stalls' ? (
            <span className="font-semibold text-[#234d40]">食堂窗口清单</span>
          ) : (
            <span className="font-semibold text-[#234d40]">校园食堂与店铺</span>
          )
        ) : activeTab === 'ai' ? (
          <span className="font-semibold text-[#234d40]">下一顿 · 智能推荐</span>
        ) : activeTab === 'reviews' ? (
          <span className="font-semibold text-[#234d40]">同学就餐评价</span>
        ) : activeTab === 'profile' ? (
          <span className="font-semibold text-[#234d40]">我的收藏与偏好</span>
        ) : null}

        {/* Right-hand Map Action Button */}
        <button
          onClick={onOpenMap}
          className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition shrink-0 ${
            isMapActive
              ? 'bg-[#234d40] text-white shadow-sm'
              : 'bg-[#eaf0e5] text-[#234d40] hover:bg-[#dde7d7] border border-[#d6deca]'
          }`}
          title="打开校园手绘地图"
        >
          <MapPin className={`w-3 h-3 ${isMapActive ? 'text-white' : 'text-[#bd4a2f]'}`} />
          <span>{isMapActive ? '当前正在查看地图' : '校园地图'}</span>
        </button>
      </div>
    </div>
  );
};
