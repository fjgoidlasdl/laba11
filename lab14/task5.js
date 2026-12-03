import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { fs, path, output, variant, run, walk } from './common.js';

async function hash(filename) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(filename)) digest.update(chunk);
  return digest.digest('hex');
}

export async function compare(source, backup) {
  const left = new Map((await walk(source)).files.map(file => [path.relative(source,file.path),file]));
  const right = new Map((await walk(backup)).files.map(file => [path.relative(backup,file.path),file]));
  const result = { added: [], deleted: [], changed: [], same: [] };
  for (const [name, file] of left) {
    if (!right.has(name)) result.added.push(name);
    else if (file.size !== right.get(name).size || await hash(file.path) !== await hash(right.get(name).path)) result.changed.push(name);
    else result.same.push(name);
  }
  for (const name of right.keys()) if (!left.has(name)) result.deleted.push(name);
  return result;
}

await run(async () => {
  const source = path.join(output, `source_${variant}`);
  const backup = path.join(output, `backup_${variant}`);
  for (const directory of [source,backup]) {
    if (!path.resolve(directory).startsWith(path.resolve(output) + path.sep)) throw new Error('Opasnyi put');
    await fs.rm(directory, {recursive:true,force:true});
  }
  await fs.mkdir(source, { recursive: true });
  const extensions = ['.txt', '.js', '.json', '.jpg', '.png', '.gif', '.md'];
  for (let i = 1; i <= 20; i++) {
    const name = path.join(source, `file_${i}${extensions[(i-1)%extensions.length]}`);
    const size = i === 1 ? 2 * 1048576 : i * 1024;
    async function* content() {
      let remaining = size;
      while (remaining) { const n = Math.min(remaining, 64*1024); yield Buffer.alloc(n, 65+i%26); remaining -= n; }
    }
    await pipeline(Readable.from(content()), createWriteStream(name));
  }
  for (let i = 1; i <= 3; i++) {
    const folder = path.join(source, `folder_${i}`);
    await fs.mkdir(folder,{recursive:true});
    await fs.writeFile(path.join(folder,'note.txt'), `Testovyi fail ${i}\n`);
  }
  const initial = (await walk(source)).files.filter(file => file.name !== 'manifest.json');
  await fs.writeFile(path.join(source,'manifest.json'), JSON.stringify(initial.map(file => ({path:path.relative(source,file.path), size:file.size})),null,2));
  const files = (await walk(source)).files;
  let streams = 0, ordinary = 0, bytes = 0;
  console.log(`Istochnik: ${source}\nNaznachenie: ${backup}\nFailov: ${files.length}`);
  for (const [index,file] of files.entries()) {
    const target = path.join(backup, path.relative(source,file.path));
    await fs.mkdir(path.dirname(target),{recursive:true});
    if (file.size > 1048576 || ['.txt','.js','.json'].includes(file.extension)) {
      await pipeline(createReadStream(file.path,{highWaterMark:file.size > 1048576 ? 512*1024 : 64*1024}),createWriteStream(target));
      streams++;
      console.log(`${file.name}: potok, bufer ${file.size > 1048576 ? 512 : 64} KB`);
    } else { await fs.copyFile(file.path,target); ordinary++; }
    bytes += file.size;
    console.log(`Progress: ${index+1}/${files.length}`);
  }
  console.log(`Skopirovano: ${files.length}; potoki: ${streams}; obychno: ${ordinary}; razmer: ${bytes} B`);
  console.log(`Posle kopirovaniya: ${JSON.stringify(await compare(source,backup))}`);
  if (process.argv.includes('--demo-changes')) {
    await fs.writeFile(path.join(source,'added.txt'),'Novyi fail\n');
    await fs.appendFile(path.join(source,'file_1.txt'),'Izmenenie\n');
    await fs.unlink(path.join(source,'folder_3','note.txt'));
  }
  const result = await compare(source,backup);
  const report = `Sravnenie: source otnositelno backup\nDobavleny: ${result.added.length} ${result.added.join(', ')}\nUdaleny: ${result.deleted.length} ${result.deleted.join(', ')}\nIzmeneny: ${result.changed.length} ${result.changed.join(', ')}\nSovpadayut: ${result.same.length}\n`;
  const target = path.join(output,`sync_report_${variant}.txt`);
  await fs.writeFile(target,report);
  console.log(`${report}Otchet sohranen: ${target}`);
});
