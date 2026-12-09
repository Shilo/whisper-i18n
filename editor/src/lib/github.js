// Minimal GitHub REST client. Every call goes straight from the browser to
// api.github.com with the user's token; there is no server in between.

import { t } from 'whisper-i18n/svelte';
import { isLocaleFile } from './lang.js';

const API = 'https://api.github.com';

class GitHubError extends Error {
	/** @param {string} message @param {number} status */
	constructor(message, status) {
		super(message);
		this.status = status;
	}
}

/**
 * @param {string} token
 * @param {string} path
 * @param {{ method?: string, body?: unknown, accept?: string, raw?: boolean }} [opts]
 */
export async function api(token, path, opts = {}) {
	const res = await fetch(API + path, {
		method: opts.method || 'GET',
		headers: {
			Accept: opts.accept || 'application/vnd.github+json',
			'X-GitHub-Api-Version': '2022-11-28',
			...(token ? { Authorization: `Bearer ${token}` } : {}),
			...(opts.body ? { 'Content-Type': 'application/json' } : {})
		},
		body: opts.body ? JSON.stringify(opts.body) : undefined,
		cache: 'no-store'
	});
	if (!res.ok) {
		const detail = await res.json().catch(() => ({}));
		throw new GitHubError(explain(res.status, detail.message, path), res.status);
	}
	if (res.status === 204) return null;
	// Decoded by hand: res.text() drops a byte order mark, and the file must keep it.
	return opts.raw ? new TextDecoder('utf-8', { ignoreBOM: true }).decode(await res.arrayBuffer()) : res.json();
}

/** @param {number} status @param {string | undefined} message @param {string} path */
function explain(status, message, path) {
	if (status === 401) return t('errors.token');
	if (status === 403 && /rate limit/i.test(message || '')) return t('errors.rateLimit');
	if (status === 404) {
		if (path.includes('/contents/')) return t('errors.folderNotFound');
		if (path.includes('/git/ref') || path.includes('/git/trees/')) return t('errors.branchNotFound');
		return t('errors.repoNotFound');
	}
	if (status === 409 || (status === 422 && /fast.?forward/i.test(message || ''))) {
		return t('errors.conflict');
	}
	return message ? t('errors.statusMessage', { status, message }) : t('errors.status', { status });
}

/** @param {string} p */
const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');

/** @param {string} token */
export async function getUser(token) {
	const u = await api(token, '/user');
	return { login: u.login, avatar: u.avatar_url };
}

/** @type {Map<string, Promise<string[]>>} */
const reposByToken = new Map();

/**
 * The signed-in account's repositories ("owner/name"), most recently pushed first, for suggestions
 * while typing. Up to three pages of 100; asked once per token for the life of the page.
 * A failure resolves to what was read, and the next call asks again.
 * @param {string} token
 * @returns {Promise<string[]>}
 */
export function listUserRepos(token) {
	let list = reposByToken.get(token);
	if (!list) {
		list = (async () => {
			/** @type {string[]} */
			const names = [];
			try {
				for (let page = 1; page <= 3; page++) {
					const repos = await api(token, `/user/repos?sort=pushed&per_page=100&page=${page}`);
					names.push(...repos.map((/** @type {{ full_name: string }} */ r) => r.full_name));
					if (repos.length < 100) break;
				}
			} catch {
				reposByToken.delete(token);
			}
			return names;
		})();
		reposByToken.set(token, list);
	}
	return list;
}

/**
 * @param {string} token
 * @param {string} repo  "owner/name"
 */
export async function getRepo(token, repo) {
	const r = await api(token, `/repos/${repo}`);
	return { defaultBranch: r.default_branch, canPush: !!r.permissions?.push };
}

/**
 * What a shared link shows before sign-in: the repository as anyone can see it, with no token.
 * @param {string} repo  "owner/name"
 */
export async function getRepoCard(repo) {
	const r = await api('', `/repos/${repo}`);
	return {
		name: r.name,
		fullName: r.full_name,
		owner: r.owner.login,
		avatar: r.owner.avatar_url,
		description: r.description || '',
		url: r.html_url,
		defaultBranch: r.default_branch
	};
}

/**
 * Every file of the repository on a branch ("HEAD" for the default branch), in one request.
 * `truncated` is true when GitHub cut a very large repository's listing short.
 * @param {string} token @param {string} repo @param {string} ref
 * @returns {Promise<{ tree: { path: string, type: string, sha: string }[], truncated: boolean }>}
 */
export async function listTree(token, repo, ref) {
	const r = await api(token, `/repos/${repo}/git/trees/${encodePath(ref)}?recursive=1`);
	return { tree: r.tree, truncated: !!r.truncated };
}

/** @type {Map<string, Promise<string[]>>} */
const branchesByRepo = new Map();

/**
 * The repository's branch names (up to 100), for the branch picker: asked once per repository
 * for the life of the page. A failure resolves to none, and the next call asks again.
 * @param {string} token @param {string} repo
 * @returns {Promise<string[]>}
 */
export function listBranches(token, repo) {
	const key = `${token}\n${repo}`;
	let list = branchesByRepo.get(key);
	if (!list) {
		list = api(token, `/repos/${repo}/branches?per_page=100`).then(
			(bs) => bs.map((/** @type {{ name: string }} */ b) => b.name),
			() => (branchesByRepo.delete(key), [])
		);
		branchesByRepo.set(key, list);
	}
	return list;
}

/**
 * List the locale files (named like a language tag) in a folder with their blob SHAs.
 * `skipped` names the other `.json` files, such as notes.json or pt_BR.json.
 * @param {string} token @param {string} repo @param {string} branch @param {string} dir
 * @returns {Promise<{ files: { name: string, path: string, sha: string }[], skipped: string[] }>}
 */
export async function listLocaleFiles(token, repo, branch, dir) {
	const items = await api(token, `/repos/${repo}/contents/${encodePath(dir)}?ref=${encodeURIComponent(branch)}`);
	if (!Array.isArray(items)) throw new GitHubError(t('errors.notFolder', { dir }), 400);
	const json = items.filter((i) => i.type === 'file' && i.name.endsWith('.json'));
	return {
		files: json.filter((i) => isLocaleFile(i.name)).map((i) => ({ name: i.name, path: i.path, sha: i.sha })),
		skipped: json.filter((i) => !isLocaleFile(i.name)).map((i) => i.name)
	};
}

/** @param {string} token @param {string} repo @param {string} branch @param {string} path */
export function readFile(token, repo, branch, path) {
	return api(token, `/repos/${repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(branch)}`, {
		accept: 'application/vnd.github.raw+json',
		raw: true
	});
}

/**
 * Commit whole-file contents on top of `parent` and move `branch` to it.
 * Uses inline tree content, so the commit costs three requests however many files change.
 * @param {string} token @param {string} repo @param {string} branch @param {string} parent
 * @param {{ path: string, text: string }[]} files @param {string} message
 */
async function commitFiles(token, repo, branch, parent, files, message) {
	const commit = await api(token, `/repos/${repo}/git/commits/${parent}`);
	const tree = await api(token, `/repos/${repo}/git/trees`, {
		method: 'POST',
		body: {
			base_tree: commit.tree.sha,
			tree: files.map((f) => ({ path: f.path, mode: '100644', type: 'blob', content: f.text }))
		}
	});
	const next = await api(token, `/repos/${repo}/git/commits`, {
		method: 'POST',
		body: { message, tree: tree.sha, parents: [parent] }
	});
	await api(token, `/repos/${repo}/git/refs/heads/${encodePath(branch)}`, {
		method: 'PATCH',
		body: { sha: next.sha, force: false }
	});
	return next.sha;
}

/** @param {string} token @param {string} repo @param {string} branch */
async function headSha(token, repo, branch) {
	const ref = await api(token, `/repos/${repo}/git/ref/heads/${encodePath(branch)}`);
	return ref.object.sha;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Submit edited locale files as a pull request or a direct commit.
 *
 * Before writing, the current SHAs of the touched files are compared with the
 * SHAs seen at load time, so the editor never overwrites changes someone else
 * pushed in the meantime. Contributors without push access get a fork.
 *
 * @param {{
 *   token: string, repo: string, branch: string, dir: string, mode: 'pr' | 'commit',
 *   files: { path: string, text: string, sha: string | null }[],
 *   title: string, body: string, canPush: boolean
 * }} o
 * @returns {Promise<{ mode: 'pr', url: string, number: number } | { mode: 'commit', sha: string }>}
 */
export async function submit(o) {
	const { files: current } = await listLocaleFiles(o.token, o.repo, o.branch, o.dir);
	const shaByPath = new Map(current.map((f) => [f.path, f.sha]));
	const stale = o.files.filter((f) => (shaByPath.get(f.path) ?? null) !== f.sha);
	if (stale.length) {
		throw new GitHubError(
			t('errors.stale', { files: stale.map((f) => f.path.split('/').pop()).join(', '), branch: o.branch }),
			409
		);
	}

	const base = await headSha(o.token, o.repo, o.branch);

	if (o.mode === 'commit') {
		const sha = await commitFiles(o.token, o.repo, o.branch, base, o.files, o.title);
		return { mode: 'commit', sha };
	}

	// Pull request: write to a new branch in the repository, or in the user's fork.
	let target = o.repo;
	let headOwner = '';
	if (!o.canPush) {
		const fork = await api(o.token, `/repos/${o.repo}/forks`, { method: 'POST', body: { default_branch_only: true } });
		target = fork.full_name;
		headOwner = fork.owner.login;
	}
	const branch = `whisper/translations-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`;
	// A fresh fork can take a few seconds before it accepts writes.
	for (let attempt = 0; ; attempt++) {
		try {
			await api(o.token, `/repos/${target}/git/refs`, {
				method: 'POST',
				body: { ref: `refs/heads/${branch}`, sha: base }
			});
			break;
		} catch (e) {
			if (target === o.repo || attempt >= 8) throw e;
			await wait(1500);
		}
	}
	await commitFiles(o.token, target, branch, base, o.files, o.title);
	const pr = await api(o.token, `/repos/${o.repo}/pulls`, {
		method: 'POST',
		body: {
			title: o.title,
			body: o.body,
			head: headOwner ? `${headOwner}:${branch}` : branch,
			base: o.branch,
			maintainer_can_modify: true
		}
	});
	return { mode: 'pr', url: pr.html_url, number: pr.number };
}
