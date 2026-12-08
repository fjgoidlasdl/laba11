import { StudentDAO } from './models/student.js';
import { pool } from './config/db.js';
import { migrate } from './migrations/index.js';
import { demo, section } from './models/validation.js';
try {
  await migrate();
  const dao = new StudentDAO();
  section('Metody StudentDAO');
  console.log(Object.getOwnPropertyNames(StudentDAO.prototype).join(', '));
  section('Validaciya');
  const row = await dao.create(demo());
  console.log(row);
  try {
    await dao.create({ ...demo(), course: 8 });
  } catch (e) {
    console.log(e.message);
  }
  section('Paginaciya');
  console.log(await dao.findAll({ limit: 2, offset: 0 }));
  section('Filtry');
  console.log(
    await dao.findAll({
      group_name: '477',
      course: 2,
      grade_min: 4,
      sort: '-grade'
    })
  );
  section('Poisk');
  console.log(await dao.search('Eg'));
  section('Statistika');
  console.log(await dao.getStats());
} finally {
  await pool.promise().end();
}
