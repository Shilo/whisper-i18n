// Reports what svelte-whisper adds to a production bundle, and fails when an entry outgrows its budget
// or pulls in something it must not. Run: npm run size
import { build } from 'esbuild';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { join } from 'node:path';
import { compile } from './compile.js';

const frameworks = ['svelte', 'react', 'preact', 'vue', 'solid-js', '@angular/core', 'lit'];
// The package each adapter may import, where it is not the adapter's own name. Lit's imports nothing.
const packages = { solid: 'solid-js', angular: '@angular/core' };

// Gzipped bytes. Raise deliberately, never by accident.
// `typical` is what a typical app imports; everything else is tree-shaken away.
const entries = [
    ['core', 'typical', 1410, `export { createWhisper } from 'svelte-whisper';`],
    ['core', 'everything', 1920, `export * from 'svelte-whisper';`],
    ['svelte', 'typical', 2220, `export { init, t, getLocale, setLocale, registerLoader } from 'svelte-whisper/svelte';`],
    ['svelte', 'everything', 2560, `export * from 'svelte-whisper/svelte';`],
    // With matchLocale and localeDir, which it uses and an app may not have imported otherwise.
    ['browser', 'helper', 720, `export * from 'svelte-whisper/browser';`],
    // What an adapter adds to the core, which the app imports as well to create its instance.
    ['react', 'adapter only', 240, `export * from 'svelte-whisper/react';`],
    ['vue', 'adapter only', 240, `export * from 'svelte-whisper/vue';`],
    ['preact', 'adapter only', 260, `export * from 'svelte-whisper/preact';`],
    ['solid', 'adapter only', 240, `export * from 'svelte-whisper/solid';`],
    ['lit', 'adapter only', 220, `export * from 'svelte-whisper/lit';`],
    ['angular', 'adapter only', 260, `export * from 'svelte-whisper/angular';`],
];

// The package's own entries, resolved as an app's bundler resolves them. The Svelte adapter is
// compiled first, as an app's Svelte plugin compiles it for production.
const whisper = {
    name: 'svelte-whisper',
    setup(build) {
        build.onResolve({ filter: /^svelte-whisper(\/\w+)?$/ }, ({ path }) => {
            const entry = path.split('/')[1];
            return entry === 'svelte'
                ? { path: 'svelte', namespace: 'whisper' }
                : { path: join(process.cwd(), entry || '', 'index.js') };
        });
        build.onLoad({ filter: /.*/, namespace: 'whisper' }, () => (
            { contents: compile({ link: false }), resolveDir: join(process.cwd(), 'svelte') }
        ));
    },
};

let failed = false;
const fail = message => { failed = true; console.log(`  ✖ ${message}`); };
console.log('svelte-whisper bundle size (minified, production build)\n');

for (const [entry, name, budget, contents] of entries) {
    const result = await build({
        stdin: { contents, resolveDir: process.cwd() },
        plugins: [whisper],
        bundle: true,
        minify: true,
        format: 'esm',
        write: false,
        metafile: true,
        // A framework's runtime is already in every app that uses it, so it is not counted here.
        external: frameworks.flatMap(name => [name, `${name}/*`]),
        // What Vite substitutes in a production build; this removes the dev overlay branch.
        define: { 'import.meta.env.DEV': 'false', 'import.meta.env.BASE_URL': '"/"' },
    });
    const code = result.outputFiles[0].contents;
    const gzip = gzipSync(code, { level: 9 }).length;
    const brotli = brotliCompressSync(code).length;
    const over = gzip > budget;
    console.log(
        `${entry.padEnd(8)}${name.padEnd(13)} ${String(code.length).padStart(5)} B min  ${String(gzip).padStart(5)} B gzip  ` +
        `${String(brotli).padStart(5)} B brotli  budget ${String(budget).padStart(4)} B gzip ${over ? '✖ over budget' : '✔'}`,
    );
    if (over) failed = true;

    // What the entry may load: itself, the core, and for an adapter its own framework and nothing else.
    const { inputs, outputs } = result.metafile;
    const files = Object.keys(inputs).filter(file => file !== '<stdin>').map(file => file.replaceAll('\\', '/'));
    const allowed = entry === 'core' ? ['index.js'] : ['index.js', `${entry}/index.js`, 'whisper:svelte'];
    for (const file of files) if (!allowed.includes(file)) fail(`${entry} bundles ${file}`);
    const own = packages[entry] ?? entry;
    for (const { path, external } of Object.values(outputs)[0].imports) {
        if (external && path !== own && !path.startsWith(`${own}/`)) fail(`${entry} imports ${path}`);
    }
    const text = result.outputFiles[0].text;
    if (text.includes('dev-overlay')) fail(`${entry} carries the dev overlay into production`);
    // Only the Svelte adapter, made for standalone apps, may touch the page, storage or the browser's languages.
    if (entry !== 'svelte' && /(document|navigator|localStorage|fetch)/.test(text)) fail(`${entry} touches the browser`);
}

if (failed) process.exit(1);
