// 启动与重启持久化探针（#56）
// 用真实 server/index.js 进程 + 临时数据目录，验证：健康检查、空目录、
// 导入→待核验（不公开）→核验→正式目录、进程重启后数据与批次仍在。
// 运行：node docs/test/startup-probe.mjs
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { workbook } from '../../tests/menu-fixtures.js';
import { dish } from '../../tests/mvp2-harness.js';

const repo = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const probe = createServer().listen(randomInt(49152, 60000), '127.0.0.1');
await once(probe, 'listening');
const port = probe.address().port;
await new Promise(resolvePort => probe.close(resolvePort));
const base = 'http://127.0.0.1:' + port;
const admin = { username: 'probe-admin', password: 'probe-local-pw-9f2c' };
const rows = [];

const check = (id, expected, actual) => rows.push({ id, expected, actual, ok: JSON.stringify(expected) === JSON.stringify(actual) });

const dataDir = await mkdtemp(join(tmpdir(), 'chisha-56-'));
const env = {
  ...process.env,
  API_PORT: String(port),
  HOST: '127.0.0.1',
  CHISHA_DATA_DIR: join(dataDir, 'data'),
  ADMIN_USERNAME: admin.username,
  ADMIN_PASSWORD: admin.password,
  ADMIN_SECONDARY_USERNAME: '',
  ADMIN_SECONDARY_PASSWORD: '',
  DEEPSEEK_API_KEY: '',
  NODE_ENV: 'test',
};

let child = null;
let log = '';
async function boot() {
  log = '';
  child = spawn(process.execPath, ['server/index.js'], { cwd: repo, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', chunk => { log += chunk; });
  child.stderr.on('data', chunk => { log += chunk; });
  const deadline = Date.now() + 15000;
  while (child.exitCode === null && child.signalCode === null && Date.now() < deadline) {
    try {
      if (!log.includes(base)) {
        await new Promise(done => setTimeout(done, 100));
        continue;
      }
      const response = await fetch(base + '/api/health', { signal: AbortSignal.timeout(1000) });
      if (response.ok) return await response.json();
    } catch { /* 服务未就绪 */ }
    await new Promise(done => setTimeout(done, 200));
  }
  throw new Error('启动超时：' + log);
}
async function stop() {
  if (!child) return;
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  child = null;
}

let adminCookie = '';
async function api(path, { method = 'GET', body, headers = {}, status = 200, auth = false } = {}) {
  const form = body instanceof FormData;
  const response = await fetch(base + path, {
    method,
    headers: { ...(auth && adminCookie && { Cookie: adminCookie }), ...(body && !form && { 'Content-Type': 'application/json' }), ...headers },
    body: body && (form ? body : JSON.stringify(body)),
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;
  if (response.status !== status) throw new Error(path + ' 期望 ' + status + '，实际 ' + response.status + '：' + text.slice(0, 300));
  return payload;
}
async function login() {
  const response = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(admin),
  });
  if (!response.ok) throw new Error('管理员登录失败：' + response.status);
  const raw = response.headers.getSetCookie?.() ?? [];
  adminCookie = raw.map(line => line.split(';')[0]).find(line => line.startsWith('chisha_admin_session=')) ?? raw[0]?.split(';')[0] ?? '';
  if (!adminCookie) throw new Error('登录未返回会话 Cookie');
}

try {
  // BOOT-01 空目录启动
  const health = await boot();
  check('BOOT-01 健康检查', [true, 'shnu-fengxian'], [health.ok, health.campus]);
  check('BOOT-01 启动日志含端口', true, log.includes('http://127.0.0.1:' + port));
  const emptyCatalog = await api('/api/catalog?campusId=shnu-fengxian');
  check('BOOT-01 空正式目录', { items: 0, reasonCode: 'catalog_empty' }, { items: emptyCatalog.items.length, reasonCode: emptyCatalog.reasonCode });

  // 登录 + 建窗口 + 导入
  await login();
  await api('/api/admin/stalls', { method: 'POST', status: 201, auth: true, body: { placeId: 'canteen-ziteng', floorNumber: 1, stall: { name: '测试窗口', windowNumber: '01' } } });
  const form = new FormData();
  form.set('schemaVersion', 'menu.simple.v1');
  form.set('file', new Blob([workbook([
    dish('番茄炒蛋盖饭', 16, '有供应', '窗口价目牌', '大份', null),
    dish('青菜豆腐汤', 5, '有供应', '窗口价目牌', '小份', null),
  ])]), 'probe.xlsx');
  const preview = await api('/api/admin/menu-imports/preview', { method: 'POST', auth: true, body: form });
  const batch = await api('/api/admin/menu-imports/' + preview.previewId + '/commit', {
    method: 'POST', status: 201, auth: true, body: { baseRevision: preview.baseRevision }, headers: { 'Idempotency-Key': preview.previewId },
  });
  check('导入批次状态 pending', 'pending', batch.state);

  // 待核验不公开
  const beforeReview = await api('/api/catalog?campusId=shnu-fengxian');
  check('待核验不进入正式目录', 0, beforeReview.items.length);

  // 核验通过
  const list = await api('/api/admin/menu-reviews?limit=100', { auth: true });
  const mine = list.items.filter(item => item.batchId === batch.batchId);
  for (const item of mine) {
    await api('/api/admin/menu-reviews/dish/' + item.id + '/decisions', {
      method: 'POST', auth: true, body: { revision: item.revision, decision: 'approve', reason: null },
    });
  }
  const published = await api('/api/catalog?campusId=shnu-fengxian');
  const first = published.items.find(item => item.name === '番茄炒蛋盖饭');
  check('核验后进入正式目录', 2, published.items.length);
  check('堂食价与来源', [1600, '窗口价目牌', 'dine_in'], [first?.priceFen ?? first?.price?.amountFen, first?.source ?? first?.price?.source, first?.priceChannel ?? first?.price?.channel]);
  const revisionBefore = published.catalogRevision;
  const batchInfoBefore = await api('/api/admin/menu-imports/' + batch.batchId, { auth: true });

  // 重启：关闭进程后重新启动，读取同一数据目录
  await stop();
  await boot();
  // 会话保存在内存，重启后需重新登录；数据与批次不受影响
  const expiredSession = await api('/api/admin/session', { auth: true });
  check('重启后旧管理员会话失效', false, expiredSession.authenticated);
  await login();
  check('重启后可重新登录', true, (await api('/api/admin/session', { auth: true })).authenticated);
  const afterRestart = await api('/api/catalog?campusId=shnu-fengxian');
  const again = afterRestart.items.find(item => item.name === '番茄炒蛋盖饭');
  check('重启后条目数保留', published.items.length, afterRestart.items.length);
  check('重启后价格/来源/核验时间一致', [first.priceFen ?? first.price?.amountFen, first.source ?? first.price?.source, first.checkedAt ?? first.price?.checkedAt],
    [again?.priceFen ?? again?.price?.amountFen, again?.source ?? again?.price?.source, again?.checkedAt ?? again?.price?.checkedAt]);
  check('重启后目录版本保留', revisionBefore, afterRestart.catalogRevision);
  const batchInfoAfter = await api('/api/admin/menu-imports/' + batch.batchId, { auth: true });
  check('重启后批次记录仍可查', [batch.batchId, JSON.stringify(batchInfoBefore.counts)],
    [batchInfoAfter.batchId, JSON.stringify(batchInfoAfter.counts)]);
  const persisted = JSON.parse(await readFile(join(dataDir, 'data', 'chisha.json'), 'utf8'));
  check('重启后审核审计仍在持久文件中', mine.length,
    persisted.audit.filter(entry => entry.type === 'menu_review_decided' && entry.batchId === batch.batchId).length);

  // 无 AI 配置时推荐仍走规则
  const rec = await api('/api/mvp2/recommendations', {
    method: 'POST',
    body: { campusId: 'shnu-fengxian', mealType: 'lunch', budgetMaxFen: 1500, tasteConstraints: [], dietaryConstraints: [] },
  });
  check('无 AI 配置时规则选餐可用（5 元菜品入选）', ['matched', null, 500],
    [rec.result.status, rec.result.reasonCode, rec.result.candidates[0]?.price.amountFen]);
} finally {
  await stop();
  await rm(dataDir, { recursive: true, force: true });
}

const failed = rows.filter(row => !row.ok);
process.stdout.write(JSON.stringify({ failed: failed.length, rows }, null, 2) + '\n');
process.exit(failed.length ? 1 : 0);
