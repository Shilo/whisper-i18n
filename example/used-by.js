import { readFileSync } from 'node:fs';

/** The apps under "Used by" in the README: the page shows that list, and has none of its own to keep in step. */
export function usedBy() {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const section = readme.split(/^## Used by$/m)[1]?.split(/^## /m)[0] ?? '';
    const apps = Array.from(section.matchAll(/^\d+\. \[([^\]]+)\]\(([^)]+)\)/gm), ([, name, href]) => ({ name, href }));
    if (!apps.length) throw new Error('README.md lists no apps under "Used by"');
    return apps;
}
