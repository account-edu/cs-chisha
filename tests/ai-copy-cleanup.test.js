import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const files = [
  '../src/components/auth/AuthModal.tsx',
  '../src/components/layout/CampusHierarchySelector.tsx',
  '../src/components/profile/UserProfileView.tsx',
  '../src/components/stall/ContributeDishModal.tsx',
  '../src/components/stall/DishCard.tsx',
];

test('学生端清理残留的 AI/DeepSeek/智能推荐承诺文案', async () => {
  for (const file of files) {
    const source = await readFile(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\bAI\b/, `${file} 不应再出现 AI 承诺`);
    assert.doesNotMatch(source, /DeepSeek/, `${file} 不应再出现 DeepSeek`);
    assert.doesNotMatch(source, /智能推荐/, `${file} 不应再出现智能推荐`);
  }
});
