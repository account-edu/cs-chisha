import { writeFile } from 'node:fs/promises';

const commit = process.env.WORKERS_CI_COMMIT_SHA;
if (!/^[a-f0-9]{40}$/.test(commit ?? '')) {
  throw new Error('A valid WORKERS_CI_COMMIT_SHA is required for a Cloudflare Builds release.');
}

const release = { repository: 'account-edu/cs-chisha', commit };
await writeFile(new URL('../dist/deployment.json', import.meta.url), JSON.stringify(release) + '\n');
