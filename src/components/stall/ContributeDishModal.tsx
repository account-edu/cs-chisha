import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  PlusCircle,
  Upload,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Sparkles,
  Info
} from 'lucide-react';

export const ContributeDishModal: React.FC = () => {
  const {
    isContributeModalOpen,
    setIsContributeModalOpen,
    stalls,
    currentUser,
    submitDish,
    openAuthModal,
  } = useApp();

  const [selectedStallId, setSelectedStallId] = useState(stalls[0]?.id || '');
  const [dishName, setDishName] = useState('');
  const [price, setPrice] = useState<number | ''>('');
  const [taste, setTaste] = useState('');
  const [ingredientsInput, setIngredientsInput] = useState('');
  const [imageUrl, setImageUrl] = useState(
    'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=600&q=80'
  );
  const [notes, setNotes] = useState('');

  if (!isContributeModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuthModal('login');
      return;
    }

    const targetStall = stalls.find((s) => s.id === selectedStallId);
    if (!targetStall) return;

    const ingredientsList = ingredientsInput
      .split(/[,，、 ]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const saved = await submitDish({
      stallId: targetStall.id,
      stallName: targetStall.name,
      dishName,
      price: Number(price),
      taste: taste || '家常鲜美',
      ingredients: ingredientsList,
      imageUrl:
        imageUrl ||
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
      submittedBy: `${currentUser.name} (${currentUser.studentId || '同学'})`,
      auditNotes: notes,
    });

    if (!saved) return;
    // Reset
    setDishName('');
    setPrice('');
    setTaste('');
    setIngredientsInput('');
    setNotes('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto border border-slate-100">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-md z-10">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-amber-100 text-amber-700 rounded-xl">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">自主上报新菜品 / 菜单</h3>
              <p className="text-xs text-slate-500">
                人人共建校园美食库，提交后经管理员审核即可全网呈现
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsContributeModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg text-lg"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Target Stall */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              目标食堂与档口：
            </label>
            <select
              value={selectedStallId}
              onChange={(e) => setSelectedStallId(e.target.value)}
              className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-amber-500 focus:outline-hidden font-medium text-slate-800"
            >
              {stalls.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.areaName} - {s.name} ({s.windowNumber})
                </option>
              ))}
            </select>
          </div>

          {/* Dish Name & Price */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                菜品名称 *：
              </label>
              <input
                type="text"
                required
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                placeholder="例如：剁椒巴沙鱼盖饭"
                className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-amber-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                价格 (元) *：
              </label>
              <input
                type="number"
                step="0.5"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value ? parseFloat(e.target.value) : '')}
                placeholder="例如：16"
                className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Taste description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              口感味道 (风味标签) *：
            </label>
            <input
              type="text"
              required
              value={taste}
              onChange={(e) => setTaste(e.target.value)}
              placeholder="例如：香辣浓郁·微辛下饭·酱汁多"
              className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-amber-500 focus:outline-hidden"
            />
          </div>

          {/* Ingredients Breakdown */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              主配食材明细 (逗号隔开，供AI精准推荐)：
            </label>
            <input
              type="text"
              value={ingredientsInput}
              onChange={(e) => setIngredientsInput(e.target.value)}
              placeholder="例如：巴沙鱼柳, 湖南剁椒, 葱花, 大米饭"
              className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-amber-500 focus:outline-hidden"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              详细的食材信息有助于AI帮助对香菜、花生等忌口同学避雷。
            </p>
          </div>

          {/* Image URL preview */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              菜品实拍图片链接：
            </label>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="输入图片链接..."
              className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-amber-500 focus:outline-hidden"
            />
            {imageUrl && (
              <div className="mt-2 w-28 h-20 rounded-xl overflow-hidden border border-slate-200">
                <img src={imageUrl} alt="预览" className="w-full h-full object-cover" />
              </div>
            )}
          </div>

          {/* Audit Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              给后台管理员的留言说明 (选填)：
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：今天中午刚在二楼窗口吃的，阿姨新换的秋季菜单..."
              rows={2}
              className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-amber-500 focus:outline-hidden"
            />
          </div>

          {/* Compliance Notice */}
          <div className="p-3 bg-amber-50 rounded-xl text-[11px] text-amber-800 flex items-start gap-2">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              为了让菜单信息更准确，提交内容会由负责人核对后再展示给同学。
            </span>
          </div>

          {/* Submit buttons */}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsContributeModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-md shadow-amber-600/20 transition"
            >
              提交审核
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
