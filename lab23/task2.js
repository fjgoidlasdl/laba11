import { client, initialize } from './config/db.js';
import { demo, section } from './models/validation.js';
try {
  const c = await initialize(),
    make = (name) => ({ ...demo(name), created_at: new Date() });
  section('INSERT');
  const one = await c.insertOne(make('Ivan'));
  const many = await c.insertMany(['Maria', 'Anna', 'Oleg'].map(make));
  const ids = [one.insertedId, ...Object.values(many.insertedIds)],
    filter = { _id: { $in: ids } };
  console.log(
    'insertedId',
    one.insertedId.toString(),
    'insertedIds',
    Object.values(many.insertedIds).map(String)
  );
  section('Filtr');
  console.log(
    (await c.find({ ...filter, group_name: '477' }).toArray()).map(
      (x) => x.name
    )
  );
  console.log('findOne', (await c.findOne({ _id: ids[0] })).name);
  section('Sortirovka i stranica');
  console.log(
    'sort grade -1, name 1; skip 1, limit 2',
    (
      await c
        .find(filter)
        .sort({ grade: -1, name: 1 })
        .skip(1)
        .limit(2)
        .toArray()
    ).map((x) => x.name)
  );
  section('Obnovlenie');
  for (const r of [
    await c.updateOne(
      { _id: ids[0] },
      { $set: { grade: 4.9 }, $push: { tags: 'aktiv' } }
    ),
    await c.updateMany(filter, { $inc: { course: 1 }, $unset: { tags: '' } })
  ])
    console.log(
      'matchedCount',
      r.matchedCount,
      'modifiedCount',
      r.modifiedCount
    );
  section('Proekciya');
  console.table(
    await c
      .find(filter, { projection: { name: 1, grade: 1, _id: 0 } })
      .toArray()
  );
  section('Udalenie');
  console.log(
    'deleteOne deletedCount',
    (await c.deleteOne({ _id: ids[0] })).deletedCount,
    'deleteMany deletedCount',
    (await c.deleteMany(filter)).deletedCount
  );
} finally {
  await client.close();
}
