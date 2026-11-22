// 探针 P1：菜单证据与本机目录（#36）
// 真实 JSON 文件 + 独立子进程重启，验证堂食价、来源、核验时间能否原样回读。
// 运行：node docs/spike/menu-storage-probe/probe.mjs
import { mkdtemp, readFile, writeFile, copyFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import maps from '../../../src/mock/maps.json' with { type: 'json' };
import { normalizeStore, loadStore, persistStore } from '../../../server/storage.js';
import { formalMenu } from '../../../server/menu.js';
import { createMenuRecommender } from '../../../server/menu-selection.js';

const campus = 'shnu-fengxian';
const mode = process.argv[2];
const file = process.argv[3];
const seedsPath = process.argv[4] || fileURLToPath(new URL('../../../src/mock/maps.json', import.meta.url));

const summary = store => formalMenu(store).map(row => ({
  dishId: row.dishId, name: row.name, spec: row.spec,
  priceFen: row.priceFen, priceChannel: row.priceChannel,
  source: row.source, sourceType: row.sourceType, checkedAt: row.checkedAt,
  supplyStatus: row.supplyStatus, dataStatus: row.dataStatus,
}));

// 子进程模式：只做「重启后读取」，模拟新进程冷启动
if (mode === 'read') {
  const store = await loadStore(file, seedsPath);
  process.stdout.write(JSON.stringify({ rows: summary(store), revision: store.menu.catalogRevision }));
  process.exit(0);
}

const root = await mkdtemp(join(tmpdir(), 'chisha-p1-'));
const dataFile = join(root, 'chisha.json');
const backup = join(root, 'chisha.backup.json');
const rows = [];
const check = (id, expected, actual) => rows.push({ id, expected, actual, ok: JSON.stringify(expected) === JSON.stringify(actual) });

function baseStore(priceFen) {
  const store = normalizeStore(undefined, maps);
  const place = store.maps[campus].places.find(item => item.kind === 'canteen');
  if (!place.floors.length) place.floors.push({ number: 1, label: '一楼', windows: [] });
  const floor = place.floors[0];
  store.stalls.push({ id: 'stall-probe', campusId: campus, name: '探针窗口', windowNumber: 'P-01', canteenId: place.id });
  floor.windows.push({ stallId: 'stall-probe' });
  store.menu.published = {
    'dish-a': {
      dishId: 'dish-a', parentDishId: 'dish-a', name: '番茄炒蛋盖饭', spec: '大份',
      priceFen, source: '紫藤苑二楼窗口价目牌', checkedAt: '2026-11-22T04:00:00Z',
      supplyStatus: 'unknown', mealTypes: ['lunch'], stallId: 'stall-probe', active: true, reviewId: 'rev-a',
    },
    'dish-pending': {
      dishId: 'dish-pending', parentDishId: 'dish-pending', name: '待核验样例', spec: '小份',
      priceFen: 800, source: '窗口价目牌', checkedAt: '2026-11-22T04:00:00Z',
      supplyStatus: 'available', mealTypes: ['lunch'], stallId: 'stall-probe', active: false, reviewId: 'rev-p',
    },
  };
  store.menu.catalogRevision = 7;
  return store;
}

const readChild = () => JSON.parse(spawnSync(process.execPath, [process.argv[1], 'read', dataFile, seedsPath], { encoding: 'utf8' }).stdout);

// P1-1 写入 V1，退出进程后由子进程重启读取
const v1 = baseStore(1600);
await persistStore(dataFile, v1);
await copyFile(dataFile, backup);
const restarted = readChild();
check('P1-1 回读行数（待核验被排除）', 1, restarted.rows.length);
check('P1-1 堂食价与渠道', [1600, 'dine_in'], [restarted.rows[0]?.priceFen, restarted.rows[0]?.priceChannel]);
check('P1-1 来源与来源类型', ['紫藤苑二楼窗口价目牌', 'onsite_menu'], [restarted.rows[0]?.source, restarted.rows[0]?.sourceType]);
check('P1-1 核验时间', '2026-11-22T04:00:00Z', restarted.rows[0]?.checkedAt);
check('P1-1 供应未知原样保留', 'unknown', restarted.rows[0]?.supplyStatus);
check('P1-1 数据版本', 7, restarted.revision);

// P1-2 规则演练：1500 与 1600
const recommend = createMenuRecommender({});
const run = (store, budgetMaxFen) => recommend(
  { campusId: campus, mealType: 'lunch', budgetMaxFen, tasteConstraints: [], dietaryConstraints: [] },
  () => store, null,
);
const low = await run(v1, 1500);
const exact = await run(v1, 1600);
check('P1-2 预算 1500', ['empty', 'over_budget', 0], [low.result.status, low.result.reasonCode, low.result.candidates.length]);
check('P1-2 预算 1600 入选', ['matched', null, 1600], [exact.result.status, exact.result.reasonCode, exact.result.candidates[0]?.price.amountFen]);
check('P1-2 快照带来源与渠道', ['紫藤苑二楼窗口价目牌', 'dine_in'], [exact.result.candidates[0]?.price.source, exact.result.candidates[0]?.price.channel]);

// P1-3 数据模型能否表达外卖价：写入 takeaway 渠道会被忽略
const probe = baseStore(1600);
probe.menu.published['dish-a'].priceChannel = 'takeaway';
const takeawayAttempt = formalMenu(probe)[0];
check('P1-3 写 takeaway 仍回读 dine_in（模型无渠道字段）', 'dine_in', takeawayAttempt?.priceChannel);
const noPrice = baseStore(null);
check('P1-3 无可比较价 -> no_match', 'no_match', (await run(noPrice, 1600)).result.reasonCode);

// P1-4 V1 请求已捕获后切 V2，各请求版本自洽
const v2 = baseStore(1000);
const first = await run(v1, 1600);
const second = await run(v2, 1600);
check('P1-4 旧请求仍用 V1 金额', 1600, first.result.candidates[0]?.price.amountFen);
check('P1-4 新请求用 V2 金额', 1000, second.result.candidates[0]?.price.amountFen);
check('P1-4 两次请求各自版本完整', true, first.result.candidates.length === 1 && second.result.candidates.length === 1);

// P1-5 截断 JSON 后失败，恢复副本后可用
const raw = await readFile(dataFile, 'utf8');
await writeFile(dataFile, raw.slice(0, Math.floor(raw.length / 2)), 'utf8');
let broken = 'readable';
try { await loadStore(dataFile, seedsPath); } catch { broken = 'load_failed'; }
check('P1-5 截断后读取失败（不伪装空目录）', 'load_failed', broken);
await copyFile(backup, dataFile);
const recovered = readChild();
check('P1-5 恢复副本后回读原金额', 1600, recovered.rows[0]?.priceFen);

const failed = rows.filter(row => !row.ok);
process.stdout.write(JSON.stringify({ root, failed: failed.length, rows }, null, 2) + '\n');
process.exit(failed.length ? 1 : 0);
