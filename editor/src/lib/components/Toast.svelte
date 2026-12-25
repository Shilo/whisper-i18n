<script>
	import { toast, dismiss } from '../toast.svelte.js';
	import { t } from 'whisper-i18n/svelte';
	import Icon from './Icon.svelte';

	/**
	 * `current`: the passing message, over the page. `pinned`: a message that stays until it is
	 * closed, in the page, so it never covers a row.
	 * @type {{ which: 'current' | 'pinned' }}
	 */
	let { which } = $props();

	const msg = $derived(toast[which]);
</script>

<!-- The live region is always present so screen readers announce new messages. -->
<div class="region {which}" role={msg?.tone === 'error' ? 'alert' : 'status'}>
	{#if msg}
		<div class="message {msg.tone}">
			{#if msg.tone === 'success'}<Icon name="check" size={18} />{/if}
			<p>{msg.text}</p>
			{#if msg.action}
				<button class="btn quiet" onclick={() => (msg.action?.run(), dismiss(which))}>{msg.action.label}</button>
			{/if}
			<button class="btn quiet icon" aria-label={t('common.dismiss')} onclick={() => dismiss(which)}><Icon name="x" size={16} /></button>
		</div>
	{/if}
</div>

<style>
	.current {
		position: fixed;
		z-index: 60;
		left: 50%;
		bottom: calc(4.5rem + env(safe-area-inset-bottom));
		translate: -50% 0;
		width: max-content;
		max-width: min(36rem, calc(100vw - 2rem));
	}
	.message {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.25rem 0.25rem 0.25rem 1rem;
		background: var(--surface);
	}
	.current .message {
		border: 1px solid var(--box);
		border-radius: var(--radius-lg);
		background: var(--ground);
		box-shadow: var(--shadow);
		animation: rise 220ms var(--ease);
	}
	.pinned .message {
		border-bottom: 1px solid var(--rule);
	}
	.region .error {
		border-color: var(--alert);
		background: var(--alert-wash);
		color: var(--alert);
	}
	.success > :global(svg) {
		flex: none;
		color: var(--act);
	}
	p {
		flex: 1;
		min-width: 0;
		padding: 0.375rem 0;
		overflow-wrap: anywhere;
	}
	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 0.5rem;
		}
	}
</style>
