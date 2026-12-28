export interface ChatDish {
  dishId: string;
  name: string;
  stallId: string;
  stallName: string;
  canteenName: string;
  floor: string | null;
  priceFen: number;
}

export async function requestMealChat(
  suffix: '' | '/unlock',
  payload: { code: string; history?: Array<{ role: string; text: string }> }
): Promise<{ reply: string; items: ChatDish[] }> {
  const base = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
  const response = await fetch(`${base}/api/menu-chat${suffix}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.message || '暂时无法连接干饭百事通。');
    if (response.status === 403) error.name = 'MenuChatAccessError';
    throw error;
  }
  return result;
}
