import React, { useState } from 'react';
import { Stall, Dish } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  ArrowLeft,
  Star,
  MapPin,
  Clock,
  Heart,
  Share2,
  Camera,
  Image as ImageIcon,
  Sparkles,
  PlusCircle,
  AlertCircle,
  Maximize2
} from 'lucide-react';
import { DishCard } from './DishCard';
import { ReviewSection } from '../review/ReviewSection';
import { WriteReviewModal } from '../review/WriteReviewModal';

interface StallDetailProps {
  stall: Stall;
  onBack: () => void;
  /** 返回按钮文案：按来源页或所属食堂给出（默认「返回档口列表」） */
  backLabel?: string;
}

export const StallDetail: React.FC<StallDetailProps> = ({ stall, onBack, backLabel = '返回档口列表' }) => {
  const { currentUser, toggleFavoriteStall, setIsContributeModalOpen } = useApp();

  const [activeTab, setActiveTab] = useState<'dishes' | 'menus' | 'photos' | 'reviews'>('dishes');
  const [selectedLightboxImage, setSelectedLightboxImage] = useState<string | null>(null);
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);

  const isFavorite = currentUser?.favorites.stallIds.includes(stall.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Back Button & Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-orange-600 bg-white hover:bg-orange-50 px-3.5 py-2 rounded-xl border border-slate-200 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsContributeModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition"
          >
            <PlusCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>补充菜品</span>
          </button>

          <button
            onClick={() => toggleFavoriteStall(stall.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
              isFavorite
                ? 'bg-rose-50 text-rose-600 border-rose-200'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{isFavorite ? '已关注档口' : '关注档口'}</span>
          </button>
        </div>
      </div>

      {/* Hero Header Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
        {/* Banner with cover photo & quick gallery */}
        <div className="relative h-64 sm:h-80 w-full bg-slate-900">
          <img
            src={stall.coverImage}
            alt={stall.name}
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

          {/* Quick thumbnails overlay on bottom-right */}
          <div className="absolute bottom-4 right-4 hidden sm:flex items-center gap-2">
            {stall.shopPhotos.map((photo, i) => (
              <button
                key={i}
                onClick={() => setSelectedLightboxImage(photo)}
                className="w-16 h-16 rounded-xl overflow-hidden border-2 border-white/60 hover:border-orange-500 transition shadow-lg shrink-0"
              >
                <img src={photo} alt="实拍" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>

          {/* Header Info Banner Over Image */}
          <div className="absolute bottom-6 left-6 right-6 sm:right-64 text-white">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="bg-orange-500/90 text-white font-bold text-xs px-2.5 py-1 rounded-lg backdrop-blur-md">
                {stall.areaName}
              </span>
              <span className="bg-white/20 text-white font-medium text-xs px-2.5 py-1 rounded-lg backdrop-blur-md flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-300" />
                {stall.windowNumber}
              </span>
              <span className="bg-white/20 text-white font-medium text-xs px-2.5 py-1 rounded-lg backdrop-blur-md flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                {stall.openHours}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {stall.name}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 mt-2 line-clamp-2 max-w-2xl">
              {stall.description}
            </p>
          </div>
        </div>

        {/* Sub-bar with Metrics & Tags */}
        <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
              <span className="text-amber-500 text-lg">★</span>
              <span className="text-lg">{stall.rating.toFixed(1)}</span>
              <span className="text-xs text-slate-500 font-normal">综合评分</span>
            </div>
            <div className="h-4 w-px bg-slate-200" />
            <div className="text-xs text-slate-600">
              人均消费：<b className="text-slate-900 text-sm">¥{stall.averagePrice}</b>
            </div>
            <div className="h-4 w-px bg-slate-200" />
            <div className="text-xs text-slate-600">
              口味评分：<b className="text-orange-600 font-bold">{stall.tasteScore}</b>
            </div>
            <div className="h-4 w-px bg-slate-200" />
            <div className="text-xs text-slate-600">
              分量满足：<b className="text-orange-600 font-bold">{stall.portionScore}</b>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {stall.tags.map((t) => (
              <span
                key={t}
                className="text-xs font-semibold bg-white text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg"
              >
                {t}
              </span>
            ))}
          </div>
        </div>

        {/* Detail Tabs */}
        <div className="border-t border-slate-200 px-4 sm:px-6 flex items-center gap-6 overflow-x-auto text-sm font-bold">
          <button
            onClick={() => setActiveTab('dishes')}
            className={`py-4 border-b-2 transition flex items-center gap-2 ${
              activeTab === 'dishes'
                ? 'border-orange-600 text-orange-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>🍜 菜品名录与食材</span>
            <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
              {stall.dishes.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('menus')}
            className={`py-4 border-b-2 transition flex items-center gap-2 ${
              activeTab === 'menus'
                ? 'border-orange-600 text-orange-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>📜 完整菜单实拍大图</span>
            <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
              {stall.menuPhotos.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('photos')}
            className={`py-4 border-b-2 transition flex items-center gap-2 ${
              activeTab === 'photos'
                ? 'border-orange-600 text-orange-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>📸 档口环境实拍</span>
            <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
              {stall.shopPhotos.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('reviews')}
            className={`py-4 border-b-2 transition flex items-center gap-2 ${
              activeTab === 'reviews'
                ? 'border-orange-600 text-orange-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>💬 食客晒图与评价</span>
            <span className="text-xs bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full">
              实时
            </span>
          </button>
        </div>
      </div>

      {/* Tab 1: Dishes Grid */}
      {activeTab === 'dishes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
              <span>档口菜品一览 (含价格、口味、食材配料)</span>
            </h3>
            <button
              onClick={() => setIsContributeModalOpen(true)}
              className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>发现新菜？点此上报</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {stall.dishes.map((dish) => (
              <DishCard key={dish.id} dish={dish} />
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Menu Photos Lightbox */}
      {activeTab === 'menus' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">纸质/电子价目表原图实拍</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                菜单照片由管理员在后台维护；同学发现新菜可点「补充菜品」上报，待管理员核验后展示。点击图片可放大查看。
              </p>
            </div>
            <button
              onClick={() => setIsContributeModalOpen(true)}
              className="text-xs font-semibold bg-orange-50 text-orange-700 px-3 py-1.5 rounded-xl border border-orange-200"
            >
              补充菜品
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {stall.menuPhotos.map((menuUrl, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedLightboxImage(menuUrl)}
                className="group relative h-72 rounded-2xl overflow-hidden cursor-pointer border border-slate-200 bg-slate-100 shadow-xs"
              >
                <img
                  src={menuUrl}
                  alt={`菜单照片 ${idx + 1}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-slate-900/30 group-hover:bg-slate-900/10 transition flex items-center justify-center">
                  <div className="bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-xl text-xs font-bold text-slate-800 flex items-center gap-1.5 shadow-md">
                    <Maximize2 className="w-3.5 h-3.5 text-orange-600" />
                    <span>点击放大查看菜单</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Shop Photos */}
      {activeTab === 'photos' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 space-y-4">
          <h3 className="font-bold text-slate-900 text-lg">档口实景与取餐窗口</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {stall.shopPhotos.map((photoUrl, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedLightboxImage(photoUrl)}
                className="h-48 rounded-2xl overflow-hidden cursor-pointer border border-slate-200 group relative"
              >
                <img
                  src={photoUrl}
                  alt="档口实景"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Reviews Section */}
      {activeTab === 'reviews' && (
        <ReviewSection stall={stall} filterByStallId={stall.id} />
      )}

      {/* Lightbox for large pictures */}
      {selectedLightboxImage && (
        <div
          onClick={() => setSelectedLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-4xl max-h-[92vh]">
            <img
              src={selectedLightboxImage}
              alt="大图"
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
            <p className="text-center text-white/80 text-xs mt-3">点击任意空白处关闭</p>
          </div>
        </div>
      )}
    </div>
  );
};
