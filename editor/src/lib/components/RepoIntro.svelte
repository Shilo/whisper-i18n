<script>
	// The start screen of a shared link (?repo=owner/name): the repository being translated,
	// as anyone can see it before signing in, in place of the editor's own introduction.
	// Two requests at most, without a token: the repository, then its languages.
	import { t } from 'whisper-i18n/svelte';
	import { getRepoCard, listLocaleFiles, listTree } from '../github.js';
	import { clearWinner, localeFolders } from '../detect.js';
	import { languageName, LANG_PATTERN } from '../lang.js';
	import { split } from '../i18n.js';
	import Icon from './Icon.svelte';

	/**
	 * `lang`: the language the link asks for, or ''. `children`: the sign-in.
	 * @type {{ repo: string, branch: string, dir: string, source: string, lang: string, ondemo: () => void, children: import('svelte').Snippet }}
	 */
	let { repo, branch, dir, source, lang: asked, ondemo, children } = $props();

	/** @typedef {Awaited<ReturnType<typeof getRepoCard>>} Card */
	/** @typedef {{ state: 'loading' } | { state: 'found', card: Card } | { state: 'missing' } | { state: 'unknown' }} Info */
	let info = $state(/** @type {Info} */ ({ state: 'loading' }));
	/** @type {string[]} */
	let langs = $state([]);

	$effect(() => {
		const r = repo;
		let live = true;
		info = { state: 'loading' };
		langs = [];
		if (!/^[\w.-]+\/[\w.-]+$/.test(r)) return void (info = { state: 'missing' });
		getRepoCard(r).then(
			async (card) => {
				if (!live) return;
				info = { state: 'found', card };
				// The languages are a nicety: a rate limit or a folder that is not there leaves them out.
				try {
					const ref = branch || card.defaultBranch;
					const names = dir
						? (await listLocaleFiles('', r, ref, dir)).files.map((f) => f.name)
						: (clearWinner(localeFolders((await listTree('', r, ref)).tree, source))?.files.map((f) => f.name) ?? []);
					const ids = names.map((n) => n.slice(0, -5));
					if (live) langs = [...ids.filter((l) => l === source), ...ids.filter((l) => l !== source)];
				} catch {
					/* shown without its languages */
				}
			},
			(e) => live && (info = { state: e.status === 404 ? 'missing' : 'unknown' })
		);
		return () => (live = false);
	});

	const card = $derived(info.state === 'found' ? info.card : null);
	const name = $derived(card?.name ?? repo.split('/').pop() ?? repo);
</script>

<div class="intro" aria-busy={info.state === 'loading'}>
	{#if info.state === 'missing'}
		<h1>{t('invite.notFound', { repo })}</h1>
		<p class="lead">{t('invite.notFoundHint')}</p>
	{:else}
		<a class="repo" href={card?.url ?? `https://github.com/${repo}`} target="_blank" rel="noopener noreferrer">
			{#if card}<img src={card.avatar} alt="" width="28" height="28" />{:else}<span class="avatar"></span>{/if}
			{card?.fullName ?? repo}
			<Icon name="external" size={14} />
		</a>
		<h1>{t('invite.title', { name })}</h1>
		{#if LANG_PATTERN.test(asked) && asked !== source}<p class="asked">{languageName(asked)}</p>{/if}
		<p class="lead">{t('invite.intro', { owner: card?.owner ?? repo.split('/')[0] })}</p>
	{/if}
	{@render children()}
	<p>
		{#each split(t('invite.demo')) as part, i (i)}{#if i % 2}<button class="link" onclick={ondemo}>{t('common.openDemo')}</button>{:else}{part}{/if}{/each}
	</p>
</div>

{#if card?.description || langs.length}
	<div class="about">
		{#if card?.description}<p>{card.description}</p>{/if}
		{#if langs.length}
			<div>
				<p class="label">{t('invite.languages', { count: langs.length })}</p>
				<ul>
					{#each langs as lang (lang)}
						<li>{languageName(lang)}{#if lang === source}{' '}<span class="hint">{t('invite.source')}</span>{/if}</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
{/if}

<style>
	.intro {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		justify-items: start;
		align-content: start;
	}
	.repo {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--ink);
		font-weight: 600;
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.repo:hover {
		text-decoration: underline;
	}
	img,
	.avatar {
		flex: none;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: var(--surface);
	}
	.asked {
		padding: 0.25rem 0.75rem;
		border-radius: var(--radius);
		background: var(--todo);
		font-size: var(--t-lg);
		font-weight: 600;
	}
	.about {
		display: grid;
		gap: 1.5rem;
		align-self: start;
		padding: 1.5rem;
		border-radius: var(--radius-lg);
		background: var(--surface);
		font-size: var(--t-body);
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.125rem 1rem;
		margin: 0.375rem 0 0;
		padding: 0;
		list-style: none;
	}
</style>
