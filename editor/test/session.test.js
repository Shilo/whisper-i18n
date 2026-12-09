import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Storage the session module reads when it is asked, as a browser tab has.
class Store {
	map = new Map();
	getItem = (/** @type {string} */ k) => this.map.get(k) ?? null;
	setItem = (/** @type {string} */ k, /** @type {string} */ v) => void this.map.set(k, String(v));
	removeItem = (/** @type {string} */ k) => void this.map.delete(k);
}
/** @type {Store} */ let local;
/** @type {Store} */ let session;
beforeEach(() => {
	local = new Store();
	session = new Store();
	Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true });
	Object.defineProperty(globalThis, 'sessionStorage', { value: session, configurable: true });
});

const { setSession, clearSession, readToken, savePlace, config, REMEMBER_DAYS } = await import('../src/lib/session.svelte.js');
const user = { login: 'me', avatar: '' };

test('a token is kept for the tab only, unless the reader stays signed in', () => {
	setSession('tab-token', user);
	assert.equal(session.getItem('whisper.token'), '"tab-token"');
	assert.equal(local.getItem('whisper.token'), null);
	assert.equal(readToken(), 'tab-token');

	setSession('kept-token', user, true);
	assert.equal(session.getItem('whisper.token'), null);
	const kept = JSON.parse(local.getItem('whisper.token') ?? '');
	assert.equal(kept.token, 'kept-token');
	assert.ok(Math.abs(kept.until - (Date.now() + REMEMBER_DAYS * 864e5)) < 5000);
	assert.equal(readToken(), 'kept-token');
});

test('a kept token lapses after its days, and signing out forgets it everywhere', () => {
	local.setItem('whisper.token', JSON.stringify({ token: 'old', until: Date.now() - 1 }));
	assert.equal(readToken(), '');
	assert.equal(local.getItem('whisper.token'), null);

	setSession('kept-token', user, true);
	clearSession();
	assert.equal(readToken(), '');
	assert.equal(local.getItem('whisper.token'), null);
	assert.equal(session.getItem('whisper.token'), null);
});

test('each repository keeps its own branch and folder, the last one opened first', () => {
	savePlace('o/a', { branch: 'dev', dir: 'src/locales' });
	savePlace('o/b', { branch: '', dir: 'app/locales' });
	savePlace('o/a', { folders: ['src/locales', 'docs/locales'] });
	assert.deepEqual(Object.keys(config.places), ['o/a', 'o/b']);
	assert.deepEqual(config.places['o/a'], { branch: 'dev', dir: 'src/locales', folders: ['src/locales', 'docs/locales'] });
	assert.deepEqual(JSON.parse(local.getItem('whisper.config') ?? '').places['o/b'], { branch: '', dir: 'app/locales' });
});
