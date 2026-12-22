import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { test } from 'node:test';
import { start, dish } from '../mvp2-harness.js';
import { createApplication } from '../../server/app.js';

const resolvePlaywright = createRequire(process.env.CHISHA_BROWSER_RUNTIME || import.meta.url);
const { chromium } = resolvePlaywright('playwright');

async function webFor(t, app) {
  const web = await createApplication({ env: {}, storage: { load: async () => structuredClone(app.store()) } });
  web.listen(0, '127.0.0.1');
  await once(web, 'listening');
  t.after(() => { web.closeAllConnections(); web.close(); });
  return 'http://127.0.0.1:' + web.address().port;
}

test('选餐结果卡片可进入所属档口并返回发现首页', async t => {
  const app = await start(t);
  await app.publish([dish('验收鸡排饭', 15, '有供应', '仅供验收的现场价目牌')]);
  const stall = app.store().stalls.find(item => item.name === '测试窗口');
  assert.ok(stall, '夹具应创建测试窗口');
  const base = await webFor(t, app);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.getByLabel('就餐餐次').selectOption('lunch');
  await page.getByLabel('预算上限（元）', { exact: true }).fill('15');
  await page.getByRole('button', { name: /提交选餐条件/ }).click();
  await page.getByText(/匹配成功/).waitFor();
  const resultCard = page.locator('article').filter({ hasText: '验收鸡排饭' }).last();
  const link = resultCard.getByRole('link', { name: '查看档口：测试窗口' });
  assert.equal(await link.getAttribute('href'), '/stalls/' + stall.id);
  await link.click();
  await page.waitForURL(url => url.pathname === '/stalls/' + stall.id);
  const back = page.getByText('返回发现首页');
  await back.waitFor();
  await back.click();
  await page.waitForURL(url => url.pathname === '/');
  await page.getByText(/匹配成功/).waitFor();
});

test('收藏菜品卡片可进入所属档口并返回个人中心收藏夹（手机视口）', async t => {
  const app = await start(t);
  const stall = app.store().stalls.find(item => item.name === '测试窗口');
  assert.ok(stall, '夹具应创建测试窗口');
  const invites = await app.api('/api/admin/invites', {
    method: 'POST', body: { count: 1, prefix: 'FAV' }, cookie: app.admin, status: 201,
  });
  const inviteCode = invites.payload[0].code;
  await app.api('/api/auth/register', {
    body: { name: '收藏测试', studentId: '20260001', password: 'test-password-105', inviteCode },
    status: 201,
  });
  const login = await app.api('/api/auth/login', {
    body: { studentId: '20260001', password: 'test-password-105' }, status: 200,
  });
  const added = await app.api('/api/admin/stalls/' + stall.id + '/dishes', {
    method: 'POST',
    body: { name: '收藏鸡排饭', price: 12, imageUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' },
    cookie: app.admin, status: 201,
  });
  await app.api('/api/me/favorites', {
    method: 'PUT', body: { kind: 'dish', id: added.payload.id, favorite: true }, cookie: login.cookie, status: 200,
  });
  const base = await webFor(t, app);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const loginResponse = await context.request.post(base + '/api/auth/login', {
    data: { studentId: '20260001', password: 'test-password-105' },
  });
  assert.equal(loginResponse.status(), 200, '浏览器会话应在测试 Web 上登录成功');
  const page = await context.newPage();
  await page.goto(base + '/me?tab=favorites', { waitUntil: 'networkidle' });
  await page.getByText('收藏的菜品 (1)').waitFor();
  const link = page.getByRole('link', { name: '查看档口：测试窗口' });
  assert.equal(await link.getAttribute('href'), '/stalls/' + stall.id);
  await link.click();
  await page.waitForURL(url => url.pathname === '/stalls/' + stall.id);
  const back = page.getByText('返回个人中心');
  await back.waitFor();
  await back.click();
  await page.waitForURL(url => url.pathname === '/me' && url.search === '?tab=favorites');
  await page.getByText('收藏的菜品 (1)').waitFor();
});
