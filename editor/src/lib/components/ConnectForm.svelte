<script>
	import { untrack, onMount } from 'svelte';
	import { t } from 'whisper-i18n/svelte';
	import { auth, config, normaliseRepo } from '../session.svelte.js';
	import { listBranches, listUserRepos } from '../github.js';
	import Combobox from './Combobox.svelte';

	/**
	 * @type {{
	 *   initial: { repo: string, branch: string, dir: string },
	 *   submitLabel?: string,
	 *   busy?: boolean,
	 *   pickFolder?: boolean,
	 *   onsubmit: (v: { repo: string, branch: string, dir: string }) => void,
	 *   children?: import('svelte').Snippet
	 * }}
	 */
	let { initial, submitLabel = '', busy = false, pickFolder = false, onsubmit, children } = $props();

	// Local copies so that cancelling a dialog leaves the saved settings untouched.
	const start = untrack(() => ({ ...initial }));
	let repo = $state(start.repo);
	let branch = $state(start.branch);
	let dir = $state(start.dir);
	let error = $state('');
	/** @type {HTMLInputElement | undefined} */ let dirInput = $state();

	const valid = (/** @type {string} */ r) => /^[\w.-]+\/[\w.-]+$/.test(r);
	const current = $derived(normaliseRepo(repo));

	// The repositories opened here before, then the signed-in account's own. Any other
	// owner/repository can still be typed: people without write access get a fork.
	/** @type {string[]} */
	let owned = $state([]);
	$effect(() => {
		const token = auth.token;
		if (!token) return void (owned = []);
		let live = true;
		listUserRepos(token).then((names) => live && (owned = names));
		return () => (live = false);
	});
	const repos = $derived([...new Set([...Object.keys(config.places), ...owned])]);

	// Branches are asked for when the branch list is first opened, once per repository.
	/** @type {{ repo: string, names: string[] }} */
	let branches = $state({ repo: '', names: [] });
	function loadBranches() {
		const r = current;
		if (!valid(r) || branches.repo === r) return;
		branches = { repo: r, names: [] };
		listBranches(auth.token, r).then((names) => branches.repo === r && (branches = { repo: r, names }));
	}

	// Folders come from what was found in the repository before; an empty field finds them on loading.
	const folders = $derived.by(() => {
		const place = config.places[current];
		return [...new Set([place?.dir, ...(place?.folders ?? [])].filter((d) => !!d))];
	});

	// Branch and folder belong to the repository: another repository starts where it was
	// last opened, or on its default branch with its folder to be found.
	let shownFor = untrack(() => current);
	function changeRepo() {
		const next = normaliseRepo(repo);
		if (next === shownFor) return;
		shownFor = next;
		const place = next === normaliseRepo(start.repo) ? start : config.places[next];
		branch = place?.branch ?? '';
		dir = place?.dir ?? '';
	}

	// Several folders were found and none was clearly the one: open the list to pick from.
	onMount(() => {
		if (pickFolder) dirInput?.focus();
	});

	/** @param {SubmitEvent} e */
	function submit(e) {
		e.preventDefault();
		const r = normaliseRepo(repo);
		if (!valid(r)) return (error = t('connect.badRepo', { example: 'Shilo/whisper-i18n' }));
		error = '';
		repo = r;
		onsubmit({ repo: r, branch: branch.trim(), dir: dir.trim().replace(/^\/+|\/+$/g, '') });
	}
</script>

<form class="connect" onsubmit={submit} novalidate>
	<div class="field">
		<label class="caption" for="c-repo">{t('connect.repo')}</label>
		<Combobox
			id="c-repo"
			class="input mono"
			bind:value={repo}
			options={repos}
			label={t('connect.repo')}
			oninput={changeRepo}
			onpick={changeRepo}
			data-focus
			placeholder={t('connect.repoPlaceholder')}
			autocapitalize="off"
			spellcheck="false"
			required
			aria-describedby="c-repo-hint"
			aria-invalid={!!error}
		/>
		<p id="c-repo-hint" class="hint">{repos.length ? t('connect.repoSuggest') : t('connect.repoHint')}</p>
	</div>
	<div class="row">
		<div class="field">
			<label class="caption" for="c-branch">{t('connect.branch')}</label>
			<Combobox
				id="c-branch"
				class="input mono"
				bind:value={branch}
				options={branches.repo === current ? branches.names : []}
				label={t('connect.branch')}
				onopen={loadBranches}
				placeholder={t('connect.branchPlaceholder')}
				autocapitalize="off"
				spellcheck="false"
			/>
		</div>
		<div class="field">
			<label class="caption" for="c-dir">{t('connect.folder')}</label>
			<Combobox
				id="c-dir"
				class="input mono"
				bind:value={dir}
				bind:input={dirInput}
				options={folders}
				label={t('connect.folder')}
				placeholder={t('connect.folderPlaceholder')}
				autocapitalize="off"
				spellcheck="false"
			/>
		</div>
	</div>
	{#if error}<p class="error-text" role="alert">{error}</p>{/if}
	{@render children?.()}
	<button class="btn solid submit" disabled={busy}>{busy ? t('connect.loading') : submitLabel || t('connect.load')}</button>
</form>

<style>
	.connect {
		display: grid;
		gap: 1rem;
	}
	.row {
		display: grid;
		gap: 1rem;
	}
	@media (min-width: 30rem) {
		.row {
			grid-template-columns: 1fr 1fr;
		}
	}
	.submit {
		min-height: 2.75rem;
	}
</style>
