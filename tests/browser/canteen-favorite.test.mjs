import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { test } from 'node:test';
import { start } from '../mvp2-harness.js';
import { createApplication } from '../../server/app.js';

const resolvePlaywright = createRequire(process.env.CHISHA_BROWSER_RUNTIME || import.meta.url);
const { chromium } = resolvePlaywright('playwright');

async function webFor(t, app) {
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
  return 'http://127.0.0.1:' + web.address().port;
}

test('食堂卡片收藏可持久化、刷新保持，并在个人中心展示与取消', async t => {
  const app = await start(t);
  const invites = await app.api('/api/admin/invites', {
    method: 'POST', body: { count: 1, prefix: 'CAF' }, cookie: app.admin, status: 201,
  });
  await app.api('/api/auth/register', {
    body: { name: '食堂收藏同学', studentId: '20261120', password: 'test-password-112', inviteCode: invites.payload[0].code },
    status: 201,
  });
  const base = await webFor(t, app);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const login = await context.request.post(base + '/api/auth/login', {
    data: { studentId: '20261120', password: 'test-password-112' },
  });
  assert.equal(login.status(), 200);
  const page = await context.newPage();
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '食', exact: true }).waitFor();

  const addButton = page.getByRole('button', { name: '收藏紫藤苑', exact: true });
  await addButton.waitFor();
  assert.equal(await page.getByRole('button', { name: '取消收藏紫藤苑', exact: true }).count(), 0, '默认不预收藏食堂');
  await addButton.click();
  await page.getByRole('button', { name: '取消收藏紫藤苑', exact: true }).waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '取消收藏紫藤苑', exact: true }).waitFor();

  await page.goto(base + '/me?tab=favorites', { waitUntil: 'domcontentloaded' });
  await page.getByText('收藏的食堂 (1)').waitFor();
  await page.getByRole('link', { name: '查看食堂：紫藤苑' }).waitFor();
  await page.getByRole('button', { name: '取消收藏紫藤苑', exact: true }).click();
  await page.getByText('收藏的食堂 (0)').waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('收藏的食堂 (0)').waitFor();
});
