// Starfall Survey — hand-in program (Node 22+, standard library only).
//
// This file is the entrypoint of the repository. It takes the game that lives
// beside it — game/ (plain static files a desktop browser loads offline) and
// screenshots/ (3 or 4 PNG/JPEG renders of the game, first by name the cover)
// — and hands them in: it copies both folders into the output directory and
// writes dossier.json there, the summary the judge reads, built by the
// vendored make.fun library (vendor/makefun-game.ts, the kit's copy).
//
// In the grader's container the output directory is /output. Anywhere else,
// MAKEFUN_OUTPUT_DIR stands in for it:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier bytes are written exactly as buildDossier returns them — no
// post-processing — so the gate's rebuild of the dossier matches byte for
// byte. The run is deterministic: the same repository writes the same bytes.

import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// ---------------------------------------------------------------- inputs

/** The repository root: the directory this file sits in. */
const repoRoot = fileURLToPath(new URL('.', import.meta.url));

/** Where the entry goes: /output in the grader, MAKEFUN_OUTPUT_DIR elsewhere. */
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The caps the gate enforces, so a local run fails exactly where the gate would. */
const GATE_CAPS: DossierCaps = {
  // Only this cap shapes the dossier's bytes; the rest refuse an entry the
  // gate would refuse, so a bad entry fails here instead of at grading time.
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// ---------------------------------------------------------------- helpers

/** Copy one folder from the repository into the output directory, tree and all. */
function copyFolder(name: string): void {
  cpSync(join(repoRoot, name), join(outputDir, name), { recursive: true });
}

/** The gate's screenshot caps, in bytes: 3 to 4 images, each at most 256 KiB. */
const MIN_SHOTS = 3;
const MAX_SHOTS = 4;
const MAX_SHOT_BYTES = 262144;

/**
 * Check screenshots/ before anything is copied: at least 3 images, at most 4,
 * each a regular file of at most 256 KiB. Fails with a plain message naming
 * the file and the cap, instead of letting buildDossier stop at the first one
 * it meets. (Names starting with '.' are skipped, as the gate skips them.)
 */
function validateScreenshots(): string[] {
  const dir = join(repoRoot, 'screenshots');
  const names = readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .filter((name) => statSync(join(dir, name)).isFile())
    .sort();
  if (names.length < MIN_SHOTS) {
    throw new Error(
      `screenshots/: holds ${names.length} image${names.length === 1 ? '' : 's'} — the gate needs ${MIN_SHOTS} to ${MAX_SHOTS}`,
    );
  }
  if (names.length > MAX_SHOTS) {
    throw new Error(
      `screenshots/: holds ${names.length} images — the gate allows at most ${MAX_SHOTS}: ${names.join(', ')}`,
    );
  }
  for (const name of names) {
    const bytes = statSync(join(dir, name)).size;
    if (bytes > MAX_SHOT_BYTES) {
      throw new Error(
        `screenshots/${name}: ${kib(bytes)}, over the ${kib(MAX_SHOT_BYTES)} a screenshot may be`,
      );
    }
  }
  return names;
}

/** A byte count in KiB with one decimal, for the confirmation line. */
function kib(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

// ---------------------------------------------------------------- hand-in

// The output directory has to exist before anything is copied into it.
mkdirSync(outputDir, { recursive: true });

// The screenshots are checked up front, so a bad one fails here with its own
// name in the message, before the game is copied or the dossier is built.
const shotNames = validateScreenshots();

// The game first, then its screenshots: buildDossier reads both back out of
// the output directory, so they must be in place before it runs.
copyFolder('game');
copyFolder('screenshots');

// The dossier, byte for byte as buildDossier writes it. It throws on an
// entry the gate would refuse; let that error end the run with a stack —
// a local run is where you read it, before you submit.
const dossier = buildDossier(outputDir, GATE_CAPS);
const dossierPath = join(outputDir, 'dossier.json');
writeFileSync(dossierPath, dossier);

console.log(
  `wrote ${dossierPath} (${kib(dossier.length)}) — game/ and ${shotNames.length} screenshots (${shotNames.join(', ')}) copied to ${outputDir}`,
);
