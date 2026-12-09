<script>
	import { onMount, untrack, tick } from 'svelte';
	import { auth, config, saveConfig, savePlace, clearSession } from './lib/session.svelte.js';
	import { getRepo, listLocaleFiles, listTree, readFile, submit } from './lib/github.js';
	import { clearWinner, localeFolders } from './lib/detect.js';
	import { LocaleDoc } from './lib/doc.svelte.js';
	import { notify, dismiss } from './lib/toast.svelte.js';
	import { t } from 'whisper-i18n/svelte';
	import { languageName } from './lib/lang.js';
	import { split } from './lib/i18n.js';
	import AppBar from './lib/components/AppBar.svelte';
	import SignIn from './lib/components/SignIn.svelte';
	import { finishRedirect, isRedirect } from './lib/auth.js';
	import ConnectForm from './lib/components/ConnectForm.svelte';
	import Dialog from './lib/components/Dialog.svelte';
	import Toast from './lib/components/Toast.svelte';
	import Icon from './lib/components/Icon.svelte';

	/** @type {'boot' | 'start' | 'connect' | 'loading' | 'editor'} */
	let view = $state('boot');
	/** @type {LocaleDoc | null} */
	let doc = $state.raw(null);
	/** @type {false | 'demo' | 'large'} */
	let demo = $state(false);
	/** The branch in use: the one asked for, or the repository's default branch. */
	let branch = $state('');
	let canPush = $state(false);
	let loadError = $state('');
	/** Why a sign-in that came back from GitHub did not finish, for the sign-in screen. */
	let signInFailed = $state('');
	/** Loading found several locale folders and none clearly the one: the form opens its folder list. */
	let pickFolder = $state(false);
	/** The repository a shared link names (?repo=): its start screen introduces that repository. */
	/** @type {{ repo: string, branch: string, dir: string, source: string } | null} */
	let invite = $state(null);
	/** Language requested by a shared link (?lang=fr): show it next to the source. */
	let focusLang = '';

	// Grid view state
	let query = $state('');
	/** @type {'all' | 'missing' | 'edited'} */
	let filter = $state('all');
	/** @type {string[]} */
	let hidden = $state([]);
	let refresh = $state(0);
	/** @type {typeof import('./lib/components/editor.js') | null} */
	let ui = $state.raw(null);
	/** @type {Promise<unknown> | null} */
	let uiLoading = null;
	const loadUI = () => (uiLoading ??= import('./lib/components/editor.js').then((m) => (ui = m)));
	/** @type {{ focusCell: (key: string, lang: string) => Promise<boolean> } | undefined} */
	let grid = $state();
	/** @type {HTMLInputElement | undefined} */
	let searchEl = $state();

	// Dialogs
	let settingsOpen = $state(false);
	let keyOpen = $state(false);
	/** @type {string | null} */
	let renaming = $state(null);
	let langOpen = $state(false);
	let reviewOpen = $state(false);
	let discardOpen = $state(false);
	let sending = $state(false);
	/** @type {'pr' | 'commit'} */
	let mode = $state(config.mode);

	const draftKey = () => (demo ? `whisper.draft:${demo}` : `whisper.draft:${config.repo}@${branch}:${config.dir}`);

	// ── Start-up ──────────────────────────────────────────────────────
	onMount(async () => {
		// GitHub sending the reader back from sign-in: finish it, and the address is again the
		// one the reader left from, shared-link parameters and all.
		if (isRedirect()) {
			try {
				await finishRedirect();
			} catch (e) {
				signInFailed = e.message;
			}
		}
		const p = new URLSearchParams(location.search);
		if (p.get('repo')) {
			// A shared link describes one repository: what it leaves out takes the defaults,
			// not whatever this browser used last.
			saveConfig({ repo: p.get('repo') ?? '', branch: p.get('branch') || '', dir: p.get('path') || '' });
			invite = { repo: config.repo, branch: config.branch, dir: config.dir, source: config.source };
		}
		focusLang = p.get('lang') || '';
		if (p.has('demo')) return void openDemo(p.get('demo') === 'large');
		if (auth.token) {
			if (config.repo) load();
			else view = 'connect';
		} else {
			view = 'start';
		}
	});

	// Signing in moves the start screen forward.
	$effect(() => {
		if (auth.token && view === 'start') untrack(() => (config.repo ? load() : (view = 'connect')));
	});

	// When a new screen replaces the control that had focus, keyboard users start from its
	// main control (marked data-focus) instead of the top of the page. Not on the first screen.
	let settled = false;
	$effect(() => {
		const v = view;
		doc;
		if (v === 'boot' || v === 'loading') return;
		if (!settled) return void (settled = true);
		tick().then(() => {
			const active = document.activeElement;
			if (active && active !== document.body) return;
			/** @type {HTMLElement | null} */ (document.querySelector('#main [data-focus]'))?.focus();
		});
	});

	// ── Loading ───────────────────────────────────────────────────────
	/**
	 * @param {import('./lib/doc.svelte.js').SourceFile[]} files
	 * @param {string[]} [skipped]  .json files in the folder that are not named like a language
	 * @param {string} [lead]  a note to show first, such as which folder was opened instead
	 */
	async function open(files, skipped = [], lead = '') {
		await loadUI();
		const d = new LocaleDoc(files, config.dir, config.source);
		const raw = readDraft();
		const lost = raw ? d.applyDraft(raw) : [];
		const n = d.changeCount();
		const notes = lead ? [lead] : [];
		if (n) notes.push(t('notes.restored', { count: n }));
		if (lost.length) notes.push(t('notes.lost', { items: describeLost(lost) }));
		if (skipped.length) {
			notes.push(t('notes.skipped', { files: skipped.join(', ') }));
		}
		// Messages about the previous document, and their buttons, do not carry over.
		dismiss('pinned');
		dismiss();
		// A message that names files or lost edits stays until it is closed.
		if (notes.length) notify(notes.join(' '), 'info', n ? { label: t('common.discard'), run: () => (discardOpen = true) } : undefined, !!(lost.length || skipped.length || lead));
		const langs = d.langs;
		hidden = focusLang && langs.includes(focusLang) ? langs.filter((l) => l !== d.source && l !== focusLang) : [];
		query = '';
		filter = 'all';
		doc = d;
		view = 'editor';
	}

	/**
	 * "app.title (fr, de), rename a → x, new key n", at most five, then "and N more".
	 * @param {import('./lib/doc.svelte.js').Lost[]} lost
	 */
	function describeLost(lost) {
		/** @type {Map<string, string[]>} */
		const cells = new Map();
		const items = [];
		for (const l of lost) {
			if (!l.lang) items.push(l.to ? t('notes.lostRename', { from: l.key, to: l.to }) : t('notes.lostNewKey', { key: l.key }));
			else if (cells.has(l.key)) cells.get(l.key)?.push(l.lang);
			else cells.set(l.key, [l.lang]);
		}
		items.unshift(...[...cells].map(([key, langs]) => `${key} (${langs.join(', ')})`));
		return items.length > 5 ? t('notes.andMore', { list: items.slice(0, 5).join(', '), count: items.length - 5 }) : items.join(', ');
	}

	async function load() {
		dismiss('pinned'); // it is about the document being left, also when this load fails
		demo = false;
		view = 'loading';
		loadError = '';
		pickFolder = false;
		loadUI();
		try {
			const token = auth.token;
			// A folder that is not there (moved, mistyped, or remembered from another time) is
			// looked for instead, the same way as an empty one.
			/** @param {string} b */
			const listFolder = (b) =>
				listLocaleFiles(token, config.repo, b, config.dir).catch((e) => {
					if (e.status !== 404) throw e;
					const missing = config.dir;
					saveConfig({ dir: '' });
					return findFolder(token, missing);
				});
			// With no folder given, one listing of every file finds it ("HEAD" is the default branch).
			// With no branch given, a folder can only be listed once the default branch is known.
			const repoInfo = getRepo(token, config.repo);
			const listing = !config.dir ? findFolder(token) : config.branch ? listFolder(config.branch) : undefined;
			// A repository that cannot be read explains the failure better than its folder or branch.
			const [repo, listed] = await Promise.all([repoInfo, listing?.catch((e) => repoInfo.then(() => Promise.reject(e)))]);
			const b = config.branch || repo.defaultBranch;
			const found = listed === undefined ? await listFolder(b) : listed;
			if (!found) return; // several folders: the form asks which
			const { files: list, skipped } = found;
			if (!list.length) throw new Error(t('notes.noFiles', { dir: config.dir, branch: b }));
			savePlace(config.repo, { branch: config.branch, dir: config.dir });
			branch = b;
			canPush = repo.canPush;
			mode = canPush ? config.mode : 'pr';
			const texts = await Promise.all(list.map((f) => readFile(token, config.repo, b, f.path)));
			await open(
				list.map((f, i) => ({ ...f, text: texts[i] })),
				skipped,
				/** @type {{ note?: string }} */ (found).note ?? ''
			);
		} catch (e) {
			if (e.status === 401) {
				clearSession();
				view = 'start';
				notify(t('notes.sessionExpired'), 'error');
				return;
			}
			loadError = e.message;
			view = 'connect';
		}
	}

	/**
	 * Find the locales folder from one listing of the repository's files. Opens the only folder, or
	 * one with more languages than the others; with several as good, it lists them in the form
	 * and resolves to null. `missing` names the folder that was asked for and is not there.
	 * @param {string} token @param {string} [missing]
	 */
	async function findFolder(token, missing = '') {
		const { tree, truncated } = await listTree(token, config.repo, config.branch || 'HEAD');
		const folders = localeFolders(tree, config.source);
		const branchName = config.branch || t('connect.defaultBranch');
		if (!folders.length) throw new Error(t(truncated ? 'connect.tooLarge' : 'connect.noneFound', { branch: branchName }));
		savePlace(config.repo, { folders: folders.map((f) => f.dir) });
		const pick = clearWinner(folders);
		if (!pick) {
			loadError = missing ? `${t('connect.folderMissing', { dir: missing })} ${t('connect.pickFolder')}` : t('connect.pickFolder');
			pickFolder = true;
			view = 'connect';
			return null;
		}
		saveConfig({ dir: pick.dir });
		const note = missing ? t('notes.folderMoved', { missing, dir: pick.dir }) : '';
		return { files: pick.files, skipped: pick.skipped, note };
	}

	async function openDemo(large = false) {
		// The 3000-key stress test is for development; production builds leave it out.
		large = import.meta.env.DEV && large;
		dismiss('pinned');
		view = 'loading';
		demo = large ? 'large' : 'demo';
		const files = import.meta.env.DEV && large ? (await import('./lib/demo-large.js')).largeDemoFiles() : (await import('./lib/demo.js')).demoFiles;
		canPush = true;
		mode = 'pr';
		await open(files);
	}

	function exitDemo() {
		demo = false;
		doc = null;
		history.replaceState(null, '', location.pathname);
		if (!auth.token) view = 'start';
		else if (config.repo) load();
		else view = 'connect';
	}

	/** @param {{ repo: string, branch: string, dir: string }} v */
	function connect(v) {
		saveConfig(v);
		settingsOpen = false;
		load();
	}

	function handleSignOut() {
		clearSession();
		dismiss('pinned');
		doc = null;
		view = 'start';
	}

	// ── Drafts and leaving the page ───────────────────────────────────
	function readDraft() {
		try {
			return JSON.parse(localStorage.getItem(draftKey()) || 'null');
		} catch {
			return null;
		}
	}

	let edits = $derived(doc ? doc.changeCount() : 0);
	let fileCount = $derived(doc && edits ? Object.keys(doc.edits()).length : 0);
	let draftSaved = $state(false);

	// Unsent edits are kept per repository, branch and folder, so a closed tab
	// or a dead phone battery does not lose a translator's work.
	$effect(() => {
		if (!doc || view !== 'editor') return;
		const d = doc;
		d.edits();
		const key = draftKey();
		const n = edits;
		const id = setTimeout(() => {
			try {
				if (n) localStorage.setItem(key, JSON.stringify({ ...d.toDraft(), savedAt: Date.now() }));
				else localStorage.removeItem(key);
				draftSaved = !!n;
			} catch {
				draftSaved = false;
			}
		}, 400);
		return () => clearTimeout(id);
	});

	$effect(() => {
		if (!edits) return;
		/** @param {BeforeUnloadEvent} e */
		const guard = (e) => e.preventDefault();
		addEventListener('beforeunload', guard);
		return () => removeEventListener('beforeunload', guard);
	});

	function discard() {
		if (!doc) return;
		try {
			localStorage.removeItem(draftKey());
		} catch {}
		const files = Object.entries(doc.files)
			.filter(([, f]) => f.parsed)
			.map(([lang, f]) => ({ name: `${lang}.json`, path: f.path, sha: f.sha, text: f.parsed?.text ?? '' }));
		const d = new LocaleDoc(files, doc.dir, doc.source);
		doc = d;
		hidden = hidden.filter((l) => d.langs.includes(l));
		discardOpen = false;
		dismiss('pinned');
		notify(t('notes.discarded'));
	}

	// ── Filtering ─────────────────────────────────────────────────────
	let visibleLangs = $derived(doc ? doc.langs.filter((l) => !hidden.includes(l)) : []);

	// Re-filter when the filter, search or key list changes, but not on every
	// keystroke in a box: a row you are typing into should not vanish.
	let visibleKeys = $derived.by(() => {
		if (!doc) return [];
		const d = doc;
		const keys = d.keys.slice();
		const langs = visibleLangs;
		const q = query.trim().toLowerCase();
		const f = filter;
		refresh;
		return untrack(() =>
			keys.filter((k) => {
				if (f === 'missing' && (d.deleted[k] || !langs.some((l) => d.isMissing(l, k)))) return false;
				if (f === 'edited' && !d.isNewKey(k) && !d.deleted[k] && !langs.some((l) => d.isChanged(l, k))) return false;
				if (!q) return true;
				if (k.toLowerCase().includes(q)) return true;
				return langs.some((l) => d.get(l, k).toLowerCase().includes(q));
			})
		);
	});

	async function nextMissing() {
		if (!doc || !grid) return;
		const d = doc;
		const keys = visibleKeys;
		const targets = visibleLangs.filter((l) => l !== d.source);
		const langs = targets.length ? targets : visibleLangs;
		const active = /** @type {HTMLElement | null} */ (document.activeElement);
		const r0 = active?.dataset?.r ? +active.dataset.r : -1;
		const c0 = active?.dataset?.c ? visibleLangs[+active.dataset.c] : null;
		const order = c0 && langs.includes(c0) ? [c0, ...langs.filter((l) => l !== c0)] : langs;
		for (let i = 1; i <= keys.length; i++) {
			const key = keys[(r0 + i + keys.length) % keys.length];
			if (d.deleted[key]) continue;
			const lang = order.find((l) => d.isMissing(l, key));
			if (lang) return void grid.focusCell(key, lang);
		}
		notify(t('notes.nothingMissing', { langs: langs.map((l) => languageName(l, true)).join(', ') }), 'success');
	}

	/** @param {KeyboardEvent} e */
	function onkeydown(e) {
		if (view !== 'editor' || e.defaultPrevented) return;
		const t = /** @type {HTMLElement} */ (e.target);
		const typing = t.matches('input, textarea, select, [contenteditable]');
		if (e.key === '/' && !typing) {
			e.preventDefault();
			searchEl?.focus();
		} else if (e.altKey && e.code === 'KeyN') {
			e.preventDefault();
			nextMissing();
		}
	}

	/** @param {string} key */
	async function afterKey(key) {
		query = '';
		filter = 'all';
		refresh++;
		await tick();
		const d = doc;
		if (!d) return;
		const lang = d.isMissing(d.source, key) ? d.source : visibleLangs.find((l) => l !== d.source) || d.source;
		grid?.focusCell(key, lang);
	}

	/** @param {string} lang */
	async function afterLang(lang) {
		hidden = hidden.filter((l) => l !== lang);
		notify(t('notes.langAdded', { lang: languageName(lang) }), 'success');
		await tick();
		const d = doc;
		const key = d && visibleKeys.find((k) => !d.deleted[k] && d.isMissing(lang, k));
		if (key) grid?.focusCell(key, lang);
	}

	// ── Sending ───────────────────────────────────────────────────────
	/** @param {{ mode: 'pr' | 'commit', title: string, body: string, files: import('./lib/doc.svelte.js').OutFile[] }} o */
	async function send(o) {
		if (!doc) return;
		sending = true;
		const n = o.files.reduce((s, f) => s + f.changes.length, 0);
		try {
			if (demo) {
				await new Promise((r) => setTimeout(r, 700));
				reviewOpen = false;
				notify(t(o.mode === 'pr' ? 'notes.demoPr' : 'notes.demoCommit', { count: n }), 'success');
				return;
			}
			saveConfig({ mode: o.mode });
			// The pull request is read on GitHub, by the repository's maintainers: in English.
			const body = [
				o.body,
				`${n} ${n === 1 ? 'change' : 'changes'} in ${o.files.map((f) => '`' + f.path + '`').join(', ')}.`,
				'Sent from the [Whisper i18n editor](https://shilo.github.io/whisper-i18n/).'
			]
				.filter(Boolean)
				.join('\n\n');
			const result = await submit({
				token: auth.token,
				repo: config.repo,
				branch,
				dir: config.dir,
				mode: o.mode,
				files: o.files.map((f) => ({ path: f.path, text: f.text, sha: f.sha })),
				title: o.title,
				body,
				canPush
			});
			try {
				localStorage.removeItem(draftKey());
			} catch {}
			reviewOpen = false;
			await load();
			if (result.mode === 'pr') {
				notify(t('notes.prOpened', { number: result.number }), 'success', { label: t('notes.viewOnGitHub'), href: result.url });
			} else {
				notify(t('notes.committed', { branch }), 'success');
			}
		} catch (e) {
			notify(e.message, 'error');
		} finally {
			sending = false;
		}
	}
</script>

<svelte:window {onkeydown} />
<svelte:head><title>{invite ? t('invite.pageTitle', { name: invite.repo.split('/').pop() ?? '' }) : t('app.title')}</title></svelte:head>

<div class="app" class:fill={view === 'editor'}>
	<AppBar
		address={view === 'editor' && !demo ? { repo: config.repo, branch, dir: config.dir } : null}
		demo={!!demo && view === 'editor'}
		onsettings={() => (settingsOpen = true)}
		onsignout={handleSignOut}
		onexitdemo={exitDemo}
	/>

	<main id="main">
		{#if view === 'start'}
			<SignIn ondemo={() => openDemo()} {invite} failed={signInFailed} />
		{:else if view === 'connect'}
			<div class="narrow">
				<section class="panel" aria-labelledby="connect-title">
					<header>
						<h1 id="connect-title">{t('connect.title')}</h1>
						<p class="hint">
							{#each split(t('connect.hint')) as part, i (i)}{#if i % 2}<code>.json</code>{:else}{part}{/if}{/each}
						</p>
					</header>
					{#if loadError}
						<p class="load-error" role="alert">{loadError}</p>
					{/if}
					<div class="panel-body">
						<ConnectForm initial={config} {pickFolder} onsubmit={connect} />
					</div>
				</section>
				<p class="hint aside">
					{#each split(t('connect.tour')) as part, i (i)}{#if i % 2}<button class="link" onclick={() => openDemo()}>{t('common.openDemo')}</button>{:else}{part}{/if}{/each}
				</p>
			</div>
		{:else if view === 'editor' && doc && ui}
			<ui.Toolbar
				{doc}
				bind:query
				bind:filter
				bind:hidden
				bind:searchEl
				onnext={nextMissing}
				onaddkey={() => ((renaming = null), (keyOpen = true))}
				onaddlang={() => (langOpen = true)}
			/>
			{#if doc.keys.length === 0}
				<div class="empty">
					<h2>{t('empty.noStrings')}</h2>
					<p class="hint">{t('empty.addFirst', { lang: languageName(doc.source, true) })}</p>
					<button class="btn solid" onclick={() => ((renaming = null), (keyOpen = true))}><Icon name="plus" size={16} /> {t('empty.addKey')}</button>
				</div>
			{:else if visibleKeys.length === 0}
				<div class="empty">
					<h2>
						{#if query}{t('empty.noMatch', { query })}
						{:else if filter === 'missing'}{t('empty.noneMissing')}
						{:else}{t('empty.noEdits')}{/if}
					</h2>
					<button class="btn" onclick={() => ((query = ''), (filter = 'all'))}>{t('empty.showAll')}</button>
				</div>
			{:else}
				<ui.Grid bind:this={grid} {doc} langs={visibleLangs} keys={visibleKeys} onrename={(k) => ((renaming = k), (keyOpen = true))} />
			{/if}
			<ui.StatusBar {edits} files={fileCount} {draftSaved} ondiscard={() => (discardOpen = true)} onreview={() => (reviewOpen = true)} />
		{:else}
			<div class="skeleton" aria-busy="true">
				<p class="caption" aria-live="polite">
					{#if view === 'loading'}{demo
							? t('loading.demo')
							: !config.dir
								? t('loading.find', { repo: config.repo })
								: config.branch
									? t('loading.repoBranch', { dir: config.dir, repo: config.repo, branch: config.branch })
									: t('loading.repo', { dir: config.dir, repo: config.repo })}{/if}
				</p>
				{#each { length: 9 } as _, i (i)}
					<div class="sk-row"><span></span><span></span><span></span><span></span></div>
				{/each}
			</div>
		{/if}
	</main>
</div>

{#if doc && ui}
	<ui.KeyDialog bind:open={keyOpen} {doc} {renaming} ondone={afterKey} />
	<ui.LangDialog bind:open={langOpen} {doc} ondone={afterLang} />
	<ui.ReviewDialog
		bind:open={reviewOpen}
		bind:mode
		{doc}
		demo={!!demo}
		{canPush}
		{sending}
		repo={demo ? 'sample/fieldnotes' : config.repo}
		branch={demo ? 'main' : branch}
		onsend={send}
	/>
	<Dialog bind:open={discardOpen} title={t('discard.title')}>
		<p>{demo ? t('discard.bodyDemo', { count: edits }) : t('discard.body', { count: edits, branch })}</p>
		{#snippet footer()}
			<button class="btn" onclick={() => (discardOpen = false)}>{t('common.keepEditing')}</button>
			<button class="btn danger" onclick={discard}><Icon name="trash" size={16} /> {t('discard.confirm')}</button>
		{/snippet}
	</Dialog>
{/if}

<Dialog bind:open={settingsOpen} title={demo ? t('bar.demoSettings') : t('settings.title')}>
	{#if doc}
		<div class="field">
			<label class="caption" for="s-source">{t('settings.source')}</label>
			<select
				id="s-source"
				class="input"
				value={doc.source}
				onchange={(e) => {
					doc?.setSource(e.currentTarget.value);
					saveConfig({ source: e.currentTarget.value });
				}}
			>
				{#each doc.langs as l (l)}<option value={l}>{languageName(l)} ({l})</option>{/each}
			</select>
			<p class="hint">{t('settings.sourceHint')}</p>
		</div>
	{/if}
	{#if demo}
		<p class="hint">{t('settings.demoHint')}</p>
		<button class="btn" onclick={() => ((settingsOpen = false), exitDemo())}>{t('common.exitDemo')}</button>
	{:else}
		{#if doc}<hr />{/if}
		{#if doc && edits}
			<p class="hint">{t('settings.draftKept', { count: edits, repo: config.repo })}</p>
		{/if}
		<ConnectForm initial={config} submitLabel={t('connect.openThese')} onsubmit={connect} />
		<hr />
		<button class="btn quiet danger" onclick={() => ((settingsOpen = false), handleSignOut())}><Icon name="out" size={16} /> {t('common.signOut')}</button>
	{/if}
</Dialog>

<Toast />

<style>
	.app {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}
	.app.fill {
		height: 100dvh;
	}
	main {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	.narrow {
		width: min(34rem, 100%);
		margin: 0 auto;
		padding: clamp(1.5rem, 6vw, 4rem) 1rem 3rem;
		display: grid;
		gap: 1rem;
	}
	.panel {
		border: 1px solid var(--rule-strong);
		border-radius: var(--radius);
		background: var(--field);
	}
	.panel > header {
		display: grid;
		gap: 0.25rem;
		padding: 1rem 1.25rem;
		background: var(--paper-2);
		border-bottom: 1px solid var(--rule-strong);
	}
	.panel h1 {
		font-size: var(--t-lg);
	}
	.panel-body {
		padding: 1.25rem;
	}
	.load-error {
		padding: 0.75rem 1.25rem;
		background: var(--alert-wash);
		border-bottom: 1px solid var(--alert);
		color: var(--alert);
	}
	.aside {
		text-align: center;
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--form-ink);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.empty {
		flex: 1;
		display: grid;
		gap: 0.75rem;
		align-content: center;
		justify-items: center;
		padding: 3rem 1rem;
		text-align: center;
	}
	.empty h2 {
		font-size: var(--t-lg);
	}
	hr {
		width: 100%;
		border: 0;
		border-top: 1px dashed var(--rule-strong);
		margin: 0;
	}
	.skeleton {
		padding: 0.75rem;
	}
	.skeleton .caption {
		min-height: 1.75rem;
	}
	.sk-row {
		display: grid;
		grid-template-columns: 14rem repeat(3, 1fr);
		border-bottom: 1px solid var(--rule);
	}
	.sk-row span {
		height: 2.75rem;
		border-right: 1px solid var(--rule);
		background: var(--field);
		animation: breathe 1.4s ease-in-out infinite alternate;
	}
	.sk-row span:first-child {
		background: var(--paper-2);
	}
	@keyframes breathe {
		to {
			opacity: 0.55;
		}
	}
	@media (max-width: 47.99rem) {
		.sk-row {
			grid-template-columns: 1fr;
			margin-bottom: 0.75rem;
			border: 1px solid var(--rule);
		}
		.sk-row span + span {
			display: none;
		}
	}
</style>
