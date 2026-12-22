import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { test } from 'node:test';
import { start } from '../mvp2-harness.js';
import { createApplication } from '../../server/app.js';

const resolvePlaywright = createRequire(process.env.CHISHA_BROWSER_RUNTIME || import.meta.url);
const { chromium } = resolvePlaywright('playwright');

test('档口页菜单入口文案与补充菜品流程一致', async t => {
  const app = await start(t);
  const stall = app.store().stalls.find(item => item.name === '测试窗口');
  assert.ok(stall);
  const web = await createApplication({ env: {}, storage: { load: async () => structuredClone(app.store()) } });
  web.listen(0, '127.0.0.1');
  await once(web, 'listening');
  t.after(() => { web.closeAllConnections(); web.close(); });
  const base = 'http://127.0.0.1:' + web.address().port;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const page = await context.newPage();
  await page.goto(base + '/stalls/' + stall.id, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '补充菜品', exact: true }).first().waitFor();
  assert.equal(await page.getByRole('button', { name: /上传菜单|更新菜单照片/ }).count(), 0);
  assert.equal(await page.getByText(/上传菜单|更新菜单照片/).count(), 0);
  await page.getByRole('button', { name: /完整菜单实拍大图/ }).click();
  await page.getByText('菜单照片由管理员在后台维护').waitFor();
  await page.getByRole('button', { name: '补充菜品', exact: true }).last().click();
  await page.getByRole('heading', { name: '自主上报新菜品' }).waitFor();
});
