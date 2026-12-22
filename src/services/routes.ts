// 页面路由表（纯函数，不依赖 React / DOM，可单独单测）
// 只描述「页面级」导航：档口、食堂、窗口列表、推荐、评价、个人中心。
// 登录/投稿/管理等弹窗仍是页内状态，不进入 URL；个人数据不进入 URL。

export type MeTab = 'profile' | 'history' | 'favorites';

export type AppRoute =
  | { name: 'home' }
  | { name: 'map'; placeId?: string }
  | { name: 'canteens' }
  | { name: 'canteen'; canteenId: string }
  | { name: 'stalls'; q?: string }
  | { name: 'stall'; stallId: string }
  | { name: 'nextMeal' }
  | { name: 'reviews' }
  | { name: 'review'; reviewId: string }
  | { name: 'me'; tab?: MeTab }
  | { name: 'notFound'; path: string };

const ME_TABS: readonly MeTab[] = ['profile', 'history', 'favorites'];

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const QUERY_MAX = 100;

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function validId(value: string | null): string | null {
  if (!value || !ID_PATTERN.test(value)) return null;
  return value;
}

function normPlace(value: string | null | undefined): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed && ID_PATTERN.test(trimmed) ? trimmed : undefined;
}

export function parseRoute(pathname: string, search = ''): AppRoute {
  const notFound = (): AppRoute => ({ name: 'notFound', path: pathname });
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return notFound();

  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const segments = clean === '/' ? [] : clean.slice(1).split('/');
  const params = new URLSearchParams(search);

  if (segments.length === 0) return { name: 'home' };

  const [first, second, ...rest] = segments;
  if (rest.length > 0) return notFound();
  if (segments.length === 2 && second === '') return notFound();

  if (segments.length === 1) {
    if (first === 'map') {
      const placeId = normPlace(params.get('place'));
      return placeId ? { name: 'map', placeId } : { name: 'map' };
    }
    if (first === 'canteens') return { name: 'canteens' };
    if (first === 'stalls') {
      const q = (params.get('q') ?? '').trim().slice(0, QUERY_MAX);
      return q ? { name: 'stalls', q } : { name: 'stalls' };
    }
    if (first === 'next-meal') return { name: 'nextMeal' };
    if (first === 'reviews') return { name: 'reviews' };
    if (first === 'me') {
      const tab = params.get('tab');
      return tab && (ME_TABS as readonly string[]).includes(tab)
        ? { name: 'me', tab: tab as MeTab }
        : { name: 'me' };
    }
    return notFound();
  }

  const decoded = safeDecode(second);
  if (decoded === null) return notFound();

  if (first === 'canteens') {
    const canteenId = validId(decoded);
    return canteenId ? { name: 'canteen', canteenId } : notFound();
  }
  if (first === 'stalls') {
    const stallId = validId(decoded);
    return stallId ? { name: 'stall', stallId } : notFound();
  }
  if (first === 'reviews') {
    const reviewId = validId(decoded);
    return reviewId ? { name: 'review', reviewId } : notFound();
  }
  return notFound();
}

export function buildPath(route: AppRoute): string {
  switch (route.name) {
    case 'home': return '/';
    case 'map': return route.placeId ? `/map?place=${encodeURIComponent(route.placeId)}` : '/map';
    case 'canteens': return '/canteens';
    case 'canteen': return `/canteens/${encodeURIComponent(route.canteenId)}`;
    case 'stalls': return route.q ? `/stalls?q=${encodeURIComponent(route.q)}` : '/stalls';
    case 'stall': return `/stalls/${encodeURIComponent(route.stallId)}`;
    case 'nextMeal': return '/next-meal';
    case 'reviews': return '/reviews';
    case 'review': return `/reviews/${encodeURIComponent(route.reviewId)}`;
    case 'me': return route.tab ? `/me?tab=${route.tab}` : '/me';
    case 'notFound': return route.path || '/';
  }
}

// 档口页刷新/直开/外链时的兜底去向：回所属食堂，没有食堂信息则回窗口列表
export function stallFallback(stall: { areaId?: string | null; areaName?: string | null } | null | undefined,
  areaToCanteen: Record<string, string> = {}): AppRoute {
  const canteenId = stall?.areaId ? areaToCanteen[stall.areaId] : undefined;
  return canteenId ? { name: 'canteen', canteenId } : { name: 'stalls' };
}

const BACK_LABELS: Array<{ prefix: string; label: string }> = [
  { prefix: '/next-meal', label: '返回推荐' },
  { prefix: '/me', label: '返回个人中心' },
  { prefix: '/canteens/', label: '返回食堂' },
  { prefix: '/canteens', label: '返回食堂目录' },
  { prefix: '/map', label: '返回校园地图' },
  { prefix: '/stalls/', label: '返回档口列表' },
  { prefix: '/stalls', label: '返回窗口列表' },
  { prefix: '/reviews', label: '返回同学评价' },
];

// 档口页「返回」按钮文案：优先按来源页，其次按兜底去向
export function backLabel(from: string | null | undefined, fallback: AppRoute): string {
  if (from === '/') return '返回发现首页';
  if (from) {
    const hit = BACK_LABELS.find(item => from === item.prefix || from.startsWith(item.prefix));
    if (hit) return hit.label;
  }
  if (fallback.name === 'canteen') return '返回食堂';
  return '返回窗口列表';
}
