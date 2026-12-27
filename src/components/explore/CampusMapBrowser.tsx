import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, MapPin, Utensils, X } from 'lucide-react';
import { getCampusMap } from '../../services/campus';
import type { CampusMapData } from '../../services/campus';
import type { Stall } from '../../types';

type MapPage = 'campus' | 'floors' | 'windows';

interface CampusMapBrowserProps {
  campusId: string;
  campusName: string;
  stalls: Stall[];
  selectedPlaceId: string | null;
  onSelectPlace: (placeId: string) => void;
  onOpenStall: (stall: Stall) => void;
}

export const CampusMapBrowser: React.FC<CampusMapBrowserProps> = ({ campusId, campusName, stalls, selectedPlaceId, onSelectPlace, onOpenStall }) => {
  const mapSection = useRef<HTMLElement>(null);
  const [mapData, setMapData] = useState<CampusMapData | null>(null);
  const [page, setPage] = useState<MapPage>('campus');
  const [activePlaceId, setActivePlaceId] = useState<string | null>(selectedPlaceId);
  const [selectedFloor, setSelectedFloor] = useState(1);
  const [selectedWindow, setSelectedWindow] = useState<Stall | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const section = mapSection.current;
      if (!section) return;
      const navbar = document.getElementById('site-navbar');
      if (navbar) section.style.scrollMarginTop = `${navbar.getBoundingClientRect().height + 12}px`;
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let active = true;
    if (!campusId) {
      setMapData(null);
      return () => { active = false; };
    }
    const loadMap = () => getCampusMap(campusId).then((data) => { if (active) setMapData(data); }).catch(() => { if (active) setMapData(null); });
    loadMap();
    window.addEventListener('chisha:catalog-updated', loadMap);
    return () => { active = false; window.removeEventListener('chisha:catalog-updated', loadMap); };
  }, [campusId]);

  useEffect(() => {
    if (!mapData) return;
    const place = mapData.places.find((item) => item.id === selectedPlaceId) || mapData.places[0];
    setActivePlaceId(place?.id || null);
  }, [mapData, selectedPlaceId]);

  const activePlace = mapData?.places.find((item) => item.id === activePlaceId) || null;
  const floor = activePlace?.floors.find((item) => item.number === selectedFloor);
  const floorWindows = useMemo(() => (floor?.windows || []).map((item) => ({
    stall: stalls.find((stall) => stall.id === item.stallId && stall.areaId === activePlace?.areaId),
  })).filter((entry): entry is { stall: Stall } => !!entry.stall), [floor, stalls, activePlace?.areaId]);

  const openPlace = (placeId: string) => {
    const place = mapData?.places.find((item) => item.id === placeId);
    if (!place) return;
    setActivePlaceId(placeId);
    onSelectPlace(placeId);
    setSelectedFloor(place.floors[0]?.number || 1);
    setSelectedWindow(null);
    setPage('floors');
  };

  return <section ref={mapSection} tabIndex={-1} aria-labelledby="campus-map-heading" className="scroll-mt-36 lg:scroll-mt-20 rounded-[28px] bg-white border border-[#e8e8e1] overflow-hidden shadow-sm">
    <div className="px-5 sm:px-7 py-5 border-b border-[#eeede8] flex items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          {page !== 'campus' && <button onClick={() => { setPage('campus'); setSelectedWindow(null); }} className="inline-flex items-center gap-1 hover:text-[#234b39]"><ArrowLeft className="w-3.5 h-3.5"/>校园地图</button>}
          {page === 'windows' && <><ChevronRight className="w-3 h-3"/><button onClick={() => { setPage('floors'); setSelectedWindow(null); }} className="hover:text-[#234b39]">{activePlace?.name || '校内食堂'}</button></>}
        </div>
        <h2 id="campus-map-heading" className="mt-1 text-lg sm:text-xl font-bold text-[#252a26]">{page === 'campus' ? `${campusName}地图` : page === 'floors' ? (activePlace?.name || '校内食堂') : `${activePlace?.name || '校内食堂'}${activePlace?.kind === 'shop' ? '' : ` · ${selectedFloor}楼`}`}</h2>
        <p className="mt-1 text-sm text-slate-500">{page === 'campus' ? '点击地图上的餐饮地点，查看楼层与窗口' : page === 'floors' ? '选择楼层，浏览对应窗口' : '选择窗口，查看菜单和菜品信息'}</p>
      </div>
      {page !== 'campus' && <button onClick={() => { setPage('campus'); setSelectedWindow(null); }} className="shrink-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#47745a] hover:text-[#234b39]"><MapPin className="w-4 h-4"/>返回校园地图</button>}
    </div>

    {page === 'campus' && <div className="p-3 sm:p-5">
      <div className="relative rounded-2xl overflow-hidden bg-[#edf1e9] min-h-[300px]">
        {mapData ? <>
          <img src={mapData.imageUrl} alt={`${campusName}校园平面图`} className="block w-full h-auto min-h-[300px] object-contain" />
          {mapData.places.map((place, index) => <button key={place.id} onClick={() => openPlace(place.id)} style={{ left: `${place.x}%`, top: `${place.y}%` }} className="absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center" aria-label={`进入${place.name}`}>
            <span className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-[#234b39] text-white text-[11px] sm:text-sm font-semibold shadow-lg whitespace-nowrap group-hover:bg-[#193c2c] group-hover:scale-[1.03] transition flex items-center gap-1"><Utensils className="w-3.5 h-3.5"/>{place.name}<ArrowRight className="w-3 h-3"/></span>
            <span className="w-2.5 h-2.5 -mt-0.5 rotate-45 bg-[#234b39]" />
            <span className="sr-only">地图标记 {index + 1}</span>
          </button>)}
        </> : <div className="min-h-[300px] grid place-items-center text-sm text-slate-500">{campusId === 'shnu-fengxian' ? '校园地图暂时无法加载' : `${campusName || '当前校区'}暂未录入校园地图`}</div>}
      </div>
      <div className="px-1 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#47745a]"/>{campusName} · 紫藤苑、金桂苑、玉兰苑、师大小厨</span>
        {mapData?.sourceUrl && <a href={mapData.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-[#234b39]">食堂资料：上海师大后勤服务中心</a>}
      </div>
    </div>}

    {page === 'floors' && <div className="p-5 sm:p-7">
      <div className="grid sm:grid-cols-2 gap-4">
        {(activePlace?.floors || []).map((item) => {
          const count = item.windows.filter((window) => stalls.some((stall) => stall.id === window.stallId && stall.areaId === activePlace?.areaId)).length;
          return <button key={item.number} onClick={() => { setSelectedFloor(item.number); setPage('windows'); }} className="group p-5 sm:p-6 min-h-36 rounded-2xl border border-[#e7e7e1] bg-[#faf9f6] hover:bg-[#eaf0eb] hover:border-[#b7c9ba] text-left transition flex items-center justify-between">
            <span><span className="block text-2xl font-bold text-[#234b39]">{item.label}</span><span className="mt-2 block text-sm text-slate-500">{count ? `${count} 个窗口` : '查看本层窗口'}</span></span>
            <span className="w-10 h-10 rounded-xl bg-white text-[#47745a] grid place-items-center group-hover:bg-[#234b39] group-hover:text-white transition"><ArrowRight className="w-5 h-5"/></span>
          </button>;
        })}
      </div>
    </div>}

    {page === 'windows' && <div className="p-4 sm:p-7">
      <div className="relative min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden bg-[#f4f3ee] border border-[#e8e7df]">
        {floorWindows.length ? <div className="grid sm:grid-cols-2 gap-3 p-4 sm:p-5">
          {floorWindows.map(({ stall }) => <button key={stall.id} onClick={() => setSelectedWindow(stall)} className="min-h-[76px] px-4 py-3 rounded-2xl bg-white border border-[#e1e3dc] shadow-sm hover:border-[#47745a] hover:shadow-md transition text-left flex items-center gap-3">
            <span className="w-9 h-9 shrink-0 rounded-xl bg-[#eaf0eb] text-[#234b39] grid place-items-center"><Utensils className="w-4 h-4"/></span>
            <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{stall.name}</span><span className="mt-1 block text-xs text-slate-500">{stall.windowNumber}</span></span>
            <ChevronRight className="ml-auto w-4 h-4 text-slate-400"/>
          </button>)}
        </div> : <p className="min-h-[160px] grid place-items-center px-5 text-center text-sm text-slate-500">本层窗口资料尚未录入</p>}
      </div>
      <div className="mt-4 flex items-center gap-2 overflow-x-auto">
        {(activePlace?.floors || []).map((item) => <button key={item.number} onClick={() => setSelectedFloor(item.number)} className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium ${selectedFloor === item.number ? 'bg-[#234b39] text-white' : 'bg-[#f4f4f0] text-slate-600 hover:bg-[#eaf0eb]'}`}>{item.label}</button>)}
        <span className="ml-auto hidden sm:inline text-xs text-slate-400">选择窗口查看菜单</span>
      </div>
    </div>}

    {selectedWindow && <div className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedWindow(null); }}>
      <div role="dialog" aria-modal="true" aria-label={`${selectedWindow.name}菜单`} className="bg-[#faf9f6] rounded-t-[28px] sm:rounded-[28px] w-full sm:max-w-xl max-h-[88vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-[#faf9f6]/95 backdrop-blur px-5 sm:px-7 py-4 border-b border-[#e8e7df] flex items-start justify-between gap-4">
          <div><p className="text-xs text-[#47745a]">{activePlace?.name || '校内食堂'}{activePlace?.kind === 'shop' ? '' : ` · ${selectedFloor}楼`}</p><h3 className="mt-1 text-lg font-bold text-slate-900">{selectedWindow.name}</h3><p className="mt-1 text-xs text-slate-500">{selectedWindow.windowNumber}</p></div>
          <button onClick={() => setSelectedWindow(null)} className="p-2 rounded-full hover:bg-slate-200/70 text-slate-500" aria-label="关闭菜单"><X className="w-5 h-5"/></button>
        </div>
        <div className="p-5 sm:p-7 space-y-4">
          {selectedWindow.dishes.map((dish) => <article key={dish.id} className="flex gap-4 p-3 rounded-2xl bg-white border border-[#eae9e3]">
            <img src={dish.imageUrl} alt={dish.name} className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-cover bg-slate-100" />
            <div className="min-w-0 flex-1 py-1"><div className="flex justify-between gap-2"><h4 className="font-semibold text-sm text-slate-900">{dish.name}</h4><span className="shrink-0 text-sm font-bold text-[#47745a]">¥{dish.price}</span></div><p className="mt-1 text-xs text-slate-500">{dish.taste}</p><p className="mt-2 text-[11px] text-slate-400 line-clamp-2">食材：{dish.ingredients.join('、')}</p></div>
          </article>)}
          {selectedWindow.dishes.length === 0 && <p className="py-8 text-center text-sm text-slate-500">菜单资料还没有添加。</p>}
          <button onClick={() => { onOpenStall(selectedWindow); setSelectedWindow(null); }} className="w-full py-3 rounded-xl bg-[#234b39] hover:bg-[#193c2c] text-white text-sm font-semibold transition flex items-center justify-center gap-2">查看窗口与全部评价<ChevronRight className="w-4 h-4"/></button>
        </div>
      </div>
    </div>}
  </section>;
};
