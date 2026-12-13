<script>
	import Icon from './Icon.svelte';
	import { t, getLocale, getLocales, setLocale, resetLocale, detectLocale, localeName } from 'whisper-i18n/svelte';
	import { auth } from '../session.svelte.js';
	import { hasChoice, split } from '../i18n.js';

	/**
	 * @type {{
	 *   address?: { repo: string, branch: string, dir: string } | null,
	 *   demo?: boolean,
	 *   onsettings?: () => void,
	 *   onsignout?: () => void,
	 *   onexitdemo?: () => void
	 * }}
	 */
	let { address = null, demo = false, onsettings, onsignout, onexitdemo } = $props();

	// The interface language: "Automatic" follows the browser, any other entry is remembered.
	let auto = $state(!hasChoice());

	/** @param {Event & { currentTarget: HTMLSelectElement }} e */
	async function pick(e) {
		const select = e.currentTarget;
		const was = auto;
		auto = !select.value;
		if (auto) return resetLocale();
		if ((await setLocale(select.value)) === false) {
			auto = was;
			select.value = was ? '' : getLocale();
		}
	}
</script>

<header class="bar" class:compact={!!address || demo}>
	<span class="mark">
		<picture>
			{#if address || demo}
				<source media="(max-width: 47.99rem)" srcset={import.meta.env.BASE_URL + 'brand/icon.svg'} />
			{/if}
			<source media="(prefers-color-scheme: dark)" srcset={import.meta.env.BASE_URL + 'brand/stacked.svg'} />
			<img src={import.meta.env.BASE_URL + 'brand/stacked-light.svg'} alt="Whisper i18n" width="125" height="40" />
		</picture>
		<span class="sub">{t('app.mark')}</span>
	</span>

	{#if address}
		<button class="address" onclick={onsettings} title={t('bar.change')}>
			<span class="repo">{address.repo}</span>
			<span class="meta"
				>{#each split(t('bar.where')) as part, i (i)}{#if i % 2}{part === 'branch' ? address.branch : address.dir}{:else}<span class="sep"
							>{part}</span
						>{/if}{/each}</span
			>
			<Icon name="settings" size={16} />
		</button>
	{:else if demo}
		<button class="address" onclick={onsettings} title={t('bar.demoSettings')}>
			<span class="repo">{t('bar.sample')}</span>
			<span class="meta"
				>{#each split(t('bar.in')) as part, i (i)}{#if i % 2}src/locales{:else}<span class="sep">{part}</span>{/if}{/each}</span
			>
			<Icon name="settings" size={16} />
		</button>
	{/if}

	<div class="end">
		<label class="btn quiet pick" title={t('language.label')}>
			<Icon name="lang" size={16} />
			<span class="pick-code" aria-hidden="true">{getLocale()}</span>
			<select aria-label={t('language.label')} value={auto ? '' : getLocale()} onchange={pick}>
				<option value="">{t('language.automatic', { name: localeName(detectLocale() || 'en') })}</option>
				{#each [...getLocales()].sort() as id (id)}<option value={id} lang={id}>{localeName(id)}</option>{/each}
			</select>
		</label>
		{#if demo}
			<span class="demo-tag">{t('bar.demo')}</span>
			<button class="btn quiet" onclick={onexitdemo}>{t('common.exitDemo')}</button>
		{:else if auth.token}
			{#if auth.user}
				<span class="user">
					{#if auth.user.avatar}<img src={auth.user.avatar} alt="" width="24" height="24" />{/if}
					<span class="login">{auth.user.login}</span>
				</span>
			{/if}
			<button class="btn quiet icon" aria-label={t('common.signOut')} title={t('common.signOut')} onclick={onsignout}><Icon name="out" /></button>
		{/if}
	</div>
</header>

<style>
	.bar {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: var(--bar-h);
		padding: 0 0.5rem 0 0.75rem;
		background: var(--paper-2);
		border-bottom: 1px solid var(--rule-strong);
	}
	.mark {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		flex: none;
	}
	.mark img {
		display: block;
	}
	.sub {
		font-size: var(--t-cap);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--form-ink);
		padding-top: 0.15rem;
	}
	.address {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		min-height: 2.25rem;
		padding: 0 0.625rem;
		border: 1px solid var(--rule);
		border-radius: var(--radius);
		background: var(--field);
		color: var(--form-ink);
		font-family: var(--mono);
		font-size: var(--t-sm);
		cursor: pointer;
	}
	.address:hover {
		border-color: var(--form-ink);
	}
	.repo {
		color: var(--ink);
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.meta {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.sep {
		font-family: var(--font);
		color: var(--ink-2);
	}
	.end {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin-left: auto;
		flex: none;
	}
	.pick {
		position: relative;
		gap: 0.375rem;
		padding: 0 0.5rem;
	}
	.pick:has(select:focus-visible) {
		outline: 2px solid var(--form-ink);
		outline-offset: 2px;
	}
	.pick-code {
		font: 600 var(--t-sm) var(--mono);
	}
	/* The native list does the work; it covers the button so a click or tap anywhere opens it. */
	.pick select {
		position: absolute;
		inset: 0;
		width: 100%;
		opacity: 0;
		font-size: 1rem; /* no zoom on iOS */
		cursor: pointer;
	}
	.user {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--ink-2);
	}
	.user img {
		border-radius: 50%;
		border: 1px solid var(--rule);
	}
	.demo-tag {
		padding: 0.1rem 0.4rem;
		border: 1px solid var(--form-ink);
		color: var(--form-ink);
		font-size: var(--t-cap);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	@media (max-width: 47.99rem) {
		.compact .mark img {
			width: 32px;
			height: 32px;
		}
		.sub,
		.meta,
		.login {
			display: none;
		}
	}
	@media (max-width: 26rem) {
		.compact .pick-code {
			display: none;
		}
	}
</style>
