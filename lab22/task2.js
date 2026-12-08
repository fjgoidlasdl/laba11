import { query, pool, transaction } from './config/db.js';
import { section } from './models/validation.js';
import { migrate } from './migrations/index.js';
try {
  section('Tablica students');
  await migrate();
  await transaction(async (c) => {
    const q = (sql, args) => query(sql, args, c);
    section('INSERT');
    const a = await q(
      'INSERT INTO students(name,group_name,course,grade) VALUES (?,?,?,?)',
      ['Egor', '477', 2, 4.4]
    );
    console.log('insertId', a.insertId, 'affectedRows', a.affectedRows);
    const b = await q(
      'INSERT INTO students(name,group_name,course,grade) VALUES (?,?,?,?),(?,?,?,?)',
      ['Anna', '477', 1, 4.1, "O'Neil", '477', 3, 4.8]
    );
    console.log('Massovaya vstavka:', b.affectedRows);
    section('Filtr i sortirovka');
    console.table(
      await q(
        'SELECT name,group_name,grade FROM students WHERE group_name=? ORDER BY grade DESC LIMIT 10 OFFSET 0',
        ['477']
      )
    );
    section('UPDATE');
    for (const grade of [4.9, 4.9]) {
      const r = await q('UPDATE students SET grade=? WHERE id=?', [
        grade,
        a.insertId
      ]);
      console.log('affectedRows', r.affectedRows, 'changedRows', r.changedRows);
    }
    section('DELETE');
    console.log(
      'Po ID:',
      (await q('DELETE FROM students WHERE id=?', [a.insertId])).affectedRows
    );
    section('Parametrizovannyi poisk');
    console.table(
      await q('SELECT name FROM students WHERE name=?', ["O'Neil"])
    );
    await q('DELETE FROM students WHERE group_name=? AND id BETWEEN ? AND ?', [
      '477',
      b.insertId,
      b.insertId + 1
    ]);
  });
} finally {
  await pool.promise().end();
}
