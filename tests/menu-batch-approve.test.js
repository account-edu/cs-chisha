import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dish, importPath, start } from './mvp2-harness.js';

test('admin batch approval publishes only the selected pending batch as available', async (t) => {
  const app = await start(t);
  const preview = await app.preview([dish('首批甲', 12, '未知'), dish('首批乙', 15, '未知')]);
  const first = await app.commit(preview, 'first');
  const otherPreview = await app.preview([dish('第二批', 20, '未知')]);
  await app.commit(otherPreview, 'second');
  const path = importPath + first.batchId;
  const { payload: snapshot } = await app.api(path, { cookie: app.admin });
  const body = { baseRevision: snapshot.baseRevision, expectedPending: 2, reason: '本批按用户确认正常供应' };
  await app.api(path + '/approve', { body, status: 401 });
  await app.api(path + '/approve', { body: { ...body, baseRevision: 'stale' }, cookie: app.admin, status: 409 });
  await app.api(path + '/approve', { body: { ...body, expectedPending: 1 }, cookie: app.admin, status: 409 });
  assert.equal((await app.catalog()).items.length, 0);
  const result = await app.api(path + '/approve', { body, cookie: app.admin });
  assert.deepEqual(result.payload.reviewSummary, { pending: 0, approved: 2, rejected: 0, archived: 0 });
  const { items } = await app.catalog();
  assert.deepEqual(items.map(item => item.name).sort(), ['首批乙', '首批甲']);
  assert(items.every(item => item.supplyStatus === 'available'));
  assert.equal((await app.list()).items.length, 1);
  await app.api(path + '/approve', { body, cookie: app.admin, status: 409 });
});
