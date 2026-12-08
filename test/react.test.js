// svelte-whisper/react in real components, rendered by react-dom into happy-dom.
import './dom.js';
import { counted } from './counted.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWhisper } from '../index.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createElement: h, act, useMemo, useEffect, useReducer, memo, StrictMode } = await import('react');
const { createRoot } = await import('react-dom/client');
const { useWhisper } = await import('../react/index.js');

async function app() {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello', items: { one: '{count} item', other: '{count} items' } });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    await whisper.init({ warn: false });
    return whisper;
}

async function render(element) {
    const target = document.body.appendChild(document.createElement('main'));
    const root = createRoot(target);
    await act(() => root.render(element));
    return { target, unmount: () => act(() => root.unmount()) };
}

test('a component follows the locale and the dictionaries', async () => {
    const whisper = await app();
    let renders = 0;
    function Page() {
        const { t, locale } = useWhisper(whisper);
        renders++;
        return h('p', { lang: locale }, `${t('hello')} · ${t('items', { count: 2 })}`);
    }
    const { target, unmount } = await render(h(Page));
    const shown = () => `${target.querySelector('p').lang}: ${target.textContent}`;
    assert.equal(shown(), 'en: Hello · 2 items');

    await act(() => whisper.setLocale('fr'));
    assert.equal(shown(), 'fr: Bonjour · 2 items', 'text the locale lacks comes from the fallback');
    await act(() => whisper.addDictionary('fr', { items: { other: '{count} articles' } }));
    assert.equal(shown(), 'fr: Bonjour · 2 articles');
    assert.equal(renders, 3, 'one render per change');

    await act(() => whisper.addDictionary('ja', { hello: 'こんにちは' }));
    assert.equal(renders, 3, 'a dictionary that is not in use changes nothing');
    await unmount();
});

test('t is a new function after each change and the same one otherwise, so memoized work follows', async () => {
    const whisper = await app();
    const functions = new Set();
    const effects = [];
    let tick;
    const Title = memo(function Title({ t }) {
        return h('h1', null, t('hello'));
    });
    function Page() {
        const { t } = useWhisper(whisper);
        tick = useReducer(n => n + 1, 0)[1];
        functions.add(t);
        const loud = useMemo(() => t('hello').toUpperCase(), [t]);
        useEffect(() => { effects.push(t('hello')); }, [t]);
        return h('div', null, h(Title, { t }), h('p', null, loud));
    }
    const { target, unmount } = await render(h(Page));
    await act(() => tick());
    assert.equal(functions.size, 1, 'an unrelated render keeps t');
    await act(() => whisper.setLocale('fr'));
    assert.equal(target.textContent, 'BonjourBONJOUR', 'a memo component and a useMemo that depend on t update');
    assert.deepEqual(effects, ['Hello', 'Bonjour']);
    assert.equal(functions.size, 2);
    await unmount();
});

test('an unmounted component is let go', async () => {
    const whisper = await app();
    const subscriptions = counted(whisper);
    let renders = 0;
    function Page() {
        renders++;
        return h('p', null, useWhisper(whisper).t('hello'));
    }
    const { unmount } = await render(h(StrictMode, null, h(Page), h(Page)));
    // The adapter itself keeps one, to count the instance's changes; each mounted component adds one.
    assert.equal(subscriptions.live, 3);
    await unmount();
    assert.equal(subscriptions.live, 1);
    const before = renders;
    await act(() => whisper.setLocale('fr'));
    assert.equal(renders, before);
});

test('two instances on one page are followed separately', async () => {
    const host = await app();
    const editor = await app();
    const Text = ({ whisper }) => h('p', null, useWhisper(whisper).t('hello'));
    const { target, unmount } = await render(h('div', null, h(Text, { whisper: host }), h(Text, { whisper: editor })));
    await act(() => editor.setLocale('fr'));
    assert.deepEqual([...target.querySelectorAll('p')].map(p => p.textContent), ['Hello', 'Bonjour']);
    await unmount();
});
