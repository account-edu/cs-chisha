import { campusId, catalogRevision, compare, facilityIssues, formalMenu, invalidConditions, menuFacilities } from './menu.js';
import { mealValues } from './menu-workbook.js';
import { menuDishTypeValues, menuHeatValues } from './menu-tags.js';

const meals = new Set([...mealValues.values(), 'any']);
const unavailable = new Set(['sold_out', 'discontinued', 'closed']);
const resultLimit = 3;
const modelLimit = 30;

function constraints(value, dietary) {
  const kinds = dietary ? ['exclude', 'unparsed'] : ['prefer'];
  return Array.isArray(value) && value.length <= 20 && value.every(item =>
    item && kinds.includes(item.kind) && typeof item.label === 'string' && item.label.trim() &&
    [...item.label].length <= 100 && (item.kind === 'unparsed' ||
      (typeof item.code === 'string' && /^[a-z0-9][a-z0-9_-]{0,59}$/i.test(item.code))));
}

function selectionInput(input, facilities) {
  const details = [];
  const check = (test, field, reason) => { if (!test) details.push({ field, reason }); };
  check(input.campusId === campusId, 'campusId', 'campus_mismatch');
  check(meals.has(input.mealType), 'mealType', 'unknown_meal_type');
  check(input.heat == null || menuHeatValues.has(input.heat), 'heat', 'invalid_enum');
  check(input.dishType == null || menuDishTypeValues.has(input.dishType), 'dishType', 'invalid_enum');
  check(input.mainDishOnly === undefined || typeof input.mainDishOnly === 'boolean', 'mainDishOnly', 'boolean_required');
  check(Number.isInteger(input.budgetMaxFen) && input.budgetMaxFen >= 100 && input.budgetMaxFen <= 20000,
    'budgetMaxFen', 'out_of_range');
  check(constraints(input.tasteConstraints, false), 'tasteConstraints', 'invalid_constraint');
  check(constraints(input.dietaryConstraints, true), 'dietaryConstraints', 'invalid_constraint');
  check(input.allowAI === undefined || typeof input.allowAI === 'boolean', 'allowAI', 'boolean_required');
  for (const field of ['canteenId', 'stallId']) {
    check(input[field] == null || (typeof input[field] === 'string' && input[field].length <= 100), field, 'invalid_id');
  }
  if (!details.length) details.push(...facilityIssues(facilities, input.canteenId, input.stallId));
  if (details.length) throw invalidConditions(details);
  return input;
}

function snapshot(row) {
  return {
    dishId: row.dishId, specId: row.specId, parentDishId: row.parentDishId, name: row.name, spec: row.spec,
    canteenName: row.canteenName, stallId: row.stallId, stallName: row.stallName, floor: row.floor,
    windowNumber: row.windowNumber, isDemo: false, mealTypes: row.mealTypes, tags: row.tags,
    price: {
      priceId: row.priceId, amountFen: row.priceFen, channel: 'dine_in', source: row.source,
      sourceType: row.sourceType, checkedAt: row.checkedAt, evidenceIds: [row.evidenceId],
    },
    supply: { status: row.supplyStatus },
  };
}

const canServe = row => !unavailable.has(row.supplyStatus) &&
  row.canteenOperatingStatus !== 'closed' && row.stallOperatingStatus !== 'closed';

export function randomMenuDish(store, previousId) {
  const candidates = formalMenu(store).filter(row => row.priceFen !== null && row.supplyStatus === 'available' && canServe(row));
  const alternatives = candidates.length > 1 ? candidates.filter(row => row.dishId !== previousId) : candidates;
  return alternatives.length ? snapshot(alternatives[Math.floor(Math.random() * alternatives.length)]) : null;
}

function choose(store, input, facilities) {
  const rows = formalMenu(store, facilities);
  if (!rows.length) return { reasonCode: 'catalog_empty', candidates: [] };
  if (input.dietaryConstraints.some(item => item.kind === 'unparsed')) {
    return { reasonCode: 'evidence_insufficient', candidates: [] };
  }
  const scoped = rows.filter(row => (!input.mainDishOnly || row.tags.mealRole === 'main') &&
    (!input.canteenId || row.canteenId === input.canteenId) &&
    (!input.stallId || row.stallId === input.stallId) && (input.mealType === 'any' || row.mealTypes.includes(input.mealType)) &&
    (!input.heat || row.tags.heat === input.heat) &&
    (!input.dishType || row.tags.dishType === input.dishType) && row.priceFen !== null);
  if (!scoped.length) return { reasonCode: 'no_match', candidates: [] };
  const withinBudget = scoped.filter(row => row.priceFen <= input.budgetMaxFen);
  if (!withinBudget.length) return { reasonCode: 'over_budget', candidates: [] };
  // Menu wording cannot verify ingredients or cross-contact.
  if (input.dietaryConstraints.length) return { reasonCode: 'evidence_insufficient', candidates: [] };
  const available = withinBudget.filter(canServe);
  if (!available.length) return { reasonCode: 'no_supply', candidates: [] };
  const preferred = new Set(input.tasteConstraints.map(item => item.code));
  const tasteScore = row => row.tags.tasteCodes.filter(code => preferred.has(code)).length;
  return {
    reasonCode: null,
    candidates: available.sort((a, b) =>
      tasteScore(b) - tasteScore(a) || a.priceFen - b.priceFen || compare(a.specId, b.specId)).map(snapshot),
  };
}

function response(choice, revision, fallbackReason = null, aiMode = 'rules') {
  return {
    catalogRevision: revision, aiMode, fallbackReason,
    result: {
      status: choice.candidates.length ? 'matched' : 'empty',
      reasonCode: choice.reasonCode, candidates: choice.candidates.slice(0, resultLimit),
    },
  };
}

const rankFailure = code => Object.assign(new Error(code), { rankFailure: code });

async function rankWithDeadline(adapter, input, candidates, timeoutMs) {
  const controller = new AbortController();
  const { signal } = controller;
  let timer;
  try {
    return await Promise.race([
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(rankFailure('timeout'));
          controller.abort();
        }, timeoutMs);
      }),
      (async () => {
        if (!(await adapter.reserve({ signal }))) throw rankFailure('quota_exceeded');
        if (signal.aborted) throw rankFailure('timeout');
        return adapter.rank({
          // Preferences use existing structured codes; no account or dietary free text is sent.
          tasteCodes: [...new Set(input.tasteConstraints.map(item => item.code))],
          candidates: candidates.map(item => ({
            specId: item.specId, name: item.name, spec: item.spec, priceFen: item.price.amountFen,
          })),
          signal,
        });
      })(),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function createMenuRecommender({ adapter, authorize, timeoutMs = 1500 } = {}) {
  return async function recommendMenu(rawInput, getStore, session) {
    const store = getStore();
    const facilities = menuFacilities(store);
    const input = selectionInput(rawInput, facilities);
    const choice = choose(store, input, facilities);
    const revision = catalogRevision(store);
    if (!input.allowAI || !choice.candidates.length) return response(choice, revision);
    if (session?.role !== 'user' || !store.users.some(user => user.id === session.userId)) {
      return response(choice, revision, 'login_required');
    }
    if (!adapter) return response(choice, revision, 'provider_unconfigured');
    if (authorize && !authorize(input.aiAccessCode)) return response(choice, revision, 'ai_access_denied');
    const sent = choice.candidates.slice(0, modelLimit);
    let output;
    let fallback;
    try {
      output = await rankWithDeadline(adapter, input, sent, timeoutMs);
    } catch (error) {
      fallback = error.rankFailure || 'provider_error';
    }

    const latest = getStore();
    const latestRevision = catalogRevision(latest);
    if (latestRevision !== revision) {
      return response(choose(latest, input, menuFacilities(latest)), latestRevision, 'catalog_changed');
    }
    if (fallback) return response(choice, revision, fallback);
    const byId = new Map(sent.map(item => [item.specId, item]));
    if (!Array.isArray(output) || output.length !== sent.length || new Set(output).size !== sent.length ||
        output.some(id => !byId.has(id))) {
      return response(choice, revision, 'invalid_output');
    }
    return response({ ...choice, candidates: output.map(id => byId.get(id)) }, revision, null, 'deepseek');
  };
}
