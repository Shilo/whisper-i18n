<script>
    import { getLocales, t } from 'whisper-i18n/svelte';
    import { kilobytes } from '../words.js';
    import { files, total } from './downloads.svelte.js';
    import { repo } from './links.js';
    import Scale from './Scale.svelte';
    import { adapter, core, everything, others, svelte } from './sizes.js';

    const languages = $derived(files());
</script>

<section class="wrap" aria-labelledby="compare">
    <div class="split intro">
        <h2 id="compare">{t('compare.title')}</h2>
        <p class="lede">{t('compare.lede')}</p>
    </div>

    <ul>
        <!-- Without sizes from the browser there is nothing honest to draw here. -->
        {#if languages.length}
            <li class="page">
                <p>
                    <strong>{t('compare.page', { count: languages.length })}</strong>
                    <span class="size">{kilobytes(total())}</span>
                </p>
                <div class="stack">
                    <i class="tile own" style:--bytes={everything}></i>
                    {#each languages as { id, bytes } (id)}
                        <i class="tile language" style:--bytes={bytes}><span translate="no">{id}</span></i>
                    {/each}
                </div>
                <p class="note">{t('compare.sum', { size: kilobytes(everything) })}</p>
                {#if languages.length < getLocales().length}
                    <p class="note">{t('compare.grow')}</p>
                {/if}
            </li>
        {/if}
        <li class="code"><h3>{t('compare.code')}</h3><Scale /></li>
        {#each others as { name, bytes, note } (name)}
            {@const ours = name === 'Whisper i18n'}
            <li class:ours>
                <p>
                    <strong dir="ltr">{name}</strong>
                    <span class="size">{kilobytes(bytes)}</span>
                    <span class="note text">
                        {t(note)}{#if ours}. {t('compare.ours', { core: kilobytes(core), adapter: kilobytes(adapter), svelte: kilobytes(svelte) })}{/if}
                    </span>
                </p>
                <i class="tile" style:--bytes={bytes}></i>
            </li>
        {/each}
    </ul>
    <p class="note foot">{t('compare.measured')} <a href="{repo}#how-it-compares">{t('compare.more')}</a></p>

    <div class="split else">
        <h3>{t('compare.else.title')}</h3>
        <ul>
            <li>{t('compare.else.server')}</li>
            <li>{t('compare.else.components')}</li>
            <li>{t('compare.else.icu')}</li>
            <li>{t('compare.else.route')}</li>
            <li>{t('compare.else.service')}</li>
        </ul>
    </div>
</section>

<style>
    ul {
        margin: 0;
        padding: 0;
        list-style: none;
    }
    .intro {
        margin-bottom: 2.5rem;
    }
    p {
        margin: 0;
    }
    li > p {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0 0.75rem;
        margin-bottom: 0.375rem;
    }
    li + li {
        margin-top: 1.25rem;
    }
    strong {
        font-weight: 600;
    }
    .size {
        font-variant-numeric: tabular-nums;
    }
    .note {
        color: var(--ink-2);
        font-size: 0.9375rem;
    }
    li .text.note {
        margin-inline-start: auto;
    }
    .tile {
        height: 0.625rem;
        background: var(--control);
    }
    .ours .tile, .own {
        background: var(--library);
    }
    .page {
        padding-bottom: 1.75rem;
    }
    .page > p:first-child {
        font-size: 1.1875rem;
    }
    .page .note {
        margin-top: 0.5rem;
    }
    .stack {
        display: flex;
    }
    .stack .tile {
        height: 2.75rem;
        border-radius: 0;
    }
    /* Languages are mint, as the tiles above; the outline keeps them visible on white. */
    .stack .language {
        display: grid;
        place-items: center;
        border: 1px solid var(--accent);
        border-inline-start-width: 0;
        background: var(--mint);
        color: var(--deep);
        font: 600 min(0.8125rem, var(--bytes) / 1000 * var(--kb) * 0.7)/1 var(--mono);
    }
    .code {
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        justify-content: space-between;
        gap: 0.5rem 1rem;
        padding-top: 1.25rem;
        border-top: 1px solid var(--rule);
    }
    h3 {
        margin: 0;
    }
    .foot {
        margin-top: 1.75rem;
    }
    .else {
        margin-top: clamp(2.5rem, 5vw, 4rem);
        padding-top: 1.5rem;
        border-top: 1px solid var(--rule);
    }
    .else ul {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
        gap: 0.5rem 2.5rem;
    }
    .else li {
        margin: 0;
    }
    @media (max-width: 44rem) {
        li .text.note { width: 100%; margin: 0; }
    }
</style>
