import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../sign-in-worker.js';

const env = { GITHUB_CLIENT_ID: 'client-1', GITHUB_CLIENT_SECRET: 'secret-1' };
const ORIGIN = 'https://shilo.github.io';
/** @type {{ url: string, body: URLSearchParams }[]} */
let sent;

beforeEach(() => {
	sent = [];
	globalThis.fetch = async (url, init = {}) => {
		sent.push({ url: String(url), body: new URLSearchParams(String(init.body)) });
		return new Response(JSON.stringify({ access_token: 'tok', token_type: 'bearer', scope: 'repo' }), { status: 200 });
	};
});

/** @param {Record<string, string>} form @param {{ origin?: string, path?: string, method?: string }} [o] */
const call = (form, o = {}) =>
	worker.fetch(
		new Request(`https://proxy.example${o.path ?? '/login/oauth/access_token'}`, {
			method: o.method ?? 'POST',
			headers: { Origin: o.origin ?? ORIGIN, 'Content-Type': 'application/x-www-form-urlencoded' },
			body: o.method === 'OPTIONS' ? undefined : new URLSearchParams(form)
		}),
		env
	);

test('the code exchange is sent to GitHub with the secret added, and the token comes back to the editor', async () => {
	const res = await call({ client_id: 'client-1', code: 'c', redirect_uri: 'https://shilo.github.io/whisper-i18n/', code_verifier: 'v' });
	assert.equal(res.status, 200);
	assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
	assert.deepEqual(await res.json(), { access_token: 'tok', token_type: 'bearer', scope: 'repo' });
	assert.equal(sent.length, 1);
	assert.equal(sent[0].url, 'https://github.com/login/oauth/access_token');
	assert.deepEqual(Object.fromEntries(sent[0].body), {
		client_id: 'client-1',
		client_secret: 'secret-1',
		code: 'c',
		redirect_uri: 'https://shilo.github.io/whisper-i18n/',
		code_verifier: 'v'
	});
});

test('nothing else is signed with the secret: another origin, app, path or request is refused before GitHub', async () => {
	assert.equal((await call({ client_id: 'client-1', code: 'c' }, { origin: 'https://evil.example' })).status, 403);
	assert.equal((await call({ client_id: 'other-app', code: 'c' })).status, 400);
	assert.equal((await call({ client_id: 'client-1', refresh_token: 'r' })).status, 400);
	assert.equal((await call({ client_id: 'client-1', code: 'c' }, { path: '/login/device/code' })).status, 404);
	assert.equal(sent.length, 0);
});

test('a preflight from the editor is allowed, and from anywhere else gets no CORS grant', async () => {
	const ok = await call({}, { method: 'OPTIONS' });
	assert.equal(ok.status, 204);
	assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN);
	const other = await call({}, { method: 'OPTIONS', origin: 'https://evil.example' });
	assert.equal(other.headers.get('Access-Control-Allow-Origin'), null);
});
