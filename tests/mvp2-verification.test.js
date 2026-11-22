// #48 [MVP2] 测试核验权限与证据门槛
// 覆盖 spec/mvp2/module-verification.md：无会话/普通用户/管理员的权限边界、伪 reviewer 与
// 客户端受控字段、缺证据 422、新修订待审时旧版仍公开、并发审批一成功一冲突、故障回滚与审计一致。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogPath, dish, start } from './mvp2-harness.js';

async function pendingItems(a) {
  return (await a.list()).items;
}

test('无会话 401、普通用户 403，且都不改变数据', async t => {
  const a = await start(t);
  await a.publish([dish('基菜', 10)]);
  const pending = await a.preview([dish('待审菜', 11)]);
  await a.commit(pending, 'verify-key');
  const [item] = await pendingItems(a);
  const before = JSON.stringify(a.store());

  const anonymous = await a.api('/api/admin/menu-reviews/dish/' + item.id + '/decisions', {
    body: { revision: 1, decision: 'approve' }, status: 401,
  });
  assert.equal(anonymous.payload.code, 'unauthenticated');

  const normalUser = await a.api('/api/admin/menu-reviews/dish/' + item.id + '/decisions', {
    body: { revision: 1, decision: 'approve' }, cookie: a.user, status: 403,
  });
  assert.equal(normalUser.payload.code, 'forbidden');
  assert.equal(JSON.stringify(a.store()), before, '两次拒绝都不产生写入');
});

test('普通用户带伪 reviewer 提交 approve 得到 403，published 无变化', async t => {
  const a = await start(t);
  await a.publish([dish('甲菜', 10)]);
  const record = await a.preview([dish('乙菜', 12)]);
  const batch = await a.commit(record, 'forged-key');
  const [item] = (await pendingItems(a)).filter(row => row.batchId === batch.batchId);
  const publishedBefore = JSON.stringify(a.store().menu.published);

  const forged = await a.api('/api/admin/menu-reviews/dish/' + item.id + '/decisions', {
    body: { revision: 1, decision: 'approve', reviewer: 'admin', verified: true },
    cookie: a.user, status: 403,
  });
  assert.equal(forged.payload.code, 'forbidden');
  assert.equal(JSON.stringify(a.store().menu.published), publishedBefore);
  assert.equal((await pendingItems(a)).find(row => row.id === item.id).status, 'pending');
});

test('缺证据的 approve 返回 422，记录保持 pending 且不进公开目录', async t => {
  const a = await start(t);
  const preview = await a.preview([dish('无来源菜', 14, '有供应', null)]);
  const batch = await a.commit(preview, 'evidence-key');
  const [item] = (await pendingItems(a)).filter(row => row.batchId === batch.batchId);

  const rejected = await a.decide(item, 'approve', null, a.admin, 422);
  assert.equal(rejected.code, 'evidence_incomplete');
  assert.deepEqual(rejected.details, [{ field: 'source', reason: '请先核对堂食价格来源' }]);
  assert.equal((await pendingItems(a)).find(row => row.id === item.id).status, 'pending');
  assert.equal((await a.api(catalogPath)).payload.reasonCode, 'catalog_empty');
});

test('新修订待审期间公开目录仍返回旧有效版', async t => {
  const a = await start(t);
  const [published] = await a.publish([dish('时价菜', 10)]);
  const oldRevision = (await a.api(catalogPath)).payload.catalogRevision;
  assert.equal((await a.api(catalogPath)).payload.items[0].priceFen, 1000);

  const update = await a.preview([dish('时价菜', 12, '有供应', '窗口价目牌', null, published.dishId)]);
  const batch = await a.commit(update, 'update-key');
  const [revision] = (await pendingItems(a)).filter(row => row.batchId === batch.batchId);

  const stillOld = (await a.api(catalogPath)).payload;
  assert.equal(stillOld.items[0].priceFen, 1000, '新修订未通过前不改变公开价');
  assert.equal(stillOld.catalogRevision, oldRevision, '待审不影响公开目录版本');

  await a.decide(revision, 'approve');
  const updated = (await a.api(catalogPath)).payload;
  assert.equal(updated.items[0].priceFen, 1200);
  assert.notEqual(updated.catalogRevision, oldRevision);
});

test('两位管理员并发审批同一修订：一次成功，另一次 409', async t => {
  const a = await start(t);
  const preview = await a.preview([dish('竞争菜', 13)]);
  const batch = await a.commit(preview, 'race-key');
  const [item] = (await pendingItems(a)).filter(row => row.batchId === batch.batchId);

  const results = await Promise.all([
    a.api('/api/admin/menu-reviews/dish/' + item.id + '/decisions', {
      body: { revision: 1, decision: 'approve' }, cookie: a.admin, status: [200, 409],
    }),
    a.api('/api/admin/menu-reviews/dish/' + item.id + '/decisions', {
      body: { revision: 1, decision: 'approve' }, cookie: a.admin2, status: [200, 409],
    }),
  ]);
  assert.deepEqual(results.map(item => item.status).sort(), [200, 409]);
  const winner = results.findIndex(item => item.status === 200);
  assert.equal(results[winner].payload.status, 'approved');
  assert.equal((await a.api(catalogPath)).payload.items[0].priceFen, 1300, '只发布一次');
  const decided = a.store().menu.reviews.find(row => row.id === item.id);
  assert.equal(decided.reviewer, ['test', 'test2'][winner], '审核人对应并发中实际成功的管理员');
  const decisions = a.store().audit.filter(event => event.type === 'menu_review_decided');
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0].actor, decided.reviewer);
});

test('客户端伪造的 reviewer 与 verified 字段被忽略', async t => {
  const a = await start(t);
  const preview = await a.preview([dish('受控菜', 15)]);
  const batch = await a.commit(preview, 'controlled-key');
  const [item] = (await pendingItems(a)).filter(row => row.batchId === batch.batchId);

  const response = await a.api('/api/admin/menu-reviews/dish/' + item.id + '/decisions', {
    body: { revision: 1, decision: 'approve', reviewer: 'attacker', verified: true, checkedAt: '1999-01-01T00:00:00Z' },
    cookie: a.admin,
  });
  assert.deepEqual(Object.keys(response.payload).sort(), ['catalogRevision', 'requestId', 'revision', 'status'],
    '响应只回服务端字段，不回显任何客户端提交字段');
  const stored = a.store().menu.reviews.find(row => row.id === item.id);
  assert.equal(stored.reviewer, 'test', 'reviewer 取服务端会话');
  const published = a.store().menu.published[item.dishId];
  assert.notEqual(published.checkedAt, '1999-01-01T00:00:00Z', '核验时间由服务端生成');
  assert.equal(published.active, true);
});

test('审批时保存失败返回 500，状态与审计一起回滚', async t => {
  const a = await start(t);
  const preview = await a.preview([dish('回滚菜', 9)]);
  const batch = await a.commit(preview, 'rollback-key');
  const [item] = (await pendingItems(a)).filter(row => row.batchId === batch.batchId);
  const before = JSON.stringify(a.store());

  a.failSave();
  const failed = await a.decide(item, 'approve', null, a.admin, 500);
  assert.equal(failed.code, 'server_error');
  assert.equal(JSON.stringify(a.store()), before, '失败后内存与审计一致');
  assert.equal(a.store().audit.filter(row => row.type === 'menu_review_decided').length, 0);

  a.heal();
  await a.decide(item, 'approve');
  assert.equal(a.store().audit.filter(row => row.type === 'menu_review_decided').length, 1);
});
