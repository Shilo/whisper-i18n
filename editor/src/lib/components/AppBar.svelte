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
	<!-- The homepage of the library is one level above the editor. -->
	<a class="home" href="{import.meta.env.BASE_URL}../">
		<picture>
			{#if address || demo}
				<source media="(max-width: 47.99rem)" srcset="{import.meta.env.BASE_URL}brand/icon.svg" />
			{/if}
			<img src="{import.meta.env.BASE_URL}brand/inline.svg" alt="Whisper i18n" width="143" height="28" />
		</picture>
	</a>
	<span class="sub">{t('app.mark')}</span>

	{#if address || demo}
		<button class="btn address" onclick={onsettings} title={demo ? t('bar.demoSettings') : t('bar.change')}>
			<span class="repo">{address ? address.repo : t('bar.sample')}</span>
			<span class="meta"
				>{#each split(t(address ? 'bar.where' : 'bar.in')) as part, i (i)}{#if i % 2}<code>{part === 'branch' ? address?.branch : (address?.dir ?? 'src/locales')}</code
					>{:else}{part}{/if}{/each}</span
			>
			<Icon name="settings" size={16} />
		</button>
	{/if}

	<div class="end">
		<label class="btn pick" title={t('language.label')}>
			<Icon name="lang" size={18} />
			<span class="pick-name" aria-hidden="true">{localeName(getLocale())}</span>
			<select aria-label={t('language.label')} value={auto ? '' : getLocale()} onchange={pick}>
				<option value="">{t('language.automatic', { name: localeName(detectLocale() || 'en') })}</option>
				{#each [...getLocales()].sort() as id (id)}<option value={id} lang={id}>{localeName(id)}</option>{/each}
			</select>
		</label>
		{#if demo}
			<button class="btn" onclick={onexitdemo}>{t('common.exitDemo')}</button>
		{:else if auth.token}
			{#if auth.user}
				<span class="user">
					{#if auth.user.avatar}<img src={auth.user.avatar} alt="" width="24" height="24" />{/if}
					<span class="login">{auth.user.login}</span>
				</span>
			{/if}
			<button class="btn icon" aria-label={t('common.signOut')} title={t('common.signOut')} onclick={onsignout}><Icon name="out" /></button>
		{/if}
	</div>
</header>

<style>
	.bar {
		--focus: #fff;
		display: flex;
		flex-wrap: wrap; /* with enlarged text */
		align-items: center;
		gap: 0.75rem;
		min-height: 3.5rem;
		padding: 0.25rem 0.5rem 0.25rem 1rem;
		background: var(--bar);
		color: #fff;
	}
	.home {
		flex: none;
		border-radius: 4px;
	}
	.home img {
		display: block;
	}
	.sub {
		font-size: var(--t-ui);
		/* On the baseline of the lettering, which sits above the tail of the W. */
		padding-top: 0.125rem;
	}
	.bar .btn {
		min-width: 0;
		border-color: transparent;
		background: transparent;
		color: inherit;
	}
	.bar .btn:hover {
		background: rgb(255 255 255 / 0.12);
	}
	.bar .address {
		flex: 1 1 5.5rem;
		max-width: max-content;
		border-color: var(--bar-line);
		padding: 0 0.625rem;
	}
	.repo {
		font-weight: 600;
	}
	.repo,
	.meta {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.meta {
		font-weight: 400;
	}
	.end {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		align-items: center;
		gap: 0.25rem;
		max-width: 100%;
		margin-inline-start: auto;
	}
	.pick {
		position: relative;
		padding: 0 0.625rem;
	}
	.pick:has(select:focus-visible) {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}
	/* The native list does the work; it covers the button so a click or tap anywhere opens it. */
	.pick select {
		position: absolute;
		inset: 0;
		width: 100%;
		min-width: 0; /* a styled select is at least as wide as its text */
		overflow: hidden;
		opacity: 0;
		font-size: 1rem; /* no zoom on iOS */
		cursor: pointer;
	}
	.user {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding-inline-start: 0.5rem;
	}
	.user img {
		border-radius: 50%;
	}
	@media (max-width: 64rem) {
		.compact .meta {
			display: none;
		}
	}
	@media (max-width: 47.99rem) {
		.compact .home img {
			width: 36px;
			height: 36px;
		}
		.compact .sub,
		.compact .pick-name,
		.login {
			display: none;
		}
	}
</style>
