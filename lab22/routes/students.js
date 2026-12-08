import Router from '@koa/router';
import { handlers } from '../controllers/students.js';
import { Cache } from '../services/cache.js';
export function studentRoutes(dao, extra, metrics) {
  const r = new Router(),
    prefix = '/api/students',
    cache = new Cache();
  const { read, write } = handlers(cache);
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
    ctx.body = cache.stats();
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
