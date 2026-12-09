// GitHub sign-in: the OAuth web flow (a redirect to github.com and back), or a personal
// access token. GitHub skips its approval screen for an app the account already approved,
// so a returning reader is back in one click. Exchanging the returned code for a token needs
// the app's client secret, which only the sign-in proxy holds: nothing secret is in the page.
// PKCE and a random `state` tie the returned code to this tab.

import { getUser } from './github.js';
import { setSession } from './session.svelte.js';
import { t } from 'whisper-i18n/svelte';

const CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID || '';
const PROXY = (import.meta.env.VITE_CORS_PROXY_URL || '').replace(/\/$/, '');

export const oauthAvailable = !!(CLIENT_ID && PROXY);

export const PAT_URL =
	'https://github.com/settings/personal-access-tokens/new?name=Whisper%20i18n%20editor&description=Edit%20locale%20files%20with%20the%20Whisper%20i18n%20editor';

/** sessionStorage key of a sign-in on its way to github.com and back. */
const PENDING_KEY = 'whisper.signin';

/** Where GitHub sends the reader back: the editor's own address, the OAuth App's callback URL. */
const redirectUri = () => new URL(import.meta.env.BASE_URL || '/', location.origin).href;

/** @param {Uint8Array} bytes */
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

/**
 * Leave for github.com. The page comes back with `?code=…&state=…`, which `finishRedirect`
 * turns into a session, and then the address it left from (a shared link's ?repo= and so on).
 * @param {boolean} remember  keep the token on this device for 30 days
 */
export async function startSignIn(remember) {
	if (!oauthAvailable) throw new Error(t('auth.notConfigured'));
	const state = random();
	const verifier = random();
	const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
	sessionStorage.setItem(PENDING_KEY, JSON.stringify({ state, verifier, remember, back: location.search + location.hash }));
	const q = new URLSearchParams({
		client_id: CLIENT_ID,
		redirect_uri: redirectUri(),
		// OAuth Apps cannot be limited to one repository: `repo` is the scope that can read
		// and write private repositories too. A fine-grained token is the narrower option.
		scope: 'repo',
		state,
		code_challenge: challenge,
		code_challenge_method: 'S256'
	});
	location.assign(`https://github.com/login/oauth/authorize?${q}`);
}

/** Whether this page load is GitHub sending the reader back. */
export const isRedirect = () => {
	const p = new URLSearchParams(location.search);
	return p.has('state') && (p.has('code') || p.has('error'));
};

/**
 * Finish a sign-in GitHub sent back: put the address back as it was before leaving, check the
 * state, and exchange the code for a token through the proxy.
 */
export async function finishRedirect() {
	const p = new URLSearchParams(location.search);
	let pending = null;
	try {
		pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null');
		sessionStorage.removeItem(PENDING_KEY);
	} catch {
		/* storage blocked: the state check below fails */
	}
	history.replaceState(null, '', location.pathname + (pending?.back ?? ''));
	if (p.get('error')) throw new Error(p.get('error') === 'access_denied' ? t('auth.declined') : p.get('error_description') || p.get('error') || '');
	if (!pending || pending.state !== p.get('state')) throw new Error(t('auth.stale'));
	const res = await fetch(`${PROXY}/login/oauth/access_token`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
		body: new URLSearchParams({ client_id: CLIENT_ID, code: p.get('code') || '', redirect_uri: redirectUri(), code_verifier: pending.verifier })
	});
	if (!res.ok) throw new Error(t('auth.service', { status: res.status }));
	const r = await res.json();
	if (!r.access_token) throw new Error(r.error_description || r.error || t('auth.service', { status: res.status }));
	try {
		await finishSignIn(r.access_token, pending.remember);
	} catch (e) {
		throw new Error(t('auth.profile', { error: e.message }));
	}
}

/**
 * Validate a token against GitHub and keep it for this tab, or on this device when `remember` is set.
 * @param {string} token @param {boolean} [remember]
 */
export async function finishSignIn(token, remember = false) {
	const t = token.trim();
	const user = await getUser(t);
	setSession(t, user, remember);
	return user;
}
