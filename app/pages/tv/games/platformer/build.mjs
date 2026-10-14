import { stripTypeScriptTypes } from 'node:module';
import { readdir, readFile, mkdir, writeFile, copyFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../../../../', import.meta.url));
const source = path.join(root, 'app/pages/tv/games/platformer');
const output = path.join(root, 'dist/platformer');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
// Modules shared with the server, director and other games are copied next to the game's own modules,
// and imports of them (`#shared/x.ts` from the game, `./x.ts` within shared) point at the copies.
const listTs = async folder => (await readdir(folder)).filter(name => name.endsWith('.ts')).map(name => path.join(folder, name));
const modules = [...await listTs(path.join(source, 'src')), ...await listTs(path.join(root, 'app/shared'))];
for (const filename of modules) {
  const compiled = stripTypeScriptTypes(await readFile(filename, 'utf8'), { mode: 'strip' })
    .replace(/'(?:#shared\/|\.\/)([\w-]+)\.ts'/g, "'./$1.js'");
  await writeFile(path.join(output, path.basename(filename).replace(/\.ts$/, '.js')), compiled);
}
for (const name of ['index.html', 'style.css']) {
  await copyFile(path.join(source, name), path.join(output, name));
}
// The family's drawings and voice takes are not built in: the server serves them from the Pi's data folder.
console.log('Built dist/platformer — static files only; no package downloads.');
