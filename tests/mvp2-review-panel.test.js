import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dish, start } from './mvp2-harness.js';
import { decideMenuReview, listMenuReviews, MenuReviewError } from '../src/services/adminMenuReview.ts';

// 用真实后端接口驱动前端服务，校验 M05 核验页面的请求/响应契约
const viaHarness = (a, cookie) => async (url, init = {}) => {
  const route = new URL(String(url), 'https://isolated.example');
  const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
  const { payload, status } = await a.api(route.pathname + route.search, {
    method: init.method, body, cookie, status: [200, 201, 400, 401, 403, 409, 422],
  });
  return new Response(payload === null ? null : JSON.stringify(payload), {
    status, headers: { 'Content-Type': 'application/json' },
  });
};

test('核验队列：导入后可见、驳回需理由、通过后进入正式目录、旧修订号返回冲突', async t => {
  const a = await start(t);
  const client = viaHarness(a, a.admin);

  const empty = await listMenuReviews({ status: 'pending' }, client);
  assert.deepEqual([empty.items.length, empty.nextCursor], [0, null]);

  const record = await a.preview([dish('核验测试菜', 12, '有供应', '窗口价目牌')]);
  const batch = await a.commit(record, record.previewId);
  assert.equal(batch.state, 'pending');

  const page = await listMenuReviews({ status: 'pending' }, client);
  assert.equal(page.items.length, 1);
  const item = page.items[0];
  assert.equal(item.fields.name, '核验测试菜');
  assert.equal(item.fields.priceFen, 1200);
  assert.equal(item.evidenceSummary.hasKnownPrice, true);
  assert.equal(item.active, false);

  await assert.rejects(
    () => decideMenuReview(item.id, { revision: item.revision, decision: 'reject' }, client),
    error => error instanceof MenuReviewError && error.code === 'reason_required',
  );

  const approved = await decideMenuReview(item.id, { revision: item.revision, decision: 'approve' }, client);
  assert.equal(approved.status, 'approved');
  assert.ok(approved.catalogRevision);

  const catalog = await a.catalog();
  assert.ok(catalog.items.some(row => row.name === '核验测试菜'), '通过后应出现在正式目录');

  await assert.rejects(
    () => decideMenuReview(item.id, { revision: item.revision, decision: 'approve' }, client),
    error => error instanceof MenuReviewError && (error.status === 409 || error.status === 422),
  );

  const approvedPage = await listMenuReviews({ status: 'approved' }, client);
  assert.ok(approvedPage.items.some(row => row.id === item.id && row.active === true));
});

test('核验队列：驳回需带理由并保留在已驳回列表', async t => {
  const a = await start(t);
  const client = viaHarness(a, a.admin);
  const record = await a.preview([dish('待驳回菜品', 8)]);
  await a.commit(record, record.previewId);
  const [item] = (await listMenuReviews({ status: 'pending' }, client)).items;

  await assert.rejects(
    () => decideMenuReview(item.id, { revision: item.revision, decision: 'reject', reason: '   ' }, client),
    error => error instanceof MenuReviewError && error.code === 'reason_required',
  );

  const rejected = await decideMenuReview(item.id, { revision: item.revision, decision: 'reject', reason: '菜单牌模糊，无法核对价格' }, client);
  assert.equal(rejected.status, 'rejected');

  const rejectedPage = await listMenuReviews({ status: 'rejected' }, client);
  assert.equal(rejectedPage.items.length, 1);
  const catalog = await a.catalog();
  assert.ok(!catalog.items.some(row => row.name === '待驳回菜品'), '驳回后不得进入正式目录');
});
