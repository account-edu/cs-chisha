import React from 'react';
import { useApp } from '../../context/AppContext';
import { ReviewSection } from './ReviewSection';
import { MessageCircle, Camera } from 'lucide-react';

export const CommunityView: React.FC = () => {
  const { reviews } = useApp();
  const photoReviewsCount = reviews.filter((r) => r.photos?.length > 0).length;

  return <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
    <div className="mb-6">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#47745a]"><MessageCircle className="w-4 h-4"/>同学的真实体验</span>
      <div className="mt-2 flex items-end justify-between gap-4">
        <div><h1 className="text-2xl font-bold tracking-tight text-[#252a26]">食堂评价</h1><p className="mt-1 text-sm text-slate-500">看看大家怎么说，也分享你吃过的菜。</p></div>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 bg-white border border-[#e7e7e1] rounded-full px-3 py-2"><Camera className="w-3.5 h-3.5"/>{photoReviewsCount} 条带图评价</span>
      </div>
    </div>
    <ReviewSection />
  </div>;
};
