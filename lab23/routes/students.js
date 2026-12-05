import Router from '@koa/router';
export function studentRoutes(dao, extra, metrics) {
  const r = new Router(),
    prefix = '/api/students',
    cache = new Map();
  let hits = 0,
    misses = 0;
  const read = (fn) => async (ctx) => {
    const key = ctx.url,
      entry = cache.get(key);
    if (entry && entry.until > Date.now()) {
      hits++;
      ctx.set('X-Cache', 'HIT');
      ctx.body = entry.value;
      return;
    }
    const value = await fn(ctx);
    if (!value) ctx.throw(404, 'Zapis ne naidena');
    misses++;
    ctx.set('X-Cache', 'MISS');
    ctx.body = value;
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(key, { value, until: Date.now() + 60000 });
  };
  const write = (fn, status) => async (ctx) => {
    const value = await fn(ctx);
    if (!value) ctx.throw(404, 'Zapis ne naidena');
    cache.clear();
    ctx.status = status;
    ctx.body = value;
  };
  r.get(
    prefix,
    read((ctx) => dao.findAll(ctx.query))
  );
  r.get(
    prefix + '/stats',
    read(() => dao.getStats())
  );
  r.get(
    prefix + '/search',
    read((ctx) => dao.search(String(ctx.query.q || '')))
  );
  r.get(
    prefix + '/:id',
    read((ctx) => dao.findById(ctx.params.id))
  );
  r.post(
    prefix,
    write((ctx) => dao.create(ctx.request.body), 201)
  );
  r.post(
    prefix + '/batch',
    write((ctx) => dao.batchCreate(ctx.request.body), 201)
  );
  r.put(
    prefix + '/:id',
    write((ctx) => dao.update(ctx.params.id, ctx.request.body), 200)
  );
  r.delete(
    prefix + '/:id',
    write((ctx) => dao.delete(ctx.params.id), 200)
  );
  r.get('/api/cache/stats', (ctx) => {
    ctx.body = { hits, misses, entries: cache.size, ttl: 60 };
  });
  r.get('/api/metrics', (ctx) => {
    ctx.body = {
      ...metrics,
      averageMs: metrics.operations ? metrics.ms / metrics.operations : 0
    };
  });
  extra?.(r);
  return { router: r, invalidate: () => cache.clear() };
}
