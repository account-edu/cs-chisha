const apiBaseUrl = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const menuWorkbookVersion = 'menu.simple.v1';

export interface MenuImportCounts {
  created: number;
  updated: number;
  unchanged: number;
}

export interface MenuImportDiffItem {
  row: number;
  dishId: string | null;
  action: 'created' | 'updated' | 'unchanged';
  changes: string[];
  before: Record<string, string | number | string[] | null> | null;
  after: Record<string, string | number | string[] | null>;
}

export interface MenuImportCellIssue {
  sheet: string;
  row: number | null;
  column: string | null;
  code: string;
  message: string;
}

export interface MenuImportPreviewSuccess {
  ok: true;
  status: 200;
  requestId: string;
  previewId: string;
  baseRevision: string;
  expiresAt: string;
  counts: MenuImportCounts;
  diffs: MenuImportDiffItem[];
  errors: MenuImportCellIssue[];
  warnings: MenuImportCellIssue[];
}

export interface MenuImportPreviewValidationFailure {
  ok: false;
  status: 422;
  requestId: string | null;
  code: string;
  message: string;
  errors: MenuImportCellIssue[];
  warnings: MenuImportCellIssue[];
}

export type MenuImportPreviewResult =
  | MenuImportPreviewSuccess
  | MenuImportPreviewValidationFailure;

export interface MenuImportCommitResponse {
  requestId: string;
  batchId: string;
  state: 'pending';
  counts: MenuImportCounts;
  httpStatus: 200 | 201;
}

export interface MenuImportReviewSummary {
  pending: number;
  approved: number;
  rejected: number;
  archived: number;
}

export interface MenuImportBatchDetail {
  requestId?: string;
  batchId: string;
  state: 'pending' | 'reviewed';
  createdAt: string;
  counts: MenuImportCounts;
  reviewSummary: MenuImportReviewSummary;
}

export class MenuImportApiError extends Error {
  status: number;
  code: string;
  requestId: string | null;
  requiresRePreview: boolean;
  canRetryWithSameKey: boolean;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    requestId?: string | null;
    requiresRePreview?: boolean;
    canRetryWithSameKey?: boolean;
  }) {
    super(params.message);
    this.name = 'MenuImportApiError';
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId ?? null;
    this.requiresRePreview = Boolean(params.requiresRePreview);
    this.canRetryWithSameKey = Boolean(params.canRetryWithSameKey);
  }
}

/**
 * Generates a stable idempotency key bound to a specific previewId and baseRevision.
 * Retrying a lost commit response for the same preview reuses this exact key.
 */
export function createIdempotencyKeyForPreview(previewId: string, baseRevision: string): string {
  return `m04-commit-${previewId.trim()}-${baseRevision.trim()}`;
}

function hasCounts(value: unknown): value is MenuImportCounts {
  return !!value && typeof value === 'object' &&
    ['created', 'updated', 'unchanged'].every(key => {
      const count = (value as Record<string, number>)[key];
      return Number.isSafeInteger(count) && count >= 0;
    });
}

function invalidPayload(requestId: string | null, retry = false) {
  return new MenuImportApiError({
    status: 502, code: 'invalid_response', requestId, canRetryWithSameKey: retry,
    message: '导入服务返回的数据格式异常，请重试。',
  });
}

export async function previewMenuWorkbookImport(
  file: File | Blob,
  options?: {
    fileName?: string;
    schemaVersion?: string;
    fetchImpl?: typeof fetch;
  }
): Promise<MenuImportPreviewResult> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const schemaVersion = options?.schemaVersion ?? menuWorkbookVersion;
  const fileName =
    options?.fileName ?? (typeof (file as File).name === 'string' ? (file as File).name : 'menu.xlsx');

  if (!fileName.toLowerCase().endsWith('.xlsx')) {
    throw new MenuImportApiError({
      status: 415,
      code: 'unsupported_type',
      message: '请上传单表九栏的 .xlsx 菜品录入表。',
    });
  }

  const formData = new FormData();
  formData.append('file', file, fileName);
  formData.append('schemaVersion', schemaVersion);

  const response = await fetchImpl(`${apiBaseUrl}/api/admin/menu-imports/preview`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const requestId = typeof body?.requestId === 'string' ? body.requestId : null;

  if (response.status === 200) {
    if (!body || !requestId || typeof body.previewId !== 'string' || !body.previewId ||
        typeof body.baseRevision !== 'string' || !body.baseRevision ||
        typeof body.expiresAt !== 'string' || !Number.isFinite(Date.parse(body.expiresAt)) ||
        !hasCounts(body.counts) || !Array.isArray(body.diffs) || !Array.isArray(body.errors) || !Array.isArray(body.warnings) ||
        !body.diffs.every(item => item && Number.isSafeInteger(item.row) &&
          ['created', 'updated', 'unchanged'].includes(item.action) &&
          Array.isArray(item.changes) && item.changes.every((field: unknown) => typeof field === 'string') &&
          item.after && typeof item.after === 'object')) throw invalidPayload(requestId);
    return {
      ok: true,
      status: 200,
      requestId: requestId || '',
      previewId: String(body.previewId || ''),
      baseRevision: String(body.baseRevision || ''),
      expiresAt: String(body.expiresAt || ''),
      counts: body.counts,
      diffs: Array.isArray(body.diffs) ? (body.diffs as MenuImportDiffItem[]) : [],
      errors: Array.isArray(body.errors) ? (body.errors as MenuImportCellIssue[]) : [],
      warnings: Array.isArray(body.warnings) ? (body.warnings as MenuImportCellIssue[]) : [],
    };
  }

  if (response.status === 422) {
    return {
      ok: false,
      status: 422,
      requestId,
      code: typeof body?.code === 'string' ? body.code : 'validation_failed',
      message:
        typeof body?.message === 'string'
          ? body.message
          : '工作簿存在字段校验阻断错误，请按工作表、行号与列名修改后重新上传。',
      errors: Array.isArray(body?.errors) ? (body!.errors as MenuImportCellIssue[]) : [],
      warnings: Array.isArray(body?.warnings) ? (body!.warnings as MenuImportCellIssue[]) : [],
    };
  }

  if (response.status === 401) {
    throw new MenuImportApiError({
      status: 401,
      code: 'auth_required',
      message: typeof body?.message === 'string' ? body.message : '请先使用管理员账号登录后台。',
      requestId,
    });
  }

  if (response.status === 403) {
    throw new MenuImportApiError({
      status: 403,
      code: 'forbidden',
      message: typeof body?.message === 'string' ? body.message : '当前账号无管理员导入权限（403）。',
      requestId,
    });
  }

  if (response.status === 413) {
    throw new MenuImportApiError({
      status: 413,
      code: 'payload_too_large',
      message:
        typeof body?.message === 'string'
          ? body.message
          : '文件体积或总数据行数超出上限（限 5 MiB、1000 行、解压后 XML 12 MiB）。',
      requestId,
    });
  }

  if (response.status === 415) {
    throw new MenuImportApiError({
      status: 415,
      code: 'unsupported_type',
      message: typeof body?.message === 'string' ? body.message : '请使用单表九栏的 .xlsx 菜品录入表。',
      requestId,
    });
  }

  throw new MenuImportApiError({
    status: response.status || 500,
    code: typeof body?.code === 'string' ? body.code : 'server_error',
    message: typeof body?.message === 'string' ? body.message : `预览请求失败 (${response.status})`,
    requestId,
  });
}

export async function commitMenuWorkbookImport(
  params: {
    previewId: string;
    baseRevision: string;
    idempotencyKey: string;
  },
  fetchImpl: typeof fetch = fetch
): Promise<MenuImportCommitResponse> {
  const { previewId, baseRevision, idempotencyKey } = params;
  let response: Response;
  try {
    response = await fetchImpl(
      `${apiBaseUrl}/api/admin/menu-imports/${encodeURIComponent(previewId)}/commit`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ baseRevision }),
      }
    );
  } catch (err) {
    throw new MenuImportApiError({
      status: 0,
      code: 'network_timeout',
      message:
        err instanceof Error
          ? `确认请求网络超时或中断（${err.message}）。可复用原幂等键重试确认，或按批次号查回结果。`
          : '确认请求网络超时，可复用原幂等键安全重试。',
      canRetryWithSameKey: true,
    });
  }

  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const requestId = typeof body?.requestId === 'string' ? body.requestId : null;

  if (response.status === 201 || response.status === 200) {
    if (!body || !requestId || typeof body.batchId !== 'string' || !body.batchId ||
        body.state !== 'pending' || !hasCounts(body.counts)) throw invalidPayload(requestId, true);
    return {
      requestId: requestId || '',
      batchId: String(body.batchId || ''),
      state: (body.state as 'pending') || 'pending',
      counts: body.counts,
      httpStatus: response.status as 200 | 201,
    };
  }

  if (response.status === 409) {
    const code = typeof body?.code === 'string' ? body.code : 'revision_conflict';
    const message =
      typeof body?.message === 'string'
        ? body.message
        : code === 'preview_expired'
        ? '当前预览已超过有效期（409），请重新执行上传预览。'
        : '目录版本已发生变化或预览失效（409），请重新执行预览后再确认。';
    throw new MenuImportApiError({
      status: 409,
      code,
      message,
      requestId,
      requiresRePreview: true,
      canRetryWithSameKey: false,
    });
  }

  if (response.status === 401) {
    throw new MenuImportApiError({
      status: 401,
      code: 'auth_required',
      message: typeof body?.message === 'string' ? body.message : '管理员会话已失效（401），请重新登录。',
      requestId,
    });
  }

  if (response.status === 403) {
    throw new MenuImportApiError({
      status: 403,
      code: 'forbidden',
      message: typeof body?.message === 'string' ? body.message : '当前账号无权确认导入（403）。',
      requestId,
    });
  }

  throw new MenuImportApiError({
    status: response.status || 500,
    code: typeof body?.code === 'string' ? body.code : 'server_error',
    message:
      typeof body?.message === 'string'
        ? body.message
        : '确认导入失败（500），服务端已回滚或可复用原幂等键重试确认。',
    requestId,
    canRetryWithSameKey: true,
  });
}

export async function getMenuImportBatch(
  batchId: string,
  fetchImpl: typeof fetch = fetch
): Promise<MenuImportBatchDetail> {
  const trimmed = String(batchId ?? '').trim();
  if (!trimmed) {
    throw new MenuImportApiError({
      status: 400,
      code: 'invalid_batch_id',
      message: '请输入要查询的导入批次号（batchId）。',
    });
  }

  const response = await fetchImpl(
    `${apiBaseUrl}/api/admin/menu-imports/${encodeURIComponent(trimmed)}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }
  );

  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const requestId = typeof body?.requestId === 'string' ? body.requestId : null;

  if (response.status === 200) {
    const summary = body?.reviewSummary as Record<string, number> | undefined;
    if (!body || body.batchId !== trimmed || (body.state !== 'pending' && body.state !== 'reviewed') ||
        typeof body.createdAt !== 'string' || !Number.isFinite(Date.parse(body.createdAt)) ||
        !hasCounts(body.counts) || !summary || !['pending', 'approved', 'rejected', 'archived'].every(key =>
          Number.isSafeInteger(summary[key]) && summary[key] >= 0)) throw invalidPayload(requestId);
    return {
      requestId: requestId ?? undefined,
      batchId: String(body.batchId || trimmed),
      state: body.state,
      createdAt: String(body.createdAt || ''),
      counts: body.counts,
      reviewSummary: { pending: summary.pending, approved: summary.approved, rejected: summary.rejected, archived: summary.archived },
    };
  }

  if (response.status === 404) {
    throw new MenuImportApiError({
      status: 404,
      code: 'not_found',
      message: typeof body?.message === 'string' ? body.message : `未找到批次 ${trimmed}（404）。`,
      requestId,
    });
  }

  if (response.status === 401) {
    throw new MenuImportApiError({
      status: 401,
      code: 'auth_required',
      message: typeof body?.message === 'string' ? body.message : '未登录管理员会话（401）。',
      requestId,
    });
  }

  if (response.status === 403) {
    throw new MenuImportApiError({
      status: 403,
      code: 'forbidden',
      message: typeof body?.message === 'string' ? body.message : '普通用户无权查询导入批次（403）。',
      requestId,
    });
  }

  throw new MenuImportApiError({
    status: response.status || 500,
    code: typeof body?.code === 'string' ? body.code : 'server_error',
    message: typeof body?.message === 'string' ? body.message : `批次查询失败 (${response.status})`,
    requestId,
  });
}
