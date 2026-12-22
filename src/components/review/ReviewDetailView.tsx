import React, { useEffect, useState } from 'react';
import { Link } from '../../context/RouterContext';
import { getReview } from '../../services/community';
import type { Review } from '../../types';
import { ArrowLeft, MapPin, RefreshCw } from 'lucide-react';

interface ReviewDetailViewProps {
  reviewId: string;
}

type DetailStatus = 'loading' | 'ready' | 'notFound' | 'error';

export const ReviewDetailView: React.FC<ReviewDetailViewProps> = ({ reviewId }) => {
  const [status, setStatus] = useState<DetailStatus>('loading');
  const [review, setReview] = useState<Review | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setReview(null);
    getReview(reviewId)
      .then((data) => {
        if (!active) return;
        if (!data || data.status !== 'active') {
          setStatus('notFound');
          return;
        }
        setReview(data);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : '';
        setStatus(message.includes('不存在') || message.includes('已删除') ? 'notFound' : 'error');
      });
    return () => { active = false; };
  }, [reviewId, reloadKey]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          to={{ name: 'reviews' }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#234d40] hover:underline underline-offset-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> 返回同学评价
        </Link>
        <span className="text-[10px] tracking-widest text-[#81936f] font-semibold">评价详情</span>
      </div>

      {status === 'loading' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500" role="status">
          正在加载评价…
        </div>
      )}

      {status === 'notFound' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3" role="alert">
          <p className="text-[10px] tracking-widest text-[#81936f] font-semibold">REVIEW NOT FOUND</p>
          <h1 className="text-xl font-bold text-[#253a32]">这条评价不存在或已删除</h1>
          <p className="text-sm text-slate-500">链接可能有误，或评价已被作者删除/被管理员隐藏。</p>
          <div className="pt-2">
            <Link
              to={{ name: 'reviews' }}
              className="inline-flex px-4 py-2 rounded-xl bg-[#234d40] hover:bg-[#193c2c] text-white text-xs font-bold transition"
            >
              查看同学评价
            </Link>
          </div>
        </section>
      )}

      {status === 'error' && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center space-y-3" role="alert">
          <h1 className="text-base font-bold text-rose-900">评价暂时无法加载</h1>
          <p className="text-xs text-rose-700">请检查网络连接后重试。</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-rose-200 text-rose-800 text-xs font-semibold hover:bg-rose-100 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" /> 重试
          </button>
        </section>
      )}

      {status === 'ready' && review && (
        <article className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-7 shadow-xs space-y-4">
          <header className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {review.userAvatar ? (
                <img src={review.userAvatar} alt={review.userName} className="w-11 h-11 rounded-full object-cover ring-2 ring-orange-500/20" />
              ) : (
                <div className="w-11 h-11 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center font-bold">
                  {(review.userName || '同').slice(0, 1)}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900 text-sm">{review.userName}</span>
                  <span className="text-[10px] bg-orange-100 text-orange-800 font-semibold px-2 py-0.5 rounded-full">
                    {review.userRole === 'student' ? '学生认证' : '教师认证'}
                  </span>
                  {review.userDepartment && <span className="text-[11px] text-slate-400">{review.userDepartment}</span>}
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-xs">
                  <span className="text-amber-500">{'★'.repeat(Math.round(review.rating))}{'☆'.repeat(Math.max(0, 5 - Math.round(review.rating)))}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">{Number(review.rating).toFixed(1)} 分</span>
                </div>
              </div>
            </div>
            <span className="text-[11px] text-slate-400 shrink-0">{review.createdAt}</span>
          </header>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {review.stallId ? (
              <Link
                to={{ name: 'stall', stallId: review.stallId }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#eff3ea] text-[#234d40] font-semibold hover:bg-[#e2ead8]"
              >
                <MapPin className="w-3.5 h-3.5" /> {review.stallName}
              </Link>
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600">{review.stallName}</span>
            )}
            {review.dishName && (
              <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 font-semibold">{review.dishName}</span>
            )}
          </div>

          <div className="flex items-center gap-4 text-[11px] text-slate-500">
            <span>口味: <b className="text-orange-600">{review.tasteScore}</b></span>
            <span>分量: <b className="text-orange-600">{review.portionScore}</b></span>
            <span>性价比: <b className="text-orange-600">{review.valueScore}</b></span>
          </div>

          <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">{review.content}</p>

          {review.photos && review.photos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {review.photos.map((photo, index) => (
                <div key={index} className="rounded-xl overflow-hidden border border-slate-200 aspect-square bg-slate-50">
                  <img src={photo} alt={`评价晒图 ${index + 1}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </article>
      )}
    </div>
  );
};
