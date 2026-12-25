// Unsent edits, stored per repository, branch and folder, so that a closed tab or a dead phone
// battery does not lose a translator's work. When the browser stores nothing (site data blocked,
// storage full), they stay in this tab, and the app says so and warns before the page closes.

/** Drafts the browser would not store: key -> JSON text. */
/** @type {Record<string, string>} */
const unstored = $state({});

/** What this tab last read or stored, so that removing it spares a newer draft of another tab. */
/** @type {Map<string, string>} */
const own = new Map();

/** @param {string} key @returns {any} the draft, or null */
export function readDraft(key) {
	try {
		const text = unstored[key] ?? localStorage.getItem(key);
		if (!text) return null;
		own.set(key, text);
		return JSON.parse(text);
	} catch {
		return null;
	}
}

/** @param {string} key @param {unknown} draft @returns {boolean} false when only this tab has it */
export function saveDraft(key, draft) {
	const text = JSON.stringify(draft);
	try {
		localStorage.setItem(key, text);
	} catch {
		unstored[key] = text;
		return false;
	}
	own.set(key, text);
	delete unstored[key];
	return true;
}

/** @param {string} key */
export function removeDraft(key) {
	delete unstored[key];
	try {
		if (localStorage.getItem(key) === own.get(key)) localStorage.removeItem(key);
	} catch {
		/* nothing was stored */
	}
}

/** Whether closing the page would lose a draft, also of a repository that is not on screen. */
export const hasUnstored = () => Object.keys(unstored).length > 0;
