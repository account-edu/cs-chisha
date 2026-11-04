import React, { useState } from 'react';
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

const AppContent: React.FC = () => {
  const { selectedStall, setSelectedStall } = useApp();

  const [activeTab, setActiveTab] = useState<'explore' | 'ai' | 'reviews' | 'profile'>('explore');
  const [searchQuery, setSearchQuery] = useState('');
  const [mapStartPage, setMapStartPage] = useState<'campus' | 'floors'>('campus');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>('canteen-ziteng');
  const [mapResetKey, setMapResetKey] = useState(0);

  const navigateFromLocation = (level: 'campus' | 'canteen') => {
    setActiveTab('explore');
    setSelectedStall(null);
    setMapStartPage(level === 'campus' ? 'campus' : 'floors');
    setMapResetKey((value) => value + 1);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8f7f2] text-[#253a32]">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setSelectedStall(null);
        }}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenMap={() => navigateFromLocation('campus')}
      />

      {/* University & Campus Progressive Hierarchy Selector */}
      <CampusHierarchySelector onLocationClick={navigateFromLocation} />

      {/* Main Content Area */}
      <main className="flex-1">
        <div className={activeTab === 'explore' && !selectedStall ? '' : 'hidden'}>
          <ExploreView key={mapResetKey} searchQuery={searchQuery} startMapPage={mapStartPage} selectedPlaceId={selectedPlaceId} onSelectPlace={setSelectedPlaceId} onRecommend={() => setActiveTab('ai')} />
        </div>
        {selectedStall ? (
          <StallDetail
            stall={selectedStall}
            onBack={() => setSelectedStall(null)}
          />
        ) : activeTab === 'ai' ? <AIRecommender /> : activeTab === 'reviews' ? <CommunityView /> : activeTab === 'profile' ? <UserProfileView /> : null}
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
