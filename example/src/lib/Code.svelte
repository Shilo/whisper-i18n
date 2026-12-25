<script>
    import CopyButton from './CopyButton.svelte';

    /** `file` is what the block is called: a path, or a phrase in the page's language. A single command has none. */
    let { code, file = '' } = $props();
    const id = $props.id();

    // Comments are set back; the rest of the code needs no colours.
    const parts = $derived(code.split(/(\/\/ .*)/));
</script>

{#if !file}
    <div class="line" dir="ltr"><code {id}>{code}</code><CopyButton text={code} about={id} /></div>
{:else}
<figure>
    <figcaption><span {id} class:path={/\.\w+$/.test(file)}>{file}</span><CopyButton text={code} about={id} /></figcaption>
    <!-- Focusable, so that a line wider than the block can be scrolled with the keyboard. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <pre dir="ltr" tabindex="0" role="region" aria-labelledby={id}><code>{#each parts as part, i}{#if i % 2}<i>{part}</i>{:else}{part}{/if}{/each}</code></pre>
</figure>
{/if}

<style>
    figure, .line {
        margin: 0;
        border-radius: var(--radius);
        background: var(--surface);
    }
    figcaption, .line {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding-block: 0.5rem;
        padding-inline: 1rem 0.5rem;
    }
    figcaption {
        color: var(--ink-2);
        font-size: 0.875rem;
        line-height: 1.4;
    }
    figcaption span {
        min-width: 0;
        overflow-wrap: anywhere;
    }
    .path {
        font-family: var(--mono);
    }
    pre {
        margin: 0;
        padding: 0.25rem 1rem 1rem;
        border-radius: var(--radius);
        overflow-x: auto;
        font: 0.8125rem/1.65 var(--mono);
        tab-size: 4;
    }
    pre code {
        font-size: inherit;
    }
    i {
        color: var(--ink-2);
        font-style: normal;
    }
</style>
