<script>
    import { t } from 'whisper-i18n/svelte';

    /** `about` is the id of the element that names what is copied. */
    let { text, about } = $props();

    // What the last click did with which text: a button whose text has changed since says "Copy" again.
    let last = $state({ text: '', ok: false });
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    let timer;

    async function copy() {
        const copying = text;
        let ok = true;
        try {
            await navigator.clipboard.writeText(copying);
        } catch {
            ok = false; // blocked by the browser: the text is still there to select
        }
        last = { text: copying, ok };
        clearTimeout(timer);
        timer = setTimeout(() => last.text = '', ok ? 2000 : 5000);
    }
</script>

<button class="copy" aria-describedby={about} onclick={copy}>
    <span aria-live="polite">{last.text !== text ? t('copy.action') : last.ok ? t('copy.done') : t('copy.failed')}</span>
</button>

<style>
    .copy {
        flex: none;
        min-height: 1.75rem;
        padding: 0 0.625rem;
        border: 1px solid var(--control);
        border-radius: var(--radius);
        background: transparent;
        color: inherit;
        font: 600 0.8125rem/1.2 var(--font);
        cursor: pointer;
    }
    .copy:hover {
        border-color: currentColor;
        background: var(--hover);
    }
</style>
