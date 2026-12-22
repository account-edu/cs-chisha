// 调研来源弹窗展示的最近一次现场核验快照（避免在页面组件里散落会过期的硬编码数字）
// 更新时机：完成新的真实窗口采集与线上验收后同步修改日期、窗口与菜品数。
export const researchSnapshot = {
  verifiedDate: '2026-11-24',
  verifiedWindowCount: 1,
  verifiedDishCount: 17,
  verifiedWindow: '紫藤苑食堂二楼梅花餐厅 · 隆江猪脚饭',
  canteenDirectoryCount: 4,
  officialSourceCount: 3,
} as const;
