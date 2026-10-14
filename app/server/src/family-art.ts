// The family-art folder in the Pi's data folder: what the setup page uploads and the games show.
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { familyFileKind, looksRight, type FamilyFile } from '#shared/family-art.ts';

export type FamilyArt = {
  list: () => Promise<FamilyFile[]>;
  read: (name: string) => Promise<Buffer | undefined>;
  // False when the name is not one the games use or the bytes are not that kind of file.
  write: (name: string, body: Buffer) => Promise<boolean>;
  remove: (name: string) => Promise<boolean>;
};

export function openFamilyArt(folder: string): FamilyArt {
  const file = (name: string) => path.join(folder, ...name.split('/'));
  return {
    async list() {
      const names = [
        ...(await readdir(folder).catch(() => [])),
        ...(await readdir(path.join(folder, 'sounds')).catch(() => [])).map(name => `sounds/${name}`),
        ...(await readdir(path.join(folder, 'scans')).catch(() => [])).map(name => `scans/${name}`),
      ].filter(name => familyFileKind(name));
      // A file removed while listing is left out.
      const files = (await Promise.all(names.map(async name => {
        const found = await stat(file(name)).catch(() => undefined);
        return found ? [{ name, bytes: found.size }] : [];
      }))).flat();
      return files.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    },
    async read(name) {
      if (!familyFileKind(name)) return undefined;
      return readFile(file(name)).catch(() => undefined);
    },
    async write(name, body) {
      if (!looksRight(name, body)) return false;
      await mkdir(path.dirname(file(name)), { recursive: true });
      // Written beside the file first, so a game never reads half an upload.
      const partial = `${file(name)}.partial`;
      await writeFile(partial, body);
      await rename(partial, file(name));
      return true;
    },
    async remove(name) {
      if (!familyFileKind(name)) return false;
      await rm(file(name), { force: true });
      return true;
    },
  };
}
