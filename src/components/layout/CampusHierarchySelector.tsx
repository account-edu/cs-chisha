import React from 'react';
import { MapPin, ChevronRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface CampusHierarchySelectorProps {
  onLocationClick: (level: 'campus' | 'canteen') => void;
}

export const CampusHierarchySelector: React.FC<CampusHierarchySelectorProps> = ({ onLocationClick }) => {
  const { selectedUniversity, selectedCampus, selectedArea } = useApp();
  return <div className="border-b border-[#eeede8] bg-white/70">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center gap-2 text-xs sm:text-sm text-slate-500">
      <MapPin className="w-3.5 h-3.5 text-[#47745a] shrink-0" />
      <button onClick={() => onLocationClick('campus')} className="hover:text-[#234b39] hover:underline underline-offset-4">{selectedUniversity.name}</button>
      <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
      <button onClick={() => onLocationClick('campus')} className="hover:text-[#234b39] hover:underline underline-offset-4">{selectedCampus.name}</button>
      <ChevronRight className="w-3 h-3 text-slate-300 shrink-0" />
      <button onClick={() => onLocationClick('canteen')} className="font-medium text-slate-800 hover:text-[#234b39] hover:underline underline-offset-4">{selectedArea?.name || '校内食堂'}</button>
      <span className="ml-auto hidden sm:inline text-[11px] text-slate-400"><MapPin className="w-3 h-3 inline mr-1"/>校园地图</span>
    </div>
  </div>;
};
