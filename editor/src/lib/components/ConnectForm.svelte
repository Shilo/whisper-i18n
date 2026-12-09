<script>
	import { untrack } from 'svelte';
	import { t } from 'whisper-i18n/svelte';
	import { auth, normaliseRepo } from '../session.svelte.js';
	import { listUserRepos } from '../github.js';

	/**
	 * @type {{
	 *   initial: { repo: string, branch: string, dir: string },
	 *   submitLabel?: string,
	 *   busy?: boolean,
	 *   onsubmit: (v: { repo: string, branch: string, dir: string }) => void,
	 *   children?: import('svelte').Snippet
	 * }}
	 */
	let { initial, submitLabel = '', busy = false, onsubmit, children } = $props();

	// Local copies so that cancelling a dialog leaves the saved settings untouched.
	const start = untrack(() => ({ ...initial }));
	let repo = $state(start.repo);
	let branch = $state(start.branch);
	let dir = $state(start.dir);
	let error = $state('');

	// The signed-in account's own repositories, offered as the field is typed in. Any other
	// owner/repository can still be entered: people without write access get a fork.
	/** @type {string[]} */
	let suggestions = $state([]);
	$effect(() => {
		const token = auth.token;
		if (!token) return void (suggestions = []);
		let live = true;
		listUserRepos(token).then((names) => live && (suggestions = names));
		return () => (live = false);
	});

	// The branch belongs to the repository: another repository starts on its default branch,
	// and typing the saved repository again brings its saved branch back.
	let current = normaliseRepo(start.repo);
	function changeRepo() {
		const next = normaliseRepo(repo);
		if (next === current) return;
		current = next;
		branch = next === normaliseRepo(start.repo) ? start.branch : '';
	}

	/** @param {SubmitEvent} e */
	function submit(e) {
		e.preventDefault();
		const r = normaliseRepo(repo);
		if (!/^[\w.-]+\/[\w.-]+$/.test(r)) return (error = t('connect.badRepo', { example: 'Shilo/whisper-i18n' }));
		error = '';
		repo = r;
		onsubmit({ repo: r, branch: branch.trim(), dir: dir.trim().replace(/^\/+|\/+$/g, '') || 'src/locales' });
	}
</script>

<form class="connect" onsubmit={submit} novalidate>
	<div class="field">
		<label class="caption" for="c-repo">{t('connect.repo')}</label>
		<input
			id="c-repo"
			class="input mono"
			bind:value={repo}
			oninput={changeRepo}
			data-focus
			placeholder={t('connect.repoPlaceholder')}
			list={suggestions.length ? 'c-repos' : undefined}
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			required
			aria-describedby="c-repo-hint"
			aria-invalid={!!error}
		/>
		{#if suggestions.length}
			<datalist id="c-repos">
				{#each suggestions as name (name)}<option value={name}></option>{/each}
			</datalist>
		{/if}
		<p id="c-repo-hint" class="hint">{suggestions.length ? t('connect.repoSuggest') : t('connect.repoHint')}</p>
	</div>
	<div class="row">
		<div class="field">
			<label class="caption" for="c-branch">{t('connect.branch')}</label>
			<input id="c-branch" class="input mono" bind:value={branch} placeholder={t('connect.branchPlaceholder')} autocapitalize="off" spellcheck="false" />
		</div>
		<div class="field">
			<label class="caption" for="c-dir">{t('connect.folder')}</label>
			<input id="c-dir" class="input mono" bind:value={dir} placeholder="src/locales" autocapitalize="off" spellcheck="false" />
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
