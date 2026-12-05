import Joi from 'joi';
const group = Joi.string().pattern(/^(?:ББМО-\d{2}-\d{2}|477)$/);
const fields = {
  name: Joi.string().trim().min(2).max(100),
  group_name: group,
  course: Joi.number().integer().min(1).max(4),
  grade: Joi.number().min(0).max(5).allow(null)
};
export function validated(schema, value) {
  const r = schema.validate(value, { abortEarly: false });
  if (r.error)
    throw Object.assign(
      Error(
        'Oshibka validacii: ' +
          r.error.details.map((x) => x.path.join('.')).join(', ')
      ),
      { status: 400 }
    );
  return r.value;
}
export function student(data, partial = false) {
  const schema = Joi.object(fields).min(1);
  return validated(
    partial
      ? schema
      : schema.fork(['name', 'group_name', 'course'], (x) => x.required()),
    data
  );
}
export function options(query = {}) {
  return validated(
    Joi.object({
      group_name: group,
      course: fields.course,
      grade_min: fields.grade,
      grade_max: fields.grade,
      limit: Joi.number().integer().min(1).max(100).default(10),
      offset: Joi.number().integer().min(0).default(0),
      sort: Joi.string()
        .valid('name', '-name', 'grade', '-grade', 'created_at', '-created_at')
        .default('created_at')
    }),
    query
  );
}
export const demo = (name = 'Egor') => ({
  name,
  group_name: '477',
  course: 2,
  grade: 4.5
});
export function section(title) {
  console.log('\n=== ' + title + ' ===');
}
