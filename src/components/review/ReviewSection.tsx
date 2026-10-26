import React, { useState } from 'react';
import { Review, Stall } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Share2,
  Bookmark,
  ShieldAlert,
  Star,
  Send,
  Image as ImageIcon,
  Check,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { ShareCardModal } from './ShareCardModal';
import { ReportModal } from './ReportModal';
import { WriteReviewModal } from './WriteReviewModal';

interface ReviewSectionProps {
  stall?: Stall;
  filterByStallId?: string;
}

export const ReviewSection: React.FC<ReviewSectionProps> = ({ stall, filterByStallId }) => {
  const {
    reviews,
    toggleUpvote,
    toggleDownvote,
    toggleFavoriteReview,
    addReviewReply,
    currentUser,
    openAuthModal,
  } = useApp();

  const [activeFilter, setActiveFilter] = useState<'all' | 'with_photos' | 'high' | 'low'>('all');
  const [activeReplyReviewId, setActiveReplyReviewId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [shareModalReview, setShareModalReview] = useState<Review | null>(null);
  const [reportModalReview, setReportModalReview] = useState<Review | null>(null);
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // Filter reviews
  let displayedReviews = reviews.filter((r) => r.status === 'active');
  if (filterByStallId) {
    displayedReviews = displayedReviews.filter((r) => r.stallId === filterByStallId);
  }

  if (activeFilter === 'with_photos') {
    displayedReviews = displayedReviews.filter((r) => r.photos && r.photos.length > 0);
  } else if (activeFilter === 'high') {
    displayedReviews = displayedReviews.filter((r) => r.rating >= 4.5);
  } else if (activeFilter === 'low') {
    displayedReviews = displayedReviews.filter((r) => r.rating <= 3.0);
  }

  // Calculate stats
  const totalCount = displayedReviews.length;
  const avgRating = totalCount > 0 ? displayedReviews.reduce((sum, r) => sum + r.rating, 0) / totalCount : 0;
  const avgTaste = totalCount > 0 ? displayedReviews.reduce((sum, r) => sum + r.tasteScore, 0) / totalCount : 0;
  const avgPortion = totalCount > 0 ? displayedReviews.reduce((sum, r) => sum + r.portionScore, 0) / totalCount : 0;
  const avgValue = totalCount > 0 ? displayedReviews.reduce((sum, r) => sum + r.valueScore, 0) / totalCount : 0;

  const handleSendReply = async (reviewId: string) => {
    if (!replyInput.trim()) return;
    if (!currentUser) {
      openAuthModal('login');
      return;
    }
    if (!await addReviewReply(reviewId, replyInput.trim())) return;
    setReplyInput('');
    setActiveReplyReviewId(null);
  };

  return (
    <div className="space-y-6">
      {/* Rating Overview Summary Box */}
      <div className="bg-gradient-to-r from-orange-50 via-amber-50/50 to-white p-6 rounded-3xl border border-orange-100 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <div className="text-center md:text-left">
            <div className="text-4xl font-extrabold text-orange-600 tracking-tight">
              {totalCount ? avgRating.toFixed(1) : '暂无'}
            </div>
            <div className="flex items-center justify-center md:justify-start text-amber-500 text-sm mt-1">
              {'★'.repeat(Math.round(avgRating))}
              {'☆'.repeat(5 - Math.round(avgRating))}
            </div>
            <p className="text-xs text-slate-500 mt-1">基于 {totalCount} 条学子真实评价</p>
          </div>

          <div className="hidden sm:block h-12 w-px bg-orange-200/60" />

          {/* Sub-ratings */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="bg-white/80 p-2.5 rounded-xl border border-orange-100/60">
              <span className="text-[11px] text-slate-500 block">口味评分</span>
              <span className="text-sm font-bold text-slate-800">{avgTaste.toFixed(1)}</span>
            </div>
            <div className="bg-white/80 p-2.5 rounded-xl border border-orange-100/60">
              <span className="text-[11px] text-slate-500 block">分量满足</span>
              <span className="text-sm font-bold text-slate-800">{avgPortion.toFixed(1)}</span>
            </div>
            <div className="bg-white/80 p-2.5 rounded-xl border border-orange-100/60">
              <span className="text-[11px] text-slate-500 block">性价比</span>
              <span className="text-sm font-bold text-slate-800">{avgValue.toFixed(1)}</span>
            </div>
          </div>
        </div>

        {/* Action Button: Write Review */}
        {stall && (
          <button
            onClick={() => setIsWriteModalOpen(true)}
            className="w-full md:w-auto px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm rounded-2xl shadow-lg shadow-orange-500/25 transition flex items-center justify-center gap-2"
          >
            <span>✍️</span>
            <span>我也来评价 / 晒图</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setActiveFilter('all')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            activeFilter === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          全部评价 ({totalCount})
        </button>
        <button
          onClick={() => setActiveFilter('with_photos')}
          className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1 ${
            activeFilter === 'with_photos'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>晒图评价 (免审实时)</span>
        </button>
        <button
          onClick={() => setActiveFilter('high')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            activeFilter === 'high'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          好评 (4.5星及以上)
        </button>
        <button
          onClick={() => setActiveFilter('low')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            activeFilter === 'low'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          待改进 / 低分反馈
        </button>
      </div>

      {/* Review Cards List */}
      <div className="space-y-4">
        {displayedReviews.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 text-slate-400">
            <p className="text-sm">暂无符合条件的评价记录</p>
          </div>
        ) : (
          displayedReviews.map((rev) => (
            <div
              key={rev.id}
              className={`bg-white rounded-2xl p-5 border transition shadow-xs ${
                rev.isReported
                  ? 'border-rose-200 bg-rose-50/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              {/* User Identity Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={rev.userAvatar}
                    alt={rev.userName}
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-orange-500/20"
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">{rev.userName}</span>
                      <span className="text-[10px] bg-orange-100 text-orange-800 font-semibold px-2 py-0.5 rounded-full">
                        {rev.userRole === 'student' ? '学生认证' : '教师认证'}
                      </span>
                      {rev.userDepartment && (
                        <span className="text-[11px] text-slate-400">
                          {rev.userDepartment}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs">
                      <div className="flex text-amber-400 text-xs">
                        {'★'.repeat(Math.round(rev.rating))}
                        {'☆'.repeat(5 - Math.round(rev.rating))}
                      </div>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-400 text-[11px]">{rev.createdAt}</span>
                    </div>
                  </div>
                </div>

                {/* Stall/Dish badge if not inside single stall view */}
                {!stall && (
                  <div className="text-right">
                    <span className="text-xs font-semibold text-orange-600 block">
                      {rev.stallName}
                    </span>
                    {rev.dishName && (
                      <span className="text-[11px] text-slate-500 font-medium">
                        {rev.dishName}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Sub-scores tags */}
              <div className="flex items-center gap-3 mt-3 text-[11px] text-slate-500">
                <span>口味: <b className="text-orange-600">{rev.tasteScore}</b></span>
                <span>分量: <b className="text-orange-600">{rev.portionScore}</b></span>
                <span>性价比: <b className="text-orange-600">{rev.valueScore}</b></span>
                {rev.dishName && stall && (
                  <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                    品尝菜品：{rev.dishName}
                  </span>
                )}
              </div>

              {/* Review Content */}
              <p className="mt-3 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {rev.content}
              </p>

              {/* Photos Gallery (Click to Zoom) */}
              {rev.photos && rev.photos.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {rev.photos.map((photo, i) => (
                    <div
                      key={i}
                      onClick={() => setPreviewPhotoUrl(photo)}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden cursor-pointer group relative border border-slate-200"
                    >
                      <img
                        src={photo}
                        alt="评价晒图"
                        className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                      />
                      <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition" />
                    </div>
                  ))}
                </div>
              )}

              {/* Report status warning if under review */}
              {rev.isReported && (
                <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center justify-between">
                  <span>⚠️ 该评价已被同学举报为疑似“恶意刷差评/推销引流”，后台正在审核处理中。</span>
                </div>
              )}

              {/* Action Toolbar: Upvote, Downvote, Reply, Share, Favorite, Report */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2 text-xs text-slate-500">
                {/* Left: Voting & Comment & Share */}
                <div className="flex items-center gap-1 sm:gap-2">
                  {/* Upvote */}
                  <button
                    onClick={() => toggleUpvote(rev.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold transition ${
                      rev.isUserUpvoted
                        ? 'bg-orange-50 text-orange-600 border border-orange-200'
                        : 'hover:bg-slate-100 text-slate-600'
                    }`}
                    title="点赞"
                  >
                    <ThumbsUp className={`w-3.5 h-3.5 ${rev.isUserUpvoted ? 'fill-orange-600' : ''}`} />
                    <span>{rev.upvotes}</span>
                  </button>

                  {/* Downvote */}
                  <button
                    onClick={() => toggleDownvote(rev.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold transition ${
                      rev.isUserDownvoted
                        ? 'bg-slate-200 text-slate-900 border border-slate-300'
                        : 'hover:bg-slate-100 text-slate-500'
                    }`}
                    title="点踩 (觉得不真实或无帮助)"
                  >
                    <ThumbsDown className={`w-3.5 h-3.5 ${rev.isUserDownvoted ? 'fill-slate-800' : ''}`} />
                    <span>{rev.downvotes}</span>
                  </button>

                  {/* Reply Button */}
                  <button
                    onClick={() =>
                      setActiveReplyReviewId(activeReplyReviewId === rev.id ? null : rev.id)
                    }
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{rev.replies.length > 0 ? `回复 (${rev.replies.length})` : '回复'}</span>
                  </button>

                  {/* Share Button (生成分享网页链接) */}
                  <button
                    onClick={() => setShareModalReview(rev)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-orange-50 hover:text-orange-600 text-slate-600 transition"
                    title="转发生成独立网页分享链接与精美卡片"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">转发链接</span>
                  </button>

                  {/* Favorite Button */}
                  <button
                    onClick={() => toggleFavoriteReview(rev.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition ${
                      rev.isFavorited
                        ? 'text-rose-600 bg-rose-50 font-semibold'
                        : 'hover:bg-slate-100 text-slate-600'
                    }`}
                    title="收藏该评价"
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${rev.isFavorited ? 'fill-rose-600' : ''}`} />
                    <span className="hidden sm:inline">{rev.isFavorited ? '已收藏' : '收藏'}</span>
                  </button>
                </div>

                {/* Right: Report Malicious Review Button */}
                <button
                  onClick={() => setReportModalReview(rev)}
                  className="flex items-center gap-1 text-slate-400 hover:text-rose-600 px-2 py-1 rounded-md transition"
                  title="向后台举报恶意刷差评/虚假广告"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>举报</span>
                </button>
              </div>

              {/* Replies Thread */}
              {rev.replies.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 bg-slate-50/80 p-3 rounded-xl">
                  {rev.replies.map((reply) => (
                    <div key={reply.id} className="text-xs flex items-start gap-2">
                      <img
                        src={reply.userAvatar}
                        alt={reply.userName}
                        className="w-5 h-5 rounded-full object-cover shrink-0 mt-0.5"
                      />
                      <div className="flex-1">
                        <span className="font-bold text-slate-800 mr-2">{reply.userName}:</span>
                        <span className="text-slate-700">{reply.content}</span>
                        <span className="text-[10px] text-slate-400 ml-2">{reply.createdAt}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Inline Reply Input Box */}
              {activeReplyReviewId === rev.id && (
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <input
                    type="text"
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendReply(rev.id)}
                    placeholder={`回复 @${rev.userName}...`}
                    className="flex-1 text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:border-orange-500 focus:outline-hidden"
                  />
                  <button
                    onClick={() => handleSendReply(rev.id)}
                    className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition"
                  >
                    <Send className="w-3 h-3" />
                    <span>发送</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Share Card Modal */}
      {shareModalReview && (
        <ShareCardModal
          review={shareModalReview}
          onClose={() => setShareModalReview(null)}
        />
      )}

      {/* Report Modal */}
      {reportModalReview && (
        <ReportModal
          review={reportModalReview}
          onClose={() => setReportModalReview(null)}
        />
      )}

      {/* Write Review Modal */}
      {isWriteModalOpen && stall && (
        <WriteReviewModal
          stall={stall}
          onClose={() => setIsWriteModalOpen(false)}
        />
      )}

      {/* Photo Lightbox Preview */}
      {previewPhotoUrl && (
        <div
          onClick={() => setPreviewPhotoUrl(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-3xl max-h-[90vh]">
            <img
              src={previewPhotoUrl}
              alt="原图实拍"
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
            <p className="text-center text-white/80 text-xs mt-3">点击任意位置关闭大图</p>
          </div>
        </div>
      )}
    </div>
  );
};
