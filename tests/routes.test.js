import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backLabel, buildPath, parseRoute, stallFallback } from '../src/services/routes.ts';

const pages = [
  { name: 'home' },
  { name: 'map' },
  { name: 'map', placeId: 'canteen-ziteng' },
  { name: 'canteens' },
  { name: 'canteen', canteenId: 'canteen-ziteng' },
  { name: 'stalls' },
  { name: 'stalls', q: '鸡排饭' },
  { name: 'stall', stallId: 'stall-ziteng-01' },
  { name: 'nextMeal' },
  { name: 'reviews' },
  { name: 'me' },
];

test('每个页面路由都能 build 再 parse 往返一致', () => {
  for (const route of pages) {
    const path = buildPath(route);
    const [pathname, search = ''] = path.split('?');
    assert.deepEqual(parseRoute(pathname, search ? '?' + search : ''), route, path);
  }
  assert.equal(buildPath({ name: 'home' }), '/');
  assert.equal(buildPath({ name: 'stall', stallId: 'stall-ziteng-01' }), '/stalls/stall-ziteng-01');
  assert.equal(buildPath({ name: 'canteen', canteenId: 'canteen-ziteng' }), '/canteens/canteen-ziteng');
});

test('尾斜杠归一化', () => {
  assert.deepEqual(parseRoute('/stalls/'), { name: 'stalls' });
  assert.deepEqual(parseRoute('/next-meal/'), { name: 'nextMeal' });
  assert.deepEqual(parseRoute('/stalls/stall-a/'), { name: 'stall', stallId: 'stall-a' });
  assert.deepEqual(parseRoute('//'), { name: 'notFound', path: '//' });
});

test('未知路径、非法编码、非法 ID 一律 notFound 且不抛异常', () => {
  const bad = ['/nope', '/stall', '/stalls/a/b', '/canteens/%E0%A4%A', '/stalls/%2F', '/stalls/..%2Fetc', '/stalls/' + 'a'.repeat(101)];
  for (const path of bad) {
    const pathname = path.split('?')[0];
    const route = parseRoute(pathname, '');
    assert.equal(route.name, 'notFound', path);
  }
  assert.equal(parseRoute('relative/path').name, 'notFound');
});

test('非法 place 参数被忽略，非法 q 被裁到 100 字符', () => {
  assert.deepEqual(parseRoute('/map', '?place=../etc'), { name: 'map' });
  assert.deepEqual(parseRoute('/map', '?place=canteen-jingui'), { name: 'map', placeId: 'canteen-jingui' });
  const long = '菜'.repeat(150);
  const route = parseRoute('/stalls', `?q=${encodeURIComponent(long)}`);
  assert.equal(route.name, 'stalls');
  assert.equal(route.q.length, 100);
  assert.deepEqual(parseRoute('/stalls', '?q=%20%20'), { name: 'stalls' });
});

test('个人数据不进入路由：解析不会带出未知 query 字段', () => {
  const route = parseRoute('/me', '?email=a%40b.c&budget=10');
  assert.deepEqual(route, { name: 'me' });
  const stall = parseRoute('/stalls/stall-a', '?userId=u1&note=secret');
  assert.deepEqual(stall, { name: 'stall', stallId: 'stall-a' });
});

test('档口返回兜底：有食堂回食堂，否则回窗口列表', () => {
  const areas = { 'area-ziteng': 'canteen-ziteng' };
  assert.deepEqual(stallFallback({ areaId: 'area-ziteng' }, areas), { name: 'canteen', canteenId: 'canteen-ziteng' });
  assert.deepEqual(stallFallback({ areaId: 'area-unknown' }, areas), { name: 'stalls' });
  assert.deepEqual(stallFallback(null, areas), { name: 'stalls' });
});

test('档口返回文案按来源页决定，无来源时按兜底去向', () => {
  const fallback = { name: 'canteen', canteenId: 'canteen-ziteng' };
  assert.equal(backLabel('/next-meal', fallback), '返回推荐');
  assert.equal(backLabel('/me', fallback), '返回个人中心');
  assert.equal(backLabel('/canteens/canteen-ziteng', fallback), '返回食堂');
  assert.equal(backLabel('/map', fallback), '返回校园地图');
  assert.equal(backLabel('/stalls', fallback), '返回窗口列表');
  assert.equal(backLabel(null, fallback), '返回食堂');
  assert.equal(backLabel(null, { name: 'stalls' }), '返回窗口列表');
});

test('个人中心收藏标签写入公开路由并可往返', () => {
  const route = parseRoute('/me', '?tab=favorites');
  assert.deepEqual(route, { name: 'me', tab: 'favorites' });
  assert.equal(buildPath(route), '/me?tab=favorites');
  assert.deepEqual(parseRoute('/me', '?tab=unknown&email=a%40b.c'), { name: 'me' });
  assert.equal(buildPath({ name: 'me', tab: 'history' }), '/me?tab=history');
  assert.equal(buildPath({ name: 'me' }), '/me');
});

test('来源页为发现首页或收藏页时返回文案正确', () => {
  assert.equal(backLabel('/', { name: 'canteen', canteenId: 'canteen-ziteng' }), '返回发现首页');
  assert.equal(backLabel('/me?tab=favorites', { name: 'canteens' }), '返回个人中心');
});

test('评价详情路由 /reviews/:id 可往返，非法 ID 进入 notFound', () => {
  assert.deepEqual(parseRoute('/reviews/review-abc_1'), { name: 'review', reviewId: 'review-abc_1' });
  assert.equal(buildPath({ name: 'review', reviewId: 'review-abc_1' }), '/reviews/review-abc_1');
  assert.equal(parseRoute('/reviews/%E0%A4%A').name, 'notFound');
  assert.equal(parseRoute('/reviews/..%2Fetc').name, 'notFound');
  assert.equal(parseRoute('/reviews/a/b').name, 'notFound');
  assert.equal(parseRoute('/reviews/' + 'a'.repeat(101)).name, 'notFound');
});
