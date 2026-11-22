import worker from '../../server/worker.js';

export { ChishaBackend } from '../../server/worker.js';

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/test-second-backend') {
      url.pathname = '/api/health';
      return env.CHISHA_BACKEND.getByName('second-test-object').fetch(new Request(url));
    }
    return worker.fetch(request, env);
  },
};
