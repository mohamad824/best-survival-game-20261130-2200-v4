// Entry builder for Five Stones in 3D: copies the static game and its
// screenshots into the output directory and writes the make.fun dossier.
// Deterministic: two runs over the same tree write identical bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Validate the sources before touching the output directory, so a broken
// tree can never wipe a previously good build.
for (const required of ['game/index.html', 'screenshots']) {
  if (!existsSync(join(root, required))) {
    throw new Error('missing required entry path: ' + required);
  }
}

mkdirSync(out, { recursive: true });
// Clear the contents of the output directory, never the directory itself.
for (const name of readdirSync(out)) {
  rmSync(join(out, name), { recursive: true, force: true });
}

cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });

writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));

if (!existsSync(join(out, 'dossier.json'))) {
  throw new Error('dossier.json was not written');
}
console.log('wrote game, screenshots and dossier.json to ' + out);
