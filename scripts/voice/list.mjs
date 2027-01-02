// Writes the list of phrases to record: node scripts/voice/list.mjs phrases.json
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('texts.ts', import.meta.url))],
  bundle: true,
  format: 'esm',
  write: false,
});
const { languages, recordings } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
const list = Object.fromEntries(languages.map((l) => [l, recordings(l)]));
const unread = Object.values(list).flat().filter((r) => /[A-Za-z]/.test(r.say));
if (unread.length) throw new Error(`The voice cannot read English letters: ${JSON.stringify(unread)}`);
writeFileSync(process.argv[2], JSON.stringify(list));
console.log(Object.entries(list).map(([l, r]) => `${l}: ${r.length} phrases`).join(', '));
