import { normalizeStore } from './storage.js';

// SQLite-backed Durable Object values have a per-value size limit.
const chunkSize = 512 * 1024;

async function readBytes(storage, key) {
  const count = await storage.get(key);
  if (count === undefined) return undefined;
  const names = Array.from({ length: count }, (_, i) => key + ':' + i);
  const chunks = await storage.get(names);
  return Buffer.concat(names.map(name => chunks.get(name)));
}

async function writeBytes(storage, key, bytes) {
  await storage.transaction(async txn => {
    const oldCount = await txn.get(key) ?? 0;
    const count = Math.ceil(bytes.length / chunkSize);
    const entries = { [key]: count };
    for (let i = 0; i < count; i++) {
      entries[key + ':' + i] = bytes.subarray(i * chunkSize, (i + 1) * chunkSize);
    }
    await txn.put(entries);
    if (count < oldCount) {
      await txn.delete(Array.from({ length: oldCount - count }, (_, i) => key + ':' + (i + count)));
    }
  });
}

export function cloudStorage(storage, seeds) {
  return {
    async load() {
      const bytes = await readBytes(storage, 'catalog');
      return normalizeStore(bytes ? JSON.parse(bytes.toString('utf8')) : undefined, seeds);
    },
    save: data => writeBytes(storage, 'catalog', Buffer.from(JSON.stringify(data))),
    async readImage(name) {
      const bytes = await readBytes(storage, 'image:' + name);
      if (!bytes) throw new Error('Image not found');
      return bytes;
    },
    writeImage: (name, bytes) => writeBytes(storage, 'image:' + name, bytes),
  };
}

export function cloudSessions(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL, value TEXT NOT NULL)');
  sql.exec('CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)');
  return {
    get(token) {
      const [row] = sql.exec('SELECT value FROM sessions WHERE token = ?', token).toArray();
      return row ? JSON.parse(row.value) : undefined;
    },
    set(token, session) {
      sql.exec('DELETE FROM sessions WHERE expires <= ?', Date.now());
      sql.exec('INSERT INTO sessions (token, expires, value) VALUES (?, ?, ?)', token, session.expiresAt, JSON.stringify(session));
    },
    delete: token => sql.exec('DELETE FROM sessions WHERE token = ?', token),
  };
}
