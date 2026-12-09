<script>
	import { toast, dismiss } from '../toast.svelte.js';
	import { t } from 'whisper-i18n/svelte';
	import Icon from './Icon.svelte';

	/** The pinned message, then the passing one. */
	const slots = /** @type {const} */ (['pinned', 'current']);
</script>

<!-- The live region is always present so screen readers announce new messages. -->
<div class="region" role={toast.current?.tone === 'error' ? 'alert' : 'status'} aria-live={toast.current?.tone === 'error' ? 'assertive' : 'polite'}>
	{#each slots as which (which)}
		{@const msg = toast[which]}
		{#if msg}
			<div class="toast {msg.tone}">
				<p>{msg.text}</p>
				{#if msg.action?.href}
					<a class="btn quiet" href={msg.action.href} target="_blank" rel="noopener noreferrer">{msg.action.label} <Icon name="external" size={14} /></a>
				{:else if msg.action?.run}
					<button class="btn quiet" onclick={() => (msg.action?.run?.(), dismiss(which))}>{msg.action.label}</button>
				{/if}
				<button class="btn quiet icon" aria-label={t('common.dismiss')} onclick={() => dismiss(which)}><Icon name="x" size={16} /></button>
			</div>
		{/if}
	{/each}
</div>

<style>
	.region {
		position: fixed;
		z-index: 60;
		left: 50%;
		bottom: calc(var(--bar-h) + 1rem + env(safe-area-inset-bottom));
		translate: -50% 0;
		width: min(34rem, calc(100vw - 2rem));
		display: grid;
		gap: 0.5rem;
		pointer-events: none;
	}
	.toast {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.375rem 0.375rem 0.375rem 0.875rem;
		border: 1px solid var(--rule-strong);
		border-radius: var(--radius);
		background: var(--field);
		box-shadow: var(--shadow);
		pointer-events: auto;
		animation: rise 220ms var(--ease);
	}
	.toast.error {
		border-color: var(--alert);
		background: var(--alert-wash);
	}
	.toast.error p {
		color: var(--alert);
	}
	.toast.success {
		border-color: var(--form-ink);
	}
	p {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
		font-size: var(--t-ui);
		padding: 0.25rem 0;
	}
	.toast :global(.btn.quiet) {
		color: var(--form-ink);
	}
	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 0.5rem;
		}
	}
</style>
