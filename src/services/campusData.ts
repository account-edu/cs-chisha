import type { Stall } from '../types';
import type dishTypes from '../data/menu-dish-types.json';

const apiBaseUrl = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

export async function getCampusStalls(campusId: string): Promise<Stall[]> {
  const response = await fetch(`${apiBaseUrl}/api/campuses/${encodeURIComponent(campusId)}/stalls`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message || `请求失败 (${response.status})`);
  }
  return response.json() as Promise<Stall[]>;
}

export type Mvp2MealType = 'any' | 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MenuHeat = 'spicy' | 'mild' | 'unknown';
export type MenuDishType = keyof typeof dishTypes;
export interface MenuTextTags {
  version: string;
  basis: 'menu_text';
  heat: MenuHeat;
  dishType?: MenuDishType;
  mealRole?: 'main' | 'side' | 'unknown';
  tasteCodes: string[];
  mentionedIngredients: string[];
  ingredientList: 'unknown';
  crossContact: 'unknown';
}
export type Mvp2PriceChannel = 'dine_in' | 'takeaway';
export type Mvp2SourceType = 'stall_declared' | 'onsite_menu' | 'platform_menu' | 'user_report' | 'lab_report' | 'demo';
export type Mvp2SupplyStatus = 'available' | 'unknown' | 'sold_out' | 'discontinued' | 'closed';
export type Mvp2CatalogReasonCode = 'catalog_empty' | 'no_match' | null;
export type Mvp2RecommendationReasonCode =
  | 'catalog_empty'
  | 'no_match'
  | 'over_budget'
  | 'evidence_insufficient'
  | 'no_supply'
  | null;

export interface FormalCatalogItem {
  dishId: string;
  specId: string;
  parentDishId: string;
  campusId: string;
  canteenId: string;
  canteenName?: string;
  stallId: string;
  stallName?: string;
  floor?: string | null;
  windowNumber?: string | null;
  name: string;
  spec: string;
  dataStatus?: 'verified' | 'pending' | 'demo';
  priceFen: number | null;
  priceChannel: Mvp2PriceChannel | null;
  source: string | null;
  sourceType: Mvp2SourceType | null;
  checkedAt: string | null;
  supplyStatus: Mvp2SupplyStatus;
  mealTypes?: Exclude<Mvp2MealType, 'any'>[];
  tags?: MenuTextTags;
}

export interface FormalCatalogQuery {
  campusId?: string;
  canteenId?: string | null;
  stallId?: string | null;
  q?: string | null;
  heat?: MenuHeat | null;
  dishType?: MenuDishType | null;
  page?: number;
  cursor?: string | null;
  limit?: number;
}

export interface FormalCatalogResponse {
  requestId: string;
  campusId: string;
  catalogRevision?: string;
  items: FormalCatalogItem[];
  nextCursor: string | null;
  page?: number;
  totalPages?: number;
  totalItems?: number;
  reasonCode: Mvp2CatalogReasonCode;
}

export interface Mvp2FieldErrorDetail {
  field: string;
  reason: string;
  message?: string;
}

export class Mvp2ApiError extends Error {
  status: number;
  code: string;
  requestId: string | null;
  details: Mvp2FieldErrorDetail[];

  constructor(params: {
    status: number;
    code: string;
    message: string;
    requestId?: string | null;
    details?: Mvp2FieldErrorDetail[];
  }) {
    super(params.message);
    this.name = 'Mvp2ApiError';
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId ?? null;
    this.details = params.details ?? [];
  }
}

export interface Mvp2TasteConstraint {
  kind: 'prefer';
  code: string;
  label: string;
}

export interface Mvp2DietaryConstraint {
  kind: 'exclude' | 'unparsed';
  code?: string;
  label: string;
}

export interface Mvp2RecommendationRequest {
  campusId: string;
  canteenId: string | null;
  stallId: string | null;
  mealType: Mvp2MealType;
  heat?: MenuHeat | null;
  dishType?: MenuDishType | null;
  mainDishOnly?: boolean;
  budgetMaxFen: number;
  tasteConstraints: Mvp2TasteConstraint[];
  dietaryConstraints: Mvp2DietaryConstraint[];
  allowAI: boolean;
  aiAccessCode?: string;
}

export interface Mvp2CandidateSnapshot {
  dishId: string;
  specId?: string;
  parentDishId?: string;
  name: string;
  spec: string;
  canteenName: string;
  stallName: string;
  stallId?: string;
  mealTypes?: Exclude<Mvp2MealType, 'any'>[];
  tags?: MenuTextTags;
  floor?: string | null;
  windowNumber?: string | null;
  isDemo: boolean;
  price: {
    priceId?: string;
    amountFen: number;
    channel: Mvp2PriceChannel;
    source: string;
    sourceType: Mvp2SourceType;
    checkedAt: string;
    evidenceIds?: string[];
  };
  supply: {
    status: 'available' | 'unknown';
  };
}

export interface Mvp2RecommendationResponse {
  requestId: string;
  catalogRevision?: string;
  aiMode?: 'rules' | 'deepseek';
  fallbackReason?: string | null;
  result: {
    status: 'matched' | 'empty';
    reasonCode: Mvp2RecommendationReasonCode;
    candidates: Mvp2CandidateSnapshot[];
  };
}

export const PRESET_TASTE_OPTIONS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'light', label: '清淡' },
  { code: 'savory', label: '鲜香' },
  { code: 'spicy', label: '微辣/香辣' },
  { code: 'sweet', label: '酸甜/甜口' },
];

export const PRESET_DIETARY_OPTIONS: ReadonlyArray<{ code: string; label: string; aliases: string[] }> = [
  { code: 'peanut', label: '花生', aliases: ['花生', 'peanut'] },
  { code: 'seafood', label: '海鲜', aliases: ['海鲜', '虾', '蟹', '虾蟹', 'seafood'] },
  { code: 'dairy', label: '乳制品', aliases: ['乳制品', '牛奶', '奶制品', '乳糖', 'dairy'] },
  { code: 'gluten', label: '麸质', aliases: ['麸质', '小麦', '面筋', 'gluten'] },
  { code: 'coriander', label: '香菜', aliases: ['香菜', '芫荽', 'coriander'] },
];

export const MEAL_TYPE_LABELS: Record<Mvp2MealType, string> = {
  any: '不限餐次（含未标注餐次）',
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '夜宵/加餐',
};

export const SOURCE_TYPE_LABELS: Record<string, string> = {
  stall_declared: '窗口声明',
  onsite_menu: '现场菜单牌',
  platform_menu: '外卖平台公开菜单',
  user_report: '食客线索（已核实）',
  lab_report: '检测/实验报告',
};

/**
 * Strictly converts a yuan input string (e.g. "15", "15.00", "15.01", "200.00")
 * into integer fen in [100, 20000]. Rejects >2 decimal places (like "15.001"),
 * non-decimal formats, negative values, or out-of-range values without rounding.
 */
export function parseYuanToFen(rawYuan: string):
  | { ok: true; fen: number }
  | { ok: false; reason: 'invalid_amount'; message: string } {
  const trimmed = String(rawYuan ?? '').trim();
  if (!trimmed) {
    return { ok: false, reason: 'invalid_amount', message: '请输入预算金额（1.00 至 200.00 元）。' };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return {
      ok: false,
      reason: 'invalid_amount',
      message: '预算金额仅支持正十进制数且最多两位小数（1.00 至 200.00 元）。',
    };
  }
  const [intPart, decPart = ''] = trimmed.split('.');
  const paddedDec = (decPart + '00').slice(0, 2);
  const fen = Number(intPart) * 100 + Number(paddedDec);
  if (!Number.isSafeInteger(fen) || fen < 100 || fen > 20000) {
    return {
      ok: false,
      reason: 'invalid_amount',
      message: '预算范围须在 1.00 至 200.00 元之间（对应 100 至 20000 分）。',
    };
  }
  return { ok: true, fen };
}

/**
 * Formats catalog item priceFen. Never renders null/undefined as 0 yuan.
 */
export function formatCatalogPrice(
  priceFen: number | null | undefined,
  priceChannel?: Mvp2PriceChannel | null
): { text: string; isUnknown: boolean; channelLabel: string } {
  const channelLabel =
    priceChannel === 'dine_in' ? '堂食价' : priceChannel === 'takeaway' ? '外卖商品价' : '渠道待核实';
  if (priceFen === null || priceFen === undefined || !Number.isFinite(priceFen) || priceFen < 0) {
    return { text: '价格待核实', isUnknown: true, channelLabel };
  }
  return {
    text: `¥${(priceFen / 100).toFixed(2)}`,
    isUnknown: false,
    channelLabel,
  };
}

export function formatCatalogSupply(supplyStatus?: Mvp2SupplyStatus | string | null): {
  text: string;
  isUnknown: boolean;
} {
  if (supplyStatus === 'available') {
    return { text: '有供应', isUnknown: false };
  }
  if (supplyStatus === 'sold_out') {
    return { text: '已售罄', isUnknown: false };
  }
  if (supplyStatus === 'discontinued' || supplyStatus === 'closed') {
    return { text: '暂停供应', isUnknown: false };
  }
  return { text: '供应待确认', isUnknown: true };
}

/**
 * Parses checked preset dietary codes and free-text dietary input into
 * structured exclude / unparsed constraints without dropping unrecognized text.
 */
export function parseDietaryConstraintsInput(
  selectedPresetCodes: string[],
  freeText: string
): { constraints: Mvp2DietaryConstraint[]; unparsedLabels: string[] } {
  const constraints: Mvp2DietaryConstraint[] = [];
  const seenExcludeCodes = new Set<string>();
  const seenUnparsed = new Set<string>();
  const unparsedLabels: string[] = [];

  for (const code of selectedPresetCodes) {
    const preset = PRESET_DIETARY_OPTIONS.find((item) => item.code === code);
    if (preset && !seenExcludeCodes.has(preset.code)) {
      seenExcludeCodes.add(preset.code);
      constraints.push({ kind: 'exclude', code: preset.code, label: preset.label });
    }
  }

  const tokens = String(freeText ?? '')
    .split(/[,，、;；\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const lower = token.toLowerCase();
    const matchedPreset = PRESET_DIETARY_OPTIONS.find(
      (item) => item.code === lower || item.label === token || item.aliases.some((alias) => alias.toLowerCase() === lower)
    );
    if (matchedPreset) {
      if (!seenExcludeCodes.has(matchedPreset.code)) {
        seenExcludeCodes.add(matchedPreset.code);
        constraints.push({ kind: 'exclude', code: matchedPreset.code, label: matchedPreset.label });
      }
    } else if (!seenUnparsed.has(token)) {
      seenUnparsed.add(token);
      unparsedLabels.push(token);
      constraints.push({ kind: 'unparsed', label: token });
    }
  }

  return { constraints, unparsedLabels };
}

export function validateCatalogQueryInput(query: FormalCatalogQuery):
  | { ok: true; normalized: { campusId: string; canteenId: string | null; stallId: string | null; q: string; cursor: string | null; limit: number } }
  | { ok: false; details: Mvp2FieldErrorDetail[] } {
  const details: Mvp2FieldErrorDetail[] = [];
  const campusId = (query.campusId ?? 'shnu-fengxian').trim();
  if (campusId !== 'shnu-fengxian') {
    details.push({ field: 'campusId', reason: 'campus_mismatch', message: '当前仅支持上海师范大学奉贤校区（shnu-fengxian）。' });
  }
  const trimmedQ = String(query.q ?? '').trim();
  if (Array.from(trimmedQ).length > 100) {
    details.push({ field: 'q', reason: 'too_long', message: '搜索关键词去除首尾空白后最多 100 个字符。' });
  }
  const limit = query.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    details.push({ field: 'limit', reason: 'out_of_range', message: '单页条数须为 1 至 100 之间的整数。' });
  }
  if (details.length > 0) {
    return { ok: false, details };
  }
  return {
    ok: true,
    normalized: {
      campusId,
      canteenId: query.canteenId ? query.canteenId.trim() : null,
      stallId: query.stallId ? query.stallId.trim() : null,
      q: trimmedQ,
      cursor: query.cursor ? query.cursor.trim() : null,
      limit,
    },
  };
}

export function buildM01SelectionRequest(input: {
  campusId?: string;
  canteenId?: string | null;
  stallId?: string | null;
  mealType: string;
  heat?: MenuHeat | null;
  dishType?: MenuDishType | null;
  mainDishOnly?: boolean;
  budgetYuan: string;
  selectedTasteCodes: string[];
  selectedDietaryCodes: string[];
  customDietaryText: string;
  allowAI?: boolean;
}):
  | { ok: true; payload: Mvp2RecommendationRequest; unparsedLabels: string[] }
  | { ok: false; details: Mvp2FieldErrorDetail[] } {
  const details: Mvp2FieldErrorDetail[] = [];
  const campusId = (input.campusId ?? 'shnu-fengxian').trim();
  if (campusId !== 'shnu-fengxian') {
    details.push({ field: 'campusId', reason: 'campus_mismatch', message: '仅支持奉贤校区（shnu-fengxian）。' });
  }

  const validMeals = Object.keys(MEAL_TYPE_LABELS);
  if (!validMeals.includes(input.mealType as Mvp2MealType)) {
    details.push({ field: 'mealType', reason: 'invalid_enum', message: '请选择不限餐次、早餐、午餐、晚餐或夜宵/加餐。' });
  }

  const parsedBudget = parseYuanToFen(input.budgetYuan);
  if (!parsedBudget.ok) {
    details.push({ field: 'budgetMaxFen', reason: parsedBudget.reason, message: parsedBudget.message });
  }

  if (details.length > 0 || !parsedBudget.ok) {
    return { ok: false, details };
  }

  const tasteConstraints: Mvp2TasteConstraint[] = input.selectedTasteCodes
    .map((code) => PRESET_TASTE_OPTIONS.find((item) => item.code === code))
    .filter((item): item is { code: string; label: string } => Boolean(item))
    .map((item) => ({ kind: 'prefer', code: item.code, label: item.label }));

  const { constraints: dietaryConstraints, unparsedLabels } = parseDietaryConstraintsInput(
    input.selectedDietaryCodes,
    input.customDietaryText
  );

  return {
    ok: true,
    unparsedLabels,
    payload: {
      campusId,
      canteenId: input.canteenId ? input.canteenId.trim() : null,
      stallId: input.stallId ? input.stallId.trim() : null,
      mealType: input.mealType as Mvp2MealType,
      ...(input.heat ? { heat: input.heat } : {}),
      ...(input.dishType ? { dishType: input.dishType } : {}),
      ...(input.mainDishOnly ? { mainDishOnly: true } : {}),
      budgetMaxFen: parsedBudget.fen,
      tasteConstraints,
      dietaryConstraints,
      allowAI: Boolean(input.allowAI),
    },
  };
}

export async function getRandomCatalogDish(previous?: string): Promise<Mvp2CandidateSnapshot | null> {
  const query = previous ? '?' + new URLSearchParams({ previous }) : '';
  const response = await fetch(`${apiBaseUrl}/api/catalog/random${query}`);
  return (await parseMvp2Response<{ item: Mvp2CandidateSnapshot | null }>(response)).item;
}

async function parseMvp2Response<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    const code =
      typeof body?.code === 'string'
        ? body.code
        : response.status === 409
        ? 'cursor_expired'
        : response.status === 400
        ? 'invalid_condition'
        : 'server_error';
    const message =
      typeof body?.message === 'string'
        ? body.message
        : response.status === 409
        ? '目录版本已更新，请从第一页重新查询。'
        : response.status === 400
        ? '查询或选餐条件有误，请检查标红字段。'
        : '目录暂不可用，请稍后重试。';
    const requestId = typeof body?.requestId === 'string' ? body.requestId : null;
    const details = Array.isArray(body?.details) ? (body.details as Mvp2FieldErrorDetail[]) : [];
    throw new Mvp2ApiError({ status: response.status, code, message, requestId, details });
  }
  if (!body || typeof body !== 'object') {
    throw new Mvp2ApiError({
      status: 500,
      code: 'server_error',
      message: '目录服务返回格式异常，请稍后重试。',
    });
  }
  return body as T;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const validFen = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const validTimestamp = (value: unknown) => hasText(value) && Number.isFinite(Date.parse(value));
const officialSource = (value: unknown) =>
  ['onsite_menu', 'stall_declared', 'user_report', 'platform_menu', 'lab_report'].includes(String(value));
const validSupply = (value: unknown) => ['available', 'unknown', 'sold_out', 'discontinued', 'closed'].includes(String(value));

function invalidFormalResponse(requestId: unknown) {
  return new Mvp2ApiError({
    status: 502, code: 'invalid_response', requestId: hasText(requestId) ? requestId : null,
    message: '服务返回的正式菜品数据有误，请手动重试。',
  });
}

function isFormalCatalogItem(value: unknown, campusId: string): boolean {
  if (!isRecord(value)) return false;
  const item = value;
  return item.campusId === campusId && item.dataStatus === 'verified' &&
    hasText(item.dishId) && item.specId === item.dishId && hasText(item.parentDishId) &&
    hasText(item.name) && typeof item.spec === 'string' &&
    hasText(item.canteenId) && hasText(item.stallId) && validSupply(item.supplyStatus) &&
    (item.priceFen === null ? item.priceChannel === null :
      validFen(item.priceFen) && item.priceChannel === 'dine_in' &&
      hasText(item.source) && officialSource(item.sourceType) && validTimestamp(item.checkedAt));
}

function isFormalCandidate(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.price) || !isRecord(value.supply)) return false;
  const { price, supply } = value;
  return value.isDemo === false && hasText(value.dishId) && value.specId === value.dishId &&
    [value.parentDishId, value.name, value.canteenName, value.stallName].every(hasText) &&
    typeof value.spec === 'string' && validFen(price.amountFen) && price.channel === 'dine_in' &&
    hasText(price.priceId) && hasText(price.source) && officialSource(price.sourceType) && validTimestamp(price.checkedAt) &&
    Array.isArray(price.evidenceIds) && price.evidenceIds.length > 0 && price.evidenceIds.every(hasText) &&
    (supply.status === 'available' || supply.status === 'unknown');
}

export async function getFormalCatalog(
  query: FormalCatalogQuery,
  fetchImpl: typeof fetch = fetch
): Promise<FormalCatalogResponse> {
  const validation = validateCatalogQueryInput(query);
  if (!validation.ok) {
    throw new Mvp2ApiError({
      status: 400,
      code: 'invalid_condition',
      message: validation.details[0]?.message || '查询参数有误',
      details: validation.details,
    });
  }

  const { campusId, canteenId, stallId, q, cursor, limit } = validation.normalized;
  const searchParams = new URLSearchParams();
  searchParams.set('campusId', campusId);
  if (canteenId) searchParams.set('canteenId', canteenId);
  if (stallId) searchParams.set('stallId', stallId);
  if (q) searchParams.set('q', q);
  if (query.heat) searchParams.set('heat', query.heat);
  if (query.dishType) searchParams.set('dishType', query.dishType);
  if (query.page !== undefined) searchParams.set('page', String(query.page));
  if (cursor) searchParams.set('cursor', cursor);
  searchParams.set('limit', String(limit));

  const response = await fetchImpl(`${apiBaseUrl}/api/catalog?${searchParams.toString()}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  const data = await parseMvp2Response<FormalCatalogResponse>(response);
  if (!hasText(data.requestId) || !hasText(data.catalogRevision) || data.campusId !== campusId ||
      !Array.isArray(data.items) || !data.items.every(item => isFormalCatalogItem(item, campusId)) ||
      (data.nextCursor !== null && !hasText(data.nextCursor)) ||
      (data.items.length ? data.reasonCode !== null :
        data.nextCursor !== null || !['catalog_empty', 'no_match'].includes(String(data.reasonCode)))) {
    throw invalidFormalResponse(data.requestId);
  }
  return data;
}

export async function submitMvp2Recommendations(
  payload: Mvp2RecommendationRequest,
  fetchImpl: typeof fetch = fetch
): Promise<Mvp2RecommendationResponse> {
  const response = await fetchImpl(`${apiBaseUrl}/api/mvp2/recommendations`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await parseMvp2Response<Mvp2RecommendationResponse>(response);
  const result = data.result;
  if (!hasText(data.requestId) || !hasText(data.catalogRevision) ||
      (data.aiMode !== 'rules' && data.aiMode !== 'deepseek') || !isRecord(result) || !Array.isArray(result.candidates)) {
    throw invalidFormalResponse(data.requestId);
  }
  const { candidates, reasonCode, status } = result;
  const validEmpty = status === 'empty' && candidates.length === 0 &&
    ['catalog_empty', 'no_match', 'over_budget', 'evidence_insufficient', 'no_supply'].includes(String(reasonCode));
  const validMatches = status === 'matched' && reasonCode === null && candidates.length >= 1 && candidates.length <= 3 &&
    candidates.every(candidate => isFormalCandidate(candidate) && candidate.price.amountFen <= payload.budgetMaxFen) &&
    new Set(candidates.map(candidate => candidate.specId)).size === candidates.length;
  if (!validEmpty && !validMatches) throw invalidFormalResponse(data.requestId);
  return data;
}
