// svelte-whisper/lit in real Lit elements, in happy-dom.
import { window } from './dom.js';
import { counted } from './counted.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWhisper } from '../index.js';

// What Lit needs of a browser beyond what the other suites do.
for (const name of ['customElements', 'ShadowRoot', 'Document', 'CSSStyleSheet', 'HTMLSlotElement']) {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: window[name] });
}
const { LitElement, html } = await import('lit');
const { WhisperController } = await import('../lit/index.js');

async function app() {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello', items: { one: '{count} item', other: '{count} items' } });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    await whisper.init({ warn: false });
    return whisper;
}

let elements = 0;
/** A new element class that follows `whisper`, registered under a name of its own. */
function element(whisper, render) {
    const name = `whisper-test-${++elements}`;
    class Page extends LitElement {
        i18n = new WhisperController(this, whisper);
        renders = 0;
        render() {
            this.renders++;
            return render(this.i18n);
        }
    }
    customElements.define(name, Page);
    return document.createElement(name);
}
const text = el => el.shadowRoot.textContent.replace(/\s+/g, ' ').trim();

test('an element follows the locale and the dictionaries', async () => {
    const whisper = await app();
    const el = element(whisper, i18n => html`<p lang=${i18n.locale}>${i18n.t('hello')} · ${i18n.t('items', { count: 2 })}</p>`);
    document.body.append(el);
    await el.updateComplete;
    const shown = () => `${el.shadowRoot.querySelector('p').lang}: ${text(el)}`;
    assert.equal(shown(), 'en: Hello · 2 items');

    await whisper.setLocale('fr');
    await el.updateComplete;
    assert.equal(shown(), 'fr: Bonjour · 2 items', 'text the locale lacks comes from the fallback');
    whisper.addDictionary('fr', { items: { other: '{count} articles' } });
    await el.updateComplete;
    assert.equal(shown(), 'fr: Bonjour · 2 articles');
    assert.equal(el.renders, 3, 'one render per change');

    whisper.addDictionary('ja', { hello: 'こんにちは' });
    await el.updateComplete;
    assert.equal(el.renders, 3, 'a dictionary that is not in use changes nothing');
    el.remove();
});

test('an element out of the document is let go, and catches up when it comes back', async () => {
    const whisper = await app();
    const subscriptions = counted(whisper);
    const el = element(whisper, i18n => html`<p>${i18n.t('hello')}</p>`);
    assert.equal(subscriptions.live, 0, 'nothing is held before the element is in a document');
    document.body.append(el);
    await el.updateComplete;
    assert.equal(subscriptions.live, 1);

    el.remove();
    assert.equal(subscriptions.live, 0);
    const before = el.renders;
    await whisper.setLocale('fr');
    await el.updateComplete;
    assert.equal(el.renders, before, 'no work for an element nobody sees');

    document.body.append(el);
    await el.updateComplete;
    assert.equal(text(el), 'Bonjour', 'the change it missed shows when it is back');
    assert.equal(subscriptions.live, 1);
    el.remove();
    assert.equal(subscriptions.live, 0);
});

test('t and locale work detached, and whisper.t in render is the same thing', async () => {
    const whisper = await app();
    const el = element(whisper, ({ t }) => html`<p>${t('hello')} ${whisper.t('hello')}</p>`);
    document.body.append(el);
    await el.updateComplete;
    await whisper.setLocale('fr');
    await el.updateComplete;
    assert.equal(text(el), 'Bonjour Bonjour');
    assert.equal(el.i18n.locale, 'fr');
    el.remove();
});

test('two instances on one page are followed separately', async () => {
    const host = await app();
    const editor = await app();
    const one = element(host, i18n => html`${i18n.t('hello')}`);
    const two = element(editor, i18n => html`${i18n.t('hello')}`);
    document.body.append(one, two);
    await editor.setLocale('fr');
    await Promise.all([one.updateComplete, two.updateComplete]);
    assert.deepEqual([text(one), text(two)], ['Hello', 'Bonjour']);
    assert.equal(one.renders, 1, 'the other instance is no business of this element');
    one.remove();
    two.remove();
});

test('any host of reactive controllers will do: the adapter imports nothing', () => {
    const source = readFileSync(new URL('../lit/index.js', import.meta.url), 'utf8');
    assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''), /\bimport\b|\brequire\b/);

    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello' });
    let updates = 0;
    const controllers = [];
    const host = { addController: controller => controllers.push(controller), requestUpdate: () => updates++ };
    const i18n = new WhisperController(host, whisper);
    assert.deepEqual(controllers, [i18n]);
    i18n.hostConnected();
    i18n.hostConnected();
    const connected = updates;
    whisper.addDictionary('en', { hello: 'Hi' });
    assert.equal(updates, connected + 1, 'connected twice, it still asks for one update per change');
    i18n.hostDisconnected();
    i18n.hostDisconnected();
    whisper.addDictionary('en', { hello: 'Hey' });
    assert.equal(updates, connected + 1);
});
