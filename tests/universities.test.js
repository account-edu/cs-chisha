import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplication } from '../server/app.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const env = { ADMIN_USERNAME: 'test-admin', ADMIN_PASSWORD: 'test-only-admin-secret' };

async function startTestApp(t) {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'chisha-univ-'));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const server = await createApplication({ root, env, dataDir });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  function client() {
    const jar = new Map();
    return async (route, method = 'GET', body) => {
      const response = await fetch(base + route, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      for (const cookie of response.headers.getSetCookie()) {
        const [key, value] = cookie.split(';')[0].split('=');
        jar.set(key, value);
      }
      return { status: response.status, body: await response.json() };
    };
  }

  return { dataDir, client };
}

test('admin can create universities and campuses belonging to them with persistence', async (t) => {
  const { dataDir, client } = await startTestApp(t);
  const guest = client();
  const admin = client();

  const initial = await guest('/api/universities');
  assert.equal(initial.status, 200);
  assert.equal(initial.body[0].id, 'shnu');
  assert.equal(initial.body[0].campuses[0].id, 'shnu-fengxian');

  // Unauthorized writes rejected
  assert.equal((await guest('/api/admin/universities', 'POST', { name: '复旦大学' })).status, 401);
  assert.equal((await guest('/api/admin/universities/shnu/campuses', 'POST', { name: '徐汇校区' })).status, 401);

  assert.equal((await admin('/api/admin/login', 'POST', { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD })).status, 200);

  // Create university
  const createdUniv = await admin('/api/admin/universities', 'POST', { name: '复旦大学', shortName: '复旦', city: '上海' });
  assert.equal(createdUniv.status, 201);
  assert.equal(createdUniv.body.name, '复旦大学');
  assert.deepEqual(createdUniv.body.campuses, []);

  // Duplicate university rejected
  assert.equal((await admin('/api/admin/universities', 'POST', { name: '复旦大学' })).status, 409);

  // Campus requires valid parent university
  assert.equal((await admin('/api/admin/universities/nonexistent/campuses', 'POST', { name: '测试校区' })).status, 404);

  // Create campus under university
  const createdCampus = await admin(`/api/admin/universities/${createdUniv.body.id}/campuses`, 'POST', { name: '邯郸校区' });
  assert.equal(createdCampus.status, 201);
  assert.equal(createdCampus.body.universityId, createdUniv.body.id);
  assert.equal(createdCampus.body.campus.name, '邯郸校区');

  // Duplicate campus under same university rejected
  assert.equal((await admin(`/api/admin/universities/${createdUniv.body.id}/campuses`, 'POST', { name: '邯郸校区' })).status, 409);

  // Registered campus stalls & reviews succeed with empty list; unregistered remains 404
  assert.deepEqual((await guest(`/api/campuses/${createdCampus.body.campus.id}/stalls`)).body, []);
  assert.deepEqual((await guest(`/api/reviews?campusId=${createdCampus.body.campus.id}`)).body, []);
  assert.equal((await guest('/api/campuses/shnu-xuhui/stalls')).status, 404);

  // Protect defaults
  assert.equal((await admin('/api/admin/universities/shnu', 'DELETE')).status, 400);
  assert.equal((await admin('/api/admin/universities/shnu/campuses/shnu-fengxian', 'DELETE')).status, 400);

  // Verify persistence across new application instance on same dataDir
  const reloadedServer = await createApplication({ root, env, dataDir });
  await new Promise((resolve) => reloadedServer.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => reloadedServer.close(resolve)));
  const reloadedRes = await fetch(`http://127.0.0.1:${reloadedServer.address().port}/api/universities`);
  const reloadedList = await reloadedRes.json();
  const fudan = reloadedList.find((item) => item.name === '复旦大学');
  assert.ok(fudan);
  assert.equal(fudan.campuses[0].name, '邯郸校区');

  // Delete campus and university
  assert.equal((await admin(`/api/admin/universities/${createdUniv.body.id}/campuses/${createdCampus.body.campus.id}`, 'DELETE')).status, 200);
  assert.equal((await admin(`/api/admin/universities/${createdUniv.body.id}`, 'DELETE')).status, 200);
});
