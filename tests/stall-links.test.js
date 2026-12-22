import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveCandidateStallId, resolveCatalogStallId } from '../src/services/stallLinks.ts';

const catalogItems = [
  { specId: 'spec-chicken', dishId: 'spec-chicken', stallId: 'stall-a', stallName: '验收档口', canteenName: '紫藤苑食堂' },
  { specId: 'spec-dupe-1', dishId: 'spec-dupe-1', stallId: 'stall-a', stallName: '验收档口', canteenName: '紫藤苑食堂' },
];
const stalls = [
  { id: 'stall-a', name: '验收档口', areaName: '紫藤苑食堂' },
  { id: 'stall-b', name: '相邻档口', areaName: '紫藤苑食堂' },
];

test('目录条目优先使用自带合法 stallId', () => {
  assert.equal(resolveCatalogStallId({ stallId: 'stall-a', stallName: '验收档口', canteenName: '紫藤苑食堂' }, catalogItems, stalls), 'stall-a');
  assert.equal(resolveCatalogStallId({ stallId: '../bad', stallName: '验收档口', canteenName: '紫藤苑食堂' }, catalogItems, stalls), 'stall-a');
});

test('选餐快照带 stallId 时直接采用；非法 ID 不采用', () => {
  assert.equal(resolveCandidateStallId({ stallId: 'stall-b', specId: 'missing' }, catalogItems, stalls), 'stall-b');
  assert.equal(resolveCandidateStallId({ stallId: '../x', specId: 'missing', stallName: '相邻档口', canteenName: '紫藤苑食堂' }, catalogItems, stalls), 'stall-b');
});

test('快照无 stallId 时按 specId / dishId 在有效目录中反查', () => {
  assert.equal(resolveCandidateStallId({ specId: 'spec-chicken', name: '验收鸡排饭' }, catalogItems, stalls), 'stall-a');
  assert.equal(resolveCandidateStallId({ dishId: 'spec-chicken' }, catalogItems, stalls), 'stall-a');
  assert.equal(resolveCandidateStallId({ specId: 'spec-dupe-1' }, catalogItems, stalls), 'stall-a');
});

test('规格 ID 对应多个档口时视为冲突，不生成链接也不名称兜底', () => {
  const conflict = [
    { specId: 'spec-x', stallId: 'stall-a', stallName: '验收档口', canteenName: '紫藤苑食堂' },
    { specId: 'spec-x', stallId: 'stall-b', stallName: '验收档口', canteenName: '紫藤苑食堂' },
  ];
  assert.equal(resolveCandidateStallId(
    { specId: 'spec-x', stallName: '验收档口', canteenName: '紫藤苑食堂' },
    conflict,
    stalls
  ), null);
});

test('反查不到时仅按档口名 + 食堂名唯一匹配兜底', () => {
  assert.equal(resolveCandidateStallId({ stallName: '相邻档口', canteenName: '紫藤苑食堂' }, [], stalls), 'stall-b');
  assert.equal(resolveCandidateStallId({ stallName: ' 相邻档口 ', canteenName: '紫藤苑食堂' }, [], stalls), 'stall-b');
});

test('名称缺失、歧义或不完全一致时保留纯文本（返回 null）', () => {
  assert.equal(resolveCandidateStallId({ stallName: '相邻档口' }, [], stalls), null);
  assert.equal(resolveCandidateStallId({ canteenName: '紫藤苑食堂' }, [], stalls), null);
  assert.equal(resolveCandidateStallId({ stallName: '相邻', canteenName: '紫藤苑食堂' }, [], stalls), null);
  assert.equal(resolveCandidateStallId({ stallName: '相邻档口', canteenName: '金桂苑食堂' }, [], stalls), null);
  assert.equal(resolveCandidateStallId({ stallName: '验收档口', canteenName: '紫藤苑食堂' }, [], [
    ...stalls,
    { id: 'stall-c', name: '验收档口', areaName: '紫藤苑食堂' },
  ]), null);
});
