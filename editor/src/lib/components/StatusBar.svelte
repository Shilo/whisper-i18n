<script>
	import { t } from 'whisper-i18n/svelte';
	import Icon from './Icon.svelte';
	import { split } from '../i18n.js';

	/**
	 * @type {{ edits: number, files: number, draftSaved: boolean, ondiscard: () => void, onreview: () => void }}
	 */
	let { edits, files, draftSaved, ondiscard, onreview } = $props();
</script>

<footer class="status">
	<p class="summary" aria-live="polite">
		{#if edits}
			<span class="tick" aria-hidden="true"></span>
			{#each split(t('status.summary')) as part, i (i)}{#if part === 'edits' && i % 2}<strong>{t('status.edits', { count: edits })}</strong
				>{:else if i % 2}{t('status.files', { count: files })}{:else}{part}{/if}{/each}
			{#if draftSaved}<span class="saved">· {t('status.draft')}</span>{/if}
		{:else}
			<span class="none">{t('status.none')}</span>
		{/if}
	</p>
	<p class="keys hint" aria-hidden="true">
		{#each split(t('status.keys')) as part, i (i)}{#if part === 'enter' && i % 2}<kbd>Enter</kbd>{:else if part === 'shiftEnter' && i % 2}<kbd
					>Shift</kbd
				>+<kbd>Enter</kbd>{:else if i % 2}<kbd>Esc</kbd>{:else}{part}{/if}{/each}
	</p>
	{#if edits}
		<button class="btn quiet" onclick={ondiscard}>{t('common.discard')}</button>
	{/if}
	<button class="btn primary" disabled={!edits} onclick={onreview}>
		<Icon name="send" size={16} /> {t('status.review')}
	</button>
</footer>

<style>
	.status {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: var(--bar-h);
		padding: 0.375rem 0.75rem calc(0.375rem + env(safe-area-inset-bottom));
		background: var(--paper-2);
		border-top: 1px solid var(--rule-strong);
	}
	.summary {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
	}
	.tick {
		width: 0.625rem;
		height: 0.625rem;
		flex: none;
		background: linear-gradient(225deg, var(--air) 50%, transparent 50%);
	}
	.none,
	.saved {
		color: var(--ink-2);
	}
	.saved {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.keys {
		margin-left: auto;
		white-space: nowrap;
	}
	.keys kbd {
		margin-left: 0.5rem;
	}
	.keys kbd + kbd {
		margin-left: 0;
	}
	@media (max-width: 64rem) {
		.keys {
			display: none;
		}
		.summary {
			margin-right: auto;
		}
	}
	@media (max-width: 30rem) {
		.saved {
			display: none;
		}
	}
</style>
