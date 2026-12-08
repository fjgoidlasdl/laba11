import { readFile } from 'node:fs/promises';
import { query } from '../config/db.js';
const files = ['001_create_students', '002_create_groups'];
export async function migrate(rollback = false) {
  await query(
    'CREATE TABLE IF NOT EXISTS migrations (name VARCHAR(80) PRIMARY KEY)'
  );
  const applied = new Set(
    (await query('SELECT name FROM migrations')).map((r) => r.name)
  );
  if (rollback) {
    const name = files.filter((n) => applied.has(n)).pop();
    if (!name) return;
    await query(
      name === files[1]
        ? 'DROP TABLE IF EXISTS student_groups'
        : 'DROP TABLE IF EXISTS students'
    );
    await query('DELETE FROM migrations WHERE name=?', [name]);
    return;
  }
  for (const name of files)
    if (!applied.has(name)) {
      await query(
        await readFile(new URL('./' + name + '.sql', import.meta.url), 'utf8')
      );
      await query('INSERT INTO migrations(name) VALUES (?)', [name]);
    }
  console.log(
    'Migracii:',
    (await query('SELECT name FROM migrations ORDER BY name'))
      .map((x) => x.name)
      .join(', ')
  );
}
