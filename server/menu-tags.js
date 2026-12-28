import dishTypes from '../src/data/menu-dish-types.json' with { type: 'json' };
import { menuMealRole } from './menu-meal-role.js';

export const menuHeatValues = new Set(['spicy', 'mild', 'unknown']);
export const menuDishTypeValues = new Set(Object.keys(dishTypes));

// Match more specific forms first, so 馄饨汤 and 牛肉汤面 keep their main category.
const dishTypePatterns = [
  ['rice', /套餐|盖浇|烧腊饭|盖饭|拌饭|炒饭|米饭|白饭|煲仔饭|[肉鸡鸭鹅鱼虾蛋肠排腿肘脚牛羊猪菜杂肉骨汁豆花咖喱麦椒]饭|饭[（(／/\s]*$/],
  ['dumplings', /馄饨|云吞|抄手|水饺|蒸饺|煎饺|锅贴|饺子|云饺|汤饺/],
  ['noodles', /米线|米粉|河粉|螺蛳粉|酸辣粉|土豆粉|红薯粉|粉丝|肠粉|粉面|面条|[炒拉拌汤泡]面|面[（(／/\s]*$/],
  ['hotpot', /麻辣烫|麻辣拌|麻辣香锅|冒菜|火锅|干锅|砂锅煲|砂锅/],
  ['drinks', /奶茶|咖啡|豆浆|豆奶|牛奶|酸奶|可乐|雪碧|矿泉水|果汁|柠檬茶|冰红茶|椰汁|糖水|冰粉|布丁|奶昔|奶冻|仙草|冰淇淋/],
  ['soup', /[粥羹]|例汤|汤[（(／/\s]*$/],
  ['snacks', /包子|小笼|汤包|[菜肉奶豆]包|[饼糕]|馒头|烧卖|生煎|油条|薯条|汉堡|鸡排|鸡米花|炸鸡|蛋挞|面包|[炸烤]串|烤肠|饭团|烤红薯|小吃/],
  ['cooked', /[炒卤蒸煮炖烧炝焖煎炸拌]|烧腊|叉烧|[猪牛羊]肉|肥牛|[鸡鸭]腿|鸡[排丝丁翅块]|鱼[排丸片]|猪[肘脚]|鸡蛋|花菜|土豆丝|素菜|小菜/],
];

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

export function deriveMenuTags(name, spec, source) {
  const menuText = [name, spec].filter(Boolean).join(' ').normalize('NFKC');
  // The dish name takes precedence over size notes in the spec.
  const typeText = name.normalize('NFKC').replace(/\([^)]*\)\s*$/g, '').trim();
  const dishType = dishTypePatterns.find(([, pattern]) => pattern.test(typeText))?.[0] || 'other';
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
    dishType,
    mealRole: menuMealRole({ name, spec, source, dishType }),
    tasteCodes,
    mentionedIngredients,
    ingredientList: 'unknown',
    crossContact: 'unknown',
  };
}
