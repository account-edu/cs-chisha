import React, { useState } from 'react';
import { Stall } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  Camera,
  Star,
  Sparkles,
  Upload,
  X,
  AlertCircle,
  ThumbsUp,
  Image as ImageIcon
} from 'lucide-react';

interface WriteReviewModalProps {
  stall: Stall;
  onClose: () => void;
}

export const WriteReviewModal: React.FC<WriteReviewModalProps> = ({ stall, onClose }) => {
  const { currentUser, addReview, openAuthModal } = useApp();

  const [rating, setRating] = useState(5);
  const [tasteScore, setTasteScore] = useState(5);
  const [portionScore, setPortionScore] = useState(5);
  const [valueScore, setValueScore] = useState(5);
  const [selectedDishId, setSelectedDishId] = useState(stall.dishes[0]?.id || '');
  const [content, setContent] = useState('');
  const [photos, setPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=80'
  ]);
  const [customPhotoInput, setCustomPhotoInput] = useState('');

  // Sample quick food photos to add
  const presetPhotos = [
    'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1594998893017-36147cbcae05?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
  ];

  const handleAddPresetPhoto = (url: string) => {
    if (!photos.includes(url)) {
      setPhotos([...photos, url]);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos(photos.filter((_, i) => i !== index));
  };

  const handleAddCustomPhoto = () => {
    if (customPhotoInput.trim() && !photos.includes(customPhotoInput.trim())) {
      setPhotos([...photos, customPhotoInput.trim()]);
      setCustomPhotoInput('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal('login');
      return;
    }

    const dish = stall.dishes.find((d) => d.id === selectedDishId);

    addReview({
      stallId: stall.id,
      stallName: stall.name,
      dishId: dish?.id,
      dishName: dish?.name,
      userId: currentUser.id,
      userName: currentUser.name,
      userAvatar: currentUser.avatar,
      userRole: currentUser.role,
      userDepartment: currentUser.department,
      rating,
      tasteScore,
      portionScore,
      valueScore,
      content,
      photos,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto border border-slate-100">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-md z-10">
          <div className="flex items-center gap-2">
            <span className="text-xl">✍️</span>
            <div>
              <h3 className="font-bold text-slate-900 text-base">评价与晒图 · {stall.name}</h3>
              <p className="text-xs text-slate-500">
                评论区晒图免审即发，支持同学多维打分、客观评价
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg text-lg"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Dish selection */}
          {stall.dishes.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                你本次品尝的菜品 (选填)：
              </label>
              <select
                value={selectedDishId}
                onChange={(e) => setSelectedDishId(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
              >
                <option value="">全部/整体评价</option>
                {stall.dishes.map((dish) => (
                  <option key={dish.id} value={dish.id}>
                    {dish.name} (¥{dish.price})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Star Ratings Grid */}
          <div className="bg-orange-50/50 p-4 rounded-2xl border border-orange-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">总体打分：</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 text-lg transition hover:scale-110"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-bold text-orange-700 ml-2">
                  {rating} 星
                </span>
              </div>
            </div>

            {/* Sub-dimension sliders */}
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-orange-100/60 text-xs">
              <div>
                <div className="flex justify-between text-slate-600 mb-1">
                  <span>口味</span>
                  <span className="font-bold text-orange-600">{tasteScore}分</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  value={tasteScore}
                  onChange={(e) => setTasteScore(parseFloat(e.target.value))}
                  className="w-full accent-orange-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-600 mb-1">
                  <span>分量</span>
                  <span className="font-bold text-orange-600">{portionScore}分</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  value={portionScore}
                  onChange={(e) => setPortionScore(parseFloat(e.target.value))}
                  className="w-full accent-orange-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-600 mb-1">
                  <span>性价比</span>
                  <span className="font-bold text-orange-600">{valueScore}分</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  value={valueScore}
                  onChange={(e) => setValueScore(parseFloat(e.target.value))}
                  className="w-full accent-orange-500"
                />
              </div>
            </div>
          </div>

          {/* Review text */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              详细评价心得与就餐建议：
            </label>
            <textarea
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="这道菜咸淡如何？排队时间长吗？打菜阿姨给的肉多不多？有哪些需要避坑或推荐的搭配？"
              rows={4}
              className="w-full text-xs p-3.5 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden leading-relaxed"
            />
          </div>

          {/* Photo Gallery & Upload Section (免审核即发) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-orange-500" />
                <span>实拍晒图 (免审核即刻展示)：</span>
              </label>
              <span className="text-[11px] text-slate-400">已选 {photos.length} 张</span>
            </div>

            {/* Current Attached Photos */}
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {photos.map((url, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden group border border-slate-200">
                    <img src={url} alt="晒图" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-80 hover:opacity-100"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Presets for Demo */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-2">
              <p className="text-[11px] font-semibold text-slate-500">
                添加用餐照片：
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {presetPhotos.map((url, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleAddPresetPhoto(url)}
                    className="w-14 h-14 rounded-lg overflow-hidden shrink-0 border border-slate-200 hover:ring-2 hover:ring-orange-400 transition"
                  >
                    <img src={url} alt="Preset" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>

              {/* Or custom URL */}
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  placeholder="或粘贴网络实拍图片链接..."
                  value={customPhotoInput}
                  onChange={(e) => setCustomPhotoInput(e.target.value)}
                  className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={handleAddCustomPhoto}
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-semibold"
                >
                  添加
                </button>
              </div>
            </div>
          </div>

          {/* Free speech & report notice */}
          <div className="p-3 bg-emerald-50 text-emerald-800 text-[11px] rounded-xl flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              分享用餐照片和感受。发现虚假信息或不合适的内容，可以举报给负责人处理。
            </span>
          </div>

          {/* Submit button */}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-xl shadow-md shadow-orange-500/20 transition"
            >
              立即公开发布
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
