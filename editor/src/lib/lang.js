// Which file names are locales, and language names from the browser (Intl.DisplayNames),
// so the editor ships no language table of its own.
import { getLocale, localeName } from 'whisper-i18n/svelte';

/**
 * A locale file is named like a language tag: en, pt-BR, zh-Hant, sr-Latn-RS.
 * The same pattern as the whisper-i18n command line tool, so both agree on
 * which files are locales (tsconfig.json and notes.json are not).
 */
export const LANG_PATTERN = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

/** @param {string} name  a file name such as "pt-BR.json" */
export const isLocaleFile = (name) => name.endsWith('.json') && LANG_PATTERN.test(name.slice(0, -5));

/**
 * The name of a language in the interface language: "pt-BR" -> "Brazilian Portuguese" in English,
 * "Portugiesisch (Brasilien)" in German. Unknown codes come back unchanged. Cased as a label,
 * or as the platform writes it inside a sentence. Reactive: it follows the interface language.
 * @param {string} code @param {boolean} [inSentence]
 */
export const languageName = (code, inSentence = false) => localeName(code, getLocale(), inSentence);
