import { randomInt } from 'node:crypto';

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function recommend(catalog, demo, input, choose = (n) => randomInt(n)) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new InputError('请求格式不正确');
  const mode = input.mode ?? 'canteen';
  if (!['canteen', 'demo'].includes(mode)) throw new InputError('不支持的推荐模式');
  if (input.campus && input.campus !== 'fengxian') throw new InputError('当前仅支持奉贤校区');
  const canteenId = input.canteenId ?? 'all';
  if (canteenId !== 'all' && !catalog.canteens.some(c => c.id === canteenId)) throw new InputError('食堂不存在');
  const ids = new Set(catalog.canteens.filter(c => canteenId === 'all' || c.id === canteenId).map(c => c.id));
  const previousId = typeof input.previousId === 'string' ? input.previousId : null;
  const hasAvoid = input.avoid !== undefined && input.avoid !== '';
  if (hasAvoid && (typeof input.avoid !== 'string' || input.avoid.length > 200)) throw new InputError('饮食限制请控制在200字以内');

  if (hasAvoid) {
    return { mode, result: null, reason: '当前缺少经核验的配料与交叉接触信息，无法确认符合你的饮食限制。请向窗口进一步确认。', relaxationAllowed: false };
  }
  if (mode === 'canteen') {
    if (input.category !== undefined && !['all','breakfast','noodles','snacks','setmeal','regional','social'].includes(input.category)) throw new InputError('筛选类别不正确');
    const candidates = catalog.canteens.filter(c => ids.has(c.id) && (!input.category || input.category === 'all' || c.categories.includes(input.category)));
    const pool = candidates.length > 1 ? candidates.filter(c => c.id !== previousId) : candidates;
    if (!pool.length) return {mode, result:null, reason:'这个范围暂时没有匹配的目录记录。'};
    return {mode, result:pool[choose(pool.length)], candidateCount:candidates.length, notice:'这是从官方目录中随机选出的探索目的地。营业、准入、价格和当前供应均待确认，不是到店可用承诺。', algorithm:'规则筛选＋随机抽样，未调用AI'};
  }

  if (typeof input.budget !== 'number' || !Number.isFinite(input.budget) || input.budget < 1 || input.budget > 200) throw new InputError('演示预算须为1至200元');
  const meal = input.meal ?? 'lunch';
  if (!['breakfast','lunch','dinner'].includes(meal)) throw new InputError('餐次不正确');
  const taste = input.taste ?? 'all';
  if (!['all','mild','spicy'].includes(taste)) throw new InputError('口味不正确');
  const eligible = demo.items.filter(d => ids.has(d.canteenId) && d.price <= input.budget && d.meals.includes(meal) && (taste === 'all' || d.spicy === (taste === 'spicy')));
  const pool = eligible.length > 1 ? eligible.filter(d => d.id !== previousId) : eligible;
  if (!pool.length) return {mode, result:null, reason:'没有满足当前预算、餐次及口味的演示样例。可以自行调整条件，系统不会自动放宽限制。', isDemo:true};
  const result = pool[choose(pool.length)];
  return {mode, result, candidateCount:eligible.length, isDemo:true, notice:demo.notice, algorithm:'规则筛选＋随机抽样，未调用AI'};
}
