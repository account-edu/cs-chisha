import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createMenuAI } from '../server/menu-ai.js';
import { dish, start } from './mvp2-harness.js';

test('正式 AI 选餐只对登录、授权且口令有效的请求占用额度和调用模型', async t => {
  const accessCode = 'a'.repeat(32);
  const config = { DEEPSEEK_MENU_API_KEY: 'provider-fixture-key', DEEPSEEK_MENU_DAILY_LIMIT: '20' };
  let reserved = 0;
  let calls = 0;
  const sql = { exec(statement) {
    if (statement.includes('RETURNING')) {
      reserved++;
      return { toArray: () => [{ calls: reserved }] };
    }
  } };
  assert.equal(createMenuAI(config, sql), undefined, '缺少口令校验配置时关闭 AI');
  const menuAI = createMenuAI({
    ...config,
    DEEPSEEK_MENU_ACCESS_CODE_SHA256: createHash('sha256').update(accessCode).digest('hex'),
  }, sql, async (_url, request) => {
    calls++;
    assert.equal(request.headers.Authorization, 'Bearer provider-fixture-key');
    assert(!request.body.includes(accessCode), '访问口令不进入模型请求');
    return Response.json({ choices: [{ message: { content: '{"order":[0]}' } }] });
  });
  const a = await start(t, { menuAI });
  await a.publish([dish('鸡腿饭', 12)]);
  const request = { allowAI: true };
  assert.equal((await a.select(request, a.user)).fallbackReason, 'ai_access_denied');
  assert.equal((await a.select({ ...request, aiAccessCode: 'b'.repeat(32) }, a.user)).fallbackReason, 'ai_access_denied');
  assert.equal((await a.select({ ...request, aiAccessCode: accessCode })).fallbackReason, 'login_required');
  assert.equal((await a.select({ allowAI: false, aiAccessCode: accessCode }, a.user)).aiMode, 'rules');
  assert.equal(reserved, 0);
  assert.equal(calls, 0);
  const response = await a.select({ ...request, aiAccessCode: accessCode }, a.user);
  assert.equal(response.aiMode, 'deepseek');
  assert.equal(response.result.candidates[0].name, '鸡腿饭');
  assert(!JSON.stringify(response).includes(accessCode), '响应不包含访问口令');
  assert.equal(reserved, 1);
  assert.equal(calls, 1);
});
