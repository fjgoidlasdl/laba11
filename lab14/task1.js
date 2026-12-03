import { fs, path, output, variant, student, group, run } from './common.js';

await run(async () => {
  const filename = path.join(output, `student_${variant}.txt`);
  const lines = [
    `Student: ${student}`, `Gruppa: ${group}`, `Variant: ${variant}`,
    `Data: ${new Date().toISOString()}`, 'Lyubimye knigi i filmy:',
    '1. Interstellar', '2. Inception', '3. The Matrix', '4. 1984', '5. The Hobbit'
  ];
  await fs.writeFile(filename, `${lines.join('\n')}\n`, 'utf8');
  await fs.appendFile(filename, `Kolichestvo zapisei: ${lines.length}\n`, 'utf8');
  console.log(`Sozdan fail: ${filename}\n${'-'.repeat(60)}`);
  console.log(await fs.readFile(filename, 'utf8'));
  console.log('-'.repeat(60));
});
