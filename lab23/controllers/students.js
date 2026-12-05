export function handlers(cache) {
  const read = (fn) => async (ctx) => {
    const revision = cache.revision;
    const cached = cache.get(ctx.url);
    if (cached !== undefined) {
      ctx.set('X-Cache', 'HIT');
      ctx.body = cached;
      return;
    }
    const value = await fn(ctx);
    if (!value) ctx.throw(404, 'Zapis ne naidena');
    cache.put(ctx.url, value, revision);
    ctx.set('X-Cache', 'MISS');
    ctx.body = value;
  };
  const write = (fn, status) => async (ctx) => {
    const value = await fn(ctx);
    if (!value) ctx.throw(404, 'Zapis ne naidena');
    cache.clear();
    ctx.status = status;
    ctx.body = value;
  };
  return { read, write };
}
