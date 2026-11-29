// Bridgewright — the hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output
// directory, then writes dossier.json with buildDossier from the kit's
// vendor/makefun-game.ts. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output. The program runs twice and both runs must write the same
// bytes; buildDossier is deterministic and the copy preserves file contents,
// so they do.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The dossier caps from the bounty's gate: 160 KiB of source text, at most
// four screenshots of at most 256 KiB each, game/ within 993 entries.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

/** The repository root: the directory this program lives in. */
function repoRoot(): string {
  return fileURLToPath(new URL('.', import.meta.url));
}

/** The output directory: the grader's /output, or MAKEFUN_OUTPUT_DIR. */
function outputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
}

/** Fresh output directory: create it, then clear its contents.
 * The directory itself is never removed: in the grader it is a mount
 * the entry does not own, so removing it fails with EPERM. */
function freshDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

/** Copy one directory tree into the output directory, failing loudly. */
function copyInto(root: string, out: string, name: string): void {
  const src = join(root, name);
  if (!existsSync(src)) throw new Error(`main.ts: ${name}/ is missing from the repository`);
  cpSync(src, join(out, name), { recursive: true });
}

/** Hand the entry in: copy the game and its screenshots, then write the dossier. */
function handIn(): void {
  const root = repoRoot();
  const out = outputDir();
  freshDir(out);
  copyInto(root, out, 'game');
  copyInto(root, out, 'screenshots');
  const dossier = buildDossier(out, DOSSIER_CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Bridgewright handed in to ${out} (${dossier.length} byte dossier).`);
}

handIn();
