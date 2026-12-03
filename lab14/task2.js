import { fs, path, output, variant, run, tree } from './common.js';

await run(async () => {
  const root = path.join(output, `project_${variant}`);
  if (!path.resolve(root).startsWith(path.resolve(output) + path.sep)) throw new Error('Opasnyi put');
  await fs.rm(root, { recursive: true, force: true });
  const folders = ['', 'src', 'src/modules', 'src/components', 'src/utils', 'data', 'data/input', 'data/output', 'temp'];
  if (variant % 2) folders.push('src/components/1', 'src/components/2', 'src/components/3');
  for (const folder of folders) {
    const target = path.join(root, ...folder.split('/'));
    await fs.mkdir(target, { recursive: true });
    await fs.writeFile(path.join(target, 'info.txt'), `Naznachenie papki: ${folder || 'koren proekta'}\n`);
    if (variant % 2 === 0) await fs.writeFile(path.join(target, 'README.md'), new Date().toISOString());
  }
  console.log(`Ishodnaya struktura: ${root}`);
  await tree(root);
  await fs.rename(path.join(root, 'temp'), path.join(root, 'data', 'temp'));
  console.log('Peremeshchenie: temp -> data/temp');
  await fs.rename(path.join(root, 'data', 'output'), path.join(root, 'data', 'results'));
  console.log('Pereimenovanie: data/output -> data/results');
  const temporary = path.resolve(root, 'data', 'temp');
  if (!temporary.startsWith(path.resolve(output) + path.sep)) throw new Error('Opasnyi put');
  await fs.rm(temporary, { recursive: true });
  console.log('Udalena papka data/temp\nObnovlennaya struktura:');
  await tree(root);
});
