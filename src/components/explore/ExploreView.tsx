import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useRouter } from '../../context/RouterContext';
import type { Stall } from '../../types';
import { StallCard } from './StallCard';
import { CampusMapBrowser } from './CampusMapBrowser';
import { FormalCatalogPanel, StudentDishCard } from './FormalCatalogPanel';
import { CanteenDetailView } from './CanteenDetailView';
import { canteenDirectory as canteens4317, canteenDirectoryIds } from '../../data/canteenDirectory';
import { Search, SlidersHorizontal, Sparkles, ArrowRight, Map, Rows3, Plus, Heart, MapPin, Dice5, FileCheck2 } from 'lucide-react';
import { getRandomCatalogDish, type Mvp2CandidateSnapshot } from '../../services/campusData';

interface ExploreViewProps {
  searchQuery: string;
  mapVisit: number;
  selectedPlaceId: string | null;
  selectedCanteenId: string | null;
  onSelectPlace: (placeId: string) => void;
  onSelectCanteen: (canteenId: string | null) => void;
  onOpenCanteen: (canteenId: string) => void;
  onOpenMap: (placeId?: string) => void;
  onRecommend: () => void;
  currentSubView: 'canteens' | 'map' | 'stalls';
  onSubViewChange: (view: 'canteens' | 'map' | 'stalls') => void;
}

export { canteenDirectoryIds };



export const ExploreView: React.FC<ExploreViewProps> = ({
  searchQuery,
  mapVisit,
  selectedPlaceId,
  selectedCanteenId,
  onSelectPlace,
  onSelectCanteen,
  onOpenCanteen,
  onOpenMap,
  onRecommend,
  currentSubView,
  onSubViewChange,
}) => {
  const { stalls, stallsReady, stallsError, filteredStalls, selectedCampus, setIsContributeModalOpen, currentUser, toggleFavoriteCanteen, openAuthModal } = useApp();
  const { navigate } = useRouter();
  const openStall = (stall: Stall) => navigate({ name: 'stall', stallId: stall.id });
  const view = currentSubView;
  const setView = onSubViewChange;
  const [sortBy, setSortBy] = useState<'rating' | 'price_asc' | 'popular'>('popular');
  const [selectedTag, setSelectedTag] = useState('全部');
  const [showFormalCatalog, setShowFormalCatalog] = useState<boolean>(true);
  const canteenHeading = useRef<HTMLHeadingElement>(null);
  const [canteenJump, setCanteenJump] = useState(0);
  const campusDirectory = selectedCampus?.id === 'shnu-fengxian' ? canteens4317 : [];
  const canteenCount = campusDirectory.filter(place => place.id.startsWith('canteen-')).length;
  const campusStalls = stalls.filter(stall => stall.campusId === selectedCampus?.id);
  const standaloneShops = campusDirectory.filter(place => place.id.startsWith('shop-') &&
    !campusStalls.some(stall => stall.areaId === place.areaId));
  const shopCount = stallsReady && !stallsError
    ? String(campusStalls.length + standaloneShops.length).padStart(2, '0')
    : '—';

  useEffect(() => {
    if (!canteenJump || currentSubView !== 'canteens' || selectedCanteenId) return;
    const frame = window.requestAnimationFrame(() => {
      const heading = canteenHeading.current;
      if (!heading) return;
      const navbar = document.getElementById('site-navbar');
      if (navbar) heading.style.scrollMarginTop = `${navbar.getBoundingClientRect().height + 16}px`;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
      setCanteenJump(0);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [canteenJump, currentSubView, selectedCanteenId]);
  const [randomDish, setRandomDish] = useState<Mvp2CandidateSnapshot | null>(null);
  const [randomStatus, setRandomStatus] = useState('');
  const [randomLoading, setRandomLoading] = useState(false);

  const drawDish = async () => {
    setRandomLoading(true);
    setRandomStatus('正在抽取菜品…');
    try {
      const item = await getRandomCatalogDish(randomDish?.dishId);
      setRandomDish(item);
      setRandomStatus(item ? '' : '当前暂无可抽取的菜品。');
    } catch {
      setRandomStatus('抽取失败，请再试一次。');
    } finally {
      setRandomLoading(false);
    }
  };

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    toggleFavoriteCanteen(id);
  };

  const tags = useMemo(
    () => ['全部', ...Array.from(new Set(filteredStalls.flatMap((stall) => stall.tags))).slice(0, 7)],
    [filteredStalls]
  );

  const resultStalls = useMemo(() => {
    return filteredStalls
      .filter((stall) => {
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          [
            stall.name,
            stall.description,
            ...stall.tags,
            ...stall.dishes.flatMap((dish) => [dish.name, dish.taste, ...dish.ingredients]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(q);
        return matchesSearch && (selectedTag === '全部' || stall.tags.includes(selectedTag));
      })
      .sort((a, b) =>
        sortBy === 'rating'
          ? b.rating - a.rating
          : sortBy === 'price_asc'
          ? a.averagePrice - b.averagePrice
          : b.rating * b.portionScore - a.rating * a.portionScore
      );
  }, [filteredStalls, searchQuery, selectedTag, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* 4317-Style Hero Banner */}
      <section className="grid relative overflow-hidden rounded-2xl bg-[#eeeedd] border border-[#e2e2cb] p-7 sm:p-10 grid-cols-1 md:grid-cols-12 gap-6 min-h-[300px]">
        <div className="md:col-span-7 flex flex-col justify-center z-10">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest text-[#647660]">
            <span className="w-5 h-[1.5px] bg-[#849679]"></span>
            <span>一日三餐，认真对待</span>
          </div>

          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-[#253a32] tracking-tight leading-snug">
            今天，<br />也要<span className="text-[#234d40]">好好吃饭。</span>
          </h1>

          <p className="mt-3 text-xs sm:text-sm text-[#6d7b60] leading-relaxed">
            从{selectedCampus?.name || '当前校区'}的食堂与校内店铺，找到这一顿的小期待。<br />少一点纠结，多一点好滋味。
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={onRecommend}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#bd4a2f] hover:bg-[#a83f27] text-white text-xs font-bold transition shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              帮我选一处 ↗
            </button>
            <button
              onClick={() => {
                if (view !== 'canteens' || selectedCanteenId) onSelectCanteen(null);
                setCanteenJump(jump => jump + 1);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-[#234d40] hover:bg-black/5 transition"
            >
              逛逛食堂 →
            </button>
          </div>

          <small className="mt-4 text-[10px] text-[#7b8769] block">✦ 先选目的地，再到窗口确认今日供应</small>
        </div>

        {/* Hero Visual Art Graphic (4317 style) */}
        <div className="md:col-span-5 relative flex items-center justify-center min-h-[200px]">
          <div className="orbit"></div>
          <span className="art-word hidden sm:inline">ENJOY<br />YOUR MEAL</span>
          <img
            src="/assets/bowl.svg"
            alt=""
            className="w-48 sm:w-64 max-w-full drop-shadow-md z-10 transform -rotate-6"
          />
          <div className="art-label hidden sm:block">
            <span>饭要一口一口吃</span>
            <small>TAKE YOUR TIME.</small>
          </div>
          <span className="art-star hidden sm:inline absolute top-1 right-2 text-2xl text-[#a3af85]">✳</span>
        </div>
      </section>

      {/* 4317-Style Intro Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 items-center gap-4 py-4 px-2 border-b border-[#e7e8df] text-xs text-[#828e76]">
        <div className="flex items-center gap-3 border-r border-[#e7e8df] pr-4">
          <strong className="text-2xl font-serif text-[#253a32]">{String(canteenCount).padStart(2, '0')}</strong>
          <span>处校园食堂</span>
        </div>
        <div className="flex items-center gap-3 border-r border-[#e7e8df] pr-4">
          <strong className="text-2xl font-serif text-[#253a32]">{shopCount}</strong>
          <span>家店铺与档口</span>
        </div>
        <div className="flex items-center gap-3 border-r border-[#e7e8df] pr-4">
          <strong className="text-lg font-semibold text-[#74865d]">地图</strong>
          <span>按位置探索</span>
        </div>
        <div className="text-[11px] text-[#687762] leading-tight pl-2">
          校园餐饮位置、楼层与窗口，一页轻松浏览。
        </div>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#e7e8df]">
        <button
          onClick={() => {
            onSelectCanteen(null);
            setView('canteens');
          }}
          className={`px-4 py-3 -mb-px border-b-2 text-xs font-bold flex items-center gap-2 transition ${
            view === 'canteens' ? 'border-[#234d40] text-[#234d40]' : 'border-transparent text-[#78856e] hover:text-[#253a32]'
          }`}
        >
          <span>▦</span> {selectedCampus?.id === 'shnu-fengxian' || !selectedCampus ? '奉贤食堂目录' : `${selectedCampus.name.replace(/校区$/, '')}食堂目录`}
        </button>
        <button
          onClick={() => onOpenMap()}
          className={`px-4 py-3 -mb-px border-b-2 text-xs font-bold flex items-center gap-2 transition ${
            view === 'map' ? 'border-[#234d40] text-[#234d40]' : 'border-transparent text-[#78856e] hover:text-[#253a32]'
          }`}
        >
          <Map className="w-3.5 h-3.5" /> 校园地图
        </button>
        <button
          onClick={() => setView('stalls')}
          className={`px-4 py-3 -mb-px border-b-2 text-xs font-bold flex items-center gap-2 transition ${
            view === 'stalls' ? 'border-[#234d40] text-[#234d40]' : 'border-transparent text-[#78856e] hover:text-[#253a32]'
          }`}
        >
          <Rows3 className="w-3.5 h-3.5" /> 全部窗口清单 ({resultStalls.length})
        </button>
        <button
          onClick={() => setShowFormalCatalog((visible) => !visible)}
          className={`px-4 py-3 -mb-px border-b-2 text-xs font-bold flex items-center gap-2 transition ${
            showFormalCatalog ? 'border-[#bd4a2f] text-[#bd4a2f]' : 'border-transparent text-[#78856e] hover:text-[#253a32]'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5" /> M01 已核验目录与选餐
        </button>
        <button
          onClick={() => setIsContributeModalOpen(true)}
          className="ml-auto mb-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#234d40] hover:bg-[#eaf0e5] transition border border-[#d6deca]"
        >
          <Plus className="w-3.5 h-3.5" /> 投稿菜品
        </button>
      </div>

      {showFormalCatalog && (
        <div>
          <FormalCatalogPanel
            campusId={selectedCampus?.id || ''}
            stalls={campusStalls}
          />
        </div>
      )}

      {/* View 1: 4317 Canteens Directory with Right Rail (or Selected Canteen) */}
      {view === 'canteens' && (() => {
        const activeCanteen =
          selectedCampus?.id === 'shnu-fengxian' && selectedCanteenId
            ? canteens4317.find((item) => item.id === selectedCanteenId) || null
            : null;
        if (activeCanteen) {
          return (
            <CanteenDetailView
              canteen={activeCanteen}
              campusId={selectedCampus?.id || ''}
              stalls={filteredStalls}
              searchQuery={searchQuery}
              onBack={() => onSelectCanteen(null)}
              onSelectStall={openStall}
            />
          );
        }
        return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] tracking-widest text-[#81936f] font-semibold">CAMPUS CANTEENS</span>
                <h2 ref={canteenHeading} tabIndex={-1} className="scroll-mt-36 text-xl font-bold text-[#253a32] lg:scroll-mt-20">从这里，开启一顿好饭</h2>
              </div>
              <button
                onClick={() => setView('stalls')}
                className="text-xs text-[#5b7350] hover:underline font-semibold"
              >
                查看具体窗口列表 ↗
              </button>
            </div>

            {/* 4317 Canteen Cards Grid */}
            {selectedCampus?.id === 'shnu-fengxian' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {campusDirectory.map((c) => {
                  const isFav = !!currentUser?.favorites?.canteenIds?.includes(c.id);
                  return (
                    <article
                      key={c.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenCanteen(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenCanteen(c.id);
                        }
                      }}
                      className="cursor-pointer bg-[#fffefa] border border-[#e7e7df] rounded-2xl overflow-hidden hover:-translate-y-1 hover:shadow-md hover:border-[#cdd7be] transition duration-200 focus:outline-none focus:ring-2 focus:ring-[#234d40]/30"
                    >
                      {/* Visual Header */}
                      <div className={`h-36 relative overflow-hidden ${c.accent}`}>
                        <span className="absolute left-5 top-3.5 font-serif text-3xl text-[#3c4c38]/30 font-bold">
                          {c.number}
                        </span>
                        <span className="absolute left-5 top-14 font-serif text-[10px] tracking-widest text-[#59664b]/60">
                          FENGXIAN<br />CANTEEN
                        </span>
                        <img
                          src="/assets/bowl.svg"
                          alt={c.name}
                          className="w-40 absolute -right-3 -top-2 transform rotate-6 drop-shadow-sm opacity-90"
                        />
                        <span className="absolute bottom-3 left-4 bg-white/80 backdrop-blur-sm text-[#727f63] px-2.5 py-0.5 text-[10px] rounded font-semibold">
                          {c.badge}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => toggleFavorite(c.id, e)}
                          aria-label={isFav ? `取消收藏${c.name}` : `收藏${c.name}`}
                          className={`absolute right-3 top-3 w-8 h-8 rounded-full bg-white/80 flex items-center justify-center text-sm transition ${
                            isFav ? 'text-[#d36d52]' : 'text-[#859576] hover:bg-white'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-lg font-bold text-[#253a32]">{c.name}</h3>
                          <span className="text-[10px] text-[#9b8d6c]">校内餐饮</span>
                        </div>
                        <p className="text-xs text-[#879676]">{c.subtitle}</p>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {c.tags.map((t) => (
                            <span key={t} className="text-[10px] px-2 py-0.5 rounded bg-[#f1f3eb] text-[#768965]">
                              {t}
                            </span>
                          ))}
                        </div>

                        <div className="border-t border-[#eff0e7] pt-3 mt-3 flex items-center justify-between text-xs">
                          <small className="text-[#8b9b79]">{c.floorsText}</small>
                          <span className="text-[#5b7350] font-semibold inline-flex items-center gap-1">
                            进入食堂 <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#fffefa] border border-dashed border-[#dce0d2] py-14 px-6 text-center text-xs text-[#78856e]">
                <p className="text-sm font-bold text-[#253a32]">{selectedCampus ? `${selectedCampus.name}暂未录入食堂目录` : '请先在上方或后台录入并选择校区'}</p>
                <p className="mt-1">当前仅上海师范大学奉贤校区已录入完整食堂与店铺目录。</p>
              </div>
            )}
          </div>

          {/* 4317 Right Rail */}
          <aside className="lg:col-span-4 space-y-5">
            {/* Random Card */}
            <div className="bg-[#e9eedf] border border-[#dde4d2] rounded-2xl p-6 relative overflow-hidden">
              <span className="text-[10px] tracking-wider text-[#7c9069] font-bold">A LITTLE SURPRISE</span>
              <Dice5 className="w-16 h-16 absolute right-3 top-6 text-[#c1cfa9] transform rotate-12" />
              <h3 className="text-xl font-bold text-[#253a32] mt-4 mb-2">选择困难？<br />让随机来帮忙。</h3>
              <p className="text-xs text-[#82956d] leading-relaxed">
                随机抽取一道有价格、正常供应的奉贤菜品。
              </p>
              <button
                type="button"
                onClick={drawDish}
                disabled={randomLoading}
                className="mt-5 w-full py-2.5 rounded-xl bg-[#234d40] hover:bg-[#1a3b31] text-white text-xs font-bold transition disabled:opacity-60"
              >
                {randomDish ? '换一道菜' : '随机抽一道菜'}
              </button>
              <div aria-live="polite">
                {randomStatus && <p className="mt-3 text-xs text-[#4b5b44]">{randomStatus}</p>}
                {randomDish && (
                  <div className="mt-3 rounded-xl border border-[#dce3d0] bg-white">
                    <StudentDishCard name={randomDish.name} stallName={randomDish.stallName}
                      canteenName={randomDish.canteenName} floor={randomDish.floor}
                      priceFen={randomDish.price.amountFen} stallId={randomDish.stallId} />
                  </div>
                )}
              </div>
            </div>

            {/* Progress / Map Card */}
            <div className="bg-[#fffefa] border border-[#e7e8df] rounded-2xl p-6 space-y-3">
              <span className="text-[10px] tracking-wider text-[#7c9069] font-bold">FENGXIAN CAMPUS</span>
              <h3 className="text-base font-bold text-[#253a32]">按位置，发现好味道</h3>
              <p className="text-xs text-[#8e9f7a] leading-relaxed">
                查看紫藤、金桂、玉兰、海棠与师大小厨在手绘校园地图上的准确位置。
              </p>
              <button
                onClick={() => onOpenMap()}
                className="text-xs font-bold text-[#5b7350] hover:underline inline-flex items-center gap-1"
              >
                打开校园地图 →
              </button>
            </div>

            {/* Quiet Note */}
            <div className="p-4 bg-[#eff2e7] border border-[#e1e6d7] rounded-xl text-xs text-[#7a9166] flex gap-3 items-start">
              <span className="text-lg leading-none">↗</span>
              <div>
                <strong>知道最新的窗口信息？</strong>
                <p className="text-[11px] text-[#8ca476] mt-0.5">
                  欢迎通过“资料共建”补充真实线索与窗口菜品。
                </p>
                <button
                  onClick={() => setIsContributeModalOpen(true)}
                  className="mt-2 text-xs font-semibold text-[#234d40] hover:underline"
                >
                  留一条待核验线索 →
                </button>
              </div>
            </div>
          </aside>
        </div>
        );
      })()}

      {/* View 2: Interactive Campus Map Browser */}
      {view === 'map' && (
        <CampusMapBrowser
          key={mapVisit}
          campusId={selectedCampus?.id || ''}
          campusName={selectedCampus?.name || '当前校区'}
          stalls={filteredStalls}
          selectedPlaceId={selectedPlaceId}
          onSelectPlace={onSelectPlace}
          onOpenStall={openStall}
        />
      )}

      {/* View 3: Detailed Stalls List with Filtering */}
      {view === 'stalls' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#253a32]">食堂窗口与菜单</h2>
              <p className="mt-1 text-xs text-[#859477]">按窗口浏览今日菜单与同学真实评价</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#859477]">
              <SlidersHorizontal className="w-4 h-4" />
              <span>排序</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="bg-white border border-[#e7e7e1] rounded-lg px-2.5 py-1.5 text-xs text-[#253a32] outline-none"
              >
                <option value="popular">综合推荐</option>
                <option value="rating">评分较高</option>
                <option value="price_asc">人均较低</option>
              </select>
            </label>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {tags.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  selectedTag === tag
                    ? 'bg-[#234d40] text-white'
                    : 'bg-white border border-[#e7e7e1] text-[#73806c] hover:border-[#b7c9ba]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {searchQuery && (
            <div className="flex items-center gap-2 text-xs text-[#859477]">
              <Search className="w-3.5 h-3.5" />
              “{searchQuery}” 相关窗口：{resultStalls.length} 个
            </div>
          )}

          {resultStalls.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {resultStalls.map((stall) => (
                <StallCard key={stall.id} stall={stall} onSelect={openStall} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-[#ecebe6] py-16 text-center text-[#82976c]">
              <Search className="w-8 h-8 text-[#a5b397] mx-auto mb-3" />
              <p className="font-bold">没有找到相关窗口</p>
              <p className="mt-1 text-xs text-[#859477]">试试换个关键词或重置标签筛选。</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
