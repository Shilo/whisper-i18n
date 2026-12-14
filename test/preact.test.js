// whisper-i18n/preact in real components, rendered by Preact into happy-dom; and whisper-i18n/react
// in a Preact app that stands preact/compat in for React.
import './dom.js';
import { counted } from './counted.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWhisper } from '../index.js';

const { h, render: mount } = await import('preact');
const { useMemo, useEffect, useReducer } = await import('preact/hooks');
const { act } = await import('preact/test-utils');
const { useWhisper } = await import('../preact/index.js');

async function app() {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello', items: { one: '{count} item', other: '{count} items' } });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    await whisper.init({ warn: false });
    return whisper;
}

async function render(element) {
    const target = document.body.appendChild(document.createElement('main'));
    await act(() => mount(element, target));
    return { target, unmount: () => act(() => mount(null, target)) };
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
    function Page() {
        const { t } = useWhisper(whisper);
        tick = useReducer(n => n + 1, 0)[1];
        functions.add(t);
        const loud = useMemo(() => t('hello').toUpperCase(), [t]);
        useEffect(() => { effects.push(t('hello')); }, [t]);
        return h('p', null, loud);
    }
    const { target, unmount } = await render(h(Page));
    await act(() => tick());
    assert.equal(functions.size, 1, 'an unrelated render keeps t');
    await act(() => whisper.setLocale('fr'));
    assert.equal(target.textContent, 'BONJOUR');
    assert.deepEqual(effects, ['Hello', 'Bonjour']);
    assert.equal(functions.size, 2);
    await unmount();
});

test('a change between a render and its effect is not missed', async () => {
    const whisper = await app();
    function Page() {
        const { t } = useWhisper(whisper);
        return h('p', null, t('hello'));
    }
    // A sibling that changes the language while the tree is still being rendered, before any effect ran.
    function Hasty() {
        whisper.addDictionary('en', { hello: 'Hello again' });
        return null;
    }
    const { target, unmount } = await render(h('div', null, h(Page), h(Hasty)));
    assert.equal(target.textContent, 'Hello again');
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
    const { unmount } = await render(h('div', null, h(Page), h(Page)));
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

test('the adapter imports preact/hooks only, so an app without preact/compat does not start shipping it', () => {
    const source = readFileSync(new URL('../preact/index.js', import.meta.url), 'utf8');
    assert.deepEqual([...source.matchAll(/from '([^']+)'/g)].map(match => match[1]), ['preact/hooks']);
});

test('whisper-i18n/react works in a Preact app that stands preact/compat in for React', async t => {
    // What a bundler alias (react → preact/compat) does: the React adapter's two hooks, from Preact.
    const compat = await import('preact/compat');
    if (!compat.useSyncExternalStore) return t.skip('this Preact has no useSyncExternalStore: use whisper-i18n/preact');
    const source = readFileSync(new URL('../react/index.js', import.meta.url), 'utf8');
    assert.match(source, /^import \{ useMemo, useSyncExternalStore \} from 'react';$/m);
    const aliased = source.replace(/^import .* from 'react';$/m, 'const { useMemo, useSyncExternalStore } = compat;');
    const { useWhisper: useReact } = new Function('compat', `${aliased.replace(/^export /m, '')}; return { useWhisper };`)(compat);

    const whisper = await app();
    const Page = () => {
        const { t, locale } = useReact(whisper);
        return h('p', { lang: locale }, t('hello'));
    };
    const { target, unmount } = await render(h(Page));
    await act(() => whisper.setLocale('fr'));
    assert.equal(target.innerHTML, '<p lang="fr">Bonjour</p>');
    await unmount();
});

test('a component given another instance follows it, also when it changes before the effect', async () => {
    const host = await app();
    const editor = await app();
    let current = host;
    const Text = () => h('p', null, useWhisper(current).t('hello'));
    // Changes the instance being shown while the tree renders, before any effect ran.
    const Hasty = () => { if (current === editor) editor.addDictionary('en', { hello: 'Hello, editor' }); return null; };
    let rerender;
    function Page() {
        rerender = useReducer(n => n + 1, 0)[1];
        return h('div', null, h(Text), h(Hasty));
    }
    const { target, unmount } = await render(h(Page));
    await act(() => host.addDictionary('en', { hello: 'Hello, host' }));
    assert.equal(target.textContent, 'Hello, host');
    current = editor;
    await act(() => rerender());
    assert.equal(target.textContent, 'Hello, editor');
    await unmount();
});
