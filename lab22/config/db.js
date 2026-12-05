import mysql from 'mysql2';
import { existsSync, readFileSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile();
export const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'student',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'bbmo_01_23',
  decimalNumbers: true,
  ...(process.env.DB_PUBLIC_KEY
    ? { serverPublicKey: readFileSync(process.env.DB_PUBLIC_KEY) }
    : {})
};
export const metrics = { operations: 0, ms: 0, errors: 0, http: 0 };
function create() {
  const p = mysql.createPool({ ...config, connectionLimit: 10 });
  p.on('error', handlePoolError);
  return p;
}
export let pool = create();
export async function handlePoolError(e) {
  console.error('Oshibka pula:', e.code);
  if (e.fatal) {
    const old = pool;
    pool = create();
    await old.promise().end();
    console.log('Pul peresozdan');
  }
}
export async function query(sql, params = [], conn = pool.promise()) {
  const start = performance.now();
  try {
    return (await conn.execute(sql, params))[0];
  } catch (e) {
    metrics.errors++;
    throw e;
  } finally {
    const ms = performance.now() - start;
    metrics.operations++;
    metrics.ms += ms;
    console.log(
      '[SQL]',
      sql.replace(/\s+/g, ' ').slice(0, 125),
      '|',
      ms.toFixed(1),
      'ms'
    );
  }
}
export async function transaction(fn) {
  const c = await pool.promise().getConnection();
  try {
    await c.beginTransaction();
    const result = await fn(c);
    await c.commit();
    console.log('COMMIT');
    return result;
  } catch (e) {
    await c.rollback();
    console.log('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
