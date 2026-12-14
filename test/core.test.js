// The core on its own: instances created with createWhisper(), with no framework and no browser.
// What an instance shares with the Svelte adapter (messages, plurals, loading, races) is tested in
// depth through the adapter in svelte.test.js; this file covers the core's own contract.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    createWhisper, formatNumber, formatPercent, formatDate, localeName, matchLocale, localeDir, intl,
} from '../index.js';
import { withGlobals, deferred, captureConsole } from './helpers.js';

/** An instance with English active. */
async function english(dict = {}, options = {}) {
    const w = createWhisper();
    w.addDictionary('en', dict);
    await w.init({ warn: false, ...options });
    return w;
}

// Separators and spaces vary with the ICU version.
const plain = text => text.replace(/\s/g, ' ');

const tick = () => new Promise(done => setTimeout(done));

describe('an instance', () => {
    test('translates, interpolates and pluralizes', async () => {
        const w = await english({
            nav: { home: 'Home' },
            hello: 'Hello {name}',
            items: { one: '{count} item', other: '{count} items' },
        });
        assert.equal(w.t('nav.home'), 'Home');
        assert.equal(w.t('hello', { name: 'Ada' }), 'Hello Ada');
        assert.equal(w.t('items', { count: 1 }), '1 item');
        assert.equal(w.t('items', { count: 3 }), '3 items');
        assert.equal(w.t('nope'), 'nope');
    });

    test('a brace of the text itself does not take the next placeholder with it', async () => {
        const w = await english({
            use: 'Use { and {name}',
            css: 'a { color: {color} }',
            set: '{ {name} }',
            two: '{a} { {b}',
            open: 'Hello {name',
        });
        assert.equal(w.t('use', { name: 'Ada' }), 'Use { and Ada');
        assert.equal(w.t('css', { color: 'red' }), 'a { color: red }');
        assert.equal(w.t('set', { name: 'Ada' }), '{ Ada }');
        assert.equal(w.t('two', { a: 1, b: 2 }), '1 { 2');
        assert.equal(w.t('open', { name: 'Ada' }), 'Hello {name');
    });

    test('has() tells whether there is a message, and reports and fetches nothing', async () => {
        const w = createWhisper();
        let asked = 0;
        w.registerLoader('en', async () => (asked++, { late: 'Late' }));
        w.addDictionary('fr', { bonjour: 'Bonjour', items: { one: '{count} article', other: '{count} articles' }, nav: { home: 'Accueil' } });
        const reported = [];
        await w.init({ initial: 'fr', fallback: 'en', onMissing: entry => reported.push(entry.key) });
        assert.equal(w.has('bonjour'), true);
        assert.equal(w.has('nav.home'), true);
        assert.equal(w.has('items'), true, 'a plural group is a message');
        assert.equal(w.has('nav'), false, 'a group of messages is not');
        assert.equal(w.has('late'), false);
        assert.equal(w.has('constructor'), false);
        assert.deepEqual(reported, []);
        assert.equal(asked, 0);
        await w.loadLocale('en');
        assert.equal(w.has('late'), true, 'the fallback counts');
    });

    test('intl() builds any Intl object once per locale and options', () => {
        const list = intl('ListFormat', { type: 'conjunction' }, 'en');
        assert.equal(list.format(['a', 'b', 'c']), 'a, b, and c');
        assert.equal(intl('ListFormat', { type: 'conjunction' }, 'en'), list);
        assert.notEqual(intl('ListFormat', { type: 'disjunction' }, 'en'), list);
        assert.equal(intl('PluralRules', { type: 'ordinal' }, 'en').select(2), 'two');
        assert.equal(intl('PluralRules').select(1), new Intl.PluralRules().select(1));
        assert.equal(intl('ListFormat', undefined, 'not a tag').format(['a']), 'a');
    });

    test('a fallback that could not be fetched is asked for again after the next change of locale', async () => {
        const w = createWhisper();
        let calls = 0;
        w.registerLoader('en', async () => { if (++calls === 1) throw new Error('offline'); return { hi: 'Hi' }; });
        w.addDictionary('fr', {});
        w.addDictionary('de', {});
        await w.init({ initial: 'fr', fallback: 'en', warn: false });
        await captureConsole('error', async () => { w.t('hi'); await tick(); });
        assert.equal(w.t('hi'), 'hi');
        assert.equal(calls, 1, 'not asked for on every call');
        await w.setLocale('de');
        w.t('hi');
        await tick();
        assert.equal(calls, 2);
        assert.equal(w.t('hi'), 'Hi');
    });

    test('has no locale until one is chosen, and uses the default fallback meanwhile', () => {
        const w = createWhisper();
        assert.equal(w.getLocale(), '');
        assert.equal(w.t('hello'), 'hello');
        w.addDictionary('en', { hello: 'Hello' });
        assert.equal(w.t('hello'), 'Hello');
        assert.equal(w.getLocale(), '');
    });

    test('its functions work detached from it', async () => {
        const { t, addDictionary, init, setLocale, getLocale } = createWhisper();
        addDictionary('en', { hello: 'Hello' });
        addDictionary('fr', { hello: 'Bonjour' });
        await init();
        await setLocale('fr');
        assert.equal(`${getLocale()} ${t('hello')}`, 'fr Bonjour');
    });

    test('switching to a locale already in memory is synchronous', async () => {
        const w = await english({ hello: 'Hello' });
        w.addDictionary('fr', { hello: 'Bonjour' });
        const done = w.setLocale('fr');
        assert.equal(w.getLocale(), 'fr');
        assert.equal(w.t('hello'), 'Bonjour');
        assert.equal(await done, true);
    });
});

describe('two instances', () => {
    test('share no locale, dictionary, loader or report', async () => {
        const host = createWhisper();
        const editor = createWhisper();
        const seen = [];
        host.addDictionary('en', { title: 'Host', only: 'Only the host' });
        host.addDictionary('fr', { title: 'Hôte' });
        editor.addDictionary('en', { title: 'Editor' });
        editor.registerLoader('ja', async () => ({ title: 'エディター' }));
        await host.init({ warn: false });
        await editor.init({ warn: false, onMissing: entry => seen.push(entry) });

        assert.equal(await host.setLocale('fr'), true);
        assert.deepEqual([host.getLocale(), editor.getLocale()], ['fr', 'en']);
        assert.deepEqual([host.t('title'), editor.t('title')], ['Hôte', 'Editor']);
        assert.equal(editor.t('only'), 'only');
        assert.deepEqual(seen, [{ locale: 'en', key: 'only' }]);
        assert.deepEqual({ ...host.missing }, {}, 'one instance does not report for the other');

        assert.equal(await host.setLocale('ja'), false, 'a loader registered on one is unknown to the other');
        assert.equal(await editor.setLocale('ja'), true);
        assert.deepEqual([host.getLocale(), editor.getLocale()], ['fr', 'ja']);
        assert.deepEqual([host.getLocales().sort(), editor.getLocales().sort()], [['en', 'fr'], ['en', 'ja']]);
    });

    test('each calls only its own subscribers', async () => {
        const one = await english();
        const two = await english();
        one.addDictionary('fr', {});
        two.addDictionary('fr', {});
        const calls = [];
        one.subscribe(() => calls.push('one'));
        two.subscribe(() => calls.push('two'));
        await two.setLocale('fr');
        assert.deepEqual(calls, ['two']);
    });

    test('may be given the same dictionary object and the same loader', async () => {
        const en = { greeting: { hello: 'Hello' } };
        let loads = 0;
        const loader = async () => (loads++, { greeting: { hello: 'Bonjour' } });
        const one = createWhisper();
        const two = createWhisper();
        for (const w of [one, two]) {
            w.addDictionary('en', en);
            w.registerLoader('fr', loader);
            await w.init({ warn: false });
        }
        one.addDictionary('en', { greeting: { hello: 'Hi' } });
        await one.setLocale('fr');
        assert.deepEqual(en, { greeting: { hello: 'Hello' } }, 'the object that was passed in is never written to');
        assert.deepEqual([one.t('greeting.hello'), two.t('greeting.hello')], ['Bonjour', 'Hello']);
        await two.setLocale('fr');
        assert.equal(loads, 2, 'each instance loads for itself');
    });
});

describe('the app owns the page', () => {
    test('the core reads and writes nothing in the browser', async () => {
        const touched = [];
        const trap = name => new Proxy({}, {
            get: (_, property) => { touched.push(`${name}.${String(property)}`); },
            set: (_, property) => { touched.push(`${name}.${String(property)}=`); return true; },
        });
        await withGlobals({
            document: trap('document'), localStorage: trap('localStorage'), sessionStorage: trap('sessionStorage'),
            navigator: trap('navigator'), fetch: () => { touched.push('fetch'); },
        }, async () => {
            const w = createWhisper();
            w.addDictionary('en', { hello: 'Hello' });
            w.addDictionary('ar', { hello: 'مرحبا' });
            await w.init({ initial: 'ar', warn: false });
            assert.equal(w.t('hello'), 'مرحبا');
            assert.equal(await w.setLocale('en'), true);
            assert.equal(await w.setLocale('xx'), false, 'a locale nobody registered is not fetched from anywhere');
            w.t('nope');
            matchLocale(['ar-EG'], w.getLocales());
            localeDir('ar');
        });
        assert.deepEqual(touched, []);
    });

    test('the source names no framework and no browser object', () => {
        const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''); // comments may mention them
        assert.doesNotMatch(source, /\b(document|window|navigator|localStorage|sessionStorage|fetch|globalThis)\b/);
        assert.doesNotMatch(source, /\$state|\$derived|\$effect|\bimport\b|\brequire\b|import\.meta/);
    });
});

describe('subscribe', () => {
    test('calls back after a change, never at once, and stops when asked', async () => {
        const w = await english({ hello: 'Hello' });
        w.addDictionary('fr', { hello: 'Bonjour' });
        const seen = [];
        const stop = w.subscribe(() => seen.push(`${w.getLocale()} ${w.t('hello')}`));
        assert.deepEqual(seen, []);
        await w.setLocale('fr');
        await w.setLocale('fr');
        assert.deepEqual(seen, ['fr Bonjour'], 'once per change; choosing the active locale again is no change');
        stop();
        await w.setLocale('en');
        assert.deepEqual(seen, ['fr Bonjour']);
    });

    test('one function subscribed twice is two subscriptions', async () => {
        const w = await english();
        w.addDictionary('fr', {});
        let calls = 0;
        const run = () => calls++;
        const first = w.subscribe(run);
        w.subscribe(run);
        first();
        first(); // stopping twice stops once
        await w.setLocale('fr');
        assert.equal(calls, 1);
    });

    test('a dictionary change calls back for the active and the fallback locale only', async () => {
        const w = await english();
        w.addDictionary('fr', {});
        await w.setLocale('fr');
        let calls = 0;
        w.subscribe(() => calls++);
        w.addDictionary('fr', { a: 'A' });
        w.addDictionary('en', { b: 'B' });
        w.addDictionary('ja', { c: 'C' });
        assert.equal(calls, 2);
    });

    test('a switch that fails changes nothing and calls nobody', async () => {
        const w = await english();
        w.registerLoader('fr', async () => { throw new Error('offline'); });
        let calls = 0;
        w.subscribe(() => calls++);
        await captureConsole('error', async () => {
            assert.equal(await w.setLocale('fr'), false);
        });
        assert.equal(calls, 0);
        assert.equal(w.getLocale(), 'en');
    });

    test('a subscriber added during a change waits for the next one, and one may replace itself', async () => {
        const w = await english();
        w.addDictionary('fr', {});
        const calls = [];
        // The plain-JavaScript way to follow the language: build the view again, which subscribes again.
        let stop = w.subscribe(function rebuild() {
            calls.push('rebuilt');
            stop();
            stop = w.subscribe(rebuild);
        });
        w.subscribe(() => { w.subscribe(() => calls.push('late')); });
        await w.setLocale('fr');
        assert.deepEqual(calls, ['rebuilt'], 'once, and the late subscriber has not run');
        await w.setLocale('en');
        assert.deepEqual(calls, ['rebuilt', 'rebuilt', 'late']);
    });

    test('a subscriber that throws does not keep the change from the others', async () => {
        const w = await english();
        w.addDictionary('fr', {});
        const seen = [];
        w.subscribe(() => { throw new Error('app bug'); });
        w.subscribe(() => seen.push(w.getLocale())); // an adapter, subscribed after the app's faulty code
        const errors = await captureConsole('error', async () => {
            assert.equal(await w.setLocale('fr'), true);
        });
        assert.deepEqual(seen, ['fr']);
        assert.match(String(errors[0]), /app bug/);
    });

    test('a load that lands after the last subscriber left is harmless', async () => {
        const w = await english({ hello: 'Hello' });
        const file = deferred();
        w.registerLoader('fr', () => file.promise);
        let calls = 0;
        const stop = w.subscribe(() => calls++);
        const switching = w.setLocale('fr');
        stop(); // the editor that owned the instance is gone
        file.resolve({ hello: 'Bonjour' });
        assert.equal(await switching, true);
        assert.equal(calls, 0);
    });
});

describe('init', () => {
    const app = () => {
        const w = createWhisper();
        for (const id of ['en', 'fr', 'ja']) w.addDictionary(id, { id });
        return w;
    };

    test('takes one starting locale, or several in order of preference', async () => {
        const one = app();
        await one.init({ initial: 'ja', warn: false });
        assert.equal(one.getLocale(), 'ja');

        const several = app();
        await several.init({ initial: [undefined, '', false, null, 'fr', 'ja'], warn: false });
        assert.equal(several.getLocale(), 'fr', 'empty entries are skipped');
    });

    test('a candidate that cannot be loaded falls through, in the end to the fallback', async () => {
        const w = app();
        w.registerLoader('de', async () => { throw new Error('offline'); });
        const tried = [];
        w.registerLoader(async id => { tried.push(id); });
        await captureConsole('error', () => w.init({ initial: ['xx', 'de', 'xx', 'ja'], fallback: 'fr', warn: false }));
        assert.equal(w.getLocale(), 'ja');
        assert.deepEqual(tried, ['xx'], 'a candidate named twice is tried once');

        const none = app();
        await none.init({ initial: ['xx', 'yy'], fallback: 'fr', warn: false });
        assert.equal(none.getLocale(), 'fr');
    });

    test('still ends on the fallback id when nothing can be loaded', async () => {
        const w = createWhisper();
        await w.init({ initial: 'fr', fallback: 'de', warn: false });
        assert.equal(w.getLocale(), 'de');
        assert.equal(w.t('key'), 'key');
    });

    test('the last setLocale call wins over a slower one and over init', async () => {
        const w = app();
        const slow = deferred();
        const slower = deferred();
        w.registerLoader('de', () => slow.promise);
        w.registerLoader('es', () => slower.promise);
        const starting = w.init({ initial: 'de', warn: false });
        const first = w.setLocale('es');
        const second = w.setLocale('ja');
        slower.resolve({});
        slow.resolve({});
        assert.deepEqual(await Promise.all([starting, first, second]), [undefined, undefined, true]);
        assert.equal(w.getLocale(), 'ja');
    });

    test('a setLocale that takes over from init and fails still leaves a locale: the fallback', async () => {
        const w = createWhisper();
        const en = deferred();
        const fr = deferred();
        w.registerLoader('en', () => en.promise);
        w.registerLoader('fr', () => fr.promise);
        const starting = w.init({ initial: 'fr', warn: false });
        // A locale from the address bar, say, that has no file: init has given way to it.
        const taken = w.setLocale('xx');
        fr.resolve({ hello: 'Bonjour' });
        assert.deepEqual(await Promise.all([starting, taken]), [undefined, false]);
        assert.equal(w.getLocale(), 'en', 'never no locale at all');
        assert.equal(w.t('hello'), 'hello');
        en.resolve({ hello: 'Hello' });
        await en.promise;
        await Promise.resolve();
        assert.equal(w.t('hello'), 'Hello', 'the first miss asked for the fallback, as after any init');
    });
});

describe('loaders', () => {
    test('a loader is given the locale id', async () => {
        const w = createWhisper();
        const asked = [];
        w.registerLoader('fr', async id => (asked.push(id), { hello: 'Bonjour' }));
        await w.init({ initial: 'fr', warn: false });
        assert.deepEqual(asked, ['fr']);
        assert.equal(w.t('hello'), 'Bonjour');
    });

    test('one loader can serve every locale that has none of its own', async () => {
        const w = createWhisper();
        const asked = [];
        w.registerLoader('fr', async () => ({ from: 'own loader' }));
        w.registerLoader(async id => {
            asked.push(id);
            if (id !== 'xx') return { from: `shared loader, ${id}` };
        });
        await w.init({ initial: 'fr', warn: false });
        assert.equal(w.t('from'), 'own loader');
        assert.equal(await w.setLocale('ja'), true);
        assert.equal(w.t('from'), 'shared loader, ja');
        assert.equal(await w.setLocale('xx'), false, 'what it does not deliver is refused');
        assert.deepEqual(asked, ['ja', 'xx'], 'never asked for a locale that has a loader');
        assert.deepEqual(w.getLocales().sort(), ['fr', 'ja'], 'only what was registered or loaded is known');
    });
});

describe('a bundled language and the loader for every locale', () => {
    test('a locale that has a dictionary is complete as it is: the shared loader is not asked for it', async () => {
        const w = createWhisper();
        const asked = [];
        w.addDictionary('en', { hello: 'Hello' });
        w.registerLoader(async id => (asked.push(id), { hello: 'Bonjour', more: 'Plus' }));
        await w.init({ initial: 'en', warn: false });
        assert.equal(w.t('hello'), 'Hello');
        assert.equal(await w.setLocale('fr'), true);
        assert.deepEqual(asked, ['fr']);
        // Translations added on top of a file that is still to load need a loader of the locale's own.
        w.addDictionary('ja', { extra: 'おまけ' });
        w.registerLoader('ja', async () => ({ hello: 'こんにちは' }));
        await w.setLocale('ja');
        assert.deepEqual([w.t('hello'), w.t('extra')], ['こんにちは', 'おまけ']);
    });
});

describe('missing keys', () => {
    test('are reported once, listed on the instance, and reported again once forgotten', async () => {
        const seen = [];
        const w = await english({}, { warn: undefined, onMissing: entry => seen.push(entry.key) });
        w.t('a');
        w.t('a');
        w.t('b');
        assert.deepEqual(seen, ['a', 'b']);
        assert.deepEqual({ ...w.missing }, { en: new Set(['a', 'b']) });
        delete w.missing.en;
        w.t('a');
        assert.deepEqual(seen, ['a', 'b', 'a']);
    });

    test('warn on the console unless a hook is given', async () => {
        const w = await english({}, { warn: undefined });
        const warnings = await captureConsole('warn', () => { w.t('a.b'); w.t('a.b'); });
        assert.deepEqual(warnings, [['whisper-i18n: Missing "a.b" for locale "en"']]);
        const quiet = await english({}, { warn: undefined, onMissing() { } });
        assert.equal((await captureConsole('warn', () => quiet.t('a'))).length, 0);
    });

    test('the report outlives a second init', async () => {
        const seen = [];
        const options = { warn: false, onMissing: entry => seen.push(entry.key) };
        const w = await english({}, options);
        w.t('a');
        await w.init(options);
        w.t('a');
        assert.deepEqual(seen, ['a']);
    });

    test('are not collected when nobody listens', async () => {
        const w = await english({}, { warn: false });
        w.t('a');
        assert.deepEqual({ ...w.missing }, {});
    });
});

describe('formatting needs no instance', () => {
    test('formats for the locale it is given', () => {
        assert.equal(plain(formatNumber(1234.5, undefined, 'fr')), '1 234,5');
        assert.equal(formatNumber(1234.5, { maximumFractionDigits: 0 }, 'en'), '1,235');
        assert.equal(plain(formatPercent(0.256, 1, 'fr')), '25,6 %');
        assert.equal(formatPercent(0.256, undefined, 'en'), '26%');
        assert.equal(formatDate(Date.UTC(2026, 2, 5, 12), { month: 'long', timeZone: 'UTC' }, 'fr'), 'mars');
        assert.equal(localeName('ja'), '日本語');
        assert.equal(localeName('es'), 'Español');
    });

    test('without a locale, or with one that is no language tag, uses the platform\'s own', () => {
        const own = new Intl.NumberFormat().format(1234.5);
        assert.equal(formatNumber(1234.5), own);
        assert.equal(formatNumber(1234.5, undefined, 'not a tag'), own);
        assert.equal(formatNumber(1234.5, undefined, ''), own);
    });

    test('follows an instance when the app passes its locale', async () => {
        const w = await english();
        w.addDictionary('fr', {});
        const shown = () => plain(formatNumber(1234.5, undefined, w.getLocale()));
        assert.equal(shown(), '1,234.5');
        await w.setLocale('fr');
        assert.equal(shown(), '1 234,5');
    });
});

describe('locale ids', () => {
    test('matchLocale reads the locales once for each language, so an iterator will do', () => {
        assert.equal(matchLocale(['ja', 'en'], ['en', 'fr'].values()), 'en');
        assert.equal(matchLocale(['ja', 'fr'], new Set(['en', 'fr']).keys()), 'fr');
    });

    test('matchLocale picks the best id for a list of preferred languages', () => {
        const locales = ['en', 'fr', 'pt-BR', 'zh-Hans', 'zh-Hant'];
        assert.equal(matchLocale(['fr-CA', 'en'], locales), 'fr');
        assert.equal(matchLocale(['pt'], locales), 'pt-BR');
        assert.equal(matchLocale(['zh-TW'], locales), 'zh-Hant');
        assert.equal(matchLocale(['de', 'EN'], locales), 'en');
        assert.equal(matchLocale(['de'], locales), '');
        assert.equal(matchLocale([], locales), '');
        assert.equal(matchLocale(['not a tag', 'fr'], locales), 'fr');
        assert.equal(matchLocale(new Set(['fr']), new Set(locales)), 'fr', 'any iterable will do');
    });

    test('matchLocale gives a reader their language in another script before their next language', () => {
        const ten = ['en', 'de', 'pt-BR', 'zh-Hans'];
        // Nobody lists every variant of what they read: a language is tried whole before the next one.
        assert.equal(matchLocale(['zh-TW'], ten), 'zh-Hans');
        assert.equal(matchLocale(['zh-HK', 'en'], ten), 'zh-Hans');
        assert.equal(matchLocale(['zh-Hant', 'de'], ten), 'zh-Hans');
        assert.equal(matchLocale(['zh-CN'], ['en', 'zh-Hant']), 'zh-Hant');
        assert.equal(matchLocale(['de-AT', 'en'], ten), 'de');
        // The same script still wins, wherever it stands in the list of locales.
        assert.equal(matchLocale(['zh-TW'], ['zh-Hans', 'zh-Hant']), 'zh-Hant');
        assert.equal(matchLocale(['zh-TW'], ['zh-CN', 'zh-HK']), 'zh-HK');
        // Latin and Cyrillic readers of one language read both.
        assert.equal(matchLocale(['sr-Latn', 'en'], ['en', 'sr']), 'sr');
        assert.equal(matchLocale(['sr'], ['en', 'sr-Latn']), 'sr-Latn');
        // Scripts that are not read across: the next language instead.
        assert.equal(matchLocale(['pa-PK', 'en'], ['en', 'pa']), 'en');
        assert.equal(matchLocale(['pa-PK'], ['en', 'pa']), '');
        assert.equal(matchLocale(['az-IR', 'en'], ['az', 'en']), 'en');
        // Another language is never a variant, however close.
        assert.equal(matchLocale(['hr'], ['sr-Latn']), '');
        assert.equal(matchLocale(['yue-HK'], ['zh-Hant']), '');
    });

    test('matchLocale reads no as Norwegian Bokmål', () => {
        assert.equal(matchLocale(['no'], ['en', 'nb']), 'nb');
        assert.equal(matchLocale(['nb-NO'], ['en', 'no']), 'no');
        assert.equal(matchLocale(['no-NO'], ['no', 'nb']), 'no');
        assert.equal(matchLocale(['nn'], ['nb']), '');
    });

    test('localeDir follows the script', () => {
        assert.deepEqual(['en', 'ar', 'he', 'fa-IR', 'ur', 'az-Arab', 'az', 'ja', 'not a tag'].map(localeDir),
            ['ltr', 'rtl', 'rtl', 'rtl', 'rtl', 'rtl', 'ltr', 'ltr', 'ltr']);
    });
});
