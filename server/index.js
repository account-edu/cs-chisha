import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplication } from './app.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(projectRoot, '.env.local');
try {
  const lines = (await readFile(envFile, 'utf8')).split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
      process.env[match[1]] = value;
    }
  }
} catch { /* Local development can start without an env file; admin login will explain what to configure. */ }


const port = Number(process.env.API_PORT || process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';
const server = await createApplication({ root: projectRoot });
server.on('error', () => { process.stderr.write('数据服务启动失败，请检查端口和配置。\n'); process.exitCode = 1; });
server.listen(port, host, () => process.stdout.write('吃啥数据服务已启动：http://' + host + ':' + port + '\n'));
