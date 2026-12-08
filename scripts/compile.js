// The Svelte adapter is a runes module (svelte/index.svelte.js). Apps compile it with their own Svelte
// plugin; the tests, the benchmark and the size report compile it here.
import { compileModule } from 'svelte/compiler';
import { readFileSync } from 'node:fs';

const source = new URL('../svelte/index.svelte.js', import.meta.url);
const root = new URL('../', import.meta.url).href;

/**
 * `prepare` stands for a tool that rewrites the source before the Svelte plugin sees it.
 * The compiled code imports the core and the overlay by URL, so it runs from any folder; with
 * `link: false` the imports stay relative to `svelte/`, for a bundler to follow.
 * @param {{ generate?: 'client' | 'server', dev?: boolean, link?: boolean, prepare?: (source: string) => string }} [options]
 */
export function compile({ generate = 'client', dev = false, link = true, prepare = source => source } = {}) {
    const code = compileModule(prepare(readFileSync(source, 'utf8')), { generate, dev, filename: 'index.svelte.js' }).js.code;
    return link ? code.replace(/(['"])\.\.\/([\w-]+\.js)\1/g, (_, quote, file) => JSON.stringify(root + file)) : code;
}
