// #41 [MVP2] 测试 XLSX 校验错误定位
// 断言解析器给出的 (sheet, row, column, code) 稳定且准确，并验证「错误阻断导入、警告不阻断」。
//
// 口径说明（与 #29 草案差异）：MVP2 已收敛为单表九栏 menu.simple.v1，
// 草案里的「报价 / 商品价格元」在本实现中对应「菜品录入 / 堂食价（元）」，row 按 Excel 从 1 计数。
// 工作簿没有日期列，因此草案的「时间逆序」用例在本版本不适用（记录为 N/A，见 PR 说明）。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { columns, parseMenuWorkbook, workbookVersion } from '../server/menu-workbook.js';
import { dish, start, workbook } from './mvp2-harness.js';

const bookNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** 用任意表头构造工作簿，用于表头类错误；其余用例复用 tests/menu-fixtures.js 的标准九栏。 */
function sheetWorkbook(header, rows, sheetName = '菜品录入') {
  const all = [header, ...rows];
  const xml = all.map((row, index) => {
    const r = index + 1;
    const cells = row.map((value, column) => {
      if (value == null) return '';
      const address = String.fromCharCode(65 + column) + r;
      if (typeof value === 'number') return '<c r="' + address + '"><v>' + value + '</v></c>';
      if (typeof value === 'object') return '<c r="' + address + '"><f>' + escape(value.formula) + '</f><v>1</v></c>';
      return '<c r="' + address + '" t="inlineStr"><is><t>' + escape(value) + '</t></is></c>';
    }).join('');
    return '<row r="' + r + '">' + cells + '</row>';
  }).join('');
  return zipSync({
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>'),
    'xl/workbook.xml': strToU8('<workbook xmlns="' + bookNS + '" xmlns:r="' + relNS +
      '"><sheets><sheet name="' + sheetName + '" r:id="rId1" sheetId="1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="' + relNS + '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': strToU8('<worksheet xmlns="' + bookNS + '"><sheetData>' + xml + '</sheetData></worksheet>'),
  });
}

const summarize = problems => problems.map(({ sheet, row, column, code }) => ({ sheet, row, column, code }));

test('报价行金额 15.001 定位到 菜品录入/3/堂食价（元）（验收 #1）', async t => {
  const a = await start(t);
  const bytes = workbook([dish('正常菜', 15), dish('超精度', '15.001')]);
  const parsed = parseMenuWorkbook(bytes, workbookVersion);
  assert.deepEqual(summarize(parsed.errors), [
    { sheet: '菜品录入', row: 3, column: '堂食价（元）', code: 'invalid_amount' },
  ]);
  assert.equal(parsed.normalizedData.length, 2, '解析仍返回行数据，便于逐行定位');
  assert.equal(parsed.normalizedData[0].priceFen, 1500);
  assert.equal(parsed.normalizedData[1].priceFen, undefined, '非法金额不产生分值');

  const response = await a.preview([dish('正常菜', 15), dish('超精度', '15.001')], 422);
  assert.equal(response.code, 'invalid_rows');
  assert.deepEqual(summarize(response.errors), [
    { sheet: '菜品录入', row: 3, column: '堂食价（元）', code: 'invalid_amount' },
  ]);
  assert.equal(a.store().menu.reviews.length, 0, '校验失败不写入待核验记录');
  assert.equal(a.store().menu.batches.length, 0, '校验失败不生成批次');
});

test('合法金额 15.00 转 1500 分且无误报（验收 #3）', async t => {
  const a = await start(t);
  const bytes = workbook([dish('合法菜', '15.00'), dish('整数价', 12)]);
  const parsed = parseMenuWorkbook(bytes, workbookVersion);
  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(parsed.normalizedData.map(row => row.priceFen), [1500, 1200]);

  const preview = await a.preview([dish('合法菜', '15.00'), dish('整数价', 12)]);
  assert.deepEqual(preview.errors, []);
  assert.deepEqual(preview.warnings, []);
  assert.deepEqual(preview.counts, { created: 2, updated: 0, unchanged: 0 });
});

test('缺证据的合法记录只产生发布阻塞警告，仍可保存为 pending（验收 #2）', async t => {
  const a = await start(t);
  const rows = [dish('有价无来源', 14, '有供应', null)];
  const preview = await a.preview(rows);
  assert.deepEqual(preview.errors, [], '不阻断导入');
  assert.deepEqual(summarize(preview.warnings), [
    { sheet: '菜品录入', row: 2, column: '来源说明', code: 'evidence_incomplete' },
  ]);

  const batch = await a.commit(preview, 'evidence-warning');
  assert.equal(batch.state, 'pending');
  assert.equal((await a.api('/api/admin/menu-imports/' + batch.batchId, { cookie: a.admin })).payload.reviewSummary.pending, 1);
  const [item] = (await a.list()).items;
  assert.equal(item.status, 'pending', '缺证据记录以 pending 保存');
  assert.equal((await a.decide(item, 'approve', null, a.admin, 422)).code, 'evidence_incomplete', '发布时才阻断');
});

test('表头、未知列与必填项定位', async t => {
  const a = await start(t);
  const shortHeader = await a.previewBytes(sheetWorkbook(columns.slice(0, 5), [dish('菜', 15)]), 422);
  assert.deepEqual(summarize(shortHeader.errors), [
    { sheet: '菜品录入', row: 1, column: null, code: 'invalid_header' },
  ]);

  const renamed = [...columns];
  renamed[4] = '价格';
  const renamedHeader = await a.previewBytes(sheetWorkbook(renamed, [dish('菜', 15)]), 422);
  assert.deepEqual(summarize(renamedHeader.errors), [{ sheet: '菜品录入', row: 1, column: null, code: 'invalid_header' }]);

  const extraColumn = [...dish('菜', 15), '多余列'];
  const unknownColumn = await a.preview([extraColumn], 422);
  assert.deepEqual(summarize(unknownColumn.errors), [
    { sheet: '菜品录入', row: 2, column: 'J', code: 'unknown_column' },
  ]);

  const missingName = [dish('菜', 15)];
  missingName[0][2] = null;
  const required = await a.preview(missingName, 422);
  assert.deepEqual(summarize(required.errors), [{ sheet: '菜品录入', row: 2, column: '菜名', code: 'required' }]);
});

test('重复、引用、非奉贤与枚举错误定位', async t => {
  const a = await start(t);
  const duplicate = await a.preview([dish('同菜', 15), dish('同菜', 16)], 422);
  assert.deepEqual(summarize(duplicate.errors), [{ sheet: '菜品录入', row: 3, column: '菜名', code: 'duplicate_dish' }]);

  const reference = await a.preview([dish('引用菜', 15, '有供应', '窗口价目牌', null, 'dish-not-exist')], 422);
  assert.deepEqual(summarize(reference.errors), [
    { sheet: '菜品录入', row: 2, column: '菜品编号', code: 'invalid_reference' },
  ]);

  const wrongCampus = [['徐汇苑食堂', '测试窗口', '外校菜', null, '15.00', '有供应', '午餐', '窗口价目牌', null]];
  const campus = await a.preview(wrongCampus, 422);
  assert.deepEqual(summarize(campus.errors), [{ sheet: '菜品录入', row: 2, column: '食堂', code: 'unknown_canteen' }]);

  const supply = await a.preview([dish('坏枚举', 15, '很多')], 422);
  assert.deepEqual(summarize(supply.errors), [{ sheet: '菜品录入', row: 2, column: '供应状态', code: 'invalid_supply' }]);

  const meal = await a.preview([dish('坏餐次', 15, '有供应', '窗口价目牌', null, null, '夜宵')], 422);
  assert.deepEqual(summarize(meal.errors), [{ sheet: '菜品录入', row: 2, column: '餐次', code: 'invalid_meal' }]);

  const negative = await a.preview([dish('负价', '-1')], 422);
  assert.deepEqual(summarize(negative.errors), [{ sheet: '菜品录入', row: 2, column: '堂食价（元）', code: 'invalid_amount' }]);
});

test('公式、宏、超大文件与超行数按文件级错误拒绝', async t => {
  const a = await start(t);
  const formula = await a.preview([dish('公式菜', { formula: '1+1' })], 422);
  assert.deepEqual(summarize(formula.errors), [
    { sheet: '菜品录入', row: 2, column: '堂食价（元）', code: 'formula_disallowed' },
  ]);

  const macroBytes = zipSync({
    ...unzipSync(sheetWorkbook(columns, [dish('菜', 15)])),
    'xl/vbaProject.bin': strToU8('macro'),
  });
  const macro = await a.previewBytes(macroBytes, 422);
  assert.equal(macro.code, 'invalid_workbook');

  const tooMany = Array.from({ length: 1001 }, (_, index) => dish('行' + index, 10));
  assert.throws(() => parseMenuWorkbook(workbook(tooMany), workbookVersion), { status: 413, code: 'workbook_limit' });

  const huge = new Uint8Array(5 * 1024 * 1024 + 1);
  huge.set([0x50, 0x4b, 0x03, 0x04]);
  assert.throws(() => parseMenuWorkbook(huge, workbookVersion), { status: 413, code: 'file_too_large' });
});

test('工作表名与版本不匹配的拒绝', () => {
  const renamedSheet = sheetWorkbook(columns, [dish('菜', 15)], '报价');
  assert.throws(() => parseMenuWorkbook(renamedSheet, workbookVersion), { status: 422, code: 'invalid_workbook' });
  assert.throws(() => parseMenuWorkbook(workbook([dish('菜', 15)]), 'menu.v1'), { status: 422, code: 'invalid_workbook' });
  assert.throws(() => parseMenuWorkbook(Buffer.from('not a zip'), workbookVersion), { status: 415, code: 'unsupported_file' });
});
