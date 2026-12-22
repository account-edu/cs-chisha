import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { test } from 'node:test';
import { start } from '../mvp2-harness.js';
import { createApplication } from '../../server/app.js';

const resolvePlaywright = createRequire(process.env.CHISHA_BROWSER_RUNTIME || import.meta.url);
const { chromium } = resolvePlaywright('playwright');

test('调研来源弹窗展示已核验窗口/菜品/日期，不再显示 0 份现场核验', async t => {
  const app = await start(t);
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
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /调研来源/ }).click();
  await page.getByRole('heading', { name: '奉贤食堂调研与来源出处' }).waitFor();
  const text = await page.locator('body').innerText();
  assert.match(text, /1\s*个已核验窗口/);
  assert.match(text, /17\s*道已核验菜品/);
  assert.match(text, /2026-11-24/);
  assert.match(text, /隆江猪脚饭/);
  assert.doesNotMatch(text, /0\s*份现场核验/);
  assert.doesNotMatch(text, /尚未现场核验/);
});
