import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, LockKeyhole, MessageCircle, RotateCcw } from 'lucide-react';
import { StudentDishCard } from '../explore/FormalCatalogPanel';
import { requestMealChat, type ChatDish } from '../../services/mealChat';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  items?: ChatDish[];
}

const prompts = [
  '金桂苑 15 元以内，推荐一份清淡的午餐。',
  '想去紫藤苑吃面，有哪些香辣的选择？',
  '今天想吃馄饨，哪个档口有，多少钱？',
  '我想吃米饭，预算 20 元，给我两道可以比较的菜。',
];

export function MealChat() {
  const code = useRef('');
  const list = useRef<HTMLDivElement>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, busy]);

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const field = event.currentTarget.elements.namedItem('code') as HTMLInputElement;
    const value = field.value.trim();
    setBusy(true);
    setError('');
    try {
      await requestMealChat('/unlock', { code: value });
      code.current = value;
      field.value = '';
      setUnlocked(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '暂时无法解锁。');
    } finally {
      setBusy(false);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy || !unlocked) return;
    const next: Message[] = [...messages, { role: 'user', text }];
    setMessages(next);
    setDraft('');
    setBusy(true);
    setError('');
    const history = next.slice(-10).map(({ role, text: content, items }) => ({
      role,
      text: [content, items?.map((dish, index) =>
        `${index + 1}. ${dish.name}（${dish.canteenName} ${dish.stallName}，${dish.priceFen / 100} 元）`).join('\n')]
        .filter(Boolean).join('\n').slice(0, 1600),
    }));
    try {
      const reply = await requestMealChat('', { code: code.current, history });
      setMessages([...next, { role: 'assistant', text: reply.reply, items: reply.items }]);
    } catch (cause) {
      setMessages(messages);
      setDraft(text);
      setError(cause instanceof Error ? cause.message : '暂时无法回复，请重试。');
      if (cause instanceof Error && cause.name === 'MenuChatAccessError') {
        code.current = '';
        setUnlocked(false);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-10" aria-labelledby="meal-chat-title">
      <header className="mb-5 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-[#e5ecdc] p-3 text-[#234d40]"><MessageCircle className="h-6 w-6" /></div>
          <div>
            <h1 id="meal-chat-title" className="text-2xl font-bold text-[#253a32] sm:text-3xl">干饭百事通</h1>
            <p className="mt-0.5 text-sm text-[#596a55]">聊聊这一顿，看看奉贤食堂有什么适合你。</p>
          </div>
        </div>
        {unlocked && messages.length > 0 && (
          <button type="button" disabled={busy} onClick={() => { setMessages([]); setDraft(''); setError(''); }}
            className="mt-2 inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#dce3d0] px-2 py-1.5 text-xs text-[#234d40] disabled:opacity-50">
            <RotateCcw className="h-3.5 w-3.5" /> 新对话
          </button>
        )}
      </header>

      <div className="overflow-hidden rounded-2xl border border-[#dce3d0] bg-[#fffefa]">
        {!unlocked ? (
          <form onSubmit={unlock} className="mx-auto max-w-lg space-y-4 p-6 sm:p-10">
            <label className="flex items-center gap-2 text-sm font-bold text-[#253a32]" htmlFor="meal-chat-code">
              <LockKeyhole className="h-4 w-4" /> 网页 AI 专用口令
            </label>
            <input id="meal-chat-code" name="code" type="password" autoComplete="off" required
              pattern="[a-f0-9]{32}" maxLength={32}
              className="w-full rounded-xl border border-[#d6dfd0] bg-white px-4 py-3 text-sm" />
            <p className="text-xs text-[#596a55]">对话和公开菜单会交给 DeepSeek 处理。请勿输入学号、手机号或其他私人信息。</p>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button disabled={busy} className="rounded-xl bg-[#234d40] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              {busy ? '正在验证…' : '解锁对话'}
            </button>
          </form>
        ) : (
          <>
            <div ref={list} role="log" aria-label="菜品对话" className="max-h-[54vh] min-h-52 space-y-4 overflow-y-auto p-4 sm:p-6">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[#253a32]">你今天想吃什么？</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {prompts.map(prompt => (
                      <button key={prompt} type="button" onClick={() => setDraft(prompt)}
                        className="rounded-xl border border-[#dce3d0] bg-[#f5f7f0] px-3 py-2.5 text-left text-sm text-[#234d40] hover:bg-[#e8efdf]">
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map(({ role, text, items }, index) => (
                <div key={index} className={role === 'user' ? 'ml-auto max-w-[88%]' : 'mr-auto max-w-full sm:max-w-[88%]'}>
                  <p className={`whitespace-pre-wrap break-words rounded-xl px-4 py-2.5 text-sm leading-relaxed ${role === 'user'
                    ? 'bg-[#234d40] text-white' : 'bg-[#eef2e8] text-[#253a32]'}`}>{text}</p>
                  {!!items?.length && (
                    <div className="mt-2 divide-y divide-[#ecefe5] rounded-xl border border-[#dce3d0] bg-white">
                      {items.map(item => <StudentDishCard key={item.dishId} {...item} />)}
                    </div>
                  )}
                </div>
              ))}
              {busy && <p role="status" className="text-sm text-[#596a55]">正在查看菜单并组织回复…</p>}
            </div>
            <form onSubmit={send} className="space-y-2 border-t border-[#dce3d0] bg-[#f5f7f0] p-4 sm:p-6">
              {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
              <div className="flex items-end gap-2">
                <textarea aria-label="向干饭百事通提问" placeholder="说说你的预算、口味，或者接着问上一道菜"
                  className="min-w-0 flex-1 rounded-xl border border-[#d6dfd0] bg-white px-3 py-2.5 text-sm"
                  rows={2} maxLength={500} value={draft} onChange={event => setDraft(event.target.value)} disabled={busy} />
                <button type="submit" disabled={!draft.trim() || busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#234d40] px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  <ArrowUp className="h-4 w-4" /> 发送
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
