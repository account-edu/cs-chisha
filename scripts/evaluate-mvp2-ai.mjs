import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { open, readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { createMenuRecommender } from '../server/menu-selection.js';
import { normalizeStore } from '../server/storage.js';
import { createDeepSeekEvaluationAdapter, evaluationModel } from './deepseek-evaluation-adapter.mjs';
import maps from '../src/mock/maps.json' with { type: 'json' };

const campusId = 'shnu-fengxian';
const syntheticUser = { id: 'local-evaluation-visitor' };
const session = { role: 'user', userId: syntheticUser.id };
const sampleFile = new URL('./fixtures/mvp2-ai-catalog-rev35.json', import.meta.url);
const samples = [
  { id: 'A01', mealType: 'lunch', budgetMaxFen: 1500, preference: 'chicken', preferredNames: ['脆皮炸鸡排饭', '奥尔良鸡腿饭'] },
  { id: 'A07', mealType: 'dinner', budgetMaxFen: 2000, preference: 'combo', preferredNames: [
    '潮汕肉卷+肉肠双拼', '秘制鸡腿+肉肠双拼', '潮汕肉卷+叉烧双拼', '潮汕肉卷+鸡腿双拼',
    '慢炖3小时猪肘+鸡腿双拼', '慢炖3小时猪肘+肉肠双拼', '慢炖3小时猪肘+肉卷双拼', '秘制叉烧+鸡腿双拼',
  ] },
  { id: 'A08', mealType: 'lunch', budgetMaxFen: 1600, preference: 'pork_hock', preferredNames: ['慢炖3小时猪肘+半个卤蛋'] },
];
const timeoutMs = 1500;
const maxCalls = 10;
const budgetMicros = 200_000;

function buildStore({ catalogRevision, items, mealTypes }) {
  assert.equal(catalogRevision, 'rev35');
  assert.deepEqual(mealTypes, ['lunch', 'dinner']);
  assert.equal(items.length, 17);
  assert.equal(new Set(items.map(item => item.dishId)).size, items.length);
  const { canteenId, stallId, stallName, floor, windowNumber } = items[0];
  assert.equal(stallName, '隆江猪脚饭');
  const store = normalizeStore(undefined, maps);
  const place = store.maps[campusId].places.find(item => item.id === canteenId);
  place.floors.find(item => item.label === floor).windows.push({ stallId });
  store.stalls.push({ id: stallId, campusId, name: stallName, windowNumber });
  store.users.push(syntheticUser);
  store.menu.catalogRevision = Number(catalogRevision.slice(3));
  for (const item of items) {
    assert(item.stallId === stallId && item.floor === floor && item.canteenId === canteenId);
    assert(item.priceChannel === 'dine_in' && Number.isSafeInteger(item.priceFen) && item.priceFen >= 0);
    assert(item.supplyStatus === 'available' && item.source && Number.isFinite(Date.parse(item.checkedAt)));
    store.menu.published[item.dishId] = { ...item, active: true, mealTypes, reviewId: `local-evidence-${item.dishId}` };
  }
  return store;
}

const inputFor = ({ mealType, budgetMaxFen, preference }) => ({
  campusId, mealType, budgetMaxFen, dietaryConstraints: [],
  tasteConstraints: preference ? [{ kind: 'prefer', code: preference, label: preference }] : [],
});
const rows = response => response.result.candidates.map(item => ({ id: item.specId, name: item.name, priceFen: item.price.amountFen }));
const hitCount = (items, preferredNames) => items.filter(item => preferredNames.includes(item.name)).length;

async function verifyZeroCallCases(recommend, store, adapter) {
  const approved = { ...inputFor(samples[0]), allowAI: true };
  const cases = [
    ['A02', { ...approved, mealType: 'dinner', budgetMaxFen: 1100 }, session, 'over_budget'],
    ['A03', { ...approved, mealType: 'breakfast' }, session, 'no_match'],
    ['A04', { ...approved, dietaryConstraints: [{ kind: 'exclude', code: 'peanut', label: '花生' }] }, session, 'evidence_insufficient'],
    ['A05-anonymous', approved, null, 'login_required'],
    ['A05-no-consent', { ...approved, allowAI: false }, session, null],
  ];
  const results = [];
  for (const [id, input, actor, reason] of cases) {
    const response = await recommend(input, () => store, actor);
    assert.equal(response.aiMode, 'rules');
    assert.equal(response.result.reasonCode ?? response.fallbackReason, reason);
    results.push({ id, mode: response.aiMode, reason });
  }
  assert.equal(adapter.getStats().calls, 0);
  return results;
}

async function runLive(outFile, dataset, metadata, baseline, store) {
  const keyFile = process.env.CHISHA_DEEPSEEK_KEY_FILE;
  assert(keyFile, '请用 CHISHA_DEEPSEEK_KEY_FILE 指定密钥文件路径');
  const keyText = (await readFile(keyFile, 'utf8')).trim();
  assert(keyText, '评测 API key 文件为空');
  const keyMatch = /^(?:[\p{L}\p{N}_ -]{1,24}[ \t]*[:：=][ \t]*)?(sk-[a-z0-9_-]+)$/iu.exec(keyText);
  assert(Boolean(keyMatch), '密钥文件应以单行提供评测 API key，可带标签');
  const [, apiKey] = keyMatch;
  const adapter = createDeepSeekEvaluationAdapter({ apiKey, maxCalls, budgetMicros });
  const recommend = createMenuRecommender({ adapter, timeoutMs });
  const zeroCallCases = await verifyZeroCallCases(recommend, store, adapter);
  const report = await open(outFile, 'wx');
  async function log(event) {
    const line = JSON.stringify(event);
    await report.writeFile(`${line}\n`);
    await report.sync();
    process.stdout.write(`${line}\n`);
  }

  let completed = 0;
  let scored = 0;
  let successful = 0;
  try {
    await log({ type: 'started', ...metadata, model: evaluationModel, maxCalls, budgetMicros, timeoutMs, baseline, zeroCallCases });
    const sequence = [
      { id: 'smoke', mealType: 'lunch', budgetMaxFen: 1200, preferredNames: [] },
      ...samples.flatMap(sample => [1, 2, 3].map(repetition => ({ ...sample, repetition }))),
    ];
    for (const sample of sequence) {
      const before = adapter.getStats();
      if (before.stopReason) break;
      const input = { ...inputFor(sample), allowAI: true };
      const start = performance.now();
      const response = await recommend(input, () => store, session);
      const durationMs = Math.round(performance.now() - start);
      const after = adapter.getStats();
      const final = rows(response);
      assert.equal(response.catalogRevision, dataset.catalogRevision);
      if (sample.id !== 'smoke') {
        scored++;
        if (response.aiMode === 'deepseek') successful++;
      }
      const rules = baseline.find(item => item.id === sample.id);
      await log({ type: 'attempt', id: sample.id, repetition: sample.repetition, durationMs,
        mode: response.aiMode, fallback: response.fallbackReason, final,
        ruleHits: rules?.hits ?? null,
        aiHits: rules && response.aiMode === 'deepseek' ? hitCount(final, sample.preferredNames) : null,
        calls: after.calls - before.calls, estimatedCostMicros: after.estimatedCostMicros - before.estimatedCostMicros,
        usageReported: after.usageReportedCalls > before.usageReportedCalls,
        httpStatus: after.lastHttpStatus });
      completed++;
    }
    const stats = adapter.getStats();
    assert(stats.calls <= maxCalls && stats.upperBoundMicros <= budgetMicros);
    await log({ type: 'complete', completed, scored, successful, ...stats });
  } finally {
    await report.close();
  }
}

const data = (await readFile(sampleFile, 'utf8')).replace(/\r?\n/g, '\r\n');
const dataset = JSON.parse(data);
const store = buildStore(dataset);
const rules = createMenuRecommender();
const baseline = await Promise.all(samples.map(async sample => {
  for (const name of sample.preferredNames) {
    assert(dataset.items.some(item => item.name === name && item.priceFen <= sample.budgetMaxFen), `缺少预标候选 ${name}`);
  }
  const result = rows(await rules(inputFor(sample), () => store, session));
  assert.equal(result.length, 3);
  return { id: sample.id, rules: result, hits: hitCount(result, sample.preferredNames) };
}));
const metadata = { catalogRevision: dataset.catalogRevision, sampleSha256: createHash('sha256').update(data).digest('hex'),
  startedAt: new Date().toISOString() };

const [mode, outFile, ...extra] = process.argv.slice(2);
if (mode === '--live' && outFile && extra.length === 0) {
  await runLive(outFile, dataset, metadata, baseline, store);
} else if (mode === '--dry-run' && !outFile) {
  const adapter = createDeepSeekEvaluationAdapter({ apiKey: 'local-dry-run-fixture',
    fetchImpl: () => assert.fail('离线预检禁止访问供应商') });
  const zeroCallCases = await verifyZeroCallCases(createMenuRecommender({ adapter }), store, adapter);
  console.log(JSON.stringify({ ...metadata, baseline, zeroCallCases, calls: adapter.getStats().calls }));
} else {
  throw new Error('用法：node scripts/evaluate-mvp2-ai.mjs --dry-run 或 --live <新报告文件>');
}
