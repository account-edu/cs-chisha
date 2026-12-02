import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { CampusHierarchySelector } from './components/layout/CampusHierarchySelector';
import { ExploreView } from './components/explore/ExploreView';
import { StallDetail } from './components/stall/StallDetail';
import { AIRecommender } from './components/ai/AIRecommender';
import { CommunityView } from './components/review/CommunityView';
import { UserProfileView } from './components/profile/UserProfileView';
import { Footer } from './components/layout/Footer';
import { AuthModal } from './components/auth/AuthModal';
import { AdminModal } from './components/admin/AdminModal';
import { ContributeDishModal } from './components/stall/ContributeDishModal';
import { Toast } from './components/common/Toast';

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

const AppContent: React.FC = () => {
  const { selectedStall, setSelectedStall, selectedCampus } = useApp();

  const [activeTab, setActiveTab] = useState<'explore' | 'ai' | 'reviews' | 'profile'>('explore');
  const [exploreSubView, setExploreSubView] = useState<'canteens' | 'map' | 'stalls'>('canteens');
  const [searchQuery, setSearchQuery] = useState('');
  const [mapVisit, setMapVisit] = useState(0);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>('canteen-ziteng');
  const [selectedCanteenId, setSelectedCanteenId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCanteenId(null);
  }, [selectedCampus?.id]);

  const goHome = () => {
    setActiveTab('explore');
    setSelectedStall(null);
    setSelectedCanteenId(null);
    setExploreSubView('canteens');
  };

  const openCanteen = (canteenId: string) => {
    setActiveTab('explore');
    setSelectedStall(null);
    setSelectedPlaceId(canteenId);
    setSelectedCanteenId(canteenId);
    setExploreSubView('canteens');
  };

  const openMapView = (placeId?: string) => {
    setActiveTab('explore');
    setSelectedStall(null);
    setSelectedCanteenId(null);
    setExploreSubView('map');
    if (placeId) setSelectedPlaceId(placeId);
    setMapVisit((visit) => visit + 1);
  };

  const backFromStall = () => {
    setSelectedStall(null);
  };

  const currentPlaceName =
    selectedStall?.areaName ||
    (selectedCanteenId ? PLACE_NAMES[selectedCanteenId] : null) ||
    (selectedPlaceId ? PLACE_NAMES[selectedPlaceId] : null);

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f7f2] text-[#253a32]">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setSelectedStall(null);
          if (tab === 'explore' && exploreSubView === 'map') {
            setExploreSubView('canteens');
          }
        }}
        exploreSubView={exploreSubView}
        currentPlaceName={currentPlaceName}
        currentStallName={selectedStall?.name || null}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onGoHome={goHome}
        onBackFromStall={backFromStall}
      />

      {/* University & Campus Dynamic Progressive Hierarchy Selector */}
      <CampusHierarchySelector
        currentPlaceName={currentPlaceName}
        currentCanteenName={selectedCanteenId ? PLACE_NAMES[selectedCanteenId] || null : null}
        currentStallName={selectedStall?.name || null}
        activeTab={activeTab}
        exploreSubView={exploreSubView}
        onNavigateHome={goHome}
        onNavigatePlace={() => {
          const areaId = selectedStall?.areaId;
          const placeId = areaId ? AREA_TO_PLACE[areaId] || areaId : null;
          setSelectedStall(null);
          if (placeId && PLACE_NAMES[placeId]) {
            openCanteen(placeId);
          } else {
            goHome();
          }
        }}
        onOpenMap={() => openMapView()}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        <div className={activeTab === 'explore' && !selectedStall ? '' : 'hidden'}>
          <ExploreView
            searchQuery={searchQuery}
            mapVisit={mapVisit}
            selectedPlaceId={selectedPlaceId}
            selectedCanteenId={selectedCanteenId}
            onSelectPlace={setSelectedPlaceId}
            onSelectCanteen={setSelectedCanteenId}
            onOpenCanteen={openCanteen}
            onOpenMap={openMapView}
            onRecommend={() => setActiveTab('ai')}
            currentSubView={exploreSubView}
            onSubViewChange={(view) => {
              if (view !== 'canteens') setSelectedCanteenId(null);
              setExploreSubView(view);
            }}
          />
        </div>
        {selectedStall ? (
          <StallDetail
            stall={selectedStall}
            onBack={() => setSelectedStall(null)}
          />
        ) : activeTab === 'ai' ? (
          <AIRecommender />
        ) : activeTab === 'reviews' ? (
          <CommunityView />
        ) : activeTab === 'profile' ? (
          <UserProfileView />
        ) : null}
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
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
