import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearWinner, isLanguageFile, localeFolders } from '../src/lib/detect.js';

/** Git tree entries from paths; a path ending in "/" is a folder. */
const tree = (...paths) => paths.map((path) => ({ path: path.replace(/\/$/, ''), type: path.endsWith('/') ? 'tree' : 'blob', sha: `sha:${path}` }));
const dirs = (folders) => folders.map((f) => f.dir);

test('a language file is named like a language the platform knows', () => {
	for (const name of ['en.json', 'pt-BR.json', 'zh-Hans.json', 'tr.json', 'sr-Latn-RS.json']) assert.ok(isLanguageFile(name), name);
	// Shaped like a tag but no language: benchmark results, words, an unknown code.
	for (const name of ['ui-frame-step-2026-12-06-19-38-26-1x.json', 'web-baseline.json', 'xx.json', 'zz.json', 'en.js', 'tsconfig.json']) {
		assert.equal(isLanguageFile(name), false, name);
	}
});

test('localeFolders finds the folders with two or more language files, with their files and the other .json files', () => {
	const found = localeFolders(tree('src/', 'src/locales/en.json', 'src/locales/fr.json', 'src/locales/notes.json', 'src/locales/README.md', 'config/en.json', 'package.json'), 'en');
	assert.deepEqual(found, [
		{
			dir: 'src/locales',
			files: [
				{ name: 'en.json', path: 'src/locales/en.json', sha: 'sha:src/locales/en.json' },
				{ name: 'fr.json', path: 'src/locales/fr.json', sha: 'sha:src/locales/fr.json' }
			],
			skipped: ['notes.json']
		}
	]);
});

test('localeFolders ranks by languages, then the source language, then depth, then name', () => {
	const langs = (dir, ...ids) => ids.map((id) => `${dir}/${id}.json`);
	const found = localeFolders(
		tree(
			...langs('app/src/locales/glossary', 'de', 'fr', 'ja'),
			...langs('app/src/locales', 'en', 'de', 'fr'),
			...langs('b/locales', 'en', 'de'),
			...langs('a/locales', 'en', 'de'),
			...langs('a/deep/locales', 'en', 'de'),
			...langs('extra/locales', 'de', 'fr', 'ja', 'ko')
		),
		'en'
	);
	assert.deepEqual(dirs(found), ['extra/locales', 'app/src/locales', 'app/src/locales/glossary', 'a/locales', 'b/locales', 'a/deep/locales']);
});

test('localeFolders leaves out dependencies, builds, tests and hidden folders', () => {
	const both = (dir) => [`${dir}/en.json`, `${dir}/de.json`];
	const found = localeFolders(
		tree(...both('src/locales'), ...both('node_modules/pkg/locales'), ...both('dist/locales'), ...both('test/fixtures/locales'), ...both('e2e/locales'), ...both('.github/locales'), ...both('bench/results')),
		'en'
	);
	assert.deepEqual(dirs(found), ['src/locales']);
});

test('a repository with its files at the root has the root as its folder', () => {
	assert.deepEqual(dirs(localeFolders(tree('en.json', 'de.json'), 'en')), ['']);
});

test('clearWinner opens the only folder or one with more languages, and asks when several are as good', () => {
	const f = (dir, n) => ({ dir, files: Array.from({ length: n }, () => ({ name: '', path: '', sha: '' })), skipped: [] });
	assert.equal(clearWinner([]), null);
	assert.equal(clearWinner([f('a', 2)])?.dir, 'a');
	assert.equal(clearWinner([f('a', 10), f('b', 9)])?.dir, 'a');
	assert.equal(clearWinner([f('a', 10), f('b', 10)]), null);
});
