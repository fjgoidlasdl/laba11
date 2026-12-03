import { fs, path, output, variant, run, walk } from './common.js';

await run(async () => {
  const directory = path.normalize(process.argv[2] || '.');
  const { files, folders } = await walk(directory);
  const bytes = files.reduce((total, file) => total + file.size, 0);
  const extensions = {};
  for (const file of files) {
    const bucket = extensions[file.extension] ||= { count: 0, bytes: 0, files: [] };
    bucket.count++;
    bucket.bytes += file.size;
    bucket.files.push(file.path);
  }
  const sorted = [...files].sort((a,b) => b.size - a.size || a.path.localeCompare(b.path));
  const report = { directory, fileCount: files.length, folderCount: folders, bytes, kilobytes: bytes / 1024, megabytes: bytes / 1048576, extensions, largest: sorted.slice(0,5), smallest: [...sorted].reverse().slice(0,5) };
  const filename = path.join(output, `report_${variant}.json`);
  await fs.writeFile(filename, JSON.stringify(report, null, 2));
  console.log(`Analiz direktorii: ${directory}\nFailov: ${files.length}\nPapok: ${folders}\nRazmer: ${bytes} B / ${report.kilobytes.toFixed(2)} KB / ${report.megabytes.toFixed(4)} MB`);
  for (const [extension, data] of Object.entries(extensions)) console.log(`${extension}: ${data.count} failov, ${data.bytes} B\n${data.files.join('\n')}`);
  for (const [title, list] of [['Top-5 bolshih failov', report.largest], ['Top-5 malyh failov', report.smallest]]) {
    console.log(title);
    for (const file of list) console.log(`${file.size} B  ${file.path}`);
  }
  console.log(`Otchet sohranen: ${filename}`);
});
