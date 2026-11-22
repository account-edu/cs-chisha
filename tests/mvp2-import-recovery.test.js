// #44 [MVP2] 测试导入并发与失败恢复
// 覆盖 spec/mvp2/contracts.md「导入与核验」：幂等键并发、响应丢失重试、旧基线冲突、
// 保存失败后的原子回滚，以及重启后从持久化读回的一致性。
//
// 注入点说明：harness 的 storage.save / storage.load 是可替换实现，
// 失败由 control.failSave / failLoad 触发；restart() 会重新走 storage.load 启动新的服务实例，
// 这里使用独立内存存储模拟应用重新加载。实际进程重启后的持久化另由隔离 Worker 脚本验证。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dish, start } from './mvp2-harness.js';

const committedAudits = a => a.store().audit.filter(item => item.type === 'menu_import_committed');

test('并发同一幂等键只生成一个批次和一份待核验记录', async t => {
  const a = await start(t);
  const rows = [dish('并发甲', 11), dish('并发乙', 12)];
  const preview = await a.preview(rows);
  const pair = await Promise.all([
    a.commitResponse(preview, 'concurrent-key', [200, 201]),
    a.commitResponse(preview, 'concurrent-key', [200, 201]),
  ]);
  assert.deepEqual(pair.map(item => item.status).sort(), [200, 201], '一个新建、一个幂等回放');
  const [first, second] = pair.map(item => item.payload);
  assert.equal(first.batchId, second.batchId);
  assert.equal(a.store().menu.batches.length, 1, '只落一个批次');
  assert.equal((await a.list()).items.length, 2, '新增记录只一份');
  assert.equal(committedAudits(a).length, 1, '审计只记一次');
  assert.equal(committedAudits(a)[0].batchId, first.batchId);
});

test('成功但响应丢失，原键重试可恢复原结果且不重复写入', async t => {
  const a = await start(t);
  const preview = await a.preview([dish('重试菜', 13)]);
  const created = await a.commit(preview, 'replay-key');
  const before = JSON.stringify(a.store());
  const replay = await a.commitResponse(preview, 'replay-key', 200);
  assert.equal(replay.payload.batchId, created.batchId);
  assert.deepEqual(replay.payload.counts, created.counts);
  assert.equal(JSON.stringify(a.store()), before, '回放不产生任何写入');
});

test('A 提交后 B 用旧基线确认返回 409，A 的批次保留', async t => {
  const a = await start(t);
  const previewA = await a.preview([dish('甲菜', 11)]);
  const previewB = await a.preview([dish('乙菜', 12)]);
  const batchA = await a.commit(previewA, 'key-a');
  const conflict = await a.commitResponse(previewB, 'key-b', 409);
  assert.equal(conflict.payload.code, 'revision_conflict');
  assert.deepEqual(
    a.store().menu.batches.map(batch => batch.id),
    [batchA.batchId],
    'B 未生成批次',
  );
  assert.equal((await a.list()).items.length, 1, 'A 的待核验记录完整保留');
  assert.equal((await a.api('/api/admin/menu-imports/' + batchA.batchId, { cookie: a.admin })).payload.state, 'pending');
});

test('保存失败时业务与审计一起回滚，重启后没有半批数据', async t => {
  const a = await start(t);
  const preview = await a.preview([dish('故障菜', 14)]);
  a.failSave();
  const failed = await a.commitResponse(preview, 'fail-key', 500);
  assert.equal(failed.payload.code, 'server_error');
  const snapshot = a.store();
  assert.deepEqual(snapshot.menu.batches, [], '失败不落批次');
  assert.deepEqual(snapshot.menu.reviews, [], '失败不落待核验记录');
  assert.deepEqual(committedAudits(a), [], '失败不落审计');

  await a.restart();
  assert.deepEqual(a.store().menu.batches, [], '重启读回仍无批次');
  assert.equal((await a.api('/api/admin/menu-imports/missing', { cookie: a.admin, status: 404 })).payload.code, 'not_found');
  assert.equal((await a.catalog()).reasonCode, 'catalog_empty', '正式目录未受影响');
});

test('同一幂等键可在故障恢复后复用，成功后重启仍可按批次查回', async t => {
  const a = await start(t);
  const preview = await a.preview([dish('恢复菜', 15)]);
  a.failSave();
  await a.commitResponse(preview, 'retry-key', 500);
  a.heal();
  const created = await a.commit(preview, 'retry-key');
  assert.equal(created.state, 'pending');

  await a.restart();
  const batch = (await a.api('/api/admin/menu-imports/' + created.batchId, { cookie: a.admin })).payload;
  assert.equal(batch.batchId, created.batchId);
  assert.deepEqual(batch.counts, { created: 1, updated: 0, unchanged: 0 });
  assert.equal(batch.reviewSummary.pending, 1);
  assert.equal(committedAudits(a).length, 1, '重启后审计仍是一次');
  assert.equal((await a.catalog()).reasonCode, 'catalog_empty', '待核验不会进入正式目录');
  assert.equal((await a.list()).items.length, 1, '待核验记录在重启后仍可查');
});
