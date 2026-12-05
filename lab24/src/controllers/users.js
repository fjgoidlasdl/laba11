import { Readable } from 'node:stream';
import { check, register, problem } from '../models/user.js';
export function routes(r, { model, service, auth, stage }) {
  const base = '/api/users';
  const signed = async (c, next) => {
    if (stage >= 4)
      c.state.user = auth.verify(
        c.get('Authorization').replace(/^Bearer /, ''),
        'access'
      );
    await next();
  };
  const owner = async (c, next) => {
    const u = c.state.user;
    if (u && u.role !== 'admin' && u.userId !== c.params.id)
      c.throw(403, 'Nedostatochno prav');
    await next();
  };
  const data =
    (fn, status = 200) =>
    async (c) => {
      const result = await fn(c);
      if (!result) c.throw(404, 'Polzovatel ne naiden');
      c.status = status;
      c.body = { data: result, error: null };
    };
  r.get(base, async (c) => {
    c.body = { ...(await model.findAll(c.query)), error: null };
  });
  r.post(
    base,
    signed,
    data((c) => service.create(c.request.body), 201)
  );
  if (stage >= 3) {
    r.get(base + '/search', async (c) => {
      c.body = await model.findAll({ search: c.query.q });
    });
    r.get(
      base + '/stats',
      data(() => model.stats())
    );
    r.get(base + '/export', async (c) => {
      const json = c.query.format === 'json';
      c.type = json ? 'application/json' : 'text/csv';
      const cursor = model.exportRows();
      async function* output() {
        let first = true;
        try {
          yield json ? '[' : 'name,email,group_name,age,course\n';
          for await (const row of cursor) {
            if (json) {
              yield (first ? '' : ',') + JSON.stringify(row);
              first = false;
            } else
              yield (
                ['name', 'email', 'group_name', 'age', 'course']
                  .map(
                    (k) =>
                      '"' + String(row[k] ?? '').replaceAll('"', '""') + '"'
                  )
                  .join(',') + '\n'
              );
          }
          if (json) yield ']';
        } finally {
          await cursor.close();
        }
      }
      c.body = Readable.from(output());
    });
  }
  if (stage >= 4) {
    r.post(
      '/api/auth/register',
      data((c) => service.create(check(register, c.request.body)), 201)
    );
    r.post(
      '/api/auth/login',
      data((c) => auth.login(c.request.body))
    );
    r.post(
      '/api/auth/refresh',
      data((c) => auth.refresh(c.request.body.refreshToken))
    );
    r.post(
      '/api/auth/logout',
      data(async (c) => {
        await auth.consume(c.request.body.refreshToken);
        return { vykhod: true };
      })
    );
    r.get('/api/admin/users', signed, async (c) => {
      if (c.state.user.role !== 'admin') c.throw(403, 'Nedostatochno prav');
      c.body = await model.findAll(c.query);
    });
  }
  r.get(
    base + '/:id',
    data((c) => model.findById(c.params.id))
  );
  r.put(
    base + '/:id',
    signed,
    owner,
    data((c) => service.update(c.params.id, c.request.body))
  );
  r.delete(
    base + '/:id',
    signed,
    owner,
    data((c) => service.delete(c.params.id))
  );
  return { signed, owner, data };
}
