import fs from 'node:fs/promises';
import path from 'node:path';

try { process.loadEnvFile(); } catch (error) { if (error.code !== 'ENOENT') throw error; }
export const variant = Number(process.env.VARIANT || 23);
export const student = process.env.STUDENT_NAME || 'Timoshenko Egor Ivanovich';
export const group = process.env.STUDENT_GROUP || '477';
export const output = path.join('output');
export { fs, path };

export async function run(action) {
  try {
    if (!Number.isSafeInteger(variant) || variant < 1) throw new Error('Nekorrektnyi variant');
    await fs.mkdir(output, { recursive: true });
    await action();
  } catch (error) {
    console.error(`Oshibka: ${error.code || error.message}`);
    process.exitCode = 1;
  }
}

export async function tree(directory, indent = '') {
  for (const entry of (await fs.readdir(directory, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
    console.log(`${indent}${entry.name}${entry.isDirectory() ? '/' : ''}`);
    if (entry.isDirectory()) await tree(path.join(directory, entry.name), `${indent}  `);
  }
}

export async function walk(directory) {
  const files = [];
  let folders = 0;
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = await walk(file);
      folders += 1 + nested.folders;
      files.push(...nested.files);
    } else if (entry.isFile()) {
      const stat = await fs.stat(file);
      files.push({ path: file, name: entry.name, extension: path.extname(file) || '(bez rasshireniya)', size: stat.size });
    }
  }
  return { files, folders };
}
