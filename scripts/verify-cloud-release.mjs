import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const { SITE_URL: site, GITHUB_SHA: commit, GITHUB_REPOSITORY: repository } = process.env;
assert(site && commit && repository);

let lastError;
for (let attempt = 0; attempt < 12; attempt++) {
  try {
    const options = { signal: AbortSignal.timeout(8_000) };
    const revision = await fetch(site + '/deployment.json?commit=' + commit, options);
    assert.equal(revision.status, 200);
    assert.deepEqual(await revision.json(), { repository, commit });
    const health = await fetch(site + '/api/health', options);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).ok, true);
    console.log('Verified the public revision and backend health for ' + commit);
    lastError = undefined;
    break;
  } catch (error) {
    lastError = error;
    if (attempt < 11) await sleep(5000);
  }
}
if (lastError) throw lastError;
