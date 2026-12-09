// The package as an app gets it: packed, installed into an empty project, and bundled from there.
// It proves what the source tree cannot: which files ship, that installing the package installs no
// framework, and that an app on the core alone bundles no adapter.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = join(import.meta.dirname, '..');
const run = (command, cwd) => execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let project, files;

before(() => {
    project = mkdtempSync(join(tmpdir(), 'whisper-package-'));
    const [{ filename, files: packed }] = JSON.parse(run(`npm pack --json --pack-destination "${project}"`, root));
    files = packed.map(file => file.path);
    writeFileSync(join(project, 'package.json'), JSON.stringify({ name: 'app', private: true, type: 'module' }));
    run(`npm install --no-audit --no-fund --ignore-scripts "./${filename}"`, project);
    copyFileSync(join(root, 'test/fixtures/embedded/editor.ts'), join(project, 'editor.ts'));
});

after(() => rmSync(project, { recursive: true, force: true }));

test('ships the core, the adapters and the tools, and nothing else', () => {
    const top = [...new Set(files.map(file => file.split('/')[0]))].sort();
    assert.deepEqual(top, [
        'LICENSE', 'README.md', 'bin', 'dev-overlay.js', 'index.d.ts', 'index.js', 'llms.txt',
        'angular', 'browser', 'lit', 'package.json', 'preact', 'react', 'skills', 'solid', 'svelte', 'vue',
    ].sort());
    for (const adapter of ['browser/index.js', 'svelte/index.svelte.js', 'react/index.js', 'preact/index.js', 'vue/index.js', 'solid/index.js', 'lit/index.js', 'angular/index.js']) {
        assert.ok(files.includes(adapter), adapter);
        assert.ok(files.includes(adapter.replace(/index\..*/, 'index.d.ts')), `types of ${adapter}`);
    }
});

test('names every framework an adapter imports as an optional peer', () => {
    const { peerDependencies, peerDependenciesMeta, dependencies } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
    // Lit's adapter imports nothing, so Lit is no peer.
    assert.deepEqual(Object.keys(peerDependencies), ['@angular/core', 'preact', 'react', 'solid-js', 'svelte', 'vue']);
    for (const name in peerDependencies) assert.equal(peerDependenciesMeta[name]?.optional, true, name);
    assert.equal(dependencies, undefined);
});

test('installing it installs no framework', () => {
    assert.deepEqual(readdirSync(join(project, 'node_modules')).filter(name => !name.startsWith('.')), ['whisper-i18n']);
});

test('every entry resolves to a file that is there', () => {
    const { exports } = JSON.parse(readFileSync(join(project, 'node_modules/whisper-i18n/package.json'), 'utf8'));
    for (const [entry, target] of Object.entries(exports)) {
        for (const file of typeof target === 'string' ? [target] : Object.values(target)) {
            assert.ok(existsSync(join(project, 'node_modules/whisper-i18n', file)), `${entry} → ${file}`);
        }
    }
});

test('an app without a framework bundles the core and nothing else, and runs', async () => {
    const outfile = join(project, 'editor.js');
    const result = await build({
        entryPoints: ['editor.ts'], absWorkingDir: project, outfile, bundle: true, format: 'esm', metafile: true, logLevel: 'silent',
    });
    assert.deepEqual(Object.keys(result.metafile.inputs).sort(), ['editor.ts', 'node_modules/whisper-i18n/index.js']);
    assert.deepEqual(result.metafile.outputs[Object.keys(result.metafile.outputs)[0]].imports, [], 'nothing is left to import');

    // The bundle in a page: an element is all it asks for.
    const element = () => ({
        children: [], lang: '', dir: '', textContent: '',
        appendChild(child) { this.children.push(child); return child; },
        replaceChildren() { this.children.length = 0; },
    });
    const saved = globalThis.document;
    globalThis.document = { createElement: element };
    try {
        const { createEditor } = await import(pathToFileURL(outfile).href);
        const target = element();
        const editor = createEditor(target, { locale: 'fr-CA', layers: 3 });
        await new Promise(resolve => setTimeout(resolve, 5));
        assert.deepEqual([target.lang, ...target.children.map(child => child.textContent)], ['fr', 'Éditeur de pixels', '3 calques']);
        editor.destroy();
    } finally {
        globalThis.document = saved;
    }
});

// npm pack keeps what npm publish then corrects and drops, such as a bin path that starts with "./": 3.0.0 shipped
// without its command that way. A dry run of the publish reports every such correction before it packs. Its exit
// status is not checked: once a version is on npm, the dry run of that version fails afterwards, by design.
test('npm publishes package.json as written, command included', () => {
    const { stderr } = spawnSync('npm publish --dry-run --ignore-scripts --tag dry-run', { cwd: root, encoding: 'utf8', shell: true });
    assert.match(stderr, /Tarball Contents/, stderr);
    assert.doesNotMatch(stderr, /auto-corrected|invalid/, stderr);
});
