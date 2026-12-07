import assert from 'node:assert/strict';
import { test } from 'node:test';
import catalog from '../prototypes/fengxian-local/data/catalog.json' with { type: 'json' };
import menu from '../prototypes/fengxian-local/data/demo-meals.json' with { type: 'json' };
import { recommend } from '../prototypes/fengxian-local/server/recommend.mjs';
import { dish, start } from './mvp2-harness.js';

test('#96: 四个食堂的演示样本保留标记，覆盖预算边界及餐次', () => {
  assert.equal(new Set(menu.items.map(item => item.id)).size, menu.items.length);
  for (const canteenId of ['ziteng', 'jingui', 'yulan', 'haitang']) {
    const items = menu.items.filter(item => item.canteenId === canteenId);
    assert(items.length >= 6);
    assert.deepEqual([...new Set(items.flatMap(item => item.meals))].sort(), ['breakfast', 'dinner', 'lunch']);
    assert(items.every(item => item.isDemo && item.name.startsWith('演示 · ') &&
      item.availability === 'demo-only' && item.ingredients === null && item.allergenStatus === 'unknown'));
  }

  const conditions = { mode: 'demo', canteenId: 'jingui', meal: 'lunch', taste: 'mild' };
  assert.equal(recommend(catalog, menu, { ...conditions, budget: 15 }, () => 0).result.id, 'demo-jingui-01');
  assert.equal(recommend(catalog, menu, { ...conditions, budget: 14 }, () => 0).result, null);
  assert.equal(recommend(catalog, menu, { ...conditions, budget: 30, avoid: '花生' }, () => 0).result, null);
});

test('#96: 演示菜品映射到有效窗口后仍被正式导入拒绝', async t => {
  const app = await start(t);
  const rows = menu.items.map(item => dish(item.name, item.price, '未知', '仅供演练：奉贤原型菜单'));
  const preview = await app.preview(rows, 422);
  assert.equal(preview.errors.filter(error => error.code === 'demo_disallowed').length, rows.length);
  assert.deepEqual((await app.catalog()).items, []);
  assert.equal((await app.select()).result.reasonCode, 'catalog_empty');
});
