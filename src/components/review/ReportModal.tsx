import React, { useState } from 'react';
import { Review, ReportItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { ShieldAlert, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ReportModalProps {
  review: Review;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ review, onClose }) => {
  const { reportReview } = useApp();

  const [reason, setReason] = useState<ReportItem['reason']>('恶意刷差评');
  const [description, setDescription] = useState('');

  const reasonsList: ReportItem['reason'][] = [
    '恶意刷差评',
    '广告引流',
    '人身攻击',
    '虚假菜品信息',
    '其他',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await reportReview(review.id, reason, description)) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100">
        {/* Header */}
        <div className="p-5 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-rose-100 text-rose-600 rounded-xl">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">举报违规 / 恶意评价</h3>
              <p className="text-xs text-rose-700">维护真实校园食评生态，恶意差评后台核实后将删除</p>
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Target review preview */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
            <span className="font-semibold text-slate-500">被举报评价 ({review.userName})：</span>
            <p className="text-slate-700 italic mt-1 line-clamp-2">"{review.content}"</p>
          </div>

          {/* Reason selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              请选择举报理由：
            </label>
            <div className="grid grid-cols-2 gap-2">
              {reasonsList.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setReason(r)}
                  className={`p-2.5 rounded-xl text-xs font-semibold border text-left flex items-center justify-between transition ${
                    reason === r
                      ? 'bg-rose-50 border-rose-400 text-rose-700'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <span>{r}</span>
                  {reason === r && <CheckCircle2 className="w-3.5 h-3.5 text-rose-600" />}
                </button>
              ))}
            </div>
          </div>

          {/* Detailed explanation */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              详细补充说明 (选填)：
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="请描述该评价具体违规行为（例如：疑似同行小作坊恶意抹黑、诱导加微信号外卖代购等）..."
              rows={3}
              className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:border-rose-500 focus:outline-hidden"
            />
          </div>

          {/* Notice */}
          <div className="p-3 bg-amber-50 rounded-xl text-[11px] text-amber-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              后台管理员将调取该用户就餐真实性进行审核。若查实为恶意刷差评，将下架该评价并扣减该账号信誉值。
            </span>
          </div>

          {/* Buttons */}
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
              className="px-5 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition"
            >
              提交举报至后台
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
