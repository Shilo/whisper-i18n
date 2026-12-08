// svelte-whisper/vue in a real app, rendered into happy-dom, and in effect scopes.
import './dom.js';
import { counted } from './counted.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWhisper } from '../index.js';

const { createApp, h, computed, watchEffect, effectScope, nextTick } = await import('vue');
const { useWhisper } = await import('../vue/index.js');

async function app() {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello', items: { one: '{count} item', other: '{count} items' } });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    await whisper.init({ warn: false });
    return whisper;
}

test('a component follows the locale and the dictionaries, and lets go when it unmounts', async () => {
    const whisper = await app();
    const subscriptions = counted(whisper);
    let renders = 0;
    const Page = {
        setup() {
            const { t, locale } = useWhisper(whisper);
            const loud = computed(() => t('hello').toUpperCase());
            return () => (renders++, h('p', { lang: locale.value }, `${t('hello')} · ${t('items', { count: 2 })} · ${loud.value}`));
        },
    };
    const target = document.body.appendChild(document.createElement('main'));
    const mounted = createApp(Page);
    mounted.mount(target);
    const shown = () => `${target.querySelector('p').lang}: ${target.textContent}`;
    assert.equal(shown(), 'en: Hello · 2 items · HELLO');
    assert.equal(subscriptions.live, 1);

    await whisper.setLocale('fr');
    await nextTick();
    assert.equal(shown(), 'fr: Bonjour · 2 items · BONJOUR', 'text the locale lacks comes from the fallback');
    whisper.addDictionary('fr', { items: { other: '{count} articles' } });
    await nextTick();
    assert.equal(shown(), 'fr: Bonjour · 2 articles · BONJOUR');
    assert.equal(renders, 3, 'one render per change');
    whisper.addDictionary('ja', { hello: 'こんにちは' });
    await nextTick();
    assert.equal(renders, 3, 'a dictionary that is not in use changes nothing');

    mounted.unmount();
    assert.equal(subscriptions.live, 0);
});

test('watchers follow, and a scope that stops lets go', async () => {
    const whisper = await app();
    const subscriptions = counted(whisper);
    const seen = [];
    const scope = effectScope();
    scope.run(() => {
        const { t, locale } = useWhisper(whisper);
        watchEffect(() => { seen.push(`${locale.value} ${t('hello')}`); });
    });
    await whisper.setLocale('fr');
    await nextTick();
    scope.stop();
    await whisper.setLocale('en');
    await nextTick();
    assert.deepEqual(seen, ['en Hello', 'fr Bonjour']);
    assert.equal(subscriptions.live, 0);
});

test('used once in a module, outside any scope, it serves the whole app', async () => {
    const whisper = await app();
    const { t, locale } = useWhisper(whisper);
    const title = computed(() => `${locale.value} ${t('hello')}`);
    assert.equal(title.value, 'en Hello');
    await whisper.setLocale('fr');
    assert.equal(title.value, 'fr Bonjour');
});

test('two instances on one page are followed separately', async () => {
    const host = await app();
    const editor = await app();
    const one = useWhisper(host);
    const two = useWhisper(editor);
    const text = computed(() => `${one.t('hello')} ${two.t('hello')}`);
    await editor.setLocale('fr');
    assert.equal(text.value, 'Hello Bonjour');
});
