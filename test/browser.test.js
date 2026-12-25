// whisper-i18n/browser: the reader's languages, the remembered choice and <html lang>, for an instance of the core.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createWhisper } from '../index.js';
import { browser } from '../browser/index.js';
import { withGlobals, browser as languages, storage, deferred, captureConsole } from './helpers.js';

function app() {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello' });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    whisper.addDictionary('ar', { hello: 'مرحبا' });
    whisper.registerLoader('ja', async () => ({ hello: 'こんにちは' }));
    return whisper;
}

const page = () => ({ documentElement: { lang: '', dir: '' } });

describe('browser()', () => {
    test('starts with the stored choice, then the browser, then initial, then the fallback', async () => {
        await withGlobals({ navigator: languages('ja-JP'), localStorage: storage({ key: 'fr' }), document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper, { persistKey: 'key' });
            await language.init({ initial: 'en' });
            assert.equal(whisper.getLocale(), 'fr');
            assert.equal(language.getChoice(), 'fr');
        });
        await withGlobals({ navigator: languages('ja-JP'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper, { persistKey: 'key' });
            await language.init({ initial: 'fr' });
            assert.equal(whisper.getLocale(), 'ja');
            assert.equal(language.getChoice(), undefined);
            assert.equal(language.detectLocale(), 'ja');
            assert.deepEqual(localStorage.data, {}, 'a detected language is not a choice');
        });
        await withGlobals({ navigator: languages('xx'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            await browser(whisper).init({ initial: 'fr' });
            assert.equal(whisper.getLocale(), 'fr');
            const other = app();
            await browser(other).init({ detect: false });
            assert.equal(other.getLocale(), 'en');
        });
    });

    test('keeps <html lang> and dir in step, or another element, or none', async () => {
        await withGlobals({ navigator: languages('fr'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper);
            await language.init();
            assert.deepEqual(document.documentElement, { lang: 'fr', dir: 'ltr' });
            await language.setLocale('ar');
            assert.deepEqual(document.documentElement, { lang: 'ar', dir: 'rtl' });
            await whisper.setLocale('en'); // the instance's own setLocale: followed, not remembered
            assert.deepEqual(document.documentElement, { lang: 'en', dir: 'ltr' });
            assert.equal(language.getChoice(), 'ar');

            const element = { lang: '', dir: '' };
            const own = app();
            await browser(own, { root: element }).init();
            assert.deepEqual(element, { lang: 'fr', dir: 'ltr' });

            const before = { ...document.documentElement };
            await browser(app(), { root: null }).init({ initial: 'ar', detect: false });
            assert.deepEqual(document.documentElement, before);
        });
    });

    test('remembers a choice once it is the active locale, and only then', async () => {
        await withGlobals({ navigator: languages('en'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            const gate = deferred();
            whisper.registerLoader('de', () => gate.promise);
            whisper.registerLoader('xx', async () => { throw new Error('offline'); });
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();

            const seen = [];
            whisper.subscribe(() => seen.push(language.getChoice()));
            assert.equal(await language.setLocale('fr'), true);
            assert.deepEqual(seen, ['fr'], 'the choice is current when the app hears of the change');
            assert.equal(localStorage.data.key, 'fr');

            const slow = language.setLocale('de');
            assert.equal(language.getChoice(), 'fr');
            assert.equal(localStorage.data.key, 'fr');
            gate.resolve({ hello: 'Hallo' });
            assert.equal(await slow, true);
            assert.equal(language.getChoice(), 'de');
            assert.equal(localStorage.data.key, 'de');

            let failed;
            await captureConsole('error', async () => { failed = await language.setLocale('xx'); });
            assert.equal(failed, false);
            assert.equal(language.getChoice(), 'de');
            assert.equal(localStorage.data.key, 'de');

            await language.setLocale('de'); // already active
            assert.equal(language.getChoice(), 'de');
        });
    });

    test('choosing the language that is already shown tells the app, once', async () => {
        await withGlobals({ navigator: languages('ja-JP'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();
            const seen = [];
            whisper.subscribe(() => seen.push(language.getChoice()));
            assert.equal(await language.setLocale('ja'), true); // detected, and now chosen
            assert.deepEqual(seen, ['ja'], 'a picker that shows "Automatic" hears that it no longer is');
            assert.equal(localStorage.data.key, 'ja');
            await language.setLocale('ja');
            assert.deepEqual(seen, ['ja'], 'the same choice again is no news');
            language.resetLocale();
            await language.init();
            language.setLocale('ja'); // no await
            assert.equal(localStorage.data.key, 'ja', 'stored at once');
        });
    });

    test('a choice that failed or was overtaken is given up', async () => {
        await withGlobals({ navigator: languages('en'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            const gate = deferred();
            let fail = true;
            whisper.registerLoader('de', () => gate.promise);
            whisper.registerLoader('es', async () => { if (fail) throw new Error('offline'); return { hello: 'Hola' }; });
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();

            const slow = language.setLocale('de');
            await whisper.setLocale('fr');
            gate.resolve({ hello: 'Hallo' });
            assert.equal(await slow, undefined);
            await whisper.setLocale('de'); // the instance's own: followed, not remembered
            assert.equal(language.getChoice(), undefined);
            assert.deepEqual(localStorage.data, {});

            await captureConsole('error', () => language.setLocale('es'));
            fail = false;
            await whisper.setLocale('es');
            assert.equal(whisper.getLocale(), 'es');
            assert.equal(language.getChoice(), undefined);
            assert.deepEqual(localStorage.data, {});
        });
    });

    test('a stored choice that cannot be shown is no choice, and stays stored for a visit that can', async () => {
        await withGlobals({ navigator: languages('ja-JP'), localStorage: storage({ key: 'xx' }), document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();
            assert.equal(whisper.getLocale(), 'ja');
            assert.equal(language.getChoice(), undefined);
            assert.equal(localStorage.data.key, 'xx');
        });
    });

    test('lang and dir are written when the locale changes, not with every dictionary', async () => {
        await withGlobals({ navigator: languages('fr'), localStorage: storage() }, async () => {
            let writes = 0;
            const element = { set lang(value) { writes++; }, set dir(value) { writes++; } };
            const whisper = app();
            await browser(whisper, { root: element }).init();
            assert.equal(writes, 2);
            whisper.addDictionary('fr', { more: 'Encore' });
            assert.equal(writes, 2);
            await whisper.setLocale('ar');
            assert.equal(writes, 4);
        });
    });

    test('a switch that a newer one overtakes resolves undefined and is not remembered', async () => {
        await withGlobals({ navigator: languages('en'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            const gate = deferred();
            whisper.registerLoader('de', () => gate.promise);
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();
            const slow = language.setLocale('de');
            assert.equal(await language.setLocale('fr'), true);
            gate.resolve({ hello: 'Hallo' });
            assert.equal(await slow, undefined);
            assert.equal(whisper.getLocale(), 'fr');
            assert.equal(localStorage.data.key, 'fr');
        });
    });

    test('resetLocale forgets the choice and follows the browser again', async () => {
        await withGlobals({ navigator: languages('ja-JP'), localStorage: storage({ key: 'fr' }), document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();
            let told = 0;
            whisper.subscribe(() => told++);
            await language.resetLocale();
            assert.equal(whisper.getLocale(), 'ja');
            assert.equal(language.getChoice(), undefined);
            assert.deepEqual(localStorage.data, {});
            assert.ok(told, 'the app hears of it');
        });
    });

    test('resetLocale keeps the language on the page when neither the detected one nor the fallback can be loaded', async () => {
        await withGlobals({ navigator: languages('ja-JP'), localStorage: storage({ key: 'fr' }), document: page() }, async () => {
            const whisper = createWhisper();
            whisper.registerLoader('fr', async () => ({ hello: 'Bonjour' }));
            for (const id of ['ja', 'en']) whisper.registerLoader(id, async () => { throw new Error('offline'); });
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();
            await captureConsole('error', () => language.resetLocale());
            assert.deepEqual([whisper.getLocale(), whisper.t('hello'), document.documentElement.lang], ['fr', 'Bonjour', 'fr']);
            assert.equal(language.getChoice(), undefined);
            assert.deepEqual(localStorage.data, {});
        });
    });

    test('without persistKey the choice lasts for the visit and nothing is stored', async () => {
        await withGlobals({ navigator: languages('en'), localStorage: storage(), document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper);
            await language.init();
            await language.setLocale('fr');
            assert.equal(language.getChoice(), 'fr');
            assert.deepEqual(localStorage.data, {});
        });
    });

    test('storage that throws, and a page with no navigator or document, are no error', async () => {
        const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
        await withGlobals({ navigator: languages('fr'), localStorage: broken, document: page() }, async () => {
            const whisper = app();
            const language = browser(whisper, { persistKey: 'key' });
            await language.init();
            assert.equal(whisper.getLocale(), 'fr');
            assert.equal(await language.setLocale('en'), true);
            assert.equal(language.getChoice(), 'en');
            await language.resetLocale();
            assert.equal(whisper.getLocale(), 'fr');
        });
        await withGlobals({ navigator: undefined, localStorage: undefined, document: undefined }, async () => {
            const whisper = app();
            const language = browser(whisper, { persistKey: 'key' });
            await language.init({ initial: 'fr' });
            assert.equal(whisper.getLocale(), 'fr');
            assert.equal(language.detectLocale(), '');
        });
    });

    test('with one loader for every locale, `locales` names what can be detected', async () => {
        await withGlobals({ navigator: languages('de-AT', 'fr'), localStorage: storage(), document: page() }, async () => {
            const whisper = createWhisper();
            const asked = [];
            whisper.registerLoader(async id => (asked.push(id), { hello: id }));
            const language = browser(whisper, { locales: ['en', 'de', 'fr'] });
            await language.init();
            assert.equal(whisper.getLocale(), 'de');
            assert.deepEqual(asked, ['de']);
        });
    });
});

describe('browser() choice, as the Svelte entry has it', () => {
    test('a stored choice is no choice until it is shown', async () => {
        await withGlobals({ navigator: languages('en'), localStorage: storage({ key: 'xx' }), document: page() }, async () => {
            const whisper = app();
            whisper.registerLoader('xx', async () => { throw new Error('gone'); });
            const language = browser(whisper, { persistKey: 'key' });
            const seen = [];
            whisper.subscribe(() => seen.push(language.getChoice()));
            await captureConsole('error', () => language.init());
            assert.equal(whisper.getLocale(), 'en');
            assert.deepEqual([...new Set(seen)], [undefined], 'the app never saw "xx" as the choice');
        });
    });

    test('choosing the language shown while its file is missing leaves it loadable', async () => {
        await withGlobals({ navigator: languages('en'), localStorage: storage(), document: page() }, async () => {
            const whisper = createWhisper();
            let online = false;
            whisper.registerLoader(async () => { if (!online) throw new Error('offline'); return { hello: 'Hello' }; });
            const language = browser(whisper, { persistKey: 'key' });
            await captureConsole('error', () => language.init({ detect: false }));
            assert.equal(whisper.getLocale(), 'en');

            let result;
            await captureConsole('error', async () => { result = await language.setLocale('en'); });
            assert.equal(result, false);

            online = true;
            assert.equal(await language.setLocale('en'), true, 'not taken as loaded by an empty dictionary');
            assert.equal(whisper.t('hello'), 'Hello');
            assert.equal(language.getChoice(), 'en');
        });
    });
});
