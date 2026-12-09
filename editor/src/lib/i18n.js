// The editor's own interface language, with Whisper i18n itself. Only the interface: the locale
// files being edited are the user's data and are never translated.
import { addDictionary, init, registerLoader } from 'whisper-i18n/svelte';
import en from '../locales/en.json';

/** localStorage key of the language the reader chose; absent while the editor follows the browser. */
export const LOCALE_KEY = 'whisper.locale';

export function startI18n() {
	// English is in the main bundle, so the first paint never waits for it; every other
	// language is its own chunk, loaded when it is chosen or detected.
	addDictionary('en', en);
	registerLoader(import.meta.glob(['../locales/*.json', '!../locales/en.json']));
	return init({ fallback: 'en', persistKey: LOCALE_KEY });
}

/** Whether the reader picked a language, rather than following the browser. */
export function hasChoice() {
	try {
		return !!localStorage.getItem(LOCALE_KEY);
	} catch {
		return false;
	}
}

/**
 * A message split at its placeholders, for markup that renders them as elements:
 * "on {branch} in {dir}" → ['on ', 'branch', ' in ', 'dir', '']. Odd entries are names.
 * @param {string} text
 */
export const split = (text) => text.split(/\{(\w+)\}/);
