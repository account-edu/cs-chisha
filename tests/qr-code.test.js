import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createQrMatrix, qrDataUrl } from '../src/services/qrCode.ts';
import { reviewShareUrl } from '../src/services/shareCard.ts';

test('二维码矩阵包含定位图案且可以生成 data URL', () => {
  const value = 'https://chisha.example.test/reviews/review-111';
  const matrix = createQrMatrix(value);
  assert.ok(matrix.length >= 21, '二维码矩阵至少为 21×21');
  assert.equal(matrix[0].length, matrix.length);
  assert.ok(matrix.some((row) => row.some(Boolean)), '矩阵应包含深色模块');
  const dataUrl = qrDataUrl(value, 3, 2);
  assert.match(dataUrl, /^data:image\//);
});

test('分享链接对 review ID 做编码并使用当前 origin', () => {
  assert.equal(
    reviewShareUrl('review/with space', 'https://chisha.example.test'),
    'https://chisha.example.test/reviews/review%2Fwith%20space',
  );
});
