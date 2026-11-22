const apiBaseUrl = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

export type MenuReviewStatus = 'pending' | 'approved' | 'rejected' | 'archived';
export type MenuReviewDecision = 'approve' | 'reject' | 'archive';

export interface MenuReviewFields {
  dishId?: string | null;
  parentDishId?: string | null;
  name?: string | null;
  spec?: string | null;
  priceFen?: number | null;
  source?: string | null;
  supplyStatus?: string | null;
  mealTypes?: string[] | null;
  canteenName?: string | null;
  stallName?: string | null;
  canteenId?: string | null;
  stallId?: string | null;
}

export interface MenuReviewItem {
  id: string;
  dishId: string;
  entityType: string;
  status: MenuReviewStatus;
  revision: number;
  batchId: string;
  createdAt: string;
  changes: string[];
  fields: MenuReviewFields;
  active: boolean;
  evidenceSummary: { source: string | null; hasKnownPrice: boolean };
}

export interface MenuReviewPage {
  items: MenuReviewItem[];
  nextCursor: string | null;
}

export interface MenuReviewDecisionResult {
  revision: number;
  catalogRevision: string;
  status: MenuReviewStatus;
}

export interface MenuReviewIssue {
  field: string;
  reason: string;
}

export class MenuReviewError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: MenuReviewIssue[];
  readonly requestId: string | null;
  constructor(status: number, code: string, message: string, details: MenuReviewIssue[] = [], requestId: string | null = null) {
    super(message);
    this.name = 'MenuReviewError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const invalidResponse = () => new MenuReviewError(502, 'invalid_response', '核验服务响应不完整，请刷新后确认最新状态。');

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

async function request<T>(path: string, init: RequestInit, shape: (body: Record<string, unknown>) => T, fetchImpl: typeof fetch = fetch): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(`${apiBaseUrl}${path}`, { credentials: 'include', ...init });
  } catch {
    throw new MenuReviewError(0, 'network_error', '网络异常，请检查连接后重试。');
  }
  const body = await readJson(response);
  if (!response.ok) {
    const details = Array.isArray(body.details) ? (body.details as MenuReviewIssue[]) : [];
    throw new MenuReviewError(
      response.status,
      typeof body.code === 'string' ? body.code : 'request_failed',
      typeof body.message === 'string' ? body.message : '请求失败，请稍后重试。',
      details,
      typeof body.requestId === 'string' ? body.requestId : null,
    );
  }
  return shape(body);
}

const toItem = (value: unknown): MenuReviewItem | null => {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id || !isRecord(value.fields) ||
      typeof value.revision !== 'number' || !Number.isSafeInteger(value.revision) || value.revision < 1) return null;
  const fields = value.fields;
  return {
    id: value.id,
    dishId: typeof value.dishId === 'string' ? value.dishId : '',
    entityType: typeof value.entityType === 'string' ? value.entityType : 'dish',
    status: (typeof value.status === 'string' ? value.status : 'pending') as MenuReviewStatus,
    revision: value.revision,
    batchId: typeof value.batchId === 'string' ? value.batchId : '',
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
    changes: Array.isArray(value.changes) ? value.changes.filter((item): item is string => typeof item === 'string') : [],
    fields: {
      dishId: typeof fields.dishId === 'string' ? fields.dishId : null,
      parentDishId: typeof fields.parentDishId === 'string' ? fields.parentDishId : null,
      name: typeof fields.name === 'string' ? fields.name : null,
      spec: typeof fields.spec === 'string' ? fields.spec : null,
      priceFen: typeof fields.priceFen === 'number' ? fields.priceFen : null,
      source: typeof fields.source === 'string' ? fields.source : null,
      supplyStatus: typeof fields.supplyStatus === 'string' ? fields.supplyStatus : null,
      mealTypes: Array.isArray(fields.mealTypes) ? fields.mealTypes.filter((item): item is string => typeof item === 'string') : [],
      canteenName: typeof fields.canteenName === 'string' ? fields.canteenName : null,
      stallName: typeof fields.stallName === 'string' ? fields.stallName : null,
      canteenId: typeof fields.canteenId === 'string' ? fields.canteenId : null,
      stallId: typeof fields.stallId === 'string' ? fields.stallId : null,
    },
    active: value.active === true,
    evidenceSummary: {
      source: isRecord(value.evidenceSummary) && typeof value.evidenceSummary.source === 'string'
        ? value.evidenceSummary.source : null,
      hasKnownPrice: isRecord(value.evidenceSummary) && value.evidenceSummary.hasKnownPrice === true,
    },
  };
};

export async function listMenuReviews(
  options: { status?: MenuReviewStatus; cursor?: string | null; limit?: number } = {},
  fetchImpl: typeof fetch = fetch,
): Promise<MenuReviewPage> {
  const status = options.status ?? 'pending';
  const limit = options.limit ?? 20;
  const query = new URLSearchParams({ status, limit: String(limit) });
  if (options.cursor) query.set('cursor', options.cursor);
  return request(`/api/admin/menu-reviews?${query.toString()}`, { method: 'GET', headers: { Accept: 'application/json' } }, body => {
    if (!Array.isArray(body.items) || (body.nextCursor !== null && typeof body.nextCursor !== 'string')) {
      throw invalidResponse();
    }
    const items = body.items.map(toItem).filter((item): item is MenuReviewItem => item !== null);
    if (items.length !== body.items.length || items.some(item => item.status !== status)) throw invalidResponse();
    return { items, nextCursor: body.nextCursor };
  }, fetchImpl);
}

export async function decideMenuReview(
  id: string,
  input: { revision: number; decision: MenuReviewDecision; reason?: string | null },
  fetchImpl: typeof fetch = fetch,
): Promise<MenuReviewDecisionResult> {
  if (!id) throw new MenuReviewError(0, 'invalid_id', '缺少核验记录标识。');
  if ((input.decision === 'reject' || input.decision === 'archive') && !(input.reason ?? '').trim()) {
    throw new MenuReviewError(422, 'reason_required', '驳回与停用必须填写理由。');
  }
  return request(`/api/admin/menu-reviews/dish/${encodeURIComponent(id)}/decisions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ revision: input.revision, decision: input.decision, reason: input.reason ?? null }),
  }, body => {
    const expected = { approve: 'approved', reject: 'rejected', archive: 'archived' } as const;
    if (typeof body.revision !== 'number' || !Number.isSafeInteger(body.revision) || body.revision <= input.revision ||
        typeof body.catalogRevision !== 'string' || !body.catalogRevision || body.status !== expected[input.decision]) {
      throw invalidResponse();
    }
    return { revision: body.revision, catalogRevision: body.catalogRevision, status: expected[input.decision] };
  }, fetchImpl);
}

export const formatFen = (fen: number | null | undefined): string =>
  typeof fen === 'number' && Number.isFinite(fen) ? (fen / 100).toFixed(2) : '待核实';

export const SUPPLY_LABELS: Record<string, string> = {
  available: '有供应',
  unknown: '供应待确认',
  sold_out: '售罄',
  discontinued: '停售',
  closed: '窗口关闭',
};

export const MEAL_LABELS: Record<string, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};
