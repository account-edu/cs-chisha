import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { researchSnapshot } from '../src/data/researchSnapshot.ts';

test('调研来源快照与已验收真实数据一致，页脚不再展示 0 份现场核验', async () => {
  assert.equal(researchSnapshot.verifiedDishCount, 17);
  assert.equal(researchSnapshot.verifiedWindowCount, 1);
  assert.equal(researchSnapshot.verifiedDate, '2026-11-24');
  assert.match(researchSnapshot.verifiedWindow, /紫藤苑.*隆江猪脚饭/);
  const source = await readFile(new URL('../src/components/layout/Footer.tsx', import.meta.url), 'utf8');
  assert.match(source, /researchSnapshot\.verifiedDishCount/);
  assert.doesNotMatch(source, />0<\/strong><span>份现场核验/);
  assert.doesNotMatch(source, /尚未现场核验/);
});
