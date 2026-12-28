import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Filter,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  buildM01SelectionRequest,
  FormalCatalogItem,
  formatCatalogPrice,
  getFormalCatalog,
  MEAL_TYPE_LABELS,
  MenuDishType,
  MenuHeat,
  Mvp2ApiError,
  Mvp2MealType,
  Mvp2RecommendationRequest,
  Mvp2RecommendationResponse,
  parseDietaryConstraintsInput,
  PRESET_DIETARY_OPTIONS,
  PRESET_TASTE_OPTIONS,
  submitMvp2Recommendations,
} from '../../services/campusData';
import { Link } from '../../context/RouterContext';
import { canteenDirectory } from '../../data/canteenDirectory';
import dishTypes from '../../data/menu-dish-types.json';
import { readMealQuestion } from '../../services/mealQuestion';
import { useApp } from '../../context/AppContext';
import { resolveCandidateStallId } from '../../services/stallLinks';

interface SelectionSubmission {
  request: Mvp2RecommendationRequest;
  rawForm: {
    mealType: Mvp2MealType;
    budgetYuan: string;
    canteenId: string;
    stallId: string;
    selectedTasteCodes: string[];
    selectedDietaryCodes: string[];
    customDietaryText: string;
  };
}

interface FormalCatalogPanelProps {
  assistant?: boolean;
  campusId?: string;
  stalls?: Array<{ id: string; name: string; areaId?: string; areaName?: string }>;
  onResultHandOff?: (payload: SelectionSubmission & { response: Mvp2RecommendationResponse }) => void;
}

export function StudentDishCard({ name, stallName, canteenName, floor, priceFen, stallId }: {
  name: string;
  stallName?: string;
  canteenName?: string;
  floor?: string | null;
  priceFen: number | null;
  stallId?: string | null;
}) {
  const price = formatCatalogPrice(priceFen);
  const positionText = [stallName, canteenName, floor].filter(Boolean).join(' · ');
  return (
    <article className="flex items-start justify-between gap-3 p-4">
      <div className="min-w-0 space-y-1">
        <h3 className="break-words text-sm font-bold text-[#253a32]">{name}</h3>
        {stallId ? (
          <Link
            to={{ name: 'stall', stallId }}
            aria-label={`查看档口：${stallName || positionText}`}
            className="inline-block max-w-full break-words text-xs text-[#617158] underline decoration-[#cfd8c4] underline-offset-2 hover:text-[#234d40] hover:decoration-[#234d40]"
          >
            {positionText || '查看档口'}
          </Link>
        ) : (
          <p className="text-xs text-[#617158]">{positionText}</p>
        )}
      </div>
      <span className={`shrink-0 whitespace-nowrap font-bold ${price.isUnknown ? 'text-xs text-amber-800' : 'text-sm text-[#bd4a2f]'}`}>
        {price.text}
      </span>
    </article>
  );
}

const CANTEEN_OPTIONS = [
  { id: '', name: '全部奉贤食堂' },
  ...canteenDirectory.filter(canteen => canteen.id.startsWith('canteen-')),
];
const DISH_TYPE_OPTIONS: Array<{ value: MenuDishType | ''; label: string }> = [
  { value: '', label: '全部类型' },
  ...Object.entries(dishTypes).map(([value, label]) => ({ value: value as MenuDishType, label })),
];
const CATALOG_PAGE_SIZE = 20;

const REASON_CODE_LABELS: Record<string, { title: string; desc: string }> = {
  catalog_empty: {
    title: '暂无已核验菜品',
    desc: '奉贤校区正式目录当前尚无通过核验的菜品记录（演示与待审核记录已隔离）。',
  },
  no_match: {
    title: '没有符合条件的菜品',
    desc: '当前条件下没有匹配的主菜，请调整菜品类型或其他筛选条件。',
  },
  over_budget: {
    title: '预算内没有菜品',
    desc: '当前范围内有可比较的堂食常规价规格，但均超出所填预算上限（系统不会用外卖价替代堂食价）。',
  },
  evidence_insufficient: {
    title: '证据不足，无法确认符合所填忌口',
    desc: '包含未识别的硬性忌口或候选缺少配料与交叉接触证据，系统不会自动忽略或放宽忌口限制。',
  },
  no_supply: {
    title: '该餐次没有符合条件的可用菜品',
    desc: '符合预算与忌口的正式规格当前均明确停售、售罄或关闭。',
  },
};

export const FormalCatalogPanel: React.FC<FormalCatalogPanelProps> = ({
  assistant = false,
  campusId = 'shnu-fengxian',
  stalls = [],
  onResultHandOff,
}) => {
  const { currentUser, openAuthModal } = useApp();
  const [question, setQuestion] = useState('');
  const [questionStatus, setQuestionStatus] = useState('');
  const [allowAI, setAllowAI] = useState(false);
  const aiAccessInput = useRef<HTMLInputElement>(null);
  const selectionFormRef = useRef<HTMLFormElement>(null);
  // Catalog filter & pagination state
  const [canteenId, setCanteenId] = useState<string>('');
  const [stallId, setStallId] = useState<string>('');
  const [heat, setHeat] = useState<MenuHeat | ''>('');
  const [dishType, setDishType] = useState<MenuDishType | ''>('');
  const canteenAreaId = canteenDirectory.find(canteen => canteen.id === canteenId)?.areaId;
  const selectableStalls = stalls.filter(stall => !canteenAreaId || stall.areaId === canteenAreaId);
  const [keyword, setKeyword] = useState<string>('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [pagination, setPagination] = useState({ page: 1, totalPages: 0, totalItems: 0 });
  const [pageInput, setPageInput] = useState('1');
  const [pageError, setPageError] = useState('');
  const lastRequestedPage = useRef(1);

  // Catalog response state
  const [catalogStatus, setCatalogStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [catalogItems, setCatalogItems] = useState<FormalCatalogItem[]>([]);
  const [catalogReasonCode, setCatalogReasonCode] = useState<'catalog_empty' | 'no_match' | null>(null);
  const [catalogRevision, setCatalogRevision] = useState<string | null>(null);
  const [catalogRequestId, setCatalogRequestId] = useState<string | null>(null);
  const [catalogErrorMessage, setCatalogErrorMessage] = useState<string>('');

  // Condition input form state (M01 -> M02)
  const [mealType, setMealType] = useState<Mvp2MealType>('any');
  const [budgetYuan, setBudgetYuan] = useState<string>('15.00');
  const [selectedTasteCodes, setSelectedTasteCodes] = useState<string[]>([]);
  const [selectedDietaryCodes, setSelectedDietaryCodes] = useState<string[]>([]);
  const [customDietaryText, setCustomDietaryText] = useState<string>('');

  // Field-level 400 validation details
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Recommendation submission state (handoff to M02 / M03)
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [submitErrorKind, setSubmitErrorKind] = useState<'condition' | 'network' | 'http' | 'contract' | null>(null);
  const submitSeq = useRef(0);
  const activeSelectionKey = useRef<string | null>(null);
  const inflightSelections = useRef(new Map<string, Promise<Mvp2RecommendationResponse>>());
  const [lastSubmission, setLastSubmission] = useState<SelectionSubmission | null>(null);
  const lastSubmittedPayload = lastSubmission?.request;
  const [recommendationResult, setRecommendationResult] = useState<Mvp2RecommendationResponse | null>(null);
  const [submitErrorMessage, setSubmitErrorMessage] = useState<string>('');
  const [submitErrorRequestId, setSubmitErrorRequestId] = useState<string | null>(null);

  const keywordInputRef = useRef<HTMLInputElement | null>(null);
  const budgetInputRef = useRef<HTMLInputElement | null>(null);
  const mealTypeSelectRef = useRef<HTMLSelectElement | null>(null);
  const catalogRequest = useRef(0);

  const parsedDietaryPreview = useMemo(
    () => parseDietaryConstraintsInput(selectedDietaryCodes, customDietaryText),
    [selectedDietaryCodes, customDietaryText]
  );

  const focusField = (field: string) => {
    if (field === 'q') keywordInputRef.current?.focus();
    else if (field === 'budgetMaxFen' || field === 'budget') budgetInputRef.current?.focus();
    else if (field === 'mealType') mealTypeSelectRef.current?.focus();
  };

  const applyFieldErrors = (details: Array<{ field: string; reason: string; message?: string }>) => {
    const map: Record<string, string> = {};
    for (const item of details) {
      if (item.field === 'campusId' && item.reason === 'campus_mismatch') {
        map.campusId = item.message || '仅支持上海师范大学奉贤校区（shnu-fengxian）。';
      } else if (item.field === 'q') {
        map.q = item.message || '搜索关键词去除首尾空白后最多 100 个 Unicode 字符。';
      } else if (item.field === 'budgetMaxFen' || item.field === 'budget') {
        map.budgetMaxFen = item.message || '预算金额须为 1.00 至 200.00 元，且最多两位小数。';
      } else if (item.field === 'mealType') {
        map.mealType = item.message || '请选择有效餐次（早餐、午餐、晚餐或夜宵/加餐）。';
      } else {
        map[item.field] = item.message || `字段 ${item.field} 校验未通过（${item.reason}）。`;
      }
    }
    setFieldErrors(map);
    const firstField = details[0]?.field;
    if (firstField) focusField(firstField);
  };

  const loadCatalog = useCallback(
    async (targetPage: number) => {
      const request = ++catalogRequest.current;
      lastRequestedPage.current = targetPage;
      setCatalogStatus('loading');
      setCatalogErrorMessage('');
      setPageError('');
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.q;
        delete next.campusId;
        return next;
      });

      try {
        const res = await getFormalCatalog({
          campusId,
          canteenId: canteenId || null,
          stallId: stallId || null,
          q: appliedKeyword,
          heat: heat || null,
          dishType: dishType || null,
          page: targetPage,
          limit: CATALOG_PAGE_SIZE,
        });
        if (request !== catalogRequest.current) return;
        setCatalogItems(res.items);
        setCatalogReasonCode(res.reasonCode);
        setCatalogRevision(res.catalogRevision ?? null);
        setCatalogRequestId(res.requestId ?? null);
        const currentPage = res.page ?? 1;
        setPagination({ page: currentPage, totalPages: res.totalPages ?? 0, totalItems: res.totalItems ?? res.items.length });
        setPageInput(String(currentPage));
        setCatalogStatus('loaded');
      } catch (err) {
        if (request !== catalogRequest.current) return;
        if (err instanceof Mvp2ApiError) {
          setCatalogRequestId(err.requestId);
          if (err.status === 400) {
            applyFieldErrors(
              err.details.length > 0
                ? err.details
                : [{ field: 'q', reason: err.code, message: err.message }]
            );
            setCatalogStatus('idle');
            return;
          }
          setCatalogErrorMessage(err.message || '目录暂不可用，请稍后重试。');
        } else {
          setCatalogErrorMessage('目录暂不可用，请检查连接后手动重试。');
        }
        setCatalogStatus('error');
      }
    },
    [campusId, canteenId, stallId, appliedKeyword, heat, dishType]
  );

  useEffect(() => {
    loadCatalog(1);
    return () => { catalogRequest.current++; };
  }, [loadCatalog]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextKeyword = keyword.trim();
    if (nextKeyword === appliedKeyword) loadCatalog(1);
    else setAppliedKeyword(nextKeyword);
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const input = pageInput.trim();
    const target = Number(input);
    if (!/^\d+$/.test(input) || target < 1 || target > pagination.totalPages) {
      setPageError(`请输入 1 到 ${pagination.totalPages} 之间的页码。`);
      return;
    }
    loadCatalog(target);
  };

  const toggleTaste = (code: string) => {
    setSelectedTasteCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const toggleDietary = (code: string) => {
    setSelectedDietaryCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  const executeSelectionSubmit = async (retry?: SelectionSubmission) => {
    let submission = retry && {
      ...retry,
      request: { ...retry.request, allowAI: false },
    };
    let accessCode: string | undefined;
    if (!submission) {
      const built = buildM01SelectionRequest({
        campusId,
        canteenId: canteenId || null,
        stallId: stallId || null,
        mealType,
        heat: heat || null,
        dishType: dishType || null,
        mainDishOnly: true,
        budgetYuan,
        selectedTasteCodes,
        selectedDietaryCodes,
        customDietaryText,
        allowAI: assistant && Boolean(currentUser) && allowAI,
      });

      if (!built.ok) {
        applyFieldErrors(built.details);
        return;
      }
      setFieldErrors({});
      if (built.payload.allowAI) {
        accessCode = aiAccessInput.current?.value.trim();
        if (aiAccessInput.current) aiAccessInput.current.value = '';
      }
      setAllowAI(false);
      submission = {
        request: built.payload,
        rawForm: { mealType, budgetYuan, canteenId, stallId, selectedTasteCodes, selectedDietaryCodes, customDietaryText },
      };
    }

    const key = JSON.stringify(submission.request);
    if (activeSelectionKey.current === key) return;
    activeSelectionKey.current = key;
    const mySeq = ++submitSeq.current;
    setLastSubmission(submission);
    setRecommendationResult(null);
    setSubmitErrorMessage('');
    setSubmitErrorRequestId(null);
    setSubmitErrorKind(null);
    setSubmitStatus('submitting');

    let pending = inflightSelections.current.get(key);
    if (!pending) {
      pending = submitMvp2Recommendations({
        ...submission.request,
        ...(accessCode ? { aiAccessCode: accessCode } : {}),
      }).finally(() => {
        inflightSelections.current.delete(key);
      });
      inflightSelections.current.set(key, pending);
    }
    try {
      const response = await pending;
      if (mySeq !== submitSeq.current) return;
      setRecommendationResult(response);
      setSubmitStatus('done');

      const handoffDetail = { ...submission, response };
      onResultHandOff?.(handoffDetail);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('chisha:mvp2-recommendation-result', { detail: handoffDetail }));
      }
    } catch (err) {
      if (mySeq !== submitSeq.current) return;
      if (err instanceof Mvp2ApiError) {
        setSubmitErrorRequestId(err.requestId);
        setSubmitErrorKind(err.code === 'invalid_response' ? 'contract' : err.status === 400 ? 'condition' : 'http');
        if (err.status === 400) {
          applyFieldErrors(
            err.details.length > 0
              ? err.details
              : [{ field: 'budgetMaxFen', reason: err.code, message: err.message }]
          );
          setSubmitStatus('idle');
          return;
        }
        setSubmitErrorMessage(err.message || '结果获取失败，请手动重试。');
      } else {
        setSubmitErrorKind('network');
        setSubmitErrorMessage('结果获取失败，请检查网络连接后手动重试。');
      }
      setSubmitStatus('error');
    } finally {
      if (mySeq === submitSeq.current) activeSelectionKey.current = null;
    }
  };

  const handleSelectionFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSelectionSubmit();
  };

  const applyQuestion = (event: React.FormEvent) => {
    event.preventDefault();
    const answer = readMealQuestion(question);
    if (!answer.matched) {
      setQuestionStatus('可以试试「金桂苑，18 元以内，想吃清淡的米饭」。');
      return;
    }
    if (answer.canteenId) {
      setCanteenId(answer.canteenId);
      setStallId('');
    }
    if (answer.budget) setBudgetYuan(answer.budget);
    if (answer.mealType) setMealType(answer.mealType);
    if (answer.dishType) setDishType(answer.dishType);
    if (answer.mild) setHeat('mild');
    if (answer.tasteCodes.length) setSelectedTasteCodes(answer.tasteCodes);
    if (answer.hardDiet) setCustomDietaryText(question.trim());
    setQuestionStatus(answer.hardDiet ? '已保留忌口要求，请核对条件。' : '已填入识别到的条件，请核对后选餐。');
    selectionFormRef.current?.scrollIntoView({ block: 'start' });
    selectionFormRef.current?.focus({ preventScroll: true });
  };

  return (
    <section
      aria-label="M01 正式餐品目录与选餐条件输入"
      className="rounded-2xl bg-[#fffefa] border border-[#dce3d3] p-5 sm:p-7 space-y-6 shadow-xs"
    >
      {assistant && (
        <form onSubmit={applyQuestion} className="space-y-3 rounded-xl border border-[#dce3d0] bg-[#f4f6ee] p-5">
          <label htmlFor="meal-question" className="block text-xl font-bold text-[#253a32]">干饭百事通</label>
          <input id="meal-question" value={question} onChange={event => setQuestion(event.target.value)}
            maxLength={100} required placeholder="例如：金桂苑，18 元以内，想吃清淡的米饭"
            className="w-full rounded-xl border border-[#d6dfd0] bg-white px-3 py-2 text-sm" />
          <button className="rounded-lg bg-[#234d40] px-4 py-2 text-sm font-bold text-white" type="submit">
            填入选餐条件
          </button>
          {questionStatus && <p className="text-xs text-[#4b5b44]" role="status">{questionStatus}</p>}
        </form>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e8ece0] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#eaf0e5] text-[#234d40] text-[11px] font-bold">
              M01 正式目录与条件输入
            </span>
            {catalogRevision && (
              <span className="text-[11px] text-[#7a8a6e] font-mono">
                目录版本: {catalogRevision}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-xl font-bold text-[#253a32]">
            奉贤校区已核验餐品目录 & 规则选餐条件
          </h2>
          <p className="mt-0.5 text-xs text-[#738267]">
            查看奉贤校区已核验的菜品和价格。
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadCatalog(lastRequestedPage.current)}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#d5dec9] text-xs font-semibold text-[#234d40] hover:bg-[#eff3ea] transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          刷新目录
        </button>
      </div>

      {fieldErrors.campusId && (
        <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{fieldErrors.campusId}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Formal Catalog Browser */}
        <div className="lg:col-span-7 space-y-4">
          <form onSubmit={handleSearchSubmit} className="rounded-xl bg-[#f7f8f2] border border-[#e3e8da] p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#253a32]">
              <Filter className="w-3.5 h-3.5 text-[#47745a]" />
              <span>1. 筛选菜品目录</span>
            </div>

            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-[#5b6b53]">菜品类型</legend>
              <div className="flex flex-wrap gap-1.5">
                {DISH_TYPE_OPTIONS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={dishType === value}
                    onClick={() => setDishType(value)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${dishType === value
                      ? 'border-[#234d40] bg-[#234d40] text-white'
                      : 'border-[#d6dfd0] bg-white text-[#234d40] hover:bg-[#eff3ea]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-[#5b6b53]">
                奉贤食堂
                <select
                  aria-label="选择奉贤食堂"
                  value={canteenId}
                  onChange={(e) => {
                    setCanteenId(e.target.value);
                    setStallId('');
                  }}
                  className="mt-1 w-full rounded-xl border border-[#d6dfd0] bg-white px-3 py-2 text-xs text-[#253a32] outline-none focus:border-[#234d40]"
                >
                  {CANTEEN_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id === 'canteen-jingui' ? '金桂苑（含云餐厅）' : c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-[#5b6b53]">
                窗口筛选
                <select
                  aria-label="选择档口"
                  value={stallId}
                  onChange={(e) => {
                    setStallId(e.target.value);
                  }}
                  className="mt-1 w-full rounded-xl border border-[#d6dfd0] bg-white px-3 py-2 text-xs text-[#253a32] outline-none focus:border-[#234d40]"
                >
                  <option value="">全部档口</option>
                  {selectableStalls.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-[#5b6b53]">
                辣度（按菜单文字）
                <select
                  aria-label="按辣度筛选"
                  value={heat}
                  onChange={(e) => {
                    setHeat(e.target.value as MenuHeat | '');
                  }}
                  className="mt-1 w-full rounded-xl border border-[#d6dfd0] bg-white px-3 py-2 text-xs text-[#253a32] outline-none focus:border-[#234d40]"
                >
                  <option value="">不限辣度</option>
                  <option value="spicy">菜单有辣味提示</option>
                  <option value="mild">菜单标注不辣或清淡</option>
                  <option value="unknown">辣度未知</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-[#5b6b53]">
                菜名关键词（≤100字符）
                <div className="mt-1 flex gap-1.5">
                  <input
                    ref={keywordInputRef}
                    type="text"
                    aria-label="目录菜名关键词"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="搜菜名，留空浏览全部"
                    className={`w-full rounded-xl border bg-white px-3 py-2 text-xs text-[#253a32] outline-none ${
                      fieldErrors.q ? 'border-rose-500 ring-1 ring-rose-400' : 'border-[#d6dfd0] focus:border-[#234d40]'
                    }`}
                  />
                  <button
                    type="submit"
                    className="shrink-0 px-3 py-2 rounded-xl bg-[#234d40] hover:bg-[#193b30] text-white text-xs font-bold transition"
                  >
                    查询
                  </button>
                </div>
              </label>
            </div>

            {fieldErrors.q && (
              <p role="alert" className="text-xs text-rose-600 font-semibold">
                {fieldErrors.q}
              </p>
            )}
          </form>

          {/* Catalog Status & Items */}
          {catalogStatus === 'loading' && (
            <div className="rounded-xl border border-[#e5e9dc] bg-white p-10 text-center text-xs text-[#738267]">
              正在读取奉贤校区正式目录…
            </div>
          )}

          {catalogStatus === 'error' && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 text-center space-y-3"
            >
              <AlertCircle className="w-7 h-7 text-rose-600 mx-auto" />
              <div>
                <p className="text-sm font-bold text-rose-900">目录暂不可用</p>
                <p className="mt-1 text-xs text-rose-700">
                  {catalogErrorMessage || '无法读取正式目录（可能服务端接口尚未启用或存储读取失败）。'}
                </p>
                {catalogRequestId && (
                  <p className="mt-1 text-[11px] text-rose-500 font-mono">
                    requestId: {catalogRequestId}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => loadCatalog(lastRequestedPage.current)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                保留原查询重试
              </button>
            </div>
          )}

          {catalogStatus === 'loaded' && catalogItems.length === 0 && (
            <div className="rounded-xl border border-[#e5e9dc] bg-white p-8 text-center space-y-2">
              <Search className="w-7 h-7 text-[#98a886] mx-auto" />
              <p className="text-sm font-bold text-[#253a32]">
                {catalogReasonCode === 'no_match' ? '当前查询无匹配' : '暂无已核验菜品'}
              </p>
              <p className="text-xs text-[#7c8c70]">
                {catalogReasonCode === 'no_match'
                  ? '试试其他菜品类型、档口或关键词。'
                  : '奉贤校区正式目录当前为空（演示数据与待审核记录不会混入正式目录）。'}
              </p>
              {(canteenId || stallId || appliedKeyword || heat || dishType) && (
                <button
                  type="button"
                  onClick={() => {
                    setCanteenId('');
                    setStallId('');
                    setKeyword('');
                    setAppliedKeyword('');
                    setHeat('');
                    setDishType('');
                  }}
                  className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#eff3ea] text-[#234d40] text-xs font-semibold hover:bg-[#e2ead8]"
                >
                  清空筛选条件
                </button>
              )}
            </div>
          )}

          {catalogStatus === 'loaded' && catalogItems.length > 0 && (
            <div className="space-y-3">
              <div className="divide-y divide-[#ecefe5] rounded-xl border border-[#e2e7d8] bg-white overflow-hidden">
                {catalogItems.map((item) => (
                  <StudentDishCard
                    key={item.specId || item.dishId}
                    name={item.name}
                    stallName={item.stallName}
                    canteenName={item.canteenName}
                    floor={item.floor}
                    priceFen={item.priceFen}
                    stallId={resolveCandidateStallId({
                      stallId: item.stallId,
                      specId: item.specId,
                      dishId: item.dishId,
                      stallName: item.stallName,
                      canteenName: item.canteenName,
                    }, catalogItems, stalls)}
                  />
                ))}
              </div>

              {/* Pagination Bar */}
              <nav aria-label="菜品目录分页" className="space-y-2 pt-1 text-xs text-[#54664e]">
                <p aria-live="polite">第 {pagination.page} 页，共 {pagination.totalPages} 页 · 共 {pagination.totalItems} 条菜品</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => loadCatalog(pagination.page - 1)}
                    className="rounded-lg border border-[#d6dfd0] bg-white px-3 py-2 font-semibold hover:bg-[#f2f5ed] disabled:opacity-50"
                  >
                    上一页
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => loadCatalog(pagination.page + 1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#234d40] px-3 py-2 font-semibold text-white hover:bg-[#193b30] disabled:opacity-50"
                  >
                    下一页 <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  {pagination.totalPages > 1 && (
                    <form onSubmit={handlePageJump} className="flex items-center gap-1.5">
                      <label className="flex items-center gap-1.5">
                        跳到
                        <input
                          aria-label="跳转页码"
                          aria-invalid={Boolean(pageError)}
                          inputMode="numeric"
                          value={pageInput}
                          onChange={(e) => {
                            setPageInput(e.target.value);
                            setPageError('');
                          }}
                          className="w-14 rounded-lg border border-[#d6dfd0] bg-white px-2 py-2 text-center"
                        />
                        页
                      </label>
                      <button type="submit" className="rounded-lg border border-[#d6dfd0] bg-white px-3 py-2 font-semibold hover:bg-[#f2f5ed]">
                        跳转
                      </button>
                    </form>
                  )}
                </div>
                {pageError && <p role="alert" className="text-rose-700">{pageError}</p>}
              </nav>
            </div>
          )}
        </div>

        {/* Right 5 Cols: M01 Condition Input Form -> M02 / M03 */}
        <div className="lg:col-span-5 space-y-4">
          <form
            ref={selectionFormRef}
            tabIndex={-1}
            onSubmit={handleSelectionFormSubmit}
            className="scroll-mt-28 rounded-xl bg-[#f4f6ee] border border-[#dce3d0] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#253a32]">
                <Sparkles className="w-4 h-4 text-[#bd4a2f]" />
                <span>2. 按预算与口味选餐</span>
              </div>
            </div>
            <p className="text-xs text-[#738267]">只推荐标记为主菜的菜品。沿用目录中的食堂、档口、菜品类型和辣度。</p>
            {assistant && (
              <p className="text-xs text-[#4b5b44]">
                {CANTEEN_OPTIONS.find(item => item.id === canteenId)?.name}
                {stallId && ` · ${selectableStalls.find(item => item.id === stallId)?.name || '已选档口'}`}
                {' · '}{dishType ? dishTypes[dishType] : '全部类型'}
                {heat && ` · ${{ spicy: '有辣味提示', mild: '标注不辣或清淡', unknown: '辣度未知' }[heat]}`}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-[#4b5b44]">
                就餐餐次（必填）
                <select
                  ref={mealTypeSelectRef}
                  aria-label="就餐餐次"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as Mvp2MealType)}
                  className={`mt-1 w-full rounded-xl border bg-white px-3 py-2 text-xs text-[#253a32] outline-none ${
                    fieldErrors.mealType ? 'border-rose-500 ring-1 ring-rose-400' : 'border-[#d6dfd0] focus:border-[#234d40]'
                  }`}
                >
                  {(Object.keys(MEAL_TYPE_LABELS) as Mvp2MealType[]).map((key) => (
                    <option key={key} value={key}>
                      {MEAL_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
                {fieldErrors.mealType && (
                  <span role="alert" className="mt-1 block text-[11px] text-rose-600">
                    {fieldErrors.mealType}
                  </span>
                )}
              </label>

              <label className="block text-xs font-semibold text-[#4b5b44]">
                预算上限（元，1.00—200.00）
                <input
                  ref={budgetInputRef}
                  type="text"
                  inputMode="decimal"
                  aria-label="预算上限（元）"
                  value={budgetYuan}
                  onChange={(e) => setBudgetYuan(e.target.value)}
                  placeholder="例如：15 或 15.00"
                  className={`mt-1 w-full rounded-xl border bg-white px-3 py-2 text-xs text-[#253a32] outline-none ${
                    fieldErrors.budgetMaxFen ? 'border-rose-500 ring-1 ring-rose-400' : 'border-[#d6dfd0] focus:border-[#234d40]'
                  }`}
                />
                {fieldErrors.budgetMaxFen && (
                  <span role="alert" className="mt-1 block text-[11px] text-rose-600">
                    {fieldErrors.budgetMaxFen}
                  </span>
                )}
              </label>
            </div>

            {/* Optional Taste Preferences */}
            <div>
              <span className="block text-xs font-semibold text-[#4b5b44] mb-1.5">
                口味偏好（可选，仅作排序加分）
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TASTE_OPTIONS.map((t) => {
                  const active = selectedTasteCodes.includes(t.code);
                  return (
                    <button
                      key={t.code}
                      type="button"
                      onClick={() => toggleTaste(t.code)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                        active
                          ? 'bg-[#234d40] text-white border-[#234d40]'
                          : 'bg-white text-[#5d6d55] border-[#d6dfd0] hover:border-[#9eb192]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hard Dietary Constraints */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#4b5b44]">
                硬性忌口（可选，缺配料证据或无法识别时系统绝不自动忽略）
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_DIETARY_OPTIONS.map((d) => {
                  const active = selectedDietaryCodes.includes(d.code);
                  return (
                    <button
                      key={d.code}
                      type="button"
                      onClick={() => toggleDietary(d.code)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                        active
                          ? 'bg-rose-700 text-white border-rose-700'
                          : 'bg-white text-[#5d6d55] border-[#d6dfd0] hover:border-rose-300'
                      }`}
                    >
                      忌{d.label}
                    </button>
                  );
                })}
              </div>

              <label className="block text-[11px] text-[#5c6c54]">
                其他硬性忌口原文（多个用逗号或分号分隔，未识别项将以 unparsed 原样交接并保留回填）
                <input
                  type="text"
                  aria-label="其他硬性忌口原文"
                  value={customDietaryText}
                  onChange={(e) => setCustomDietaryText(e.target.value)}
                  placeholder="例如：折耳根、芹菜"
                  className="mt-1 w-full rounded-xl border border-[#d6dfd0] bg-white px-3 py-2 text-xs text-[#253a32] outline-none focus:border-[#234d40]"
                />
              </label>

              {parsedDietaryPreview.unparsedLabels.length > 0 && (
                <div
                  role="status"
                  className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900"
                >
                  已识别到未内置的硬性忌口：
                  <b>{parsedDietaryPreview.unparsedLabels.join('、')}</b>。
                  提交时将以 <code>unparsed</code> 原样交接给 M02，系统不会自动忽略该限制。
                </div>
              )}
            </div>

            {assistant && (
              <div className="text-xs text-[#4b5b44]">
                {currentUser ? (
                  <>
                    <label className="flex items-start gap-2">
                      <input className="mt-0.5" type="checkbox" checked={allowAI} onChange={event => setAllowAI(event.target.checked)} />
                      <span>本次允许 DeepSeek 根据口味对正式菜品排序。</span>
                    </label>
                    {allowAI && (
                      <label className="mt-2 block">
                        网页 AI 专用口令
                        <input ref={aiAccessInput} type="password" required autoComplete="off"
                          pattern="[a-f0-9]{32}" maxLength={32}
                          className="mt-1 w-full rounded-xl border border-[#d6dfd0] bg-white px-3 py-2" />
                      </label>
                    )}
                  </>
                ) : <button type="button" onClick={() => openAuthModal('login')} className="underline">登录后可使用 AI 排序</button>}
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#bd4a2f] hover:bg-[#a63f27] text-white text-xs font-bold transition shadow-xs"
            >
              {assistant && allowAI ? '开始 AI 选餐' : '提交选餐条件（堂食规则筛选）'}
            </button>
          </form>

          {/* Handoff Result / Error Preview Box (M01 <-> M03) */}
          {lastSubmission && lastSubmittedPayload && (
            <div className="rounded-xl border border-[#dce3d0] bg-white p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#253a32]">M01 → M02 已交接条件摘要</span>
                <span className="font-mono text-[11px] text-[#5b7350]">
                  budgetMaxFen={lastSubmittedPayload.budgetMaxFen}
                </span>
              </div>
              <p className="text-[11px] text-[#6d7c63]">
                餐次：{MEAL_TYPE_LABELS[lastSubmittedPayload.mealType]} · 预算上限：
                ¥{(lastSubmittedPayload.budgetMaxFen / 100).toFixed(2)}（{lastSubmittedPayload.budgetMaxFen} 分）
                {lastSubmittedPayload.dietaryConstraints.length > 0 && (
                  <>
                    {' '}
                    · 忌口：
                    {lastSubmittedPayload.dietaryConstraints
                      .map((c) => `${c.label}(${c.kind})`)
                      .join('、')}
                  </>
                )}
              </p>

              {submitStatus === 'submitting' && (
                <div role="status" className="rounded-lg bg-[#f4f7ec] border border-[#dce3d3] p-3 text-[11px] text-[#4c5b43]">
                  正在选餐…（已保留当前条件；上次候选已隐藏，避免与本次结果混淆）
                </div>
              )}

              {submitStatus === 'error' && (
                <div role="alert" className="rounded-lg bg-rose-50 border border-rose-200 p-3 space-y-2 text-rose-900">
                  <p className="font-bold">
                    结果获取失败
                    {submitErrorKind === 'contract' ? '（响应与契约不一致，整次丢弃）' : ''}
                  </p>
                  <p className="text-[11px] text-rose-700">{submitErrorMessage}</p>
                  {submitErrorRequestId && (
                    <p className="text-[10px] font-mono text-rose-500">requestId: {submitErrorRequestId}</p>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => executeSelectionSubmit(lastSubmission)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-[11px] hover:bg-rose-700"
                    >
                      {lastSubmittedPayload.allowAI ? '按原条件重试规则选餐' : '用原条件手动重试'}
                    </button>
                    <button
                      type="button"
                      onClick={() => budgetInputRef.current?.focus()}
                      className="px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-rose-800 font-semibold text-[11px]"
                    >
                      修改条件（已保留原输入）
                    </button>
                  </div>
                </div>
              )}

              {submitStatus === 'done' && recommendationResult && (
                <div className="space-y-2 border-t border-[#eef1e6] pt-2.5">
                  {recommendationResult.result.status === 'matched' ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>
                          匹配成功（共 {recommendationResult.result.candidates.length} 条正式规格）
                          {assistant && (recommendationResult.aiMode === 'deepseek' ? ' · DeepSeek 排序' : ' · 规则排序')}
                        </span>
                      </div>
                      {lastSubmittedPayload.allowAI && recommendationResult.fallbackReason && (
                        <p role="status">{recommendationResult.fallbackReason === 'ai_access_denied'
                          ? 'AI 口令无效，已显示规则推荐。请重新勾选 AI 并输入专用口令。'
                          : '本次 AI 排序暂不可用，已显示规则推荐。'}</p>
                      )}
                      {recommendationResult.result.candidates.map((cand) => {
                        const stallId = resolveCandidateStallId(cand, catalogItems, stalls);
                        return (
                          <div key={cand.dishId} className="rounded-lg border border-[#e3e9d9] bg-[#fafbf7]">
                            <StudentDishCard
                              name={cand.name}
                              stallName={cand.stallName}
                              canteenName={cand.canteenName}
                              floor={cand.floor}
                              priceFen={cand.price.amountFen}
                              stallId={stallId}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-lg bg-amber-50/80 border border-amber-200 p-3 space-y-1.5 text-amber-950">
                      <p className="font-bold">
                        {
                          (
                            REASON_CODE_LABELS[recommendationResult.result.reasonCode || 'no_match'] ||
                            REASON_CODE_LABELS.no_match
                          ).title
                        }
                      </p>
                      <p className="text-[11px] text-amber-800">
                        {
                          (
                            REASON_CODE_LABELS[recommendationResult.result.reasonCode || 'no_match'] ||
                            REASON_CODE_LABELS.no_match
                          ).desc
                        }
                      </p>
                      <button
                        type="button"
                        onClick={() => budgetInputRef.current?.focus()}
                        className="mt-1 inline-block px-3 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold text-[11px]"
                      >
                        修改条件（已保留原输入）
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
