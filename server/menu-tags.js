export const menuHeatValues = new Set(['spicy', 'mild', 'unknown']);

const ingredientPatterns = {
  peanut: /花生|落花生/,
  tree_nut: /核桃|腰果|杏仁|巴旦木|榛子|开心果|松子/,
  sesame: /芝麻|麻酱|麻油/,
  soy: /黄豆|豆腐|豆浆|豆皮|腐竹|豆干|豆乳|酱油/,
  egg: /鸡蛋|鸭蛋|鹌鹑蛋|荷包蛋|炒蛋|煎蛋|卤蛋|茶叶蛋|蛋黄|蛋羹|鸡蛋饼|蛋炒饭/,
  dairy: /牛奶|奶酪|芝士|奶油|乳酪|酸奶|炼乳|黄油/,
  gluten: /小麦|面筋|麦麸|麦芽|大麦|黑麦/,
  coriander: /香菜|芫荽/,
  seafood: /海鲜|虾|蟹|鱿鱼|章鱼|墨鱼|花甲|蛤蜊|扇贝|生蚝|带鱼|鳕鱼|鲳鱼|三文鱼/,
  fish: /鲈鱼|鲫鱼|草鱼|黑鱼|带鱼|鳕鱼|鲳鱼|三文鱼|鱼排|鱼片|鱼丸/,
  shellfish: /虾|蟹|鱿鱼|章鱼|墨鱼|花甲|蛤蜊|扇贝|生蚝/,
  pork: /猪|五花肉|叉烧|培根/,
  beef: /牛肉|牛腩|牛排|牛肚|牛杂|肥牛|牛筋/,
  lamb: /羊肉|羊排|羊杂/,
  chicken: /鸡肉|鸡排|鸡丝|鸡丁|鸡腿|鸡翅|鸡块|鸡胸|鸡柳|鸡架|鸡胗|黄焖鸡/,
};

export function deriveMenuTags(name, spec) {
  const menuText = [name, spec].filter(Boolean).join(' ').normalize('NFKC');
  const mild = /不辣|免辣|无辣|去辣|清淡/.test(menuText);
  const positiveText = menuText.replace(/(?:不辣|免辣|无辣|去辣)/g, ' ');
  const spicy = /辣|剁椒|泡椒|红油|小米椒/.test(positiveText);
  const heat = spicy === mild ? 'unknown' : spicy ? 'spicy' : 'mild';
  const tasteCodes = [];
  if (heat === 'spicy') tasteCodes.push('spicy');
  if (heat === 'mild' || /清蒸|清炖|白灼|清汤/.test(menuText)) tasteCodes.push('light');
  if (/鲜香|葱香|蒜香|酱香/.test(menuText)) tasteCodes.push('savory');
  if (/酸甜|糖醋|甜口|蜜汁|桂花/.test(menuText)) tasteCodes.push('sweet');
  const ingredientText = menuText.replace(/(?:不含|不要|不加|去掉|去除|无|免)[^\s、，,；;/（）()＋+]+/g, ' ');
  const mentionedIngredients = Object.entries(ingredientPatterns)
    .filter(([, pattern]) => pattern.test(ingredientText))
    .map(([code]) => code);
  return {
    version: 'menu-text-v1',
    basis: 'menu_text',
    heat,
    tasteCodes,
    mentionedIngredients,
    ingredientList: 'unknown',
    crossContact: 'unknown',
  };
}
