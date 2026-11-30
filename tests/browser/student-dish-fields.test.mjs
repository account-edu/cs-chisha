import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { test } from 'node:test';
import { start } from '../mvp2-harness.js';
import { createApplication } from '../../server/app.js';

const resolvePlaywright = createRequire(process.env.CHISHA_BROWSER_RUNTIME || import.meta.url);
const { chromium } = resolvePlaywright('playwright');

test('M01 AC-5 and M03 show only student-facing fields', async t => {
  const app = await start(t);
  await app.api('/api/admin/stalls', { cookie: app.admin, status: 201, body: {
    placeId: 'canteen-ziteng', floorNumber: 2, stall: { name: '验收档口', windowNumber: '测试窗口位置' },
  } });
  await app.publish([
    ['紫藤苑食堂', '验收档口', '验收鸡排饭', '内部规格', 15, '有供应', '午餐', '仅供验收的现场价目牌'],
    ['紫藤苑食堂', '验收档口', '待查菜', null, null, null, '午餐', null],
  ]);
  const reviews = await app.list('?status=approved');
  const approved = reviews.items.find(item => item.fields.name === '验收鸡排饭');
  assert.equal(approved.fields.priceFen, 1500);
  assert.equal(approved.fields.source, '仅供验收的现场价目牌');
  assert.equal(approved.fields.supplyStatus, 'available');
  const web = await createApplication({ env: {}, storage: { load: async () => structuredClone(app.store()) } });
  web.listen(0, '127.0.0.1');
  await once(web, 'listening');
  t.after(() => { web.closeAllConnections(); web.close(); });
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  await page.goto(`http://127.0.0.1:${web.address().port}`);
  const card = page.locator('article').filter({ hasText: '验收鸡排饭' });
  await card.waitFor();
  const expectedCard = /验收鸡排饭\s*验收档口 · 紫藤苑食堂 · 二楼\s*¥15\.00/;
  assert.match(await card.innerText(), expectedCard);
  const excluded = /内部规格|默认规格|dish-|堂食价|供应|核验时间|来源|现场价目牌|测试窗口位置|二楼楼/;
  assert.doesNotMatch(await card.innerText(), excluded);
  assert.match(await page.locator('article').filter({ hasText: '待查菜' }).innerText(), /价格待核实/);
  await page.getByLabel('就餐餐次').selectOption('lunch');
  await page.getByLabel('预算上限（元）', { exact: true }).fill('15');
  await page.getByRole('button', { name: /提交选餐条件/ }).click();
  const result = page.locator('article').filter({ hasText: '验收鸡排饭' }).last();
  await page.getByText(/匹配成功/).waitFor();
  assert.equal(await page.locator('article').filter({ hasText: '验收鸡排饭' }).count(), 2);
  assert.match(await result.innerText(), expectedCard);
  assert.doesNotMatch(await result.innerText(), excluded);
  await page.getByLabel('预算上限（元）', { exact: true }).fill('14');
  await page.getByRole('button', { name: /提交选餐条件/ }).click();
  await page.getByText('预算内没有菜品', { exact: true }).waitFor();
});
