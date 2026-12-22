// 档口链接解析（纯函数，不依赖 React / DOM，可单独单测）
// 规则见 issue #105：只有能唯一确定档口 ID 时才生成链接，无法确定时保留纯文本。

export interface StallLinkSource {
  id: string;
  name?: string | null;
  areaName?: string | null;
}

export interface CatalogStallRef {
  specId?: string | null;
  dishId?: string | null;
  stallId?: string | null;
  stallName?: string | null;
  canteenName?: string | null;
}

export interface CandidateStallRef extends CatalogStallRef {
  stallId?: string | null;
}

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

function cleanId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return ID_PATTERN.test(trimmed) ? trimmed : null;
}

function normText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
}

function pairKey(stallName: unknown, canteenName: unknown): string | null {
  const stall = normText(stallName);
  const canteen = normText(canteenName);
  return stall && canteen ? `${stall}\u0000${canteen}` : null;
}

function uniqueId(ids: Iterable<string>): string | null {
  const set = new Set(ids);
  return set.size === 1 ? [...set][0] : null;
}

function resolveByNames(
  target: { stallName?: string | null; canteenName?: string | null },
  catalogItems: CatalogStallRef[],
  stalls: StallLinkSource[]
): string | null {
  const key = pairKey(target.stallName, target.canteenName);
  if (!key) return null;
  const ids: string[] = [];
  for (const item of catalogItems) {
    const id = cleanId(item.stallId);
    if (id && pairKey(item.stallName, item.canteenName) === key) ids.push(id);
  }
  for (const stall of stalls) {
    const id = cleanId(stall?.id);
    if (id && pairKey(stall?.name, stall?.areaName) === key) ids.push(id);
  }
  return uniqueId(ids);
}

/**
 * 从正式目录/已加载窗口数据解析目录条目的档口 ID。
 * 优先使用条目自带 stallId；缺失时仅按「档口名 + 食堂名」唯一匹配兜底。
 */
export function resolveCatalogStallId(
  item: CatalogStallRef,
  catalogItems: CatalogStallRef[] = [],
  stalls: StallLinkSource[] = []
): string | null {
  const direct = cleanId(item?.stallId);
  if (direct) return direct;
  return resolveByNames(item ?? {}, catalogItems, stalls);
}

/**
 * 选餐结果快照解析档口 ID：
 * 1. 快照自身 stallId；
 * 2. 按 specId / dishId 在有效目录反查（必须唯一，多个档口视为冲突）；
 * 3. 仅当档口名与食堂名同时唯一匹配时才兜底；
 * 4. 其余情况返回 null（UI 保持纯文本）。
 */
export function resolveCandidateStallId(
  candidate: CandidateStallRef,
  catalogItems: CatalogStallRef[] = [],
  stalls: StallLinkSource[] = []
): string | null {
  if (!candidate) return null;
  const direct = cleanId(candidate.stallId);
  if (direct) return direct;

  const keys = [candidate.specId, candidate.dishId].filter(
    (value): value is string => typeof value === 'string' && value.length > 0
  );
  for (const key of keys) {
    const matched = catalogItems.filter((item) =>
      (item.specId && item.specId === key) || (item.dishId && item.dishId === key)
    );
    if (matched.length === 0) continue;
    const ids = matched.map((item) => cleanId(item.stallId)).filter((id): id is string => !!id);
    if (ids.length !== matched.length) return null;
    const id = uniqueId(ids);
    return id; // 唯一命中直接采用；多档口冲突/无效则不再猜测
  }

  return resolveByNames(candidate, catalogItems, stalls);
}
