import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createApplication } from '../../server/app.js';
import { dish, start } from '../mvp2-harness.js';

const resolve = createRequire(process.env.CHISHA_BROWSER_RUNTIME || import.meta.url);
const { chromium } = resolve(process.env.CHISHA_PLAYWRIGHT_PACKAGE || 'playwright');

test('MVP1 SCOPE-01 到 SCOPE-04 浏览器回归', async t => {
  const fixture = await start(t);
  const startWeb = async () => {
    const app = await createApplication({ env: {}, storage: { load: async () => structuredClone(fixture.store()) } });
    app.listen(0, '127.0.0.1');
    await once(app, 'listening');
    t.after(() => { app.closeAllConnections(); app.close(); });
    return 'http://127.0.0.1:' + app.address().port;
  };
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 860 }, isMobile: true });
  page.setDefaultTimeout(12000);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const panel = page.getByRole('region', { name: 'M01 正式餐品目录与选餐条件输入' });
  const recommend = () => panel.getByRole('button', { name: /提交选餐条件/ });
  const payload = panel.getByLabel('预算上限（元）', { exact: true });
  const submit = async () => {
    const [response] = await Promise.all([
      page.waitForResponse(res => res.url().endsWith('/api/mvp2/recommendations')), recommend().click(),
    ]);
    return response.json();
  };

  await page.goto((await startWeb()) + '/next-meal');
  const empty = (await submit()).result;
  assert.equal(empty.reasonCode, 'catalog_empty');
  assert.deepEqual(empty.candidates, []);
  assert.equal(await page.getByText('暂无已核验菜品', { exact: true }).count() > 0, true);
  t.diagnostic('SCOPE-03 空正式目录无演示候选');

  await fixture.publish([dish('验收鸡腿饭', 15)]);
  await page.goto((await startWeb()) + '/next-meal');
  await panel.getByLabel('就餐餐次').selectOption('lunch');
  const match = await submit();
  assert.equal(match.result.candidates[0].price.amountFen, 1500);
  assert.equal(match.result.candidates[0].isDemo, false);
  assert.equal(match.result.candidates[0].price.sourceType, 'onsite_menu');
  assert.ok(match.result.candidates[0].price.evidenceIds.length);
  await page.getByText(/匹配成功/).waitFor();
  const result = panel.locator('article').filter({ hasText: '验收鸡腿饭' }).last();
  assert.match(await result.innerText(), /验收鸡腿饭\s*测试窗口 · 紫藤苑食堂 · 一楼\s*¥15\.00/);
  t.diagnostic('SCOPE-01 边界价、学生卡片及快照证据');

  await payload.fill('14.99');
  assert.equal((await submit()).result.reasonCode, 'over_budget');
  await page.getByText('预算内没有菜品', { exact: true }).waitFor();
  assert.equal(await payload.inputValue(), '14.99');
  await payload.fill('15');
  const allergen = page.getByRole('button', { name: '忌花生', exact: true });
  await allergen.click();
  assert.equal((await submit()).result.reasonCode, 'evidence_insufficient');
  await allergen.click();
  t.diagnostic('SCOPE-02 低一分与硬性忌口证据不足');

  let failedRequest;
  const failOnce = route => {
    failedRequest = route.request().postDataJSON();
    return route.fulfill({ status: 503, json: { code: 'server_error', message: '隔离测试故障' } });
  };
  await page.route('**/api/mvp2/recommendations', failOnce);
  await recommend().click();
  const retry = page.getByRole('button', { name: '用原条件手动重试' });
  await retry.waitFor();
  await page.unroute('**/api/mvp2/recommendations', failOnce);
  const [recovered] = await Promise.all([
    page.waitForResponse(res => res.url().endsWith('/api/mvp2/recommendations')), retry.click(),
  ]);
  assert.deepEqual(recovered.request().postDataJSON(), failedRequest);
  assert.equal((await recovered.json()).result.status, 'matched');
  await page.getByText(/匹配成功/).waitFor();
  t.diagnostic('SCOPE-04 真实页面收到 503，保留条件，手动重试成功');
});
