<script>
	import Icon from './Icon.svelte';
	import { t, getLocale } from 'whisper-i18n/svelte';
	import { languageName } from '../lang.js';
	import { gapLanguages } from '../view.js';

	/**
	 * @type {{
	 *   doc: import('../doc.svelte.js').LocaleDoc,
	 *   target: string,
	 *   langs: string[],
	 *   query: string,
	 *   filter: import('../view.js').Filter,
	 *   hidden: string[],
	 *   onpick: (lang: string) => void,
	 *   onnext: () => void,
	 *   onaddkey: () => void,
	 *   onaddlang: () => void,
	 *   searchEl?: HTMLInputElement
	 * }}
	 */
	let {
		doc,
		target,
		langs,
		query = $bindable(),
		filter = $bindable(),
		hidden = $bindable(),
		onpick,
		onnext,
		onaddkey,
		onaddlang,
		searchEl = $bindable()
	} = $props();

	/** @param {string} lang */
	function toggle(lang) {
		if (hidden.includes(lang)) hidden = hidden.filter((l) => l !== lang);
		else if (hidden.length < doc.langs.length - 1) hidden = [...hidden, lang];
	}

	/** @param {string} lang */
	const describe = (lang) => {
		const count = doc.missingCount(lang);
		return count ? t('toolbar.langMissing', { lang: languageName(lang), count }) : t('toolbar.langComplete', { lang: languageName(lang) });
	};

	const choices = $derived(
		doc.langs.filter((l) => l !== doc.source).sort((a, b) => languageName(a).localeCompare(languageName(b), getLocale()))
	);
	const filters = /** @type {const} */ (['all', 'missing', 'edited']);
	const counts = $derived({
		all: 0,
		missing: gapLanguages(doc, target, langs).reduce((n, l) => n + doc.missingCount(l), 0),
		edited: doc.changeCount()
	});
</script>

<div class="toolbar">
	<div class="row main">
		{#if choices.length}
			<label class="into">
				<span>{t('toolbar.into')}</span>
				<!-- The native list covers the button; each of its options also says what is missing. -->
				<span class="btn select">
					<b>{target ? languageName(target) : t('toolbar.allLanguages')}</b>
					<Icon name="down" size={16} />
					<select value={target} onchange={(e) => onpick(e.currentTarget.value)} data-focus>
						{#each choices as lang (lang)}<option value={lang}>{describe(lang)}</option>{/each}
						<option value="">{t('toolbar.allLanguages')}</option>
					</select>
				</span>
			</label>
		{/if}

		<fieldset class="segmented">
			<legend class="visually-hidden">{t('toolbar.show')}</legend>
			{#each filters as value (value)}
				<label>
					<input type="radio" name="filter" {value} bind:group={filter} />
					<span>{t(`toolbar.${value}`)}{#if counts[value]}{' '}<b>{counts[value]}</b>{/if}</span>
				</label>
			{/each}
		</fieldset>

		<button class="btn next" onclick={onnext} title={t('toolbar.nextTitle')}><Icon name="next" size={16} /> {t('toolbar.nextMissing')}</button>
	</div>

	<div class="row tools">
		<label class="search">
			<span class="visually-hidden">{t('toolbar.search')}</span>
			<Icon name="search" size={16} />
			<input bind:this={searchEl} type="search" placeholder={t('toolbar.search')} bind:value={query} autocomplete="off" spellcheck="false" />
			<kbd aria-hidden="true">/</kbd>
		</label>
		<button class="btn quiet" onclick={onaddkey} title={t('toolbar.addKey')} aria-label={t('toolbar.addKey')}><Icon name="plus" size={16} /> {t('toolbar.key')}</button>
		<button class="btn quiet" onclick={onaddlang} title={t('lang.title')} aria-label={t('lang.title')}><Icon name="plus" size={16} /> {t('toolbar.language')}</button>
	</div>

	{#if !target && doc.langs.length > 2}
		<div class="chips" role="group" aria-label={t('toolbar.languages')}>
			{#each doc.langs as lang (lang)}
				<button class="chip" aria-pressed={!hidden.includes(lang)} title={describe(lang)} onclick={() => toggle(lang)}>
					<Icon name={hidden.includes(lang) ? 'plus' : 'check'} size={14} />
					{languageName(lang)}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		padding: 0.75rem 1rem;
		border-bottom: 1px solid var(--rule);
		background: var(--ground);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.main {
		gap: 0.75rem;
	}
	.tools {
		flex: 1 1 24rem;
		justify-content: flex-end;
		gap: 0.25rem;
	}
	.into {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		color: var(--ink-2);
		white-space: nowrap;
	}
	.select {
		position: relative;
		min-width: 0;
		max-width: 17rem;
		padding-inline: 0.75rem 0.625rem;
	}
	.select b {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: var(--t-body);
		font-weight: 600;
	}
	.select :global(svg) {
		color: var(--act);
	}
	.select:has(:focus-visible) {
		outline: 2px solid var(--act);
		outline-offset: 2px;
	}
	select {
		position: absolute;
		inset: 0;
		width: 100%;
		min-width: 0; /* a styled select is at least as wide as its text */
		overflow: hidden;
		opacity: 0;
		font-size: 1rem; /* no zoom on iOS */
		cursor: pointer;
	}
	.segmented {
		display: flex;
		margin: 0;
		padding: 0;
		border: 1px solid var(--box);
		border-radius: var(--radius);
	}
	.segmented label {
		position: relative;
	}
	.segmented input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.segmented label > span {
		display: block;
		padding: 0 0.75rem;
		border-radius: 5px;
		line-height: calc(var(--control) - 2px);
		font-weight: 500;
		color: var(--ink-2);
		white-space: nowrap;
	}
	.segmented b {
		font-weight: 600;
		color: var(--ink);
	}
	.segmented input:hover + span {
		color: var(--ink);
	}
	.segmented input:checked + span {
		background: var(--act);
		color: var(--on-act);
	}
	.segmented input:checked + span b {
		color: inherit;
	}
	.segmented input:focus-visible + span {
		outline: 2px solid var(--act);
		outline-offset: 2px;
	}
	.search {
		position: relative;
		display: flex;
		align-items: center;
		flex: 1 1 10rem;
		max-width: 22rem;
		margin-inline-end: 0.5rem;
		color: var(--ink-2);
	}
	.search :global(svg) {
		position: absolute;
		inset-inline-start: 0.625rem;
		pointer-events: none;
	}
	.search input {
		width: 100%;
		min-height: var(--control);
		padding: 0 2rem;
		border: 1px solid var(--box);
		border-radius: var(--radius);
		background: var(--ground);
		color: var(--ink);
		font-size: 1rem;
	}
	.search input:focus {
		outline: 2px solid var(--act);
		outline-offset: -1px;
	}
	.search kbd {
		position: absolute;
		inset-inline-end: 0.5rem;
		pointer-events: none;
	}
	.search:focus-within kbd,
	.search input:not(:placeholder-shown) + kbd {
		display: none;
	}
	.chips {
		display: flex;
		gap: 0.375rem;
		flex: 1 1 100%;
		min-width: 0;
		margin: -0.25rem;
		padding: 0.25rem; /* room for the focus ring */
		overflow-x: auto;
		scrollbar-width: thin;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		flex: none;
		min-height: 1.75rem;
		padding: 0 0.625rem 0 0.5rem;
		border: 1px solid var(--box);
		border-radius: var(--radius);
		background: var(--surface);
		font-size: var(--t-sm);
		font-weight: 500;
		cursor: pointer;
	}
	.chip :global(svg) {
		color: var(--act);
	}
	.chip[aria-pressed='false'] {
		border-color: var(--rule);
		background: transparent;
		color: var(--ink-2);
	}
	.chip:hover {
		border-color: var(--act);
	}

	@media (max-width: 64rem) {
		.search {
			max-width: none;
		}
	}

	/* Phone: the language and filter stay in reach at the top; the rest scrolls with the page. */
	@media (max-width: 47.99rem) {
		.toolbar {
			display: contents;
		}
		.row {
			padding: 0.5rem 1rem;
			background: var(--ground);
		}
		.main {
			flex-wrap: wrap;
			gap: 0.375rem 0.5rem;
			border-bottom: 1px solid var(--rule);
		}
		.into {
			flex: 1 1 8.5rem;
		}
		.into > :first-child {
			position: absolute;
			clip-path: inset(50%);
		}
		.select {
			flex: 1;
			max-width: none;
		}
		.segmented {
			flex: 1 0 auto;
			flex-wrap: wrap;
			max-width: 100%;
		}
		.segmented label {
			flex: 1 0 auto;
		}
		.segmented label > span {
			padding: 0 0.625rem;
			line-height: 2.125rem;
			text-align: center;
		}
		.next {
			display: none;
		}
		.tools {
			flex: none;
			flex-wrap: wrap;
			justify-content: flex-start;
			padding-bottom: 0;
		}
		.search {
			flex-basis: 100%;
			margin: 0;
		}
		.search kbd {
			display: none;
		}
		.search + .btn {
			margin-inline-start: -0.875rem; /* its icon lines up with the field above */
		}
		.chips {
			flex: none;
			margin: 0;
			padding: 0.5rem 1rem 0;
		}
		.chip {
			min-height: 2.25rem;
		}
	}
	@media (max-width: 47.99rem) and (min-height: 30rem) {
		.main {
			position: sticky;
			z-index: 5;
			top: 0;
		}
	}
</style>
