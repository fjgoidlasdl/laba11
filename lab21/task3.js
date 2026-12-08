import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { finished, pipeline } from 'node:stream/promises';
await mkdir('output', { recursive: true });
const input = 'output/input.txt';
await writeFile(input, 'Gruppa 477, variant 23\nPotoki Node.js\n');
for (const mode of ['pipe', 'pipeline']) {
  for (const missing of [false, true]) {
    const source = createReadStream(missing ? 'output/otsutstvuet.txt' : input);
    const target = 'output/' + mode + (missing ? '_error' : '') + '.txt';
    const dest = createWriteStream(target);
    try {
      if (mode === 'pipe') {
        source.pipe(dest);
        await Promise.all([finished(source), finished(dest)]);
      } else await pipeline(source, dest);
      console.log(
        mode,
        'uspeh; kopiya sovpala:',
        (await readFile(target)).equals(await readFile(input))
      );
    } catch (error) {
      console.log(
        mode,
        'oshibka:',
        error.code,
        '| istochnik destroyed:',
        source.destroyed,
        '| priemnik destroyed:',
        dest.destroyed
      );
    } finally {
      source.destroy();
      dest.destroy();
    }
  }
}
function convert(fn) {
  return new Transform({
    transform(chunk, enc, done) {
      done(null, fn(chunk.toString()));
    }
  });
}
await pipeline(
  createReadStream(input),
  convert((s) => s.toUpperCase()),
  convert((s) => '[477] ' + s),
  createWriteStream('output/chain.txt')
);
console.log(
  'Cepochka: istochnik -> verhnii registr -> prefiks -> fail\n' +
    (await readFile('output/chain.txt', 'utf8'))
);
