import Koa from 'koa';
import { pool, metrics, query } from './config/db.js';
import { StudentDAO } from './models/student.js';
import { migrate } from './migrations/index.js';
import { middleware } from './middleware/http.js';
import { studentRoutes } from './routes/students.js';
await migrate();
const app = new Koa(),
  dao = new StudentDAO();
middleware(app, pool, metrics);
const { router } = studentRoutes(
  dao,
  (r) => {
    r.get('/api/groups', async (c) => {
      c.body = await query('SELECT * FROM student_groups');
    });
    r.post('/api/groups', async (c) => {
      const name = c.request.body.name;
      if (typeof name !== 'string' || !name.trim() || name.length > 20)
        c.throw(400, 'Proverte imya gruppy');
      const v = await query('INSERT INTO student_groups(name) VALUES (?)', [
        name
      ]);
      c.status = 201;
      c.body = { id: v.insertId, name };
    });
    r.get('/api/groups/:id/students', async (c) => {
      const [g] = await query('SELECT name FROM student_groups WHERE id=?', [
        c.params.id
      ]);
      if (!g) c.throw(404, 'Gruppa ne naidena');
      c.body = await dao.findAll({ group_name: g.name });
    });
  },
  metrics
);
app.use(router.routes()).use(router.allowedMethods());
const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () =>
  console.log('Server MySQL: http://localhost:' + port)
);
