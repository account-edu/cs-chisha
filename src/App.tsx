import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { RouterProvider, useRouter, Link } from './context/RouterContext';
import { Navbar } from './components/layout/Navbar';
import { CampusHierarchySelector } from './components/layout/CampusHierarchySelector';
import { ExploreView, canteenDirectoryIds } from './components/explore/ExploreView';
import { StallDetail } from './components/stall/StallDetail';
import { FormalCatalogPanel } from './components/explore/FormalCatalogPanel';
import { CommunityView } from './components/review/CommunityView';
import { ReviewDetailView } from './components/review/ReviewDetailView';
import { UserProfileView } from './components/profile/UserProfileView';
import { Footer } from './components/layout/Footer';
import { AuthModal } from './components/auth/AuthModal';
import { AdminModal } from './components/admin/AdminModal';
import { ContributeDishModal } from './components/stall/ContributeDishModal';
import { Toast } from './components/common/Toast';
import { backLabel, stallFallback, type AppRoute } from './services/routes';

const PLACE_NAMES: Record<string, string> = {
  'canteen-ziteng': '紫藤苑',
  'canteen-jingui': '金桂苑',
  'canteen-yulan': '玉兰苑',
  'canteen-haitang': '海棠苑',
  'shop-shida-xiaochu': '师大小厨',
};

const AREA_TO_PLACE: Record<string, string> = {
  'area-ziteng': 'canteen-ziteng',
  'area-jingui': 'canteen-jingui',
  'area-yulan': 'canteen-yulan',
  'area-hetang': 'canteen-haitang',
  'area-shida-xiaochu': 'shop-shida-xiaochu',
};

type NavTab = 'explore' | 'ai' | 'reviews' | 'profile';

const TAB_ROUTES: Record<NavTab, AppRoute> = {
  explore: { name: 'home' },
  ai: { name: 'nextMeal' },
  reviews: { name: 'reviews' },
  profile: { name: 'me' },
};

type NotFoundKind = 'route' | 'canteen' | 'stall';

const NotFoundPanel: React.FC<{ kind: NotFoundKind }> = ({ kind }) => {
  const title = kind === 'canteen' ? '找不到这个食堂' : kind === 'stall' ? '找不到这个档口' : '找不到这个页面';
  const detail = kind === 'canteen'
    ? '链接里的食堂不存在或已下线，请从食堂目录重新进入。'
    : kind === 'stall'
      ? '该档口可能已下线，或链接有误。可以回到窗口列表看看其他窗口。'
      : '地址可能写错了，或页面已经移动。';
  return (
    <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4" aria-label="页面未找到">
      <p className="text-[10px] tracking-widest text-[#81936f] font-semibold">PAGE NOT FOUND</p>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#253a32]">{title}</h1>
      <p className="text-sm text-[#6d7b60] leading-relaxed">{detail}</p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to={{ name: 'home' }}
          className="px-4 py-2 rounded-xl bg-[#234d40] hover:bg-[#193c2c] text-white text-xs font-bold transition"
        >
          返回发现首页
        </Link>
        <Link
          to={{ name: 'stalls' }}
          className="px-4 py-2 rounded-xl bg-white border border-[#c9d5bb] text-[#234d40] text-xs font-bold hover:bg-[#f4f7ec] transition"
        >
          查看窗口列表
        </Link>
      </div>
    </section>
  );
};

const AppContent: React.FC = () => {
  const { selectedStall, setSelectedStall, stalls, stallsReady, stallsError } = useApp();
  const { route, from, navigate, back } = useRouter();

  const [searchQuery, setSearchQuery] = useState(route.name === 'stalls' ? route.q ?? '' : '');
  const [mapVisit, setMapVisit] = useState(0);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(
    route.name === 'map' && route.placeId ? route.placeId : 'canteen-ziteng');

  // 路由 → 当前档口对象；加载完成前不能判定为 404
  const routeStallId = route.name === 'stall' ? route.stallId : null;
  const routeStall = routeStallId ? stalls.find((stall) => stall.id === routeStallId) ?? null : null;
  const stallLoading = routeStallId !== null && !stallsReady && !routeStall;
  const stallMissing = routeStallId !== null && stallsReady && !routeStall;

  useEffect(() => {
    if ((routeStall?.id ?? null) !== (selectedStall?.id ?? null)) setSelectedStall(routeStall);
  }, [routeStall, selectedStall, setSelectedStall]);

  useEffect(() => {
    if (route.name === 'stalls') {
      const q = route.q ?? '';
      setSearchQuery((prev) => (prev === q ? prev : q));
    }
  }, [route]);

  useEffect(() => {
    if (route.name === 'map' && route.placeId) setSelectedPlaceId(route.placeId);
  }, [route]);

  const activeTab: NavTab =
    route.name === 'nextMeal' ? 'ai' : route.name === 'reviews' || route.name === 'review' ? 'reviews' : route.name === 'me' ? 'profile' : 'explore';
  const exploreSubView: 'canteens' | 'map' | 'stalls' =
    route.name === 'map' ? 'map' : route.name === 'stalls' || route.name === 'stall' ? 'stalls' : 'canteens';
  const selectedCanteenId = route.name === 'canteen' ? route.canteenId : null;

  const canteenMissing = route.name === 'canteen' && !canteenDirectoryIds.includes(route.canteenId);
  const notFoundKind: NotFoundKind | null =
    route.name === 'notFound' ? 'route' : canteenMissing ? 'canteen' : stallMissing ? 'stall' : null;

  const goHome = () => navigate({ name: 'home' });
  const openCanteen = (canteenId: string) => navigate({ name: 'canteen', canteenId });
  const openMapView = (placeId?: string) => {
    if (placeId) setSelectedPlaceId(placeId);
    setMapVisit((visit) => visit + 1);
    navigate({ name: 'map', placeId: placeId ?? (route.name === 'map' ? route.placeId : undefined) });
  };

  const handleTabChange = (tab: NavTab) => navigate(TAB_ROUTES[tab]);

  const handleSubViewChange = (view: 'canteens' | 'map' | 'stalls') => {
    if (view === 'canteens') navigate({ name: 'canteens' });
    else if (view === 'map') openMapView();
    else navigate({ name: 'stalls', q: searchQuery.trim() || undefined });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (route.name === 'stalls') navigate({ name: 'stalls', q: value.trim() || undefined }, { replace: true });
  };

  const stallFallbackRoute = stallFallback(routeStall, AREA_TO_PLACE);
  const handleBackFromStall = () => {
    if (from) back();
    else navigate(stallFallbackRoute, { replace: true });
  };

  const currentPlaceName =
    routeStall?.areaName ||
    (selectedCanteenId ? PLACE_NAMES[selectedCanteenId] : null) ||
    (route.name === 'map' && selectedPlaceId ? PLACE_NAMES[selectedPlaceId] : null);

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f7f2] text-[#253a32]">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        exploreSubView={exploreSubView}
        currentPlaceName={currentPlaceName}
        currentStallName={routeStall?.name || selectedStall?.name || null}
        searchQuery={searchQuery}
        setSearchQuery={handleSearchChange}
        onGoHome={goHome}
        onBackFromStall={handleBackFromStall}
      />

      {/* University & Campus Dynamic Progressive Hierarchy Selector */}
      <CampusHierarchySelector
        currentPlaceName={currentPlaceName}
        currentCanteenName={selectedCanteenId ? PLACE_NAMES[selectedCanteenId] || null : null}
        currentStallName={routeStall?.name || selectedStall?.name || null}
        activeTab={activeTab}
        exploreSubView={exploreSubView}
        onNavigateHome={goHome}
        onNavigatePlace={() => {
          const areaId = routeStall?.areaId;
          const placeId = areaId ? AREA_TO_PLACE[areaId] || areaId : null;
          if (placeId && PLACE_NAMES[placeId]) openCanteen(placeId);
          else goHome();
        }}
        onOpenMap={() => openMapView()}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {notFoundKind ? (
          <NotFoundPanel kind={notFoundKind} />
        ) : (
          <>
            <div className={activeTab === 'explore' && !routeStall && !stallLoading ? '' : 'hidden'}>
              <ExploreView
                searchQuery={searchQuery}
                mapVisit={mapVisit}
                selectedPlaceId={selectedPlaceId}
                selectedCanteenId={selectedCanteenId}
                onSelectPlace={(placeId) => {
                  setSelectedPlaceId(placeId);
                  if (route.name === 'map') navigate({ name: 'map', placeId: placeId || undefined }, { replace: true });
                }}
                onSelectCanteen={(canteenId) => (canteenId ? openCanteen(canteenId) : navigate({ name: 'canteens' }))}
                onOpenCanteen={openCanteen}
                onOpenMap={openMapView}
                onRecommend={() => navigate({ name: 'nextMeal' })}
                currentSubView={exploreSubView}
                onSubViewChange={handleSubViewChange}
              />
            </div>

            {stallLoading ? (
              stallsError ? (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-[#6d7b60]" role="alert">
                  档口数据暂时无法加载，请检查网络后重试。
                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="px-4 py-2 rounded-xl bg-[#234d40] hover:bg-[#193c2c] text-white text-xs font-bold transition"
                    >
                      刷新页面
                    </button>
                  </div>
                </div>
              ) : (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-sm text-[#6d7b60]" role="status">
                  正在加载档口…
                </div>
              )
            ) : null}

            {routeStall && activeTab === 'explore' ? (
              <StallDetail stall={routeStall} onBack={handleBackFromStall} backLabel={backLabel(from, stallFallbackRoute)} />
            ) : activeTab === 'ai' ? (
              <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <FormalCatalogPanel assistant stalls={stalls.filter(stall => stall.campusId === 'shnu-fengxian')} />
              </div>
            ) : activeTab === 'reviews' ? (
              route.name === 'review' ? <ReviewDetailView reviewId={route.reviewId} /> : <CommunityView />
            ) : activeTab === 'profile' ? (
              <UserProfileView />
            ) : null}
          </>
        )}
      </main>

      {/* Footer */}
      <Footer />

      {/* Global Modals & Notifications */}
      <AuthModal />
      <AdminModal />
      <ContributeDishModal />
      <Toast />
    </div>
  );
};

export default function App() {
  return (
    <RouterProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </RouterProvider>
  );
}
