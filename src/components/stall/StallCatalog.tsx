import React, { useEffect, useState } from 'react';
import { FormalCatalogItem, Mvp2ApiError, formatCatalogPrice, getFormalCatalog } from '../../services/campusData';
import type { Stall } from '../../types';

export function StallCatalog({ stall }: { stall: Stall }) {
  const [items, setItems] = useState<FormalCatalogItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const request: typeof fetch = (input, init) => fetch(input, { ...init, signal: controller.signal });
    async function load() {
      try {
        const rows: FormalCatalogItem[] = [];
        let cursor: string | null = null;
        do {
          const page = await getFormalCatalog({ campusId: stall.campusId, stallId: stall.id, cursor, limit: 100 }, request);
          rows.push(...page.items);
          cursor = page.nextCursor;
        } while (cursor && !controller.signal.aborted);
        if (!controller.signal.aborted) {
          setItems(rows);
          setStatus('ready');
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setStatus(error instanceof Mvp2ApiError && error.code === 'invalid_condition' ? 'ready' : 'error');
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [stall.campusId, stall.id, retry]);

  if (status === 'loading') return <p role="status">正在加载已核验菜品…</p>;
  if (status === 'error') return <p role="status">
    已核验菜品暂时无法加载。{' '}
    <button className="underline" onClick={() => { setStatus('loading'); setRetry((value) => value + 1); }}>重试</button>
  </p>;
  if (!items.length) return stall.dishes.length ? null : <p>该档口暂无已核验菜品。</p>;

  return <ul aria-label="已核验菜品" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {items.map((item) => <li key={item.specId} className="flex justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <p className="font-bold">{item.name}</p>
        <p className="mt-1 text-xs text-slate-600">
          {[item.stallName, item.canteenName, item.floor].filter(Boolean).join(' · ')}
        </p>
      </div>
      <span className="shrink-0 font-bold text-[#bd4a2f]">{formatCatalogPrice(item.priceFen).text}</span>
    </li>)}
  </ul>;
}
