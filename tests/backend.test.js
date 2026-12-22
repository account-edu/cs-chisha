import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rename, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplication } from '../server/app.js';
import { createRecommender } from '../server/recommendations.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const prefs = { spicyPreference: '微辣', favoriteFlavors: ['清淡'], dislikedIngredients: [], budgetRange: [1, 20], dietaryGoal: '常规均衡' };
const env = { ADMIN_USERNAME: 'test-admin', ADMIN_PASSWORD: 'test-only-admin-secret', DEEPSEEK_TIMEOUT_MS: '50' };

async function temporary(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'chisha-backend-'));
  t.after(async () => {
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    assert.ok(path.basename(directory).startsWith('chisha-backend-'));
    await rm(directory, { recursive: true, force: true });
  });
  return directory;
}

async function listen(t, options) {
  const server = await createApplication({ root, env, ...options });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  function client() {
    const jar = new Map();
    return async (route, method = 'GET', body, extraHeaders = {}) => {
      const response = await fetch(base + route, {
        method, headers: { 'Content-Type': 'application/json', Cookie: [...jar].map(([k, v]) => k + '=' + v).join('; '), ...extraHeaders },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      for (const cookie of response.headers.getSetCookie()) {
        const [key, value] = cookie.split(';')[0].split('=');
        jar.set(key, value);
      }
      return { status: response.status, body: await response.json(), headers: response.headers };
    };
  }
  return { client, base };
}

async function fixture(t) {
  const dataDir = await temporary(t);
  const app = await listen(t, { dataDir });
  const admin = app.client(), a = app.client(), b = app.client(), guest = app.client();
  assert.equal((await admin('/api/admin/login', 'POST', { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD })).status, 200);
  const invites = (await admin('/api/admin/invites', 'POST', { count: 2 })).body;
  for (const [index, client] of [a, b].entries()) {
    const result = await client('/api/auth/register', 'POST', { studentId: 'TEST-' + index, name: '测试' + index, password: 'test-only-student-password', inviteCode: invites[index].code, tasteProfile: prefs });
    assert.equal(result.status, 201);
    assert.ok(!result.body.user.passwordHash && !result.body.user.passwordSalt);
  }
  const stall = (await admin('/api/admin/stalls', 'POST', {
    placeId: 'canteen-ziteng', floorNumber: 1,
    stall: { name: '测试窗口', windowNumber: '测试位置', dishes: [{ name: '测试清淡菜', price: 12, spicyLevel: 0 }, { name: '测试辣菜', price: 18, spicyLevel: 3 }] },
  })).body;
  assert.ok(stall.id);
  const reviewInput = { stallId: stall.id, dishId: stall.dishes[0].id, rating: 4, tasteScore: 4, portionScore: 3, valueScore: 5, content: '测试评价', photos: [] };
  return { ...app, dataDir, admin, a, b, guest, stall, reviewInput };
}

test('optional second admin has an independent credential pair and session identity', async t => {
  const second = { username: 'second-test-admin', password: 'test-only-second-secret' };
  const { client } = await listen(t, {
    dataDir: await temporary(t),
    env: { ...env, ADMIN_SECONDARY_USERNAME: second.username, ADMIN_SECONDARY_PASSWORD: second.password },
  });
  const firstClient = client();
  const secondClient = client();

  const invalid = await secondClient('/api/admin/login', 'POST', { username: second.username, password: env.ADMIN_PASSWORD });
  assert.equal(invalid.status, 401);
  assert.equal((await secondClient('/api/admin/stalls')).status, 401);

  assert.equal((await firstClient('/api/admin/login', 'POST', { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD })).status, 200);
  const login = await secondClient('/api/admin/login', 'POST', second);
  assert.equal(login.status, 200);
  assert.equal(login.body.username, second.username);
  assert.equal((await firstClient('/api/admin/session')).body.username, env.ADMIN_USERNAME);
  assert.equal((await secondClient('/api/admin/session')).body.username, second.username);
  assert.equal((await secondClient('/api/admin/stalls')).status, 200);
});

test('optional third admin can log in without changing the other admin sessions', async t => {
  const third = { username: 'third-test-admin', password: 'test-only-third-secret' };
  const { client } = await listen(t, {
    dataDir: await temporary(t),
    env: { ...env, ADMIN_TERTIARY_USERNAME: third.username, ADMIN_TERTIARY_PASSWORD: third.password },
  });
  const firstClient = client();
  const thirdClient = client();

  assert.equal((await firstClient('/api/admin/login', 'POST', { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD })).status, 200);
  assert.equal((await thirdClient('/api/admin/login', 'POST', { username: third.username, password: 'wrong-password' })).status, 401);
  const login = await thirdClient('/api/admin/login', 'POST', third);
  assert.equal(login.status, 200);
  assert.equal(login.body.username, third.username);
  assert.equal((await firstClient('/api/admin/session')).body.username, env.ADMIN_USERNAME);
  assert.equal((await thirdClient('/api/admin/session')).body.username, third.username);
  assert.equal((await thirdClient('/api/admin/stalls')).status, 200);
});

test('existing authentication, separate admin/user cookies, one-use invitations and concurrent writes', async t => {
  const f = await fixture(t);
  const mixed = f.client();
  const student = await mixed('/api/auth/login', 'POST', { studentId: 'TEST-0', password: 'test-only-student-password' });
  assert.match(student.headers.get('set-cookie'), /^chisha_session=/);
  const admin = await mixed('/api/admin/login', 'POST', { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD });
  assert.match(admin.headers.get('set-cookie'), /^chisha_admin_session=/);
  assert.equal((await mixed('/api/auth/session')).body.authenticated, true);
  assert.equal((await mixed('/api/admin/session')).body.authenticated, true);
  await mixed('/api/admin/logout', 'POST', {});
  assert.equal((await mixed('/api/auth/session')).body.authenticated, true);
  assert.equal((await mixed('/api/admin/session')).body.authenticated, false);
  const writes = await Promise.all(Array.from({ length: 12 }, () => f.admin('/api/admin/invites', 'POST', { count: 1 })));
  assert.equal(writes.filter(r => r.status === 201).length, 12);
  const stored = JSON.parse(await readFile(path.join(f.dataDir, 'chisha.json'), 'utf8'));
  assert.equal(stored.invites.length, 14);
  const invite = writes[0].body[0].code;
  const attempted = await Promise.all(['RACE-1', 'RACE-2'].map(studentId => f.guest('/api/auth/register', 'POST', { name: '竞争测试', studentId, password: 'test-password-long', inviteCode: invite })));
  assert.deepEqual(attempted.map(r => r.status).sort(), [201, 400]);
});

test('reviews bind authors to session, validate objects/scores, keep votes private and refresh rating samples', async t => {
  const f = await fixture(t);
  assert.equal((await f.guest('/api/reviews', 'POST', f.reviewInput)).status, 401);
  assert.equal((await f.a('/api/reviews', 'POST', { ...f.reviewInput, rating: 6 })).status, 400);
  assert.equal((await f.a('/api/reviews', 'POST', { ...f.reviewInput, dishId: 'missing' })).status, 400);
  const created = await f.a('/api/reviews', 'POST', { ...f.reviewInput, userId: 'spoofed', userName: '冒充用户' });
  assert.equal(created.status, 201);
  assert.notEqual(created.body.userId, 'spoofed');
  assert.equal(created.body.userName, '测试0');
  const id = created.body.id;
  assert.equal((await f.a('/api/reviews', 'POST', f.reviewInput)).status, 409);
  await Promise.all(Array.from({ length: 8 }, () => f.b('/api/reviews/' + id + '/vote', 'PUT', { vote: 'up' })));
  let row = (await f.b('/api/reviews')).body[0];
  assert.equal(row.upvotes, 1); assert.equal(row.isUserUpvoted, true); assert.equal(row.votes, undefined);
  assert.equal((await f.guest('/api/reviews')).body[0].isUserUpvoted, false);
  row = (await f.b('/api/reviews/' + id + '/vote', 'PUT', { vote: 'down' })).body;
  assert.equal(row.upvotes, 0); assert.equal(row.downvotes, 1);
  assert.equal((await f.b('/api/reviews/' + id + '/replies', 'POST', { content: '测试回复', userName: 'spoof' })).body.userName, '测试1');
  assert.equal((await f.b('/api/reviews/' + id, 'DELETE')).status, 403);
  const dishes = (await f.guest('/api/campuses/shnu-fengxian/stalls')).body[0].dishes;
  assert.equal(dishes[0].reviewCount, 1); assert.equal(dishes[0].rating, 4);
  assert.equal((await f.a('/api/reviews/' + id, 'DELETE')).status, 200);
  assert.equal((await f.guest('/api/reviews')).body.length, 0);
  assert.equal((await f.guest('/api/campuses/shnu-fengxian/stalls')).body[0].dishes[0].reviewCount, 0);
});

test('reporting requires login, does not hide reviews, and moderation requires admin + reason with audit', async t => {
  const f = await fixture(t);
  const review = (await f.a('/api/reviews', 'POST', f.reviewInput)).body;
  const data = { reviewId: review.id, reason: '其他', description: '测试举报' };
  assert.equal((await f.guest('/api/reports', 'POST', data)).status, 401);
  const report = await f.b('/api/reports', 'POST', data);
  assert.equal(report.status, 201);
  assert.equal((await f.b('/api/reports', 'POST', data)).body.id, report.body.id);
  assert.equal((await f.guest('/api/reviews')).body.length, 1);
  assert.equal((await f.b('/api/admin/reports')).status, 401);
  const route = '/api/admin/reports/' + report.body.id + '/resolve';
  assert.equal((await f.admin(route, 'POST', { action: 'delete_review' })).status, 400);
  assert.equal((await f.admin(route, 'POST', { action: 'delete_review', notes: '测试核查依据' })).status, 200);
  assert.equal((await f.guest('/api/reviews')).body.length, 0);
  assert.equal((await f.admin(route, 'POST', { action: 'dismiss', notes: '重复操作' })).status, 409);
  const stored = JSON.parse(await readFile(path.join(f.dataDir, 'chisha.json'), 'utf8'));
  assert.equal(stored.audit[0].action, 'report.delete_review');
});

test('private preferences/favorites/history survive reload without cross-account writes or invalid amounts', async t => {
  const f = await fixture(t);
  const modified = { ...prefs, spicyPreference: '不辣', budgetRange: [5, 15] };
  assert.equal((await f.guest('/api/me/profile')).status, 401);
  assert.equal((await f.a('/api/me/profile', 'PUT', { userId: 'other', tasteProfile: modified })).status, 200);
  assert.equal((await f.b('/api/me/profile')).body.tasteProfile.spicyPreference, '微辣');
  assert.equal((await f.a('/api/me/profile', 'PUT', { tasteProfile: { ...prefs, budgetRange: [20, 10] } })).status, 400);
  await Promise.all([f.a('/api/me/favorites', 'PUT', { kind: 'stall', id: f.stall.id, favorite: true }), f.a('/api/me/favorites', 'PUT', { kind: 'dish', id: f.stall.dishes[0].id, favorite: true })]);
  assert.equal((await f.a('/api/me/favorites')).body.dishIds.length, 1);
  assert.equal((await f.b('/api/me/favorites')).body.dishIds.length, 0);
  const record = { date: '2026-10-26', mealType: 'lunch', stallName: '测试窗口', dishName: '测试菜', price: 12 };
  assert.equal((await f.a('/api/me/dining-history', 'POST', { ...record, price: 12.123 })).status, 400);
  assert.equal((await f.a('/api/me/dining-history', 'POST', { ...record, date: '2026-99-99' })).status, 400);
  assert.equal((await f.a('/api/me/dining-history', 'POST', record)).status, 201);
  const reboot = await listen(t, { dataDir: f.dataDir });
  const returning = reboot.client();
  await returning('/api/auth/login', 'POST', { studentId: 'TEST-0', password: 'test-only-student-password' });
  assert.deepEqual((await returning('/api/me/profile')).body.tasteProfile, modified);
  assert.equal((await returning('/api/me/dining-history')).body.length, 1);
  assert.equal((await returning('/api/me/favorites')).body.stallIds[0], f.stall.id);
  assert.equal((await f.a('/api/me/profile', 'PUT', { tasteProfile: null })).status, 200);
  assert.equal((await f.a('/api/me/profile')).body.tasteProfile, null);
  assert.equal((await f.a('/api/auth/session')).body.user.tasteProfile, null);
});

test('dish submissions stay pending until admin approval and never invent review counts', async t => {
  const f = await fixture(t);
  const submission = await f.a('/api/submissions', 'POST', { stallId: f.stall.id, dishName: '投稿测试菜', price: 8, ingredients: [] });
  assert.equal(submission.status, 201);
  assert.equal((await f.guest('/api/campuses/shnu-fengxian/stalls')).body[0].dishes.length, 2);
  const route = '/api/admin/submissions/' + submission.body.id + '/resolve';
  assert.equal((await f.b(route, 'POST', { status: 'approved' })).status, 401);
  assert.equal((await f.admin(route, 'POST', { status: 'approved' })).status, 200);
  assert.equal((await f.admin(route, 'POST', { status: 'approved' })).status, 409);
  const dish = (await f.guest('/api/campuses/shnu-fengxian/stalls')).body[0].dishes[2];
  assert.equal(dish.rating, 0); assert.equal(dish.reviewCount, 0);
});

test('same-origin protection, strict JSON, campus isolation and failed-save rollback', async t => {
  const f = await fixture(t);
  assert.equal((await f.a('/api/me/profile', 'PUT', { tasteProfile: prefs }, { Origin: 'https://foreign.invalid' })).status, 403);
  const malformed = await fetch(f.base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '[]' });
  assert.equal(malformed.status, 400);
  assert.equal((await f.guest('/api/campuses/shnu-xuhui/stalls')).status, 404);
  assert.equal((await f.admin('/api/admin/stalls/' + f.stall.id + '/dishes', 'POST', { name: '非法金额', price: 12.123 })).status, 400);
  const file = path.join(f.dataDir, 'chisha.json'), backup = file + '.backup';
  await rename(file, backup); await mkdir(file);
  const before = (await f.a('/api/me/profile')).body;
  const failed = await f.a('/api/me/profile', 'PUT', { tasteProfile: { ...prefs, spicyPreference: '不辣' } });
  assert.equal(failed.status, 500);
  assert.ok(!failed.body.message.includes(f.dataDir));
  assert.deepEqual((await f.a('/api/me/profile')).body, before);
  await rmdir(file); await rename(backup, file);
});

test('legacy v1 store adds missing map places without overwriting windows; corrupt data is not replaced', async t => {
  const dataDir = await temporary(t);
  const file = path.join(dataDir, 'chisha.json');
  const legacy = { version: 1, maps: { 'shnu-fengxian': { places: [{ id: 'canteen-ziteng', name: '保留的名称', floors: [{ number: 1, windows: [{ stallId: 'existing' }] }] }] } }, users: [], stalls: [], invites: [] };
  await writeFile(file, JSON.stringify(legacy));
  const app = await listen(t, { dataDir });
  const map = (await app.client()('/api/campuses/shnu-fengxian/map')).body;
  assert.ok(map.places.some(p => p.id === 'canteen-haitang'));
  assert.equal(map.places.find(p => p.id === 'canteen-ziteng').name, '保留的名称');
  assert.equal(map.places.find(p => p.id === 'canteen-ziteng').floors[0].windows[0].stallId, 'existing');
  const brokenDir = await temporary(t), broken = path.join(brokenDir, 'chisha.json');
  await writeFile(broken, '{invalid');
  await assert.rejects(createApplication({ root, env, dataDir: brokenDir }));
  assert.equal(await readFile(broken, 'utf8'), '{invalid');
});

function recommendationStore() {
  return { users: [], stalls: [{ id: 's', name: '测试窗口', campusId: 'shnu-fengxian', dishes: [
    { id: 'mild', name: '测试菜', price: 12, spicyLevel: 0, spicyLevelKnown: true, rating: 0, isAuditApproved: true, mealTypes: ['lunch'] },
    { id: 'spicy', name: '测试辣菜', price: 18, spicyLevel: 3, spicyLevelKnown: true, rating: 0, isAuditApproved: true, mealTypes: ['lunch'] },
    { id: 'pending', name: '未审核', price: 5, spicyLevel: 0, rating: 0, isAuditApproved: false },
  ] }] };
}

test('rules use server candidates/prices, enforce budget and unknown ingredient restrictions, and do not claim AI', async () => {
  const data = recommendationStore();
  const recommend = createRecommender({ env: {}, fetchImpl: () => assert.fail('Must not call external service') });
  let result = await recommend({ query: '二十以内，不辣', candidates: [{ id: 'mild', price: 1 }, { id: 'invented', price: 1 }], tasteProfile: prefs }, () => data, null, 'test');
  assert.deepEqual(result.dishIds, ['mild']); assert.equal(result.priceSnapshots[0].priceFen, 1200);
  assert.equal(result.mode, 'rules'); assert.equal(result.availability, 'unverified');
  result = await recommend({ query: '预算10元' }, () => data, null, 'test');
  assert.deepEqual(result.dishIds, []);
  result = await recommend({ query: '不要花生' }, () => data, null, 'test');
  assert.deepEqual(result.dishIds, []);
  result = await recommend({ query: '不要辣椒' }, () => data, null, 'test');
  assert.deepEqual(result.dishIds, []);
  result = await recommend({ query: '推荐', tasteProfile: { ...prefs, dislikedIngredients: ['香菜'] } }, () => data, null, 'test');
  assert.deepEqual(result.dishIds, []);
  data.stalls[0].dishes[0].spicyLevelKnown = false;
  assert.deepEqual((await recommend({ query: '不辣' }, () => data, null, 'test')).dishIds, []);
  await assert.rejects(recommend({ query: '推荐', budget: 12.123 }, () => data, null, 'test'), { status: 400 });
});

test('4317-style same-origin proxy forwards new backend endpoints and independent session cookies', async t => {
  const f = await fixture(t);
  const { createApp } = await import('../prototypes/fengxian-local/server/app.mjs');
  const server = await createApp({ root: path.join(root, 'prototypes/fengxian-local'), storeFile: path.join(f.dataDir, 'prototype-only.json'), masterApiUrl: f.base });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const login = await fetch(base + '/master-api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId: 'TEST-0', password: 'test-only-student-password' }) });
  assert.equal(login.status, 200);
  const cookie = login.headers.getSetCookie()[0].split(';')[0];
  const change = await fetch(base + '/master-api/me/profile', { method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ tasteProfile: prefs }) });
  assert.equal(change.status, 200);
  const recommended = await fetch(base + '/master-api/recommendations', { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: '20元不辣' }) });
  assert.equal(recommended.status, 200);
  assert.deepEqual((await recommended.json()).dishIds, [f.stall.dishes[0].id]);
  const reports = await fetch(base + '/master-api/admin/reports', { headers: { Cookie: cookie } });
  assert.equal(reports.status, 401);
});

test('DeepSeek adapter is opt-in, uses JSON contract, protects candidates and falls back on invalid/timeout/quota', async () => {
  const data = recommendationStore();
  const session = { role: 'user', userId: 'internal-id' };
  const calls = [];
  const recommend = createRecommender({ env: { DEEPSEEK_API_KEY: 'synthetic-key', DEEPSEEK_DAILY_LIMIT: '2', DEEPSEEK_TIMEOUT_MS: '50' }, fetchImpl: async (url, request) => {
    calls.push({ url, request });
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ dishIds: calls.length === 1 ? ['mild'] : ['invented'] }) } }] }));
  } });
  const input = { query: '推荐', allowAI: true, diningHistory: [{ private: 'must-not-send' }] };
  const first = await recommend(input, () => data, session, 'test');
  assert.equal(first.mode, 'deepseek');
  const payload = JSON.parse(calls[0].request.body);
  assert.equal(payload.response_format.type, 'json_object');
  assert.ok(!calls[0].request.body.includes('must-not-send') && !calls[0].request.body.includes('internal-id'));
  const second = await recommend(input, () => data, session, 'test');
  assert.equal(second.mode, 'rules'); assert.ok(!second.dishIds.includes('invented'));
  assert.equal((await recommend(input, () => data, session, 'test')).fallbackReason, 'quota');
  const delayed = createRecommender({ env: { DEEPSEEK_API_KEY: 'synthetic-key', DEEPSEEK_TIMEOUT_MS: '50' }, fetchImpl: () => new Promise(() => {}) });
  assert.equal((await delayed(input, () => data, session, 'test')).fallbackReason, 'timeout');
  const noKey = createRecommender({ env: {}, fetchImpl: () => assert.fail() });
  assert.equal((await noKey(input, () => data, session, 'test')).fallbackReason, 'not_configured');
  await assert.rejects(noKey(input, () => data, null, 'test'), { status: 401 });
});
