import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { test } from 'node:test';
import { start } from '../mvp2-harness.js';
import { createApplication } from '../../server/app.js';
import { inferMealType } from '../../src/services/mealTime.ts';

const resolvePlaywright = createRequire(process.env.CHISHA_BROWSER_RUNTIME || import.meta.url);
const { chromium } = resolvePlaywright('playwright');

test('记一餐按当前时段写入餐次，个人中心添加记录可选择餐次', async t => {
  const app = await start(t);
  const stall = app.store().stalls.find(item => item.name === '测试窗口');
  assert.ok(stall);
  await app.api('/api/admin/stalls/' + stall.id + '/dishes', {
    method: 'POST',
    body: { name: '记餐测试菜', price: 12, imageUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' },
    cookie: app.admin, status: 201,
  });
  const invites = await app.api('/api/admin/invites', {
    method: 'POST', body: { count: 1, prefix: 'MEAL' }, cookie: app.admin, status: 201,
  });
  await app.api('/api/auth/register', {
    body: { name: '记餐同学', studentId: '20261160', password: 'test-password-116', inviteCode: invites.payload[0].code },
    status: 201,
  });
  let current = structuredClone(app.store());
  const web = await createApplication({
    env: {},
    storage: {
      load: async () => structuredClone(current),
      save: async (next) => { current = structuredClone(next); },
    },
  });
  web.listen(0, '127.0.0.1');
  await once(web, 'listening');
  t.after(() => { web.closeAllConnections(); web.close(); });
  const base = 'http://127.0.0.1:' + web.address().port;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const login = await context.request.post(base + '/api/auth/login', {
    data: { studentId: '20261160', password: 'test-password-116' },
  });
  assert.equal(login.status(), 200);
  const page = await context.newPage();
  await page.goto(base + '/stalls/' + stall.id, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '记餐测试菜' }).waitFor();
  const expectedQuick = inferMealType(new Date());
  const [quickResp] = await Promise.all([
    page.waitForResponse(res => res.url().includes('/api/me/dining-history') && res.request().method() === 'POST'),
    page.getByRole('button', { name: '记一餐', exact: true }).click(),
  ]);
  assert.equal(quickResp.status(), 201);
  let history = await page.evaluate(() => fetch('/api/me/dining-history').then(r => r.json()));
  assert.equal(history[0].mealType, expectedQuick);
  assert.notEqual(history[0].comment, '在档口打卡记录');
  assert.ok(!history[0].comment);

  await page.goto(base + '/me?tab=history', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '记一餐打卡' }).click();
  await page.getByPlaceholder('例如：江西瓦罐排骨莲藕汤').fill('晚餐测试菜');
  await page.getByLabel('餐次', { exact: true }).selectOption('dinner');
  const [manualResp] = await Promise.all([
    page.waitForResponse(res => res.url().includes('/api/me/dining-history') && res.request().method() === 'POST'),
    page.getByRole('button', { name: '确认保存' }).click(),
  ]);
  assert.equal(manualResp.status(), 201);
  history = await page.evaluate(() => fetch('/api/me/dining-history').then(r => r.json()));
  assert.equal(history[0].dishName, '晚餐测试菜');
  assert.equal(history[0].mealType, 'dinner');
});
