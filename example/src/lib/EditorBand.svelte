<script>
    import { getLocale, localeName, t } from 'whisper-i18n/svelte';
    import { editor } from './links.js';

    // Opens this page's own locale files: they are in the library's repository.
    const improve = $derived(`${editor}?repo=Shilo/whisper-i18n&path=example/src/locales&lang=${getLocale()}`);

    // Three of this page's own messages. The second column is a language it does not have yet.
    const keys = /** @type {const} */ (['hero.start', 'start.title', 'calls.title']);
    const absent = 'de';
</script>

<section class="band" aria-labelledby="editor">
    <div class="wrap">
        <div class="split">
            <div>
                <h2 id="editor">{t('editor.title')}</h2>
                <p class="lede">{t('editor.lede')}</p>
                <p class="actions">
                    <a class="button solid" href={editor}>{t('hero.editor')}</a>
                    <a class="button" href="{editor}?demo">{t('editor.sample')}</a>
                </p>
                {#if getLocale() !== 'en'}
                    <!-- Inside a sentence the name is used as the platform gives it: 'español', not 'Español'. -->
                    <p class="improve"><a href={improve}>{t('editor.improve', { language: localeName(getLocale(), undefined, true) })}</a></p>
                {/if}
            </div>
            <table>
                <caption>{t('editor.caption')}</caption>
                <thead>
                    <tr>
                        <th scope="col">{t('editor.key')}</th>
                        <th scope="col">{localeName(getLocale())}</th>
                        <th scope="col" lang={absent} dir="ltr">{localeName(absent)}</th>
                    </tr>
                </thead>
                <tbody>
                    {#each keys as key (key)}
                        <tr>
                            <th scope="row"><code dir="ltr">{key}</code></th>
                            <td><span class="text">{t(key)}</span></td>
                            <td class="gap"><span class="text">{t('editor.missing')}</span></td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    </div>
</section>

<style>
    .wrap {
        padding-block: clamp(3rem, 7vw, 5.5rem);
    }
    .split {
        align-items: center;
    }
    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin: 1.75rem 0 0;
    }
    .improve {
        margin: 1.25rem 0 0;
        font-weight: 600;
    }
    table {
        width: 100%;
        border-collapse: separate;
        border-spacing: 0;
        table-layout: fixed;
        border: 1px solid var(--grid);
        border-radius: 2px;
        background: var(--ground);
        color: var(--ink);
        --wash: var(--cell-wash);
    }
    caption {
        padding-top: 0.75rem;
        color: var(--caption);
        caption-side: bottom;
        font-size: 0.875rem;
        text-align: start;
    }
    th, td {
        padding: 0.75rem 1rem;
        border-inline-start: 1px solid var(--grid);
        border-top: 1px solid var(--grid);
        font-size: 1rem;
        font-weight: 400;
        text-align: start;
        vertical-align: top;
        overflow-wrap: break-word;
    }
    thead th {
        border-top: 0;
        background: var(--surface);
        font-weight: 600;
    }
    tr > :first-child {
        border-inline-start: 0;
    }
    tbody th {
        background: var(--surface);
    }
    th code {
        font-size: 0.875rem;
        overflow-wrap: anywhere;
    }
    .gap .text {
        display: block;
        padding-bottom: 0.125rem;
        border-bottom: 2px dotted var(--grid-dots);
        color: var(--ink-2);
        font-size: 0.875rem;
    }
    @media (max-width: 34rem) {
        th, td { padding: 0.625rem; font-size: 0.875rem; }
        th code { font-size: 0.75rem; }
    }
</style>
