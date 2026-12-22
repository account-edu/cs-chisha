import React, { useMemo, useState } from 'react';
import { Review } from '../../types';
import { useApp } from '../../context/AppContext';
import { createShareCardBlob, downloadBlob, reviewShareUrl, shareCardFilename } from '../../services/shareCard';
import { qrDataUrl } from '../../services/qrCode';
import {
  Share2,
  Copy,
  Check,
  Download,
  Star,
  Quote,
  Sparkles
} from 'lucide-react';

interface ShareCardModalProps {
  review: Review;
  onClose: () => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({ review, onClose }) => {
  const { showToast } = useApp();
  const [copied, setCopied] = useState(false);
  const [savingImage, setSavingImage] = useState(false);

  const shareUrl = reviewShareUrl(review.id);
  const qrCodeDataUrl = useMemo(() => qrDataUrl(shareUrl, 3, 2), [shareUrl]);

  const handleSaveImage = async () => {
    if (savingImage) return;
    setSavingImage(true);
    try {
      const blob = await createShareCardBlob(review);
      downloadBlob(blob, shareCardFilename(review));
      showToast('分享卡片图片已开始下载', 'success');
      onClose();
    } catch {
      showToast('生成分享卡片图片失败，请稍后重试', 'error');
      setSavingImage(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast('评价链接已复制到剪贴板！可发至微信群或朋友圈分享', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('复制链接失败，请手动选中链接复制', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-orange-600" />
            <h3 className="font-bold text-slate-800 text-sm">生成食客精选分享卡片</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg text-lg"
          >
            ✕
          </button>
        </div>

        {/* Shareable Card Canvas Preview */}
        <div className="p-6">
          <div className="bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 p-4 rounded-2xl shadow-xl text-white">
            <div className="bg-white/95 text-slate-900 rounded-xl p-4 shadow-sm backdrop-blur-xs">
              {/* App Brand */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🍱</span>
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-900 leading-none">
                      吃啥 <span className="text-orange-600">ChiSha</span>
                    </h4>
                    <p className="text-[9px] text-slate-400 mt-0.5">校园食堂与美食评价社区</p>
                  </div>
                </div>
                <span className="text-[10px] bg-orange-100 text-orange-800 font-bold px-2 py-0.5 rounded-full">
                  同学用餐分享
                </span>
              </div>

              {/* Stall & Dish title */}
              <div className="mt-3">
                <p className="text-xs text-orange-600 font-semibold">{review.stallName}</p>
                {review.dishName && (
                  <h5 className="font-bold text-base text-slate-900 mt-0.5">
                    {review.dishName}
                  </h5>
                )}

                {/* Rating */}
                <div className="flex items-center gap-1.5 mt-1">
                  <div className="flex text-amber-500 text-xs">
                    {'★'.repeat(Math.round(review.rating))}
                    {'☆'.repeat(5 - Math.round(review.rating))}
                  </div>
                  <span className="text-xs font-bold text-slate-700">
                    {review.rating.toFixed(1)} 分
                  </span>
                </div>
              </div>

              {/* Photo preview if present */}
              {review.photos && review.photos.length > 0 && (
                <div className="mt-3 rounded-lg overflow-hidden h-36 w-full bg-slate-100">
                  <img
                    src={review.photos[0]}
                    alt="实拍菜品"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Review Snippet */}
              <div className="mt-3 relative bg-slate-50 p-3 rounded-xl border border-slate-100">
                <Quote className="w-4 h-4 text-orange-300 absolute top-2 right-2 opacity-50" />
                <p className="text-xs text-slate-700 leading-relaxed italic">
                  "{review.content}"
                </p>
              </div>

              {/* Reviewer info */}
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <img
                    src={review.userAvatar}
                    alt={review.userName}
                    className="w-6 h-6 rounded-full object-cover"
                  />
                  <div>
                    <p className="font-bold text-slate-800 text-[11px] leading-tight">
                      {review.userName}
                    </p>
                    <p className="text-[10px] text-slate-400">{review.userDepartment || '学生认证'}</p>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-1 text-[10px] text-slate-400">
                  <img
                    src={qrCodeDataUrl}
                    alt="评价分享二维码"
                    className="w-20 h-20 rounded-lg bg-white p-0.5 border border-slate-200"
                  />
                  <span>扫码查看详情</span>
                </div>
              </div>
            </div>
          </div>

          {/* Webpage Link Box */}
          <div className="mt-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500 mb-1">
              评价专属网页链接 (已自动生成)：
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-mono select-all focus:outline-hidden"
              />
              <button
                onClick={handleCopyLink}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 transition ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-orange-600 hover:bg-orange-700 text-white'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? '已复制' : '复制链接'}</span>
              </button>
            </div>
          </div>

          {/* Action buttons */}
          <div className="mt-4 flex gap-2">
            <button
              onClick={handleSaveImage}
              disabled={savingImage}
              className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-wait text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <Download className="w-4 h-4" />
              <span>{savingImage ? '生成中…' : '保存卡片图片'}</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
            >
              关闭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
