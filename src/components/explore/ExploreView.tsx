import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StallCard } from './StallCard';
import { CampusMapBrowser } from './CampusMapBrowser';
import { Search, SlidersHorizontal, Sparkles, ArrowRight, Map, Rows3, Plus } from 'lucide-react';

interface ExploreViewProps {
  searchQuery: string;
  startMapPage: 'campus' | 'floors';
  selectedPlaceId: string | null;
  onSelectPlace: (placeId: string) => void;
  onRecommend: () => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({ searchQuery, startMapPage, selectedPlaceId, onSelectPlace, onRecommend }) => {
  const { filteredStalls, selectedCampus, setSelectedStall, setIsContributeModalOpen } = useApp();
  const [view, setView] = useState<'map' | 'list'>('map');
  const [sortBy, setSortBy] = useState<'rating' | 'price_asc' | 'popular'>('popular');
  const [selectedTag, setSelectedTag] = useState('全部');
  const tags = useMemo(() => ['全部', ...Array.from(new Set(filteredStalls.flatMap((stall) => stall.tags))).slice(0, 7)], [filteredStalls]);
  const resultStalls = useMemo(() => filteredStalls.filter((stall) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || [stall.name, stall.description, ...stall.tags, ...stall.dishes.flatMap((dish) => [dish.name, dish.taste, ...dish.ingredients])].join(' ').toLowerCase().includes(q);
    return matchesSearch && (selectedTag === '全部' || stall.tags.includes(selectedTag));
  }).sort((a, b) => sortBy === 'rating' ? b.rating - a.rating : sortBy === 'price_asc' ? a.averagePrice - b.averagePrice : b.rating * b.portionScore - a.rating * a.portionScore), [filteredStalls, searchQuery, selectedTag, sortBy]);

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
    <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div><p className="text-xs font-semibold tracking-wide text-[#47745a]">{selectedCampus.name}</p><h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#252a26]">今天这顿，想吃点什么？</h1><p className="mt-2 text-sm text-slate-500">从校园地图找到食堂，再看看窗口和菜单。</p></div>
      <button onClick={onRecommend} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#f1ede4] hover:bg-[#e9e2d4] text-sm font-semibold text-[#665536] transition"><Sparkles className="w-4 h-4"/>帮我选一选<ArrowRight className="w-4 h-4"/></button>
    </section>

    <div className="flex items-center gap-2 border-b border-[#e8e7df]">
      <button onClick={() => setView('map')} className={`px-4 py-3 -mb-px border-b-2 text-sm font-semibold flex items-center gap-2 transition ${view === 'map' ? 'border-[#47745a] text-[#234b39]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}><Map className="w-4 h-4"/>校园地图</button>
      <button onClick={() => setView('list')} className={`px-4 py-3 -mb-px border-b-2 text-sm font-semibold flex items-center gap-2 transition ${view === 'list' ? 'border-[#47745a] text-[#234b39]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}><Rows3 className="w-4 h-4"/>窗口列表</button>
      <button onClick={() => setIsContributeModalOpen(true)} className="ml-auto mb-2 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#47745a] hover:bg-[#eaf0eb]"><Plus className="w-3.5 h-3.5"/>补充菜单</button>
    </div>

    {view === 'map' ? <CampusMapBrowser campusId={selectedCampus.id} campusName={selectedCampus.name} stalls={filteredStalls} startAt={startMapPage} selectedPlaceId={selectedPlaceId} onSelectPlace={onSelectPlace} onOpenStall={setSelectedStall}/> : <section>
      <div className="flex items-end justify-between gap-4 mb-4"><div><h2 className="text-xl font-bold tracking-tight text-[#252a26]">食堂窗口</h2><p className="mt-1 text-sm text-slate-500">按窗口浏览菜单与同学评价</p></div><label className="flex items-center gap-2 text-xs text-slate-500"><SlidersHorizontal className="w-4 h-4"/><span className="hidden sm:inline">排序</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} className="bg-white border border-[#e7e7e1] rounded-lg px-2.5 py-2 text-sm text-slate-700 outline-none"><option value="popular">综合推荐</option><option value="rating">评分较高</option><option value="price_asc">人均较低</option></select></label></div>
      <div className="flex gap-2 overflow-x-auto pb-4">{tags.map((tag) => <button key={tag} onClick={() => setSelectedTag(tag)} className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-medium transition ${selectedTag === tag ? 'bg-[#234b39] text-white' : 'bg-white border border-[#e7e7e1] text-slate-600 hover:border-[#b7c9ba]'}`}>{tag}</button>)}</div>
      {searchQuery && <div className="flex items-center gap-2 text-sm text-slate-500 mb-4"><Search className="w-4 h-4"/>“{searchQuery}”相关窗口：{resultStalls.length} 个</div>}
      {resultStalls.length ? <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">{resultStalls.map((stall) => <StallCard key={stall.id} stall={stall} onSelect={setSelectedStall}/>)}</div> : <div className="rounded-3xl bg-white border border-[#ecebe6] py-16 text-center"><Search className="w-8 h-8 text-slate-300 mx-auto mb-3"/><p className="font-semibold text-slate-700">没有找到相关窗口</p><p className="mt-1 text-sm text-slate-500">换个关键词试试，或看看其他风味。</p></div>}
    </section>}
  </div>;
};
