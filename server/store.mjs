import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

export function createStore(file) {
  let queue = Promise.resolve();
  const read = async () => {
    try { return JSON.parse(await readFile(file, 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') return {notes:[], corrections:[]}; throw e; }
  };
  const mutate = (fn) => {
    const work = queue.then(async () => {
      const data = await read();
      const result = fn(data);
      await mkdir(dirname(file), {recursive:true});
      const tmp = file + '.' + randomUUID() + '.tmp';
      await writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
      await rename(tmp, file);
      return result;
    });
    queue = work.catch(() => {});
    return work;
  };
  return {
    read: async () => { await queue; return read(); },
    add: (kind, item) => mutate(data => {
      const row = {...item, id:randomUUID(), createdAt:new Date().toISOString(), status:kind === 'corrections' ? 'local-pending' : 'local-only'};
      data[kind].unshift(row);
      return row;
    }),
    remove: (kind, id) => mutate(data => {
      const at = data[kind].findIndex(row => row.id === id);
      if (at < 0) return false;
      data[kind].splice(at, 1);
      return true;
    })
  };
}
