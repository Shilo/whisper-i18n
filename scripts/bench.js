// Micro-benchmarks for the hot paths: an instance of the core, then the same calls through the
// compiled Svelte adapter, which adds one signal read to each. Run: npm run bench
// Each runs in a process of its own: in one process the second would be measured on code that the
// engine had already specialised for the first.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createWhisper, formatNumber } from '../index.js';
import { compile } from './compile.js';

let svelte;
async function adapter() {
    const dir = join(import.meta.dirname, '../test/.build');
    const file = join(dir, `bench.${process.pid}.js`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, compile());
    process.on('exit', () => rmSync(file, { force: true }));
    return svelte = await import(pathToFileURL(file).href);
}

// A dictionary the size of a real app's: 28 groups, 600 messages.
const dictionary = {};
const keys = [];
for (let i = 0; i < 600; i++) {
    (dictionary[`group${i % 28}`] ??= {})[`message${i}`] = `Message ${i}`;
    keys.push(`group${i % 28}.message${i}`);
}

let sink = 0;

/** `w` is anything with the shared API: an instance of the core, or the Svelte adapter's exports. */
async function bench(title, w, number) {
    w.addDictionary('en', {
        ...dictionary,
        hello: 'Hello',
        greeting: 'Hello {user}, you have {count} new messages.',
        items: { one: '{count} item', other: '{count} items' },
    });
    w.addDictionary('fr', { hello: 'Bonjour' });
    await w.init({ fallback: 'en', initial: 'en', detect: false, warn: false, devOverlay: false });

    let i = 0;
    const cases = {
        'one key, repeated': () => w.t('hello'),
        '600 nested keys': () => w.t(keys[i++ % 600]),
        'missing key': () => w.t('group1.nope'),
        'interpolation': () => w.t('greeting', { user: 'Ada', count: 3 }),
        'plural': () => w.t('items', { count: 3 }),
        'formatNumber': number,
    };

    console.log(`${title}\n`);
    for (const [name, fn] of Object.entries(cases)) {
        for (let n = 0; n < 200_000; n++) sink += fn().length; // warm up
        const iterations = 2_000_000;
        const start = performance.now();
        for (let n = 0; n < iterations; n++) sink += fn().length;
        const ms = performance.now() - start;
        const ops = Math.round(iterations / (ms / 1000));
        console.log(`${name.padEnd(18)} ${ops.toLocaleString('en').padStart(13)} ops/s  ${(ms * 1e6 / iterations).toFixed(1).padStart(7)} ns/op`);
    }

    const switches = 20_000;
    const start = performance.now();
    for (let n = 0; n < switches; n++) await w.setLocale(n % 2 ? 'fr' : 'en');
    const ms = performance.now() - start;
    console.log(`${'locale switch'.padEnd(18)} ${Math.round(switches / (ms / 1000)).toLocaleString('en').padStart(13)} ops/s  ${(ms * 1e6 / switches).toFixed(1).padStart(7)} ns/op\n`);
}

const [entry] = process.argv.slice(2);
if (entry === 'core') {
    const core = createWhisper();
    await bench('svelte-whisper benchmark: core', core, () => formatNumber(1234567.891, undefined, core.getLocale()));
} else if (entry === 'svelte') {
    await bench('svelte-whisper benchmark: Svelte adapter', await adapter(), () => svelte.formatNumber(1234567.891));
} else {
    for (const each of ['core', 'svelte']) spawnSync(process.execPath, [import.meta.filename, each], { stdio: 'inherit' });
}
if (sink < 0) console.log(sink);
