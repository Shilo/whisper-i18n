<script>
	import { t } from 'whisper-i18n/svelte';
	import Icon from './Icon.svelte';

	/**
	 * Native modal dialog: focus trapping, Escape and the backdrop come from the platform.
	 * While `busy`, only its footer works and it stays open: browsers close a dialog on a second
	 * Escape whatever the page says, so it opens again.
	 * @type {{
	 *   open: boolean,
	 *   title: string,
	 *   wide?: boolean,
	 *   busy?: boolean,
	 *   children: import('svelte').Snippet,
	 *   footer?: import('svelte').Snippet
	 * }}
	 */
	let { open = $bindable(), title, wide = false, busy = false, children, footer } = $props();

	/** @type {HTMLDialogElement | undefined} */
	let el = $state();
	const id = `dlg-${Math.random().toString(36).slice(2, 8)}`;

	$effect(() => {
		if (!el) return;
		if (open && !el.open) el.showModal();
		else if (!open && el.open) el.close();
	});
</script>

<dialog
	bind:this={el}
	class:wide
	aria-labelledby={id}
	onclose={() => (busy && open ? el?.showModal() : (open = false))}
	oncancel={(e) => busy && e.preventDefault()}
	onclick={(e) => e.target === el && !busy && el.close()}
>
	{#if open}
		<header>
			<h2 {id}>{title}</h2>
			<button class="btn quiet icon" aria-label={t('common.close')} disabled={busy} onclick={() => el?.close()}><Icon name="x" /></button>
		</header>
		<div class="body" inert={busy}>{@render children()}</div>
		{#if footer}<footer>{@render footer()}</footer>{/if}
	{/if}
</dialog>

<style>
	dialog {
		width: min(30rem, calc(100vw - 1.5rem));
		max-height: min(52rem, calc(100dvh - 2rem));
		padding: 0;
		border: 1px solid var(--box);
		border-radius: var(--radius-lg);
		background: var(--ground);
		color: var(--ink);
		box-shadow: var(--shadow);
		overflow: hidden;
		flex-direction: column;
	}
	dialog[open] {
		display: flex;
		animation: open 200ms var(--ease);
	}
	dialog.wide {
		width: min(54rem, calc(100vw - 1.5rem));
	}
	dialog::backdrop {
		background: var(--scrim);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.75rem 0.75rem 0.5rem 1.5rem;
	}
	.body {
		padding: 0.25rem 1.5rem 1.5rem;
		overflow: auto;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
		align-content: start;
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
		padding: 0.75rem 1.5rem calc(0.75rem + env(safe-area-inset-bottom));
		border-top: 1px solid var(--rule);
		background: var(--surface);
	}
	@media (max-width: 30rem) {
		dialog,
		dialog.wide {
			width: 100vw;
			max-width: 100vw;
			max-height: 94dvh;
			margin: auto 0 0;
			border-width: 1px 0 0;
			border-radius: var(--radius-lg) var(--radius-lg) 0 0;
		}
		header {
			padding-inline-start: 1rem;
		}
		.body,
		footer {
			padding-inline: 1rem;
		}
	}
	/* Little height, such as a phone on its side or very large text: scroll it all, not a slit of it. */
	@media (max-height: 30rem) {
		dialog {
			overflow: auto;
		}
		.body {
			flex: none;
			overflow: visible;
		}
	}
	@keyframes open {
		from {
			opacity: 0;
			translate: 0 0.75rem;
		}
	}
</style>
