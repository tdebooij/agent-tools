// Copies the PR review card from the Claude mod (mods/pr-review-hud), where it is made, into this Codex plugin.
// The plugin cache copies only this folder, so the card's files must live here.
// node plugins/pr-review-hud/sync.mjs          copy the files
// node plugins/pr-review-hud/sync.mjs --check  exit 1 when a copy differs from its source
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const files = [
  ['t3-card/server.mjs', 'server.mjs'],
  ['t3-card/review.mjs', 'review.mjs'],
  ['t3-card/card.html', 'card.html'],
  ['t3-card/test.mjs', 'test.mjs'],
  ['skills/review/default-instructions.md', 'skills/pr-review-hud/default-instructions.md'],
];
const source = new URL('../../mods/pr-review-hud/', import.meta.url);
const check = process.argv.includes('--check');

let stale = 0;
for (const [fromPath, toPath] of files) {
  const from = fileURLToPath(new URL(fromPath, source));
  const to = fileURLToPath(new URL(toPath, import.meta.url));
  if (!check) { copyFileSync(from, to); continue; }
  if (!existsSync(to) || !readFileSync(from).equals(readFileSync(to))) { console.error(`stale: ${toPath}`); stale++; }
}
if (stale) { console.error('Run: node plugins/pr-review-hud/sync.mjs'); process.exit(1); }
console.log(check ? 'Card files match mods/pr-review-hud.' : `Copied ${files.length} files from mods/pr-review-hud.`);
