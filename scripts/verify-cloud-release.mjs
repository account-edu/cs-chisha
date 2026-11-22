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
    const [health, catalog, admin] = await Promise.all([
      fetch(site + '/api/health', options),
      fetch(site + '/api/catalog?campusId=shnu-fengxian', options),
      fetch(site + '/api/admin/session', options),
    ]);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).ok, true);
    assert.equal(catalog.status, 200);
    assert.equal((await catalog.json()).campusId, 'shnu-fengxian');
    assert.equal(admin.status, 200);
    assert.equal((await admin.json()).authenticated, false);
    console.log('Verified the public revision, backend health, formal directory and admin route for ' + commit);
    lastError = undefined;
    break;
  } catch (error) {
    lastError = error;
    if (attempt < 11) await sleep(5000);
  }
}
if (lastError) throw lastError;
