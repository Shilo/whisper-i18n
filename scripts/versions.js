// Prints the installed version of each package named, and fails when one is not the release asked for.
// CI swaps framework releases in for a run; this proves the swap happened.
// Run: node scripts/versions.js svelte@5.0.0 zone.js@0.14 react@latest
import { readFileSync } from 'node:fs';

let failed = false;
for (const spec of process.argv.slice(2)) {
    const at = spec.lastIndexOf('@');
    const name = spec.slice(0, at);
    const wanted = spec.slice(at + 1);
    const { version } = JSON.parse(readFileSync(new URL(`../node_modules/${name}/package.json`, import.meta.url), 'utf8'));
    // `latest` is whatever npm resolved; a partial version such as 0.14 names a release line.
    const ok = wanted === 'latest' || version === wanted || version.startsWith(`${wanted}.`);
    console.log(`${ok ? '✔' : '✖'} ${name} ${version}${ok ? '' : `, not ${wanted}`}`);
    failed ||= !ok;
}
if (failed) process.exit(1);
