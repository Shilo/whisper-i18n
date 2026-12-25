<script>
	import { t } from 'whisper-i18n/svelte';
	import Icon from './Icon.svelte';
	import { split } from '../i18n.js';

	/**
	 * What waits to be sent, from every file, also when its column is not on screen.
	 * @type {{
	 *   edits: number,
	 *   files: { count: number, names: string },
	 *   draft: '' | 'saved' | 'failed',
	 *   onnext: () => void,
	 *   onreview: () => void
	 * }}
	 */
	let { edits, files, draft, onnext, onreview } = $props();
</script>

<footer class="status">
	<p class="summary">
		{#if edits}
			<span>
				{#each split(t('status.summary')) as part, i (i)}{#if part === 'edits' && i % 2}<strong>{t('status.edits', { count: edits })}</strong
					>{:else if i % 2}{files.names || t('status.files', { count: files.count })}{:else}{part}{/if}{/each}
			</span>
			{#if draft === 'saved'}<span class="saved">· {t('status.draft')}</span>{/if}
		{:else}
			<span class="none">{t('status.none')}</span>
		{/if}
		{#if draft === 'failed'}<span class="failed" role="alert">{t('status.notSaved')}</span>{/if}
	</p>
	<p class="keys hint" aria-hidden="true">
		{#each split(t('status.keys')) as part, i (i)}{#if part === 'enter' && i % 2}<kbd>Enter</kbd>{:else if part === 'shiftEnter' && i % 2}<kbd
					>Shift</kbd
				>+<kbd>Enter</kbd>{:else if i % 2}<kbd>Esc</kbd>{:else}{part}{/if}{/each}
	</p>
	<button class="btn icon next" onclick={onnext} aria-label={t('toolbar.nextMissing')}><Icon name="next" /></button>
	<button class="btn solid" disabled={!edits} onclick={onreview}>{t('status.review')}</button>
</footer>

<style>
	.status {
		display: flex;
		flex-wrap: wrap; /* with enlarged text */
		align-items: center;
		justify-content: flex-end;
		gap: 0.75rem;
		min-height: 3.5rem;
		padding: 0.375rem 1rem calc(0.375rem + env(safe-area-inset-bottom));
		border-top: 1px solid var(--rule);
		background: var(--surface);
	}
	.summary {
		display: flex;
		flex-wrap: wrap;
		flex: 1 1 5.5rem;
		gap: 0 0.375rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.none,
	.saved {
		color: var(--ink-2);
	}
	.failed {
		color: var(--alert);
	}
	.keys {
		white-space: nowrap;
	}
	.keys kbd {
		margin-inline-start: 0.75rem;
	}
	.keys kbd + kbd {
		margin-inline-start: 0;
	}
	.next {
		display: none;
	}
	@media (max-width: 64rem) {
		.keys {
			display: none;
		}
	}
	@media (max-width: 47.99rem) {
		.status {
			position: sticky;
			z-index: 5;
			bottom: 0;
			gap: 0.5rem;
		}
		.saved {
			display: none;
		}
		.next {
			display: inline-flex;
		}
	}
</style>
