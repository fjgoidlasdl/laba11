import Koa from 'koa';
import Router from '@koa/router';
import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import swagger from 'swagger-ui-dist';
import multer from '@koa/multer';
import { User, check, required } from './models/user.js';
import { UserService } from './services/userService.js';
import { Auth } from './services/auth.js';
import { middleware } from './middleware/http.js';
import { routes } from './controllers/users.js';
export async function createApp(db, stage, notify = () => {}) {
  const app = new Koa(),
    r = new Router(),
    metrics = new Map(),
    model = new User(db);
  await model.initialize();
  const sessions = db.collection('sessions');
  const service = new UserService(model, notify);
  const auth =
    stage >= 4 ? new Auth(model, sessions, process.env.JWT_SECRET) : null;
  if (auth)
    await sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  middleware(app, db, metrics, stage);
  const { signed, owner, data } = routes(r, { model, service, auth, stage });
  if (stage >= 5) {
    r.get('/health', (c) => {
      c.body = { status: 'ok', uptime: Math.round(process.uptime()) };
    });
    r.get('/ready', async (c) => {
      try {
        await db.command({ ping: 1 });
        c.body = { db: 'connected' };
      } catch {
        c.throw(503, 'Baza nedostupna');
      }
    });
    r.get('/metrics', (c) => {
      c.type = 'text/plain';
      c.body =
        [
          '# HELP http_requests_total Kolichestvo HTTP zaprosov',
          '# TYPE http_requests_total counter',
          ...Array.from(metrics, ([key, n]) => {
            const [method, path, status] = key.split('|');
            return (
              'http_requests_total{method="' +
              method +
              '",path="' +
              path +
              '",status="' +
              status +
              '"} ' +
              n
            );
          })
        ].join('\n') + '\n';
    });
    r.post(
      '/api/users/import',
      signed,
      data(async (c) => {
        if (c.state.user.role !== 'admin') c.throw(403, 'Nedostatochno prav');
        const rows = c.request.body;
        if (!Array.isArray(rows) || !rows.length || rows.length > 100)
          c.throw(400, 'Razmer paketa ot 1 do 100');
        const clean = rows.map((row) => check(required, row));
        const results = [];
        for (const row of clean) {
          try {
            const u = await service.create(row);
            results.push({ id: u._id });
          } catch (e) {
            if (e.code !== 11000 && e.status !== 409) throw e;
            results.push({ error: 'Email zanyat' });
          }
        }
        return results;
      }, 207)
    );
    const upload = multer({ limits: { fileSize: 512000, files: 1 } });
    r.post(
      '/api/users/:id/avatar',
      signed,
      owner,
      upload.single('avatar'),
      data(async (c) => {
        const f = c.file;
        if (
          !f ||
          f.buffer.length < 8 ||
          !f.buffer
            .subarray(0, 8)
            .equals(Buffer.from('89504e470d0a1a0a', 'hex'))
        )
          c.throw(400, 'Nuzhen PNG');
        const u = await model.update(c.params.id, { avatarBytes: f.size });
        if (!u) c.throw(404, 'Polzovatel ne naiden');
        await db
          .collection('avatars')
          .updateOne(
            { _id: u._id },
            { $set: { content: f.buffer, type: 'image/png' } },
            { upsert: true }
          );
        return { bytes: f.size };
      })
    );
    const assets = new Map([
      ['swagger-ui.css', 'text/css'],
      ['swagger-ui-bundle.js', 'application/javascript']
    ]);
    r.get('/api-docs/assets/:file', (c) => {
      const name = c.params.file;
      if (!assets.has(name)) c.throw(404);
      c.type = assets.get(name);
      c.body = createReadStream(join(swagger.getAbsoluteFSPath(), name));
    });
    r.get('/api-docs/init.js', (c) => {
      c.type = 'application/javascript';
      c.body = "SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui'})";
    });
    r.get('/api-docs', (c) => {
      c.type = 'html';
      c.body =
        '<html><head><title>Lab 24 | Swagger UI</title><link rel="stylesheet" href="/api-docs/assets/swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="/api-docs/assets/swagger-ui-bundle.js"></script><script src="/api-docs/init.js"></script></body></html>';
    });
    r.get('/openapi.json', (c) => {
      const paths = {};
      for (const layer of r.stack) {
        if (!layer.path.startsWith('/api/')) continue;
        const path = layer.path.replace(/:([a-z]+)/g, '{$1}');
        paths[path] ??= {};
        for (const m of layer.methods.filter((m) => m !== 'HEAD')) {
          const params = Array.from(path.matchAll(/\{([^}]+)\}/g), (x) => ({
            name: x[1],
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }));
          const write = ['PUT', 'POST'].includes(m);
          const operation = {
            parameters: params,
            responses: {
              '2XX': { description: 'Uspeshno' },
              '4XX': { description: 'Oshibka zaprosa' }
            }
          };
          if (write)
            operation.requestBody = {
              content: {
                'application/json': {
                  schema: { type: path.endsWith('import') ? 'array' : 'object' }
                }
              }
            };
          if (
            !path.startsWith('/api/auth/') &&
            (m !== 'GET' || path.startsWith('/api/admin'))
          )
            operation.security = [{ bearer: [] }];
          paths[path][m.toLowerCase()] = operation;
        }
      }
      c.body = {
        openapi: '3.0.3',
        info: { title: 'Lab 24 Users API', version: '1.0.0' },
        components: {
          securitySchemes: {
            bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
          }
        },
        paths
      };
    });
  }
  app.use(r.routes()).use(r.allowedMethods());
  return app;
}
