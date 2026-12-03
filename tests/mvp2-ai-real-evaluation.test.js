import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDeepSeekEvaluationAdapter } from '../scripts/deepseek-evaluation-adapter.mjs';
import { dish, start } from './mvp2-harness.js';

const optIn = { allowAI: true, tasteConstraints: [{ kind: 'prefer', code: 'chicken', label: '偏好鸡肉' }] };

function modelReply(rankedSpecIds) {
  return Response.json({
    model: 'deepseek-flash',
    choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ rankedSpecIds }) } }],
    usage: { prompt_tokens: 100, completion_tokens: 25 },
  });
}

async function evaluation(t, fetchImpl, { timeoutMs, ...limits } = {}) {
  const adapter = createDeepSeekEvaluationAdapter({ apiKey: 'mock-key-for-offline-test', fetchImpl, ...limits });
  const app = await start(t, { menuAI: { adapter, timeoutMs } });
  await app.publish([dish('验收米饭套餐', 12), dish('验收鸡腿饭', 15), dish('超预算套餐', 16)]);
  return { adapter, app };
}

test('#61 A01: 同一批候选只输出排序，保留规则端核验的价格和来源', async t => {
  const { app, adapter } = await evaluation(t, (url, { body }) => {
    assert.equal(new URL(url).href, 'https://api.deepseek.com/chat/completions');
    const request = JSON.parse(body);
    assert.equal(request.model, 'deepseek-flash');
    assert.equal(request.thinking.type, 'disabled');
    assert.equal(request.response_format.type, 'json_object');
    assert(request.max_tokens > 0 && request.max_tokens <= 768);
    const input = JSON.parse(request.messages.find(message => message.role === 'user').content);
    assert.deepEqual(Object.keys(input).sort(), ['candidates', 'tasteCodes']);
    assert.deepEqual(input.tasteCodes, ['chicken']);
    assert.deepEqual(input.candidates.map(item => item.name), ['验收米饭套餐', '验收鸡腿饭']);
    for (const item of input.candidates) {
      assert.deepEqual(Object.keys(item).sort(), ['name', 'priceFen', 'spec', 'specId']);
    }
    return modelReply(input.candidates.map(item => item.specId).reverse());
  });

  const rules = (await app.select()).result.candidates;
  const ranked = await app.select(optIn, app.user);
  assert.equal(ranked.aiMode, 'deepseek');
  assert.deepEqual(ranked.result.candidates, [...rules].reverse());
  const stats = adapter.getStats();
  assert.equal(stats.calls, 1);
  assert.equal(stats.promptTokens, 100);
  assert.equal(stats.completionTokens, 25);
  assert.equal(stats.estimatedCostMicros, 400);
});

test('#61 A02–A05: 超预算、无匹配、忌口证据不足及未授权均不调用供应商', async t => {
  const { app, adapter } = await evaluation(t, () => assert.fail('该场景不得调用模型'));
  assert.equal((await app.select({ ...optIn, budgetMaxFen: 1100 }, app.user)).result.reasonCode, 'over_budget');
  assert.equal((await app.select({ ...optIn, mealType: 'breakfast' }, app.user)).result.reasonCode, 'no_match');
  const dietaryConstraints = [{ kind: 'exclude', code: 'peanut', label: '花生' }];
  assert.equal((await app.select({ ...optIn, dietaryConstraints }, app.user)).result.reasonCode, 'evidence_insufficient');
  assert.equal((await app.select(optIn)).fallbackReason, 'login_required');
  assert.equal((await app.select({ ...optIn, allowAI: false }, app.user)).aiMode, 'rules');
  assert.equal(adapter.getStats().calls, 0);
});

test('#61 A06: 无效模型输出回退，用户仍得到规则候选', async t => {
  const { app } = await evaluation(t, () => modelReply(['不存在的规格']));
  const rules = (await app.select()).result.candidates;
  const ranked = await app.select(optIn, app.user);
  assert.equal(ranked.aiMode, 'rules');
  assert.equal(ranked.fallbackReason, 'invalid_output');
  assert.deepEqual(ranked.result.candidates, rules);
});

test('#61 限额: 达到 10 次或预算不足时拒绝继续调用', async t => {
  let calls = 0;
  const send = (_url, { body }) => {
    calls++;
    const request = JSON.parse(body);
    const { candidates } = JSON.parse(request.messages.find(message => message.role === 'user').content);
    return modelReply(candidates.map(item => item.specId));
  };
  const countLimited = await evaluation(t, send);
  for (let i = 0; i < 10; i++) assert.equal((await countLimited.app.select(optIn, countLimited.app.user)).aiMode, 'deepseek');
  assert.equal((await countLimited.app.select(optIn, countLimited.app.user)).fallbackReason, 'quota_exceeded');
  assert.equal(countLimited.adapter.getStats().calls, 10);
  assert.equal(calls, 10);

  const budgetLimited = await evaluation(t, () => assert.fail('预算不足时不得发请求'), { budgetMicros: 1 });
  assert.equal((await budgetLimited.app.select(optIn, budgetLimited.app.user)).fallbackReason, 'quota_exceeded');
  assert.equal(budgetLimited.adapter.getStats().calls, 0);
});

test('#61 停止: 供应商鉴权、余额或限流异常后停止真实调用', async t => {
  for (const status of [401, 402, 429]) {
    await t.test(`HTTP ${status}`, async inner => {
      let calls = 0;
      const { app } = await evaluation(inner, () => {
        calls++;
        return new Response(null, { status });
      });
      assert.equal((await app.select(optIn, app.user)).fallbackReason, 'provider_error');
      assert.equal((await app.select(optIn, app.user)).fallbackReason, 'quota_exceeded');
      assert.equal(calls, 1);
    });
  }
});

test('#61 停止: 连续两次超时取消在途请求并停止本轮', async t => {
  let calls = 0;
  let aborts = 0;
  const { app } = await evaluation(t, (_url, { signal }) => new Promise((_resolve, reject) => {
    calls++;
    signal.addEventListener('abort', () => {
      aborts++;
      reject(signal.reason);
    }, { once: true });
  }), { timeoutMs: 40 });
  assert.equal((await app.select(optIn, app.user)).fallbackReason, 'timeout');
  assert.equal((await app.select(optIn, app.user)).fallbackReason, 'timeout');
  assert.equal((await app.select(optIn, app.user)).fallbackReason, 'quota_exceeded');
  assert.equal(calls, 2);
  assert.equal(aborts, 2);
});
