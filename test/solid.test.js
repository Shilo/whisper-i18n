// svelte-whisper/solid in real reactive roots. Solid's client build is the one with reactivity,
// which `npm test` selects with --conditions=browser.
import { counted } from './counted.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as solid from 'solid-js';
import { createWhisper } from '../index.js';
import { useWhisper } from '../solid/index.js';

const { createRoot, createMemo } = solid;
// Solid 2 defers effects until flush() and splits them in two; Solid 1 runs one function at once.
const flush = solid.flush || (() => { });
const effect = (compute, run) => solid.flush ? solid.createEffect(compute, run) : solid.createEffect(() => run(compute()));

async function app() {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello', items: { one: '{count} item', other: '{count} items' } });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    await whisper.init({ warn: false });
    return whisper;
}

test('effects and memos follow the locale and the dictionaries, and a disposed root lets go', async () => {
    const whisper = await app();
    const subscriptions = counted(whisper);
    const seen = [];
    const dispose = createRoot(dispose => {
        const { t, locale } = useWhisper(whisper);
        const loud = createMemo(() => t('hello').toUpperCase());
        effect(() => `${locale()}: ${t('hello')} · ${t('items', { count: 2 })} · ${loud()}`, text => { seen.push(text); });
        return dispose;
    });
    flush();
    assert.equal(subscriptions.live, 1);
    await whisper.setLocale('fr');
    flush();
    whisper.addDictionary('fr', { items: { other: '{count} articles' } });
    flush();
    whisper.addDictionary('ja', { hello: 'こんにちは' }); // not in use
    flush();
    dispose();
    assert.equal(subscriptions.live, 0);
    await whisper.setLocale('en');
    flush();
    assert.deepEqual(seen, [
        'en: Hello · 2 items · HELLO',
        'fr: Bonjour · 2 items · BONJOUR',
        'fr: Bonjour · 2 articles · BONJOUR',
    ]);
});

test('a change made inside a component or a computation is allowed in Solid\'s development build', () => {
    // The development build is the one that checks, and a process loads one build: the fixture runs in its own.
    const fixture = new URL('./fixtures/solid-owned-write.js', import.meta.url);
    const result = spawnSync(process.execPath, ['--conditions=browser', '--conditions=development', fixture.pathname.slice(process.platform === 'win32' ? 1 : 0)], { encoding: 'utf8' });
    assert.equal(result.stdout.trim(), 'en Hello → fr Bonjour → fr Salut', result.stderr);
});

test('used once in a module, outside any root, it serves the whole app', async () => {
    const whisper = await app();
    const { t, locale } = useWhisper(whisper);
    assert.equal(`${locale()} ${t('hello')}`, 'en Hello');
    await whisper.setLocale('fr');
    assert.equal(`${locale()} ${t('hello')}`, 'fr Bonjour');
});

test('two instances on one page are followed separately', async () => {
    const host = await app();
    const editor = await app();
    const seen = [];
    const dispose = createRoot(dispose => {
        const one = useWhisper(host);
        const two = useWhisper(editor);
        effect(() => `${one.t('hello')} ${two.t('hello')}`, text => { seen.push(text); });
        return dispose;
    });
    flush();
    await editor.setLocale('fr');
    flush();
    dispose();
    assert.deepEqual(seen, ['Hello Hello', 'Hello Bonjour']);
});
