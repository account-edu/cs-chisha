import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, Clock, Loader2, RefreshCw, XCircle, Archive, AlertTriangle } from 'lucide-react';
import {
  decideMenuReview, listMenuReviews, formatFen, MEAL_LABELS, SUPPLY_LABELS, MenuReviewError,
  type MenuReviewDecision, type MenuReviewItem, type MenuReviewStatus,
} from '../../services/adminMenuReview';

const STATUS_TABS: Array<{ value: MenuReviewStatus; label: string }> = [
  { value: 'pending', label: '待核验' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'archived', label: '已停用' },
];

const FIELD_LABELS: Record<string, string> = {
  name: '菜名', spec: '规格', priceFen: '堂食价', source: '来源', supplyStatus: '供应',
  mealTypes: '餐次', canteenName: '食堂', stallName: '窗口',
};

export const AdminMenuReviewPanel: React.FC = () => {
  const [status, setStatus] = useState<MenuReviewStatus>('pending');
  const [items, setItems] = useState<MenuReviewItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<Array<{ id: string; name: string; ok: boolean; message: string }>>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasonFor, setReasonFor] = useState<{ id: string; decision: MenuReviewDecision } | null>(null);
  const [reason, setReason] = useState('');
  const loadSequence = useRef(0);
  const acting = useRef(false);

  const load = useCallback(async (targetStatus: MenuReviewStatus, targetCursor: string | null) => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError('');
    try {
      const page = await listMenuReviews({ status: targetStatus, cursor: targetCursor, limit: 20 });
      if (sequence !== loadSequence.current) return;
      setItems(page.items);
      setNextCursor(page.nextCursor);
    } catch (caught) {
      if (sequence !== loadSequence.current) return;
      const message = caught instanceof MenuReviewError ? caught.message : '核验队列加载失败。';
      setError(message);
      setItems([]);
      setNextCursor(null);
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSelected(new Set());
    setReasonFor(null);
    void load(status, cursor);
    return () => { loadSequence.current++; };
  }, [load, status, cursor]);

  const pendingCount = useMemo(() => (status === 'pending' ? items.length : 0), [items, status]);

  const applyDecisions = async (targetItems: MenuReviewItem[], decision: MenuReviewDecision, note: string | null) => {
    if (acting.current || loading || !targetItems.length) return;
    acting.current = true;
    setBusyId(targetItems.length === 1 ? targetItems[0].id : 'bulk');
    setResults([]);
    const outcomes: typeof results = [];
    let reload = false;
    try {
      for (const item of targetItems) {
        const name = item.fields.name || '该规格';
        try {
          const result = await decideMenuReview(item.id, { revision: item.revision, decision, reason: note });
          const action = { approve: '通过', reject: '驳回', archive: '停用' }[decision];
          outcomes.push({ id: item.id, name, ok: true, message: `已${action}，目录版本 ${result.catalogRevision}。` });
          reload = true;
        } catch (caught) {
          let message = caught instanceof MenuReviewError ? caught.message : '核验操作失败。';
          if (caught instanceof MenuReviewError && caught.status === 409) {
            message += ' 请查看最新记录并重新审阅。';
            reload = true;
          } else if (caught instanceof MenuReviewError && caught.details.length) {
            message += ' ' + caught.details.map(detail => `${detail.field}：${detail.reason}`).join('；');
          }
          outcomes.push({ id: item.id, name, ok: false, message });
        }
      }
      setResults(outcomes);
      setSelected(new Set());
      if (reload) {
        setReasonFor(null);
        setReason('');
        setCursorStack([]);
        if (cursor) setCursor(null);
        else await load(status, null);
      }
    } finally {
      acting.current = false;
      setBusyId(null);
    }
  };

  const applyDecision = (item: MenuReviewItem, action: MenuReviewDecision, note: string | null) =>
    applyDecisions([item], action, note);

  const renderItem = (item: MenuReviewItem) => {
    const fields = item.fields;
    const busy = busyId !== null || loading;
    return (
      <div key={item.id} className="border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {item.status === 'pending' && (
                <input type="checkbox" aria-label={`选中 ${fields.name || item.id}`}
                  disabled={busy} checked={selected.has(item.id)} onChange={event => {
                    const checked = event.target.checked;
                    setSelected(previous => {
                      const next = new Set(previous);
                      if (checked) next.add(item.id);
                      else next.delete(item.id);
                      return next;
                    });
                  }} />
              )}
              <span className="font-semibold text-slate-900">{fields.name || '（未命名菜品）'}</span>
              {fields.spec ? <span className="text-xs text-slate-500">{fields.spec}</span> : null}
              {item.changes.length ? (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">
                  {item.changes.map(change => FIELD_LABELS[change] || change).join('、')}
                </span>
              ) : null}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {fields.canteenName || fields.canteenId || '食堂待核实'} · {fields.stallName || fields.stallId || '窗口待核实'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold text-slate-900">{formatFen(fields.priceFen)} 元</div>
            <div className="text-[11px] text-slate-500">堂食价</div>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
          <div className="flex gap-1"><dt className="text-slate-400">来源</dt><dd>{fields.source || '缺失'}</dd></div>
          <div className="flex gap-1"><dt className="text-slate-400">供应</dt><dd>{SUPPLY_LABELS[fields.supplyStatus || 'unknown'] || fields.supplyStatus}</dd></div>
          <div className="flex gap-1"><dt className="text-slate-400">餐次</dt><dd>{(fields.mealTypes || []).map(meal => MEAL_LABELS[meal] || meal).join('、') || '未填'}</dd></div>
          <div className="flex gap-1"><dt className="text-slate-400">批次</dt><dd className="truncate">{item.batchId.slice(0, 8)}</dd></div>
        </dl>

        <div className="flex items-center gap-2 text-[11px]">
          <span className={item.evidenceSummary.hasKnownPrice ? 'text-emerald-600' : 'text-amber-600'}>
            {item.evidenceSummary.hasKnownPrice ? '有可比堂食价' : '缺可比较价格'}
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500">{item.evidenceSummary.source ? '来源已填写' : '来源缺失'}</span>
        </div>

        {reasonFor?.id === item.id ? (
          <div className="space-y-2">
            <textarea
              value={reason}
              onChange={event => setReason(event.target.value)}
              rows={2}
              maxLength={500}
              placeholder={reasonFor.decision === 'reject' ? '驳回理由（必填，500 字以内）' : '停用理由（必填，500 字以内）'}
              className="w-full text-xs border border-slate-200 rounded-lg p-2 focus:outline-hidden focus:border-slate-400"
            />
            <div className="flex gap-2">
              <button
                onClick={() => void applyDecision(item, reasonFor.decision, reason.trim() || null)}
                disabled={busy || !reason.trim()}
                className="px-3 py-1.5 text-xs rounded-lg bg-slate-900 text-white disabled:opacity-40"
              >
                {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : '确认'}
              </button>
              <button onClick={() => { setReasonFor(null); setReason(''); }} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-600">
                取消
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            {item.status === 'pending' ? (
              <>
                <button
                  onClick={() => void applyDecision(item, 'approve', null)}
                  disabled={busy}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg bg-emerald-600 text-white disabled:opacity-40"
                >
                  {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />} 通过
                </button>
                <button
                  onClick={() => { setReasonFor({ id: item.id, decision: 'reject' }); setReason(''); }}
                  disabled={busy}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-rose-600 disabled:opacity-40"
                >
                  <XCircle className="w-3 h-3" /> 驳回
                </button>
              </>
            ) : null}
            {item.status === 'approved' && item.active ? (
              <button
                onClick={() => { setReasonFor({ id: item.id, decision: 'archive' }); setReason(''); }}
                disabled={busy}
                className="flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-amber-600 disabled:opacity-40"
              >
                <Archive className="w-3 h-3" /> 停用
              </button>
            ) : null}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">菜单核验</h3>
          <p className="text-xs text-slate-500 mt-1">
            核对证据后作出决定。通过后进入正式目录；驳回与停用必须填写理由并留档。
          </p>
        </div>
        <button
          onClick={() => void load(status, cursor)}
          disabled={loading || busyId !== null}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-600"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> 刷新
        </button>
      </div>

      <div className="flex gap-2">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.value}
            disabled={busyId !== null}
            onClick={() => { setStatus(tab.value); setCursor(null); setCursorStack([]); }}
            className={`px-3 py-1.5 text-xs rounded-lg border ${
              status === tab.value ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 text-slate-600'
            }`}
          >
            {tab.label}
            {tab.value === 'pending' && pendingCount ? ` (${pendingCount})` : ''}
          </button>
        ))}
      </div>

      {status === 'pending' && items.length > 0 && (
        <button type="button" disabled={!selected.size || loading || busyId !== null}
          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs disabled:opacity-40"
          onClick={() => void applyDecisions(items.filter(item => selected.has(item.id)), 'approve', null)}>
          通过选中菜品（{selected.size}）
        </button>
      )}
      {results.length > 0 && (
        <ul aria-label="逐项核验结果" aria-live="polite" className="space-y-1">
          {results.map(result => (
            <li key={result.id} className={result.ok ? 'text-xs text-emerald-700' : 'text-xs text-rose-700'}>
              {result.name} · {result.message}
            </li>
          ))}
        </ul>
      )}
      {error ? (
        <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
          <AlertTriangle className="w-3.5 h-3.5" /> {error}
        </div>
      ) : null}

      {loading && !items.length ? (
        <div className="flex items-center gap-2 text-xs text-slate-500 py-6 justify-center">
          <Loader2 className="w-4 h-4 animate-spin" /> 加载核验队列…
        </div>
      ) : null}

      {!loading && !items.length && !error ? (
        <div className="text-center py-10 border border-dashed border-slate-200 rounded-xl">
          <Clock className="w-5 h-5 text-slate-300 mx-auto" />
          <p className="text-xs text-slate-500 mt-2">
            {status === 'pending' ? '当前没有待核验记录。导入后需先确认批次。' : '该状态下暂无记录。'}
          </p>
        </div>
      ) : null}

      <div className="space-y-3">{items.map(renderItem)}</div>

      {(cursorStack.length > 0 || nextCursor) && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <button
            onClick={() => {
              const stack = [...cursorStack];
              const previous = stack.pop() ?? null;
              setCursorStack(stack);
              setCursor(previous);
            }}
            disabled={!cursorStack.length}
            className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
          >
            上一页
          </button>
          <button
            onClick={() => { setCursorStack([...cursorStack, cursor]); setCursor(nextCursor); }}
            disabled={!nextCursor}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
          >
            下一页 <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
};
