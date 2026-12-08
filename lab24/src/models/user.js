import Joi from 'joi';
import { ObjectId } from 'mongodb';
export const problem = (status, message) =>
  Object.assign(Error(message), { status });
export function check(schema, value) {
  const { error, value: clean } = schema.validate(value, { abortEarly: false });
  if (error)
    throw problem(
      400,
      'Oshibka validacii: ' +
        error.details.map((x) => x.path.join('.')).join(', ')
    );
  return clean;
}
const group = Joi.string().pattern(/^(?:477|ББМО-[0-9]{2}-[0-9]{2})$/);
const fields = {
  name: Joi.string().trim().min(2).max(100),
  email: Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: { allow: false } }),
  group_name: group,
  age: Joi.number().integer().min(16).max(100),
  course: Joi.number().integer().min(1).max(4),
  password: Joi.string().min(8).max(64)
};
export const editable = Joi.object(fields).min(1),
  required = editable.fork(['name', 'email', 'group_name'], (f) =>
    f.required()
  ),
  register = required.fork(['password'], (f) => f.required());
export const loginSchema = Joi.object({
  email: fields.email.required(),
  password: fields.password.required()
});
export const querySchema = Joi.object({
  page: Joi.number().integer().min(1).max(1000000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  course: fields.course,
  group_name: group,
  age_min: fields.age,
  age_max: fields.age,
  search: Joi.string().trim().max(100),
  sort: Joi.string().valid(
    'name',
    '-name',
    'age',
    '-age',
    'created_at',
    '-created_at'
  )
});
const visible = { passwordHash: 0 };
export const publicUser = (doc) => {
  if (!doc) return null;
  const { passwordHash, ...data } = doc;
  return data;
};
function id(value) {
  if (!ObjectId.isValid(value)) throw problem(400, 'Nevernyi id');
  return new ObjectId(value);
}
export class User {
  constructor(db) {
    this.rows = db.collection('users');
  }
  async initialize() {
    await this.rows.createIndex({ email: 1 }, { unique: true });
    await this.rows.createIndex({ name: 'text', email: 'text' });
  }
  async findAll(query = {}) {
    const q = check(querySchema, query),
      f = { deleted_at: null };
    if (q.group_name) f.group_name = q.group_name;
    if (q.course) f.course = q.course;
    if (q.age_min || q.age_max) {
      if (q.age_min > q.age_max)
        throw problem(400, 'Nevernyi diapazon vozrasta');
      f.age = {};
      if (q.age_min) f.age.$gte = q.age_min;
      if (q.age_max) f.age.$lte = q.age_max;
    }
    if (q.search) f.$text = { $search: q.search };
    const sort = q.sort
      ? { [q.sort.replace(/^-/, '')]: q.sort.startsWith('-') ? -1 : 1 }
      : q.search
        ? { score: { $meta: 'textScore' } }
        : { created_at: -1 };
    const page = this.rows
      .find(f, { projection: visible })
      .sort({ ...sort, _id: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit);
    const [data, total] = await Promise.all([
      page.toArray(),
      this.rows.countDocuments(f)
    ]);
    return {
      data,
      pagination: {
        total,
        page: q.page,
        limit: q.limit,
        pages: Math.ceil(total / q.limit)
      }
    };
  }
  findById(value) {
    return this.rows.findOne(
      { _id: id(value), deleted_at: null },
      { projection: visible }
    );
  }
  findByEmail(email) {
    return this.rows.findOne({ email, deleted_at: null });
  }
  async create(doc) {
    const row = { ...doc, created_at: new Date(), deleted_at: null };
    await this.rows.insertOne(row);
    return publicUser(row);
  }
  update(value, data) {
    return this.rows.findOneAndUpdate(
      { _id: id(value), deleted_at: null },
      { $set: data },
      { returnDocument: 'after', projection: visible }
    );
  }
  delete(value) {
    return this.update(value, { deleted_at: new Date() });
  }
  stats() {
    return this.rows
      .aggregate([
        { $match: { deleted_at: null } },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  averageAge: { $avg: '$age' }
                }
              }
            ],
            byGroup: [{ $group: { _id: '$group_name', count: { $sum: 1 } } }],
            byCourse: [{ $group: { _id: '$course', count: { $sum: 1 } } }]
          }
        }
      ])
      .next();
  }
  exportRows() {
    return this.rows
      .find({ deleted_at: null }, { projection: visible })
      .sort({ _id: 1 });
  }
}
