import { createHash, randomUUID } from 'node:crypto';
import { cellProblem, maxWorkbookBytes, menuError, parseMenuWorkbook } from './menu-workbook.js';
import { deriveMenuTags, menuDishTypeValues, menuHeatValues } from './menu-tags.js';

export const campusId = 'shnu-fengxian';
export const compare = (a, b) => a === b ? 0 : a < b ? -1 : 1;
export const normalized = value => value.trim().normalize('NFKC').toLowerCase();
const hash = value => createHash('sha256').update(value).digest('hex');
const catalogVersion = revision => 'rev' + revision;
export const catalogRevision = store => catalogVersion(store.menu.catalogRevision);
const importRevision = store => catalogVersion(store.menu.revision);
const previewLifetime = 30 * 60 * 1000;
const trackedFields = ['name', 'spec', 'priceFen', 'supplyStatus', 'mealTypes', 'source'];
const itemKey = row => JSON.stringify([row.stallId, normalized(row.name), normalized(row.spec || '')]);
const parentKey = row => JSON.stringify([row.stallId, normalized(row.name)]);
const numberOfCodePoints = value => [...value].length;

export function menuFacilities(store) {
  const canteens = new Map();
  const windows = new Map();
  const stalls = new Map(store.stalls.filter(stall => stall.campusId === campusId).map(stall => [stall.id, stall]));
  for (const place of store.maps[campusId]?.places ?? []) {
    if (place.kind !== 'canteen') continue;
    canteens.set(place.id, place);
    for (const floor of place.floors) {
      for (const window of floor.windows) {
        const stall = stalls.get(window.stallId);
        if (stall) windows.set(stall.id, { stall, place, floor, window });
      }
    }
  }
  return { canteens, windows };
}

export function facilityIssues(facilities, canteenId, stallId) {
  if (canteenId && !facilities.canteens.has(canteenId)) return [{ field: 'canteenId', reason: '未知奉贤食堂' }];
  if (stallId && (!facilities.windows.has(stallId) ||
    (canteenId && facilities.windows.get(stallId).place.id !== canteenId))) {
    return [{ field: 'stallId', reason: '窗口须属于所选食堂或奉贤校区' }];
  }
  return [];
}

export function invalidConditions(details) {
  return menuError(400, 'invalid_condition', '请检查筛选条件。', { details });
}

function page(items, { cursor, limit, revision, filter, start = 0 }) {
  const token = hash(filter);
  let offset = start;
  if (cursor !== null) {
    let value;
    try {
      if (!/^[\w-]{1,512}$/.test(cursor)) throw new Error();
      value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    } catch {
      throw invalidConditions([{ field: 'cursor', reason: '游标格式无效' }]);
    }
    if (!Array.isArray(value) || value.length !== 3 || typeof value[0] !== 'string' ||
        value[1] !== token || !Number.isSafeInteger(value[2]) || value[2] < 1) {
      throw invalidConditions([{ field: 'cursor', reason: '游标与当前查询条件不匹配' }]);
    }
    if (value[0] !== revision) throw menuError(409, 'stale_cursor', '数据已更新，请重新从第一页查询。');
    offset = value[2];
    if (offset >= items.length) throw invalidConditions([{ field: 'cursor', reason: '游标位置无效' }]);
  }
  const next = offset + limit;
  return {
    items: items.slice(offset, next),
    nextCursor: next < items.length ? Buffer.from(JSON.stringify([revision, token, next])).toString('base64url') : null,
  };
}

function pageLimit(query) {
  const raw = query.get('limit') ?? '20';
  if (!/^[1-9]\d{0,2}$/.test(raw) || Number(raw) > 100) {
    throw invalidConditions([{ field: 'limit', reason: '请填写 1–100 的整数' }]);
  }
  return Number(raw);
}

async function upload(request) {
  const type = request.headers['content-type'] || '';
  if (!/^multipart\/form-data\s*;/i.test(type)) throw menuError(415, 'unsupported_file', '请以表单上传 .xlsx 文件。');
  const limit = maxWorkbookBytes + 16 * 1024;
  if (Number(request.headers['content-length']) > limit) throw menuError(413, 'file_too_large', '文件最多 5 MiB。');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > limit) throw menuError(413, 'file_too_large', '文件最多 5 MiB。');
    chunks.push(chunk);
  }
  let form;
  try {
    form = await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': type } }).formData();
  } catch {
    throw menuError(400, 'invalid_upload', '上传表单无法读取。');
  }
  const file = form.get('file');
  if (!file || typeof file === 'string' || !/\.xlsx$/i.test(file.name)) {
    throw menuError(415, 'unsupported_file', '请上传 .xlsx 文件。');
  }
  if (form.getAll('file').length !== 1 || form.getAll('schemaVersion').length !== 1) {
    throw menuError(400, 'invalid_upload', '请上传一个文件并提供一个版本标识。');
  }
  if (file.size > maxWorkbookBytes) throw menuError(413, 'file_too_large', '文件最多 5 MiB。');
  return { bytes: new Uint8Array(await file.arrayBuffer()), schemaVersion: form.get('schemaVersion') };
}

function findWindow(facilities, row, errors) {
  const places = [...facilities.canteens.values()].filter(item => normalized(item.name) === normalized(row.canteenName));
  if (places.length !== 1) {
    errors.push(cellProblem(row.row, 'A', 'unknown_canteen', '请选择已登记的奉贤食堂。'));
    return undefined;
  }
  const label = normalized(row.stallName);
  const matches = [...facilities.windows.values()].filter(({ stall, place, floor }) =>
    place.id === places[0].id && [
      stall.name, [stall.name, floor.label].join(' '),
      [stall.name, stall.windowNumber].join(' '), [stall.name, floor.label, stall.windowNumber].join(' '),
    ].some(value => normalized(value) === label));
  if (matches.length !== 1) {
    errors.push(cellProblem(row.row, 'B', matches.length ? 'ambiguous_stall' : 'unknown_stall',
      matches.length ? '有重名窗口，请在名称后加空格和后台显示的楼层或窗口号。' : '该食堂没有登记这个窗口。'));
  }
  return matches.length === 1 ? matches[0] : undefined;
}

function inspectRows(parsed, store) {
  const { errors, warnings } = parsed;
  const facilities = menuFacilities(store);
  const existing = new Map(Object.values(store.menu.published).map(item => [item.dishId, item]));
  const occupied = new Map([...existing.values()].map(item => [itemKey(item), item.dishId]));
  const pendingItems = store.menu.reviews.filter(item => item.status === 'pending');
  const pendingIds = new Set(pendingItems.map(item => item.dishId));
  for (const item of pendingItems) occupied.set(itemKey(item.fields), item.dishId);
  const usedIds = new Set();
  const usedIdentity = new Set();
  const diffs = [];
  const counts = { created: 0, updated: 0, unchanged: 0 };
  for (const row of parsed.normalizedData) {
    const problemCount = errors.length;
    const facility = findWindow(facilities, row, errors);
    if (!facility) continue;
    const prior = existing.get(row.dishId);
    if (row.dishId && (!prior || prior.stallId !== facility.stall.id || pendingIds.has(row.dishId) || usedIds.has(row.dishId))) {
      errors.push(cellProblem(row.row, 'I', 'invalid_reference', '编号不存在、重复、属于其他窗口或已有待核验修订。'));
    }
    if (row.dishId) usedIds.add(row.dishId);
    if (/^(?:虚构示例|仅供演练|合成测试)/.test(row.source || '')) {
      errors.push(cellProblem(row.row, 'H', 'demo_disallowed', '演练资料不能导入正式目录。'));
    }
    const after = {
      canteenId: facility.place.id, stallId: facility.stall.id,
      name: row.name, spec: row.spec ?? prior?.spec ?? null,
      priceFen: row.priceFen ?? prior?.priceFen ?? null, supplyStatus: row.supplyStatus ?? prior?.supplyStatus ?? 'unknown',
      mealTypes: row.mealTypes ?? prior?.mealTypes ?? [], source: row.source ?? prior?.source ?? null,
    };
    after.mealTypes = [...after.mealTypes].sort(compare);
    const key = itemKey(after);
    if (usedIdentity.has(key) || (occupied.has(key) && occupied.get(key) !== row.dishId)) {
      errors.push(cellProblem(row.row, 'C', 'duplicate_dish', '同一窗口下菜名和规格重复；更新时请带回原菜品编号。'));
    }
    usedIdentity.add(key);
    if (errors.length !== problemCount) continue;
    const before = prior ? Object.fromEntries(['canteenId', 'stallId', ...trackedFields].map(field => [field, prior[field]])) : null;
    const changes = trackedFields.filter(field => JSON.stringify(before?.[field]) !== JSON.stringify(after[field]));
    const action = before ? changes.length ? 'updated' : 'unchanged' : 'created';
    counts[action]++;
    if (after.priceFen !== null && !after.source) {
      warnings.push(cellProblem(row.row, 'H', 'evidence_incomplete', '可先保存待核验，已知堂食价须有可公开来源才能发布。'));
    }
    diffs.push({ row: row.row, action, dishId: row.dishId ?? null, changes, before, after });
  }
  return { counts, diffs, errors, warnings };
}

function batchState(menu, batch) {
  const reviewSummary = { pending: 0, approved: 0, rejected: 0, archived: 0 };
  for (const item of menu.reviews) if (item.batchId === batch.id) reviewSummary[item.status]++;
  return {
    batchId: batch.id,
    state: reviewSummary.pending ? 'pending' : 'reviewed',
    createdAt: batch.createdAt,
    counts: batch.counts,
    reviewSummary,
  };
}

function commitImport(store, preview, owner, key, now) {
  const batch = {
    id: randomUUID(), previewId: preview.previewId, fileHash: preview.fileHash, baseRevision: preview.baseRevision,
    owner, key, createdAt: new Date(now).toISOString(), counts: preview.counts, schemaVersion: preview.schemaVersion,
  };
  const menu = store.menu;
  const groups = new Map();
  for (const value of Object.values(menu.published)) groups.set(parentKey(value), value.parentDishId);
  for (const item of menu.reviews) {
    if (item.status === 'pending' && !groups.has(parentKey(item.fields))) groups.set(parentKey(item.fields), item.fields.parentDishId);
  }
  for (const diff of preview.diffs) {
    if (diff.action === 'unchanged') continue;
    const id = randomUUID();
    const dishId = diff.dishId || 'dish-' + randomUUID();
    const key = parentKey(diff.after);
    const parentDishId = groups.get(key) || 'menu-' + randomUUID();
    groups.set(key, parentDishId);
    menu.reviews.push({
      id, dishId, entityType: 'dish', status: 'pending', revision: 1, batchId: batch.id,
      createdAt: batch.createdAt, changes: diff.changes, fields: { ...diff.after, parentDishId },
    });
  }
  menu.batches.push(batch);
  menu.revision++;
  store.audit.push({ type: 'menu_import_committed', batchId: batch.id, actor: owner, at: batch.createdAt, counts: batch.counts });
  return batch;
}

function decide(store, id, input, reviewer, now) {
  const menu = store.menu;
  const item = menu.reviews.find(row => row.id === id);
  if (!item) throw menuError(404, 'not_found', '该核验记录不存在。');
  if (!Number.isSafeInteger(input.revision) || input.revision < 1) throw menuError(422, 'invalid_review', '请提供有效的修订号。');
  if (item.revision !== input.revision) throw menuError(409, 'revision_conflict', '核验记录已变化，请刷新后重试。');
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  const action = input.decision;
  if (!['approve', 'reject', 'archive'].includes(action) || reason.length > 500 ||
      (input.reason != null && typeof input.reason !== 'string') || (action !== 'approve' && !reason)) {
    throw menuError(422, 'invalid_review', '请选择有效的审核动作，驳回和停用须填写 500 字以内的理由。');
  }
  const active = menu.published[item.dishId];
  if (action === 'archive' ? item.status !== 'approved' || active?.reviewId !== item.id || !active.active : item.status !== 'pending') {
    throw menuError(409, 'review_state_conflict', '当前状态无法执行此操作。');
  }
  const reviewedAt = new Date(now).toISOString();
  if (action === 'approve') {
    const facilities = menuFacilities(store);
    const details = facilityIssues(facilities, item.fields.canteenId, item.fields.stallId);
    if (item.fields.priceFen !== null && !item.fields.source) details.push({ field: 'source', reason: '请先核对堂食价格来源' });
    if (details.length) throw menuError(422, 'evidence_incomplete', '核验信息不足，无法发布。', { details });
    // Another publication may have introduced the same dish since this batch was queued.
    if (Object.values(menu.published).some(row => row.dishId !== item.dishId && itemKey(row) === itemKey(item.fields))) {
      throw menuError(409, 'duplicate_dish', '同一窗口中已存在该菜名和规格。');
    }
    menu.published[item.dishId] = { ...item.fields, dishId: item.dishId, reviewId: item.id, checkedAt: reviewedAt, active: true };
  } else if (action === 'archive') {
    active.active = false;
  }
  if (action !== 'reject') menu.catalogRevision++;
  item.status = { approve: 'approved', reject: 'rejected', archive: 'archived' }[action];
  item.revision++;
  Object.assign(item, { reviewer, reviewedAt, reviewNote: reason });
  menu.revision++;
  store.audit.push({
    type: 'menu_review_decided', batchId: item.batchId, reviewId: id, dishId: item.dishId,
    actor: reviewer, at: reviewedAt, decision: action, revision: item.revision, reason,
  });
  return { revision: item.revision, catalogRevision: catalogRevision(store), status: item.status };
}

export function createMenuAdmin({ now, bodyJson }) {
  const previews = new Map();
  return async function adminMenu({ store, method, path, query, session, user, request, save }) {
    const match = path.match(/^\/api\/admin\/menu-imports\/([^/]+)(?:\/(commit|approve))?$/);
    const decision = path.match(/^\/api\/admin\/menu-reviews\/dish\/([^/]+)\/decisions$/);
    const previewRequest = method === 'POST' && path === '/api/admin/menu-imports/preview';
    const commitRequest = method === 'POST' && match?.[2] === 'commit';
    const approveBatch = method === 'POST' && match?.[2] === 'approve';
    const batchRequest = method === 'GET' && match && !match[2];
    const listRequest = method === 'GET' && path === '/api/admin/menu-reviews';
    if (!(previewRequest || commitRequest || approveBatch || batchRequest || listRequest || (method === 'POST' && decision))) return undefined;
    if (session?.role !== 'admin') {
      throw menuError(user ? 403 : 401, user ? 'forbidden' : 'unauthenticated', '请先以管理员身份登录。');
    }
    const owner = session.userId;
    const time = now();
    if (previewRequest) {
      for (const [id, item] of previews) if (time >= item.expires) previews.delete(id);
      if (previews.size >= 100 || [...previews.values()].filter(item => item.owner === owner).length >= 8) {
        throw menuError(429, 'preview_limit', '待确认的预览过多，请确认后重试。');
      }
      const { bytes, schemaVersion } = await upload(request);
      let parsed;
      try {
        parsed = parseMenuWorkbook(bytes, schemaVersion);
      } catch (error) {
        if (error.code !== 'invalid_workbook') throw error;
        return {
          status: 422,
          body: {
            code: error.code, message: error.message,
            errors: [{ sheet: '菜品录入', row: null, column: null, code: error.code, message: error.message }], warnings: [],
          },
        };
      }
      const preview = inspectRows(parsed, store);
      if (preview.errors.length) {
        return { status: 422, body: { code: 'invalid_rows', message: '请更正表格中的错误后重新上传。', ...preview } };
      }
      const previewId = randomUUID();
      const expires = time + previewLifetime;
      const expiresAt = new Date(expires).toISOString();
      const baseRevision = importRevision(store);
      previews.set(previewId, { ...preview, previewId, expires, baseRevision, fileHash: hash(bytes), owner, schemaVersion });
      return { status: 200, body: { ...preview, previewId, baseRevision, expiresAt } };
    }
    if (commitRequest) {
      const id = match[1];
      const input = await bodyJson(request);
      const key = request.headers['idempotency-key'];
      if (typeof key !== 'string' || !/^[\w.:~-]{1,120}$/.test(key) || typeof input.baseRevision !== 'string') {
        throw menuError(400, 'invalid_commit', '确认导入需要有效的 baseRevision 和 Idempotency-Key。');
      }
      const existing = store.menu.batches.find(batch => batch.key === key && batch.owner === owner);
      if (existing) {
        if (existing.previewId !== id || existing.baseRevision !== input.baseRevision) {
          throw menuError(409, 'idempotency_conflict', '此幂等键已用于另一项导入。');
        }
        return { status: 200, body: { batchId: existing.id, state: 'pending', counts: existing.counts } };
      }
      const preview = previews.get(id);
      if (!preview || time >= preview.expires) throw menuError(409, 'preview_expired', '预览已过期，请重新上传。');
      if (preview.owner !== owner) throw menuError(403, 'forbidden', '只有创建预览的管理员可以提交。');
      if (input.baseRevision !== preview.baseRevision || preview.baseRevision !== importRevision(store)) {
        throw menuError(409, 'revision_conflict', '菜单数据已变化，请重新预览。');
      }
      const next = structuredClone(store);
      const batch = commitImport(next, preview, owner, key, time);
      await save(next);
      previews.delete(id);
      return { status: 201, body: { batchId: batch.id, state: 'pending', counts: batch.counts } };
    }
    if (batchRequest || approveBatch) {
      const batch = store.menu.batches.find(item => item.id === match[1]);
      if (!batch) throw menuError(404, 'not_found', '导入批次不存在。');
      if (batchRequest) return { status: 200, body: { ...batchState(store.menu, batch), baseRevision: importRevision(store) } };

      const input = await bodyJson(request);
      const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
      if (!Number.isSafeInteger(input.expectedPending) || input.expectedPending < 1 ||
          input.expectedPending > 1000 || !reason || reason.length > 500) {
        throw menuError(422, 'invalid_review', '批量发布需提供预计待核验数量和审核理由。');
      }
      if (input.baseRevision !== importRevision(store)) {
        throw menuError(409, 'revision_conflict', '菜单数据已变化，请重新核对。');
      }
      const next = structuredClone(store);
      const pending = next.menu.reviews.filter(item => item.batchId === batch.id && item.status === 'pending');
      if (pending.length !== input.expectedPending) {
        throw menuError(409, 'review_state_conflict', '待核验数量已变化，请重新检查批次。');
      }
      for (const item of pending) {
        item.fields.supplyStatus = 'available';
        decide(next, item.id, { decision: 'approve', reason, revision: item.revision }, owner, time);
      }
      await save(next);
      return { status: 200, body: { ...batchState(next.menu, batch), catalogRevision: catalogRevision(next) } };
    }
    if (listRequest) {
      const status = query.get('status') ?? 'pending';
      if (!['pending', 'approved', 'rejected', 'archived'].includes(status)) {
        throw invalidConditions([{ field: 'status', reason: '未知审核状态' }]);
      }
      const items = store.menu.reviews.filter(item => item.status === status)
        .sort((a, b) => compare(a.createdAt, b.createdAt) || compare(a.id, b.id))
        .map(({ fields, ...item }) => ({
          ...item, fields,
          active: store.menu.published[item.dishId]?.reviewId === item.id && status === 'approved',
          evidenceSummary: { source: fields.source, hasKnownPrice: fields.priceFen !== null },
        }));
      return { status: 200, body: page(items, {
        cursor: query.get('cursor'), limit: pageLimit(query), revision: importRevision(store), filter: status,
      }) };
    }
    const input = await bodyJson(request);
    const next = structuredClone(store);
    const body = decide(next, decision[1], input, owner, time);
    await save(next);
    return { status: 200, body };
  };
}

function closed(value) {
  return value.isOpen === false || [value.status, value.operatingStatus].some(status => ['closed', 'inactive', 'suspended'].includes(status));
}

export function formalMenu(store, facilities = menuFacilities(store)) {
  return Object.values(store.menu.published).filter(row => row.active && facilities.windows.has(row.stallId))
    .map(row => {
      const { stall, place, floor, window } = facilities.windows.get(row.stallId);
      const validPrice = Number.isSafeInteger(row.priceFen) && row.priceFen >= 0 && row.source && Number.isFinite(Date.parse(row.checkedAt));
      const priceFen = validPrice ? row.priceFen : null;
      const sourceType = /价目牌|实体菜单/.test(row.source || '') ? 'onsite_menu'
        : /窗口员工确认|窗口确认/.test(row.source || '') ? 'stall_declared' : 'user_report';
      return {
        dishId: row.dishId, specId: row.dishId, parentDishId: row.parentDishId, campusId, canteenId: place.id,
        canteenName: place.name, stallId: stall.id, stallName: stall.name, floor: floor.label,
        windowNumber: stall.windowNumber, name: row.name, spec: row.spec ?? '', dataStatus: 'verified',
        priceFen, priceChannel: priceFen === null ? null : 'dine_in', source: row.source,
        sourceType: row.source ? sourceType : null, checkedAt: row.checkedAt, supplyStatus: row.supplyStatus,
        canteenOperatingStatus: closed(place) ? 'closed' : 'unknown',
        stallOperatingStatus: closed(stall) || closed(window) ? 'closed' : 'unknown',
        mealTypes: row.mealTypes, tags: deriveMenuTags(row.name, row.spec, row.source),
        priceId: row.reviewId, evidenceId: row.reviewId,
      };
    });
}

export function publicCatalog(store, query) {
  const facilities = menuFacilities(store);
  const canteenId = query.get('canteenId')?.trim() || null;
  const stallId = query.get('stallId')?.trim() || null;
  const q = query.get('q')?.trim() || '';
  const heat = query.get('heat') || null;
  const dishType = query.get('dishType') || null;
  const cursor = query.get('cursor');
  const rawPage = query.get('page');
  const requestedPage = rawPage === null ? 1 : Number(rawPage);
  const details = facilityIssues(facilities, canteenId, stallId);
  if (query.get('campusId') !== campusId) details.unshift({ field: 'campusId', reason: '当前仅支持奉贤校区' });
  if (numberOfCodePoints(q) > 100) details.push({ field: 'q', reason: '最多 100 个字符' });
  if (heat && !menuHeatValues.has(heat)) details.push({ field: 'heat', reason: 'invalid_enum' });
  if (dishType && !menuDishTypeValues.has(dishType)) details.push({ field: 'dishType', reason: 'invalid_enum' });
  if (rawPage !== null && (!/^[1-9]\d*$/.test(rawPage) || !Number.isSafeInteger(requestedPage) || cursor !== null)) {
    details.push({ field: 'page', reason: '请填写正整数页码，且不能与游标同时使用' });
  }
  if (details.length) throw invalidConditions(details);
  const limit = pageLimit(query);
  const patterns = normalized(q);
  const all = formalMenu(store, facilities);
  const found = all.filter(row => (!canteenId || canteenId === row.canteenId) && (!stallId || stallId === row.stallId) &&
    (!heat || row.tags.heat === heat) && (!dishType || row.tags.dishType === dishType) &&
    [row.name, row.spec || '', row.canteenName, row.stallName].some(value => normalized(value).includes(patterns)))
    .sort((a, b) => compare(a.dishId, b.dishId))
    .map(({ priceId, evidenceId, ...row }) => row);
  const revision = catalogRevision(store);
  const totalPages = Math.ceil(found.length / limit);
  const pageNumber = Math.min(requestedPage, totalPages || 1);
  const filters = [campusId, canteenId, stallId, patterns];
  if (heat || dishType) filters.push(heat);
  if (dishType) filters.push(dishType);
  const results = page(found, {
    cursor, limit, revision, filter: JSON.stringify(filters), start: (pageNumber - 1) * limit,
  });
  return {
    campusId, catalogRevision: revision, ...results,
    ...(cursor === null && { page: pageNumber, totalPages, totalItems: found.length }),
    reasonCode: all.length ? found.length ? null : 'no_match' : 'catalog_empty',
  };
}
