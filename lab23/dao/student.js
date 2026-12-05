import { ObjectId } from 'mongodb';
import { student, options } from '../models/validation.js';
import { transaction } from '../config/db.js';
export class StudentDAO {
  constructor(collection) {
    this.c = collection;
  }
  id(s) {
    if (!ObjectId.isValid(s))
      throw Object.assign(Error('Nevernyi ObjectId'), { status: 400 });
    return new ObjectId(s);
  }
  async create(data) {
    const doc = { ...student(data), created_at: new Date() };
    await this.c.insertOne(doc);
    return doc;
  }
  findById(id) {
    return this.c.findOne({ _id: this.id(id) });
  }
  async findAll(query) {
    const { group_name, course, grade_min, grade_max, sort, limit, offset } =
      options(query);
    const f = {};
    if (group_name) f.group_name = group_name;
    if (course) f.course = course;
    if (grade_min != null || grade_max != null) {
      f.grade = {};
      if (grade_min != null) f.grade.$gte = grade_min;
      if (grade_max != null) f.grade.$lte = grade_max;
    }
    const data = await this.c
      .find(f)
      .sort({ [sort.replace(/^-/, '')]: sort.startsWith('-') ? -1 : 1, _id: 1 })
      .skip(offset)
      .limit(limit)
      .toArray();
    return {
      data,
      pagination: { total: await this.c.countDocuments(f), limit, offset }
    };
  }
  update(id, data) {
    return this.c.findOneAndUpdate(
      { _id: this.id(id) },
      { $set: student(data, true) },
      { returnDocument: 'after' }
    );
  }
  delete(id) {
    return this.c.findOneAndDelete({ _id: this.id(id) });
  }
  async search(q) {
    const data = await this.c
      .find(
        { $text: { $search: q } },
        { projection: { name: 1, score: { $meta: 'textScore' } } }
      )
      .sort({ score: { $meta: 'textScore' } })
      .limit(100)
      .toArray();
    return { found: data.length, data };
  }
  async getStats() {
    return await this.c
      .aggregate([
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  averageGrade: { $avg: '$grade' }
                }
              }
            ],
            byGroup: [{ $group: { _id: '$group_name', count: { $sum: 1 } } }]
          }
        }
      ])
      .next();
  }
  async batchCreate(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 100)
      throw Object.assign(Error('Razmer paketa ot 1 do 100'), { status: 400 });
    return transaction(async (session) => {
      for (const r of rows)
        await this.c.insertOne(
          { ...student(r), created_at: new Date() },
          { session }
        );
      return { inserted: rows.length, transaction: 'committed' };
    });
  }
}
