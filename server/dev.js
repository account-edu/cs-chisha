import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiPort = process.env.API_PORT || '8787';
const api = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, API_PORT: apiPort }, stdio: 'inherit' });
let vite;
let stopping = false;

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  vite?.kill('SIGTERM');
  api.kill('SIGTERM');
  setTimeout(() => process.exit(code), 150).unref();
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
api.on('exit', (code) => { if (!stopping) stop(code || 1); });

let ready = false;
for (let attempt = 0; attempt < 50 && !ready; attempt += 1) {
  try { ready = (await fetch(`http://127.0.0.1:${apiPort}/api/admin/session`)).ok; }
  catch { await sleep(100); }
}
if (!ready) {
  process.stderr.write('数据服务启动失败。\n');
  await stop(1);
} else {
  vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { cwd: root, env: process.env, stdio: 'inherit' });
  vite.on('exit', (code) => stop(code || 0));
}
