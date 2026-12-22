import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('档口详情不再宣称上传菜单/更新菜单照片，入口统一为补充菜品', async () => {
  const source = await readFile(new URL('../src/components/stall/StallDetail.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /上传菜单/);
  assert.doesNotMatch(source, /更新菜单照片/);
  assert.match(source, /补充菜品/);
  assert.match(source, /菜单照片由管理员在后台维护/);
  const modal = await readFile(new URL('../src/components/stall/ContributeDishModal.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(modal, /新菜品 \/ 菜单/);
});
