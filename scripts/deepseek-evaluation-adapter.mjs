const endpoint = 'https://api.deepseek.com/chat/completions';
export const evaluationModel = 'deepseek-flash';
const maxRequestBytes = 4096;
const maxOutputTokens = 768;
const inputMicrosPerToken = 2;
const outputMicrosPerToken = 8;
// Count every request at peak, uncached rates and leave room for chat framing.
const reserveMicros = (maxRequestBytes + 512) * inputMicrosPerToken + maxOutputTokens * outputMicrosPerToken;

const instruction = [
  '你负责对已通过预算和忌口筛选的真实菜品排序。',
  '根据 tasteCodes 将符合偏好的菜排前面。chicken 是名称明确含鸡肉，combo 是名称明确含双拼，pork_hock 是名称明确含猪肘。',
  '名称无法判断时沿用原始顺序。不得猜测成分或更改候选。',
  '用 JSON 返回全部 specId 的无重复排列。示例 {"rankedSpecIds":["第二道的ID","第一道的ID"]}。',
].join('\n');

const providerStop = new Map([[401, 'authentication'], [403, 'authentication'], [402, 'balance'], [429, 'rate_limit']]);

export function createDeepSeekEvaluationAdapter({ apiKey, fetchImpl = globalThis.fetch,
  maxCalls = 10, budgetMicros = 200_000 } = {}) {
  if (!apiKey?.trim()) throw new Error('评测密钥未配置');
  if (!Number.isInteger(maxCalls) || maxCalls < 1 || maxCalls > 10 ||
      !Number.isInteger(budgetMicros) || budgetMicros < 1 || budgetMicros > 200_000) {
    throw new Error('评测额度超出本轮批准范围');
  }

  const pending = new Set();
  const stats = { calls: 0, promptTokens: 0, completionTokens: 0, estimatedCostMicros: 0,
    usageReportedCalls: 0, returnedModels: [], lastHttpStatus: null, stopReason: null };
  let consecutiveTimeouts = 0;

  function reserve({ signal }) {
    if (signal.aborted || stats.stopReason || pending.has(signal)) return false;
    const next = stats.calls + pending.size + 1;
    if (next > maxCalls || next * reserveMicros > budgetMicros) {
      stats.stopReason = next > maxCalls ? 'request_limit' : 'budget_limit';
      return false;
    }
    pending.add(signal);
    signal.addEventListener('abort', () => pending.delete(signal), { once: true });
    return true;
  }

  function recordUsage({ usage, model }) {
    if (typeof model === 'string' && !stats.returnedModels.includes(model)) stats.returnedModels.push(model);
    const input = usage?.prompt_tokens;
    const output = usage?.completion_tokens;
    if (!Number.isSafeInteger(input) || input < 0 || !Number.isSafeInteger(output) || output < 0) return;
    stats.usageReportedCalls++;
    stats.promptTokens += input;
    stats.completionTokens += output;
    stats.estimatedCostMicros += input * inputMicrosPerToken + output * outputMicrosPerToken;
    if (input > maxRequestBytes + 512 || output > maxOutputTokens) stats.stopReason = 'unexpected_usage';
  }

  async function rank({ tasteCodes, candidates, signal }) {
    if (!pending.delete(signal) || signal.aborted || stats.stopReason) {
      throw Object.assign(new Error('评测额度不可用'), { rankFailure: 'quota_exceeded' });
    }
    const input = { tasteCodes, candidates: candidates.map(({ specId, name, spec, priceFen }) => ({ specId, name, spec, priceFen })) };
    const body = JSON.stringify({
      model: evaluationModel,
      thinking: { type: 'disabled' },
      response_format: { type: 'json_object' },
      max_tokens: maxOutputTokens,
      messages: [{ role: 'system', content: instruction }, { role: 'user', content: JSON.stringify(input) }],
    });
    if (Buffer.byteLength(body) > maxRequestBytes) {
      stats.stopReason = 'request_too_large';
      throw new Error('候选数据超过评测单次输入上限');
    }

    const accountTimeout = () => {
      consecutiveTimeouts++;
      if (consecutiveTimeouts >= 2) stats.stopReason = 'consecutive_timeouts';
    };
    signal.addEventListener('abort', accountTimeout, { once: true });
    stats.calls++;
    stats.lastHttpStatus = null;
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST', redirect: 'error', signal, body,
        headers: { Authorization: `Bearer ${apiKey.trim()}`, 'Content-Type': 'application/json' },
      });
      stats.lastHttpStatus = response.status;
      if (!response.ok) {
        stats.stopReason = providerStop.get(response.status) ?? stats.stopReason;
        void response.body?.cancel().catch(() => {});
        throw new Error('模型供应商请求失败');
      }
      const payload = await response.json();
      recordUsage(payload);
      const choice = payload.choices?.[0];
      if (choice?.finish_reason !== 'stop') return null;
      try {
        return JSON.parse(choice.message?.content).rankedSpecIds;
      } catch {
        return null;
      }
    } finally {
      signal.removeEventListener('abort', accountTimeout);
      if (!signal.aborted) consecutiveTimeouts = 0;
    }
  }

  return { reserve, rank, getStats: () => ({ ...structuredClone(stats), upperBoundMicros: stats.calls * reserveMicros }) };
}
