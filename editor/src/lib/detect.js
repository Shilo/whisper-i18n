// Finding the locales folder of a repository from one listing of its files (the git tree),
// so nobody has to know where an app keeps them.

import { isLocaleFile } from './lang.js';

/** Folders that hold copies, output or test data, never the app's own locale files. */
const SKIP = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'vendor', 'bench', 'fixtures', '__tests__', 'test', 'tests', 'e2e']);

/** @type {Intl.DisplayNames | undefined} */
let names;

/**
 * A file name that is a language the platform knows: "pt-BR.json" yes, "ui-frame-step-2026.json" no.
 * Stricter than `isLocaleFile`, which only checks the shape, because a whole repository holds
 * many more .json files than a locales folder.
 * @param {string} name
 */
export function isLanguageFile(name) {
	if (!isLocaleFile(name)) return false;
	try {
		const [tag] = Intl.getCanonicalLocales(name.slice(0, -5));
		names ??= new Intl.DisplayNames('en', { type: 'language', fallback: 'none' });
		return !!names.of(tag.split('-')[0]);
	} catch {
		return false;
	}
}

/**
 * @typedef {{ name: string, path: string, sha: string }} TreeFile
 * @typedef {{ dir: string, files: TreeFile[], skipped: string[] }} LocaleFolder
 */

/**
 * The folders that hold at least two language files, best first: the most languages, then one
 * that holds the source language, then the shallowest, then by name. Each comes with its locale
 * files and the other .json files beside them, as `listLocaleFiles` reports a folder.
 * @param {{ path: string, type: string, sha: string }[]} tree  entries of a recursive git tree
 * @param {string} source  the source language, such as "en"
 * @returns {LocaleFolder[]}
 */
export function localeFolders(tree, source) {
	/** @type {Map<string, { files: TreeFile[], other: string[] }>} */
	const byDir = new Map();
	for (const e of tree) {
		if (e.type !== 'blob' || !e.path.endsWith('.json')) continue;
		const cut = e.path.lastIndexOf('/');
		const dir = cut < 0 ? '' : e.path.slice(0, cut);
		if (dir.split('/').some((s) => SKIP.has(s) || s.startsWith('.'))) continue;
		const name = e.path.slice(cut + 1);
		let entry = byDir.get(dir);
		if (!entry) byDir.set(dir, (entry = { files: [], other: [] }));
		if (isLanguageFile(name)) entry.files.push({ name, path: e.path, sha: e.sha });
		else entry.other.push(name);
	}
	const hasSource = (/** @type {LocaleFolder} */ f) => (f.files.some((x) => x.name === `${source}.json`) ? 1 : 0);
	const depth = (/** @type {string} */ d) => (d ? d.split('/').length : 0);
	return [...byDir]
		.filter(([, e]) => e.files.length >= 2)
		.map(([dir, e]) => ({ dir, files: e.files, skipped: e.other }))
		.sort((a, b) => b.files.length - a.files.length || hasSource(b) - hasSource(a) || depth(a.dir) - depth(b.dir) || a.dir.localeCompare(b.dir));
}

/**
 * The folder to open without asking: the only one, or one with more languages than any other.
 * Null when several are as good, and the reader picks.
 * @param {LocaleFolder[]} folders  as `localeFolders` ranks them
 */
export const clearWinner = (folders) => (folders.length === 1 || (folders.length > 1 && folders[0].files.length > folders[1].files.length) ? folders[0] : null);
