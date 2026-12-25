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

	let showToken = $state(!oauthAvailable);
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
					<button class="btn solid wide" onclick={github} disabled={busy} bind:this={githubButton} aria-describedby="scope-hint" data-focus>
						<svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
						{t('signIn.continue')}
					</button>
					{#if !invite}<button class="btn wide" onclick={ondemo} title={t('signIn.lookingHint')}>{t('common.openDemo')}</button>{/if}
				</div>
				<p id="scope-hint" class="hint">{t('signIn.why')} {t('signIn.scope')}</p>
			{/if}

			{#if showToken}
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
							data-focus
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
			{:else}
				<button class="link" onclick={() => ((showToken = true), focusSoon(() => tokenInput))}>{t('signIn.useToken')}</button>
			{/if}

			<label class="remember">
				<input type="checkbox" bind:checked={remember} />
				<span>{t('signIn.remember', { days: REMEMBER_DAYS })}<span class="hint">{t('signIn.rememberHint')}</span></span>
			</label>
		{/if}

		{#if error}<p class="error-text" role="alert">{error}</p>{/if}

		<details>
			<summary>{t('signIn.how')}</summary>
			<div class="hint">
				{#if oauthAvailable}<p>{t('signIn.relay', { button: t('signIn.continue') })}</p>{/if}
				<p>{t('signIn.privacy')}</p>
				<p><a href="https://github.com/Shilo/Shilo/blob/main/TERMS.md" target="_blank" rel="noopener noreferrer">{t('signIn.terms')}</a></p>
			</div>
		</details>
	</section>
{/snippet}

<div class="page">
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
		<!-- Sample data, like the demo's files: it stays as it is in every interface language. -->
		<figure class="example" aria-label={t('signIn.example')}>
			<div class="pair">
				<code>notes.<b>empty</b></code>
				<p lang="en">No notes yet. Start with a title.</p>
				<p class="answer" lang="fr">Aucune note pour le moment.</p>
			</div>
			<div class="pair">
				<code>notes.<b>pinned</b></code>
				<p lang="en">Pinned</p>
				<p class="gap">{t('grid.notTranslated')}</p>
			</div>
		</figure>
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
		padding-top: 1rem;
		border-top: 1px solid var(--rule);
	}
	.remember {
		display: flex;
		gap: 0.625rem;
		cursor: pointer;
	}
	.remember input {
		flex: none;
		width: 1.125rem;
		height: 1.125rem;
		margin: 0.125rem 0 0;
	}
	.remember .hint {
		display: block;
	}
	summary {
		width: fit-content;
		color: var(--act);
	}
	details div {
		display: grid;
		gap: 0.5rem;
		padding-top: 0.5rem;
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
	.example {
		display: grid;
		gap: 1.75rem;
		align-self: start;
		margin: 0.5rem 0 0;
		padding: 1.5rem;
		border-radius: var(--radius-lg);
		background: var(--surface);
		font-size: var(--t-body);
	}
	.pair {
		display: grid;
		gap: 0.25rem;
	}
	.pair code {
		font-size: var(--t-sm);
		color: var(--ink-2);
	}
	.pair b {
		font-weight: 600;
		color: var(--ink);
	}
	.answer,
	.gap {
		margin-top: 0.375rem;
		padding: 0.625rem 0.75rem;
	}
	.answer {
		border: 2px solid var(--act);
		border-radius: var(--tail);
		background: var(--ground);
	}
	.gap {
		border: 1px dotted var(--box);
		border-radius: var(--radius);
		background: var(--todo);
		color: var(--ink-2);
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
