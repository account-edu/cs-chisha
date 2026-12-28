import { createServer } from 'node:http';
import { createHash, randomBytes, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadStore, persistStore } from './storage.js';
import { communityRoute } from './community.js';
import { createRecommender } from './recommendations.js';
import { createMenuAdmin, publicCatalog } from './menu.js';
import { createMenuRecommender, randomMenuDish } from './menu-selection.js';
import { profile as cleanProfile, price as cleanPrice } from './validation.js';

const defaultRoot = import.meta.url ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') : '/';

export async function createApplication({ root = defaultRoot, dataDir, env = process.env, fetchImpl = globalThis.fetch, storage, sessionStore = new Map(), publicRequest = false, menuAI, menuChat, now = Date.now } = {}) {
const projectRoot = root;
const storeDir = path.resolve(dataDir || env.CHISHA_DATA_DIR || path.join(projectRoot, '.data'));
const storeFile = path.join(storeDir, 'chisha.json');
const mapsSeedFile = path.join(projectRoot, 'src', 'mock', 'maps.json');
const sessionCookie = 'chisha_session';
const sessionMaxAge = 60 * 60 * 24 * 14;
const sessions = sessionStore;
const loginAttempts = new Map();
const adminAccounts = [
  [env.ADMIN_USERNAME, env.ADMIN_PASSWORD],
  [env.ADMIN_SECONDARY_USERNAME, env.ADMIN_SECONDARY_PASSWORD],
  [env.ADMIN_TERTIARY_USERNAME, env.ADMIN_TERTIARY_PASSWORD],
].filter(([username, password]) => username && password);

let store = storage ? await storage.load() : await loadStore(storeFile, mapsSeedFile);
async function saveStore(nextStore) {
  if (storage) await storage.save(nextStore);
  else await persistStore(storeFile, nextStore);
}
function clientAddress(request) {
  return publicRequest ? request.headers['x-chisha-client-ip'] || 'cloud' : request.socket.remoteAddress;
}
const recommend = createRecommender({
  env: publicRequest ? { ...env, DEEPSEEK_API_KEY: undefined } : env,
  fetchImpl,
});
let mutationQueue = Promise.resolve();
const adminMenu = createMenuAdmin({ now, bodyJson });
const recommendMenu = createMenuRecommender(menuAI);

function json(response, status, value, headers = {}) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  response.end(JSON.stringify(value));
}

async function bodyJson(request) {
  if (!(request.headers['content-type'] || '').toLowerCase().startsWith('application/json')) throw Object.assign(new Error('请使用JSON请求'), { status: 415 });
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 12 * 1024 * 1024) throw Object.assign(new Error('请求内容过大'), { status: 413 });
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try { const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(); return parsed; }
  catch { throw Object.assign(new Error('请求内容不是有效 JSON'), { status: 400 }); }
}

function cookies(request) {
  return Object.fromEntries((request.headers.cookie || '').split(';').map((part) => {
    const index = part.indexOf('=');
    return index < 0 ? ['', ''] : [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }).filter(([key]) => key));
}

async function currentSession(request, role = 'user') {
  const token = cookies(request)[role === 'admin' ? 'chisha_admin_session' : sessionCookie];
  const session = token && /^[\w-]{43}$/.test(token) && await sessions.get(token);
  if (!session || session.role !== role || session.expiresAt < Date.now()) {
    if (session?.expiresAt < Date.now()) await sessions.delete(token);
    return null;
  }
  return session;
}

function cookieHeader(token, role = 'user') {
  const secure = env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  return `${role === 'admin' ? 'chisha_admin_session' : sessionCookie}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sessionMaxAge}${secure}`;
}

function clearCookieHeader(role = 'user') {
  const secure = env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  return `${role === 'admin' ? 'chisha_admin_session' : sessionCookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

function publicUser(user) {
  const { passwordSalt, passwordHash, ...safeUser } = user;
  if (safeUser.studentId) safeUser.studentId = `${safeUser.studentId.slice(0, 6)}****`;
  return safeUser;
}

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 64).toString('hex') };
}

function verifyPassword(password, salt, hash) {
  if (typeof password !== 'string' || typeof salt !== 'string' || typeof hash !== 'string') return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}

function constantTimeTextEqual(value, expected) {
  const left = createHash('sha256').update(String(value)).digest();
  const right = createHash('sha256').update(String(expected)).digest();
  return timingSafeEqual(left, right);
}

function isRateLimited(request, key) {
  const address = clientAddress(request) || 'local';
  const id = `${address}:${key}`;
  const now = Date.now();
  const prior = loginAttempts.get(id) || { count: 0, since: now };
  if (now - prior.since > 15 * 60 * 1000) { loginAttempts.delete(id); return false; }
  return prior.count >= 10;
}

function recordFailedLogin(request, key) {
  const id = `${clientAddress(request) || 'local'}:${key}`;
  const now = Date.now();
  const prior = loginAttempts.get(id) || { count: 0, since: now };
  if (now - prior.since > 15 * 60 * 1000) loginAttempts.set(id, { count: 1, since: now });
  else loginAttempts.set(id, { ...prior, count: prior.count + 1 });
}

async function setSession(response, role, userId = undefined) {
  const token = randomBytes(32).toString('base64url');
  await sessions.set(token, { role, userId, expiresAt: Date.now() + sessionMaxAge * 1000 });
  response.setHeader('Set-Cookie', cookieHeader(token, role));
}

function requireAdmin(session, response) {
  if (session?.role === 'admin') return true;
  json(response, 401, { message: '请先以管理员身份登录。' });
  return false;
}

function requiredText(value, label, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw Object.assign(new Error(`${label}不能为空且不超过${max}个字符`), { status: 400 });
  return value.trim();
}

function cleanStallInput(input, place, campusId, id) {
  const name = requiredText(input.name, '窗口名称');
  const windowNumber = requiredText(input.windowNumber, '窗口位置');
  const dishes = Array.isArray(input.dishes) ? input.dishes.slice(0, 100).map((dish) => ({
    ...dish,
    id: typeof dish.id === 'string' && dish.id ? dish.id : `dish-${randomUUID()}`,
    stallId: id,
    stallName: name,
    name: requiredText(dish.name, '菜品名称'),
    price: cleanPrice(dish.price),
    taste: typeof dish.taste === 'string' ? dish.taste.slice(0, 200) : '',
    tasteTags: Array.isArray(dish.tasteTags) ? dish.tasteTags.slice(0, 10) : [],
    ingredients: Array.isArray(dish.ingredients) ? dish.ingredients.slice(0, 50) : [],
    imageUrl: typeof dish.imageUrl === 'string' ? dish.imageUrl.slice(0, 2048) : '',
    spicyLevel: Number.isInteger(dish.spicyLevel) && dish.spicyLevel >= 0 && dish.spicyLevel <= 3 ? dish.spicyLevel : 0,
    spicyLevelKnown: Number.isInteger(dish.spicyLevel) && dish.spicyLevel >= 0 && dish.spicyLevel <= 3,
    rating: 0,
    reviewCount: 0,
    recommendationRate: 0,
    isAuditApproved: true,
    mealTypes: Array.isArray(dish.mealTypes) ? dish.mealTypes : ['lunch', 'dinner'],
  })) : [];
  for (const dish of dishes) if (!Number.isFinite(dish.price) || dish.price < 0) throw Object.assign(new Error('菜品价格不正确'), { status: 400 });
  return {
    id,
    universityId: 'shnu',
    campusId,
    areaId: place.areaId,
    areaName: place.name,
    category: place.kind === 'shop' ? 'campus_shop' : 'canteen',
    name,
    windowNumber,
    tags: Array.isArray(input.tags) ? input.tags.slice(0, 20) : [],
    averagePrice: Number.isFinite(Number(input.averagePrice)) ? Number(input.averagePrice) : 0,
    rating: 0,
    tasteScore: 0,
    portionScore: 0,
    valueScore: 0,
    openHours: typeof input.openHours === 'string' ? input.openHours.slice(0, 100) : '',
    description: typeof input.description === 'string' ? input.description.slice(0, 1000) : '',
    coverImage: typeof input.coverImage === 'string' ? input.coverImage.slice(0, 2048) : '',
    shopPhotos: Array.isArray(input.shopPhotos) ? input.shopPhotos.slice(0, 10) : [],
    menuPhotos: Array.isArray(input.menuPhotos) ? input.menuPhotos.slice(0, 10) : [],
    dishes,
  };
}

async function handle(request, response) {
  const url = new URL(request.url, 'http://localhost');
  const method = request.method || 'GET';
  const pathName = decodeURIComponent(url.pathname);
  const session = await currentSession(request, pathName.startsWith('/api/admin/') ? 'admin' : 'user');

  if (method === 'GET' && pathName === '/api/catalog') {
    return json(response, 200, { requestId: randomUUID(), ...publicCatalog(store, url.searchParams) });
  }
  if (method === 'GET' && pathName === '/api/catalog/random') {
    return json(response, 200, { item: randomMenuDish(store, url.searchParams.get('previous')) });
  }
  if (method === 'POST' && pathName === '/api/mvp2/recommendations') {
    const input = await bodyJson(request);
    return json(response, 200, { requestId: randomUUID(), ...await recommendMenu(input, () => store, session) });
  }
  if (method === 'POST' && (pathName === '/api/menu-chat/unlock' || pathName === '/api/menu-chat')) {
    const input = await bodyJson(request);
    if (!menuChat) return json(response, 503, { message: '干饭百事通暂未启用。' });
    if (!menuChat.authorize(input?.code)) return json(response, 403, { message: 'AI 专用口令不正确。' });
    if (pathName.endsWith('/unlock')) return json(response, 200, { ok: true });
    const history = input.history;
    if (!Array.isArray(history) || !history.length || history.length > 10 || history.at(-1)?.role !== 'user' ||
        !history.every(message => message && ['user', 'assistant'].includes(message.role) &&
          typeof message.text === 'string' && message.text.trim() && message.text.length <= 1600)) {
      return json(response, 400, { message: '请输入有效的菜品问题。' });
    }
    const { status, ...reply } = await menuChat.reply(history.map(({ role, text }) => ({ role, text })), () => store);
    return json(response, status, reply);
  }
  if (/^\/api\/admin\/menu-(?:imports|reviews)(?:\/|$)/.test(pathName)) {
    const user = session ? null : await currentSession(request);
    const result = await adminMenu({
      store, method, path: pathName, query: url.searchParams, session, user, request,
      save: async next => { await saveStore(next); store = next; },
    });
    if (result) return json(response, result.status, { requestId: randomUUID(), ...result.body });
  }

  if (method === 'GET' && pathName === '/api/health') return json(response, 200, { ok: true, campus: 'shnu-fengxian', storeVersion: 2 });
  if (method === 'POST' && pathName === '/api/recommendations') {
    const input = await bodyJson(request);
    return json(response, 200, await recommend(input, () => store, session, clientAddress(request)));
  }
  if (/^\/api\/(?:me(?:\/|$)|reviews(?:\/|$)|reports$|submissions$|admin\/(?:reports|submissions)(?:\/|$))/.test(pathName)) {
    const input = ['POST', 'PUT', 'PATCH'].includes(method) ? await bodyJson(request) : {};
    const result = await communityRoute({ store, session, method, url, input });
    if (result) {
      if (result.changed) await saveStore(store);
      return json(response, result.status, result.body);
    }
  }

  if (method === 'GET' && pathName === '/api/auth/session') {
    const user = session?.role === 'user' ? store.users.find((item) => item.id === session.userId) : null;
    return json(response, 200, { authenticated: !!user, user: user ? publicUser(user) : null });
  }
  if (method === 'POST' && pathName === '/api/auth/login') {
    const input = await bodyJson(request);
    const identity = String(input.studentId || '').trim();
    if (isRateLimited(request, identity)) return json(response, 429, { message: '登录尝试次数过多，请 15 分钟后再试。' });
    const user = store.users.find((item) => item.studentId === identity);
    if (!user || !verifyPassword(input.password, user.passwordSalt, user.passwordHash)) {
      recordFailedLogin(request, identity);
      return json(response, 401, { message: '学号或密码不正确。' });
    }
    await setSession(response, 'user', user.id);
    return json(response, 200, { authenticated: true, user: publicUser(user) });
  }
  if (method === 'POST' && pathName === '/api/auth/register') {
    const input = await bodyJson(request);
    const name = requiredText(input.name, '姓名', 80);
    const studentId = requiredText(input.studentId, '学号', 60);
    const password = input.password;
    if (typeof password !== 'string' || password.length < 8 || password.length > 120) return json(response, 400, { message: '密码需要为 8 到 120 个字符。' });
    if (store.users.some((item) => item.studentId === studentId)) return json(response, 409, { message: '这个学号已经注册。' });
    const inviteCode = String(input.inviteCode || '').trim().toUpperCase();
    const invite = store.invites.find((item) => item.code === inviteCode && item.status === 'active');
    if (!invite) return json(response, 400, { message: '邀请码无效或已使用，请联系内测负责人。' });
    const passwordData = hashPassword(password);
    const user = {
      id: `user-${randomUUID()}`,
      name,
      avatar: '/images/avatar-default.svg',
      role: 'student',
      studentId,
      department: typeof input.department === 'string' ? input.department.slice(0, 100) : '',
      university: '上海师范大学',
      campus: '奉贤校区',
      inviteCodeUsed: invite.code,
      tasteProfile: input.tasteProfile === undefined ? null : cleanProfile(input.tasteProfile),
      favorites: { stallIds: [], dishIds: [] },
      passwordSalt: passwordData.salt,
      passwordHash: passwordData.hash,
      createdAt: new Date().toISOString(),
    };
    invite.status = 'used';
    invite.usedBy = name;
    invite.isUsed = true;
    store.users.push(user);
    await saveStore(store);
    await setSession(response, 'user', user.id);
    return json(response, 201, { authenticated: true, user: publicUser(user) });
  }
  if (method === 'POST' && pathName === '/api/auth/logout') {
    const token = cookies(request)[sessionCookie];
    if (token && session) await sessions.delete(token);
    return json(response, 200, { ok: true }, { 'Set-Cookie': clearCookieHeader() });
  }
  if (method === 'GET' && pathName === '/api/admin/session') {
    return json(response, 200, { authenticated: session?.role === 'admin', username: session?.role === 'admin' ? session.userId : undefined });
  }
  if (method === 'POST' && pathName === '/api/admin/login') {
    const input = await bodyJson(request);
    if (adminAccounts.length === 0) return json(response, 503, { message: '管理员账号尚未配置，请在项目根目录 .env.local 设置 ADMIN_USERNAME 和 ADMIN_PASSWORD。' });
    if (isRateLimited(request, 'admin')) return json(response, 429, { message: '登录尝试次数过多，请 15 分钟后再试。' });
    const account = typeof input.username === 'string' && typeof input.password === 'string'
      ? adminAccounts.find(([username, password]) =>
          constantTimeTextEqual(input.username, username) && constantTimeTextEqual(input.password, password))
      : undefined;
    if (!account) {
      recordFailedLogin(request, 'admin');
      return json(response, 401, { message: '账号或密码不正确。' });
    }
    await setSession(response, 'admin', account[0]);
    return json(response, 200, { authenticated: true, username: account[0] });
  }
  if (method === 'POST' && pathName === '/api/admin/logout') {
    const token = cookies(request)['chisha_admin_session'];
    if (token && session) await sessions.delete(token);
    return json(response, 200, { ok: true }, { 'Set-Cookie': clearCookieHeader('admin') });
  }

  function hasRegisteredCampus(campusId) {
    if (campusId === 'shnu-fengxian') return true;
    return (store.universities || []).some((univ) => (univ.campuses || []).some((campus) => campus.id === campusId));
  }

  if (method === 'GET' && pathName === '/api/universities') {
    return json(response, 200, store.universities || []);
  }
  if (method === 'GET' && pathName === '/api/admin/universities') {
    if (!requireAdmin(session, response)) return;
    return json(response, 200, store.universities || []);
  }
  if (method === 'POST' && pathName === '/api/admin/universities') {
    if (!requireAdmin(session, response)) return;
    const input = await bodyJson(request);
    const name = requiredText(input.name, '大学名称', 100);
    const shortName = typeof input.shortName === 'string' ? input.shortName.trim().slice(0, 40) : '';
    const city = typeof input.city === 'string' ? input.city.trim().slice(0, 40) : '';
    const universities = store.universities || (store.universities = []);
    if (universities.some((item) => item.name.trim().toLowerCase() === name.toLowerCase())) {
      return json(response, 409, { message: '这所大学已经录入了。' });
    }
    const university = {
      id: `univ-${randomUUID().slice(0, 8)}`,
      name,
      shortName: shortName || name.slice(0, 6),
      city,
      campuses: [],
    };
    universities.push(university);
    await saveStore(store);
    return json(response, 201, university);
  }
  const deleteUnivMatch = pathName.match(/^\/api\/admin\/universities\/([^/]+)$/);
  if (method === 'DELETE' && deleteUnivMatch) {
    if (!requireAdmin(session, response)) return;
    const univId = deleteUnivMatch[1];
    if (univId === 'shnu') return json(response, 400, { message: '默认试点大学不可删除。' });
    const universities = store.universities || [];
    const index = universities.findIndex((item) => item.id === univId);
    if (index < 0) return json(response, 404, { message: '找不到这所大学。' });
    universities.splice(index, 1);
    await saveStore(store);
    return json(response, 200, { ok: true });
  }
  const createCampusMatch = pathName.match(/^\/api\/admin\/universities\/([^/]+)\/campuses$/);
  if (method === 'POST' && createCampusMatch) {
    if (!requireAdmin(session, response)) return;
    const univId = createCampusMatch[1];
    const university = (store.universities || []).find((item) => item.id === univId);
    if (!university) return json(response, 404, { message: '找不到所属大学，请先录入或选择大学。' });
    const input = await bodyJson(request);
    const name = requiredText(input.name, '校区名称', 100);
    university.campuses ||= [];
    if (university.campuses.some((item) => item.name.trim().toLowerCase() === name.toLowerCase())) {
      return json(response, 409, { message: `${university.name}下已存在同名校区。` });
    }
    const campus = {
      id: `campus-${randomUUID().slice(0, 8)}`,
      name,
      isPilot: false,
      canteenAreas: [],
    };
    university.campuses.push(campus);
    await saveStore(store);
    return json(response, 201, { universityId: university.id, campus });
  }
  const deleteCampusMatch = pathName.match(/^\/api\/admin\/universities\/([^/]+)\/campuses\/([^/]+)$/);
  if (method === 'DELETE' && deleteCampusMatch) {
    if (!requireAdmin(session, response)) return;
    const [, univId, campusId] = deleteCampusMatch;
    if (campusId === 'shnu-fengxian') return json(response, 400, { message: '默认试点校区不可删除。' });
    const university = (store.universities || []).find((item) => item.id === univId);
    if (!university) return json(response, 404, { message: '找不到所属大学。' });
    const before = (university.campuses || []).length;
    university.campuses = (university.campuses || []).filter((item) => item.id !== campusId);
    if (university.campuses.length === before) return json(response, 404, { message: '找不到这个校区。' });
    await saveStore(store);
    return json(response, 200, { ok: true });
  }

  const mapMatch = pathName.match(/^\/api\/campuses\/([^/]+)\/map$/);
  if (method === 'GET' && mapMatch) {
    if (!hasRegisteredCampus(mapMatch[1])) return json(response, 404, { message: '当前仅支持奉贤校区。' });
    const map = store.maps[mapMatch[1]];
    return map ? json(response, 200, map) : json(response, 404, { message: '该校区暂未录入校园地图。' });
  }
  const campusStallsMatch = pathName.match(/^\/api\/campuses\/([^/]+)\/stalls$/);
  if (method === 'GET' && campusStallsMatch) {
    if (!hasRegisteredCampus(campusStallsMatch[1])) return json(response, 404, { message: '当前仅支持奉贤校区。' });
    return json(response, 200, store.stalls.filter((item) => item.campusId === campusStallsMatch[1]));
  }

  if (method === 'GET' && pathName === '/api/admin/invites') {
    if (!requireAdmin(session, response)) return;
    return json(response, 200, store.invites);
  }
  if (method === 'POST' && pathName === '/api/admin/invites') {
    if (!requireAdmin(session, response)) return;
    const input = await bodyJson(request);
    const count = Math.max(1, Math.min(100, Math.floor(Number(input.count) || 1)));
    const prefix = requiredText(input.prefix || 'SHNU26', '邀请码前缀', 32).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const created = Array.from({ length: count }, () => {
      let code;
      do { code = `${prefix}-${randomBytes(3).toString('hex').toUpperCase()}`; }
      while (store.invites.some((item) => item.code === code));
      return { id: `invite-${randomUUID()}`, code, university: '上海师范大学', campus: '奉贤校区', canteen: '内测用户', issuedTo: '', issuedDate: new Date().toISOString().slice(0, 10), isUsed: false, status: 'active' };
    });
    store.invites.unshift(...created);
    await saveStore(store);
    return json(response, 201, created);
  }

  if (method === 'GET' && pathName === '/api/admin/stalls') {
    if (!requireAdmin(session, response)) return;
    return json(response, 200, store.stalls.filter((item) => item.campusId === 'shnu-fengxian'));
  }
  if (method === 'POST' && pathName === '/api/admin/stalls') {
    if (!requireAdmin(session, response)) return;
    const input = await bodyJson(request);
    const campusId = 'shnu-fengxian';
    const map = store.maps[campusId];
    const place = map?.places.find((item) => item.id === input.placeId);
    const floor = place?.floors.find((item) => item.number === Number(input.floorNumber));
    if (!place || !floor) return json(response, 400, { message: '请选择有效的餐饮地点和楼层。' });
    const id = `stall-${randomUUID()}`;
    const stall = cleanStallInput(input.stall || {}, place, campusId, id);
    floor.windows.push({ stallId: id });
    store.stalls.unshift(stall);
    store.menu.revision++;
    store.menu.catalogRevision++;
    await saveStore(store);
    return json(response, 201, stall);
  }
  const addDishMatch = pathName.match(/^\/api\/admin\/stalls\/([^/]+)\/dishes$/);
  if (method === 'POST' && addDishMatch) {
    if (!requireAdmin(session, response)) return;
    const stall = store.stalls.find((item) => item.id === addDishMatch[1]);
    if (!stall) return json(response, 404, { message: '找不到这个窗口。' });
    const input = await bodyJson(request);
    const name = requiredText(input.name, '菜品名称');
    const price = cleanPrice(input.price);
    if (!Number.isFinite(price) || price < 0) return json(response, 400, { message: '菜品价格不正确。' });
    const dish = {
      id: `dish-${randomUUID()}`, stallId: stall.id, stallName: stall.name, name, price,
      taste: typeof input.taste === 'string' ? input.taste.slice(0, 200) : '',
      tasteTags: Array.isArray(input.tasteTags) ? input.tasteTags.slice(0, 10) : [],
      ingredients: Array.isArray(input.ingredients) ? input.ingredients.slice(0, 50) : [],
      spicyLevel: Number.isInteger(input.spicyLevel) && input.spicyLevel >= 0 && input.spicyLevel <= 3 ? input.spicyLevel : 0,
      spicyLevelKnown: Number.isInteger(input.spicyLevel) && input.spicyLevel >= 0 && input.spicyLevel <= 3,
      rating: 0, reviewCount: 0, recommendationRate: 0,
      imageUrl: typeof input.imageUrl === 'string' ? input.imageUrl.slice(0, 2048) : '',
      isAuditApproved: true,
      mealTypes: Array.isArray(input.mealTypes) ? input.mealTypes : ['lunch', 'dinner'],
    };
    stall.dishes.push(dish);
    await saveStore(store);
    return json(response, 201, dish);
  }
  const deleteStallMatch = pathName.match(/^\/api\/admin\/stalls\/([^/]+)$/);
  if (method === 'DELETE' && deleteStallMatch) {
    if (!requireAdmin(session, response)) return;
    const id = deleteStallMatch[1];
    store.stalls = store.stalls.filter((item) => item.id !== id);
    store.menu.revision++;
    store.menu.catalogRevision++;
    for (const map of Object.values(store.maps)) for (const place of map.places) for (const floor of place.floors) floor.windows = floor.windows.filter((item) => item.stallId !== id);
    await saveStore(store);
    return json(response, 200, { ok: true });
  }
  if (method === 'GET' && pathName === '/api/admin/maps/shnu-fengxian') {
    if (!requireAdmin(session, response)) return;
    return json(response, 200, store.maps['shnu-fengxian']);
  }
  const uploadedImageMatch = pathName.match(/^\/api\/uploads\/([a-f0-9-]+\.(?:png|jpg|webp|gif))$/i);
  if (method === 'GET' && uploadedImageMatch) {
    try {
      const imagePath = path.join(storeDir, 'uploads', uploadedImageMatch[1]);
      const bytes = storage ? await storage.readImage(uploadedImageMatch[1]) : await readFile(imagePath);
      const extension = path.extname(imagePath).toLowerCase();
      const contentType = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }[extension];
      response.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=86400' });
      response.end(bytes);
    } catch { json(response, 404, { message: '图片不存在。' }); }
    return;
  }
  if (method === 'POST' && pathName === '/api/admin/uploads') {
    if (!requireAdmin(session, response)) return;
    const input = await bodyJson(request);
    const match = typeof input.dataUrl === 'string' && input.dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([a-zA-Z0-9+/=]+)$/);
    if (!match) return json(response, 400, { message: '只支持 PNG、JPG、WEBP 或 GIF 图片。' });
    const bytes = Buffer.from(match[2], 'base64');
    if (!bytes.length || bytes.length > 8 * 1024 * 1024) return json(response, 413, { message: '图片大小不能超过 8 MB。' });
    const isPng = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isWebp = bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    const isGif = bytes.toString('ascii', 0, 3) === 'GIF';
    if (!(isPng || isJpeg || isWebp || isGif)) return json(response, 400, { message: '文件内容不是有效的图片。' });
    const extension = isPng ? 'png' : isJpeg ? 'jpg' : isWebp ? 'webp' : 'gif';
    const fileName = `${randomUUID()}.${extension}`;
    const uploadDir = path.join(storeDir, 'uploads');
    if (storage) await storage.writeImage(fileName, bytes);
    else {
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, fileName), bytes, { flag: 'wx' });
    }
    return json(response, 201, { url: `/api/uploads/${fileName}` });
  }

  if (pathName.startsWith('/api/')) return json(response, 404, { message: '接口不存在。' });
  return serveStatic(pathName, response);
}

const mimeTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
async function serveStatic(urlPath, response) {
  const distDir = path.join(projectRoot, 'dist');
  const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const resolved = path.resolve(distDir, relative);
  if (!resolved.startsWith(`${distDir}${path.sep}`) && resolved !== path.join(distDir, 'index.html')) return json(response, 403, { message: 'Forbidden' });
  try {
    const contents = await readFile(resolved);
    response.writeHead(200, { 'Content-Type': mimeTypes[path.extname(resolved).toLowerCase()] || 'application/octet-stream' });
    response.end(contents);
  } catch {
    try {
      const html = await readFile(path.join(distDir, 'index.html'));
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(html);
    } catch { json(response, 503, { message: '先运行 npm run build 生成网页文件。' }); }
  }
}


function checkOrigin(request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  if (publicRequest) return; // The Worker verifies the origin before forwarding.
  const defaults = ['http://127.0.0.1:4317', 'http://localhost:4317', 'http://127.0.0.1:5173', 'http://localhost:5173', 'http://127.0.0.1:5174', 'http://localhost:5174'];
  const allowed = new Set([...defaults, 'http://' + request.headers.host, ...(env.CHISHA_ALLOWED_ORIGINS || '').split(',').filter(Boolean)]);
  if ((request.headers.origin && !allowed.has(request.headers.origin)) || request.headers['sec-fetch-site'] === 'cross-site') {
    throw Object.assign(new Error('不允许跨来源写入'), { status: 403 });
  }
}
return createServer((request, response) => {
  const report = error => {
    const status = error instanceof URIError ? 400 : error.status || 500;
    const menuPath = /^\/api\/(?:catalog(?:[/?]|$)|mvp2\/recommendations(?:[/?]|$)|admin\/menu-(?:imports|reviews)(?:[/?]|$))/.test(request.url || '');
    const contract = menuPath ? {
      code: status === 500 ? 'server_error' : error.code || (status === 403 ? 'forbidden' : 'invalid_request'),
      ...(error.details && { details: error.details }),
    } : {};
    if (!response.headersSent) json(response, status, {
      ...contract, message: status === 500 ? '服务暂时不可用，请稍后重试。' : error.message, requestId: randomUUID(),
    });
    else response.destroy();
  };
  const run = async () => {
    checkOrigin(request);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    return handle(request, response);
  };
  if (['GET', 'HEAD'].includes(request.method) || ['/api/recommendations', '/api/mvp2/recommendations'].includes(request.url?.split('?')[0])) {
    mutationQueue.then(run).catch(report);
  } else {
    const operation = mutationQueue.then(async () => {
      const before = structuredClone(store);
      try { await run(); } catch (error) { store = before; throw error; }
    });
    mutationQueue = operation.catch(() => {});
    operation.catch(report);
  }
});

}
