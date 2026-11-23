// #60 [MVP2] 测试可选 AI 回退与越界
// 覆盖 spec/mvp2/module-ai.md 的 M06 契约：模型只能重排服务端已筛出的合格候选，
// 任何未知/重复/遗漏/非法输出、超时、供应商错误、配额耗尽或目录变化都回退规则结果，
// 并断言模型调用次数与实际返回候选的有效性。
//
// 模拟方式：createApplication({ menuAI: { timeoutMs, adapter } })，adapter 完全可控，
// 不发起任何真实外部请求（与 #61 的真实模型评测严格分开）。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dish, start } from './mvp2-harness.js';

const optIn = { allowAI: true, tasteConstraints: [{ kind: 'prefer', code: 'spicy', label: '辣' }] };
const ids = candidates => candidates.map(item => item.specId);
const prices = candidates => candidates.map(item => item.price.amountFen);

function adapter(onRank) {
  const calls = { rank: 0, reserve: 0 };
  return {
    calls,
    adapter: {
      reserve: async () => { calls.reserve++; return true; },
      rank: async context => { calls.rank++; return onRank(context); },
    },
  };
}

async function seeded(t, menuAI, rows = [dish('合格甲', 11), dish('合格乙', 12), dish('合格丙', 14), dish('太贵', 16)]) {
  const a = await start(t, { menuAI: menuAI && { timeoutMs: menuAI.timeoutMs, adapter: menuAI.adapter } });
  await a.publish(rows);
  return a;
}

test('合法排列被采用，排序来自模型且候选全部有效', async t => {
  const mock = adapter(({ candidates }) => candidates.map(item => item.specId).reverse());
  const a = await seeded(t, mock);
  const rules = (await a.select()).result.candidates;
  const ranked = await a.select(optIn, a.user);
  assert.equal(ranked.aiMode, 'deepseek');
  assert.equal(ranked.fallbackReason, null);
  assert.deepEqual(ids(ranked.result.candidates), [...ids(rules)].reverse());
  assert.equal(mock.calls.rank, 1, '只调用一次模型');
  assert.ok(ranked.result.candidates.every(item => rules.some(rule => rule.specId === item.specId)),
    '返回的候选必须来自规则候选集合');
});

test('未知、重复、遗漏、空输出与非数组输出一律 invalid_output 回退', async t => {
  const outputs = {
    unknown: ({ candidates }) => ['invented-dish', ...candidates.slice(0, 2).map(item => item.specId)],
    duplicate: ({ candidates }) => [candidates[0].specId, candidates[0].specId, candidates[1].specId],
    missing: ({ candidates }) => candidates.slice(0, 2).map(item => item.specId),
    empty: () => [],
    text: ({ candidates }) => JSON.stringify(candidates.map(item => item.specId)),
  };
  for (const [name, produce] of Object.entries(outputs)) {
    const mock = adapter(produce);
    const a = await seeded(t, mock, [dish('甲', 11), dish('乙', 12), dish('丙', 13)]);
    const rules = (await a.select()).result.candidates;
    const fallback = await a.select(optIn, a.user);
    assert.equal(fallback.fallbackReason, 'invalid_output', name + ' 应回退');
    assert.equal(fallback.aiMode, 'rules', name + ' 不标成 AI 结果');
    assert.deepEqual(fallback.result.candidates, rules, name + ' 回退后与规则结果完全一致');
    assert.equal(mock.calls.rank, 1, name + ' 只请求一次，不重试');
  }
});

test('超时、供应商错误与配额耗尽分别回退并记录原因', async t => {
  let cancelled = false;
  const timeout = adapter(({ signal }) => new Promise(resolve => signal.addEventListener('abort', () => {
    cancelled = true;
    resolve(['late-invalid-id']);
  }, { once: true })));
  let a = await seeded(t, { ...timeout, timeoutMs: 50 });
  let rules = (await a.select()).result.candidates;
  let fallback = await a.select(optIn, a.user);
  assert.equal(fallback.fallbackReason, 'timeout');
  assert.equal(cancelled, true, '超时通知适配器取消，迟到输出不会取代回退');
  assert.deepEqual(fallback.result.candidates, rules, '超时后规则结果可用');

  const broken = adapter(() => { throw new Error('upstream 500'); });
  a = await seeded(t, broken);
  fallback = await a.select(optIn, a.user);
  assert.equal(fallback.fallbackReason, 'provider_error');

  const quota = { calls: { rank: 0, reserve: 0 }, adapter: {
    reserve: async () => { quota.calls.reserve++; return false; },
    rank: async () => { quota.calls.rank++; return []; },
  } };
  a = await seeded(t, quota);
  fallback = await a.select(optIn, a.user);
  assert.equal(fallback.fallbackReason, 'quota_exceeded');
  assert.equal(quota.calls.rank, 0, '配额不足时不调用模型');
});

test('未授权、未登录授权与空候选时外部调用为 0', async t => {
  const mock = adapter(({ candidates }) => candidates.map(item => item.specId));
  const a = await seeded(t, mock);
  const plain = await a.select();
  assert.equal(plain.aiMode, 'rules');
  assert.equal(plain.fallbackReason, null);
  assert.equal(mock.calls.reserve, 0, '未授权不占用配额');

  const anonymous = await a.select(optIn);
  assert.equal(anonymous.fallbackReason, 'login_required');
  assert.equal(mock.calls.rank, 0, '未登录不调用模型');

  const empty = await start(t, { menuAI: { timeoutMs: 50, adapter: mock.adapter } });
  const none = await empty.select(optIn, empty.user);
  assert.equal(none.result.reasonCode, 'catalog_empty');
  assert.equal(mock.calls.rank, 0, '无候选不调用模型');
});

test('模型返回期间目录变化则复算，不返回已失效候选', async t => {
  let release;
  let started;
  const startedPromise = new Promise(resolve => { started = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  const mock = { calls: { rank: 0 }, adapter: {
    reserve: async () => true,
    rank: async () => { mock.calls.rank++; started(); await gate; return ['invalid-id']; },
  } };
  const a = await seeded(t, mock, [dish('甲', 11), dish('乙', 12), dish('丙', 13)]);
  const pending = a.select(optIn, a.user);
  await startedPromise;
  const published = a.store().menu.published;
  const target = Object.values(published).find(row => row.name === '乙');
  const review = a.store().menu.reviews.find(row => row.dishId === target.dishId);
  await a.decide({ ...review, revision: review.revision }, 'archive', '临时停售');
  release();
  const result = await pending;
  assert.equal(result.fallbackReason, 'catalog_changed');
  assert.ok(!result.result.candidates.some(item => item.name === '乙'), '已停售规格不出现在结果');
  assert.ok(result.result.candidates.every(item => item.supply.status !== 'sold_out'));
});

test('共享配额并发时只有一个请求真正调用模型', async t => {
  let budget = 1;
  const mock = { calls: { rank: 0, reserve: 0 }, adapter: {
    reserve: async () => { mock.calls.reserve++; if (budget <= 0) return false; budget--; return true; },
    rank: async ({ candidates }) => { mock.calls.rank++; await new Promise(r => setTimeout(r, 10)); return candidates.map(item => item.specId); },
  } };
  const a = await seeded(t, mock, [dish('甲', 11), dish('乙', 12), dish('丙', 13)]);
  const [first, second] = await Promise.all([a.select(optIn, a.user), a.select(optIn, a.user)]);
  const outcomes = [first, second].map(item => item.fallbackReason);
  assert.deepEqual(outcomes.filter(item => item === null).length, 1, '只有一个请求获得模型结果');
  assert.deepEqual(outcomes.filter(item => item === 'quota_exceeded').length, 1);
  assert.equal(mock.calls.rank, 1);
});

test('模型只收到预算内的合格候选，且结果最多三条', async t => {
  let seen = null;
  const mock = adapter(({ candidates }) => { seen = candidates; return candidates.map(item => item.specId); });
  const rows = Array.from({ length: 31 }, (_, index) => dish('批量' + String(index).padStart(2, '0'), 10));
  const a = await seeded(t, mock, [...rows, dish('超预算', 30)]);
  const response = await a.select({ ...optIn, budgetMaxFen: 2000 }, a.user);
  assert.equal(seen.length, 30, '31 道合格菜只送给模型前 30 条');
  assert.ok(seen.every(item => item.priceFen <= 2000), '送入模型的价格全部在预算内');
  const firstThirty = Object.values(a.store().menu.published)
    .filter(item => item.priceFen === 1000).map(item => item.dishId).sort().slice(0, 30);
  assert.deepEqual(seen.map(item => item.specId), firstThirty, '按规则顺序截取前 30 条');
  assert.equal(response.result.candidates.length, 3, '模型成功时取前三条');
  assert.equal(new Set(ids(response.result.candidates)).size, response.result.candidates.length, '结果无重复规格');
});
