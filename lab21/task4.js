import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  UpperCaseTransform,
  JsonParserTransform,
  FilterTransform
} from './transforms.js';
for await (const s of Readable.from(['potoki']).pipe(new UpperCaseTransform()))
  console.log('UpperCaseTransform:', s.toString());
const rows = [
  { name: 'Egor', group: '477' },
  { name: 'Anna', group: '478' }
];
const lines = rows.map((row) => JSON.stringify(row) + '\n');
const parser = new JsonParserTransform();
parser.on('data', (row) => console.log('JsonParserTransform:', row));
const filter = new FilterTransform((row) => row.group === '477');
await pipeline(
  Readable.from(lines),
  parser,
  filter,
  new Writable({
    objectMode: true,
    write(row, enc, done) {
      console.log('FilterTransform -> Object Mode:', row);
      done();
    }
  })
);
for await (const row of Readable.from(rows))
  console.log('async iterator:', row.name);
