// What the grid shows: which language opens first, the next gap within a language, and the
// rule that a column that is not on screen never hides unsent work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDoc } from './helpers.js';
import { columns, editedFiles, firstLanguage, gapLanguages, isPair, keepTarget, languageToAdd, linkedLanguage, nextGap, rows } from '../src/lib/view.js';

const FILES = {
	en: { app: { title: 'Notes', tagline: 'Quiet notes' }, save: 'Save', greet: 'Hi {name}' },
	fr: { app: { title: 'Carnets' }, greet: 'Salut {name}' },
	de: { app: { title: 'Notizen', tagline: 'Leise' }, save: 'Sichern', greet: 'Hallo {name}' },
	'pt-BR': { app: { title: 'Notas' } }
};

test('a link’s language wins, then the last choice, then the browser’s language', () => {
	const doc = makeDoc(FILES);
	const languages = ['en-GB', 'pt-PT', 'fr'];
	assert.equal(firstLanguage(doc, { asked: 'fr', last: 'de', canPush: true, languages }), 'fr');
	assert.equal(firstLanguage(doc, { asked: 'PT-br' }), 'pt-BR');
	assert.equal(firstLanguage(doc, { last: 'de', languages }), 'de');
	assert.equal(firstLanguage(doc, { last: '', languages }), '', 'every language was chosen');
	assert.equal(firstLanguage(doc, { languages }), 'pt-BR', 'the first of the browser’s languages the repository has, not its source');
	assert.equal(firstLanguage(doc, { languages: ['en', 'ja'] }), '');
	assert.equal(firstLanguage(doc, { languages: ['en', 'ja'], otherwise: 'fr' }), 'fr');
});

test('someone with write access starts on every language', () => {
	const doc = makeDoc(FILES);
	assert.equal(firstLanguage(doc, { canPush: true, languages: ['fr'] }), '');
	assert.equal(firstLanguage(doc, { canPush: true, last: 'fr' }), 'fr');
});

test('a choice that is not there any more, or is the source, is ignored', () => {
	const doc = makeDoc(FILES);
	assert.equal(firstLanguage(doc, { asked: 'ja', last: 'ko', languages: ['fr'] }), 'fr');
	assert.equal(firstLanguage(doc, { asked: 'en', last: 'en', languages: ['de'] }), 'de');
});

test('a link to a language without a file offers to add it', () => {
	const doc = makeDoc(FILES);
	assert.equal(languageToAdd(doc, 'tr'), 'tr');
	assert.equal(languageToAdd(doc, 'zh-hant'), 'zh-Hant');
	assert.equal(languageToAdd(doc, 'pt'), 'pt', 'Brazilian Portuguese is another file');
	assert.equal(languageToAdd(doc, 'FR'), '');
	assert.equal(languageToAdd(doc, 'en'), '');
	assert.equal(languageToAdd(doc, ''), '');
	assert.equal(languageToAdd(doc, '../secret'), '');
});

test('the next gap stays in its language and goes around once', () => {
	const doc = makeDoc(FILES);
	const at = (from) => nextGap(doc, doc.keys, ['fr'], from);
	assert.deepEqual(at(null), { key: 'app.tagline', lang: 'fr' });
	assert.deepEqual(at({ key: 'app.tagline', lang: 'fr' }), { key: 'save', lang: 'fr' });
	assert.deepEqual(at({ key: 'save', lang: 'fr' }), { key: 'app.tagline', lang: 'fr' }, 'past the last row, from the top');
	assert.deepEqual(at({ key: 'gone', lang: 'fr' }), { key: 'app.tagline', lang: 'fr' }, 'a row that is not on screen');
	doc.set('fr', 'app.tagline', 'Discrets');
	assert.deepEqual(at({ key: 'save', lang: 'fr' }), { key: 'save', lang: 'fr' }, 'the only gap left is the box itself');
	doc.set('fr', 'save', 'Enregistrer');
	assert.equal(at({ key: 'save', lang: 'fr' }), null, 'other languages have gaps, this one has none');
});

test('with several languages, the next gap leaves a language only when it is complete', () => {
	const doc = makeDoc(FILES);
	const langs = ['fr', 'pt-BR'];
	assert.deepEqual(nextGap(doc, doc.keys, langs, { key: 'greet', lang: 'pt-BR' }), { key: 'app.tagline', lang: 'pt-BR' });
	for (const k of ['app.tagline', 'save', 'greet']) doc.set('pt-BR', k, 'x');
	assert.deepEqual(nextGap(doc, doc.keys, langs, { key: 'greet', lang: 'pt-BR' }), { key: 'app.tagline', lang: 'fr' });
});

test('a deleted key is no gap', () => {
	const doc = makeDoc(FILES);
	doc.deleteKey('app.tagline');
	assert.deepEqual(nextGap(doc, doc.keys, ['fr'], null), { key: 'save', lang: 'fr' });
	assert.ok(!rows(doc, doc.keys, { langs: ['en', 'fr'], target: 'fr', filter: 'missing', query: '' }).includes('app.tagline'));
});

test('missing looks at the language being translated, not at the source', () => {
	const doc = makeDoc({ en: { a: 'A' }, fr: { a: 'Ah', b: 'Bé' }, de: { b: 'Be' } });
	const show = (target, langs) => rows(doc, doc.keys, { langs, target, filter: 'missing', query: '' });
	assert.deepEqual(show('fr', ['en', 'fr']), [], 'b is missing in English only');
	assert.deepEqual(show('de', ['en', 'de']), ['a']);
	assert.deepEqual(show('', ['en', 'fr', 'de']), ['a', 'b']);
});

test('edits in languages that are not shown are counted, named, filtered and reviewed', () => {
	const doc = makeDoc(FILES);
	doc.set('de', 'save', 'Speichern');
	doc.set('fr', 'save', 'Enregistrer');
	const shown = columns(doc, 'fr', []);
	assert.deepEqual(shown, ['en', 'fr']);

	assert.equal(doc.changeCount(), 2);
	assert.deepEqual(editedFiles(doc), { count: 2, names: 'de.json, fr.json' });
	assert.deepEqual(editedFiles(doc, 1), { count: 2, names: '' });
	assert.deepEqual(doc.outputFiles().map((f) => f.lang), ['de', 'fr']);

	doc.set('fr', 'save', '');
	const edited = Object.keys(doc.edits());
	assert.deepEqual(rows(doc, doc.keys, { langs: shown, target: 'fr', filter: 'edited', query: '' }), ['save'], 'edited only in German');
	assert.deepEqual(columns(doc, 'fr', [], edited), ['en', 'de', 'fr'], 'and Edited shows that column');
	assert.deepEqual(columns(doc, '', ['de', 'fr'], edited), ['en', 'de', 'pt-BR'], 'also when it was hidden by hand');
});

test('a restored draft with a rename counts every file, whichever language is shown', () => {
	const before = makeDoc(FILES);
	before.renameKey('save', 'actions.save');
	before.set('pt-BR', 'actions.save', 'Salvar');
	before.set('de', 'greet', 'Servus {name}');
	before.addLanguage('ja');
	before.set('ja', 'greet', 'こんにちは、{name}さん');

	const doc = makeDoc(FILES);
	assert.deepEqual(doc.applyDraft(JSON.parse(JSON.stringify(before.toDraft()))), []);
	const target = firstLanguage(doc, { asked: 'fr' });
	assert.deepEqual(columns(doc, target, []), ['en', 'fr']);

	// French has no text for the renamed key, so its file does not change: every other one does.
	const changed = ['en', 'de', 'pt-BR', 'ja'];
	assert.equal(doc.changeCount(), before.changeCount());
	assert.equal(editedFiles(doc).count, changed.length);
	assert.deepEqual(doc.outputFiles().map((f) => f.lang).sort(), [...changed].sort());
	assert.deepEqual(columns(doc, target, [], Object.keys(doc.edits())).sort(), [...changed, 'fr'].sort());
	assert.deepEqual(rows(doc, doc.keys, { langs: ['en', 'fr'], target, filter: 'edited', query: '' }), ['actions.save', 'greet']);
});

test('a gap that only the source has is listed, counted and found, after every other', () => {
	const doc = makeDoc({ en: { a: 'A' }, fr: { a: 'Ah', b: 'Bé' }, de: { b: 'Be' } });
	const langs = columns(doc, '', []);
	const gaps = gapLanguages(doc, '', langs);
	assert.deepEqual(gaps, ['de', 'fr', 'en']);
	assert.deepEqual(rows(doc, doc.keys, { langs, target: '', filter: 'missing', query: '' }), ['a', 'b']);
	assert.equal(gaps.reduce((n, l) => n + doc.missingCount(l), 0), 2);
	assert.deepEqual(nextGap(doc, doc.keys, gaps, null), { key: 'a', lang: 'de' });
	doc.set('de', 'a', 'Ach');
	assert.deepEqual(nextGap(doc, doc.keys, gaps, { key: 'a', lang: 'de' }), { key: 'b', lang: 'en' }, 'not “nothing missing”');
	assert.deepEqual(gapLanguages(doc, 'fr', ['en', 'fr']), ['fr'], 'one language: the source is not its translator’s');
	assert.deepEqual(gapLanguages(doc, '', ['de', 'fr']), ['de', 'fr'], 'a source that is hidden is not counted either');
});

test('making the chosen language the source turns the pair around', () => {
	const doc = makeDoc(FILES);
	doc.setSource('fr');
	assert.equal(keepTarget(doc, 'fr', 'en'), 'en');
	assert.deepEqual(columns(doc, keepTarget(doc, 'fr', 'en'), []), ['fr', 'en']);
	assert.equal(keepTarget(doc, 'de', 'en'), 'de');
	assert.equal(keepTarget(doc, '', 'en'), '');
});

test('the language of a link waits for what the link leads to', () => {
	const invited = { lang: 'ar', to: 'o/app' };
	assert.equal(linkedLanguage(invited, 'demo'), '', 'the demo tried first does not use it up');
	assert.equal(linkedLanguage(invited, 'o/other'), '');
	assert.equal(linkedLanguage(invited, 'o/app'), 'ar');
	assert.equal(linkedLanguage({ lang: 'ja', to: 'demo' }, 'demo'), 'ja');
	assert.equal(linkedLanguage({ lang: 'ja', to: 'demo' }, 'o/app'), '');
	assert.equal(linkedLanguage({ lang: 'fr', to: '' }, 'o/app'), 'fr', 'a link with no repository: the one opened');
	assert.equal(linkedLanguage({ lang: 'fr', to: '' }, 'demo'), '');
});

test('boxes go unnamed only next to the source, with one language chosen', () => {
	assert.ok(isPair('fr', ['en', 'fr']));
	assert.ok(!isPair('', ['de', 'fr']), 'two languages with the source hidden');
	assert.ok(!isPair('', ['fr']));
	assert.ok(!isPair('fr', ['en', 'de', 'fr']), 'Edited adds columns');
});
