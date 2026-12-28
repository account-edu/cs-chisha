import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createMenuChat } from '../server/menu-ai.js';
import { dish, start } from './mvp2-harness.js';

test('独立对话只向正确口令开放，模型读取完整目录并引用匹配的正式菜品', async t => {
  const code = 'a'.repeat(32);
  const config = { DEEPSEEK_MENU_API_KEY: 'provider-fixture-key', DEEPSEEK_MENU_DAILY_LIMIT: '20' };
  let reserved = 0;
  let calls = 0;
  const sql = { exec(statement) {
    if (statement.includes('RETURNING')) {
      reserved++;
      return { toArray: () => [{ calls: reserved }] };
    }
  } };
  assert.equal(createMenuChat(config, sql), undefined);
  const menuChat = createMenuChat({
    ...config,
    DEEPSEEK_MENU_ACCESS_CODE_SHA256: createHash('sha256').update(code).digest('hex'),
  }, sql, async (_url, request) => {
    calls++;
    assert.equal(request.redirect, 'manual', '模型请求不跟随重定向，兼容 Worker 当前运行日期');
    const messages = JSON.parse(request.body).messages;
    const menu = JSON.parse(messages[0].content.split('\n正式菜单：')[1]);
    const history = JSON.parse(messages[1].content);
    assert.equal(menu.length, 3);
    assert(history.some(item => item.text === '想吃鸡腿饭'));
    assert(!request.body.includes(code));
    const picks = calls === 1 ? [99] : menu.filter(row => row[1] !== '酸奶').map(row => row[0]);
    return Response.json({ choices: [{ message: { content: JSON.stringify({ reply: '可以比较这几道。', picks }) } }] });
  });
  const a = await start(t, { menuChat });
  await a.publish([dish('鸡腿饭', 12), dish('鸡腿套餐', 25), dish('酸奶', 4)]);
  const history = [
    { role: 'user', text: '想吃鸡腿饭' },
    { role: 'assistant', text: '预算多少？' },
    { role: 'user', text: '15元以内' },
  ];
  await a.api('/api/menu-chat', { body: { history }, status: 403 });
  await a.api('/api/menu-chat/unlock', { body: { code: 'b'.repeat(32) }, status: 403 });
  assert.deepEqual((await a.api('/api/menu-chat/unlock', { body: { code } })).payload, { ok: true });
  const strict = await a.api('/api/menu-chat', { body: { code, history: [{ role: 'user', text: '我对花生过敏' }] } });
  assert.deepEqual(strict.payload.items, []);
  assert.equal(reserved, 0);
  await a.api('/api/menu-chat', { body: { code, history }, status: 502 });
  const reply = (await a.api('/api/menu-chat', { body: { code, history } })).payload;
  assert.equal(reserved, 2);
  assert.equal(calls, 2);
  assert.deepEqual(reply.items.map(item => [item.name, item.priceFen]), [['鸡腿饭', 1200]]);
});
