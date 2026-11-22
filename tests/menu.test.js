import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import maps from '../src/mock/maps.json' with { type: 'json' };
import { createApplication } from '../server/app.js';
import { normalizeStore } from '../server/storage.js';
import { parseMenuWorkbook, workbookVersion } from '../server/menu-workbook.js';
import { menuForm, workbook } from './menu-fixtures.js';

const catalogPath = '/api/catalog?campusId=shnu-fengxian';
const importPath = '/api/admin/menu-imports/';
const reviewPath = '/api/admin/menu-reviews';
const recommendationPath = '/api/mvp2/recommendations';
const condition = {
  campusId: 'shnu-fengxian', mealType: 'lunch', budgetMaxFen: 1500, tasteConstraints: [], dietaryConstraints: [],
};
const dish = (name, price, supply = '有供应', source = '窗口价目牌', spec = null, id = null) =>
  ['紫藤苑食堂', '测试窗口', name, spec, price, supply, '午餐', source, id];

async function setup(t, menuAI) {
  let state = normalizeStore(undefined, maps);
  state.users.push({ id: 'existing-test-user' });
  let failSave = false;
  let time = Date.parse('2026-11-21T04:00:00Z');
  const sessions = new Map([[
    't'.repeat(43), { role: 'user', userId: 'existing-test-user', expiresAt: Date.now() + 100000 },
  ]]);
  const backend = await createApplication({
    env: { ADMIN_USERNAME: 'test', ADMIN_PASSWORD: 'local-test-only' }, sessionStore: sessions,
    menuAI, now: () => time,
    storage: {
      load: async () => structuredClone(state),
      save: async next => { if (failSave) throw new Error('test failure'); state = structuredClone(next); },
    },
  });
  backend.listen(0, '127.0.0.1');
  await once(backend, 'listening');
  t.after(() => { backend.closeAllConnections(); return new Promise(resolve => backend.close(resolve)); });
  const base = 'http://127.0.0.1:' + backend.address().port;
  async function api(path, { body, method = body === undefined ? 'GET' : 'POST', cookie, headers = {}, status = 200 } = {}) {
    const form = body instanceof FormData;
    const response = await fetch(base + path, {
      method,
      headers: { ...(cookie && { Cookie: cookie }), ...(body && !form && { 'Content-Type': 'application/json' }), ...headers },
      body: body && (form ? body : JSON.stringify(body)),
    });
    const payload = await response.json();
    assert([status].flat().includes(response.status), response.status + ' ' + JSON.stringify(payload));
    return { payload, status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const { cookie: admin } = await api('/api/admin/login', { body: { username: 'test', password: 'local-test-only' } });
  const user = 'chisha_session=' + 't'.repeat(43);
  const { payload: stall } = await api('/api/admin/stalls', {
    body: { placeId: 'canteen-ziteng', floorNumber: 1, stall: { name: '测试窗口', windowNumber: '01' } }, cookie: admin, status: 201,
  });
  const preview = async (rows, status = 200) => (await api(importPath + 'preview', { body: menuForm(rows), cookie: admin, status })).payload;
  const commitResponse = (record, key, status = 201) => api(importPath + record.previewId + '/commit', {
    body: { baseRevision: record.baseRevision }, headers: { 'Idempotency-Key': key }, cookie: admin, status,
  });
  const commit = async (...args) => (await commitResponse(...args)).payload;
  const list = async (query = '') => (await api(reviewPath + query, { cookie: admin })).payload;
  const decide = async (item, decision, reason, status = 200) => (await api(reviewPath + '/dish/' + item.id + '/decisions', {
    body: { revision: item.revision, decision, reason, reviewer: 'supplied-by-client' }, cookie: admin, status,
  })).payload;
  const select = async (fields, cookie, status = 200) => (await api(recommendationPath, {
    body: { ...condition, ...fields }, cookie, status,
  })).payload;
  const publish = async rows => {
    const record = await preview(rows);
    const batch = await commit(record, record.previewId);
    const items = (await list()).items.filter(item => item.batchId === batch.batchId);
    for (const item of items) await decide(item, 'approve');
    return items;
  };
  return { api, admin, user, stall, preview, commit, commitResponse, list, decide, select, publish,
    persisted: () => state, fail: value => { failSave = value; }, expire: () => { time += 31 * 60 * 1000; },
  };
}

test('approved workbook columns, cent conversion, blank fields and formula diagnostics', () => {
  const bytes = workbook([dish('样例', '15.00'), dish('未知', null, null, null), dish('公式', { formula: '1+1' })]);
  const parsed = parseMenuWorkbook(bytes, workbookVersion);
  assert.equal(parsed.normalizedData[0].priceFen, 1500);
  assert.equal(parsed.normalizedData[1].priceFen, undefined);
  assert.equal(parsed.normalizedData[1].supplyStatus, undefined);
  assert.deepEqual(parsed.errors.map(({ code, row, column }) => [code, row, column]), [['formula_disallowed', 4, '堂食价（元）']]);
  assert.throws(() => parseMenuWorkbook(bytes, 'menu.v1'), { status: 422 });
  assert.throws(() => parseMenuWorkbook(Buffer.from('not a zip'), workbookVersion), { status: 415 });
});

test('admin preview, commit replay, verify and publish as one atomic menu workflow', async t => {
  const a = await setup(t);
  assert.equal((await a.api(catalogPath)).payload.reasonCode, 'catalog_empty');
  await a.api(importPath + 'preview', { body: menuForm([dish('A', 15)]), status: 401 });
  await a.api(reviewPath, { cookie: a.user, status: 403 });
  await a.api(importPath + 'preview', {
    body: menuForm([dish('A', 15)]), cookie: a.admin, headers: { Origin: 'https://other.example' }, status: 403,
  });
  const invalid = await a.preview([dish('超精度', '15.001'), ['演练食堂', '演练窗口', '演练']], 422);
  assert(invalid.errors.some(item => item.row === 2 && item.code === 'invalid_amount'));
  assert(invalid.errors.some(item => item.row === 3 && item.code === 'unknown_canteen'));

  const preview = await a.preview([dish('小份套餐', 15), dish('待查', 12, '未知', null), dish('未知价格', null)]);
  const stale = await a.preview([dish('同一修订', 12)]);
  assert.deepEqual(preview.counts, { created: 3, updated: 0, unchanged: 0 });
  assert.equal(preview.diffs[0].after.priceFen, 1500);
  assert.equal(preview.warnings[0].code, 'evidence_incomplete');
  assert.equal(a.persisted().menu.reviews.length, 0);
  a.fail(true);
  assert.equal((await a.commit(preview, 'commit1', 500)).code, 'server_error');
  assert.equal(a.persisted().menu.batches.length, 0);
  assert.equal((await a.list()).items.length, 0);
  a.fail(false);
  const pair = await Promise.all([1, 2].map(() => a.commitResponse(preview, 'commit1', [200, 201])));
  assert.deepEqual(pair.map(item => item.status).sort(), [200, 201]);
  const [first, replay] = pair.map(item => item.payload);
  assert.equal(first.batchId, replay.batchId);
  assert.equal((await a.commit(stale, 'commit2', 409)).code, 'revision_conflict');
  assert.equal((await a.commit(stale, 'commit1', 409)).code, 'idempotency_conflict');
  const batchPath = importPath + first.batchId;
  assert.equal((await a.api(batchPath, { cookie: a.admin })).payload.reviewSummary.pending, 3);
  assert.equal((await a.api(importPath + 'bad-id', { cookie: a.admin, status: 404 })).payload.code, 'not_found');
  assert.equal((await a.api(catalogPath)).payload.reasonCode, 'catalog_empty');

  const pending = (await a.list()).items;
  const priced = pending.find(item => item.fields.name === '小份套餐');
  const unknown = pending.find(item => item.fields.name === '未知价格');
  const unverified = pending.find(item => item.fields.name === '待查');
  const listPage = await a.list('?limit=1');
  const otherPage = await a.list('?limit=1&cursor=' + listPage.nextCursor);
  assert.notEqual(listPage.items[0].id, otherPage.items[0].id);
  assert.equal((await a.decide(unverified, 'approve', null, 422)).code, 'evidence_incomplete');
  a.fail(true);
  assert.equal((await a.decide(priced, 'approve', null, 500)).code, 'server_error');
  assert.equal((await a.api(catalogPath)).payload.reasonCode, 'catalog_empty');
  a.fail(false);
  await a.decide(priced, 'approve');
  assert.equal((await a.decide(priced, 'approve', null, 409)).code, 'revision_conflict');
  await a.decide(unknown, 'approve');
  await a.decide(unverified, 'reject', '需要查价');
  assert.equal(a.persisted().menu.reviews.find(item => item.id === priced.id).reviewer, 'test');
  assert.deepEqual((await a.api(batchPath, { cookie: a.admin })).payload.reviewSummary,
    { pending: 0, approved: 2, rejected: 1, archived: 0 });
  const page = (await a.api(catalogPath + '&limit=1')).payload;
  const current = (await a.api(catalogPath + '&q=未知')).payload;
  assert.equal(current.items[0].priceFen, null);
  assert.equal((await a.select()).result.candidates[0].price.amountFen, 1500);
  assert.equal((await a.select({ budgetMaxFen: 1499 })).result.reasonCode, 'over_budget');
  assert.equal((await a.select({ mealType: 'dinner' })).result.reasonCode, 'no_match');
  assert.equal((await a.select({ dietaryConstraints: [{ kind: 'exclude', code: 'peanut', label: '花生' }] })).result.reasonCode, 'evidence_insufficient');
  assert.equal((await a.select({ budgetMaxFen: 1 }, null, 400)).code, 'invalid_condition');

  const update = await a.preview([dish('小份套餐', 13, null, null, null, priced.dishId)]);
  assert.deepEqual(update.diffs[0].changes, ['priceFen']);
  const changed = await a.commit(update, 'update');
  assert.equal((await a.select()).result.candidates[0].price.amountFen, 1500);
  const revision = (await a.list()).items.find(item => item.batchId === changed.batchId);
  await a.decide(revision, 'approve');
  assert.equal((await a.select()).result.candidates[0].price.amountFen, 1300);
  assert.equal((await a.api(catalogPath + '&cursor=' + page.nextCursor, { status: 409 })).payload.code, 'stale_cursor');
  await a.decide({ ...revision, revision: 2 }, 'archive', '窗口确认停售');
  assert.equal((await a.select()).result.reasonCode, 'no_match');

  const expired = await a.preview([dish('过期', 10)]);
  a.expire();
  assert.equal((await a.commit(expired, 'expired', 409)).code, 'preview_expired');
  assert.equal((await a.commit(preview, 'commit1', 200)).batchId, first.batchId);
});

test('AI stays opt-in, only sorts verified candidates, and falls back on invalid output, quota, timeout or changes', async t => {
  let mode = 'valid';
  let dependency;
  let ready;
  let calls = 0;
  const a = await setup(t, { timeoutMs: 100, adapter: {
    reserve: async () => mode !== 'limited',
    rank: async ({ candidates, tasteCodes, signal }) => {
      calls++;
      assert.deepEqual(tasteCodes, ['spicy']);
      assert(candidates.every(item => item.priceFen <= 1500));
      if (mode === 'invalid') return candidates.map(() => 'invented-dish');
      if (mode === 'timeout') {
        await new Promise(resolve => signal.addEventListener('abort', resolve, { once: true }));
      }
      if (mode === 'changed') { ready(); await dependency; }
      return candidates.map(item => item.specId).reverse();
    },
  } });
  const optIn = { allowAI: true, tasteConstraints: [{ kind: 'prefer', code: 'spicy', label: '辣' }] };
  assert.equal((await a.select(optIn, a.user)).result.reasonCode, 'catalog_empty');
  const rows = await a.publish([
    dish('合格甲', 11), dish('合格乙', 12), dish('合格丙', 14), dish('合格丁', 15),
    dish('太贵', 16), dish('已售罄', 8, '售罄'),
  ]);
  const rules = await a.select();
  assert.deepEqual(rules.result.candidates.map(item => item.price.amountFen), [1100, 1200, 1400]);
  assert.equal((await a.select(optIn)).fallbackReason, 'login_required');
  assert.equal(calls, 0);
  const ranked = await a.select(optIn, a.user);
  assert.equal(ranked.aiMode, 'deepseek');
  assert.deepEqual(ranked.result.candidates.map(item => item.price.amountFen), [1500, 1400, 1200]);
  for (const [testMode, expected] of [['invalid', 'invalid_output'], ['limited', 'quota_exceeded'], ['timeout', 'timeout']]) {
    mode = testMode;
    const fallback = await a.select(optIn, a.user);
    assert.equal(fallback.fallbackReason, expected);
    assert.deepEqual(fallback.result.candidates, rules.result.candidates);
  }
  mode = 'changed';
  const started = new Promise(resolve => { ready = resolve; });
  let complete;
  dependency = new Promise(resolve => { complete = resolve; });
  const request = a.select(optIn, a.user);
  await started;
  const archived = rows.find(item => item.fields.name === '合格甲');
  await a.decide({ ...archived, revision: 2 }, 'archive', '暂停供应');
  complete();
  const recalculated = await request;
  assert.equal(recalculated.fallbackReason, 'catalog_changed');
  assert.deepEqual(recalculated.result.candidates.map(item => item.price.amountFen), [1200, 1400, 1500]);
});
