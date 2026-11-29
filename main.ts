// Bridgewright — hand this entry in.
//
// The game is plain static files under game/ (index.html plus its ES
// modules, no library, no network request) and 3 or 4 screenshots of
// it in screenshots/. This program copies both into /output and writes
// /output/dossier.json with the vendored make.fun library, which is
// what the judge reads. It runs twice in the grader and both runs
// must write the same bytes, so it does nothing time-dependent: no
// timestamps, no random choices, no reading the clock — the copy and
// the dossier are pure functions of the files beside this one.
//
// Node 22, standard library only. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('handed in: game/ + screenshots/ + dossier.json -> ' + out);
} catch (err) {
  console.error('main.ts: no dossier.json written: ' + (err?.message ?? err));
  process.exitCode = 1;
}
