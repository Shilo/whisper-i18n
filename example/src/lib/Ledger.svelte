<script>
    import { getLocale, getLocales, localeName, t } from 'whisper-i18n/svelte';
    import { kilobytes, report } from '../words.js';
    import { file } from './downloads.svelte.js';
    import Scale from './Scale.svelte';
    import { everything } from './sizes.js';
    import { choose, last, loaded } from './switcher.svelte.js';

    // Every locale with a registered loader, named in its own language.
    const locales = getLocales();

    /** @param {string} id What the page can say about a language that has no size to draw. */
    function state(id) {
        if (loaded[id]) return t('ledger.loaded');
        if (id === last.id && last.outcome === 'slow') return t('ledger.loading');
        if (id === last.id && last.outcome === 'failed') return t('ledger.failed');
        return t('ledger.waiting');
    }
</script>

<section aria-labelledby="ledger">
    <div class="head">
        <h2 id="ledger">{t('ledger.title')}</h2>
        <Scale />
    </div>
    <ul>
        <li class="row library">
            <span class="name"><span class="text">{t('ledger.library')}</span></span>
            <span class="track">
                <i class="tile" style:--bytes={everything}></i>
                <span class="text">{kilobytes(everything)}</span>
                <span class="text entry">{t('ledger.entry')}</span>
            </span>
        </li>
        {#each locales as id (id)}
            {@const size = file(id)?.bytes}
            <li>
                <button class="row" aria-pressed={getLocale() === id}
                    aria-busy={id === last.id && last.outcome === 'slow'} onclick={() => choose(id)}>
                    <span class="name"><span class="said" lang={id}>{localeName(id)}</span></span>
                    <span class="track">
                        {#if size}
                            <i class="tile" style:--bytes={size}></i>
                            <span class="text">{kilobytes(size)}</span>
                        {:else}
                            <i class="dots"></i>
                            <span class="text state">{state(id)}</span>
                        {/if}
                    </span>
                </button>
            </li>
        {/each}
    </ul>
    <p role="status">{report(last.outcome, file(last.id))}</p>
</section>

<style>
    /* Name and weight stand side by side, and one above the other where large text leaves no room for both. */
    .head, .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.25rem 1rem;
    }
    h2, .name {
        flex: 0 0 14rem;
    }
    .head {
        align-items: end;
        padding-bottom: 0.875rem;
    }
    h2 {
        margin: 0;
        font-size: 1.1875rem;
        font-weight: 600;
        letter-spacing: 0;
    }
    ul {
        margin: 0;
        padding: 0;
        border-bottom: 1px solid var(--rule);
        list-style: none;
    }
    .row {
        box-sizing: border-box;
        width: 100%;
        min-height: 3.5rem;
        padding: 0.375rem 0;
        border: 0;
        border-top: 1px solid var(--rule);
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
    }
    button.row {
        cursor: pointer;
    }
    /* A weight takes the place of the dots under the pointer. Chromium then left the row marked as hovered. */
    button.row > * {
        pointer-events: none;
    }
    .library .name {
        font-size: 1.0625rem;
    }
    .said {
        display: inline-block;
        margin-inline-start: -0.625rem;
        padding: 0.125rem 0.625rem 0.1875rem;
        font-size: clamp(1.25rem, 1rem + 1vw, 1.75rem);
        font-weight: 600;
        line-height: 1.3;
        letter-spacing: -0.01em;
        white-space: nowrap;
    }
    .said:lang(ar), .said:lang(ja) {
        letter-spacing: 0;
    }
    button:hover .said {
        background: var(--hover);
    }
    button[aria-pressed='true'] .said {
        background: var(--mint);
        color: var(--deep);
    }
    .track {
        display: flex;
        flex: 1 1 8rem;
        flex-wrap: wrap;
        align-items: center;
        gap: 0 0.75rem;
        font-size: 0.9375rem;
        font-variant-numeric: tabular-nums;
    }
    .tile {
        height: 1.75rem;
        background: var(--mint);
    }
    .library .tile {
        background: var(--library);
    }
    .dots {
        flex: 1;
        min-width: 1rem;
        border-bottom: 2px dotted var(--control);
    }
    .state, .entry {
        color: var(--mint);
    }
    p {
        min-height: 3em;
        margin: 0.875rem 0 0;
        color: var(--mint);
        text-wrap: pretty;
    }
    @media (max-width: 34rem) {
        .head { justify-content: space-between; }
        h2 { flex: 0 1 auto; }
        .row { column-gap: 0.75rem; }
        .name { flex-basis: 7.75rem; }
        .track { column-gap: 0.5rem; font-size: 0.875rem; }
    }
</style>
