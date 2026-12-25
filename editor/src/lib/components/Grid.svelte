<script>
	import { tick } from 'svelte';
	import Icon from './Icon.svelte';
	import { showPlaceholder } from '../json.js';
	import { localeDir } from 'whisper-i18n';
	import { t } from 'whisper-i18n/svelte';
	import { languageName } from '../lang.js';

	/**
	 * @type {{
	 *   doc: import('../doc.svelte.js').LocaleDoc,
	 *   langs: string[],
	 *   keys: string[],
	 *   onrename: (key: string) => void,
	 *   oncell: (cell: import('../view.js').Cell) => void,
	 *   onfilled: (lang: string) => void,
	 *   onend: () => void,
	 *   onlang?: (lang: string) => void,
	 *   labels?: boolean
	 * }}
	 * `oncell`: a box got focus. `onfilled`: a box was left after a change. `onend`: Enter on the
	 * last row. `onlang`: a missing count was pressed, when several languages are shown.
	 * `labels`: name the language at each box on a phone, which has no header row.
	 */
	let { doc, langs, keys, onrename, oncell, onfilled, onend, onlang, labels = false } = $props();

	const PAGE = 150;
	let limit = $state(PAGE);
	let rows = $derived(keys.slice(0, limit));
	/** @type {HTMLElement | undefined} */ let sentinel = $state();
	/** @type {HTMLElement | undefined} */ let root = $state();

	// A new filter starts at the top with a fresh page.
	$effect(() => {
		keys;
		limit = PAGE;
	});

	// Render more rows as the reader approaches the end.
	$effect(() => {
		if (!sentinel) return;
		const io = new IntersectionObserver((entries) => {
			if (entries[0].isIntersecting && limit < keys.length) limit += PAGE * 2;
		}, { rootMargin: '1200px 0px' });
		io.observe(sentinel);
		return () => io.disconnect();
	});

	const autosizeNeeded = typeof CSS !== 'undefined' && !CSS.supports('field-sizing', 'content');
	/** Grow textareas with their content where field-sizing is unsupported. */
	/** @param {HTMLTextAreaElement} el */
	function autosize(el) {
		if (!autosizeNeeded) return;
		const fit = () => {
			el.style.height = 'auto';
			el.style.height = el.scrollHeight + 2 + 'px';
		};
		fit();
		el.addEventListener('input', fit);
		return () => el.removeEventListener('input', fit);
	}

	/** @param {KeyboardEvent & { currentTarget: HTMLTextAreaElement }} e @param {string} lang @param {string} key @param {number} r @param {number} c */
	async function onkeydown(e, lang, key, r, c) {
		// Enter and Escape belong to the input method while it composes (Japanese, Chinese, Korean).
		// Safari ends the composition before the key arrives, and marks it with code 229.
		if (e.isComposing || e.keyCode === 229) return;
		if (e.key === 'Escape') {
			// Put the box back to what the file says.
			const original = doc.base[lang]?.[doc.renamed[key] ?? key] ?? '';
			doc.set(lang, key, original);
			e.currentTarget.value = original;
			return;
		}
		if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
			e.preventDefault();
			const next = r + (e.ctrlKey || e.metaKey ? -1 : 1);
			if (next >= keys.length) return onend();
			if (next >= limit && limit < keys.length) {
				limit += PAGE;
				await tick();
			}
			cell(next, c)?.focus();
		}
	}

	// Browsers bring only the caret into view when a box gets focus, so its start could stay under
	// the sticky source column: after a move by keyboard, show all of what has the focus.
	/** @param {HTMLElement} el */
	function inSight(el) {
		const show = (/** @type {KeyboardEvent} */ e) => {
			if (e.key === 'Tab' || e.key === 'Enter') document.activeElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		};
		el.addEventListener('keyup', show);
		return () => el.removeEventListener('keyup', show);
	}

	/** @param {number} r @param {number} c */
	const cell = (r, c) => /** @type {HTMLTextAreaElement | null} */ (root?.querySelector(`[data-r="${r}"][data-c="${c}"]`));

	/** Focus a cell, rendering more rows first if needed. */
	export async function focusCell(/** @type {string} */ key, /** @type {string} */ lang) {
		const r = keys.indexOf(key);
		const c = langs.indexOf(lang);
		if (r === -1 || c === -1) return false;
		if (r >= limit) {
			limit = r + PAGE;
			await tick();
		}
		const el = cell(r, c);
		el?.focus({ preventScroll: true });
		el?.scrollIntoView({ block: 'center', inline: 'nearest' });
		return !!el;
	}

	/**
	 * Delete or restore a key, then keep focus in the row: the button pressed is replaced
	 * by its opposite. A new key's row disappears, so focus moves to the row that took its place.
	 * @param {string} key @param {number} r
	 */
	async function toggleDelete(key, r) {
		if (doc.deleted[key]) doc.restoreKey(key);
		else doc.deleteKey(key);
		await tick();
		const rows = root?.querySelectorAll('tbody tr') ?? [];
		const row = rows[Math.min(r, rows.length - 1)];
		/** @type {HTMLElement | null | undefined} */ (row?.querySelector('.row-actions button:last-child, textarea'))?.focus();
	}

	/** @param {string} key */
	const group = (key) => key.slice(0, key.indexOf('.') + 1);

	/** @param {string} key */
	function split(key) {
		const i = key.lastIndexOf('.');
		return i === -1 ? ['', key] : [key.slice(0, i + 1), key.slice(i + 1)];
	}

	/** @param {{ missing: string[], extra: string[] }} w */
	function describe(w) {
		const parts = [];
		if (w.missing.length) parts.push(t('grid.missingPlaceholders', { placeholders: w.missing.map(showPlaceholder).join(' ') }));
		if (w.extra.length) parts.push(t('grid.extraPlaceholders', { placeholders: w.extra.map(showPlaceholder).join(' ') }));
		return parts.join(' · ');
	}
</script>

<div class="scroller" class:one={langs.length < 3} class:labels bind:this={root} {@attach inSight} style:--n={langs.length}>
	<table>
		<thead>
			<tr>
				<th scope="col" class="key-col">
					<span class="lang">{t('grid.key')}</span>
					<span class="count">{keys.length === doc.keys.length ? keys.length : t('grid.countOf', { shown: keys.length, total: doc.keys.length })}</span>
				</th>
				{#each langs as lang (lang)}
					{@const missing = doc.missingCount(lang)}
					<th scope="col" class:src={lang === doc.source}>
						<span class="lang">{languageName(lang)} <span class="code">{lang}</span></span>
						<span class="count">
							{#if lang === doc.source}{t('grid.source')}{missing ? ' · ' : ''}{/if}
							{#if missing && onlang && lang !== doc.source}
								<button class="link" aria-label={t('toolbar.langMissing', { lang: languageName(lang), count: missing })} onclick={() => onlang(lang)}
									>{t('grid.missing', { count: missing })}</button
								>
							{:else if missing}{t('grid.missing', { count: missing })}
							{:else if lang !== doc.source}{t('grid.complete')}{/if}
						</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as key, r (key)}
				{@const gone = !!doc.deleted[key]}
				{@const [prefix, leaf] = split(key)}
				<tr class:gone class:end={r + 1 < keys.length && group(key) !== group(keys[r + 1])}>
					<th scope="row" class="key-col">
						<span class="key" title={key}>{prefix}<b>{leaf}</b></span>
						{#if doc.renamed[key]}<span class="tag" title={t('grid.renamedFrom', { key: doc.renamed[key] })}>{t('grid.renamed')}</span
							>{:else if doc.isNewKey(key)}<span class="tag">{t('grid.new')}</span>{/if}
						{#if !doc.isFixedKey(key)}
							<span class="row-actions">
								{#if gone}
									<button class="btn quiet mini" onclick={() => toggleDelete(key, r)}>
										<Icon name="undo" size={15} /> {t('grid.restore')}
									</button>
								{:else}
									<button class="btn quiet icon mini" aria-label={t('grid.renameKey', { key })} title={t('grid.rename')} onclick={() => onrename(key)}>
										<Icon name="pencil" size={15} />
									</button>
									<button class="btn quiet icon mini" aria-label={t('grid.deleteKey', { key })} title={t('grid.delete')} onclick={() => toggleDelete(key, r)}>
										<Icon name="trash" size={15} />
									</button>
								{/if}
							</span>
						{/if}
					</th>
					{#each langs as lang, c (lang)}
						{@const fixed = doc.isFixed(lang, key)}
						{@const changed = doc.isChanged(lang, key)}
						{@const missing = !gone && doc.isMissing(lang, key)}
						{@const warn = !gone && doc.warning(lang, key)}
						<td class:src={lang === doc.source} class:changed class:missing class:warn={!!warn}>
							<span class="cell-lang" aria-hidden="true">{languageName(lang)}</span>
							{#if fixed}
								<code class="fixed" title={t('grid.fixed')}>{doc.fixed[lang][key]}</code>
							{:else}
								<textarea
									{@attach autosize}
									data-r={r}
									data-c={c}
									rows="1"
									{lang}
									dir={localeDir(lang)}
									spellcheck="true"
									enterkeyhint="next"
									aria-label={[t('grid.cell', { lang: languageName(lang), code: lang, key }), changed && t('grid.edited'), missing && t('grid.notTranslatedState')]
										.filter(Boolean)
										.join(', ')}
									aria-invalid={!!warn}
									aria-describedby={warn ? `w-${r}-${c}` : undefined}
									placeholder={gone
										? ''
										: doc.isOptional(lang, key)
											? t('grid.optionalPlural')
											: lang === doc.source
												? t('grid.missingInSource')
												: t('grid.notTranslated')}
									disabled={gone}
									value={gone ? '' : doc.get(lang, key)}
									oninput={(e) => doc.set(lang, key, e.currentTarget.value)}
									onchange={() => onfilled(lang)}
									onfocus={() => oncell({ key, lang })}
									onkeydown={(e) => onkeydown(e, lang, key, r, c)}
								></textarea>
							{/if}
							{#if warn}<p class="warn-text" id="w-{r}-{c}">{describe(warn)}</p>{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
	{#if rows.length < keys.length}
		<div class="more" bind:this={sentinel}>{t('grid.showing', { shown: rows.length, total: keys.length })}</div>
	{/if}
</div>

<style>
	.scroller {
		--key: 13rem;
		--src: 16rem;
		--pad: 0.75rem;
		flex: 1;
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
		/* A box that gets focus is never under the header row or the sticky columns. */
		scroll-padding: 4rem 0.5rem 0.5rem calc(var(--key) + 0.5rem);
	}
	table {
		border-collapse: separate;
		border-spacing: 0;
		table-layout: fixed;
		width: max(100%, calc(var(--key) + var(--n) * var(--src)));
	}
	th,
	td {
		border-right: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
		vertical-align: top;
		text-align: start;
		font-weight: 400;
		padding: 0;
	}
	th:last-child,
	td:last-child {
		border-right: 0;
	}
	/* A stronger rule where the group of keys changes. */
	.end > * {
		border-bottom-color: var(--box);
	}

	thead th {
		position: sticky;
		top: 0;
		z-index: 3;
		height: 3.5rem;
		padding: 0.4375rem var(--pad);
		border-bottom-color: var(--box);
		background: var(--surface);
	}
	thead .key-col {
		z-index: 5;
		background: var(--surface);
	}
	.lang,
	.count {
		display: block;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.lang {
		font-weight: 600;
	}
	.code {
		font: 400 var(--t-sm) var(--mono);
		color: var(--ink-2);
	}
	.count {
		font-size: var(--t-sm);
		color: var(--ink-2);
	}
	.count .link:focus-visible {
		outline-offset: -2px;
	}

	.key-col {
		position: sticky;
		left: 0;
		z-index: 2;
		width: var(--key);
		background: var(--ground);
	}
	tbody .key-col {
		padding: 0.75rem 0.5rem 0.5rem 1rem;
	}
	thead .key-col {
		padding-left: 1rem;
	}
	.key {
		display: block;
		font: 400 var(--t-sm) / 1.5 var(--mono);
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.key b {
		font-weight: 600;
		color: var(--ink);
	}
	.tag {
		font-size: var(--t-sm);
		font-weight: 600;
		color: var(--act);
	}
	.row-actions {
		position: absolute;
		top: 0.5rem;
		right: 0.25rem;
		display: flex;
		background: var(--ground);
		box-shadow: -0.5rem 0 0.5rem var(--ground);
		opacity: 0;
	}
	tr:not(:hover):not(:focus-within):not(.gone) .row-actions {
		pointer-events: none;
	}
	tr:hover .row-actions,
	.row-actions:focus-within,
	tr.gone .row-actions {
		opacity: 1;
	}
	@media (hover: none) {
		.row-actions {
			opacity: 1;
		}
	}

	/* A gap is a mint, dotted box in its cell; with text the cell is plain. */
	td {
		position: relative;
		background: var(--ground);
	}
	textarea {
		display: block;
		width: 100%;
		min-height: 2.75rem;
		field-sizing: content;
		padding: 0.625rem var(--pad);
		/* The whole cell takes a click; the text stops at a comfortable measure. */
		padding-inline-end: max(var(--pad), 100% - 70ch);
		border: 0;
		border-radius: 0;
		background: transparent;
		font-size: var(--t-body);
		line-height: 1.5;
		resize: none;
		overflow-wrap: anywhere;
	}
	textarea:disabled {
		cursor: not-allowed;
	}
	td.missing::before {
		content: '';
		position: absolute;
		inset: 0.25rem;
		border: 1px dotted var(--box);
		border-radius: var(--radius);
		background: var(--todo);
	}
	td.missing textarea {
		position: relative;
	}
	/* The box that is answering has the logo's shape: round, with the tail at its start. */
	textarea:focus {
		position: relative;
		outline: 2px solid var(--act);
		outline-offset: -2px;
		border-radius: var(--tail);
		background: var(--ground);
	}
	textarea[dir='rtl']:focus {
		border-radius: 10px 10px 2px 10px;
	}
	/* An edit leaves the tail behind. */
	td.changed::after {
		content: '';
		position: absolute;
		inset: auto auto 0 0;
		border: 0.375rem solid;
		border-color: transparent transparent var(--act) var(--act);
		pointer-events: none;
	}
	td.changed:has([dir='rtl'])::after {
		inset: auto 0 0 auto;
		border-color: transparent var(--act) var(--act) transparent;
	}
	.warn-text {
		padding: 0 var(--pad) 0.5rem;
		font-size: var(--t-sm);
		color: var(--alert);
	}
	td.warn textarea:not(:focus) {
		text-decoration: underline wavy var(--alert) 1px;
		text-underline-offset: 0.3em;
	}
	td.warn textarea:focus {
		outline-color: var(--alert);
	}
	.fixed {
		display: block;
		padding: 0.75rem var(--pad);
		color: var(--ink-2);
	}
	tr.gone .key {
		text-decoration: line-through;
		text-decoration-color: var(--alert);
	}
	tr.gone > * {
		background: var(--surface);
	}
	tr.gone .row-actions {
		background: var(--surface);
		box-shadow: none;
	}
	.cell-lang {
		display: none;
	}
	.more {
		padding: 1rem;
		color: var(--ink-2);
	}

	/* One language: both columns fit, also with enlarged text. On a wide screen the answer stays
	   close to the end of a short source. */
	.one {
		--src: 10rem;
	}
	@media (min-width: 90rem) {
		.one thead .src {
			width: min(36rem, 40vw);
		}
	}
	/* Every language: the source stays in sight while the others scroll. */
	@media (min-width: 64rem) {
		.scroller {
			--key: 15rem;
		}
		.scroller:not(.one) {
			scroll-padding-left: calc(var(--key) + var(--src) + 0.5rem);
		}
		.scroller:not(.one) .src {
			position: sticky;
			left: var(--key);
			width: var(--src);
			border-right-color: var(--box);
		}
		.scroller:not(.one) td.src {
			z-index: 2;
		}
		.scroller:not(.one) thead .src {
			z-index: 4;
		}
	}

	/* Phone: each key is a source text with its answer below, and the page scrolls. */
	@media (max-width: 47.99rem) {
		.scroller {
			overflow: visible;
		}
		table,
		tbody,
		tr,
		th,
		td {
			display: block;
			width: auto;
		}
		thead {
			display: none;
		}
		tr {
			padding: 0.75rem 1rem 1rem;
			border-bottom: 1px solid var(--rule);
		}
		tr.end {
			border-bottom-color: var(--box);
		}
		th,
		td,
		tbody .key-col {
			position: relative;
			left: auto;
			border: 0;
		}
		tbody .key-col {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			width: auto;
			padding: 0;
		}
		.key {
			flex: 1;
		}
		.row-actions {
			position: static;
			flex: none;
			margin-inline-end: -0.5rem;
			box-shadow: none;
		}
		.mini {
			min-height: 2.25rem;
		}
		.mini.icon {
			width: 2.25rem;
		}
		td {
			margin-top: 0.5rem;
			border: 1px solid var(--box);
			border-radius: var(--radius);
		}
		td.missing {
			border-color: transparent;
		}
		td.missing::before {
			inset: -1px;
		}
		textarea:focus {
			outline-offset: -1px;
		}
		td.changed::after {
			border-end-start-radius: 5px;
		}
		td.src {
			margin-top: 0;
			border: 0;
			border-radius: 0;
			background: transparent;
		}
		td.src textarea,
		td.src .fixed {
			min-height: 0;
			padding: 0.25rem 0;
		}
		td.src textarea:focus {
			padding-inline: 0.5rem;
		}
		.labels td:not(.src) .cell-lang {
			position: relative;
			display: block;
			padding: 0.5rem var(--pad) 0;
			font-size: var(--t-sm);
			color: var(--ink-2);
		}
		.labels td:not(.src) textarea {
			min-height: 2.25rem;
			padding-top: 0.125rem;
		}
	}
</style>
