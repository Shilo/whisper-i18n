// The recipes the README gives for libraries without an adapter, run as written against the real library.
import { window } from './dom.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWhisper } from '../index.js';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

/** The first code block of a language under a heading of the README, without its import lines. */
function recipe(heading, language) {
    const section = readme.slice(readme.indexOf(`\n${heading}\n`));
    assert.notEqual(section, readme.slice(-1), `the README has a section "${heading}"`);
    const block = section.match(new RegExp('```' + language + '\\n([\\s\\S]*?)```'));
    assert.ok(block, `"${heading}" has a ${language} block`);
    return block[1].replace(/^import .*\n/gm, '');
}

test('Alpine: $t and $locale follow the locale and the dictionaries', async () => {
    for (const name of ['navigator', 'Document', 'ShadowRoot', 'KeyboardEvent', 'MouseEvent']) {
        if (globalThis[name] === undefined) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: window[name] });
    }
    // Node takes Alpine's CommonJS build, which has the object a bundler's `import Alpine from` gives under a name.
    const { Alpine } = await import('alpinejs');
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello', items: { one: '{count} item', other: '{count} items' } });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    await whisper.init({ warn: false });

    const markup = recipe('### Alpine', 'html');
    const script = recipe('### Alpine', 'js');
    assert.match(script, /Alpine\.start\(\)/, 'the recipe starts Alpine itself');
    document.body.innerHTML = markup;
    new Function('Alpine', 'whisper', script)(Alpine, whisper);
    const settled = () => new Promise(resolve => setTimeout(resolve, 10));
    await settled();

    const heading = document.body.querySelector('h1');
    assert.ok(heading, 'the markup of the recipe has a heading');
    const shown = () => `${heading.getAttribute('lang')}: ${heading.textContent} ${document.body.querySelector('p').textContent}`;
    assert.equal(shown(), 'en: Hello 2 items');
    await whisper.setLocale('fr');
    await settled();
    assert.equal(shown(), 'fr: Bonjour 2 items', 'text the locale lacks comes from the fallback');
    whisper.addDictionary('fr', { items: { other: '{count} articles' } });
    await settled();
    assert.equal(shown(), 'fr: Bonjour 2 articles');
    Alpine.destroyTree?.(document.body);
    document.body.innerHTML = '';
});

test('a part of a language is added when it is opened, and comes along with every later language', async () => {
    const script = recipe('### Load part of a language later', 'js').replace('export function part', 'return function part');
    const part = new Function(script)();
    const whisper = createWhisper();
    whisper.addDictionary('en', { title: 'Title' });
    whisper.addDictionary('fr', { title: 'Titre' });
    whisper.addDictionary('de', { title: 'Titel' });
    await whisper.init({ initial: 'fr', warn: false });

    const asked = [];
    const file = (id, words) => async () => (asked.push(id), { default: words });
    const reports = part(whisper, {
        en: file('en', { reports: { title: 'Reports', empty: 'Nothing yet' } }),
        fr: file('fr', { reports: { title: 'Rapports' } }),
        de: async () => { asked.push('de'); throw new Error('offline'); },
    });

    assert.equal(await reports.setLocale('fr'), true);
    assert.deepEqual(asked, [], 'nothing of the part is fetched before it is opened');
    await reports.load();
    assert.deepEqual(asked.sort(), ['en', 'fr']);
    assert.equal(whisper.t('reports.title'), 'Rapports');
    assert.equal(whisper.t('reports.empty'), 'Nothing yet', 'the fallback has its part too');
    assert.equal(whisper.t('title'), 'Titre', 'the language itself is untouched');

    await reports.load();
    assert.equal(asked.length, 2, 'each file once');

    const seen = [];
    whisper.subscribe(() => seen.push(whisper.getLocale() + ':' + whisper.t('reports.title')));
    await reports.setLocale('en');
    assert.deepEqual(seen, ['en:Reports'], 'the words are there when the language changes');

    const errors = console.error;
    console.error = () => { };
    try {
        assert.equal(await reports.setLocale('de'), true, 'a part that cannot be fetched does not hold the language back');
    } finally {
        console.error = errors;
    }
    assert.equal(whisper.t('reports.title'), 'Reports');
    assert.equal(await reports.setLocale('ja'), false, 'a language the app does not have');
});

test('a part does not stand in for a language that has not been loaded yet', async () => {
    const script = recipe('### Load part of a language later', 'js').replace('export function part', 'return function part');
    const part = new Function(script)();
    const whisper = createWhisper();
    const asked = [];
    // One loader for every locale: a locale is ready as soon as it has any words, so the part must not arrive first.
    whisper.registerLoader(async id => (asked.push(id), { title: 'title in ' + id }));
    await whisper.init({ initial: 'fr', fallback: 'en', warn: false });

    const switched = [];
    const reports = part(whisper, {
        en: async () => ({ reports: { title: 'Reports' } }),
        fr: async () => ({ reports: { title: 'Rapports' } }),
        de: async () => ({ reports: { title: 'Berichte' } }),
    }, { setLocale: id => (switched.push(id), whisper.setLocale(id)) });

    await reports.load();
    assert.equal(whisper.t('reports.title'), 'Rapports');
    assert.deepEqual(asked.sort(), ['en', 'fr'], 'the fallback itself is loaded before its part is added');
    assert.equal(await reports.setLocale('de'), true);
    assert.deepEqual(switched, ['de'], "the app's own way of switching is used");
    assert.equal(whisper.t('title'), 'title in de');
    assert.equal(whisper.t('reports.title'), 'Berichte');
    await whisper.setLocale('en');
    assert.equal(whisper.t('title'), 'title in en');
});
