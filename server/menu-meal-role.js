// Inclusive source workbook rows labeled 另加、加料、单加、浇头、饮料 or similar.
const sideRows = {
  '金桂苑一楼_菜单价格汇总.xlsx': [[45, 45], [61, 65], [174, 178], [228, 244]],
  '金桂2楼食堂菜谱.xlsx': [
    [27, 36], [55, 65], [117, 128], [148, 157], [179, 181], [200, 202], [228, 239], [266, 280], [290, 298],
  ],
  '紫藤苑_店铺及菜品价格明细.xlsx': [
    [87, 87], [110, 118], [142, 144], [209, 225], [247, 247], [249, 249], [270, 283], [302, 307], [384, 386],
    [491, 494], [532, 538], [563, 570], [585, 591], [632, 639], [735, 739], [757, 762], [783, 787], [795, 796],
  ],
};

const mealTypes = new Set(['rice', 'noodles', 'dumplings', 'hotpot']);
const standaloneStaple = /^(?:白米饭|白饭|米饭|饭|面|面条|粉|米粉|米线|汤面|白粥|稀饭|馒头)$/;
const explicitSide = /额外加|单加|单份浇头|单点浇头|仅浇头|只要浇头|浇头单卖|另加|加料|加量|配菜|不带饭|不含饭|不配饭|不含主食/;

export function menuMealRole({ name, spec, source, dishType }) {
  const rowRef = /^用户提供的现场价目牌转录表《([^》]+)》，.+，第(\d+)行$/.exec(source || '');
  const rowNumber = Number(rowRef?.[2]);
  const ranges = rowRef && Object.hasOwn(sideRows, rowRef[1]) ? sideRows[rowRef[1]] : [];
  const fullName = name.normalize('NFKC');
  const portion = (spec || '').normalize('NFKC').trim();
  const descriptor = fullName + ' ' + portion;
  const mainName = fullName.replace(/\([^)]*\)\s*$/g, '').trim();
  if (ranges.some(([start, end]) => rowNumber >= start && rowNumber <= end) ||
      explicitSide.test(descriptor) || /(?:料|浇头|浇)$/.test(mainName) ||
      standaloneStaple.test(mainName) || dishType === 'drinks' ||
      /^(?:元\/|每)?(?:1|一)?[个只串片颗块]$/.test(portion) ||
      /^(?:卤蛋|茶叶蛋|鸡蛋|煎蛋|荷包蛋|酸菜|辣肉|杂酱|米饭)(?:\s|$)/.test(mainName)) {
    return 'side';
  }
  if (!portion && /^(?:泡面|荞麦面|.*粉丝包|干锅(?:土豆片|花菜))$/.test(mainName)) return 'unknown';
  if (mealTypes.has(dishType) || /配米饭|含米饭|带米饭|肉粥|杂粮煎饼|鸡蛋灌饼|卷饼|汉堡|饭团|双拼/.test(descriptor)) {
    return 'main';
  }
  return 'unknown';
}
