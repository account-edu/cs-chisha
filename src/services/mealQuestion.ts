import type { MenuDishType, Mvp2MealType } from './campusData';

const canteens = [
  ['紫藤', 'canteen-ziteng'], ['金桂', 'canteen-jingui'], ['云餐厅', 'canteen-jingui'],
  ['玉兰', 'canteen-yulan'], ['海棠', 'canteen-haitang'],
];
const types: Array<[RegExp, MenuDishType]> = [
  [/套餐|盖饭|米饭|炒饭|拌饭/, 'rice'], [/馄饨|云吞|饺子|水饺/, 'dumplings'],
  [/面条|吃面|汤面|米线|米粉|螺蛳粉/, 'noodles'], [/麻辣烫|香锅|火锅|砂锅/, 'hotpot'],
  [/炒菜|卤味/, 'cooked'], [/喝汤|喝粥|汤粥/, 'soup'], [/点心|小吃/, 'snacks'],
  [/饮料|饮品|奶茶|甜品/, 'drinks'],
];
const meals: Array<[RegExp, Mvp2MealType]> = [
  [/早餐|早饭/, 'breakfast'], [/午餐|午饭/, 'lunch'],
  [/晚餐|晚饭/, 'dinner'], [/夜宵|加餐/, 'snack'],
];

export function readMealQuestion(question: string) {
  const text = question.normalize('NFKC').trim();
  const budget = text.match(/(?:预算\s*)?(\d+(?:\.\d+)?)\s*(?:元|块)/)?.[1] ??
    text.match(/预算\s*(\d+(?:\.\d+)?)/)?.[1];
  const canteenId = canteens.find(([name]) => text.includes(name))?.[1];
  const dishType = types.find(([pattern]) => pattern.test(text))?.[1];
  const mealType = meals.find(([pattern]) => pattern.test(text))?.[1];
  const mild = /不辣|免辣|不要辣|不吃辣|不能吃辣/.test(text);
  const restrictionText = text.replace(/不辣|免辣|不要辣|不吃辣|不能吃辣/g, '');
  const hardDiet = /过敏|忌|不能|不吃|不喝|不要|不加|不含|无麸质|素食|清真|乳糖|低盐|少糖|去掉|避免/.test(restrictionText);
  const tasteCodes = [
    ...(/清淡/.test(text) || mild ? ['light'] : []),
    ...(/酸甜|甜口|糖醋/.test(text) ? ['sweet'] : []),
    ...(/鲜香|葱香|蒜香/.test(text) ? ['savory'] : []),
    ...(!mild && /辣/.test(text) ? ['spicy'] : []),
  ];
  return { budget, canteenId, dishType, mealType, mild, hardDiet, tasteCodes,
    matched: Boolean(budget || canteenId || dishType || mealType || tasteCodes.length || hardDiet) };
}
