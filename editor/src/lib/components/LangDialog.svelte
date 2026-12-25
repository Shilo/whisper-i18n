<script>
	import Dialog from './Dialog.svelte';
	import { t } from 'whisper-i18n/svelte';
	import { languageName, LANG_PATTERN } from '../lang.js';
	import { split } from '../i18n.js';

	/** `start`: the code to begin with, when a link asked for a language that has no file yet. */
	/** @type {{ open: boolean, doc: import('../doc.svelte.js').LocaleDoc, start?: string, ondone: (lang: string) => void }} */
	let { open = $bindable(), doc, start = '', ondone } = $props();

	let code = $state('');
	let touched = $state(false);

	$effect(() => {
		if (open) (code = start), (touched = false);
	});

	let c = $derived(code.trim());
	let error = $derived(
		!c
			? t('lang.enter')
			: !LANG_PATTERN.test(c)
				? t('lang.pattern')
				: doc.langs.includes(c)
					? t('lang.exists')
					: null
	);
	let name = $derived(!error ? languageName(c) : '');

	/** @param {SubmitEvent} e */
	function submit(e) {
		e.preventDefault();
		touched = true;
		if (error) return;
		doc.addLanguage(c);
		open = false;
		ondone(c);
	}
</script>

<Dialog bind:open title={t('lang.title')}>
	<form id="lang-form" class="field" onsubmit={submit} novalidate>
		<label class="label" for="l-code">{t('lang.code')}</label>
		<!-- svelte-ignore a11y_autofocus -->
		<input
			id="l-code"
			class="input mono"
			bind:value={code}
			onblur={() => (touched = true)}
			placeholder="de"
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			autofocus
			aria-invalid={touched && !!error}
			aria-describedby="l-hint"
		/>
		{#if touched && error}
			<p id="l-hint" class="error-text">{error}</p>
		{:else}
			<p id="l-hint" class="hint">
				{#if name && name !== c}{name}.{' '}{/if}{#each split(t('lang.creates')) as part, i (i)}{#if i % 2}<code>{doc.dir}/{c || 'xx'}.json</code
					>{:else}{part}{/if}{/each}
			</p>
		{/if}
	</form>
	{#snippet footer()}
		<button class="btn" type="button" onclick={() => (open = false)}>{t('common.cancel')}</button>
		<button class="btn solid" type="submit" form="lang-form">{t('lang.submit')}</button>
	{/snippet}
</Dialog>
