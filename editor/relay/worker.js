// The sign-in relay behind "Continue with GitHub" in the hosted editor. GitHub's OAuth device-flow
// endpoints send no CORS headers, so this forwards those two endpoints and adds them.
// Requests carry sign-in codes and the last response carries the user's access token: never log or store either one.
const ALLOWED_PATHS = new Set(['/login/device/code', '/login/oauth/access_token']);
const ALLOWED_ORIGINS = new Set(['https://shilo.github.io', 'http://localhost:5173', 'http://localhost:4173']);

export default {
	async fetch(req) {
		const origin = req.headers.get('Origin');
		if (!ALLOWED_ORIGINS.has(origin)) return new Response('Forbidden', { status: 403 });
		const cors = {
			'Access-Control-Allow-Origin': origin,
			'Access-Control-Allow-Methods': 'POST, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type, Accept',
			'Access-Control-Max-Age': '86400',
			'Cache-Control': 'no-store',
			Vary: 'Origin'
		};
		if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
		const { pathname } = new URL(req.url);
		if (req.method !== 'POST' || !ALLOWED_PATHS.has(pathname)) {
			return new Response('Not found', { status: 404, headers: cors });
		}
		const res = await fetch('https://github.com' + pathname, {
			method: 'POST',
			body: await req.text(),
			headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }
		});
		return new Response(await res.text(), {
			status: res.status,
			headers: { ...cors, 'Content-Type': 'application/json' }
		});
	}
};
