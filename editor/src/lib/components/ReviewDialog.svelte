<script>
	import { tick } from 'svelte';
	import { localeDir } from 'whisper-i18n';
	import Dialog from './Dialog.svelte';
	import Icon from './Icon.svelte';
	import { showPlaceholder } from '../json.js';
	import { t } from 'whisper-i18n/svelte';
	import { languageName } from '../lang.js';
	import { split } from '../i18n.js';

	/**
	 * What would be sent: every change, file by file, then how to send it. A failure and the
	 * result show here too. It lists every file, also those whose column is not on screen.
	 * @type {{
	 *   open: boolean,
	 *   doc: import('../doc.svelte.js').LocaleDoc,
	 *   repo: string,
	 *   branch: string,
	 *   demo: boolean,
	 *   canPush: boolean,
	 *   mode: 'pr' | 'commit',
	 *   title: string | null,
	 *   note: string,
	 *   sending: boolean,
	 *   error: { message: string, status?: number, conflict?: boolean } | null,
	 *   sent: { title?: string, text: string, href?: string } | null,
	 *   ongoto: (lang: string, key: string) => void,
	 *   onreload: () => void,
	 *   onsignin: () => void,
	 *   ondiscard: () => void,
	 *   onsend: (o: { mode: 'pr' | 'commit', title: string, body: string, files: import('../doc.svelte.js').OutFile[] }) => void
	 * }}
	 * `title` is what was typed; null while the title follows the files.
	 */
	let {
		open = $bindable(),
		doc,
		repo,
		branch,
		demo,
		canPush,
		mode = $bindable(),
		title = $bindable(),
		note = $bindable(),
		sending,
		error,
		sent,
		ongoto,
		onreload,
		onsignin,
		ondiscard,
		onsend
	} = $props();

	let files = $derived(open ? doc.outputFiles() : []);
	/** Placeholder problems among the changes, by the grid's own check, so both always agree. */
	let issues = $derived(files.reduce((n, f) => n + f.changes.filter((c) => warningFor(f.lang, c)).length, 0));

	let changeTotal = $derived(files.reduce((n, f) => n + f.changes.length, 0));
	let langList = $derived(files.map((f) => languageName(f.lang, true)).join(', '));

	let renamedTo = $derived(Object.fromEntries(Object.entries(doc.renamed).map(([to, from]) => [from, to])));

	// Read on GitHub by the repository's maintainers, so in English, as the commit conventions are.
	let autoTitle = $derived.by(() => {
		const langs = files.filter((f) => f.lang !== doc.source).map((f) => f.lang);
		return langs.length && langs.length <= 3 ? `i18n: update ${langs.join(', ')} translations` : 'i18n: update translations';
	});

	/** An undo that another key stands in the way of: the change it belongs to, and why. */
	let refused = $state({ at: '', why: '' });
	$effect(() => {
		if (open) refused = { at: '', why: '' };
	});

	/** @type {HTMLElement | undefined} */ let list = $state();
	/** @type {HTMLElement | undefined} */ let done = $state();
	/** @type {HTMLElement | undefined} */ let remedy = $state();
	/** @type {HTMLElement | undefined} */ let sendButton = $state();
	// The button that sent is gone, or was disabled: the next step takes the focus.
	$effect(() => {
		if (sent || error) tick().then(() => (sent ? done : (remedy ?? sendButton))?.focus());
	});

	/** @param {string} lang @param {{ key: string, after: string | undefined }} c */
	const warningFor = (lang, c) => (c.after === undefined ? null : doc.warning(lang, c.key));

	/** @param {{ missing: string[], extra: string[] }} w */
	const describe = (w) =>
		[
			w.missing.length && t('grid.missingPlaceholders', { placeholders: w.missing.map(showPlaceholder).join(' ') }),
			w.extra.length && t('grid.extraPlaceholders', { placeholders: w.extra.map(showPlaceholder).join(' ') })
		]
			.filter(Boolean)
			.join(' · ');

	function firstIssue() {
		const el = /** @type {HTMLElement | null | undefined} */ (list?.querySelector('.issue'));
		el?.scrollIntoView({ block: 'center' });
		el?.focus({ preventScroll: true });
	}

	/** @param {string} lang @param {string} key */
	const revert = (lang, key) => (refused = { at: `${lang} ${key}`, why: doc.revert(lang, key) ?? '' });

	/** @param {import('../doc.svelte.js').OutFile} f */
	function download(f) {
		const url = URL.createObjectURL(new Blob([f.text], { type: 'application/json' }));
		const a = Object.assign(document.createElement('a'), { href: url, download: `${f.lang}.json` });
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	function send() {
		onsend({
			mode,
			title: (title ?? '').trim() || autoTitle,
			body: note.trim(),
			files
		});
	}
</script>

<Dialog bind:open title={sent?.title ?? t('review.title')} wide={!sent} busy={sending && !sent}>
	{#if sent}
		<p class="lead" role="status">{sent.text}</p>
	{:else if files.length === 0}
		<p class="hint">{t('review.nothing')}</p>
	{:else}
		<p class="lead">
			{#each split(t(mode === 'pr' ? (issues ? 'review.leadPrIssues' : 'review.leadPr') : issues ? 'review.leadCommitIssues' : 'review.leadCommit')) as part, i (i)}{#if !(i % 2)}{part}{:else if part === 'changes'}<strong
						>{t('review.changes', { count: changeTotal })}</strong
					>{:else if part === 'langs'}{langList}{:else if part === 'repo'}<strong>{repo}</strong>{:else if part === 'branch'}<code>{branch}</code>{:else}<button
						class="link alert"
						onclick={firstIssue}>{t('review.issueCount', { count: issues })}</button
					>{/if}{/each}{#if demo}{' '}{t('review.demoNote')}{/if}
		</p>

		<div class="files" bind:this={list}>
			{#each files as f (f.lang)}
				<section aria-label={f.path}>
					<header>
						<h3>{languageName(f.lang)}</h3>
						<code>{f.path}</code>
						<span class="hint">{f.isNew ? `${t('review.newFile')} · ` : ''}{t('review.changes', { count: f.changes.length })}</span>
						<button class="btn quiet mini" onclick={() => download(f)} title={t('review.download', { file: `${f.lang}.json` })}>
							<Icon name="download" size={15} /> JSON
						</button>
					</header>
					<ol>
						{#each f.changes as c (c.key)}
							{@const w = warningFor(f.lang, c)}
							<li>
								<code class="key">{c.key}</code>
								<div class="diff">
									{#if c.before !== undefined}<del lang={f.lang} dir={localeDir(f.lang)}><span class="visually-hidden">{t('review.before')} </span>{c.before}</del>{/if}
									{#if c.after !== undefined}<ins lang={f.lang} dir={localeDir(f.lang)}><span class="visually-hidden">{t('review.after')} </span>{c.after}</ins>
									{:else if renamedTo[c.key]}<span class="hint"
											>{#each split(t('review.renamedTo')) as part, i (i)}{#if i % 2}<code>{renamedTo[c.key]}</code>{:else}{part}{/if}{/each}</span
										>
									{:else}<span class="removed">{t('review.removedValue')}</span>{/if}
									{#if doc.renamed[c.key]}<span class="hint"
											>{#each split(t('review.renamedFrom')) as part, i (i)}{#if i % 2}<code>{doc.renamed[c.key]}</code>{:else}{part}{/if}{/each}</span
										>{/if}
									{#if w}<button class="link alert issue" onclick={() => ongoto(f.lang, c.key)}>{describe(w)}</button>{/if}
									{#if refused.why && refused.at === `${f.lang} ${c.key}`}<span class="removed" role="alert">{refused.why}</span>{/if}
								</div>
								{#if doc.keys.includes(c.key)}
									<button
										class="btn quiet icon mini"
										aria-label={doc.renamed[c.key] ? t('review.undoRename', { key: doc.renamed[c.key] }) : t('review.undoChange', { key: c.key })}
										title={t('common.undo')}
										onclick={() => revert(f.lang, c.key)}
									>
										<Icon name="undo" size={15} />
									</button>
								{/if}
							</li>
						{/each}
					</ol>
				</section>
			{/each}
		</div>

		<fieldset>
			<legend class="label">{#each split(t('review.sendTo')) as part, i (i)}{#if i % 2}{repo}{:else}{part}{/if}{/each}</legend>
			{#if canPush || demo}
				<div class="options">
					<label>
						<input type="radio" name="mode" value="pr" bind:group={mode} />
						<span>{t('review.pr')}<span class="hint">{t('review.prHint', { branch })}</span></span>
					</label>
					<label>
						<input type="radio" name="mode" value="commit" bind:group={mode} />
						<span>{t('review.commit', { branch })}<span class="hint">{t('review.commitHint')}</span></span>
					</label>
				</div>
			{:else}
				<p class="hint">{t('review.prForkHint', { repo })}</p>
			{/if}
			{#if mode === 'pr'}
				<div class="field">
					<label class="label" for="r-body">{t('review.note')} <span>{t('common.optional')}</span></label>
					<textarea id="r-body" class="input" rows="2" bind:value={note}></textarea>
				</div>
			{/if}
			<div class="field">
				<label class="label" for="r-title">{mode === 'pr' ? t('review.prTitle') : t('review.commitMessage')}</label>
				<input id="r-title" class="input" bind:value={() => title ?? autoTitle, (v) => (title = v)} />
			</div>
		</fieldset>
	{/if}

	{#snippet footer()}
		{#if sent}
			<button class="btn" type="button" onclick={() => (open = false)} bind:this={done}>{t('common.keepEditing')}</button>
			{#if sent.href}
				<a class="btn solid" href={sent.href} target="_blank" rel="noopener noreferrer" bind:this={done}>{t('notes.viewOnGitHub')} <Icon name="external" size={16} /></a>
			{/if}
		{:else}
			{#if error}
				<div class="failed" role="alert">
					<p>{error.message}</p>
					{#if error.conflict}<button class="btn" type="button" onclick={onreload} bind:this={remedy}>{t('review.reload')}</button>
					{:else if error.status === 401}<button class="btn" type="button" onclick={onsignin} bind:this={remedy}>{t('signIn.title')}</button>{/if}
				</div>
			{/if}
			{#if files.length}<button class="btn quiet danger discard" type="button" disabled={sending} onclick={ondiscard}>{t('common.discard')}</button>{/if}
			<button class="btn" type="button" disabled={sending} onclick={() => (open = false)}>{t('common.keepEditing')}</button>
			<button class="btn solid" type="button" disabled={!files.length || sending} onclick={send} bind:this={sendButton}>
				{sending ? t('review.sending') : mode === 'pr' ? t('review.openPr') : t('review.commit', { branch })}
			</button>
		{/if}
	{/snippet}
</Dialog>

<style>
	.lead {
		max-width: 65ch;
		font-size: var(--t-body);
	}
	.alert {
		color: var(--alert);
		text-align: start;
	}
	.files {
		display: grid;
		gap: 1.5rem;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.75rem;
		padding-bottom: 0.25rem;
		border-bottom: 1px solid var(--box);
	}
	h3 {
		font-size: var(--t-body);
	}
	header code {
		font-size: var(--t-sm);
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	header .hint {
		margin-inline-start: auto;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: grid;
		grid-template-columns: minmax(8rem, 13rem) minmax(0, 1fr) 1.75rem;
		gap: 0.25rem 1rem;
		align-items: start;
		padding: 0.625rem 0;
		border-bottom: 1px solid var(--rule);
	}
	.key {
		padding-top: 0.125rem;
		font-size: var(--t-sm);
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.diff {
		display: grid;
		gap: 0.125rem;
		justify-items: start;
		overflow-wrap: anywhere;
	}
	del,
	ins {
		width: 100%;
		white-space: pre-wrap;
	}
	del {
		color: var(--ink-2);
		text-decoration-color: var(--alert);
	}
	ins {
		font-size: var(--t-body);
		text-decoration: none;
	}
	.removed {
		color: var(--alert);
	}
	fieldset {
		display: grid;
		gap: 1rem;
		margin: 0.5rem 0 0;
		padding: 0;
		border: 0;
	}
	legend {
		padding: 0;
		margin-bottom: 0.5rem;
		font-size: var(--t-body);
	}
	.options {
		display: grid;
		gap: 0.75rem;
	}
	.options label {
		display: flex;
		gap: 0.625rem;
		font-weight: 500;
		cursor: pointer;
	}
	.options input {
		flex: none;
		width: 1.125rem;
		height: 1.125rem;
		margin: 0.125rem 0 0;
	}
	.options .hint {
		display: block;
		font-weight: 400;
	}
	.failed {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		flex: 1 1 100%;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--alert);
		border-radius: var(--radius);
		background: var(--alert-wash);
		color: var(--alert);
	}
	.failed p {
		flex: 1 1 16rem;
	}
	.discard {
		margin-inline-end: auto;
		padding-inline: 0.5rem;
	}
	@media (max-width: 36rem) {
		header code {
			order: 1;
			flex: 1 1 100%;
		}
		.solid {
			flex: 1 1 100%;
			min-height: 2.75rem;
		}
		a.solid {
			flex-basis: auto; /* the result: both buttons on one line */
		}
		li {
			grid-template-columns: minmax(0, 1fr) 2.25rem;
		}
		.key {
			grid-column: 1 / -1;
		}
		.mini.icon {
			width: 2.25rem;
			min-height: 2.25rem;
		}
	}
</style>
