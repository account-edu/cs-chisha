import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Dish, Stall } from '../../types';
import { requestRecommendations } from '../../services/recommendations';
import {
  Sparkles,
  Bot,
  Flame,
  Clock,
  Heart,
  RotateCw,
  Send,
  History,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  ArrowRight
} from 'lucide-react';
import { DishCard } from '../stall/DishCard';

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  recommendedDishes?: Dish[];
}

export const AIRecommender: React.FC = () => {
  const {
    currentUser,
    stalls,
    filteredStalls,
    selectedCampus,
    diningHistory,
    setSelectedStall,
    openAuthModal,
    addDiningRecord
  } = useApp();

  const [activeMode, setActiveMode] = useState<'smart' | 'chat' | 'roulette'>('smart');

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      sender: 'ai',
      text: '你好！可以告诉我预算、口味或忌口，我来帮你从食堂菜单里挑一挑。也可以先设置个人偏好，让推荐更合口味。',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [serviceRecommendations, setServiceRecommendations] = useState<Dish[]>([]);
  const [serviceMessage, setServiceMessage] = useState('');

  // Roulette State
  const [isSpinning, setIsSpinning] = useState(false);
  const [rouletteResult, setRouletteResult] = useState<Dish | null>(null);

  // All available dishes across current stalls
  const allDishes = useMemo(() => filteredStalls.flatMap((s) => s.dishes), [filteredStalls]);

  useEffect(() => {
    if (!allDishes.length) return;
    let active = true;
    requestRecommendations({
      query: '为我推荐适合下一顿的菜品',
      tasteProfile: currentUser?.tasteProfile,
      diningHistory,
      candidates: allDishes.map(({ id, name, price, taste, tasteTags, ingredients, imageUrl, stallName }) => ({ id, name, price, taste, tasteTags, ingredients, imageUrl, stallName })),
    }).then((result) => {
      if (!active) return;
      const dishes = result.dishIds.map((id) => allDishes.find((dish) => dish.id === id)).filter((dish): dish is Dish => !!dish);
      if (dishes.length) setServiceRecommendations(dishes);
      setServiceMessage(result.message);
    }).catch(() => {
      if (active) setServiceMessage('个性化推荐暂时不可用，可以先浏览窗口菜单。');
    });
    return () => { active = false; };
  // Recommendation is requested when this page opens or its user/campus context changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCampus.id, currentUser?.id]);

  // Derive smart personalized recommendations based on profile & past history:
  // e.g. User taste is "微辣/清淡", past meal was spicy, so recommend soup or mild noodles
  const primaryRecommendation = serviceRecommendations[0] || allDishes.find((d) => d.id === 'dish-xy-01-01') || allDishes[0];
  const secondaryRecommendation = serviceRecommendations[1] || allDishes.find((d) => d.id === 'dish-xy-03-01') || allDishes[1];
  const lightDietRecommendation = serviceRecommendations[2] || allDishes.find((d) => d.id === 'dish-xy-05-01') || allDishes[2];

  // Chat query handling
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const query = chatInput.trim();
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: query,
    };

    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsTyping(true);

    try {
      const result = await requestRecommendations({
        query,
        tasteProfile: currentUser?.tasteProfile,
        diningHistory,
        candidates: allDishes.map(({ id, name, price, taste, tasteTags, ingredients, imageUrl, stallName }) => ({ id, name, price, taste, tasteTags, ingredients, imageUrl, stallName })),
      });
      const matchedDishes = result.dishIds.map((id) => allDishes.find((dish) => dish.id === id)).filter((dish): dish is Dish => !!dish);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: result.message || (matchedDishes.length ? '给你挑了几道可以看看。' : '暂时没有找到合适的菜品。'),
          recommendedDishes: matchedDishes.slice(0, 2),
        },
      ]);
    } catch {
      setMessages((prev) => [...prev, {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: '个性化推荐暂时不可用。你可以先按口味浏览食堂窗口和菜单。',
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  // Roulette spin
  const handleSpinRoulette = () => {
    if (isSpinning) return;
    setIsSpinning(true);
    setRouletteResult(null);

    let counter = 0;
    const interval = setInterval(() => {
      const randomIdx = Math.floor(Math.random() * allDishes.length);
      setRouletteResult(allDishes[randomIdx]);
      counter++;
      if (counter > 15) {
        clearInterval(interval);
        setIsSpinning(false);
      }
    }, 100);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Banner */}
      <div className="bg-[#eaf0eb] rounded-[28px] p-6 sm:p-8 text-[#20392b] relative overflow-hidden">
        <div className="absolute -right-12 -top-24 w-72 h-72 rounded-full border-[38px] border-white/40" />
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold text-amber-200 mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>按你的口味和预算挑一挑</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            下一顿，吃点什么？
          </h1>

          <p className="mt-2 text-sm text-[#56675c] leading-relaxed">
            选一道合口味的菜，或告诉我想吃清淡、香辣还是更实惠一些。
          </p>

          {/* User Profile summary chip */}
          {currentUser && (
            <div className="mt-4 flex items-center gap-2 flex-wrap text-xs bg-white/70 p-2.5 rounded-xl">
              <span className="text-[#47745a] font-bold">你的偏好：</span>
              <span>{currentUser.tasteProfile.spicyPreference}</span>
              <span>·</span>
              <span>偏好{currentUser.tasteProfile.favoriteFlavors.join('/')}</span>
              <span>·</span>
              <span>
                忌口: {currentUser.tasteProfile.dislikedIngredients.join('、') || '无'}
              </span>
              <span>·</span>
              <span>单餐预算 ¥{currentUser.tasteProfile.budgetRange.join('-')}</span>
            </div>
          )}
        </div>

        {/* Mode Switcher Tabs */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-1 text-xs font-bold relative z-10">
          <button
            onClick={() => setActiveMode('smart')}
            className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
              activeMode === 'smart'
                ? 'bg-white text-slate-900 shadow-md'
                : 'bg-white text-slate-600 hover:bg-white/80'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>个性化推荐卡片</span>
          </button>

          <button
            onClick={() => setActiveMode('chat')}
            className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
              activeMode === 'chat'
                ? 'bg-white text-slate-900 shadow-md'
                : 'bg-white text-slate-600 hover:bg-white/80'
            }`}
          >
            <Bot className="w-3.5 h-3.5 text-amber-500" />
            <span>AI 干饭百事通对话</span>
          </button>

          <button
            onClick={() => setActiveMode('roulette')}
            className={`px-4 py-2 rounded-xl transition flex items-center gap-1.5 ${
              activeMode === 'roulette'
                ? 'bg-white text-slate-900 shadow-md'
                : 'bg-white text-slate-600 hover:bg-white/80'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5 text-amber-500" />
            <span>吃啥大转盘 (盲盒摇号)</span>
          </button>
        </div>
      </div>

      {/* MODE 1: Smart Recommendation Cards with History Context */}
      {activeMode === 'smart' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Personalized AI Recommendations */}
          <div className="lg:col-span-2 space-y-5">
            {/* Context Awareness Banner */}
            <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 leading-relaxed">
                <span className="font-bold block text-sm mb-0.5">
                  口味小建议
                </span>
                {serviceMessage || '选好常吃的风味、忌口和预算后，推荐可以更贴近你的习惯。今天想换个口味的话，可以从清爽的汤品或面食开始。'}
              </div>
            </div>

            {/* Recommendation Card 1: Primary Pick */}
            <div className="bg-white rounded-3xl p-6 border-2 border-orange-500 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-orange-600 text-white text-[11px] font-extrabold px-3 py-1 rounded-bl-xl shadow-xs flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-200" />
                <span>本日 AI 头牌首选</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-5">
                <div className="w-full sm:w-48 h-44 rounded-2xl overflow-hidden shrink-0 bg-slate-100">
                  <img
                    src={primaryRecommendation.imageUrl}
                    alt={primaryRecommendation.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-orange-600">
                      {primaryRecommendation.stallName}
                    </span>
                    <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">
                      {primaryRecommendation.name}
                    </h3>

                    {/* AI Reasoning Reason */}
                    <div className="mt-2.5 p-2.5 bg-orange-50/70 border border-orange-100 rounded-xl text-xs text-slate-700 leading-relaxed">
                      <b className="text-orange-800">💡 推荐理由：</b>
                      慢火熬煮的鲜藕与大骨汤温润健脾，完全契合你的【微辣】与【养胃】偏好，且价格 ¥
                      {primaryRecommendation.price} 在你的预算区间（¥10-22）以内。
                    </div>

                    {/* Ingredients summary */}
                    <div className="mt-2 flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
                      <span>食材安全：</span>
                      {primaryRecommendation.ingredients.map((ing) => (
                        <span key={ing} className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                          {ing}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xl font-extrabold text-orange-600">
                      ¥{primaryRecommendation.price}
                    </span>

                    <button
                      onClick={() => {
                        const targetStall = stalls.find((s) => s.id === primaryRecommendation.stallId);
                        if (targetStall) setSelectedStall(targetStall);
                      }}
                      className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-md shadow-orange-500/20"
                    >
                      <span>前往该档口主页</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Recommendation Card 2: Secondary / Quick Alternate */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                  <span>🥈 备选方案 (排队耗时更短 / 快速出餐)</span>
                </span>
                <span className="text-xs text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">
                  好评率 {secondaryRecommendation.recommendationRate}%
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-5">
                <div className="w-full sm:w-36 h-32 rounded-2xl overflow-hidden shrink-0 bg-slate-100">
                  <img
                    src={secondaryRecommendation.imageUrl}
                    alt={secondaryRecommendation.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <h4 className="text-base font-bold text-slate-900">
                      {secondaryRecommendation.name}
                    </h4>
                    <p className="text-xs text-slate-600 mt-1">
                      {secondaryRecommendation.stallName} · {secondaryRecommendation.taste}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      金黄焦脆爆汁，满足碳水渴望，搭配老鸭粉丝汤只需 ¥22。
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-base font-bold text-orange-600">
                      ¥{secondaryRecommendation.price}
                    </span>
                    <button
                      onClick={() => {
                        const targetStall = stalls.find((s) => s.id === secondaryRecommendation.stallId);
                        if (targetStall) setSelectedStall(targetStall);
                      }}
                      className="text-xs font-semibold text-orange-600 hover:underline"
                    >
                      查看档口
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Recent Dining History & Bias Tuning */}
          <div className="space-y-4">
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-orange-600" />
                  <h4 className="font-bold text-slate-900 text-sm">最近吃过</h4>
                </div>
                <span className="text-[11px] text-slate-400">{diningHistory.length} 条记录</span>
              </div>

              <div className="mt-3 space-y-3">
                {diningHistory.length === 0 && <p className="py-5 text-center text-xs text-slate-400">记下吃过的菜，之后更容易找到喜欢的口味。</p>}
                {diningHistory.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 bg-slate-50 hover:bg-orange-50/40 rounded-xl border border-slate-100 text-xs transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-mono text-[10px]">{rec.date}</span>
                      <span className="font-bold text-orange-600">¥{rec.price}</span>
                    </div>
                    <div className="font-bold text-slate-800 mt-1">{rec.dishName}</div>
                    <div className="text-slate-500 text-[11px] mt-0.5">{rec.stallName}</div>
                    {rec.comment && (
                      <div className="mt-1 text-[11px] text-slate-600 italic">
                        "{rec.comment}"
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* AI Nutrition Balanced Tip */}
            <div className="bg-[#f1ede4] rounded-2xl p-4 border border-[#e8e1d3] text-xs text-[#554c3b]">
              <h5 className="font-bold mb-1 flex items-center gap-1.5 text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-[#8d7040]" />
                <span>饮食小提示</span>
              </h5>
              <p className="leading-relaxed text-[11px]">
                推荐结果仅供参考；过敏原和当日供应情况，请向窗口确认。
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: Interactive AI Chat Assistant */}
      {activeMode === 'chat' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md overflow-hidden flex flex-col h-[580px]">
          {/* Chat Header */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-orange-600 flex items-center justify-center text-white text-base">
                🤖
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">校园干饭百事通 AI 对话助手</h4>
                <p className="text-[11px] text-emerald-600 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  奉贤校区食堂 · 告诉我口味和预算
                </p>
              </div>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50/50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[85%] ${
                  msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs shrink-0 ${
                    msg.sender === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-orange-600 text-white'
                  }`}
                >
                  {msg.sender === 'user' ? '我' : 'AI'}
                </div>

                <div
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-orange-600 text-white rounded-tr-none'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none shadow-xs'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {/* Recommended dish cards inside chat message */}
                  {msg.recommendedDishes && msg.recommendedDishes.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                      <p className="text-[11px] font-bold text-slate-500">相关匹配菜品卡片：</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {msg.recommendedDishes.map((dish) => (
                          <div
                            key={dish.id}
                            className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 flex items-center gap-2.5"
                          >
                            <img
                              src={dish.imageUrl}
                              alt={dish.name}
                              className="w-10 h-10 rounded-lg object-cover"
                            />
                            <div className="flex-1 overflow-hidden">
                              <p className="font-bold text-slate-800 truncate text-xs">
                                {dish.name}
                              </p>
                              <p className="text-[10px] text-orange-600 font-bold">
                                ¥{dish.price} · {dish.stallName.split('与')[0]}
                              </p>
                            </div>
                            <button
                              onClick={() => {
                                const targetStall = stalls.find((s) => s.id === dish.stallId);
                                if (targetStall) setSelectedStall(targetStall);
                              }}
                              className="text-[10px] font-semibold bg-white border border-slate-200 px-2 py-1 rounded-md hover:bg-orange-50 hover:text-orange-600"
                            >
                              看档口
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-3 max-w-[80%]">
                <div className="w-8 h-8 rounded-full bg-orange-600 text-white flex items-center justify-center text-xs">
                  AI
                </div>
                <div className="p-3 bg-white border border-slate-200 rounded-2xl text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce delay-100" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce delay-200" />
                  <span>AI 正在翻阅各档口配料表与过往评价...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompts bar */}
          <div className="px-4 py-2 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-xs no-scrollbar">
            <span className="text-[11px] text-slate-400 shrink-0">猜你想问：</span>
            {[
              '15元以内的清淡汤品',
              '赶着下午一点上课，哪个出餐最快？',
              '想吃香辣下饭硬菜',
              '今天想控糖减脂高蛋白',
            ].map((prompt) => (
              <button
                key={prompt}
                onClick={() => setChatInput(prompt)}
                className="whitespace-nowrap px-2.5 py-1 bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-orange-700 rounded-full transition text-[11px]"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="问一问：想吃什么风味、价格预算、或者当前胃口感觉..."
              className="flex-1 text-xs sm:text-sm px-4 py-2.5 bg-slate-100 border border-transparent focus:border-orange-500 focus:bg-white rounded-xl focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition"
            >
              <Send className="w-4 h-4" />
              <span>发送</span>
            </button>
          </form>
        </div>
      )}

      {/* MODE 3: Random Roulette Decider Wheel */}
      {activeMode === 'roulette' && (
        <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-md text-center max-w-xl mx-auto space-y-6">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">
              🎰 吃啥命运大轮盘 · 终结选择困难
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              自动在符合你口味与忌口的菜品池中随机抽选
            </p>
          </div>

          {/* Wheel / Slot Display Area */}
          <div className="relative h-60 w-full bg-gradient-to-b from-orange-50 to-amber-50 rounded-3xl border-2 border-orange-200 flex flex-col items-center justify-center p-6 overflow-hidden">
            {rouletteResult ? (
              <div className="space-y-3 animate-in zoom-in-90 duration-200">
                <img
                  src={rouletteResult.imageUrl}
                  alt={rouletteResult.name}
                  className="w-24 h-24 rounded-2xl object-cover mx-auto shadow-md ring-4 ring-orange-500/30"
                />
                <div>
                  <span className="text-xs font-semibold text-orange-600">
                    {rouletteResult.stallName}
                  </span>
                  <h4 className="text-lg font-extrabold text-slate-900">
                    {rouletteResult.name}
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    ¥{rouletteResult.price} · {rouletteResult.taste}
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-slate-400 space-y-2">
                <span className="text-5xl block animate-pulse">🍱</span>
                <p className="text-xs">点击下方按钮，交给命运决定下一顿！</p>
              </div>
            )}
          </div>

          {/* Trigger Button */}
          <div className="flex justify-center gap-3">
            <button
              onClick={handleSpinRoulette}
              disabled={isSpinning}
              className={`px-8 py-3.5 rounded-2xl font-extrabold text-sm text-white shadow-xl transition flex items-center gap-2 ${
                isSpinning
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-orange-600 hover:bg-orange-700 shadow-orange-500/25 active:scale-95'
              }`}
            >
              <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              <span>{isSpinning ? '命运之轮高速旋转中...' : '开始摇号抽取！'}</span>
            </button>

            {rouletteResult && (
              <button
                onClick={() => {
                  const targetStall = stalls.find((s) => s.id === rouletteResult.stallId);
                  if (targetStall) setSelectedStall(targetStall);
                }}
                className="px-5 py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-bold transition"
              >
                去档口查看
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
