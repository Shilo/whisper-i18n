<script>
    import { getLocales, localeName, t } from 'whisper-i18n/svelte';
    import inline from '../../../editor/public/brand/inline.svg';
    import icon from '../../../editor/public/brand/icon.svg';
    import { automatic, choice, choose } from './switcher.svelte.js';
    import { editor, npm, repo } from './links.js';

    /** @param {Event & { currentTarget: HTMLSelectElement }} event */
    const change = ({ currentTarget: { value } }) => value === 'auto' ? automatic() : choose(value);
</script>

<header class="brand">
    <div class="bar">
        <picture>
            <source media="(max-width: 44rem)" srcset={icon} width="40" height="40" />
            <img src={inline} alt="Whisper i18n" width="133" height="26" />
        </picture>
        <nav aria-label={t('nav.label')}>
            <a class="mark" href={repo} aria-label="GitHub" title="GitHub">
                <svg width="22" height="22" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
            </a>
            <a class="mark" href={npm} aria-label="npm" title="npm">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M1.763 0C.786 0 0 .786 0 1.763v20.474C0 23.214.786 24 1.763 24h20.474c.977 0 1.763-.786 1.763-1.763V1.763C24 .786 23.214 0 22.237 0zM5.13 5.323l13.837.019-.009 13.836h-3.464l.01-10.382h-3.456L12.04 19.17H5.113z"/></svg>
            </a>
            <a class="button" href={editor}>
                <span class="long">{t('nav.editor')}</span><span class="short">{t('nav.editor_short')}</span>
            </a>
        </nav>
        <span class="select">
            <select aria-label={t('nav.language')} value={choice()} onchange={change}>
                <option value="auto">{t('nav.auto')}</option>
                {#each getLocales() as id (id)}
                    <option value={id} lang={id}>{localeName(id)}</option>
                {/each}
            </select>
        </span>
    </div>
</header>

<style>
    header {
        position: sticky;
        top: 0;
        z-index: 1;
        /* The browser draws the select for a dark ground. */
        color-scheme: dark;
    }
    /* One line, or more where large text needs them. */
    .bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 1.5rem;
        box-sizing: border-box;
        width: min(100%, var(--page) + 2 * var(--gutter));
        min-height: var(--bar);
        margin-inline: auto;
        padding: 0.4375rem var(--gutter);
    }
    img {
        display: block;
    }
    nav {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 0.25rem;
        margin-inline-start: auto;
    }
    .button {
        min-height: 2.25rem;
        padding-block: 0.25rem;
    }
    .mark {
        display: grid;
        place-items: center;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: var(--radius);
    }
    .mark:hover {
        background: var(--hover);
    }
    .mark + .button {
        margin-inline-start: 0.5rem;
    }
    .short {
        display: none;
    }
    .select {
        position: relative;
        display: flex;
    }
    /* The arrow. */
    .select::after {
        content: '';
        position: absolute;
        inset: 0 0.875rem 0.25rem auto;
        width: 0.4375rem;
        height: 0.4375rem;
        margin-block: auto;
        border: solid currentColor;
        border-width: 0 2px 2px 0;
        rotate: 45deg;
        pointer-events: none;
    }
    .select:dir(rtl)::after {
        inset-inline: auto 0.875rem;
    }
    select {
        appearance: none;
        box-sizing: border-box;
        width: 100%;
        height: 2.25rem;
        padding-inline: 0.75rem 2.125rem;
        border: 1px solid var(--control);
        border-radius: var(--radius);
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.9375rem;
        text-overflow: ellipsis;
        cursor: pointer;
    }
    select:hover {
        background: var(--hover);
    }
    option {
        background: var(--field);
    }
    /* Where the browser lets a page style the list too; elsewhere it draws its own. */
    @supports (appearance: base-select) {
        select, select::picker(select) {
            appearance: base-select;
        }
        select::picker-icon {
            display: none;
        }
        select::picker(select) {
            min-width: 11rem;
            margin-block: 0.375rem;
            padding: 0.375rem;
            border: 1px solid var(--control);
            border-radius: 10px;
            background: var(--field);
            color: #FFFFFF;
            box-shadow: 0 16px 40px -8px rgb(0 0 0 / 0.5);
        }
        option {
            min-height: 2.5rem;
            padding: 0.25rem 0.75rem;
            border-radius: var(--radius);
        }
        option:hover, option:focus-visible {
            background: var(--hover);
        }
        option:checked {
            background: var(--accent);
            color: var(--on-accent);
            font-weight: 600;
        }
        option::checkmark {
            order: 1;
            margin-inline-start: auto;
        }
    }
    @media (max-width: 44rem) {
        .bar { column-gap: 0.5rem; }
        nav { column-gap: 0; }
        .mark { width: 2.25rem; }
        .mark + .button { margin-inline-start: 0.25rem; }
        .button { padding-inline: 0.75rem; }
        img { width: 40px; height: 40px; margin-inline-start: -5px; }
        .short { display: inline; }
        .long { display: none; }
        .select { flex: 1 1 4rem; min-width: 0; max-width: 8rem; }
        .select::after { right: 0.625rem; }
        .select:dir(rtl)::after { right: auto; left: 0.625rem; }
        select { padding-inline: 0.625rem 1.625rem; }
    }
    /* Text this large needs the screen more than the header does. */
    @media (max-width: 20rem) {
        header { position: static; }
    }
</style>
