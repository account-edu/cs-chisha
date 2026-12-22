import { randomUUID } from 'node:crypto';
import { fail, text, strings, score, price, profile, photoUrls } from './validation.js';

const reasons = ['恶意刷差评', '广告引流', '人身攻击', '虚假菜品信息', '其他'];
const campusId = 'shnu-fengxian';
const stamp = () => new Date().toISOString();
const identifier = prefix => prefix + '-' + randomUUID();

function userFor(store, session) {
  const user = session?.role === 'user' && store.users.find(item => item.id === session.userId);
  if (!user) fail('请先登录学生账号', 401);
  return user;
}

function admin(session) {
  if (session?.role !== 'admin') fail('请先以管理员身份登录', 401);
}

function findStall(store, id) {
  const item = store.stalls.find(stall => stall.id === id && stall.campusId === campusId);
  if (!item) fail('窗口不存在', 404);
  return item;
}

function findReview(store, id) {
  const review = store.reviews.find(item => item.id === id && item.status === 'active');
  if (!review) fail('评价不存在或已下架', 404);
  findStall(store, review.stallId);
  return review;
}

function author(user) {
  return { userId: user.id, userName: user.name, userAvatar: user.avatar, userRole: user.role };
}

export function publicReview(store, review, session) {
  const { votes = {}, ...safe } = review;
  const mine = session?.role === 'user' ? session.userId : null;
  const owner = mine && store.users.find(u => u.id === mine);
  return {
    ...safe,
    upvotes: Object.values(votes).filter(v => v === 'up').length,
    downvotes: Object.values(votes).filter(v => v === 'down').length,
    isUserUpvoted: !!mine && votes[mine] === 'up',
    isUserDownvoted: !!mine && votes[mine] === 'down',
    isFavorited: !!owner?.favorites?.reviewIds?.includes(review.id),
    isReported: !!mine && store.reports.some(r => r.reviewId === review.id && r.reporterId === mine),
  };
}

function audit(store, session, action, targetId, notes) {
  store.audit.push({ id: identifier('audit'), actor: session.role === 'admin' ? 'admin' : session.userId, action, targetId, notes, createdAt: stamp() });
}

export function refreshRatings(store) {
  const average = (items, field) => items.length ? Math.round(items.reduce((sum, r) => sum + r[field], 0) / items.length * 10) / 10 : 0;
  for (const stall of store.stalls) {
    const reviews = store.reviews.filter(r => r.status === 'active' && r.stallId === stall.id);
    stall.rating = average(reviews, 'rating');
    for (const field of ['tasteScore', 'portionScore', 'valueScore']) stall[field] = average(reviews, field);
    for (const dish of stall.dishes) {
      const samples = reviews.filter(r => r.dishId === dish.id);
      dish.reviewCount = samples.length;
      dish.rating = average(samples, 'rating');
      dish.recommendationRate = samples.length ? Math.round(samples.filter(r => r.rating >= 4).length / samples.length * 100) : 0;
    }
  }
}

function pagination(url) {
  const read = (key, fallback, maximum) => {
    const raw = url.searchParams.get(key);
    if (raw === null) return fallback;
    if (!/^\d+$/.test(raw) || Number(raw) > maximum) fail('分页参数不正确');
    return Number(raw);
  };
  const limit = read('limit', 50, 100);
  if (!limit) fail('分页大小须为1至100');
  return { limit, offset: read('offset', 0, 100000) };
}

// Returns null when this module does not own a route. Writes are committed by the app.
export async function communityRoute({ store, session, method, url, input }) {
  const name = decodeURIComponent(url.pathname);
  const reply = (body, status = 200, changed = false) => ({ body, status, changed });
  if (name === '/api/me/profile' && method === 'GET') return reply({ tasteProfile: userFor(store, session).tasteProfile ?? null });
  if (name === '/api/me/profile' && method === 'PUT') {
    const user = userFor(store, session);
    user.tasteProfile = profile(input.tasteProfile);
    return reply({ tasteProfile: user.tasteProfile }, 200, true);
  }
  if (name === '/api/me/favorites' && method === 'GET') return reply(userFor(store, session).favorites);
  if (name === '/api/me/favorites' && method === 'PUT') {
    const user = userFor(store, session);
    if (!['stall', 'dish', 'review', 'canteen'].includes(input.kind) || typeof input.favorite !== 'boolean') fail('收藏参数不正确');
    const id = text(input.id, '收藏对象');
    if (input.favorite) {
      if (input.kind === 'stall') findStall(store, id);
      if (input.kind === 'dish' && !store.stalls.some(s => s.campusId === campusId && s.dishes.some(d => d.id === id))) fail('菜品不存在', 404);
      if (input.kind === 'review') findReview(store, id);
      if (input.kind === 'canteen' && !(store.maps[campusId]?.places || []).some(p => p.id === id)) fail('食堂不存在', 404);
    }
    user.favorites ??= { stallIds: [], dishIds: [] };
    const key = input.kind + 'Ids';
    const existing = user.favorites[key] || [];
    user.favorites[key] = input.favorite ? [...new Set([...existing, id])] : existing.filter(item => item !== id);
    return reply(user.favorites, 200, true);
  }
  if (name === '/api/me/dining-history' && method === 'GET') return reply(userFor(store, session).diningHistory || []);
  if (name === '/api/me/dining-history' && method === 'POST') {
    const user = userFor(store, session);
    if (!['breakfast', 'lunch', 'dinner', 'snack'].includes(input.mealType)) fail('餐次不正确');
    const date = new Date(input.date + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '') || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input.date) fail('日期须为有效的YYYY-MM-DD');
    const record = { id: identifier('dining'), date: input.date, mealType: input.mealType, stallName: text(input.stallName, '窗口'), dishName: text(input.dishName, '菜品'), price: price(input.price) };
    if (input.rating !== undefined) record.rating = score(input.rating, '评分');
    if (input.comment) record.comment = text(input.comment, '备注', 1000);
    user.diningHistory = [record, ...(user.diningHistory || [])].slice(0, 1000);
    return reply(record, 201, true);
  }
  const historyMatch = name.match(/^\/api\/me\/dining-history\/([^/]+)$/);
  if (historyMatch && method === 'DELETE') {
    const user = userFor(store, session);
    if (!(user.diningHistory || []).some(r => r.id === historyMatch[1])) fail('记录不存在', 404);
    user.diningHistory = user.diningHistory.filter(r => r.id !== historyMatch[1]);
    return reply({ ok: true }, 200, true);
  }
  if (name === '/api/reviews' && method === 'GET') {
    const requestedCampusId = url.searchParams.get('campusId') || campusId;
    const campusRegistered = requestedCampusId === campusId || (store.universities || []).some(u => (u.campuses || []).some(c => c.id === requestedCampusId));
    if (!campusRegistered) fail('当前仅支持奉贤校区');
    const { offset, limit } = pagination(url);
    const stalls = new Set(store.stalls.filter(s => s.campusId === requestedCampusId).map(s => s.id));
    const rows = store.reviews.filter(r => r.status === 'active' && stalls.has(r.stallId)
      && (!url.searchParams.get('stallId') || r.stallId === url.searchParams.get('stallId'))
      && (!url.searchParams.get('dishId') || r.dishId === url.searchParams.get('dishId')));
    return reply(rows.slice(offset, offset + limit).map(r => publicReview(store, r, session)));
  }
  const singleReviewMatch = name.match(/^\/api\/reviews\/([^/]+)$/);
  if (singleReviewMatch && method === 'GET') {
    const review = store.reviews.find(r => r.id === singleReviewMatch[1] && r.status === 'active');
    if (!review) fail('评价不存在或已删除', 404);
    return reply(publicReview(store, review, session));
  }
  if (name === '/api/reviews' && method === 'POST') {
    const user = userFor(store, session);
    const stall = findStall(store, input.stallId);
    const dish = input.dishId ? stall.dishes.find(d => d.id === input.dishId) : null;
    if (input.dishId && !dish) fail('菜品不属于所选窗口');
    if (store.reviews.some(r => r.userId === user.id && r.stallId === stall.id && (r.dishId || null) === (dish?.id || null) && r.status === 'active')) fail('已评价该对象，请先删除原评价再重新发布', 409);
    const review = {
      id: identifier('review'), stallId: stall.id, stallName: stall.name,
      ...(dish ? { dishId: dish.id, dishName: dish.name } : {}),
      ...author(user),
      rating: score(input.rating, '总评分'),
      tasteScore: score(input.tasteScore, '口味评分'),
      portionScore: score(input.portionScore, '分量评分'),
      valueScore: score(input.valueScore, '性价比评分'),
      content: text(input.content, '评价内容', 2000), photos: photoUrls(input.photos),
      createdAt: stamp(), votes: {}, replies: [], status: 'active',
    };
    store.reviews.unshift(review);
    refreshRatings(store);
    return reply(publicReview(store, review, session), 201, true);
  }
  const reviewMatch = name.match(/^\/api\/reviews\/([^/]+)(?:\/(vote|replies))?$/);
  if (reviewMatch && ['DELETE', 'PUT', 'POST'].includes(method)) {
    const [, id, action] = reviewMatch;
    const review = findReview(store, id);
    if (!action && method === 'DELETE') {
      if (session?.role !== 'admin' && userFor(store, session).id !== review.userId) fail('不能删除他人的评价', 403);
      review.status = 'deleted';
      review.deletedAt = stamp();
      audit(store, session, 'review.delete', id);
      refreshRatings(store);
      return reply({ ok: true }, 200, true);
    }
    const user = userFor(store, session);
    if (action === 'vote' && method === 'PUT') {
      if (![null, 'up', 'down'].includes(input.vote)) fail('投票类型不正确');
      review.votes ??= {};
      if (input.vote === null) delete review.votes[user.id];
      else review.votes[user.id] = input.vote;
      return reply(publicReview(store, review, session), 200, true);
    }
    if (action === 'replies' && method === 'POST') {
      if (review.replies.length >= 500) fail('回复数量已达上限', 409);
      const entry = { id: identifier('reply'), reviewId: id, ...author(user), content: text(input.content, '回复', 1000), createdAt: stamp(), upvotes: 0 };
      review.replies.push(entry);
      return reply(entry, 201, true);
    }
  }
  if (name === '/api/reports' && method === 'POST') {
    const user = userFor(store, session);
    const review = findReview(store, input.reviewId);
    if (!reasons.includes(input.reason)) fail('举报原因不正确');
    const prior = store.reports.find(r => r.reviewId === review.id && r.reporterId === user.id && r.status === 'pending');
    if (prior) return reply(prior);
    const report = {
      id: identifier('report'), reviewId: review.id, reporterId: user.id, reporterName: user.name,
      targetContent: review.content.slice(0, 200), stallName: review.stallName,
      reason: input.reason, description: input.description ? text(input.description, '举报说明', 1000) : '',
      reportedAt: stamp(), status: 'pending',
    };
    store.reports.unshift(report);
    return reply(report, 201, true);
  }
  if (name === '/api/admin/reports' && method === 'GET') {
    admin(session);
    const { offset, limit } = pagination(url);
    return reply(store.reports.slice(offset, offset + limit));
  }
  const resolve = name.match(/^\/api\/admin\/reports\/([^/]+)\/resolve$/);
  if (resolve && method === 'POST') {
    admin(session);
    const report = store.reports.find(r => r.id === resolve[1]);
    if (!report) fail('举报不存在', 404);
    if (report.status !== 'pending') fail('举报已处理', 409);
    if (!['delete_review', 'dismiss'].includes(input.action)) fail('处置类型不正确');
    const notes = text(input.notes, '处置依据', 1000);
    if (input.action === 'delete_review') {
      const review = store.reviews.find(r => r.id === report.reviewId);
      if (review) { review.status = 'deleted'; review.deletedAt = stamp(); }
    }
    report.status = input.action === 'delete_review' ? 'approved_delete' : 'rejected';
    report.resolvedAt = stamp();
    report.resolutionNotes = notes;
    audit(store, session, 'report.' + input.action, report.id, notes);
    refreshRatings(store);
    return reply(report, 200, true);
  }
  if (name === '/api/submissions' && method === 'POST') {
    const user = userFor(store, session);
    const stall = findStall(store, input.stallId);
    const submission = {
      id: identifier('submission'), stallId: stall.id, stallName: stall.name,
      dishName: text(input.dishName, '菜名'), price: price(input.price),
      taste: typeof input.taste === 'string' ? input.taste.slice(0, 200) : '',
      ingredients: strings(input.ingredients || [], '配料', 50),
      imageUrl: photoUrls(input.imageUrl ? [input.imageUrl] : [])[0] || '',
      submittedBy: user.name, userId: user.id, submittedAt: stamp(), status: 'pending',
    };
    store.submissions.unshift(submission);
    return reply(submission, 201, true);
  }
  if (name === '/api/admin/submissions' && method === 'GET') {
    admin(session);
    const { offset, limit } = pagination(url);
    return reply(store.submissions.slice(offset, offset + limit));
  }
  const decision = name.match(/^\/api\/admin\/submissions\/([^/]+)\/resolve$/);
  if (decision && method === 'POST') {
    admin(session);
    const submission = store.submissions.find(s => s.id === decision[1]);
    if (!submission) fail('投稿不存在', 404);
    if (submission.status !== 'pending') fail('投稿已处理', 409);
    if (!['approved', 'rejected'].includes(input.status)) fail('审核状态不正确');
    const stall = findStall(store, submission.stallId);
    if (input.status === 'approved') {
      const dish = {
        id: identifier('dish'), stallId: stall.id, stallName: stall.name,
        name: submission.dishName, price: submission.price, taste: submission.taste,
        tasteTags: [], ingredients: submission.ingredients, imageUrl: submission.imageUrl,
        spicyLevel: 0, spicyLevelKnown: false, rating: 0, reviewCount: 0, recommendationRate: 0,
        isAuditApproved: true, submittedBy: submission.submittedBy, mealTypes: ['lunch', 'dinner'],
      };
      stall.dishes.push(dish);
      submission.publishedDishId = dish.id;
    }
    submission.status = input.status;
    submission.auditNotes = typeof input.notes === 'string' ? input.notes.slice(0, 1000) : '';
    audit(store, session, 'submission.' + input.status, submission.id, submission.auditNotes);
    return reply(submission, 200, true);
  }
  return null;
}
