// #51 [MVP2] 测试规则选餐边界
// 覆盖 spec/mvp2/module-02-selection.md 与 module-catalog-selection-result.md 的 M02 条款：
// 预算端点与 1 分边界、只比较堂食常规价、空原因优先级、忌口证据、供应状态、稳定排序与只读性。
//
// fixture 表（每行一条，价格单位为元，落库后按分断言）
// | 名称 | 堂食价 | 供应 | 来源 | 规格 | 餐次 | 用途 |
// |------|--------|------|------|------|------|------|
// | 小份套餐 | 15.00 | 有供应 | 窗口价目牌 | 小份 | 午餐 | 正常入选 |
// | 大份套餐 | 15.00 | 有供应 | 窗口价目牌 | 大份 | 午餐 | 与上者同价，验证 ID 次序 |
// | 已售罄饭 | 8.00 | 售罄 | 窗口价目牌 | null | 午餐 | 可定价但不可选 |
// | 停售面 | 9.00 | 停售 | 窗口价目牌 | null | 午餐 | 同上 |
// | 未知供应汤 | 10.00 | 未知 | 窗口价目牌 | null | 午餐 | 供应未知仍可入选并标注 unknown |
// | 未知价格菜 | 空 | 有供应 | 窗口价目牌 | null | 午餐 | 无可比较价 |
// | 晚餐菜 | 12.00 | 有供应 | 窗口价目牌 | null | 晚餐 | 餐次不匹配 → no_match |
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dish, start } from './mvp2-harness.js';

const money = candidates => candidates.map(item => item.price.amountFen);
const ids = candidates => candidates.map(item => item.specId);

test('预算端点、1 分边界与非法预算', async t => {
  const a = await start(t);
  await a.publish([dish('十五元套餐', 15)]);
  assert.deepEqual(money((await a.select()).result.candidates), [1500], '1500 分预算等于价格，可入选');
  assert.deepEqual(money((await a.select({ budgetMaxFen: 1501 })).result.candidates), [1500]);
  const over = await a.select({ budgetMaxFen: 1499 });
  assert.equal(over.result.status, 'empty');
  assert.equal(over.result.reasonCode, 'over_budget');
  assert.deepEqual(over.result.candidates, []);

  // 端点 100 / 20000 合法；99 / 20001 / 非整数分拒绝
  assert.equal((await a.select({ budgetMaxFen: 100 })).result.reasonCode, 'over_budget');
  assert.equal((await a.select({ budgetMaxFen: 20000 })).result.status, 'matched');
  for (const budgetMaxFen of [99, 20001, 1500.5, -1]) {
    const bad = await a.select({ budgetMaxFen }, null, 400);
    assert.equal(bad.code, 'invalid_condition');
    assert.deepEqual(bad.details, [{ field: 'budgetMaxFen', reason: 'out_of_range' }]);
  }
});

test('堂食 1501 分对 1500 分预算返回 empty/over_budget（验收 #1）', async t => {
  const a = await start(t);
  await a.publish([dish('十六元盖饭', '15.01')]);
  const response = await a.select();
  assert.equal(response.result.status, 'empty');
  assert.equal(response.result.reasonCode, 'over_budget');
  assert.deepEqual(response.result.candidates, []);
});

test('单表只记录堂食价，16 元对 15 元预算返回超预算', async t => {
  const a = await start(t);
  // 工作簿只有「堂食价（元）」一列：写入 16.00 的菜，预算 1500 分必须判超预算。
  await a.publish([dish('堂食饭', 16)]);
  assert.equal((await a.select()).result.reasonCode, 'over_budget');
  const [candidate] = (await a.select({ budgetMaxFen: 1600 })).result.candidates;
  assert.equal(candidate.price.channel, 'dine_in', '只有堂食渠道进入快照');
  assert.equal(candidate.price.amountFen, 1600);
});

test('简版导入拦截重复规格，未知堂食价不参与比较', async t => {
  const a = await start(t);
  // 同一窗口、同菜名、同规格的第二次报价在导入预览即被拒，无法形成同一快照内的两条冲突价。
  const conflict = await a.preview([dish('黄焖鸡', 15), dish('黄焖鸡', 16)], 422);
  assert.equal(conflict.code, 'invalid_rows');
  assert.deepEqual(
    conflict.errors.map(({ row, column, code }) => [row, column, code]),
    [[3, '菜名', 'duplicate_dish']],
  );
  assert.equal(a.store().menu.reviews.length, 0, '被拒的冲突报价不落库');

  // 未知价（E 列留空）可以保存待核验并发布，但不参与预算比较：只剩它时是 no_match。
  const unknown = await a.publish([dish('未知价菜', null)]);
  assert.equal(unknown.length, 1);
  assert.equal((await a.select()).result.reasonCode, 'no_match');
});

test('四个合格规格价格并列时按价格与规格 ID 稳定排序（验收 #3）', async t => {
  const a = await start(t);
  const rows = await a.publish([
    dish('并列甲', 12, '有供应', '窗口价目牌', 'A'),
    dish('并列乙', 12, '有供应', '窗口价目牌', 'B'),
    dish('并列丙', 11, '有供应', '窗口价目牌', 'C'),
    dish('并列丁', 13, '有供应', '窗口价目牌', 'D'),
  ]);
  const first = await a.select();
  const second = await a.select();
  assert.deepEqual(money(first.result.candidates), [1100, 1200, 1200], '价格升序且只取前三');
  assert.deepEqual(ids(first.result.candidates), ids(second.result.candidates), '同一快照重复请求顺序一致');
  assert.equal(new Set(ids(first.result.candidates)).size, 3, 'specId 唯一');

  const samePrice = first.result.candidates.filter(item => item.price.amountFen === 1200);
  assert.deepEqual(ids(samePrice), [...ids(samePrice)].sort(), '同价按规格 ID 代码点升序');
  assert.ok(samePrice.every(item => rows.some(row => row.dishId === item.specId)), '快照 ID 来自已发布记录');

  // 菜名没有口味提示时，仍按堂食价和 ID 稳定排序。
  const withTaste = await a.select({ tasteConstraints: [{ kind: 'prefer', code: 'spicy', label: '辣' }] });
  assert.deepEqual(ids(withTaste.result.candidates), ids(first.result.candidates));
});

test('正式目录与选餐共享标签，未标餐次仅在不限时入选', async t => {
  const a = await start(t);
  await a.publish([
    dish('麻辣花生鸡丁', 13, '有供应', '窗口价目牌', null, null, null),
    dish('清淡鱼香茄子（免香菜）', 9),
    dish('猪肉饭', 8),
  ]);

  const [hot] = (await a.catalog('&heat=spicy')).items;
  assert.equal(hot.name, '麻辣花生鸡丁');
  assert.deepEqual(hot.mealTypes, []);
  assert.deepEqual(hot.tags.mentionedIngredients, ['peanut', 'chicken']);
  assert.equal(hot.tags.ingredientList, 'unknown');
  assert.equal(hot.tags.crossContact, 'unknown');
  const [light] = (await a.catalog('&heat=mild')).items;
  assert.deepEqual(light.tags.mentionedIngredients, [], '鱼香与免香菜不计入配料提示');
  assert.equal((await a.catalog('&heat=unknown')).items[0].name, '猪肉饭');
  assert.equal((await a.catalog('&heat=invalid', 400)).code, 'invalid_condition');

  assert.equal((await a.select({ heat: 'spicy' })).result.reasonCode, 'no_match');
  const [candidate] = (await a.select({ mealType: 'any', heat: 'spicy' })).result.candidates;
  assert.deepEqual(candidate.tags, hot.tags);
  assert.equal(candidate.stallId, hot.stallId);
  const preferred = await a.select({
    mealType: 'any', tasteConstraints: [{ kind: 'prefer', code: 'spicy', label: '香辣' }],
  });
  assert.deepEqual(money(preferred.result.candidates), [1300, 800, 900]);
  const restricted = await a.select({
    mealType: 'any', heat: 'mild',
    dietaryConstraints: [{ kind: 'exclude', code: 'peanut', label: '花生' }],
  });
  assert.equal(restricted.result.reasonCode, 'evidence_insufficient');
  assert.deepEqual(restricted.result.candidates, []);
});

test('报价与证据同源，且选餐不产生业务写入', async t => {
  const a = await start(t);
  await a.publish([dish('证据菜', 10)]);
  const before = JSON.stringify(a.store());
  const response = await a.select();
  const [candidate] = response.result.candidates;
  assert.equal(candidate.specId, candidate.dishId, 'dishId 始终等于 specId');
  assert.equal(candidate.price.priceId, candidate.price.evidenceIds[0], '报价 ID 与证据 ID 同源');
  assert.equal(a.store().menu.reviews.find(item => item.dishId === candidate.specId).id, candidate.price.priceId);
  assert.ok(candidate.price.checkedAt, '快照带核验时间');
  assert.equal(candidate.supply.status, 'available');
  assert.equal(JSON.stringify(a.store()), before, '选餐接口只读');
});

test('目录按菜品类型分页，页数按筛选结果计算，且兼容游标查询', async t => {
  const a = await start(t);
  await a.publish([
    dish('麻辣鸡丁饭', 13),
    dish('番茄炒蛋盖饭', 12),
    dish('鲜肉小馄饨（大份）', 11),
    dish('牛肉汤面', 12),
    dish('柠檬茶', 8),
  ]);
  const first = await a.catalog('&dishType=rice&limit=1&page=1');
  const second = await a.catalog('&dishType=rice&limit=1&page=2');
  assert.deepEqual([first.page, first.totalPages, first.totalItems], [1, 2, 2]);
  assert.deepEqual([second.page, second.totalPages, second.totalItems], [2, 2, 2]);
  assert.equal(first.items[0].tags.dishType, 'rice');
  assert.notEqual(first.items[0].dishId, second.items[0].dishId);
  assert.deepEqual((await a.catalog('&dishType=rice&limit=1&cursor=' + first.nextCursor)).items, second.items);
  assert.deepEqual((await a.catalog('&dishType=rice&limit=1&page=99')).items, second.items);
  const filtered = await a.catalog('&dishType=rice&heat=spicy&limit=1&page=2');
  assert.deepEqual([filtered.page, filtered.totalPages, filtered.totalItems], [1, 1, 1]);
  assert.equal(filtered.items[0].name, '麻辣鸡丁饭');
  assert.equal((await a.catalog('&dishType=dumplings')).items[0].name, '鲜肉小馄饨（大份）');
  assert.equal((await a.catalog('&dishType=noodles')).items[0].name, '牛肉汤面');
  assert.equal((await a.catalog('&dishType=drinks')).items[0].name, '柠檬茶');
  const empty = await a.catalog('&dishType=soup&page=2');
  assert.deepEqual([empty.page, empty.totalPages, empty.totalItems, empty.reasonCode], [1, 0, 0, 'no_match']);
  for (const bad of ['&dishType=unknown', '&page=0', '&page=1.5', '&page=1&cursor=' + first.nextCursor]) {
    assert.equal((await a.catalog(bad, 400)).code, 'invalid_condition');
  }
});

test('忌口、供应与餐次的空原因优先级', async t => {
  const a = await start(t);
  const empty = await a.select();
  assert.equal(empty.result.reasonCode, 'catalog_empty', '无已发布记录');

  await a.publish([
    dish('售罄饭', 8, '售罄'), dish('停售面', 9, '停售'), dish('未知供应汤', 10, '未知'),
    dish('晚餐菜', 12, '有供应', '窗口价目牌', null, null, '晚餐'),
  ]);

  const unparsed = await a.select({ dietaryConstraints: [{ kind: 'unparsed', label: '不要香菜' }] });
  assert.equal(unparsed.result.reasonCode, 'evidence_insufficient', '未识别忌口先于筛选判定');

  const exclude = await a.select({ dietaryConstraints: [{ kind: 'exclude', code: 'peanut', label: '花生' }] });
  assert.equal(exclude.result.reasonCode, 'evidence_insufficient', '缺少配料/交叉接触证据时不放宽忌口');

  const breakfast = await a.select({ mealType: 'breakfast' });
  assert.equal(breakfast.result.reasonCode, 'no_match', '该餐次没有任何规格');

  const lunch = await a.select();
  assert.deepEqual(money(lunch.result.candidates), [1000], '售罄与停售被排除，未知供应仍入选');
  assert.equal(lunch.result.candidates[0].supply.status, 'unknown');

  const tight = await a.select({ budgetMaxFen: 700 });
  assert.equal(tight.result.reasonCode, 'over_budget', '预算内无任何候选时先报超预算');
  assert.equal((await a.select({ budgetMaxFen: 900 })).result.reasonCode, 'no_supply',
    '预算内有候选但全部不可售时报无供应');
});

test('全部候选无供应时返回 no_supply', async t => {
  const a = await start(t);
  await a.publish([dish('售罄饭', 8, '售罄'), dish('停售面', 9, '停售')]);
  assert.equal((await a.select()).result.reasonCode, 'no_supply');
});

test('随机菜品只使用正常供应、有堂食价的正式菜品，重新抽取时换一道', async t => {
  const a = await start(t);
  const path = '/api/catalog/random';
  assert.equal((await a.api(path)).payload.item, null);
  await a.publish([
    dish('鸡腿饭', 13), dish('牛肉面', 11), dish('停售菜', 6, '停售'),
    dish('供应未知菜', 7, '未知'), dish('待查价', null),
  ]);
  const first = (await a.api(path)).payload.item;
  const second = (await a.api(path + '?previous=' + first.dishId)).payload.item;
  assert.deepEqual([first.name, second.name].sort(), ['牛肉面', '鸡腿饭'].sort());
  assert.ok(first.stallId);
  assert.equal(first.price.channel, 'dine_in');
  assert.equal(first.supply.status, 'available');
  const rice = await a.select({ mealType: 'any', dishType: 'rice' });
  assert.deepEqual(rice.result.candidates.map(item => item.name), ['鸡腿饭']);
});

test('仅选主菜时在预算和排序之前排除饮料、加料和用途待确认的条目', async t => {
  const a = await start(t);
  await a.publish([
    dish('香辣鸡腿饭', 13),
    dish('现炒浇头盖饭', 12),
    dish('酸奶', 4),
    dish('白米饭（大份）', 2),
    dish('一品锅贴', 1, '有供应', '窗口价目牌', '只'),
    dish('牛肉盖饭', 4, '有供应', '用户提供的现场价目牌转录表《金桂2楼食堂菜谱.xlsx》，菜谱汇总图1，第27行'),
    dish('鸡腿饭（单点浇头）', 5),
    dish('自选单品', 3),
  ]);
  const page = await a.catalog();
  const roles = Object.fromEntries(page.items.map(item => [item.name, item.tags.mealRole]));
  assert.equal(roles['现炒浇头盖饭'], 'main');
  assert.equal(roles['牛肉盖饭'], 'side', '原表另加区优先于菜名');
  assert.equal(roles['白米饭（大份）'], 'side');
  assert.equal(roles['一品锅贴'], 'side');
  assert.equal(roles['鸡腿饭（单点浇头）'], 'side');
  assert.equal(roles['酸奶'], 'side');
  assert.equal(roles['自选单品'], 'unknown');
  assert.deepEqual((await a.select({ mainDishOnly: true })).result.candidates.map(item => item.name),
    ['现炒浇头盖饭', '香辣鸡腿饭']);
  assert.equal((await a.select({ mainDishOnly: true, budgetMaxFen: 500 })).result.reasonCode, 'over_budget');
  assert.equal((await a.select({ mainDishOnly: true, dishType: 'drinks' })).result.reasonCode, 'no_match');
});

test('损坏目录返回 500 server_error，且不泄露内部路径', async t => {
  const a = await start(t);
  await a.publish([dish('正常菜', 10)]);
  // 模拟持久化文件被外部改坏：发布表出现不可读条目，重启后按当前存储读取。
  a.store().menu.published = { broken: null };
  await a.restart();
  const response = await a.select({}, null, 500);
  assert.equal(response.code, 'server_error');
  assert.ok(!JSON.stringify(response).includes('/'), '错误正文不含路径');
});
