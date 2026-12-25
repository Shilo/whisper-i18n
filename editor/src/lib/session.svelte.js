// Persistent settings and the signed-in session.
//
// The GitHub token lives in sessionStorage: it survives a reload but not closing
// the tab. Only when the reader asks to stay signed in is it kept in localStorage,
// and then for 30 days at most, as a website's "remember me" would. Repository
// settings and the signed-in user's public login/avatar are not secret and live
// in localStorage so the next visit can pick up where the last one stopped.

const CONFIG_KEY = 'whisper.config';
const TOKEN_KEY = 'whisper.token';
const USER_KEY = 'whisper.user';

/** How long a token kept on the device lasts. */
export const REMEMBER_DAYS = 30;

/** @param {Storage | undefined} store @param {string} key */
function read(store, key) {
	try {
		const raw = store?.getItem(key);
		return raw ? JSON.parse(raw) : null;
	} catch {
		return null;
	}
}
/** @param {Storage | undefined} store @param {string} key @param {unknown} value */
function write(store, key, value) {
	try {
		if (value == null) store?.removeItem(key);
		else store?.setItem(key, JSON.stringify(value));
	} catch {
		/* storage can be unavailable (private mode, quota); the app still works */
	}
}

/** @param {'localStorage' | 'sessionStorage'} name @returns {Storage | undefined} */
function storage(name) {
	try {
		return globalThis[name]; // throws when site data is blocked
	} catch {
		return undefined;
	}
}
const local = () => storage('localStorage');
const session = () => storage('sessionStorage');

/**
 * Where one repository was last opened: its branch and locales folder, the locale folders found
 * in it, offered by the folder picker, and the language chosen in it ('' for all of them).
 * @typedef {{ branch: string, dir: string, folders?: string[], lang?: string }} Place
 * @typedef {{ repo: string, branch: string, dir: string, source: string, mode: 'pr' | 'commit', places: Record<string, Place> }} Config
 */

/** An empty branch means the repository's default branch; an empty folder, find it. */
/** @type {Config} */
const defaults = { repo: '', branch: '', dir: '', source: 'en', mode: 'pr', places: {} };

export const config = $state({ ...defaults, ...read(local(), CONFIG_KEY) });

/** @param {Partial<Config>} next */
export function saveConfig(next) {
	Object.assign(config, next);
	write(local(), CONFIG_KEY, $state.snapshot(config));
}

/**
 * Remember where a repository was opened, or the folders found in it, for the next time it is chosen.
 * @param {string} repo @param {Partial<Place>} place
 */
export function savePlace(repo, place) {
	const { [repo]: prev = { branch: '', dir: '' }, ...others } = config.places;
	// The repository opened last comes first, as the repository picker lists them.
	saveConfig({ places: { [repo]: { ...prev, ...place }, ...others } });
}

/** The token kept for this tab, or on this device until it lapses. */
export function readToken() {
	const kept = read(local(), TOKEN_KEY);
	if (kept && typeof kept.until === 'number' && kept.until > Date.now() && kept.token) return kept.token;
	if (kept) write(local(), TOKEN_KEY, null);
	return read(session(), TOKEN_KEY) || '';
}

export const auth = $state({
	/** @type {string} */
	token: readToken(),
	/** @type {{ login: string, avatar: string } | null} */
	user: read(local(), USER_KEY)
});

/**
 * @param {string} token @param {{ login: string, avatar: string } | null} user
 * @param {boolean} [remember]  keep the token on this device for REMEMBER_DAYS, not only in this tab
 */
export function setSession(token, user, remember = false) {
	auth.token = token;
	auth.user = user;
	write(session(), TOKEN_KEY, token && !remember ? token : null);
	write(local(), TOKEN_KEY, token && remember ? { token, until: Date.now() + REMEMBER_DAYS * 864e5 } : null);
	write(local(), USER_KEY, user);
}

export function clearSession() {
	setSession('', null);
}

/**
 * Normalise what people paste into the repository field:
 * "https://github.com/owner/repo/tree/main" -> "owner/repo".
 * @param {string} input
 */
export function normaliseRepo(input) {
	const m = input
		.trim()
		.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
		.replace(/\.git$/i, '')
		.match(/^([\w.-]+)\/([\w.-]+)/);
	return m ? `${m[1]}/${m[2]}` : input.trim();
}
