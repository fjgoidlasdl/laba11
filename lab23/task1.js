import { MongoClient } from 'mongodb';
import { setTimeout as wait } from 'node:timers/promises';
import { client, db } from './config/db.js';
import { section } from './models/validation.js';
const beats = [];
client.on('serverHeartbeatSucceeded', (e) =>
  beats.push([new Date().toISOString(), e.connectionId])
);
client.on('serverHeartbeatFailed', (e) =>
  console.log('Heartbeat oshibka', e.connectionId)
);
try {
  section('Podklyuchenie');
  await client.connect();
  console.log('Ping', await db.command({ ping: 1 }), 'baza', db.databaseName);
  section('Informaciya servera');
  console.log('Versiya', (await db.admin().command({ buildInfo: 1 })).version);
  console.log(
    'Bazy',
    (
      await db.admin().listDatabases({ authorizedDatabases: true })
    ).databases.map((x) => x.name)
  );
  console.log(
    'Kollekcii',
    (await db.listCollections().toArray()).map((x) => x.name)
  );
  section('Heartbeat');
  await wait(2300);
  for (const [date, id] of beats) console.log(date, id, 'dostupen');
  section('Nevernyi URI');
  const bad = new MongoClient('mongodb://127.0.0.1:1', {
    serverSelectionTimeoutMS: 500
  });
  try {
    await bad.connect();
  } catch (e) {
    console.log('Oshibka podklyucheniya:', e.name, '127.0.0.1:1');
  } finally {
    await bad.close();
  }
} finally {
  await client.close();
}
