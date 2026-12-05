import mysql from 'mysql2/promise';
import {
  pool,
  query,
  config,
  transaction,
  handlePoolError
} from './config/db.js';
import { migrate } from './migrations/index.js';
import { section } from './models/validation.js';
async function error(label, fn) {
  try {
    await fn();
  } catch (e) {
    console.log(label, e.code || e.message);
  }
}
try {
  await migrate();
  section('Kategorii oshibok');
  await error('Set', () =>
    mysql.createConnection({ ...config, port: 1, connectTimeout: 500 })
  );
  await error('Dostup', () =>
    mysql.createConnection({ ...config, password: 'wrong' })
  );
  await error('Sintaksis', () => query('SELEC 1'));
  const c = await pool.promise().getConnection();
  try {
    await c.query(
      'CREATE TEMPORARY TABLE checks22 (id INT PRIMARY KEY,n INT NOT NULL)'
    );
    await c.query('INSERT INTO checks22 VALUES(1,1)');
    await error('Dublikat', () => c.query('INSERT INTO checks22 VALUES(1,1)'));
    await error('Ogranichenie', () =>
      c.query('INSERT INTO checks22 VALUES(2,NULL)')
    );
  } finally {
    c.release();
  }
  section('Obrabotka oshibki pula');
  console.log('Test obrabotchika fatal');
  await handlePoolError({ code: 'TEST_FATAL', fatal: true });
  console.log('Novyi pul:', await query('SELECT 1 ok'));
  await query(
    'CREATE TABLE IF NOT EXISTS big_data (id INT PRIMARY KEY, label VARCHAR(32))'
  );
  for (let i = 0; i < 100000; i += 1000) {
    const batch = Array.from({ length: 1000 }, (_, k) => [
      i + k + 1,
      'Stroka ' + (i + k + 1)
    ]);
    await pool.promise().query('INSERT IGNORE INTO big_data VALUES ?', [batch]);
  }
  section('Potok SELECT');
  let count = 0;
  const start = process.memoryUsage().heapUsed;
  let peak = start;
  await new Promise((ok, no) =>
    pool
      .query('SELECT * FROM big_data')
      .stream()
      .on('data', () => {
        if (++count % 1000 === 0)
          peak = Math.max(peak, process.memoryUsage().heapUsed);
      })
      .on('end', ok)
      .on('error', no)
  );
  console.log('Prochitano potokom:', count);
  section('Pamyat');
  const before = process.memoryUsage().heapUsed;
  const rows = await query('SELECT * FROM big_data');
  console.log(
    'Strok:',
    rows.length,
    'rost heap celikom:',
    process.memoryUsage().heapUsed - before,
    'bait; pik potoka minus start:',
    peak - start
  );
  section('Tranzakciya COMMIT');
  await transaction(async (c) => {
    for (const n of ['TestA', 'TestB'])
      await query(
        'INSERT INTO students(name,group_name,course) VALUES (?,?,?)',
        [n, '477', 1],
        c
      );
  });
  section('Tranzakciya ROLLBACK');
  let id;
  await error('Otmena', () =>
    transaction(async (c) => {
      id = (
        await query(
          'INSERT INTO students(name,group_name,course) VALUES (?,?,?)',
          ['Rollback', '477', 1],
          c
        )
      ).insertId;
      throw Error('Test otkata');
    })
  );
  console.log(
    'Posle otkata:',
    await query('SELECT COUNT(*) n FROM students WHERE id=?', [id])
  );
} finally {
  await pool.promise().end();
}
