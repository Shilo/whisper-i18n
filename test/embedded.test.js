// A host app and the editors it embeds: a Svelte app on the Svelte adapter, and editors written
// without a framework on instances of the core. They share locale ids and nothing else, and here they
// do not even share the core's code: the host's adapter and the editor each load a copy of their own,
// as two bundles would. The fixtures are in test/fixtures/embedded.
import { window } from './dom.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';

const { mount, unmount } = await import('svelte');
const { fresh, emit, storage, withGlobals, flushSync } = await import('./helpers.js');

const fixtures = new URL('./fixtures/embedded/', import.meta.url);
const settled = () => new Promise(resolve => setTimeout(resolve, 5));
let build = 0;

async function page() {
    const library = fresh();
    const host = await import(library);
    const editor = new URL(`editor.ts?page=${++build}`, fixtures).href;
    const code = compile(readFileSync(new URL('Host.svelte', fixtures), 'utf8'), { filename: 'Host.svelte', runes: true, generate: 'client' }).js.code
        .replace(/(['"])svelte-whisper\/svelte\1/g, JSON.stringify(library))
        .replace(/(['"])\.\/editor\.ts\1/g, JSON.stringify(editor));
    const Host = (await import(emit(`Host-${build}`, code))).default;
    host.addDictionary('en', { title: 'Host' });
    host.addDictionary('fr', { title: 'Hôte' });
    host.addDictionary('ja', { title: 'ホスト' });
    return { host, Host };
}

test('editors follow the language of their host, and the page stays the host\'s', async () => {
    const { host, Host } = await page();
    const saved = storage({ 'host.locale': 'fr' });
    const target = document.body.appendChild(document.createElement('main'));
    const editors = [];
    await withGlobals({ localStorage: saved, navigator: { languages: ['en'] } }, async () => {
        await host.init({ persistKey: 'host.locale' });
        const root = mount(Host, { target, props: { editors } });
        flushSync();
        await settled();

        const html = () => [document.documentElement.lang, document.documentElement.dir];
        const shows = id => {
            const section = target.querySelector(id);
            return [section.lang, section.dir, section.querySelector('h2').textContent, section.querySelector('p').textContent];
        };
        assert.equal(target.querySelector('h1').textContent, 'Hôte');
        assert.deepEqual(html(), ['fr', 'ltr']);
        assert.deepEqual(shows('#follows'), ['fr', 'ltr', 'Éditeur de pixels', '2 calques'], 'the host\'s stored language reaches the editor');
        assert.deepEqual(shows('#pinned'), ['ar', 'rtl', 'محرر البكسل', '2 layers'],
            'two editors on one page have a language each; what a catalog lacks comes from the editor\'s own fallback');

        // The host's picker switches the host, and the editor that follows it.
        const picker = target.querySelector('select');
        picker.value = 'en';
        picker.dispatchEvent(new window.Event('change', { bubbles: true }));
        flushSync();
        await settled();
        assert.equal(target.querySelector('h1').textContent, 'Host');
        assert.deepEqual(shows('#follows'), ['en', 'ltr', 'Pixel editor', '2 layers']);
        assert.deepEqual(shows('#pinned')[0], 'ar');

        // A language the editor has no catalog for: the host switches, the editor shows English.
        await host.setLocale('ja');
        flushSync();
        await settled();
        assert.equal(target.querySelector('h1').textContent, 'ホスト');
        assert.deepEqual(shows('#follows'), ['en', 'ltr', 'Pixel editor', '2 layers']);

        assert.deepEqual(html(), ['ja', 'ltr'], 'no editor wrote to <html>, not even the one in Arabic');
        assert.deepEqual(saved.data, { 'host.locale': 'ja' }, 'only the host stored a choice, under its own key');
        assert.equal(target.querySelectorAll('select').length, 1, 'the host\'s picker is the only one');
        assert.deepEqual(editors.map(editor => editor.whisper.getLocale()), ['en', 'ar']);
        assert.deepEqual(host.getLocales().sort(), ['en', 'fr', 'ja'], 'the host does not know the editor\'s locales');

        unmount(root);
        const [follows] = editors;
        await follows.whisper.setLocale('fr');
        assert.equal(target.querySelector('#follows'), null);
        assert.deepEqual(html(), ['ja', 'ltr'], 'an editor that outlives its element still leaves the page alone');
    });
    target.remove();
});

test('the same editor runs standalone, where the app that mounts it owns detection and storage', async () => {
    const { createEditor } = await import(new URL('editor.ts?standalone', fixtures).href);
    const saved = storage();
    const target = document.body.appendChild(document.createElement('main'));
    const before = document.documentElement.lang;

    // The app's policy, in the app: stored choice first, then the browser's languages.
    const languages = ['fr-CA', 'en'];
    const editor = createEditor(target, { locale: saved.getItem('editor.locale') || languages[0] });
    await settled();
    assert.equal(target.querySelector('h2').textContent, 'Éditeur de pixels');

    // Its picker: switch, then remember.
    if (await editor.setLocale('ar')) saved.setItem('editor.locale', 'ar');
    assert.deepEqual([target.lang, target.dir], ['ar', 'rtl']);
    assert.deepEqual(saved.data, { 'editor.locale': 'ar' });
    assert.equal(document.documentElement.lang, before);
    editor.destroy();
    target.remove();
});
