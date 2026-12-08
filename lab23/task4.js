import { ObjectId } from 'mongodb';
import { client, db, initialize, transaction } from './config/db.js';
import { demo, section } from './models/validation.js';
try {
  const c = await initialize();
  const make = (name) => ({ ...demo(name), created_at: new Date() });
  section('Replika-set');
  const status = await db.admin().command({ replSetGetStatus: 1 });
  console.table(
    status.members.map((m) => ({
      set: status.set,
      node: m.name,
      role: m.stateStr
    }))
  );
  section('Tranzakciya COMMIT');
  const ids = await transaction(async (session) => {
    const r = await c.insertMany([make('Ivan'), make('Maria')], { session });
    await c.updateOne(
      { _id: r.insertedIds[0] },
      { $set: { grade: 4.8 } },
      { session }
    );
    return Object.values(r.insertedIds);
  });
  console.log(
    'COMMIT: dve vstavki, obnovlenie; naideno',
    await c.countDocuments({ _id: { $in: ids } })
  );
  section('Tranzakciya ABORT');
  const id = new ObjectId();
  try {
    await transaction(async (session) => {
      const doc = { ...make('Petr'), _id: id };
      await c.insertOne(doc, { session });
      await c.insertOne({ ...doc }, { session });
    });
  } catch (e) {
    if (e.code !== 11000) throw e;
    console.log('ABORT: dublikat, kod', e.code);
  }
  section('Proverka otkata');
  console.log(
    'Dokumentov s id',
    id.toString(),
    await c.countDocuments({ _id: id })
  );
  section('Change Stream');
  const watchId = new ObjectId();
  const stream = c.watch([{ $match: { 'documentKey._id': watchId } }], {
    maxAwaitTimeMS: 100
  });
  try {
    await stream.tryNext();
    await c.insertOne({ ...make('Anna'), _id: watchId });
    await c.updateOne({ _id: watchId }, { $set: { grade: 5 } });
    await c.replaceOne({ _id: watchId }, make('Anna V'));
    await c.deleteOne({ _id: watchId });
    let n = 0;
    for await (const change of stream) {
      console.log(
        'Sobytie',
        change.operationType,
        change.documentKey._id.toString()
      );
      if (++n === 4) break;
    }
  } finally {
    await stream.close();
  }
  section('Read Preference');
  for (const readPreference of [
    'primary',
    'primaryPreferred',
    'secondaryPreferred',
    'nearest'
  ]) {
    const start = performance.now();
    await c.findOne({ _id: ids[0] }, { readPreference });
    console.log(readPreference, (performance.now() - start).toFixed(2), 'ms');
  }
} finally {
  await client.close();
}
