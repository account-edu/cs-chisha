// #44 隔离 DO 环境补充验证：并发同键、旧基线冲突与重启后的幂等回放。
// 与 tests/mvp2-import-recovery.test.js（JSON 存储）配套，覆盖同一批验收场景在 Worker/DO 持久化下的表现。
// 前置：先执行 `npm run build` 生成 dist（wrangler 需要 assets 目录）。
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
const state = await mkdtemp(path.join(tempRoot, 'chisha-cloud-recovery-'));
const portProbe = createServer().listen(0, '127.0.0.1');
await once(portProbe, 'listening');
const port = portProbe.address().port;
await new Promise(resolve => portProbe.close(resolve));
const base = 'http://127.0.0.1:' + port;
const username = 'cloud-recovery-admin';
const password = 'cloud-recovery-only-secret';
const imports = '/api/admin/menu-imports/';
const menuReviews = '/api/admin/menu-reviews';
const publicCatalog = '/api/catalog?campusId=shnu-fengxian';

let worker;
let output = '';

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

function request(route, { body, cookie, headers = {} } = {}) {
  const merged = { Origin: base, ...headers };
  if (cookie) merged.Cookie = cookie;
  const form = body instanceof FormData;
  if (body && !form) merged['Content-Type'] = 'application/json';
  return fetch(base + route, { method: body ? 'POST' : 'GET', headers: merged, body: body && (form ? body : JSON.stringify(body)) });
}

const row = (name, price) => ['紫藤苑食堂', 'Cloud recovery window', name, null, price, '有供应', '午餐', '窗口价目牌'];

try {
  await start();
  const login = await request('/api/admin/login', { body: { username, password } });
  assert.equal(login.status, 200, await login.clone().text());
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const created = await request('/api/admin/stalls', {
    cookie, body: { placeId: 'canteen-ziteng', floorNumber: 1, stall: { name: 'Cloud recovery window', windowNumber: '01' } },
  });
  assert.equal(created.status, 201, await created.clone().text());

  const previewA = await (await request(imports + 'preview', { cookie, body: menuForm([row('并发甲', 11), row('并发乙', 12)]) })).json();
  const previewB = await (await request(imports + 'preview', { cookie, body: menuForm([row('旧基线菜', 13)]) })).json();
  const commitPathA = imports + previewA.previewId + '/commit';
  const commitA = { cookie, headers: { 'Idempotency-Key': 'cloud-recovery-key' }, body: { baseRevision: previewA.baseRevision } };

  // 场景 1：并发同一幂等键
  const pair = await Promise.all([request(commitPathA, commitA), request(commitPathA, commitA)]);
  assert.deepEqual(pair.map(item => item.status).sort(), [200, 201], '一个新建、一个幂等回放');
  const [first, replayNow] = await Promise.all(pair.map(item => item.json()));
  assert.equal(first.batchId, replayNow.batchId, '并发请求得到同一批次');
  const batchPath = imports + first.batchId;
  const batch = await (await request(batchPath, { cookie })).json();
  assert.deepEqual(batch.counts, { created: 2, updated: 0, unchanged: 0 });
  assert.equal(batch.reviewSummary.pending, 2);
  assert.equal((await (await request(publicCatalog)).json()).reasonCode, 'catalog_empty', '待核验不进正式目录');

  // 场景 2：A 提交后 B 用旧基线确认
  const stale = await request(imports + previewB.previewId + '/commit', {
    cookie, headers: { 'Idempotency-Key': 'cloud-stale-key' }, body: { baseRevision: previewB.baseRevision },
  });
  assert.equal(stale.status, 409, await stale.clone().text());
  assert.equal((await stale.json()).code, 'revision_conflict');

  // 场景 3：进程重启后原键回放
  await stop();
  await start();
  const replay = await request(commitPathA, commitA);
  assert.equal(replay.status, 200, await replay.clone().text());
  assert.equal((await replay.json()).batchId, first.batchId, '重启后仍能按原键恢复原批次');
  const afterRestart = await (await request(batchPath, { cookie })).json();
  assert.equal(afterRestart.reviewSummary.pending, 2, '待核验记录随 DO 持久化保留');

  console.log('Cloud recovery: concurrent idempotency, stale revision 409 and restart replay verified. ' +
    '注：Worker 沙箱内无法注入存储写失败，写失败回滚已由 JSON 存储用例覆盖。');
} catch (error) {
  if (!error.message.startsWith('Worker did not start:')) console.error(output);
  throw error;
} finally {
  await stop();
  if (path.dirname(state) === tempRoot && path.basename(state).startsWith('chisha-cloud-recovery-')) {
    await rm(state, { force: true, recursive: true, maxRetries: 8, retryDelay: 200 });
  }
}
