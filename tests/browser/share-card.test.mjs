import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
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

test('分享卡片「保存卡片图片」真实下载可打开的 PNG', async t => {
  const app = await start(t);
  const stall = app.store().stalls.find(item => item.name === '测试窗口');
  assert.ok(stall, '夹具应创建测试窗口');
  app.store().reviews.unshift({
    id: 'review-share-109',
    stallId: stall.id,
    stallName: stall.name,
    dishName: '验收鸡排饭',
    userId: 'user-seed',
    userName: '测试同学',
    userAvatar: '/assets/bowl.svg',
    userRole: 'student',
    userDepartment: '计算机',
    rating: 4.5,
    tasteScore: 4.5,
    portionScore: 4.5,
    valueScore: 4.5,
    content: '分量很足，味道不错，下次还会再来！',
    photos: ['/assets/bowl.svg'],
    createdAt: '2026-12-22T04:00:00Z',
    votes: {},
    replies: [],
    status: 'active',
  });
  const base = await webFor(t, app);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(base + '/reviews', { waitUntil: 'domcontentloaded' });
  await page.getByText('分量很足，味道不错，下次还会再来！').waitFor();
  await page.getByRole('button', { name: /转发链接/ }).first().click();
  await page.getByRole('heading', { name: '生成食客精选分享卡片' }).waitFor();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '保存卡片图片' }).click(),
  ]);
  assert.match(download.suggestedFilename(), /^吃啥-.*-review-share-109\.png$/);
  const path = await download.path();
  assert.ok(path, '应产生下载文件');
  const bytes = await readFile(path);
  assert.deepEqual([...bytes.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], '应为 PNG 文件');
  assert.ok(bytes.length > 10000, '图片应包含实际内容');
  const size = await page.evaluate(async base64 => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + base64;
    await image.decode();
    return [image.width, image.height];
  }, bytes.toString('base64'));
  assert.equal(size[0], 720);
  assert.ok(size[1] >= 680, '高度应按内容布局生成');
});
