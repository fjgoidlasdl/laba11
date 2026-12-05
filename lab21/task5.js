import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createWriteStream, existsSync } from 'node:fs';
import { appendFile, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { setImmediate as tick } from 'node:timers/promises';
if (existsSync('.env')) process.loadEnvFile();
const group = process.env.STUDENT_GROUP || '477',
  total = 10000;
await mkdir('output', { recursive: true });
await writeFile('output/errors.log', '');
async function* students() {
  let seed = [...group].reduce((a, c) => a + c.charCodeAt(0), 0);
  for (let id = 1; id <= total; id++) {
    if ((id - 1) % 100 === 0) await tick();
    seed = (1664525 * seed + 1013904223) >>> 0;
    yield {
      id,
      name: id % 777 === 0 ? '' : 'Student ' + id,
      group,
      course: 1 + (id % 4),
      grade: id % 997 === 0 ? 7 : 1 + (seed % 401) / 100
    };
  }
}
const valid = (s) => s.name.length > 0 && s.grade >= 0 && s.grade <= 5;
const enrich = (s) => ({ ...s, averageGrade: (s.grade + s.course) / 2 });
const csv = (s) =>
  [s.id, s.name, s.group, s.course, s.grade, s.averageGrade.toFixed(2)].join(
    ','
  ) + '\n';
const stats = { read: 0, filtered: 0, errors: 0, written: 0, drains: 0 };
function stage(fn) {
  return new Transform({
    objectMode: true,
    highWaterMark: 8,
    transform(s, enc, done) {
      Promise.resolve()
        .then(() => fn(s))
        .then((r) => done(null, r), done);
    }
  });
}
const check = stage(async (s) => {
  stats.read++;
  if (stats.read % 1000 === 0)
    console.log(
      'Progress [' +
        '#'.repeat(stats.read / 1000) +
        '.'.repeat(10 - stats.read / 1000) +
        '] ' +
        stats.read / 100 +
        '%'
    );
  if (valid(s)) return s;
  stats.errors++;
  await appendFile(
    'output/errors.log',
    '[' +
      new Date().toISOString() +
      '] [' +
      group +
      '] Oshibka validacii: id=' +
      s.id +
      ' ' +
      (!s.name ? 'net imeni' : 'ocenka vne diapazona') +
      '\n'
  );
});
const output = createWriteStream('output/students.part', {
  highWaterMark: 512
});
const header = 'id,name,group,course,grade,averageGrade\n';
output.write(header);
output.on('drain', () => {
  if (++stats.drains === 1)
    console.log('Backpressure: drain -> prodolzhenie zapisi');
});
const chain = [
  Readable.from(students(), { highWaterMark: 8 }),
  check,
  stage(enrich),
  stage((s) => {
    if (s.grade > 3) return s;
    stats.filtered++;
  }),
  stage((s) => {
    stats.written++;
    return csv(s);
  }),
  output
];
chain[4].on('pause', () => {
  if (output.writableNeedDrain && !stats.drains)
    console.log('Backpressure: pauza pri polnom bufere');
});

const streamErrors = new Map();
for (const [index, stream] of chain.entries()) {
  stream.on('error', (error) => {
    if (!streamErrors.has(error)) streamErrors.set(error, index + 1);
  });
}
const controller = new AbortController();
const timeout = Number(process.env.TIMEOUT_MS || 10000);
const timer = setTimeout(() => controller.abort(), timeout);
console.log('Zapusk pipeline:', total, 'zapisei; timeout', timeout, 'ms');
const start = performance.now();
try {
  await pipeline(...chain, { signal: controller.signal });
  await rename('output/students.part', 'output/students.csv');
  const elapsed = performance.now() - start;
  console.log(
    'Itog:',
    JSON.stringify(stats),
    '| ms:',
    elapsed.toFixed(1),
    '| zapisei/s:',
    Math.round((total * 1000) / elapsed)
  );
  const begin = performance.now();
  let count = 0;
  for await (const s of students())
    if (valid(s) && s.grade > 3) {
      csv(enrich(s));
      count++;
    }
  console.log(
    'async iterator:',
    count,
    'zapisei za',
    (performance.now() - begin).toFixed(1),
    'ms; bez zapisi na disk; sovpadaet:',
    count === stats.written
  );
} catch (e) {
  await rm('output/students.part', { force: true });
  for (const [error, index] of streamErrors) {
    await appendFile(
      'output/errors.log',
      '[' +
        new Date().toISOString() +
        '] Potok ' +
        index +
        ': ' +
        error.name +
        '\n'
    );
  }
  console.error('Konveier ostanovlen:', e.name);
  process.exitCode = 1;
} finally {
  clearTimeout(timer);
}
