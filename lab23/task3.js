import { client, db } from './config/db.js';
import { section } from './models/validation.js';
const c = db.collection('big_students'),
  groups = db.collection('study_groups');
try {
  const total = 1000000;
  const last = await c.find({}).sort({ _id: -1 }).limit(1).next();
  for (let start = last ? last._id + 1 : 0; start < total; start += 1000) {
    const batch = Array.from(
      { length: Math.min(1000, total - start) },
      (_, k) => {
        const i = start + k;
        return {
          _id: i,
          name: (i % 251 === 0 ? 'Ivan' : 'Student') + ' ' + i,
          group_name: 'Gruppa ' + (i % 100),
          course: 1 + (i % 4),
          grade: 1 + (i % 401) / 100,
          email: i + '@example.test'
        };
      }
    );
    await c.insertMany(batch);
  }
  section('Potok for await');
  const cursor = c.find({}, { projection: { _id: 1 } }).batchSize(1000);
  let count = 0;
  try {
    for await (const doc of cursor) count++;
  } finally {
    await cursor.close();
  }
  console.log('Prochitano', count, 'dokumentov, batchSize=1000');
  section('Ogranichenie toArray');
  let used = 0;
  const limit = 1024 * 1024;
  const bounded = c.find().map((doc) => {
    used += Buffer.byteLength(JSON.stringify(doc));
    if (used > limit) throw RangeError('Prevyshen limit vyborki 1 MiB');
    return doc;
  });
  try {
    await bounded.toArray();
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
    console.log('toArray():', e.name, e.message, 'bait:', used);
  } finally {
    await bounded.close();
  }
  section('Agregacii');
  console.table(
    await c
      .aggregate([
        { $group: { _id: '$group_name', avg: { $avg: '$grade' } } },
        { $sort: { _id: 1 } },
        { $limit: 4 }
      ])
      .toArray()
  );
  console.table(
    await c
      .aggregate([
        { $group: { _id: '$course', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ])
      .toArray()
  );
  console.log(
    'Top-10',
    (await c.find().sort({ grade: -1 }).limit(10).toArray())
      .map((x) => x.name)
      .join(', ')
  );
  section('Lookup');
  await groups.updateOne(
    { _id: 'Gruppa 0' },
    { $set: { curator: 'Ivanov' } },
    { upsert: true }
  );
  console.log(
    await c
      .aggregate([
        { $match: { group_name: 'Gruppa 0' } },
        { $group: { _id: '$group_name', students: { $sum: 1 } } },
        {
          $lookup: {
            from: groups.collectionName,
            localField: '_id',
            foreignField: '_id',
            as: 'group'
          }
        },
        { $project: { students: 1, curator: { $first: '$group.curator' } } }
      ])
      .next()
  );
  section('Indeksy');
  for (const [keys, opts] of [
    [{ group_name: 1 }, {}],
    [{ group_name: 1, grade: -1 }, {}],
    [{ email: 1 }, { unique: true }],
    [{ name: 'text' }, {}]
  ])
    console.log(await c.createIndex(keys, opts));
  section('Explain');
  for (const hint of [{ $natural: 1 }, { group_name: 1, grade: -1 }]) {
    const e = await c
      .find({ group_name: 'Gruppa 0', grade: 5 })
      .hint(hint)
      .explain('executionStats');
    const s = e.executionStats;
    console.log(
      JSON.stringify(hint),
      'docsExamined',
      s.totalDocsExamined,
      'nReturned',
      s.nReturned,
      'ms',
      s.executionTimeMillis
    );
  }
  section('Tekstovyi poisk');
  console.table(
    await c
      .find(
        { $text: { $search: 'Ivan' } },
        { projection: { _id: 0, name: 1, score: { $meta: 'textScore' } } }
      )
      .sort({ score: { $meta: 'textScore' } })
      .limit(3)
      .toArray()
  );
} finally {
  await client.close();
}
