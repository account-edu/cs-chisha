import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('学生端推荐页不提供 AI 授权入口（M06 移出 MVP2 本轮）', async () => {
  const source = await readFile(
    new URL('../src/components/ai/AIRecommender.tsx', import.meta.url),
    'utf8',
  );

  assert.doesNotMatch(source, /本次允许DeepSeek处理选餐描述和候选菜品/);
  assert.doesNotMatch(source, /allowAI:\s*(allowAI|true)/);
  assert.match(source, /allowAI:\s*false/);
});
