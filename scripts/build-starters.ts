import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildZip, type ZipEntry } from '../src/lib/server/zip.ts';

const root = join(import.meta.dirname, '..');
const SKIP = /^(node_modules|\.next|\.output|\.nitro|\.tanstack|\.expo|\.data|dist|android|ios|next-env\.d\.ts|expo-env\.d\.ts|.*\.tsbuildinfo|\.env(?!\.example$).*)$/;

/** Every source file of a starter. Secrets and build output are never included. */
export function starterFiles(id: string): ZipEntry[] {
  const base = join(root, 'starters', id);
  const walk = (dir: string): ZipEntry[] =>
    readdirSync(join(base, dir), { withFileTypes: true })
      .filter((entry) => !SKIP.test(entry.name))
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .flatMap((entry) => {
        const path = dir ? `${dir}/${entry.name}` : entry.name;
        return entry.isDirectory()
          ? walk(path)
          : [{ name: `starter-${id}/${path}`, content: readFileSync(join(base, path)) }];
      });
  return walk('');
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const out = join(root, 'public', 'starters');
  mkdirSync(out, { recursive: true });
  for (const id of readdirSync(join(root, 'starters'))) {
    writeFileSync(join(out, `${id}.zip`), buildZip(starterFiles(id)));
  }
}
