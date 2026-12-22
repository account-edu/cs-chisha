import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('个人中心展示收藏的评价并支持取消收藏', async () => {
  const source = await readFile(
    new URL('../src/components/profile/UserProfileView.tsx', import.meta.url),
    'utf8',
  );

  assert.match(source, /favoriteReviewsList/);
  assert.match(source, /收藏的评价/);
  assert.match(source, /toggleFavoriteReview\(review\.id\)/);
  assert.match(source, /favoriteReviewsList\.length/);
  assert.match(source, /我的收藏夹 \(\{favoriteStallsList\.length \+ favoriteDishesList\.length \+ favoriteCanteensList\.length \+ favoriteReviewsList\.length\}\)/);
});
