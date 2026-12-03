import { createReadStream, createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInterface } from 'node:readline';
import { randomInt } from 'node:crypto';
import { fs, path, output, variant, run } from './common.js';

await run(async () => {
  const start = performance.now();
  const filename = path.join(output, `data_${variant}.txt`);
  try { await fs.access(filename); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    async function* generate() {
      for (let i = 1; i <= 100000; i++) yield `${i}, ${randomInt(1,1001)}, Variant ${variant}\n`;
    }
    await pipeline(Readable.from(generate()), createWriteStream(filename));
  }
  const size = (await fs.stat(filename)).size;
  console.log(`Obrabotka: ${filename}\nRazmer: ${size} B\nBufer: 64 KB`);
  const input = createReadStream(filename, { highWaterMark: 64 * 1024 });
  const lines = createInterface({ input, crlfDelay: Infinity });
  input.on('error', error => lines.close());
  let count = 0, sum = 0, min = Infinity, max = -Infinity, bytes = 0, next = 10;
  for await (const line of lines) {
    const number = Number(line.split(',')[1]);
    if (!Number.isInteger(number) || number < 1 || number > 1000) throw new Error('Nekorrektnaya stroka dannyh');
    count++; sum += number; min = Math.min(min, number); max = Math.max(max, number);
    bytes += Buffer.byteLength(line) + 1;
    while (next <= 100 && bytes / size * 100 >= next) {
      console.log(`Progress: ${next}% (${count} strok)`);
      next += 10;
    }
  }
  if (input.errored) throw input.errored;
  if (!count) throw new Error('Fail pust');
  const result = `Strok: ${count}\nSumma: ${sum}\nSrednee: ${(sum / count).toFixed(5)}\nMinimum: ${min}\nMaksimum: ${max}\n`;
  const target = path.join(output, `processed_${variant}.txt`);
  await fs.writeFile(target, result);
  console.log(`Obrabotka zavershena\n${result}Sohraneno: ${target}\nVremya: ${((performance.now()-start)/1000).toFixed(2)} s`);
});
