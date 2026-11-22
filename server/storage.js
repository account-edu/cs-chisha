import { readFile, writeFile, mkdir, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

export async function loadStore(file, seedFile) {
  const seeds = JSON.parse(await readFile(seedFile, 'utf8'));
  let data;
  try {
    data = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return normalizeStore(undefined, seeds);
  }
  return normalizeStore(data, seeds);
}

export function normalizeStore(data, seeds) {
  if (data === undefined) {
    data = { version: 1, maps: structuredClone(seeds), stalls: [], users: [], invites: [] };
  }
  if (!data || typeof data !== 'object' || !data.maps || typeof data.maps !== 'object') throw new Error('数据文件格式无效，未覆盖原文件');
  for (const key of ['stalls', 'users', 'invites']) if (!Array.isArray(data[key])) throw new Error('数据文件缺少必要集合，未覆盖原文件');
  if (data.version > 2) throw new Error('数据版本较新，请使用兼容版本服务');
  for (const key of ['reviews', 'reports', 'submissions', 'audit']) {
    if (data[key] === undefined) data[key] = [];
    if (!Array.isArray(data[key])) throw new Error('数据集合格式无效：' + key);
  }
  if (data.menu === undefined) data.menu = { revision: 0, catalogRevision: 0, batches: [], reviews: [], published: {} };
  if (!data.menu || typeof data.menu !== 'object' || Array.isArray(data.menu)) {
    throw new Error('菜单数据格式无效，未覆盖原文件');
  }
  const { revision, catalogRevision, batches, reviews, published } = data.menu;
  if (![revision, catalogRevision].every(item => Number.isSafeInteger(item) && item >= 0) ||
      !Array.isArray(batches) || !Array.isArray(reviews) || !published ||
      typeof published !== 'object' || Array.isArray(published)) {
    throw new Error('菜单数据格式无效，未覆盖原文件');
  }
  // Only append missing places: preserve administrator edits and all existing windows.
  const seed = seeds['shnu-fengxian'];
  const map = data.maps['shnu-fengxian'];
  if (map && seed) for (const place of seed.places) {
    if (!map.places.some(item => item.id === place.id)) map.places.push(structuredClone(place));
  }
  data.version = 2;
  return data;
}

export async function persistStore(file, data) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    await rename(temporary, file);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
}
