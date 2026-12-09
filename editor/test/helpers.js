// doc.svelte.js uses runes: setup.js, loaded first by `npm test`, compiles it as Vite would.
import { LocaleDoc } from '../src/lib/doc.svelte.js';

export { LocaleDoc };

/**
 * A document from plain objects or raw text, one entry per language.
 * @param {Record<string, object | string>} files
 * @param {string} [version]  added to every file's SHA, to stand for a later version of the files
 */
export function makeDoc(files, source = 'en', version = '') {
	const list = Object.entries(files).map(([lang, data]) => ({
		name: `${lang}.json`,
		path: `src/locales/${lang}.json`,
		sha: `sha-${lang}${version}`,
		text: typeof data === 'string' ? data : JSON.stringify(data, null, '\t') + '\n'
	}));
	return new LocaleDoc(list, 'src/locales', source);
}

/** The text that would be sent for one language, or undefined when it is unchanged. */
export const output = (doc, lang) => doc.outputFiles().find((f) => f.lang === lang)?.text;
