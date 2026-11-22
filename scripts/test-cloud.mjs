import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { menuForm } from '../tests/menu-fixtures.js';

const tempRoot = path.resolve(tmpdir());
const state = await mkdtemp(path.join(tempRoot, 'chisha-cloud-check-'));
const portProbe = createServer().listen(0, '127.0.0.1');
await once(portProbe, 'listening');
const port = portProbe.address().port;
await new Promise(resolve => portProbe.close(resolve));
const base = 'http://127.0.0.1:' + port;
const username = 'cloud-test-admin';
const password = 'cloud-test-only-admin-secret';
let worker;
let output = '';
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jvsoAAAAASUVORK5CYII=';

async function start() {
  output = '';
  worker = spawn(process.execPath, [
    'node_modules/wrangler/bin/wrangler.js', 'dev', 'tests/fixtures/cloud-worker.js',
    '--port', String(port), '--ip', '127.0.0.1',
    '--persist-to', state, '--var', 'ADMIN_USERNAME:' + username, '--var', 'ADMIN_PASSWORD:' + password,
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [worker.stdout, worker.stderr]) stream.on('data', chunk => { output += chunk; });
  for (let attempt = 0; attempt < 120 && worker.exitCode === null; attempt++) {
    const health = await fetch(base + '/api/health', { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (health?.ok) return;
    await sleep(250);
  }
  throw new Error('Worker did not start: ' + output);
}

async function stop() {
  if (!worker || worker.exitCode !== null || worker.signalCode !== null) return;
  const closed = once(worker, 'exit');
  worker.kill();
  await closed;
}

function request(route, { body, cookie, origin = base, headers = {} } = {}) {
  headers = { ...headers, Origin: origin };
  if (cookie) headers.Cookie = cookie;
  const form = body instanceof FormData;
  if (body && !form) headers['Content-Type'] = 'application/json';
  return fetch(base + route, { method: body ? 'POST' : 'GET', headers, body: body && (form ? body : JSON.stringify(body)) });
}

try {
  await start();
  const homepage = await request('/');
  assert.equal(homepage.status, 200);
  assert.match(await homepage.text(), /id="root"/);
  const secondBackend = await request('/api/test-second-backend');
  assert.equal(secondBackend.status, 200, await secondBackend.clone().text());
  assert.equal((await secondBackend.json()).ok, true);
  assert.equal((await request('/api/health')).status, 200);
  assert.equal((await request('/api/admin/stalls')).status, 401);
  assert.equal((await request('/api/admin/login', { origin: 'https://other.example', body: { username, password } })).status, 403);
  const login = await request('/api/admin/login', { body: { username, password } });
  assert.equal(login.status, 200, await login.clone().text());
  const setCookie = login.headers.get('set-cookie');
  assert.match(setCookie, /; Secure/);
  const cookie = setCookie.split(';')[0];
  const windowResponse = await request('/api/admin/stalls', {
    cookie, body: { placeId: 'canteen-ziteng', floorNumber: 1, stall: { name: 'Cloud test window', windowNumber: '01' } },
  });
  assert.equal(windowResponse.status, 201, await windowResponse.clone().text());
  const stall = await windowResponse.json();
  const imageResponse = await request('/api/admin/uploads', { cookie, body: { dataUrl: 'data:image/png;base64,' + png } });
  assert.equal(imageResponse.status, 201, await imageResponse.clone().text());
  const { url: imageUrl } = await imageResponse.json();
  const dishes = await Promise.all([15.5, 12].map(price => request('/api/admin/stalls/' + stall.id + '/dishes', {
    cookie, body: { name: 'Cloud test dish ' + price, price, imageUrl },
  })));
  for (const dish of dishes) assert.equal(dish.status, 201, await dish.clone().text());
  const imports = '/api/admin/menu-imports/';
  const menuReviews = '/api/admin/menu-reviews';
  const publicCatalog = '/api/catalog?campusId=shnu-fengxian';
  const previewResponse = await request(imports + 'preview', {
    cookie, body: menuForm([['紫藤苑食堂', stall.name, 'Cloud verified dish', '小份', 12.5, '有供应', '午餐', '窗口价目牌']]),
  });
  assert.equal(previewResponse.status, 200, await previewResponse.clone().text());
  const preview = await previewResponse.json();
  const commitPath = imports + preview.previewId + '/commit';
  const commitRequest = { cookie, headers: { 'Idempotency-Key': 'cloud-isolated' }, body: { baseRevision: preview.baseRevision } };
  const committed = await request(commitPath, commitRequest);
  assert.equal(committed.status, 201, await committed.clone().text());
  const { batchId } = await committed.json();
  assert.equal((await (await request(publicCatalog)).json()).reasonCode, 'catalog_empty');
  const list = await request(menuReviews, { cookie });
  assert.equal(list.status, 200, await list.clone().text());
  const [review] = (await list.json()).items;
  const approved = await request(menuReviews + '/dish/' + review.id + '/decisions', {
    cookie, body: { revision: review.revision, decision: 'approve' },
  });
  assert.equal(approved.status, 200, await approved.clone().text());
  await stop();
  await start();
  const session = await request('/api/admin/session', { cookie });
  assert.equal((await session.json()).username, username);
  const catalog = await request('/api/campuses/shnu-fengxian/stalls');
  assert.equal(catalog.status, 200, await catalog.clone().text());
  const saved = (await catalog.json()).find(item => item.id === stall.id);
  assert.deepEqual(saved?.dishes.map(dish => dish.price).sort((a, b) => a - b), [12, 15.5]);
  assert(saved.dishes.every(dish => dish.imageUrl === imageUrl));
  const replay = await request(commitPath, commitRequest);
  assert.equal(replay.status, 200, await replay.clone().text());
  assert.equal((await replay.json()).batchId, batchId);
  const formal = await request(publicCatalog);
  assert.equal(formal.status, 200, await formal.clone().text());
  assert.deepEqual((await formal.json()).items.map(item => [item.name, item.priceFen]), [['Cloud verified dish', 1250]]);
  const image = await request(imageUrl);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await image.arrayBuffer()).toString('base64'), png);
  console.log('Cloud runtime: multiple object instances, origin protection, upload, commit, approval, catalog and persisted sessions, menu and image verified.');
} catch (error) {
  if (!error.message.startsWith('Worker did not start:')) console.error(output);
  throw error;
} finally {
  await stop();
  if (path.dirname(state) === tempRoot && path.basename(state).startsWith('chisha-cloud-check-')) {
    await rm(state, { force: true, recursive: true, maxRetries: 8, retryDelay: 200 });
  }
}
