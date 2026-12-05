import { MongoClient } from 'mongodb';
import { existsSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile();
export const uri =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/?replicaSet=rs0';
export const client = new MongoClient(uri, {
  heartbeatFrequencyMS: 1000,
  monitorCommands: true,
  serverSelectionTimeoutMS: 5000
});
export const db = client.db(process.env.DB_NAME || 'bbmo_01_23');
export const metrics = { operations: 0, ms: 0, errors: 0, http: 0 };
client.on('commandSucceeded', (e) => {
  metrics.operations++;
  metrics.ms += e.duration;
  if (
    process.env.LOG_DB === '1' &&
    !['hello', 'getMore', 'killCursors'].includes(e.commandName)
  )
    console.log('[MongoDB]', e.commandName, e.duration + ' ms');
});
client.on('commandFailed', () => metrics.errors++);
export async function initialize() {
  const validator = {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'group_name', 'course', 'created_at'],
      properties: {
        name: { bsonType: 'string', minLength: 2 },
        group_name: {
          bsonType: 'string',
          pattern: '^(477|ББМО-[0-9]{2}-[0-9]{2})$'
        },
        course: { bsonType: 'int', minimum: 1, maximum: 4 },
        grade: { bsonType: ['double', 'int', 'null'], minimum: 0, maximum: 5 },
        created_at: { bsonType: 'date' }
      }
    }
  };
  try {
    await db.createCollection('students', { validator });
  } catch (e) {
    if (e.code !== 48) throw e;
    await db.command({ collMod: 'students', validator });
  }
  const c = db.collection('students');
  await c.createIndex({ group_name: 1 });
  await c.createIndex({ name: 'text' });
  return c;
}
export async function transaction(fn) {
  const s = client.startSession();
  try {
    return await s.withTransaction(() => fn(s));
  } finally {
    await s.endSession();
  }
}
