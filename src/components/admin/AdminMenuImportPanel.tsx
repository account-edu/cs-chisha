import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import {
  commitMenuWorkbookImport,
  createIdempotencyKeyForPreview,
  getMenuImportBatch,
  MenuImportApiError,
  MenuImportBatchDetail,
  MenuImportCellIssue,
  MenuImportCommitResponse,
  MenuImportCounts,
  MenuImportDiffItem,
  menuWorkbookVersion,
  previewMenuWorkbookImport,
} from '../../services/adminMenuImport';

export const AdminMenuImportPanel: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const schemaVersion = menuWorkbookVersion;

  // Preview state
  const [previewPhase, setPreviewPhase] = useState<
    'idle' | 'loading' | 'ready' | 'validation_failed' | 'error'
  >('idle');
  const [previewId, setPreviewId] = useState<string>('');
  const [baseRevision, setBaseRevision] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [counts, setCounts] = useState<MenuImportCounts | null>(null);
  const [diffs, setDiffs] = useState<MenuImportDiffItem[]>([]);
  const [errors, setErrors] = useState<MenuImportCellIssue[]>([]);
  const [warnings, setWarnings] = useState<MenuImportCellIssue[]>([]);
  const [previewMessage, setPreviewMessage] = useState<string>('');
  const [previewRequestId, setPreviewRequestId] = useState<string | null>(null);

  // Commit state (binds previewId, baseRevision, and stable Idempotency-Key)
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');
  const [commitPhase, setCommitPhase] = useState<
    'idle' | 'committing' | 'committed' | 'conflict_409' | 'retryable_error'
  >('idle');
  const [commitResult, setCommitResult] = useState<MenuImportCommitResponse | null>(null);
  const [commitErrorMessage, setCommitErrorMessage] = useState<string>('');
  const [commitRequestId, setCommitRequestId] = useState<string | null>(null);

  // Batch lookup state (#45)
  const [lookupBatchId, setLookupBatchId] = useState<string>('');
  const [batchPhase, setBatchPhase] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [batchDetail, setBatchDetail] = useState<MenuImportBatchDetail | null>(null);
  const [batchErrorMessage, setBatchErrorMessage] = useState<string>('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    // Keep existing batch lookup available, reset preview only when picking a new file
    setPreviewPhase('idle');
    setPreviewId('');
    setBaseRevision('');
    setExpiresAt('');
    setCounts(null);
    setDiffs([]);
    setErrors([]);
    setWarnings([]);
    setPreviewMessage('');
    setCommitPhase('idle');
    setCommitResult(null);
    setCommitErrorMessage('');
  };

  const runPreview = async () => {
    if (!selectedFile) {
      setPreviewPhase('error');
      setPreviewMessage('请先选择单表九栏的 .xlsx 菜品录入表。');
      return;
    }

    setPreviewPhase('loading');
    setPreviewMessage('');
    setPreviewRequestId(null);
    setCommitPhase('idle');
    setCommitResult(null);
    setCommitErrorMessage('');

    try {
      const res = await previewMenuWorkbookImport(selectedFile, {
        fileName: selectedFile.name,
        schemaVersion,
      });

      setPreviewRequestId(res.requestId || null);
      setWarnings(res.warnings);

      if (!res.ok) {
        // HTTP 422 validation_failed
        setErrors(res.errors);
        setCounts(null);
        setDiffs([]);
        setPreviewId('');
        setBaseRevision('');
        setPreviewMessage(res.message);
        setPreviewPhase('validation_failed');
        return;
      }

      setErrors(res.errors);
      setCounts(res.counts);
      setDiffs(res.diffs);
      setPreviewId(res.previewId);
      setBaseRevision(res.baseRevision);
      setExpiresAt(res.expiresAt);
      // Generate stable Idempotency-Key bound to this previewId & baseRevision
      const stableKey = createIdempotencyKeyForPreview(res.previewId, res.baseRevision);
      setIdempotencyKey(stableKey);
      setPreviewPhase(res.errors.length > 0 ? 'validation_failed' : 'ready');
    } catch (err) {
      if (err instanceof MenuImportApiError) {
        setPreviewRequestId(err.requestId);
        setPreviewMessage(err.message);
      } else {
        setPreviewMessage(err instanceof Error ? err.message : '导入预览请求失败，请重试。');
      }
      setPreviewPhase('error');
    }
  };

  const runCommit = async () => {
    if (!previewId || !baseRevision) return;
    const keyToUse = idempotencyKey || createIdempotencyKeyForPreview(previewId, baseRevision);
    if (!idempotencyKey) setIdempotencyKey(keyToUse);

    setCommitPhase('committing');
    setCommitErrorMessage('');
    setCommitRequestId(null);

    try {
      const committed = await commitMenuWorkbookImport({
        previewId,
        baseRevision,
        idempotencyKey: keyToUse,
      });
      setCommitResult(committed);
      setCommitPhase('committed');
      setLookupBatchId(committed.batchId);
      // Automatically fetch batch detail via #45
      await fetchBatchById(committed.batchId);
    } catch (err) {
      if (err instanceof MenuImportApiError) {
        setCommitRequestId(err.requestId);
        setCommitErrorMessage(err.message);
        if (err.status === 409 || err.requiresRePreview) {
          setCommitPhase('conflict_409');
          return;
        }
      } else {
        setCommitErrorMessage(
          err instanceof Error
            ? err.message
            : '确认请求超时或中断，请使用原幂等键重试或通过批次号查回。'
        );
      }
      setCommitPhase('retryable_error');
    }
  };

  const fetchBatchById = async (targetBatchId?: string) => {
    const id = (targetBatchId ?? lookupBatchId).trim();
    if (!id) {
      setBatchPhase('error');
      setBatchErrorMessage('请输入要查询的批次号（batchId）。');
      return;
    }

    setBatchPhase('loading');
    setBatchErrorMessage('');
    try {
      const detail = await getMenuImportBatch(id);
      setBatchDetail(detail);
      setBatchPhase('loaded');
    } catch (err) {
      setBatchDetail(null);
      if (err instanceof MenuImportApiError) {
        setBatchErrorMessage(err.message);
      } else {
        setBatchErrorMessage(err instanceof Error ? err.message : '批次查询失败。');
      }
      setBatchPhase('error');
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Section 1: File Selection & Preview Trigger (#42) */}
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#234b39]" />
              <span>M04 菜单工作簿（.xlsx）批量导入预览与确认</span>
            </h3>
            <p className="mt-1 text-slate-500">
              预览单表九栏的菜品变更和错误位置。确认后整批进入待核验区，逐道审核后公开。
            </p>
          </div>
          <span className="self-start sm:self-auto px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-slate-700">
            schemaVersion={schemaVersion}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <label className="flex-1 flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 cursor-pointer hover:border-[#47745a]">
            <Upload className="w-4 h-4 text-[#47745a] shrink-0" />
            <div className="flex-1 truncate">
              <span className="font-semibold text-slate-800">
                {selectedFile ? selectedFile.name : '选择 .xlsx 菜单采集工作簿…'}
              </span>
              {selectedFile && (
                <span className="ml-2 text-slate-400">
                  ({(selectedFile.size / 1024).toFixed(1)} KiB)
                </span>
              )}
            </div>
            <input
              type="file"
              aria-label="选择菜单采集工作簿(.xlsx)"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={previewPhase === 'loading' || commitPhase === 'committing'}
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <button
            type="button"
            disabled={!selectedFile || previewPhase === 'loading' || commitPhase === 'committing'}
            onClick={runPreview}
            className="px-5 py-3 rounded-xl bg-[#234b39] hover:bg-[#193b2c] disabled:opacity-50 text-white font-bold transition flex items-center justify-center gap-1.5 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${previewPhase === 'loading' ? 'animate-spin' : ''}`} />
            <span>{previewPhase === 'loading' ? '正在解析与校验…' : '1. 上传并生成预览'}</span>
          </button>
        </div>

        {previewPhase === 'error' && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-rose-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">预览请求未通过</p>
              <p>{previewMessage}</p>
              {previewRequestId && <p className="text-[10px] font-mono text-rose-500">requestId: {previewRequestId}</p>}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Preview Results — Counts, Blocking Errors (422), Warnings, and Field Diffs */}
      {(previewPhase === 'ready' || previewPhase === 'validation_failed') && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="space-y-0.5">
              <h4 className="text-sm font-bold text-slate-900">导入预览结果</h4>
              {previewId && (
                <p className="text-[11px] text-slate-500 font-mono">
                  previewId: {previewId} · baseRevision: {baseRevision} · 有效期至: {expiresAt || '30分钟内'}
                </p>
              )}
            </div>
            {counts && (
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                  新增: {counts.created}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 font-bold">
                  更新: {counts.updated}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 font-bold">
                  保持: {counts.unchanged}
                </span>
              </div>
            )}
          </div>

          {/* Blocking Errors Table (sheet / row / column / code / message) */}
          {errors.length > 0 && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-rose-900 font-bold">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  存在 {errors.length} 项阻断错误（422），请按下列工作表、行号与列名修改工作簿后重新上传预览：
                </span>
              </div>
              {previewMessage && <p className="text-rose-700">{previewMessage}</p>}

              <div className="overflow-x-auto rounded-lg border border-rose-200 bg-white">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-rose-100/70 text-rose-950 border-b border-rose-200">
                      <th className="py-2 px-3 font-bold">工作表 (sheet)</th>
                      <th className="py-2 px-3 font-bold">Excel 行号 (row)</th>
                      <th className="py-2 px-3 font-bold">列名 (column)</th>
                      <th className="py-2 px-3 font-bold">错误码 (code)</th>
                      <th className="py-2 px-3 font-bold">错误说明 (message)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100">
                    {errors.map((err, idx) => (
                      <tr key={`${err.sheet}-${err.row}-${err.column}-${idx}`} className="hover:bg-rose-50/40">
                        <td className="py-2 px-3 font-semibold text-slate-900">{err.sheet}</td>
                        <td className="py-2 px-3 font-mono font-bold text-rose-700">第 {err.row} 行</td>
                        <td className="py-2 px-3 font-semibold text-slate-800">{err.column}</td>
                        <td className="py-2 px-3 font-mono text-rose-600">{err.code}</td>
                        <td className="py-2 px-3 text-slate-700">{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Non-blocking Pending Publish Warnings */}
          {warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-950 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  待核验发布缺项提醒（共 {warnings.length} 项）：以下记录可导入保存为待核验（pending），但在后续核验发布前须补齐对应证据
                </span>
              </div>
              <ul className="space-y-1.5 text-amber-900">
                {warnings.map((w, idx) => (
                  <li key={`${w.sheet}-${w.row}-${idx}`} className="bg-white/80 rounded-lg px-3 py-2 border border-amber-200">
                    <b>{w.sheet}</b> · 第 <b>{w.row}</b> 行 · <b>{w.column}</b>（<code>{w.code}</code>）：{w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Field-level Diffs Table */}
          {diffs.length > 0 && (
            <div className="space-y-2">
              <h5 className="font-bold text-slate-800">逐字段变更差异明细（{diffs.length} 条记录）</h5>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <th className="py-2 px-3 font-bold">Excel 行号</th>
                      <th className="py-2 px-3 font-bold">菜品</th>
                      <th className="py-2 px-3 font-bold">操作</th>
                      <th className="py-2 px-3 font-bold">字段变更（旧值 → 新值）</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {diffs.map((d) => (
                      <tr key={d.row}>
                        <td className="py-2 px-3 font-semibold text-slate-800">{d.row}</td>
                        <td className="py-2 px-3 font-mono text-slate-700">
                          {String(d.after.name || d.dishId || '新菜品')}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              d.action === 'created'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {{ created: '新增', updated: '更新', unchanged: '无变化' }[d.action]}
                          </span>
                        </td>
                        <td className="py-2 px-3 space-y-1">
                          {d.changes.map((field) => (
                            <div key={field} className="font-mono text-[11px]">
                              <span className="font-semibold text-slate-700">{{
                                name: '菜名', spec: '规格', priceFen: '堂食价（分）', supplyStatus: '供应状态',
                                mealTypes: '餐次', source: '来源说明',
                              }[field] || field}</span>{' '}
                              <span className="text-slate-400 line-through">{String(d.before?.[field] ?? '空白')}</span> →{' '}
                              <span className="text-emerald-700 font-bold">{String(d.after[field] ?? '空白')}</span>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Explicit Commit Controls (#43) */}
          {previewPhase === 'ready' && errors.length === 0 && (
            <div className="rounded-xl bg-[#f4f7f2] border border-[#d6e0cf] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-bold text-[#234b39]">2. 显式确认导入为待核验批次</p>
                  <p className="text-[11px] text-slate-600 font-mono">
                    绑定基线: baseRevision={baseRevision} · 稳定幂等键: Idempotency-Key={idempotencyKey}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={commitPhase === 'committing' || commitPhase === 'committed'}
                  onClick={runCommit}
                  className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold transition shrink-0"
                >
                  {commitPhase === 'committing'
                    ? '正在原子提交…'
                    : commitPhase === 'committed'
                    ? '已确认导入'
                    : '确认导入为待核验批次'}
                </button>
              </div>

              {/* 409 Conflict / Preview Expired -> Re-preview prompt */}
              {commitPhase === 'conflict_409' && (
                <div role="alert" className="rounded-lg bg-amber-50 border border-amber-300 p-3 text-amber-950 space-y-2">
                  <p className="font-bold">版本冲突或预览已过期（409），请重做预览</p>
                  <p>{commitErrorMessage}</p>
                  <button
                    type="button"
                    onClick={runPreview}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    用当前文件重新生成预览
                  </button>
                </div>
              )}

              {/* Lost Commit Response / Timeout -> Retry with exact same Idempotency-Key */}
              {commitPhase === 'retryable_error' && (
                <div role="alert" className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-rose-900 space-y-2">
                  <p className="font-bold">确认响应未收到或保存失败</p>
                  <p>{commitErrorMessage}</p>
                  {commitRequestId && (
                    <p className="text-[10px] font-mono text-rose-500">requestId: {commitRequestId}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={runCommit}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      复用原幂等键重试确认 ({idempotencyKey})
                    </button>
                  </div>
                </div>
              )}

              {/* Commit Success Banner */}
              {commitPhase === 'committed' && commitResult && (
                <div
                  role="status"
                  className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      批次已原子保存为待核验状态：<b>batchId = {commitResult.batchId}</b>（HTTP{' '}
                      {commitResult.httpStatus}，新增 {commitResult.counts.created} / 更新{' '}
                      {commitResult.counts.updated} / 保持 {commitResult.counts.unchanged}）
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchBatchById(commitResult.batchId)}
                    className="px-3 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-100 shrink-0"
                  >
                    刷新批次详情
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Section 3: Batch Query & Timeout Recovery (#45 GET /api/admin/menu-imports/{batchId}) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            3. 导入批次查询与超时结果查回（GET /api/admin/menu-imports/&#123;batchId&#125;）
          </h4>
          <p className="mt-0.5 text-slate-500">
            在页面刷新或确认超时后，可按批次号（batchId）查回导入计数与待核验进度汇总。
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchBatchById();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            aria-label="输入导入批次号(batchId)"
            value={lookupBatchId}
            onChange={(e) => setLookupBatchId(e.target.value)}
            placeholder="输入批次号，例如：batch1"
            className="flex-1 rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-[#47745a]"
          />
          <button
            type="submit"
            disabled={batchPhase === 'loading'}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold flex items-center justify-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5" />
            <span>查询批次</span>
          </button>
        </form>

        {batchPhase === 'error' && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-800">
            {batchErrorMessage}
          </div>
        )}

        {batchPhase === 'loaded' && batchDetail && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900 font-mono">
                批次号: {batchDetail.batchId}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                状态: {batchDetail.state === 'pending' ? '待核验' : '已完成核验'}
              </span>
            </div>
            <p className="text-slate-600">创建时间: {batchDetail.createdAt || '已记录'}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div className="rounded-lg bg-white p-2 border border-slate-200">
                <span className="text-slate-400 block text-[10px]">导入新增</span>
                <b className="text-sm text-slate-800">{batchDetail.counts.created}</b>
              </div>
              <div className="rounded-lg bg-white p-2 border border-slate-200">
                <span className="text-slate-400 block text-[10px]">导入更新</span>
                <b className="text-sm text-slate-800">{batchDetail.counts.updated}</b>
              </div>
              <div className="rounded-lg bg-white p-2 border border-slate-200">
                <span className="text-slate-400 block text-[10px]">保持不变</span>
                <b className="text-sm text-slate-800">{batchDetail.counts.unchanged}</b>
              </div>
              <div className="rounded-lg bg-amber-50 p-2 border border-amber-200">
                <span className="text-amber-700 block text-[10px]">待核验</span>
                <b className="text-sm text-amber-900">{batchDetail.reviewSummary.pending}</b>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2 border border-emerald-200">
                <span className="text-emerald-700 block text-[10px]">已通过</span>
                <b className="text-sm text-emerald-900">{batchDetail.reviewSummary.approved}</b>
              </div>
              <div className="rounded-lg bg-rose-50 p-2 border border-rose-200">
                <span className="text-rose-700 block text-[10px]">已驳回</span>
                <b className="text-sm text-rose-900">{batchDetail.reviewSummary.rejected}</b>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-200">
                <span className="text-slate-600 block text-[10px]">已停用</span>
                <b className="text-sm text-slate-800">{batchDetail.reviewSummary.archived}</b>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
