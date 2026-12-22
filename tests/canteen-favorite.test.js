import assert from 'node:assert/strict';
import { test } from 'node:test';
import { start } from './mvp2-harness.js';

async function makeUser(app, studentId, inviteCode) {
  await app.api('/api/auth/register', {
    body: { name: '收藏测试', studentId, password: 'test-password-112', inviteCode }, status: 201,
  });
  const login = await app.api('/api/auth/login', { body: { studentId, password: 'test-password-112' }, status: 200 });
  return login.cookie;
}

test('食堂收藏持久化到账号、可取消且跨账号隔离', async t => {
  const app = await start(t);
  const invites = await app.api('/api/admin/invites', {
    method: 'POST', body: { count: 2, prefix: 'CAF' }, cookie: app.admin, status: 201,
  });
  const user1 = await makeUser(app, '20261121', invites.payload[0].code);
  const user2 = await makeUser(app, '20261122', invites.payload[1].code);

  const initial = await app.api('/api/me/favorites', { cookie: user1 });
  assert.equal((initial.payload.canteenIds ?? []).length, 0, '默认不自动收藏任何食堂');

  const added = await app.api('/api/me/favorites', {
    method: 'PUT', body: { kind: 'canteen', id: 'canteen-ziteng', favorite: true }, cookie: user1, status: 200,
  });
  assert.deepEqual(added.payload.canteenIds, ['canteen-ziteng']);

  const relogin = await app.api('/api/auth/login', { body: { studentId: '20261121', password: 'test-password-112' }, status: 200 });
  const persisted = await app.api('/api/me/favorites', { cookie: relogin.cookie });
  assert.deepEqual(persisted.payload.canteenIds, ['canteen-ziteng']);

  const other = await app.api('/api/me/favorites', { cookie: user2 });
  assert.equal((other.payload.canteenIds ?? []).length, 0, '其他账号不可见');

  await app.api('/api/me/favorites', {
    method: 'PUT', body: { kind: 'canteen', id: 'canteen-does-not-exist', favorite: true }, cookie: user1, status: 404,
  });
  const removed = await app.api('/api/me/favorites', {
    method: 'PUT', body: { kind: 'canteen', id: 'canteen-ziteng', favorite: false }, cookie: user1, status: 200,
  });
  assert.deepEqual(removed.payload.canteenIds, []);
});
