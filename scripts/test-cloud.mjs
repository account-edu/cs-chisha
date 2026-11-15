import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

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
    'node_modules/wrangler/bin/wrangler.js', 'dev', '--port', String(port), '--ip', '127.0.0.1',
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

function request(route, { body, cookie, origin = base } = {}) {
  const headers = { Origin: origin };
  if (cookie) headers.Cookie = cookie;
  if (body) headers['Content-Type'] = 'application/json';
  return fetch(base + route, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
}

try {
  await start();
  const homepage = await request('/');
  assert.equal(homepage.status, 200);
  assert.match(await homepage.text(), /id="root"/);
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
  await stop();
  await start();
  const session = await request('/api/admin/session', { cookie });
  assert.equal((await session.json()).username, username);
  const catalog = await request('/api/campuses/shnu-fengxian/stalls');
  assert.equal(catalog.status, 200, await catalog.clone().text());
  const saved = (await catalog.json()).find(item => item.id === stall.id);
  assert.deepEqual(saved?.dishes.map(dish => dish.price).sort((a, b) => a - b), [12, 15.5]);
  assert(saved.dishes.every(dish => dish.imageUrl === imageUrl));
  const image = await request(imageUrl);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await image.arrayBuffer()).toString('base64'), png);
  console.log('Cloud runtime: homepage, admin login, origin protection, window and dish writes, and persisted sessions, menu and image verified.');
} catch (error) {
  if (!error.message.startsWith('Worker did not start:')) console.error(output);
  throw error;
} finally {
  await stop();
  if (path.dirname(state) === tempRoot && path.basename(state).startsWith('chisha-cloud-check-')) {
    await rm(state, { force: true, recursive: true, maxRetries: 8, retryDelay: 200 });
  }
}
