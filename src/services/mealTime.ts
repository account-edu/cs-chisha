import type { DiningRecord } from '../types';

export type MealType = DiningRecord['mealType'];

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐',
};

/** 按北京时间推断当前餐次：05–10 早餐，10–15 午餐，15–21 晚餐，其余加餐 */
export function inferMealType(now: Date = new Date(), timeZone = 'Asia/Shanghai'): MealType {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  if (hour >= 5 && hour < 10) return 'breakfast';
  if (hour >= 10 && hour < 15) return 'lunch';
  if (hour >= 15 && hour < 21) return 'dinner';
  return 'snack';
}
