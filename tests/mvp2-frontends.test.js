import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createIdempotencyKeyForPreview, getMenuImportBatch, previewMenuWorkbookImport, commitMenuWorkbookImport } from '../src/services/adminMenuImport.ts';
import { getFormalCatalog, submitMvp2Recommendations } from '../src/services/campusData.ts';
import { parseMenuWorkbook, workbookVersion } from '../server/menu-workbook.js';
import { condition, dish, start, workbook } from './mvp2-harness.js';

const reply = data => async () => Response.json(data);

test('released XLSX files use the confirmed format and the demo is excluded from production import', async t => {
  const template = await readFile(new URL('../docs/data/menu-workbook-template-v1.xlsx', import.meta.url));
  const demo = await readFile(new URL('../docs/data/menu-workbook-demo-v1.xlsx', import.meta.url));
  const empty = parseMenuWorkbook(template, workbookVersion);
  assert.deepEqual(empty.errors.map(error => error.code), ['empty_workbook']);
  assert.equal(parseMenuWorkbook(demo, workbookVersion).errors.length, 0);
  const a = await start(t);
  const rejected = await a.previewBytes(demo, 422);
  assert(rejected.errors.every(error => error.code === 'unknown_canteen'));
  assert.equal(a.store().menu.batches.length, 0);
});

test('browser service contracts match live preview, commit, review, formal catalog and recommendations', async t => {
  const a = await start(t);
  const wrap = (cookie, statuses) => async (path, init = {}) => {
    const originalBody = init.body;
    const body = typeof originalBody === 'string' ? JSON.parse(originalBody) : originalBody;
    const route = new URL(path, 'https://isolated.example');
    const { payload, status } = await a.api(route.pathname + route.search, {
      method: init.method, body, cookie, headers: init.headers, status: statuses,
    });
    return Response.json(payload, { status });
  };
  const file = new Blob([workbook([dish('联测小份', 15, '有供应', '窗口价目牌', '小份')])]);
  const preview = await previewMenuWorkbookImport(file, { fetchImpl: wrap(a.admin, 200) });
  assert(preview.ok);
  assert.deepEqual([preview.diffs[0].row, preview.diffs[0].action, preview.diffs[0].after.priceFen], [2, 'created', 1500]);
  const { previewId, baseRevision } = preview;
  const commit = { previewId, baseRevision, idempotencyKey: createIdempotencyKeyForPreview(previewId, baseRevision) };
  const batch = await commitMenuWorkbookImport(commit, wrap(a.admin, 201));
  assert.equal((await commitMenuWorkbookImport(commit, wrap(a.admin, 200))).batchId, batch.batchId);
  const query = { campusId: 'shnu-fengxian' };
  assert.equal((await getFormalCatalog(query, wrap(null, 200))).reasonCode, 'catalog_empty');
  const [row] = (await a.list()).items;
  await a.decide(row, 'approve');
  assert.equal((await getMenuImportBatch(batch.batchId, wrap(a.admin, 200))).state, 'reviewed');

  const catalog = await getFormalCatalog(query, wrap(null, 200));
  assert.equal(catalog.items[0].priceFen, 1500);
  const matched = await submitMvp2Recommendations({ ...condition, allowAI: false }, wrap(null, 200));
  assert.equal(matched.result.candidates[0].specId, catalog.items[0].specId);
  const empty = await submitMvp2Recommendations({ ...condition, budgetMaxFen: 1499 }, wrap(null, 200));
  assert.equal(empty.result.reasonCode, 'over_budget');
  await assert.rejects(getFormalCatalog(query, reply({ ...catalog, items: [{ ...catalog.items[0], dataStatus: 'demo' }] })), { code: 'invalid_response' });
  await assert.rejects(submitMvp2Recommendations(condition, reply({
    ...matched, result: { ...matched.result, status: 'empty', reasonCode: 'no_match' },
  })), { code: 'invalid_response' });
  await assert.rejects(submitMvp2Recommendations(condition, reply({
    ...matched, result: { ...matched.result, candidates: [{ ...matched.result.candidates[0], isDemo: true }] },
  })), { code: 'invalid_response' });
  await assert.rejects(previewMenuWorkbookImport(file, { fetchImpl: reply({ requestId: 'bad-preview' }) }), { code: 'invalid_response' });
});
