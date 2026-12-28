// Shared harness for the MVP2 specialist suites (#41 / #44 / #48 / #51 / #60).
// Mirrors the verified backend fixture in tests/menu.test.js but adds clock control,
// storage failure injection and a real process-restart helper.
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { once } from 'node:events';
import maps from '../src/mock/maps.json' with { type: 'json' };
import { createApplication } from '../server/app.js';
import { normalizeStore } from '../server/storage.js';
import { menuForm, workbook } from './menu-fixtures.js';

export { workbook, menuForm };

export function formFor(bytes, name = 'case.xlsx') {
  const data = new FormData();
  data.set('schemaVersion', 'menu.simple.v1');
  data.set('file', new Blob([bytes]), name);
  return data;
}

export const catalogPath = '/api/catalog?campusId=shnu-fengxian';
export const importPath = '/api/admin/menu-imports/';
export const reviewPath = '/api/admin/menu-reviews';
export const recommendationPath = '/api/mvp2/recommendations';

export const condition = {
  campusId: 'shnu-fengxian', mealType: 'lunch', budgetMaxFen: 1500,
  tasteConstraints: [], dietaryConstraints: [],
};

// Single-table nine-column row: 食堂 | 窗口 | 菜名 | 规格 | 堂食价（元） | 供应状态 | 餐次 | 来源说明 | 菜品编号
export const dish = (name, price, supply = '有供应', source = '窗口价目牌', spec = null, id = null, meal = '午餐') =>
  ['紫藤苑食堂', '测试窗口', name, spec, price, supply, meal, source, id];

export const ADMIN = { username: 'test', password: 'local-test-only' };
export const ADMIN_2 = { username: 'test2', password: 'local-test-only-2' };

export async function start(t, options = {}) {
  const store = { current: normalizeStore(undefined, maps) };
  store.current.users.push({ id: 'existing-test-user' });
  const control = { failSave: false, failLoad: false, time: Date.parse('2026-11-21T04:00:00Z') };
  const sessions = new Map([['t'.repeat(43), { role: 'user', userId: 'existing-test-user', expiresAt: Date.now() + 100000 }]]);

  async function boot() {
    const app = await createApplication({
      env: {
        ADMIN_USERNAME: ADMIN.username, ADMIN_PASSWORD: ADMIN.password,
        ADMIN_SECONDARY_USERNAME: ADMIN_2.username, ADMIN_SECONDARY_PASSWORD: ADMIN_2.password,
      },
      sessionStore: sessions,
      menuAI: options.menuAI,
      menuChat: options.menuChat,
      now: () => control.time,
      storage: {
        load: async () => {
          if (control.failLoad) throw new Error('injected load failure');
          return structuredClone(store.current);
        },
        save: async next => {
          if (control.failSave) throw new Error('injected save failure');
          store.current = structuredClone(next);
        },
      },
    });
    // Use unblocked HTTP ports even when the Windows ephemeral range includes Fetch-blocked ports.
    for (let attempt = 0; ; attempt++) {
      app.listen(randomInt(49152, 60000), '127.0.0.1');
      try {
        await once(app, 'listening');
        break;
      } catch (error) {
        if (error.code !== 'EADDRINUSE' || attempt === 4) throw error;
      }
    }
    t.after(() => { app.closeAllConnections(); return new Promise(resolve => app.close(resolve)); });
    return 'http://127.0.0.1:' + app.address().port;
  }

  let base = await boot();
  const at = path => base + path;

  async function api(path, { body, method = body === undefined ? 'GET' : 'POST', cookie, headers = {}, status = 200 } = {}) {
    const form = body instanceof FormData;
    const response = await fetch(at(path), {
      method,
      headers: { ...(cookie && { Cookie: cookie }), ...(body && !form && { 'Content-Type': 'application/json' }), ...headers },
      body: body && (form ? body : JSON.stringify(body)),
    });
    const text = await response.text();
    const payload = text ? JSON.parse(text) : null;
    assert([status].flat().includes(response.status), response.status + ' ' + text);
    return { payload, status: response.status, headers: response.headers, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  async function login(account) {
    const { cookie } = await api('/api/admin/login', { body: account });
    return cookie;
  }

  const admin = await login(ADMIN);
  const admin2 = await login(ADMIN_2);
  const user = 'chisha_session=' + 't'.repeat(43);

  await api('/api/admin/stalls', {
    body: { placeId: 'canteen-ziteng', floorNumber: 1, stall: { name: '测试窗口', windowNumber: '01' } },
    cookie: admin, status: 201,
  });

  const preview = async (rows, status = 200, cookie = admin) =>
    (await api(importPath + 'preview', { body: menuForm(rows), cookie, status })).payload;
  const previewBytes = async (bytes, status = 200, cookie = admin) =>
    (await api(importPath + 'preview', { body: formFor(bytes), cookie, status })).payload;
  const commitResponse = (record, key, status = 201, cookie = admin) => api(importPath + record.previewId + '/commit', {
    body: { baseRevision: record.baseRevision }, headers: { 'Idempotency-Key': key }, cookie, status,
  });
  const commit = async (...args) => (await commitResponse(...args)).payload;
  const list = async (query = '', cookie = admin) => (await api(reviewPath + query, { cookie })).payload;
  const decide = async (item, decision, reason, cookie = admin, status = 200) =>
    (await api(reviewPath + '/dish/' + item.id + '/decisions', {
      body: { revision: item.revision, decision, reason, reviewer: 'client-supplied' }, cookie, status,
    })).payload;
  const select = async (fields = {}, cookie, status = 200) =>
    (await api(recommendationPath, { body: { ...condition, ...fields }, cookie, status })).payload;
  const catalog = async (query = '', status = 200) => (await api(catalogPath + query, { status })).payload;

  // preview -> commit -> approve every pending item of that batch
  async function publish(rows, cookie = admin) {
    const record = await preview(rows, 200, cookie);
    const batch = await commit(record, record.previewId, 201, cookie);
    const items = [];
    let cursor = null;
    do {
      const query = new URLSearchParams({ limit: '100' });
      if (cursor) query.set('cursor', cursor);
      const page = await list('?' + query, cookie);
      items.push(...page.items.filter(item => item.batchId === batch.batchId));
      cursor = page.nextCursor;
    } while (cursor);
    for (const item of items) await decide(item, 'approve', null, cookie);
    return items;
  }

  return {
    api, admin, admin2, user, login, preview, previewBytes, commit, commitResponse, list, decide, select, catalog, publish,
    store: () => store.current,
    control,
    failSave: () => { control.failSave = true; },
    heal: () => { control.failSave = false; control.failLoad = false; },
    failLoad: () => { control.failLoad = true; },
    advance: ms => { control.time += ms; },
    restart: async () => { base = await boot(); },
  };
}
