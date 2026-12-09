// GitHub sign-in: OAuth device flow (RFC 8628) through a CORS proxy, or a
// personal access token. Device flow needs no client secret, so nothing secret
// is ever shipped in the bundle.

import { getUser } from './github.js';
import { setSession } from './session.svelte.js';
import { t } from 'whisper-i18n/svelte';

const CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID || '';
const PROXY = (import.meta.env.VITE_CORS_PROXY_URL || '').replace(/\/$/, '');

export const oauthAvailable = !!(CLIENT_ID && PROXY);

export const PAT_URL =
	'https://github.com/settings/personal-access-tokens/new?name=Whisper%20i18n%20editor&description=Edit%20locale%20files%20with%20the%20Whisper%20i18n%20editor';

/** @param {string} path @param {Record<string, string>} params */
async function post(path, params) {
	const res = await fetch(PROXY + path, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
		body: new URLSearchParams(params)
	});
	if (!res.ok) throw new Error(t('auth.service', { status: res.status }));
	return res.json();
}

/**
 * Start the device flow. Resolves with the code to show; `done` settles when
 * the user approves (or the code expires, or `cancel` is called). `remember` keeps the token on this device.
 * @returns {Promise<{ userCode: string, verificationUri: string, done: Promise<void>, cancel: () => void }>}
 */
export async function startDeviceFlow(remember = false) {
	if (!oauthAvailable) throw new Error(t('auth.notConfigured'));
	// OAuth Apps cannot be limited to one repository: `repo` is the scope that can read
	// and write private repositories too. A fine-grained token is the narrower option.
	const start = await post('/login/device/code', { client_id: CLIENT_ID, scope: 'repo' });
	if (start.error) throw new Error(start.error_description || start.error);

	let timer = 0;
	let cancelled = false;
	let interval = (start.interval || 5) * 1000;
	const expires = Date.now() + (start.expires_in || 900) * 1000;

	const done = new Promise((resolve, reject) => {
		const poll = async () => {
			if (cancelled) return;
			if (Date.now() > expires) return reject(new Error(t('auth.expired')));
			let r;
			try {
				r = await post('/login/oauth/access_token', {
					client_id: CLIENT_ID,
					device_code: start.device_code,
					grant_type: 'urn:ietf:params:oauth:grant-type:device_code'
				});
			} catch {
				/* transient network error: keep polling until the code expires */
			}
			if (cancelled) return;
			if (r?.access_token) {
				// The device code is spent once GitHub issues a token, so this ends the flow
				// either way: signed in, or a visible error and a fresh start.
				return finishSignIn(r.access_token, remember).then(
					() => resolve(),
					(e) => reject(new Error(t('auth.profile', { error: e.message })))
				);
			}
			if (r?.error === 'slow_down') interval += 5000;
			else if (r?.error === 'access_denied') return reject(new Error(t('auth.declined')));
			else if (r?.error === 'expired_token') return reject(new Error(t('auth.expired')));
			else if (r?.error && r.error !== 'authorization_pending') return reject(new Error(r.error_description || r.error));
			timer = window.setTimeout(poll, interval);
		};
		timer = window.setTimeout(poll, interval);
	});

	return {
		userCode: start.user_code,
		verificationUri: start.verification_uri || 'https://github.com/login/device',
		done,
		cancel() {
			cancelled = true;
			clearTimeout(timer);
		}
	};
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
