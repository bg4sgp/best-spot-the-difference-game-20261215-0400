// Second Look — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a
// desktop browser; it plays offline with no network requests). This program
// is only the courier: it copies game/ and screenshots/ beside this file
// into the output directory and writes dossier.json there with the vendored
// make.fun library, so the judge can read what was built.
//
// Locally:  node serve.ts            (play at http://localhost:8080)
//           MAKEFUN_OUTPUT_DIR=out node main.ts   (dry-run the hand-in)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: at most 4 screenshots of 256 KiB each, a
// bounded game/ tree, and a dossier text budget. Passing them here means a
// refusal is reported now, in words, instead of silently at grading time.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
    : [];
  console.log(`Second Look handed in to ${out}`);
  console.log(`  screenshots (${shots.length}): ${shots.join(', ') || 'none'}`);
  console.log('  game: game/index.html (six rooms, plays offline)');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

/**
 * buildDossier stops at the first problem it meets; this walks the same
 * ground and lists every refusal at once — each path with the cap it broke —
 * so one local run shows everything that needs fixing.
 */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const num = (v: number): string => v.toLocaleString('en-US');
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // game/: every file, directory and link counts as an entry.
  const treeDir = join(dir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxTreeBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) {
    found.push('dossier: game/ is missing or not a directory (its index.html belongs at its root)');
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const entry of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? 'game/' : `game/${rel}/`)) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) {
          longPaths.push(`dossier cap: game/${path} is a path of ${num(pathBytes)} bytes (max ${num(maxPathBytes)})`);
        }
        entries++;
        const top = path.split('/')[0]!;
        const stat = lstatSync(join(treeDir, path));
        if (stat.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (stat.isFile()) {
          files.push({ path, bytes: stat.size });
        } else {
          found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files only)`);
        }
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      found.push(`dossier cap: ... and ${num(longPaths.length - 5)} more paths under game/ over ${num(maxPathBytes)} bytes`);
    }
    if (entries > maxEntries) {
      const most = [...under]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `game/${top}/ (${num(count)})`);
      found.push(`dossier cap: game/ has ${num(entries)} files and directories (max ${num(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `game/${f.path} (${num(f.bytes)} bytes)`);
      found.push(`dossier cap: game/'s files come to ${num(total)} bytes (max ${num(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) {
      found.push('dossier: game/index.html is a directory, not the page');
    } else if (index === undefined) {
      found.push('dossier: game/index.html is missing (the page a browser opens, at the root of game/)');
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${num(index.bytes)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: plain files not starting with '.', in name order.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (3 or 4 PNG/JPEG screenshots, the first the cover)');
  } else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${num(shots.length)} files (max ${num(maxShots)}): ${shots.join(', ')}`);
    }
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${num(bytes)} bytes (max ${num(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
