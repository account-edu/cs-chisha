import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shareCardFilename } from '../src/services/shareCard.ts';

test('分享卡片文件名只保留安全字符并带 .png 后缀', () => {
  assert.equal(shareCardFilename({ id: 'review-abc_123', stallName: '紫藤苑 二楼/档口' }), '吃啥-紫藤苑-二楼-档口-review-abc_123.png');
  assert.equal(shareCardFilename({ id: '../../etc', stallName: '' }), '吃啥-吃啥-etc.png');
});
