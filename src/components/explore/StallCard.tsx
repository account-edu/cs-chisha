import React from 'react';
import { Stall } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  Star,
  MapPin,
  Clock,
  Heart,
  ChevronRight,
  Flame,
  Soup,
  CheckCircle2
} from 'lucide-react';

interface StallCardProps {
  stall: Stall;
  onSelect: (stall: Stall) => void;
}

export const StallCard: React.FC<StallCardProps> = ({ stall, onSelect }) => {
  const { currentUser, toggleFavoriteStall } = useApp();

  const isFavorite = currentUser?.favorites.stallIds.includes(stall.id);

  return (
    <div
      onClick={() => onSelect(stall)}
      className="group bg-white rounded-2xl border border-slate-200/80 hover:border-orange-300 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden cursor-pointer"
    >
      {/* Cover Image Container */}
      <div className="relative h-48 w-full overflow-hidden bg-slate-100">
        <img
          src={stall.coverImage}
          alt={stall.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-transparent to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
          <span className="bg-slate-900/80 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-orange-400" />
            {stall.windowNumber}
          </span>
          {stall.isPilotRecommended && (
            <span className="bg-orange-600/90 backdrop-blur-md text-white text-[11px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-300 fill-amber-300" />
              窗口人气
            </span>
          )}
        </div>

        {/* Favorite Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleFavoriteStall(stall.id);
          }}
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition ${
            isFavorite
              ? 'bg-rose-500 text-white shadow-md'
              : 'bg-white/80 text-slate-700 hover:bg-white hover:text-rose-500'
          }`}
          title={isFavorite ? '取消收藏' : '收藏该档口'}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-white' : ''}`} />
        </button>

        {/* Bottom Banner Over Image */}
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
          <div>
            <span className="text-[11px] text-orange-200 font-medium">
              {stall.areaName}
            </span>
            <h3 className="text-lg font-bold text-white drop-shadow-xs leading-snug">
              {stall.name}
            </h3>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1 bg-amber-500/90 backdrop-blur-md px-2 py-0.5 rounded-md text-xs font-bold">
              <Star className="w-3.5 h-3.5 fill-white text-white" />
              <span>{stall.rating.toFixed(1)}</span>
            </div>
            <p className="text-[11px] text-slate-200 mt-0.5">人均 ¥{stall.averagePrice}</p>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Tags */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {stall.tags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Description */}
          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
            {stall.description}
          </p>

          {/* Featured Dishes Preview */}
          {stall.dishes.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-400 mb-2 flex items-center justify-between">
                <span>🔥 招牌菜品与价格</span>
                <span>共 {stall.dishes.length} 道已录入</span>
              </p>
              <div className="space-y-1.5">
                {stall.dishes.slice(0, 2).map((dish) => (
                  <div
                    key={dish.id}
                    className="flex items-center justify-between text-xs bg-slate-50 p-2 rounded-lg group-hover:bg-orange-50/40 transition"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <img
                        src={dish.imageUrl}
                        alt={dish.name}
                        className="w-7 h-7 rounded-md object-cover shrink-0"
                      />
                      <span className="font-medium text-slate-800 truncate">{dish.name}</span>
                    </div>
                    <span className="font-bold text-orange-600 shrink-0 ml-2">
                      ¥{dish.price}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span className="truncate max-w-[170px]">{stall.openHours}</span>
          </div>

          <span className="font-semibold text-orange-600 group-hover:translate-x-1 transition-transform flex items-center gap-0.5">
            查看详情与菜单
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
};
