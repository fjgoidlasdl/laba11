import bodyParser from 'koa-bodyparser';
export function middleware(app, db, metrics) {
  app.use(async (ctx, next) => {
    ctx.db = db;
    ctx.set('X-Group', '477');
    const start = performance.now();
    try {
      await next();
    } catch (e) {
      const code = e.code;
      ctx.status =
        e.status ||
        {
          ER_DUP_ENTRY: 409,
          11000: 409,
          121: 400,
          ER_NO_REFERENCED_ROW_2: 400,
          ECONNREFUSED: 503
        }[code] ||
        500;
      ctx.body = {
        error:
          ctx.status === 500
            ? 'Vnutrennyaya oshibka'
            : e.status
              ? e.message
              : 'Oshibka bazy dannyh',
        status: ctx.status
      };
    } finally {
      metrics.http++;
      console.log(
        'HTTP',
        ctx.method,
        ctx.path,
        ctx.status,
        (performance.now() - start).toFixed(1) + ' ms'
      );
    }
  });
  app.use(
    bodyParser({
      jsonLimit: '1mb',
      onerror: (_e, ctx) => ctx.throw(400, 'Nekorrektnyi JSON')
    })
  );
}
