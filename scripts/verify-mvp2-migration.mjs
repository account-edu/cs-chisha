import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadStore, persistStore } from '../server/storage.js';
import { publicCatalog } from '../server/menu.js';

const seeds = fileURLToPath(new URL('../src/mock/maps.json', import.meta.url));
const directory = await mkdtemp(path.join(tmpdir(), 'chisha-migration-rehearsal-'));
const file = path.join(directory, 'chisha.json');
const backup = path.join(directory, 'chisha.mvp1.backup.json');
const catalogQuery = new URLSearchParams({ campusId: 'shnu-fengxian' });

try {
  await writeFile(file, JSON.stringify({
    version: 2,
    maps: JSON.parse(await readFile(seeds, 'utf8')),
    stalls: [{ id: 'legacy-window', campusId: 'shnu-fengxian', dishes: [{ id: 'legacy-A', name: '旧记录' }] }],
    users: [{ id: 'legacy-user' }],
    invites: [{ code: 'rehearsal-only' }],
  }));
  await copyFile(file, backup);
  const original = await readFile(backup);
  const upgraded = await loadStore(file, seeds);
  assert.equal(upgraded.stalls[0].dishes[0].id, 'legacy-A');
  assert.equal(upgraded.users[0].id, 'legacy-user');
  assert.equal(publicCatalog(upgraded, catalogQuery).reasonCode, 'catalog_empty');
  await persistStore(file, upgraded);
  assert.deepEqual(await loadStore(file, seeds), upgraded);
  console.log('PASS 备份、旧菜品与账号标识兼容、正式目录隔离、重复读取');

  await writeFile(file, '{"broken":');
  await assert.rejects(loadStore(file, seeds), SyntaxError);
  assert.equal(await readFile(file, 'utf8'), '{"broken":');
  await copyFile(backup, file);
  assert.deepEqual(await readFile(file), original);
  const restored = await loadStore(file, seeds);
  assert.deepEqual(restored.stalls, upgraded.stalls);
  assert.deepEqual(restored.users, upgraded.users);
  assert.equal(publicCatalog(restored, catalogQuery).reasonCode, 'catalog_empty');
  console.log('PASS 损坏副本拒绝加载、快照字节级恢复和恢复后回读');
} finally {
  await rm(directory, { recursive: true });
}
