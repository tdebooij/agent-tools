// Copies the standup card and its server from this plugin, where they are made, into the Claude Code mod
// (mods/standup/t3-card). Claude in T3 Code draws the card from there; the plugin cache copies only that folder.
// node plugins/standup/sync.mjs          copy the files
// node plugins/standup/sync.mjs --check  exit 1 when a copy differs from its source
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const files = ['server.mjs', 'standup.mjs', 'slack.mjs', 'card.html'];
const target = new URL('../../mods/standup/t3-card/', import.meta.url);
const check = process.argv.includes('--check');

let stale = 0;
for (const name of files) {
  const from = fileURLToPath(new URL(name, import.meta.url));
  const to = fileURLToPath(new URL(name, target));
  if (!check) { copyFileSync(from, to); continue; }
  if (!existsSync(to) || !readFileSync(from).equals(readFileSync(to))) { console.error(`stale: mods/standup/t3-card/${name}`); stale++; }
}
if (stale) { console.error('Run: node plugins/standup/sync.mjs'); process.exit(1); }
console.log(check ? 'Card files match plugins/standup.' : `Copied ${files.length} files to mods/standup/t3-card.`);
