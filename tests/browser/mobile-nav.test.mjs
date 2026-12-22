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

test('手机视口底部导航可进入核心页面并支持前进后退', async t => {
  const app = await start(t);
  const base = await webFor(t, app);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await context.newPage();
  await page.goto(base);

  const go = async (label, pathname) => {
    await page.getByRole('button', { name: label, exact: true }).click();
    await page.waitForURL(url => url.pathname === pathname);
  };
  await go('下一顿', '/next-meal');
  await go('同学评价', '/reviews');
  await go('我的', '/me');
  assert.equal(new URL(page.url()).search, '', '个人中心默认不带查询参数');

  await go('发现', '/');
  await page.goBack();
  await page.waitForURL(url => url.pathname === '/me');
  await page.goForward();
  await page.waitForURL(url => url.pathname === '/');

  await page.getByRole('button', { name: /校园地图/ }).first().click();
  await page.waitForURL(url => url.pathname === '/map');
});
