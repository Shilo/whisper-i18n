// The editor's sign-in proxy, a Cloudflare Worker: it turns the code GitHub sends back after
// sign-in into a token. GitHub requires the OAuth App's client secret for that, and its OAuth
// endpoints send no CORS headers, so the browser cannot do it alone.
//
// Variables (Worker → Settings → Variables and Secrets):
//   GITHUB_CLIENT_ID      the OAuth App's Client ID (plain text)
//   GITHUB_CLIENT_SECRET  a client secret of that app (type Secret: encrypted, never shown again)
//
// It stores nothing. It answers only the editor's own origins, and signs only the code
// exchange of this one app with the secret: nothing else can be sent through it.

/** The origins that host the editor: the deployed site, and the local dev and preview servers. */
const ALLOWED_ORIGINS = new Set(['https://shilo.github.io', 'http://localhost:5173', 'http://localhost:4173']);

export default {
	/** @param {Request} req @param {{ GITHUB_CLIENT_ID: string, GITHUB_CLIENT_SECRET: string }} env */
	async fetch(req, env) {
		const origin = req.headers.get('Origin') ?? '';
		const allowed = ALLOWED_ORIGINS.has(origin);
		const cors = {
			'Access-Control-Allow-Methods': 'POST, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type, Accept',
			'Access-Control-Max-Age': '86400',
			Vary: 'Origin',
			...(allowed ? { 'Access-Control-Allow-Origin': origin } : {})
		};
		/** @param {number} status @param {unknown} body */
		const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

		if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
		if (req.method !== 'POST' || new URL(req.url).pathname !== '/login/oauth/access_token') return json(404, { error: 'not_found' });
		if (!allowed) return json(403, { error: 'origin_not_allowed' });

		const form = new URLSearchParams(await req.text());
		const code = form.get('code');
		if (!code || form.get('client_id') !== env.GITHUB_CLIENT_ID) return json(400, { error: 'bad_request' });

		const res = await fetch('https://github.com/login/oauth/access_token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
			body: new URLSearchParams({
				client_id: env.GITHUB_CLIENT_ID,
				client_secret: env.GITHUB_CLIENT_SECRET,
				code,
				redirect_uri: form.get('redirect_uri') ?? '',
				code_verifier: form.get('code_verifier') ?? ''
			})
		});
		return json(res.status, await res.json().catch(() => ({ error: 'bad_response' })));
	}
};
