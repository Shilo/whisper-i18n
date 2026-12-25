<script>
	import { onMount, untrack, tick } from 'svelte';
	import { auth, config, saveConfig, savePlace, clearSession } from './lib/session.svelte.js';
	import { getRepo, listLocaleFiles, listTree, readFile, submit } from './lib/github.js';
	import { clearWinner, localeFolders } from './lib/detect.js';
	import { LocaleDoc } from './lib/doc.svelte.js';
	import { readDraft, saveDraft, removeDraft, hasUnstored } from './lib/drafts.svelte.js';
	import { columns, editedFiles, firstLanguage, gapLanguages, isPair, keepTarget, languageToAdd, linkedLanguage, nextGap, rows } from './lib/view.js';
	import { notify, dismiss } from './lib/toast.svelte.js';
	import { t } from 'whisper-i18n/svelte';
	import { languageName } from './lib/lang.js';
	import { split } from './lib/i18n.js';
	import AppBar from './lib/components/AppBar.svelte';
	import SignIn from './lib/components/SignIn.svelte';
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
	/** Loading found several locale folders and none clearly the one: the form opens its folder list. */
	let pickFolder = $state(false);
	/** The repository a shared link names (?repo=): its start screen introduces that repository. */
	/** @type {{ repo: string, branch: string, dir: string, source: string, lang: string } | null} */
	let invite = $state(null);
	/** The language a shared link asks for (?lang=fr), until what it leads to has opened. */
	let link = { lang: '', to: '' };
	/** Where the document on screen came from: the key of its draft, and what tells reading it again from opening another. */
	let place = '';

	// Grid view state
	let query = $state('');
	/** @type {import('./lib/view.js').Filter} */
	let filter = $state('all');
	/** The one language shown next to the source; '' shows every language that is not hidden. */
	let target = $state('');
	/** @type {string[]} */
	let hidden = $state([]);
	/** The box used last: Next missing goes on from there after a click in the toolbar. */
	/** @type {import('./lib/view.js').Cell | null} */
	let last = null;
	/** Languages known to have nothing missing, so that filling the last gap is said once. */
	const finished = new Set();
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
	/** The code the "Add a language" dialog starts with. */
	let newLang = $state('');
	let reviewOpen = $state(false);
	let discardOpen = $state(false);
	let sending = $state(false);
	/** Why the last send failed; `status` as GitHub answered it. */
	/** @type {{ message: string, status?: number, conflict?: boolean } | null} */
	let sendError = $state(null);
	/** The pull request title or commit message as typed; null while the review words it itself. */
	/** @type {string | null} */
	let title = $state(null);
	/** The note for the reviewer. */
	let note = $state('');
	/** What a failed send already did on GitHub, for the next try to go on with. */
	/** @type {import('./lib/github.js').Attempt} */
	let attempt = {};
	/** What was sent, shown in the review dialog until it is closed. */
	/** @type {{ title?: string, text: string, href?: string } | null} */
	let sent = $state(null);
	/** @type {'pr' | 'commit'} */
	let mode = $state(config.mode);

	const draftKey = () => (demo ? `whisper.draft:${demo}` : `whisper.draft:${config.repo}@${branch}:${config.dir}`);

	// ── Start-up ──────────────────────────────────────────────────────
	onMount(() => {
		const p = new URLSearchParams(location.search);
		if (p.get('repo')) {
			// A shared link describes one repository: what it leaves out takes the defaults,
			// not whatever this browser used last.
			saveConfig({ repo: p.get('repo') ?? '', branch: p.get('branch') || '', dir: p.get('path') || '' });
			invite = { repo: config.repo, branch: config.branch, dir: config.dir, source: config.source, lang: p.get('lang') || '' };
		}
		link = { lang: p.get('lang') || '', to: p.has('demo') ? 'demo' : p.get('repo') ? config.repo : '' };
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
		const again = place === draftKey();
		place = draftKey();
		const raw = readDraft(place);
		const lost = raw ? d.applyDraft(raw) : [];
		title = raw?.title ?? null;
		note = raw?.note ?? '';
		attempt = raw?.attempt ?? {};
		const n = again ? 0 : d.changeCount();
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
		const asked = linkedLanguage(link, demo ? 'demo' : config.repo);
		if (asked) link.lang = '';
		if (!again) {
			target = firstLanguage(d, {
				asked,
				last: demo ? undefined : config.places[config.repo]?.lang,
				canPush: canPush && !demo,
				languages: navigator.languages,
				otherwise: demo ? 'fr' : ''
			});
			hidden = [];
			last = null;
		} else if (target === d.source || !d.langs.includes(target)) {
			target = ''; // a language added here is not in the repository until it is merged
		}
		newLang = languageToAdd(d, asked);
		finished.clear();
		for (const l of d.langs) if (!d.missingCount(l)) finished.add(l);
		query = '';
		filter = target && d.missingCount(target) ? 'missing' : 'all';
		doc = d;
		view = 'editor';
		if (newLang) langOpen = true;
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
		keepDraft();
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
		keepDraft();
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
		keepDraft();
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
		keepDraft();
		clearSession();
		dismiss('pinned');
		doc = null;
		view = 'start';
	}

	// ── Drafts and leaving the page ───────────────────────────────────
	let edits = $derived(doc ? doc.changeCount() : 0);
	let files = $derived(doc ? editedFiles(doc) : { count: 0, names: '' });
	/** @type {'' | 'saved' | 'failed'} */
	let draft = $state('');

	// The draft is stored a moment after the last change, and at once before the document or the
	// page goes away. `waiting`: a change is not stored yet.
	let waiting = 0;
	/** @param {boolean} [always]  also when no edit changed */
	function keepDraft(always = false) {
		if (!doc || !(waiting || always)) return;
		clearTimeout(waiting);
		waiting = 0;
		if (!doc.changeCount()) {
			removeDraft(place);
			draft = '';
		} else draft = saveDraft(place, { ...doc.toDraft(), title, note, attempt }) ? 'saved' : 'failed';
	}
	$effect(() => {
		if (!doc || view !== 'editor') return;
		doc.edits();
		title;
		note;
		waiting = window.setTimeout(keepDraft, 400);
		return () => clearTimeout(waiting);
	});

	/** Back to the files as they were read: the edits were sent, or thrown away. */
	function clearEdits() {
		if (!doc) return;
		removeDraft(place);
		doc = doc.unedited();
		title = null;
		note = '';
		attempt = {};
	}

	$effect(() => {
		if (!edits && !hasUnstored()) return;
		/** @param {BeforeUnloadEvent} e */
		const guard = (e) => e.preventDefault();
		addEventListener('beforeunload', guard);
		return () => removeEventListener('beforeunload', guard);
	});

	function discard() {
		clearEdits();
		const langs = doc?.langs ?? [];
		hidden = hidden.filter((l) => langs.includes(l));
		if (!langs.includes(target)) target = '';
		if (filter === 'edited') filter = 'all';
		discardOpen = false;
		dismiss('pinned');
		notify(t('notes.discarded'));
	}

	// ── What the grid shows ───────────────────────────────────────────
	// Columns and rows are worked out again when the language, filter, search, or list of keys or
	// languages changes, but not on a keystroke in a box: a row being typed in stays where it is.
	let visibleLangs = $derived.by(() => {
		if (!doc) return [];
		const d = doc;
		return columns(d, target, hidden, filter === 'edited' ? untrack(() => Object.keys(d.edits())) : []);
	});
	let visibleKeys = $derived.by(() => {
		if (!doc) return [];
		const d = doc;
		const keys = d.keys.slice();
		const o = { langs: visibleLangs, target, filter, query };
		return untrack(() => rows(d, keys, o));
	});

	/** Show one language next to the source, or every language (''), and remember it for this repository. */
	/** @param {string} lang */
	function pickLanguage(lang) {
		target = lang;
		if (last && lang) last = { key: last.key, lang };
		if (!demo) savePlace(config.repo, { lang });
	}

	/** @param {string} lang */
	function changeSource(lang) {
		if (!doc) return;
		const before = doc.source;
		doc.setSource(lang);
		saveConfig({ source: lang });
		const next = keepTarget(doc, target, before);
		if (next !== target) pickLanguage(next);
	}

	/** Start on one language: its gaps, from the top. */
	/** @param {string} lang */
	async function work(lang) {
		pickLanguage(lang);
		query = '';
		filter = 'missing';
		last = null;
		await tick();
		nextMissing();
	}

	async function nextMissing() {
		if (!doc) return;
		const d = doc;
		const langs = gapLanguages(d, target, visibleLangs);
		let gap = nextGap(d, visibleKeys, langs, last);
		if (!gap && langs.some((l) => d.missingCount(l))) {
			// The search or filter hides the gaps that are left.
			query = '';
			filter = filter === 'missing' ? 'all' : 'missing';
			await tick();
			gap = nextGap(d, visibleKeys, langs, last);
		}
		if (gap) grid?.focusCell(gap.key, gap.lang);
		else nothingMissing(langs);
	}

	/** @param {string[]} langs */
	function nothingMissing(langs) {
		for (const l of langs) finished.add(l);
		const names = langs.map((l) => languageName(l, true)).join(', ');
		notify(t('notes.nothingMissing', { langs: names }), 'success', edits ? { label: t('status.review'), run: review } : undefined);
	}

	/** A box was left after a change: say so when it was the last gap of its language. */
	/** @param {string} lang */
	function filled(lang) {
		if (!doc) return;
		if (doc.missingCount(lang)) finished.delete(lang);
		else if (!finished.has(lang)) nothingMissing([lang]);
	}

	/** Go to a box from the review, whatever the columns, search and filter are. */
	/** @param {string} lang @param {string} key */
	async function goTo(lang, key) {
		reviewOpen = false;
		if (target && lang !== target && lang !== doc?.source) pickLanguage(lang);
		hidden = hidden.filter((l) => l !== lang);
		if (!visibleKeys.includes(key)) (query = ''), (filter = 'all');
		await tick();
		grid?.focusCell(key, lang);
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
		await tick();
		const d = doc;
		if (!d) return;
		const lang = d.isMissing(d.source, key) ? d.source : visibleLangs.find((l) => l !== d.source) || d.source;
		grid?.focusCell(key, lang);
	}

	/** @param {string} lang */
	function afterLang(lang) {
		notify(t('notes.langAdded', { lang: languageName(lang) }), 'success');
		work(lang);
	}

	// ── Sending ───────────────────────────────────────────────────────
	/** @param {{ mode: 'pr' | 'commit', title: string, body: string, files: import('./lib/doc.svelte.js').OutFile[] }} o */
	async function send(o) {
		if (!doc || sending) return;
		sending = true;
		sendError = null;
		keepDraft();
		const n = o.files.reduce((s, f) => s + f.changes.length, 0);
		try {
			if (demo) {
				await new Promise((r) => setTimeout(r, 700));
				sent = { text: t(o.mode === 'pr' ? 'notes.demoPr' : 'notes.demoCommit', { count: n }) };
				return;
			}
			saveConfig({ mode: o.mode });
			// The pull request is read on GitHub, by the repository's maintainers: in English.
			const body = [
				o.body,
				`${n} ${n === 1 ? 'change' : 'changes'} in ${o.files.map((f) => '`' + f.path + '`').join(', ')}.`,
				'Sent from the [Whisper i18n editor](https://shilo.github.io/whisper-i18n/editor/).'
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
				canPush,
				attempt
			});
			clearEdits();
			sent =
				result.mode === 'pr'
					? {
							title: t('notes.prOpened', { number: result.number }),
							text: t('review.sentHint', { owner: config.repo.split('/')[0] }),
							href: result.url
						}
					: { text: t('notes.committed', { branch }) };
			await load(); // behind the dialog, which says what was sent
		} catch (e) {
			sendError = { message: e.message, status: e.status, conflict: e.conflict };
			keepDraft(true); // with what this try did on GitHub
		} finally {
			sending = false;
		}
	}

	function review() {
		dismiss();
		sendError = null;
		sent = null;
		reviewOpen = true;
	}

	// The files behind the review were read again while it was open, so the button that opened it
	// is gone: closing it returns to the main control.
	$effect(() => {
		if (reviewOpen || !untrack(() => sent)) return;
		sent = null;
		tick().then(() => /** @type {HTMLElement | null} */ (document.querySelector('#main [data-focus]'))?.focus());
	});
</script>

<!-- A phone can end a page in the background without a word: "hidden" is the last sure event. -->
<svelte:window {onkeydown} onpagehide={() => keepDraft(sending)} />
<svelte:document onvisibilitychange={() => document.hidden && keepDraft(sending)} />
<svelte:head><title>{invite ? t('invite.pageTitle', { name: invite.repo.split('/').pop() ?? '' }) : t('app.title')}</title></svelte:head>

<div class="app" class:fill={view === 'editor'}>
	<AppBar
		address={view === 'editor' && !demo ? { repo: config.repo, branch, dir: config.dir } : null}
		demo={!!demo && view === 'editor'}
		onsettings={() => (keepDraft(), (settingsOpen = true))}
		onsignout={handleSignOut}
		onexitdemo={exitDemo}
	/>

	<main id="main">
		{#if view === 'start'}
			<SignIn ondemo={() => openDemo()} {invite} />
		{:else if view === 'connect'}
			<section class="connect" aria-labelledby="connect-title">
				<h1 id="connect-title">{t('connect.title')}</h1>
				<p class="lead">
					{#each split(t('connect.hint')) as part, i (i)}{#if i % 2}<code>.json</code>{:else}{part}{/if}{/each}
				</p>
				{#if loadError}
					<p class="note" class:error={!pickFolder} role="alert">{loadError}</p>
				{/if}
				<ConnectForm initial={config} {pickFolder} expand={!!loadError} onsubmit={connect} />
				<p class="hint">
					{#each split(t('connect.tour')) as part, i (i)}{#if i % 2}<button class="link" onclick={() => openDemo()}>{t('common.openDemo')}</button>{:else}{part}{/if}{/each}
				</p>
			</section>
		{:else if view === 'editor' && doc && ui}
			<ui.Toolbar
				{doc}
				{target}
				langs={visibleLangs}
				bind:query
				bind:filter
				bind:hidden
				bind:searchEl
				onpick={pickLanguage}
				onnext={nextMissing}
				onaddkey={() => ((renaming = null), (keyOpen = true))}
				onaddlang={() => ((newLang = ''), (langOpen = true))}
			/>
			<Toast which="pinned" />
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
				<ui.Grid
					bind:this={grid}
					{doc}
					langs={visibleLangs}
					keys={visibleKeys}
					onrename={(k) => ((renaming = k), (keyOpen = true))}
					oncell={(c) => (last = c)}
					onfilled={filled}
					onend={nextMissing}
					onlang={target ? undefined : work}
					labels={!isPair(target, visibleLangs)}
				/>
			{/if}
			<ui.StatusBar {edits} {files} {draft} onnext={nextMissing} onreview={review} />
		{:else}
			<div class="skeleton" aria-busy="true">
				<p aria-live="polite">
					{#if view === 'loading'}{demo
							? t('loading.demo')
							: !config.dir
								? t('loading.find', { repo: config.repo })
								: config.branch
									? t('loading.repoBranch', { dir: config.dir, repo: config.repo, branch: config.branch })
									: t('loading.repo', { dir: config.dir, repo: config.repo })}{/if}
				</p>
				{#each { length: 9 } as _, i (i)}
					<div class="sk-row"><span></span><span></span><span></span></div>
				{/each}
			</div>
		{/if}
	</main>
</div>

{#if doc && ui}
	<ui.KeyDialog bind:open={keyOpen} {doc} {renaming} ondone={afterKey} />
	<ui.LangDialog bind:open={langOpen} {doc} start={newLang} ondone={afterLang} />
	<ui.ReviewDialog
		bind:open={reviewOpen}
		bind:mode
		bind:title
		bind:note
		{doc}
		demo={!!demo}
		{canPush}
		{sending}
		error={sendError}
		{sent}
		repo={demo ? 'sample/fieldnotes' : config.repo}
		branch={demo ? 'main' : branch}
		onsend={send}
		ongoto={goTo}
		onreload={() => ((reviewOpen = false), load())}
		onsignin={() => ((reviewOpen = false), handleSignOut())}
		ondiscard={() => ((reviewOpen = false), (discardOpen = true))}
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
			<label class="label" for="s-source">{t('settings.source')}</label>
			<select
				id="s-source"
				class="input"
				value={doc.source}
				onchange={(e) => changeSource(e.currentTarget.value)}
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
			<p class="hint">{draft === 'failed' ? t('status.notSaved') : t('settings.draftKept', { count: edits, repo: config.repo })}</p>
		{/if}
		<ConnectForm initial={config} submitLabel={t('connect.openThese')} onsubmit={connect} />
		<hr />
		<button class="btn quiet danger" onclick={() => ((settingsOpen = false), handleSignOut())}><Icon name="out" size={16} /> {t('common.signOut')}</button>
	{/if}
</Dialog>

<Toast which="current" />

<style>
	.app {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}
	main {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	/* The grid scrolls in its own box where there is room; on a phone the page does. */
	@media (min-width: 48rem) {
		.app.fill {
			height: 100dvh;
		}
		.app.fill main {
			min-height: 0;
		}
	}
	.connect {
		display: grid;
		gap: 1.5rem;
		width: min(34rem, 100%);
		margin: 0 auto;
		padding: clamp(2rem, 8vh, 5rem) 1rem 3rem;
	}
	h1 {
		font-size: var(--t-xl);
	}
	.lead {
		margin-top: -1rem;
		font-size: var(--t-body);
		color: var(--ink-2);
	}
	.note {
		padding: 0.75rem 1rem;
		border: 1px solid var(--box);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.note.error {
		border-color: var(--alert);
		background: var(--alert-wash);
		color: var(--alert);
	}
	.empty {
		flex: 1;
		display: grid;
		gap: 1rem;
		align-content: center;
		justify-items: center;
		padding: 3rem 1rem;
		text-align: center;
	}
	hr {
		width: 100%;
		border: 0;
		border-top: 1px solid var(--rule);
		margin: 0;
	}
	.skeleton p {
		padding: 1rem;
		color: var(--ink-2);
	}
	.sk-row {
		display: grid;
		grid-template-columns: 14rem 1fr 1.4fr;
		border-top: 1px solid var(--rule);
	}
	.sk-row span {
		height: 2.75rem;
		border-inline-end: 1px solid var(--rule);
	}
	.sk-row span:last-child {
		border: 0;
		background: var(--surface);
		animation: breathe 1.4s ease-in-out infinite alternate;
	}
	@keyframes breathe {
		to {
			opacity: 0.4;
		}
	}
	@media (max-width: 47.99rem) {
		.sk-row {
			grid-template-columns: 1fr 1.4fr;
		}
		.sk-row span:first-child {
			display: none;
		}
	}
</style>
