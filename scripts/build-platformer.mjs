import { stripTypeScriptTypes } from 'node:module';
import { readdir, readFile, mkdir, writeFile, copyFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'examples/platformer');
const output = path.join(root, 'dist/platformer');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const name of await readdir(path.join(source, 'src'))) {
  if (!name.endsWith('.ts')) continue;
  const filename = path.join(source, 'src', name);
  const compiled = stripTypeScriptTypes(await readFile(filename, 'utf8'), { mode: 'strip' });
  await writeFile(path.join(output, name.replace(/\.ts$/, '.js')), compiled);
}
for (const name of ['index.html', 'style.css']) {
  await copyFile(path.join(source, name), path.join(output, name));
}
console.log('Built dist/platformer — static files only; no package downloads.');
