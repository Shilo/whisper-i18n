import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileModule } from 'svelte/compiler';
import { compile } from '../scripts/compile.js';

// Svelte 5.0 reads requestAnimationFrame as it loads, and Node has none, so svelte is imported after this.
globalThis.requestAnimationFrame ??= fn => setTimeout(fn, 16);
export const { flushSync } = await import('svelte');

// Compiled once per test process, next to the tests so `svelte` resolves to this project's copy.
const dir = join(import.meta.dirname, '.build');
mkdirSync(dir, { recursive: true });
const built = name => join(dir, `${name}.${process.pid}.js`);
const files = [];
/** Write compiled code next to the tests and return its URL; it is deleted when the process exits. */
export const emit = (name, code) => {
    const file = built(name);
    writeFileSync(file, code);
    files.push(file);
    return pathToFileURL(file).href;
};
const compiled = compile();
const runes = await import(emit('runes', compileModule(`
    export function watch(fn) {
        return $effect.root(() => {
            $effect(() => { fn(); });
        });
    }
    export function derive(fn) {
        const value = $derived.by(fn);
        return () => value;
    }
`, { generate: 'client', filename: 'runes.svelte.js' }).js.code));
process.on('exit', () => { for (const file of files) rmSync(file, { force: true }); });

let instance = 0;

/**
 * The URL of a fresh, isolated copy of the Svelte adapter: its instance is module-level, so every test gets its own,
 * and its own copy of the core with it, since the core keeps the Intl objects that some tests replace.
 * With `options`, the copy is compiled with them (see scripts/compile.js) instead.
 */
export function fresh(options) {
    const id = ++instance;
    const code = options ? compile(options) : compiled;
    return emit(`whisper-${id}`, code.replaceAll('/index.js"', `/index.js?instance=${id}"`));
}

/** A fresh copy of the core, for the same reason. */
export const core = () => import(`${new URL('../index.js', import.meta.url)}?core=${++instance}`);

/** Import a fresh copy of the library. */
export const load = options => import(fresh(options));

/**
 * Run `fn` in a real Svelte effect and record what it returns each time it runs.
 * Returns `{ seen, flush, stop }`.
 */
export function observe(fn) {
    const seen = [];
    const stop = runes.watch(() => { seen.push(fn()); });
    flushSync();
    return { seen, flush: flushSync, stop };
}

export const derive = runes.derive;

/**
 * Replace browser globals for the duration of `fn`, then restore them.
 * Pass `undefined` for a key to remove that global.
 */
export async function withGlobals(globals, fn) {
    const saved = {};
    for (const [name, value] of Object.entries(globals)) {
        saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    }
    try {
        return await fn();
    } finally {
        for (const [name, descriptor] of Object.entries(saved)) {
            if (descriptor) Object.defineProperty(globalThis, name, descriptor);
            else delete globalThis[name];
        }
    }
}

export const browser = (...languages) => ({ languages, language: languages[0] });

export function storage(initial = {}) {
    const data = { ...initial };
    return {
        data,
        getItem: key => data[key] ?? null,
        setItem: (key, value) => { data[key] = String(value); },
        removeItem: key => { delete data[key]; },
    };
}

/** A promise that the test resolves by hand, for ordering async loaders. */
export function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

/** Silence and record console output for the duration of `fn`. */
export async function captureConsole(method, fn) {
    const original = console[method];
    const calls = [];
    console[method] = (...args) => { calls.push(args); };
    try {
        await fn(calls);
    } finally {
        console[method] = original;
    }
    return calls;
}
