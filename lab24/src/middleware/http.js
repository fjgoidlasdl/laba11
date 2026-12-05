import bodyParser from 'koa-bodyparser';
import helmet from 'koa-helmet';
import cors from '@koa/cors';
export function middleware(app, db, metrics, stage) {
  const clients = new Map();
  let nextSweep = 0;
  app.use(async (ctx, next) => {
    const start = performance.now();
    ctx.db = db;
    ctx.set('X-Group', '477');
    try {
      await next();
      if (ctx.status === 404 && ctx.body == null)
        ctx.throw(404, 'Marshrut ne naiden');
    } catch (e) {
      ctx.status = e.status || (e.code === 11000 ? 409 : 500);
      ctx.body = {
        data: null,
        error:
          e.code === 11000
            ? 'Email zanyat'
            : ctx.status === 500
              ? 'Vnutrennyaya oshibka'
              : e.message
      };
    } finally {
      const key = [ctx.method, ctx._matchedRoute || 'unknown', ctx.status].join(
        '|'
      );
      metrics.set(key, (metrics.get(key) || 0) + 1);
      console.log(
        JSON.stringify({
          metod: ctx.method,
          put: ctx.path,
          status: ctx.status,
          ms: Math.round(performance.now() - start)
        })
      );
    }
  });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { 'upgrade-insecure-requests': null }
      }
    })
  );
  app.use(
    cors({
      origin: (ctx) =>
        ctx.get('Origin') === process.env.CORS_ORIGIN ? ctx.get('Origin') : ''
    })
  );
  if (stage >= 4)
    app.use(async (ctx, next) => {
      const now = Date.now();
      if (now >= nextSweep) {
        for (const [ip, state] of clients)
          if (state.until <= now) clients.delete(ip);
        nextSweep = now + 60000;
      }
      let state = clients.get(ctx.ip);
      if (!state || state.until <= now) {
        state = { n: 0, until: now + 60000 };
        clients.set(ctx.ip, state);
      }
      ctx.set('X-RateLimit-Limit', '100');
      if (++state.n > 100) {
        ctx.set('Retry-After', String(Math.ceil((state.until - now) / 1000)));
        ctx.throw(429, 'Limit zaprosov');
      }
      await next();
    });
  app.use(
    bodyParser({
      jsonLimit: '1mb',
      onerror: (_e, ctx) => ctx.throw(400, 'Nevernyi JSON')
    })
  );
}
