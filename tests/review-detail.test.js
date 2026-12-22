import assert from 'node:assert/strict';
import { test } from 'node:test';
import { start } from './mvp2-harness.js';

async function makeUser(app, studentId, inviteCode) {
  await app.api('/api/auth/register', {
    body: { name: '测试同学', studentId, password: 'test-password-110', inviteCode },
    status: 201,
  });
  const login = await app.api('/api/auth/login', { body: { studentId, password: 'test-password-110' }, status: 200 });
  return login.cookie;
}

const reviewBody = (stallId, content) => ({
  stallId, rating: 5, tasteScore: 5, portionScore: 5, valueScore: 5, content, photos: [],
});

test('公开评价详情接口返回活动评价，已删除评价返回 404', async t => {
  const app = await start(t);
  const stall = app.store().stalls.find(item => item.name === '测试窗口');
  assert.ok(stall, '夹具应创建测试窗口');
  const invites = await app.api('/api/admin/invites', {
    method: 'POST', body: { count: 2, prefix: 'REV' }, cookie: app.admin, status: 201,
  });
  const user1 = await makeUser(app, '20261101', invites.payload[0].code);
  const user2 = await makeUser(app, '20261102', invites.payload[1].code);

  const created = await app.api('/api/reviews', { method: 'POST', body: reviewBody(stall.id, '活动评价正文'), cookie: user1, status: 201 });
  const deleted = await app.api('/api/reviews', { method: 'POST', body: reviewBody(stall.id, '已删除评价正文'), cookie: user2, status: 201 });
  await app.api('/api/reviews/' + deleted.payload.id, { method: 'DELETE', cookie: user2, status: 200 });

  const ok = await app.api('/api/reviews/' + created.payload.id);
  assert.equal(ok.status, 200);
  assert.equal(ok.payload.id, created.payload.id);
  assert.equal(ok.payload.content, '活动评价正文');
  assert.equal(ok.payload.upvotes, 0);
  assert.equal('votes' in ok.payload, false);

  await app.api('/api/reviews/' + deleted.payload.id, { status: 404 });
  await app.api('/api/reviews/review-missing', { status: 404 });
});
