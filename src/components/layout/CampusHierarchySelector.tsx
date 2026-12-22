import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, ChevronRight, ChevronDown, Search, Check, Building2, GraduationCap } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface CampusHierarchySelectorProps {
  currentPlaceName?: string | null;
  currentCanteenName?: string | null;
  currentStallName?: string | null;
  activeTab: 'explore' | 'ai' | 'reviews' | 'profile';
  exploreSubView: 'canteens' | 'map' | 'stalls';
  onNavigateHome: () => void;
  onNavigatePlace?: () => void;
  onOpenMap: () => void;
}

export const CampusHierarchySelector: React.FC<CampusHierarchySelectorProps> = ({
  currentPlaceName,
  currentCanteenName,
  currentStallName,
  activeTab,
  exploreSubView,
  onNavigateHome,
  onNavigatePlace,
  onOpenMap,
}) => {
  const {
    universities,
    selectedUniversity,
    selectedCampus,
    setUniversity,
    setCampus,
  } = useApp();

  const [openPopover, setOpenPopover] = useState<'university' | 'campus' | null>(null);
  const [universityQuery, setUniversityQuery] = useState('');
  const [campusQuery, setCampusQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const isMapActive = exploreSubView === 'map' && activeTab === 'explore' && !currentStallName;

  useEffect(() => {
    if (!openPopover) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenPopover(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPopover]);

  const filteredUniversities = useMemo(() => {
    const q = universityQuery.trim().toLowerCase();
    if (!q) return universities;
    return universities.filter((univ) =>
      [univ.name, univ.shortName, univ.city].filter(Boolean).join(' ').toLowerCase().includes(q)
    );
  }, [universities, universityQuery]);

  const availableCampuses = selectedUniversity?.campuses || [];
  const filteredCampuses = useMemo(() => {
    const q = campusQuery.trim().toLowerCase();
    if (!q) return availableCampuses;
    return availableCampuses.filter((campus) => campus.name.toLowerCase().includes(q));
  }, [availableCampuses, campusQuery]);

  const togglePopover = (target: 'university' | 'campus') => {
    if (openPopover === target) {
      setOpenPopover(null);
      return;
    }
    if (target === 'university') setUniversityQuery('');
    if (target === 'campus') setCampusQuery('');
    setOpenPopover(target);
  };

  return (
    <div ref={containerRef} className="relative z-30 border-b border-[#eeede8] bg-white/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative min-h-10 py-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {/* Level 1: University Popover Trigger */}
        <div className="sm:relative">
          <button
            type="button"
            onClick={() => togglePopover('university')}
            aria-expanded={openPopover === 'university'}
            aria-haspopup="dialog"
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg font-medium transition ${
              openPopover === 'university'
                ? 'bg-[#eaf0e5] text-[#234d40]'
                : 'text-slate-700 hover:bg-[#f2f4ec] hover:text-[#234d40]'
            }`}
            title="点击选择或搜索大学"
          >
            <MapPin className="w-3.5 h-3.5 text-[#47745a] shrink-0" />
            <span>{selectedUniversity?.name || '上海师范大学'}</span>
            <ChevronDown
              className={`w-3 h-3 text-slate-400 transition-transform ${
                openPopover === 'university' ? 'rotate-180 text-[#234d40]' : ''
              }`}
            />
          </button>

          {openPopover === 'university' && (
            <div
              role="dialog"
              aria-label="选择大学"
              className="absolute left-4 right-4 sm:left-0 sm:right-auto top-full mt-1.5 sm:w-80 rounded-2xl bg-[#fffefa] border border-[#dfe3d5] shadow-xl p-3 z-50"
            >
              <div className="flex items-center justify-between px-1 pb-2 border-b border-[#eff0e7]">
                <span className="text-xs font-bold text-[#253a32] flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-[#47745a]" />
                  选择大学
                </span>
                <span className="text-[11px] text-[#87937b]">共 {universities.length} 所</span>
              </div>

              <div className="relative mt-2.5">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8b9880]" />
                <input
                  type="text"
                  autoFocus
                  value={universityQuery}
                  onChange={(event) => setUniversityQuery(event.target.value)}
                  placeholder="搜索大学名称…"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#e4e6da] rounded-xl outline-none focus:border-[#47745a] text-[#253a32] placeholder:text-[#9aa18f]"
                />
              </div>

              <div className="mt-2 max-h-56 overflow-y-auto divide-y divide-[#f3f4ee]">
                {filteredUniversities.length === 0 ? (
                  <p className="py-6 text-center text-[11px] text-[#8c9a7d]">
                    未找到匹配的大学，可在后台录入。
                  </p>
                ) : (
                  filteredUniversities.map((univ) => {
                    const isSelected = univ.id === selectedUniversity?.id;
                    return (
                      <button
                        key={univ.id}
                        type="button"
                        onClick={() => {
                          setUniversity(univ.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full text-left px-2.5 py-2.5 rounded-xl flex items-center justify-between gap-2 transition ${
                          isSelected
                            ? 'bg-[#eaf0e5] text-[#234d40] font-semibold'
                            : 'hover:bg-[#f6f7f2] text-[#253a32]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs truncate">{univ.name}</div>
                          <div className="text-[10px] text-[#87937b] mt-0.5">
                            {[univ.city, `${univ.campuses.length} 个校区`].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#234d40] shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />

        {/* Level 2: Campus Popover Trigger (belongs to selected University) */}
        <div className="sm:relative">
          <button
            type="button"
            onClick={() => togglePopover('campus')}
            aria-expanded={openPopover === 'campus'}
            aria-haspopup="dialog"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg font-medium transition ${
              openPopover === 'campus'
                ? 'bg-[#eaf0e5] text-[#234d40]'
                : 'text-slate-700 hover:bg-[#f2f4ec] hover:text-[#234d40]'
            }`}
            title="点击选择或搜索校区"
          >
            <span>{selectedCampus?.name || '暂无校区'}</span>
            <ChevronDown
              className={`w-3 h-3 text-slate-400 transition-transform ${
                openPopover === 'campus' ? 'rotate-180 text-[#234d40]' : ''
              }`}
            />
          </button>

          {openPopover === 'campus' && (
            <div
              role="dialog"
              aria-label="选择校区"
              className="absolute left-4 right-4 sm:left-0 sm:right-auto top-full mt-1.5 sm:w-80 rounded-2xl bg-[#fffefa] border border-[#dfe3d5] shadow-xl p-3 z-50"
            >
              <div className="flex items-center justify-between px-1 pb-2 border-b border-[#eff0e7]">
                <span className="text-xs font-bold text-[#253a32] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#47745a]" />
                  选择校区
                </span>
                <span className="text-[11px] text-[#87937b] truncate max-w-[140px]">
                  {selectedUniversity?.name}
                </span>
              </div>

              <div className="relative mt-2.5">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8b9880]" />
                <input
                  type="text"
                  autoFocus
                  value={campusQuery}
                  onChange={(event) => setCampusQuery(event.target.value)}
                  placeholder="搜索校区名称…"
                  className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#e4e6da] rounded-xl outline-none focus:border-[#47745a] text-[#253a32] placeholder:text-[#9aa18f]"
                />
              </div>

              <div className="mt-2 max-h-56 overflow-y-auto divide-y divide-[#f3f4ee]">
                {availableCampuses.length === 0 ? (
                  <p className="py-6 text-center text-[11px] text-[#8c9a7d]">
                    {selectedUniversity?.name || '该大学'}暂未录入校区，请先在后台添加校区。
                  </p>
                ) : filteredCampuses.length === 0 ? (
                  <p className="py-6 text-center text-[11px] text-[#8c9a7d]">
                    未找到匹配的校区。
                  </p>
                ) : (
                  filteredCampuses.map((campus) => {
                    const isSelected = campus.id === selectedCampus?.id;
                    return (
                      <button
                        key={campus.id}
                        type="button"
                        onClick={() => {
                          setCampus(campus.id);
                          setOpenPopover(null);
                        }}
                        className={`w-full text-left px-2.5 py-2.5 rounded-xl flex items-center justify-between gap-2 transition ${
                          isSelected
                            ? 'bg-[#eaf0e5] text-[#234d40] font-semibold'
                            : 'hover:bg-[#f6f7f2] text-[#253a32]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs truncate">{campus.name}</span>
                          {campus.isPilot && (
                            <span className="px-1.5 py-0.5 rounded bg-[#f2ead6] text-[#7a5d2e] text-[10px] font-semibold shrink-0">
                              试点
                            </span>
                          )}
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#234d40] shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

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
          ) : currentCanteenName ? (
            <>
              <button
                type="button"
                onClick={onNavigateHome}
                className="hover:text-[#234d40] hover:underline underline-offset-4 text-slate-600 transition"
              >
                校园食堂与店铺
              </button>
              <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
              <span className="font-semibold text-[#234d40]">{currentCanteenName}</span>
            </>
          ) : (
            <button
              type="button"
              onClick={onNavigateHome}
              className="font-semibold text-[#234d40] hover:underline underline-offset-4"
            >
              校园食堂与店铺
            </button>
          )
        ) : activeTab === 'ai' ? (
            <span className="font-semibold text-[#234d40]">下一顿 · 按口味和预算推荐</span>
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
