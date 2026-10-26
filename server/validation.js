export function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

export function text(value, label, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(label + '不能为空且长度不超过' + max);
  return value.trim();
}

export function strings(value, label, maxItems = 20, maxLength = 60) {
  if (!Array.isArray(value) || value.length > maxItems || value.some(v => typeof v !== 'string' || !v.trim() || v.trim().length > maxLength)) fail(label + '格式不正确');
  return [...new Set(value.map(v => v.trim()))];
}

export function price(value, label = '价格') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 10000 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-7) fail(label + '须为非负且最多两位小数的金额');
  return Math.round(value * 100) / 100;
}

export function profile(value) {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('偏好格式不正确');
  if (!['不辣', '微辣', '中辣', '特辣'].includes(value.spicyPreference)) fail('辣度偏好不正确');
  if (!['常规均衡', '高蛋白减脂', '养胃清淡', '放纵碳水', '经济实惠'].includes(value.dietaryGoal)) fail('饮食目标不正确');
  const range = value.budgetRange;
  if (!Array.isArray(range) || range.length !== 2) fail('预算范围不正确');
  range.forEach(v => price(v, '预算'));
  if (range[0] < 1 || range[1] > 200 || range[0] > range[1]) fail('预算应在1至200元且下限不超过上限');
  return {
    spicyPreference: value.spicyPreference,
    favoriteFlavors: strings(value.favoriteFlavors, '口味'),
    dislikedIngredients: strings(value.dislikedIngredients, '忌口'),
    budgetRange: [...range],
    dietaryGoal: value.dietaryGoal,
  };
}

export function photoUrls(value = []) {
  const urls = strings(value, '图片', 3, 2048);
  for (const item of urls) {
    if (/^\/api\/uploads\/[a-f0-9-]+\.(png|jpg|webp|gif)$/i.test(item)) continue;
    try {
      const url = new URL(item);
      if (url.protocol === 'https:' && !url.username && !url.password) continue;
    } catch { /* Invalid URL. */ }
    fail('图片须使用HTTPS地址或已上传图片');
  }
  return urls;
}

export function score(value, label) {
  if (!Number.isInteger(value) || value < 1 || value > 5) fail(label + '须为1至5的整数');
  return value;
}
