import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { api, listBranches, listLocaleFiles, listTree, listUserRepos, readFile, submit } from '../src/lib/github.js';
import { makeDoc, LocaleDoc } from './helpers.js';

// A fake GitHub API: routes are "METHOD /path" -> handler(body) returning [status, json or bytes].
// Moving a branch (PATCH) succeeds unless a test says otherwise.
/** @type {Record<string, (body: any) => [number, any]>} */
let routes;
/** @type {{ method: string, path: string, body: any }[]} */
let calls;

beforeEach(() => {
	routes = {};
	calls = [];
	globalThis.fetch = async (url, init = {}) => {
		const path = String(url).replace('https://api.github.com', '');
		const method = init.method || 'GET';
		const body = init.body ? JSON.parse(init.body) : undefined;
		calls.push({ method, path, body });
		const route = routes[`${method} ${path.split('?')[0]}`] ?? (method === 'PATCH' && (() => [200, {}]));
		const [status, json] = route ? route(body) : [404, { message: 'Not Found' }];
		// Raw file contents are bytes, as GitHub sends them.
		return new Response(status === 204 ? null : json instanceof Uint8Array ? json : JSON.stringify(json), { status });
	};
});

const listing = (files) => () => [200, files.map(([name, sha, type = 'file']) => ({ name, sha, type, path: `src/locales/${name}` }))];
const writes = () => calls.filter((c) => c.method !== 'GET');

test('listLocaleFiles keeps files named like a language and reports the other .json files', async () => {
	routes['GET /repos/o/app/contents/src/locales'] = listing([
		['en.json', 's1'],
		['pt_BR.json', 's2'],
		['notes.json', 's3'],
		['README.md', 's4'],
		['fr.json', 's5', 'dir'],
		['pt-BR.json', 's6']
	]);
	const { files, skipped } = await listLocaleFiles('t', 'o/app', 'main', 'src/locales');
	assert.deepEqual(
		files.map((f) => f.name),
		['en.json', 'pt-BR.json']
	);
	assert.deepEqual(files[0], { name: 'en.json', path: 'src/locales/en.json', sha: 's1' });
	assert.deepEqual(skipped, ['pt_BR.json', 'notes.json']);
});

/** A repository with en and fr on main, and the write endpoints a submit needs. */
function repo(target = 'o/app') {
	routes['GET /repos/o/app/contents/src/locales'] = listing([
		['en.json', 'sha-en'],
		['fr.json', 'sha-fr'],
		['de.json', 'sha-de']
	]);
	routes['GET /repos/o/app/git/ref/heads/main'] = () => [200, { object: { sha: 'base' } }];
	routes[`POST /repos/${target}/git/refs`] = () => [201, {}];
	routes[`GET /repos/${target}/git/commits/base`] = () => [200, { tree: { sha: 'tree0' } }];
	routes[`POST /repos/${target}/git/trees`] = () => [201, { sha: 'tree1' }];
	routes[`POST /repos/${target}/git/commits`] = () => [201, { sha: 'next' }];
	routes['POST /repos/o/app/pulls'] = () => [201, { html_url: 'https://github.com/o/app/pull/7', number: 7 }];
}

const options = (files, more = {}) => ({
	token: 't',
	repo: 'o/app',
	branch: 'main',
	dir: 'src/locales',
	mode: /** @type {const} */ ('pr'),
	files,
	title: 'Update translations',
	body: '',
	canPush: true,
	...more
});

test('a file changed on the branch since loading stops submit before anything is written', async () => {
	repo();
	const files = [{ path: 'src/locales/fr.json', text: '{}', sha: 'sha-fr-old' }];
	await assert.rejects(submit(options(files)), { status: 409, conflict: true, message: /fr\.json changed on main since you loaded it/ });
	assert.deepEqual(writes(), []);
});

test('only the changed files go into the commit tree', async () => {
	repo();
	const doc = makeDoc({ en: { a: 'A' }, fr: { a: 'Ah' }, de: { a: 'Ach' } });
	doc.set('fr', 'a', 'Ahh');
	const files = doc.outputFiles().map((f) => ({ path: f.path, text: f.text, sha: `sha-${f.lang}` }));
	await submit(options(files, { mode: 'commit' }));
	const tree = calls.find((c) => c.path === '/repos/o/app/git/trees');
	assert.deepEqual(
		tree?.body.tree.map((t) => t.path),
		['src/locales/fr.json']
	);
	assert.equal(tree?.body.base_tree, 'tree0');
	assert.deepEqual(calls.at(-1), { method: 'PATCH', path: '/repos/o/app/git/refs/heads/main', body: { sha: 'next', force: false } });
});

test('without push access the branch goes to a fork and the pull request targets the original repository', async () => {
	repo('me/app');
	routes['POST /repos/o/app/forks'] = () => [202, { full_name: 'me/app', owner: { login: 'me' } }];
	const files = [{ path: 'src/locales/fr.json', text: '{}', sha: 'sha-fr' }];
	const result = await submit(options(files, { canPush: false }));
	assert.deepEqual(result, { mode: 'pr', url: 'https://github.com/o/app/pull/7', number: 7 });
	const ref = calls.find((c) => c.method === 'POST' && c.path === '/repos/me/app/git/refs');
	const branch = ref?.body.ref.replace('refs/heads/', '');
	assert.match(branch, /^whisper\/translations-/);
	assert.ok(calls.some((c) => c.method === 'PATCH' && c.path === `/repos/me/app/git/refs/heads/${branch}`));
	assert.ok(!calls.some((c) => c.method !== 'GET' && c.path.startsWith('/repos/o/app/git/')), 'nothing written to the original');
	const pr = calls.find((c) => c.path === '/repos/o/app/pulls');
	assert.deepEqual(pr?.body, { title: 'Update translations', body: '', head: `me:${branch}`, base: 'main', maintainer_can_modify: true });
});

test('a file that changes right after the check is not overwritten', async () => {
	repo();
	let head = 'base';
	const listed = routes['GET /repos/o/app/contents/src/locales'];
	routes['GET /repos/o/app/git/ref/heads/main'] = () => [200, { object: { sha: head } }];
	routes['GET /repos/o/app/git/commits/theirs'] = () => [200, { tree: { sha: 'tree-theirs' } }];
	routes['GET /repos/o/app/contents/src/locales'] = () => {
		head = 'theirs'; // someone pushes a moment after the versions were read
		return listed();
	};
	routes['PATCH /repos/o/app/git/refs/heads/main'] = () => {
		const parents = calls.find((c) => c.path === '/repos/o/app/git/commits')?.body.parents;
		return parents[0] === head ? [200, {}] : [422, { message: 'Update is not a fast forward' }];
	};
	const files = [{ path: 'src/locales/fr.json', text: '{}', sha: 'sha-fr' }];
	await assert.rejects(submit(options(files, { mode: 'commit' })), { conflict: true });
	assert.match(calls.find((c) => c.path.includes('/contents/'))?.path ?? '', /ref=base$/, 'versions are read at the parent commit');
});

/**
 * GitHub with a memory: branches, commits and pull requests. `lose` names the request that is
 * carried out while its answer never arrives, once.
 */
function remembering(target = 'o/app') {
	repo(target);
	/** @type {any} */
	const s = { refs: { main: 'base' }, trees: { base: 'tree0' }, pulls: [], lose: '' };
	const arrive = (what, answer) => {
		if (s.lose !== what) return answer;
		s.lose = '';
		throw new TypeError('Failed to fetch');
	};
	const at = `/repos/${target}/git`;
	const branch = () => decodeURIComponent(calls.at(-1)?.path.split('/heads/')[1] ?? '');
	routes[`POST ${at}/refs`] = (b) => {
		const name = b.ref.replace('refs/heads/', '');
		if (s.refs[name]) return [422, { message: 'Reference already exists' }];
		s.refs[name] = b.sha;
		routes[`GET ${at}/ref/heads/${name}`] = () => [200, { object: { sha: s.refs[name] } }];
		routes[`PATCH ${at}/refs/heads/${name}`] = (b) => ((s.refs[branch()] = b.sha), arrive('move', [200, {}]));
		return arrive('branch', [201, {}]);
	};
	routes[`POST ${at}/trees`] = (b) => [201, { sha: `${b.base_tree}+${b.tree.map((t) => t.content)}` }];
	routes[`POST ${at}/commits`] = (b) => {
		const sha = `c${Object.keys(s.trees).length}`;
		s.trees[sha] = b.tree;
		routes[`GET ${at}/commits/${sha}`] = () => [200, { tree: { sha: b.tree } }];
		return [201, { sha }];
	};
	routes['GET /repos/o/app/pulls'] = () => {
		const head = new URL('https://x' + calls.at(-1)?.path).searchParams.get('head');
		return [200, s.pulls.filter((p) => p.head === head)];
	};
	routes['POST /repos/o/app/pulls'] = (b) => {
		const number = s.pulls.length + 1;
		const pull = { number, html_url: `https://github.com/o/app/pull/${number}`, title: b.title, body: b.body, head: b.head.includes(':') ? b.head : `o:${b.head}` };
		s.pulls.push(pull);
		routes[`PATCH /repos/o/app/pulls/${number}`] = (b) => [200, Object.assign(pull, b)];
		return arrive('pull', [201, pull]);
	};
	return s;
}
const commits = () => calls.filter((c) => c.method === 'POST' && c.path.endsWith('/git/commits'));
const french = (text) => [{ path: 'src/locales/fr.json', text, sha: 'sha-fr' }];

for (const lose of ['branch', 'move', 'pull']) {
	test(`trying again after a lost answer (${lose}) gives one branch, one commit and one pull request`, async () => {
		const s = remembering();
		s.lose = lose;
		const o = options(french('{"a":"1"}'), { attempt: {} });
		await assert.rejects(submit(o), { status: 0 });
		// The attempt is stored with the draft, so it goes through JSON.
		const again = { ...o, attempt: JSON.parse(JSON.stringify(o.attempt)) };
		assert.equal((/** @type {any} */ (await submit(again))).number, 1);
		assert.equal(s.pulls.length, 1);
		assert.equal(Object.keys(s.refs).length, 2, 'main and one branch');
		assert.equal(commits().length, 1);
	});
}

test('edits made before trying again go to the same pull request, from a fork too', async () => {
	const s = remembering('me/app');
	routes['POST /repos/o/app/forks'] = () => [202, { full_name: 'me/app', owner: { login: 'me' } }];
	s.lose = 'pull';
	const o = options(french('{"a":"1"}'), { canPush: false, attempt: {} });
	await assert.rejects(submit(o), { status: 0 });
	const result = await submit({ ...o, title: 'Better title', files: french('{"a":"2"}') });
	assert.equal(/** @type {any} */ (result).number, 1);
	assert.equal(s.pulls.length, 1);
	assert.equal(s.pulls[0].title, 'Better title');
	const [first, second] = commits();
	assert.deepEqual(first.body.parents, ['base']);
	assert.deepEqual(second.body.parents, ['c1', 'base'], 'on top of the first try');
	assert.ok(calls.filter((c) => c.method === 'PATCH').every((c) => c.body.force !== true));
});

test('a branch someone else has committed to since is left alone', async () => {
	const s = remembering();
	s.lose = 'move';
	const o = options(french('{"a":"1"}'), { attempt: {} });
	await assert.rejects(submit(o), { status: 0 });
	const name = /** @type {any} */ (o.attempt).branch;
	s.refs[name] = 'maintainer';
	o.attempt = { .../** @type {any} */ (o.attempt), branch: name };
	const now = Date;
	globalThis.Date = /** @type {any} */ (class extends now { constructor() { super(now.now() + 5000); } });
	try {
		await submit(o);
	} finally {
		globalThis.Date = now;
	}
	assert.equal(s.refs[name], 'maintainer');
	assert.notEqual(s.pulls[0].head, `o:${name}`);
});

test('GitHub errors map to messages a translator can act on', async () => {
	const cases = [
		[401, '', '/user', 'GitHub rejected the token. Sign in again.'],
		[403, 'API rate limit exceeded', '/user', 'GitHub rate limit reached. Wait a few minutes and try again.'],
		[403, 'Resource not accessible by integration', '/repos/o/app/pulls', 'GitHub returned 403: Resource not accessible by integration.'],
		[404, '', '/repos/o/app/contents/src', 'That folder or branch was not found. Check both names.'],
		[404, '', '/repos/o/app/git/ref/heads/x', 'That branch was not found. Check its name.'],
		[404, '', '/repos/o/app', /^Repository not found\./],
		[409, '', '/repos/o/app/git/refs/heads/main', /^Someone else changed the branch/],
		[422, 'Update is not a fast forward', '/repos/o/app/git/refs/heads/main', /^Someone else changed the branch/],
		[422, 'Validation Failed', '/repos/o/app/pulls', 'GitHub returned 422: Validation Failed.']
	];
	for (const [status, message, path, expected] of cases) {
		routes[`GET ${path}`] = () => [status, { message }];
		await assert.rejects(api('t', path), (e) => {
			assert.equal(e.status, status);
			// The review offers to read the files again exactly when the branch has moved.
			assert.equal(e.conflict, /^Someone else/.test(e.message));
			if (typeof expected === 'string') assert.equal(e.message, expected);
			else assert.match(e.message, expected);
			return true;
		});
	}
});

test('a file with a byte order mark is read, edited and sent back with it, every other byte unchanged', async () => {
	repo();
	const original = '﻿{\r\n    "a": "Ah",\r\n    "b": "Bé"\r\n}';
	const bytes = new TextEncoder().encode(original);
	assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
	routes['GET /repos/o/app/contents/src/locales/fr.json'] = () => [200, bytes];
	const text = await readFile('t', 'o/app', 'main', 'src/locales/fr.json');
	assert.equal(text, original);
	const doc = new LocaleDoc([{ name: 'fr.json', path: 'src/locales/fr.json', sha: 'sha-fr', text }], 'src/locales', 'fr');
	doc.set('fr', 'a', 'Ahh');
	const files = doc.outputFiles().map((f) => ({ path: f.path, text: f.text, sha: f.sha }));
	await submit(options(files, { mode: 'commit' }));
	const sent = calls.find((c) => c.path === '/repos/o/app/git/trees')?.body.tree[0].content;
	const expected = new TextEncoder().encode(original.replace('"Ah"', '"Ahh"'));
	assert.deepEqual([...new TextEncoder().encode(sent)], [...expected]);
});

test('the account’s repositories are listed by last push, up to three pages, and asked for once per token', async () => {
	const page = (n, count) => Array.from({ length: count }, (_, i) => ({ full_name: `me/repo-${n}-${i}` }));
	routes['GET /user/repos'] = () => {
		const n = Number(new URL('https://x' + calls.at(-1).path).searchParams.get('page'));
		return [200, n === 1 ? page(1, 100) : page(2, 3)];
	};
	const names = await listUserRepos('token-a');
	assert.equal(names.length, 103);
	assert.equal(names[0], 'me/repo-1-0');
	assert.match(calls[0].path, /sort=pushed/);
	assert.equal(calls.length, 2);
	await listUserRepos('token-a');
	assert.equal(calls.length, 2, 'cached for the token');

	// A failure gives no suggestions, and the next call asks again.
	routes['GET /user/repos'] = () => [500, { message: 'down' }];
	assert.deepEqual(await listUserRepos('token-b'), []);
	routes['GET /user/repos'] = () => [200, page(1, 1)];
	assert.deepEqual(await listUserRepos('token-b'), ['me/repo-1-0']);
});

test('listTree lists every file of a branch in one request, and says when GitHub cut it short', async () => {
	routes['GET /repos/o/app/git/trees/HEAD'] = () => [200, { tree: [{ path: 'src/locales/en.json', type: 'blob', sha: 's' }], truncated: true }];
	const listed = await listTree('t', 'o/app', 'HEAD');
	assert.deepEqual(listed, { tree: [{ path: 'src/locales/en.json', type: 'blob', sha: 's' }], truncated: true });
	assert.deepEqual(
		calls.map((c) => c.path),
		['/repos/o/app/git/trees/HEAD?recursive=1']
	);
	await assert.rejects(listTree('t', 'o/app', 'nope'), { status: 404, message: 'That branch was not found. Check its name.' });
});

test('listBranches asks once per repository, and again after a failure', async () => {
	routes['GET /repos/o/app/branches'] = () => [200, [{ name: 'main' }, { name: 'dev' }]];
	assert.deepEqual(await listBranches('t', 'o/app'), ['main', 'dev']);
	assert.deepEqual(await listBranches('t', 'o/app'), ['main', 'dev']);
	assert.equal(calls.length, 1);
	assert.deepEqual(await listBranches('t', 'o/gone'), []);
	routes['GET /repos/o/gone/branches'] = () => [200, [{ name: 'trunk' }]];
	assert.deepEqual(await listBranches('t', 'o/gone'), ['trunk']);
});
