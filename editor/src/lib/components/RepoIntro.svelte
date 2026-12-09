<script>
	// The start screen of a shared link (?repo=owner/name): the repository being translated,
	// as anyone can see it before signing in, in place of the editor's own introduction.
	// Two requests at most, without a token: the repository, then its languages.
	import { t } from 'whisper-i18n/svelte';
	import { getRepoCard, listLocaleFiles, listTree } from '../github.js';
	import { clearWinner, localeFolders } from '../detect.js';
	import { languageName } from '../lang.js';
	import { split } from '../i18n.js';
	import Icon from './Icon.svelte';

	/** @type {{ repo: string, branch: string, dir: string, source: string, ondemo: () => void }} */
	let { repo, branch, dir, source, ondemo } = $props();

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

<section class="intro" aria-busy={info.state === 'loading'}>
	{#if info.state === 'missing'}
		<h1>{t('invite.notFound', { repo })}</h1>
		<p>{t('invite.notFoundHint')}</p>
	{:else}
		<p class="kicker">{t('invite.kicker')}</p>
		<h1>{t('invite.title', { name })}</h1>
		<a class="repo" href={card?.url ?? `https://github.com/${repo}`} target="_blank" rel="noopener noreferrer">
			{#if card}<img src={card.avatar} alt="" width="28" height="28" />{/if}
			<span class="mono">{card?.fullName ?? repo}</span>
			<Icon name="external" size={14} />
		</a>
		{#if card?.description}<p class="description">{card.description}</p>{/if}
		{#if langs.length}
			<div class="langs">
				<p class="caption">{t('invite.languages', { count: langs.length })}</p>
				<ul>
					{#each langs as lang (lang)}
						<li class:source={lang === source}>
							<b>{lang}</b>
							{languageName(lang)}
							{#if lang === source}<span class="tag">{t('invite.source')}</span>{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
		<p>{t('invite.intro', { owner: card?.owner ?? repo.split('/')[0] })}</p>
	{/if}
	<p class="hint">
		{#each split(t('invite.demo')) as part, i (i)}{#if i % 2}<button class="link" onclick={ondemo}>{t('common.openDemo')}</button>{:else}{part}{/if}{/each}
	</p>
</section>

<style>
	.intro {
		display: grid;
		gap: 1rem;
		max-width: 34rem;
		padding-top: 0.5rem;
		align-content: start;
	}
	.kicker {
		font-size: var(--t-cap);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--form-ink);
	}
	h1 {
		font-size: clamp(var(--t-xl), 4vw, 2.5rem);
		line-height: 1.1;
		letter-spacing: -0.025em;
		overflow-wrap: anywhere;
	}
	p {
		font-size: 1rem;
		line-height: 1.6;
		color: var(--ink-2);
		max-width: 60ch;
	}
	.description {
		color: var(--ink);
	}
	.repo {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		justify-self: start;
		color: var(--ink);
		text-decoration: none;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.repo:hover .mono {
		text-decoration: underline;
	}
	.repo img {
		border-radius: 50%;
		background: var(--paper-2);
	}
	.mono {
		font-family: var(--mono);
	}
	.langs {
		display: grid;
		gap: 0.5rem;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--rule-strong);
		border-radius: var(--radius);
		background: var(--field);
		font-size: var(--t-sm);
		color: var(--ink-2);
	}
	li b {
		font: 600 var(--t-sm) var(--mono);
		color: var(--form-ink);
	}
	li.source {
		border-color: var(--form-ink);
	}
	.tag {
		font-size: var(--t-cap);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--form-ink);
	}
	.hint {
		font-size: var(--t-sm);
	}
	.caption {
		font-size: var(--t-cap);
		color: var(--form-ink);
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--form-ink);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
</style>
