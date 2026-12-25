<script>
	import { tick } from 'svelte';
	import { oauthAvailable, startDeviceFlow, finishSignIn, PAT_URL } from '../auth.js';
	import { t } from 'whisper-i18n/svelte';
	import Icon from './Icon.svelte';
	import { split } from '../i18n.js';
	import { REMEMBER_DAYS } from '../session.svelte.js';
	import RepoIntro from './RepoIntro.svelte';

	/**
	 * `invite`: the repository a shared link opens, shown in place of the editor's introduction.
	 * @type {{ ondemo: () => void, invite?: { repo: string, branch: string, dir: string, source: string, lang: string } | null }}
	 */
	let { ondemo, invite = null } = $props();

	let token = $state('');
	/** Keep the token on this device for 30 days, not only in this tab: the reader's choice, off at first. */
	let remember = $state(false);
	let busy = $state(false);
	let error = $state('');
	/** @type {{ userCode: string, verificationUri: string, cancel: () => void } | null} */
	let device = $state.raw(null);
	let copied = $state(false);
	/** @type {HTMLButtonElement | undefined} */ let githubButton = $state();
	/** @type {HTMLAnchorElement | undefined} */ let deviceLink = $state();
	/** @type {HTMLInputElement | undefined} */ let tokenInput = $state();

	/** Focus a control once the block it lives in has been rendered. */
	const focusSoon = (/** @type {() => HTMLElement | undefined} */ el) => tick().then(() => el()?.focus());

	async function github() {
		error = '';
		busy = true;
		try {
			const flow = await startDeviceFlow(remember);
			device = flow;
			focusSoon(() => deviceLink);
			flow.done.then(
				() => (device = null),
				(e) => {
					if (device !== flow) return; // cancelled
					error = e.message;
					device = null;
					focusSoon(() => githubButton);
				}
			);
		} catch (e) {
			error = e.message;
			focusSoon(() => githubButton);
		} finally {
			busy = false;
		}
	}

	function cancel() {
		device?.cancel();
		device = null;
		focusSoon(() => githubButton);
	}

	/** @param {SubmitEvent} e */
	async function useToken(e) {
		e.preventDefault();
		if (!token.trim()) return (error = t('signIn.pasteFirst'));
		error = '';
		busy = true;
		try {
			await finishSignIn(token, remember);
			token = '';
		} catch (err) {
			error = err.status === 401 ? t('signIn.tokenRejected') : err.message;
		} finally {
			busy = false;
		}
	}

	async function copyCode() {
		try {
			await navigator.clipboard.writeText(device?.userCode ?? '');
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* clipboard blocked; the code is visible and selectable */
		}
	}
</script>

{#snippet tokenForm()}
	<form class="token" onsubmit={useToken}>
		<div class="field">
			<label class="label" for="token">{t('signIn.token')}</label>
			<input
				id="token"
				class="input mono"
				type="password"
				autocomplete="off"
				spellcheck="false"
				placeholder="github_pat_…"
				aria-describedby="token-hint"
				bind:value={token}
				bind:this={tokenInput}
				data-focus={!oauthAvailable || undefined}
			/>
			<!-- Contents and Pull requests are the permissions as GitHub names them, in English. -->
			<p class="hint" id="token-hint">
				{#each split(t('signIn.tokenHint')) as part, i (i)}{#if part === 'link' && i % 2}<a
							href={PAT_URL}
							target="_blank"
							rel="noopener noreferrer">{t('signIn.createToken')}</a
						>{:else if i % 2}<strong>{part === 'contents' ? 'Contents' : 'Pull requests'}</strong>{:else}{part}{/if}{/each}
			</p>
		</div>
		<div class="actions">
			<button class="btn wide" class:solid={!oauthAvailable} disabled={busy}>{busy ? t('signIn.checking') : t('signIn.withToken')}</button>
			{#if !oauthAvailable && !invite}
				<button class="btn wide" type="button" onclick={ondemo} title={t('signIn.lookingHint')}>{t('common.openDemo')}</button>
			{/if}
		</div>
	</form>
{/snippet}

{#snippet signIn()}
	<section class="sign-in" aria-labelledby="signin-title">
		<h2 id="signin-title" class="visually-hidden">{t('signIn.title')}</h2>
		{#if device}
			<div class="device">
				<p>{t('signIn.enterCode')}</p>
				<div class="code">
					<output aria-label={t('signIn.code')}>{device.userCode}</output>
					<button class="btn quiet icon" onclick={copyCode} aria-label={copied ? t('signIn.copied') : t('signIn.copy')}>
						<Icon name={copied ? 'check' : 'copy'} />
					</button>
				</div>
				<div class="actions">
					<a class="btn solid wide" href={device.verificationUri} target="_blank" rel="noopener noreferrer" bind:this={deviceLink}>
						{t('signIn.openDevice')} <Icon name="external" size={16} />
					</a>
					<button class="btn wide" onclick={cancel}>{t('common.cancel')}</button>
				</div>
				<p class="waiting" aria-live="polite"><span class="pulse" aria-hidden="true"></span>{t('signIn.waiting')}</p>
			</div>
		{:else}
			{#if oauthAvailable}
				<div class="actions">
					<button class="btn solid wide" onclick={github} disabled={busy} bind:this={githubButton} data-focus>
						<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
						{t('signIn.continue')}
					</button>
					{#if !invite}<button class="btn wide" onclick={ondemo} title={t('signIn.lookingHint')}>{t('common.openDemo')}</button>{/if}
				</div>
			{:else}
				{@render tokenForm()}
			{/if}
			<label class="remember">
				<input type="checkbox" bind:checked={remember} />
				{t('signIn.remember', { days: REMEMBER_DAYS })}
			</label>
		{/if}

		{#if error}<p class="error-text" role="alert">{error}</p>{/if}

		<div class="more">
			{#if oauthAvailable && !device}
				<details ontoggle={(e) => e.currentTarget.open && tokenInput?.focus()}>
					<summary>{t('signIn.useToken')}</summary>
					{@render tokenForm()}
				</details>
			{/if}
			<details>
				<summary>{t('signIn.how')}</summary>
				<dl>
					{#if oauthAvailable}
						<dt>{t('signIn.continue')}</dt>
						<dd>{t('signIn.why')} {t('signIn.scope')}</dd>
						<dd>{t('signIn.relay', { button: t('signIn.continue') })}</dd>
					{/if}
					<dt>{t('signIn.token')}</dt>
					<dd>{t('signIn.privacy')}</dd>
					<dt>{t('signIn.remember', { days: REMEMBER_DAYS })}</dt>
					<dd>{t('signIn.rememberHint')}</dd>
				</dl>
			</details>
		</div>
		<a class="terms" href="https://github.com/Shilo/Shilo/blob/main/TERMS.md" target="_blank" rel="noopener noreferrer">{t('signIn.terms')}</a>
	</section>
{/snippet}

<div class="page" class:one={!invite}>
	{#if invite}
		<RepoIntro {...invite} {ondemo}>{@render signIn()}</RepoIntro>
	{:else}
		<div class="start">
			<h1>{t('signIn.headline')}</h1>
			<p class="lead">
				{#each split(t('signIn.intro')) as part, i (i)}{#if i % 2}<a href="{import.meta.env.BASE_URL}../">Whisper i18n</a>{:else}{part}{/if}{/each}
			</p>
			{@render signIn()}
		</div>
	{/if}
</div>

<style>
	.page {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 3rem;
		align-content: start;
		width: min(68rem, 100%);
		margin: 0 auto;
		padding: clamp(1.5rem, 6vh, 5rem) 1rem 3rem;
	}
	@media (min-width: 56rem) {
		.page {
			grid-template-columns: minmax(0, 1fr) minmax(0, 24rem);
			gap: 5rem;
			padding-inline: 2rem;
		}
	}
	/* The editor's own start page is one column, in the middle. */
	.one {
		grid-template-columns: minmax(0, 34rem);
		justify-content: center;
	}
	.start,
	.sign-in,
	.token,
	.device {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		justify-items: start;
	}
	.page :global(h1) {
		font-size: clamp(1.75rem, 1.25rem + 2.2vw, 2.5rem);
		line-height: 1.15;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}
	.page :global(.lead) {
		max-width: 56ch;
		font-size: var(--t-lg);
		color: var(--ink-2);
	}
	.sign-in {
		width: 100%;
		margin-top: 1rem;
		max-width: 34rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.token .field {
		width: 100%;
	}
	.token {
		width: 100%;
	}
	.remember {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 1.75rem;
		cursor: pointer;
	}
	.remember input {
		flex: none;
		width: 1.125rem;
		height: 1.125rem;
		margin: 0;
	}
	.more {
		width: 100%;
		margin-top: 0.5rem;
		border-bottom: 1px solid var(--rule);
	}
	details {
		border-top: 1px solid var(--rule);
	}
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 2.75rem;
		padding: 0.5rem 0.25rem;
		font-weight: 500;
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		content: '';
		flex: none;
		width: 0.4375rem;
		height: 0.4375rem;
		margin: 0 0.25rem 0.25rem 0;
		border: solid var(--act);
		border-width: 0 2px 2px 0;
		rotate: 45deg;
	}
	[open] > summary::after {
		margin-bottom: -0.25rem;
		rotate: 225deg;
	}
	summary:hover {
		color: var(--act);
	}
	details > :global(:not(summary)) {
		margin: 0;
		padding: 0.25rem 0.25rem 1.25rem;
	}
	dd {
		margin: 0.25rem 0 0;
		color: var(--ink-2);
	}
	dt {
		font-weight: 600;
	}
	dd + dt {
		margin-top: 1rem;
	}
	.terms {
		font-size: var(--t-sm);
	}
	.code {
		display: flex;
		flex-wrap: wrap; /* with enlarged text, where the code breaks at its hyphen */
		max-width: 100%;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0.5rem 0.5rem 1rem;
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	.code output {
		min-width: 0;
		font: 600 2rem/1.2 var(--mono);
		letter-spacing: 0.08em;
		user-select: all;
	}
	.waiting {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--ink-2);
	}
	.pulse {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: var(--act);
		animation: pulse 1.6s var(--ease) infinite;
	}
	@keyframes pulse {
		50% {
			opacity: 0.25;
		}
	}
	@media (max-width: 30rem) {
		.actions,
		.actions .btn {
			width: 100%;
		}
		.wide {
			padding: 0 0.75rem;
		}
	}
</style>
