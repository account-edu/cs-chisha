import { DurableObject } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import { createApplication } from './app.js';
import { cloudSessions, cloudStorage } from './cloud-storage.js';
import { createMenuChat } from './menu-ai.js';
import maps from '../src/mock/maps.json';

export class ChishaBackend extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const app = await createApplication({
        env: { ...env, COOKIE_SECURE: 'true' },
        storage: cloudStorage(ctx.storage, maps),
        sessionStore: cloudSessions(ctx.storage.sql),
        publicRequest: true,
        menuChat: createMenuChat(env, ctx.storage.sql, (...args) => fetch(...args)),
        fetchImpl: (...args) => fetch(...args),
      });
      // Isolates can host multiple object instances. Each server needs its own routing port.
      return httpServerHandler(app);
    });
  }

  async fetch(request) {
    const handler = await this.ready;
    return handler.fetch(request);
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    const origin = request.headers.get('origin');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
        ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site')) {
      return Response.json({ message: '不允许跨来源写入' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    }

    const headers = new Headers(request.headers);
    headers.set('x-chisha-client-ip', request.headers.get('cf-connecting-ip') || 'cloud');
    const backend = env.CHISHA_BACKEND.getByName('fengxian');
    return backend.fetch(new Request(request, { headers }));
  },
};
