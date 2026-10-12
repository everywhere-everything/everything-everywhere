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
// Children's drawings stay in the ignored .local folder; the game falls back to outlines without them.
const art = path.join(root, '.local/family-art');
const artFiles = (await readdir(art).catch(() => [])).filter(name => name.endsWith('.png'));
if (artFiles.length) {
  await mkdir(path.join(output, 'family-art'));
  for (const name of artFiles) await copyFile(path.join(art, name), path.join(output, 'family-art', name));
}
// Family voice takes, listed per cue because the browser cannot list a folder.
const sounds = path.join(art, 'sounds');
const soundFiles = (await readdir(sounds).catch(() => [])).filter(name => name.endsWith('.ogg')).sort();
const takes = {};
for (const name of soundFiles) (takes[name.replace(/-\d+\.ogg$/, '')] ??= []).push(`family-art/sounds/${name}`);
if (soundFiles.length) {
  await mkdir(path.join(output, 'family-art/sounds'), { recursive: true });
  for (const name of soundFiles) await copyFile(path.join(sounds, name), path.join(output, 'family-art/sounds', name));
}
await writeFile(path.join(output, 'sounds.json'), JSON.stringify(takes));
console.log(`Built dist/platformer — static files only; no package downloads. Family art: ${artFiles.join(', ') || 'none'}. Voice takes: ${soundFiles.length}.`);
