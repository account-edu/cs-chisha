import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { test } from 'node:test';
import { start } from '../mvp2-harness.js';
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

test('评价分享链接使用真实域名与 /reviews/:id 路由，可复制、新标签打开并处理已删除评价', async t => {
  const app = await start(t);
  const stall = app.store().stalls.find(item => item.name === '测试窗口');
  assert.ok(stall);
  const invites = await app.api('/api/admin/invites', {
    method: 'POST', body: { count: 2, prefix: 'LNK' }, cookie: app.admin, status: 201,
  });
  const register = async (studentId, inviteCode) => {
    await app.api('/api/auth/register', {
      body: { name: '测试同学', studentId, password: 'test-password-110', inviteCode }, status: 201,
    });
    return (await app.api('/api/auth/login', {
      body: { studentId, password: 'test-password-110' }, status: 200,
    })).cookie;
  };
  const user1 = await register('20261201', invites.payload[0].code);
  const user2 = await register('20261202', invites.payload[1].code);
  const body = content => ({ stallId: stall.id, rating: 5, tasteScore: 5, portionScore: 5, valueScore: 5, content, photos: [] });
  const active = await app.api('/api/reviews', { method: 'POST', body: body('这条评价通过公开链接可以打开。'), cookie: user1, status: 201 });
  const removed = await app.api('/api/reviews', { method: 'POST', body: body('这条评价已删除。'), cookie: user2, status: 201 });
  await app.api('/api/reviews/' + removed.payload.id, { method: 'DELETE', cookie: user2, status: 200 });
  const activeId = active.payload.id;
  const deletedId = removed.payload.id;
  const base = await webFor(t, app);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  const page = await context.newPage();
  await page.goto(base + '/reviews', { waitUntil: 'domcontentloaded' });
  await page.getByText('这条评价通过公开链接可以打开。').waitFor();
  await page.getByRole('button', { name: /转发链接/ }).first().click();
  const expected = base + '/reviews/' + activeId;
  const input = page.locator('input[readonly]');
  await input.waitFor();
  assert.equal(await input.inputValue(), expected);
  assert.doesNotMatch(await input.inputValue(), /chisha\.campus\.edu/);
  await page.getByRole('button', { name: /复制链接/ }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);

  const tab = await context.newPage();
  await tab.goto(expected, { waitUntil: 'domcontentloaded' });
  await tab.getByText('这条评价通过公开链接可以打开。').waitFor();
  await tab.reload({ waitUntil: 'domcontentloaded' });
  await tab.getByText('这条评价通过公开链接可以打开。').waitFor();

  const deleted = await context.newPage();
  await deleted.goto(base + '/reviews/' + deletedId, { waitUntil: 'domcontentloaded' });
  await deleted.getByText('这条评价不存在或已删除').waitFor();
  await deleted.goto(base + '/reviews/review-missing-110', { waitUntil: 'domcontentloaded' });
  await deleted.getByText('这条评价不存在或已删除').waitFor();
});
