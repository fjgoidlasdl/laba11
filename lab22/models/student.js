import { query, transaction } from '../config/db.js';
import { student, options } from './validation.js';
export class StudentDAO {
  async create(data, conn) {
    const row = student(data),
      r = await query(
        'INSERT INTO students(name,group_name,course,grade) VALUES (?,?,?,?)',
        [row.name, row.group_name, row.course, row.grade ?? null],
        conn
      );
    return { id: r.insertId, ...row };
  }
  async findById(id) {
    return (await query('SELECT * FROM students WHERE id=?', [id]))[0];
  }
  async findAll(q = {}) {
    const o = options(q),
      clauses = [],
      args = [];
    for (const [k, col, op] of [
      ['group_name', 'group_name', '='],
      ['course', 'course', '='],
      ['grade_min', 'grade', '>='],
      ['grade_max', 'grade', '<=']
    ]) {
      if (o[k] != null) {
        clauses.push(col + op + '?');
        args.push(o[k]);
      }
    }
    const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
    const [{ total }] = await query(
      'SELECT COUNT(*) total FROM students' + where,
      args
    );
    const order =
      o.sort.replace('-', '') + (o.sort.startsWith('-') ? ' DESC' : ' ASC');
    const data = await query(
      'SELECT * FROM students' +
        where +
        ' ORDER BY ' +
        order +
        ', id LIMIT ' +
        o.limit +
        ' OFFSET ' +
        o.offset,
      args
    );
    return {
      total,
      page: Math.floor(o.offset / o.limit) + 1,
      pages: Math.ceil(total / o.limit),
      data
    };
  }
  async update(id, data) {
    const row = student(data, true),
      keys = Object.keys(row);
    await query(
      'UPDATE students SET ' +
        keys.map((k) => k + '=?').join(',') +
        ' WHERE id=?',
      [...Object.values(row), id]
    );
    return this.findById(id);
  }
  async delete(id) {
    return (await query('DELETE FROM students WHERE id=?', [id])).affectedRows
      ? { deleted: true, id }
      : null;
  }
  search(q) {
    return query(
      'SELECT * FROM students WHERE LOCATE(?,name)>0 ORDER BY name LIMIT 100',
      [q]
    );
  }
  async getStats() {
    return {
      summary: (
        await query(
          'SELECT COUNT(*) total,AVG(grade) average,MIN(grade) minimum,MAX(grade) maximum FROM students'
        )
      )[0],
      groups: await query(
        'SELECT group_name,COUNT(*) n FROM students GROUP BY group_name'
      ),
      courses: await query(
        'SELECT course,COUNT(*) n FROM students GROUP BY course'
      )
    };
  }
  batchCreate(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 100)
      throw Object.assign(Error('Ozhidaetsya massiv 1-100'), { status: 400 });
    return transaction(async (c) => {
      const out = [];
      for (const row of rows) out.push(await this.create(row, c));
      return out;
    });
  }
}
