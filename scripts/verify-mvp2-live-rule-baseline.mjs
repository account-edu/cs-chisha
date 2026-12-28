import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const site = 'https://chisha-campus-food.ruolinchen50.workers.dev';
const campusId = 'shnu-fengxian';
const campusQuery = '/api/catalog?campusId=' + campusId + '&limit=100';
const conditions = [
  ['全部食堂 18 元', { budgetMaxFen: 1800 }],
  ['金桂苑 18 元', { canteenId: 'canteen-jingui', budgetMaxFen: 1800 }],
  ['紫藤苑 15 元', { canteenId: 'canteen-ziteng', budgetMaxFen: 1500 }],
  ['金桂苑馄饨饺子 12 元', { canteenId: 'canteen-jingui', dishType: 'dumplings', budgetMaxFen: 1200 }],
  ['全部食堂 1 元', { budgetMaxFen: 100, expected: 'over_budget' }],
  ['紫藤苑硬性花生忌口', {
    canteenId: 'canteen-ziteng', budgetMaxFen: 1800, expected: 'evidence_insufficient',
    dietaryConstraints: [{ kind: 'exclude', code: 'peanut', label: '花生' }],
  }],
];
const tastes = [null, ['light', '清淡'], ['spicy', '香辣'], ['savory', '鲜香'], ['sweet', '酸甜']];

// Use the normal HTTPS URL and certificate, including when testing a known public address.
function request(route, body) {
  const args = ['-fsS', '--max-time', '15'];
  if (process.env.CHISHA_TEST_PROXY) args.push('--proxy', process.env.CHISHA_TEST_PROXY);
  if (process.env.CHISHA_TEST_ADDRESS) {
    const host = new URL(site).hostname;
    args.push('--connect-to', host + ':443:' + process.env.CHISHA_TEST_ADDRESS + ':443');
  }
  if (body) args.push('-H', 'Content-Type: application/json', '-H', 'Origin: ' + site, '--data-binary', '@-');
  const child = spawn(process.platform === 'win32' ? 'curl.exe' : 'curl', [...args, site + route], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const buffers = [];
    child.stdout.on('data', chunk => buffers.push(chunk));
    child.stderr.resume();
    child.on('error', reject);
    child.stdin.on('error', reject);
    child.on('close', code => {
      if (code) return reject(new Error('线上基线请求失败，curl 退出码 ' + code));
      try { resolve(JSON.parse(Buffer.concat(buffers))); } catch (error) { reject(error); }
    });
    child.stdin.end(body ? JSON.stringify(body) : undefined);
  });
}

const dishes = new Map();
let cursor = null;
let revision;
do {
  const page = await request(campusQuery + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
  revision ??= page.catalogRevision;
  assert.equal(page.catalogRevision, revision, '固定评测需使用同一目录版本');
  for (const item of page.items) dishes.set(item.specId, item);
  cursor = page.nextCursor;
} while (cursor);

console.log(JSON.stringify({
  revision, dishes: dishes.size,
  canteens: new Set([...dishes.values()].map(item => item.canteenId)).size,
  stalls: new Set([...dishes.values()].map(item => item.stallId)).size,
  mainDishes: [...dishes.values()].filter(item => item.tags.mealRole === 'main').length,
}));

const sourceFile = process.env.CHISHA_TEST_SOURCE_ROWS;
if (sourceFile) {
  const sourceRows = JSON.parse(await readFile(sourceFile, 'utf8'));
  const namesBySource = new Map(sourceRows.map(row => [row.source, row.name]));
  const eligible = [...dishes.values()].filter(item => item.tags.mealRole === 'main' &&
      namesBySource.get(item.source) === item.name && /麻辣|香辣|微辣|酸甜|清淡|甜口/.test(item.name))
    .sort((a, b) => a.specId.localeCompare(b.specId));
  const initial = ['canteen-jingui', 'canteen-ziteng'].flatMap(canteenId =>
    eligible.filter(item => item.canteenId === canteenId).slice(0, 5));
  assert.equal(initial.length, 10);
  const sample = [...initial, ...eligible.filter(item => !initial.includes(item))].slice(0, 20);
  assert.equal(sample.length, 20);
  const evidence = sample.map(item => ({
    specId: item.specId, name: item.name, stallName: item.stallName, source: item.source,
    cue: item.name.match(/麻辣|香辣|微辣|酸甜|清淡|甜口/)[0],
  }));
  console.log(JSON.stringify({ evidenceType: '菜名原文明确口味，与提交的转录行核对', items: evidence }));
}

for (const [label, { expected = null, ...condition }] of conditions) {
  const results = await Promise.all(tastes.map(async taste => {
    const tasteConstraints = taste ? [{ kind: 'prefer', code: taste[0], label: taste[1] }] : [];
    const result = await request('/api/mvp2/recommendations', {
      campusId, mealType: 'any', mainDishOnly: true, dietaryConstraints: [], ...condition, tasteConstraints, allowAI: false,
    });
    assert.equal(result.catalogRevision, revision);
    assert.equal(result.aiMode, 'rules');
    assert.equal(result.result.reasonCode, expected);
    const candidates = result.result.candidates;
    assert.equal(result.result.status, expected ? 'empty' : 'matched');
    assert(candidates.length <= 3);
    for (const candidate of candidates) {
      const row = dishes.get(candidate.specId);
      assert(row && row.tags.mealRole === 'main' && !candidate.isDemo);
      assert.equal(candidate.price.amountFen, row.priceFen);
      assert(candidate.price.amountFen <= condition.budgetMaxFen);
      if (condition.canteenId) assert.equal(row.canteenId, condition.canteenId);
      if (condition.dishType) assert.equal(row.tags.dishType, condition.dishType);
    }
    return [taste?.[1] || '无偏好', expected || candidates.map(item => item.specId)];
  }));
  console.log(JSON.stringify({ label, results }));
}
