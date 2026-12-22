import React from 'react';
import { Dish } from '../../types';
import { useApp } from '../../context/AppContext';
import { inferMealType } from '../../services/mealTime';
import { Heart, Sparkles, Flame, CheckCircle, Info, Plus } from 'lucide-react';

interface DishCardProps {
  dish: Dish;
  onSelect?: (dish: Dish) => void;
  onRecordDining?: (dish: Dish) => void;
}

export const DishCard: React.FC<DishCardProps> = ({ dish, onSelect, onRecordDining }) => {
  const { currentUser, toggleFavoriteDish, addDiningRecord } = useApp();

  const isFavorite = currentUser?.favorites.dishIds.includes(dish.id);

  const spicyBadges = [
    null,
    <span key="1" className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded font-medium">🌶️ 微辣</span>,
    <span key="2" className="text-[10px] bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded font-medium">🌶️🌶️ 中辣</span>,
    <span key="3" className="text-[10px] bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded font-medium">🌶️🌶️🌶️ 重辣</span>,
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 hover:border-orange-300 shadow-2xs hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col justify-between group">
      <div>
        {/* Dish Photo */}
        <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
          <img
            src={dish.imageUrl}
            alt={dish.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />

          {/* Price badge */}
          <div className="absolute bottom-2.5 left-2.5 bg-slate-900/85 backdrop-blur-md text-white font-extrabold text-sm px-2.5 py-1 rounded-lg">
            ¥{dish.price}
          </div>

          {/* Favorite button */}
          <button
            onClick={() => toggleFavoriteDish(dish.id)}
            className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-md transition ${
              isFavorite
                ? 'bg-rose-500 text-white shadow-md'
                : 'bg-white/80 text-slate-700 hover:bg-white hover:text-rose-500'
            }`}
            title={isFavorite ? '取消收藏' : '收藏菜品'}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-white' : ''}`} />
          </button>

          {/* Popular or Audit badge */}
          {dish.isPopular && (
            <span className="absolute top-2.5 left-2.5 bg-orange-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-200" />
              必点招牌
            </span>
          )}
        </div>

        {/* Content */}
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-bold text-slate-900 text-base leading-snug group-hover:text-orange-600 transition">
              {dish.name}
            </h4>
          </div>

          {/* Taste description */}
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-md">
              味型: {dish.taste}
            </span>
            {spicyBadges[dish.spicyLevel]}
          </div>

          {/* Ingredients list */}
          <div className="mt-3 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
            <p className="text-[11px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
              <span className="text-orange-500">🥕</span>
              <span>主配食材明细：</span>
            </p>
            <div className="flex flex-wrap gap-1">
              {dish.ingredients.map((ing) => (
                <span
                  key={ing}
                  className="text-[11px] bg-white text-slate-700 border border-slate-200/60 px-1.5 py-0.5 rounded"
                >
                  {ing}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer stats & Action */}
      <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
        <div className="text-slate-500">
          <span className="text-amber-500 font-bold">★ {dish.rating.toFixed(1)}</span>
          <span className="mx-1.5 text-slate-300">|</span>
          <span>{dish.recommendationRate}% 推荐</span>
        </div>

        <button
          onClick={() => {
            const now = new Date();
            addDiningRecord({
              date: now.toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' }),
              mealType: inferMealType(now),
              stallName: dish.stallName,
              dishName: dish.name,
              price: dish.price,
              comment: '',
            });
          }}
          className="flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 px-2.5 py-1.5 rounded-lg transition"
          title="将这道菜记入今日就餐记录，用于回顾与下顿推荐"
        >
          <Plus className="w-3 h-3" />
          <span>记一餐</span>
        </button>
      </div>
    </div>
  );
};
