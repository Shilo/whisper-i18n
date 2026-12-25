// What the grid shows: which language opens first, which columns and rows are on screen,
// and where the next gap is. Plain functions over the document, so they can be tested alone.
import { matchLocale } from 'whisper-i18n';
import { LANG_PATTERN } from './lang.js';

/** @typedef {import('./doc.svelte.js').LocaleDoc} LocaleDoc */
/** @typedef {'all' | 'missing' | 'edited'} Filter */
/** @typedef {{ key: string, lang: string }} Cell */

/**
 * The language to translate into when a document opens; '' shows every language.
 * A link's ?lang= wins, then the last choice for this repository ('' when that was every
 * language). Without either, someone who can write to the repository looks after all of it, and
 * anyone else gets the first language of their browser that the repository has.
 * @param {LocaleDoc} doc
 * @param {{ asked?: string, last?: string, canPush?: boolean, languages?: readonly string[], otherwise?: string }} o
 *   `otherwise`: the language when the browser's languages match none
 */
export function firstLanguage(doc, { asked = '', last, canPush = false, languages = [], otherwise = '' }) {
	const targets = doc.langs.filter((l) => l !== doc.source);
	const named = targets.find((l) => l.toLowerCase() === asked.toLowerCase());
	if (named) return named;
	if (last === '' || (last && targets.includes(last))) return last;
	if (canPush) return '';
	return matchLocale(languages, targets) || (targets.includes(otherwise) ? otherwise : '');
}

/**
 * The language a link asks for (?lang=), once what it leads to is what opens: `to` is its
 * repository, 'demo', or '' when it names neither, and `opened` is a repository or 'demo'.
 * @param {{ lang: string, to: string }} link @param {string} opened
 */
export const linkedLanguage = ({ lang, to }, opened) => (to === opened || (!to && opened !== 'demo') ? lang : '');

/** The language to go on with after the source changed: nobody translates into the source. */
/** @param {LocaleDoc} doc @param {string} target @param {string} before  the source until now */
export const keepTarget = (doc, target, before) => (target === doc.source ? before : target);

/**
 * The code a link asks for when the repository has no file for it yet, written the standard way
 * (pt-br → pt-BR); '' when there is a file, or when it is not a language code.
 * @param {LocaleDoc} doc @param {string} asked
 */
export function languageToAdd(doc, asked) {
	if (!LANG_PATTERN.test(asked) || doc.langs.some((l) => l.toLowerCase() === asked.toLowerCase())) return '';
	try {
		return Intl.getCanonicalLocales(asked)[0];
	} catch {
		return '';
	}
}

/**
 * The columns: the source and one language, or every language that is not hidden. The Edited
 * filter adds the languages with unsent edits, so that it never leaves out unsent work.
 * @param {LocaleDoc} doc @param {string} target @param {string[]} hidden @param {string[]} [edited]
 */
export function columns(doc, target, hidden, edited = []) {
	return doc.langs.filter((l) => edited.includes(l) || (target ? l === doc.source || l === target : !hidden.includes(l)));
}

/** Whether the columns are the source and one chosen language, which need no name at each box. */
/** @param {string} target @param {string[]} langs */
export const isPair = (target, langs) => !!target && langs.length === 2;

/**
 * The languages whose gaps count, for the Missing filter, its number and Next missing alike: the
 * chosen one, or all on screen. The source comes last, and is not the translator's of one language.
 * @param {LocaleDoc} doc @param {string} target @param {string[]} langs
 */
export const gapLanguages = (doc, target, langs) =>
	target ? [target] : [...langs.filter((l) => l !== doc.source), ...langs.filter((l) => l === doc.source)];

/**
 * The rows for a filter and a search. Edited looks at every language.
 * @param {LocaleDoc} doc
 * @param {string[]} keys
 * @param {{ langs: string[], target: string, filter: Filter, query: string }} o
 */
export function rows(doc, keys, { langs, target, filter, query }) {
	const q = query.trim().toLowerCase();
	const gaps = gapLanguages(doc, target, langs);
	return keys.filter((k) => {
		if (filter === 'missing' && (doc.deleted[k] || !gaps.some((l) => doc.isMissing(l, k)))) return false;
		if (filter === 'edited' && !doc.isNewKey(k) && !doc.deleted[k] && !doc.langs.some((l) => doc.isChanged(l, k))) return false;
		return !q || k.toLowerCase().includes(q) || langs.some((l) => doc.get(l, k).toLowerCase().includes(q));
	});
}

/**
 * The next untranslated box after `from`, down the rows and once around to the box itself.
 * It stays in one language; when that has no gap left, the next one in `langs` is searched.
 * @param {LocaleDoc} doc
 * @param {string[]} keys  the rows on screen
 * @param {string[]} langs  the languages to look in
 * @param {Cell | null} from  the box used last
 * @returns {Cell | null}
 */
export function nextGap(doc, keys, langs, from) {
	const start = from ? keys.indexOf(from.key) : -1;
	const order = from && langs.includes(from.lang) ? [from.lang, ...langs.filter((l) => l !== from.lang)] : langs;
	for (const lang of order) {
		for (let i = 1; i <= keys.length; i++) {
			const key = keys[(start + i) % keys.length];
			if (!doc.deleted[key] && doc.isMissing(lang, key)) return { key, lang };
		}
	}
	return null;
}

/**
 * How many files hold the unsent edits, and their names when they are few: a count next to one
 * language must not read as if every edit were in it.
 * @param {LocaleDoc} doc @param {number} [most]
 * @returns {{ count: number, names: string }}
 */
export function editedFiles(doc, most = 3) {
	const langs = Object.keys(doc.edits());
	return { count: langs.length, names: langs.length <= most ? langs.map((l) => `${l}.json`).join(', ') : '' };
}
