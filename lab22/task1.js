import mysql from 'mysql2/promise';
import { config, pool } from './config/db.js';
import { section } from './models/validation.js';
const sql =
  'SELECT VERSION() versiya,DATABASE() baza,CURRENT_USER() polzovatel';
try {
  section('Odinochnoe soedinenie');
  const c = await mysql.createConnection(config);
  try {
    console.table((await c.query(sql))[0]);
  } finally {
    await c.end();
  }
  section('Pul iz 10 soedinenii');
  console.table((await pool.promise().query(sql))[0]);
  section('Nevernyi parol');
  try {
    const bad = await mysql.createConnection({
      ...config,
      password: 'invalid-test'
    });
    await bad.end();
  } catch (e) {
    console.log('Oshibka:', e.code);
  }
  section('Konfiguraciya bez parolya');
  console.log({
    DB_HOST: config.host,
    DB_PORT: config.port,
    DB_USER: config.user,
    DB_NAME: config.database
  });
} finally {
  await pool.promise().end();
}
