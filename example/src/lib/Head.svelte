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
            <a class="button" href={editor}>
                <span class="long">{t('nav.editor')}</span><span class="short">{t('nav.editor_short')}</span>
            </a>
            <a class="plain" href={repo}>GitHub</a>
            <a class="plain npm" href={npm}>npm</a>
        </nav>
        <select aria-label={t('nav.language')} value={choice()} onchange={change}>
            <option value="auto">{t('nav.auto')}</option>
            {#each getLocales() as id (id)}
                <option value={id} lang={id}>{localeName(id)}</option>
            {/each}
        </select>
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
        gap: 0.5rem 1.5rem;
        margin-inline-start: auto;
    }
    .button {
        min-height: 2.25rem;
        padding-block: 0.25rem;
    }
    .plain {
        padding-block: 0.5rem;
        font-weight: 600;
        text-decoration-color: transparent;
    }
    .plain:hover {
        text-decoration-color: currentColor;
    }
    .short {
        display: none;
    }
    select {
        height: 2.25rem;
        padding-inline: 0.5rem;
        border: 1px solid var(--control);
        border-radius: var(--radius);
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.9375rem;
        cursor: pointer;
    }
    option {
        background: var(--field);
    }
    @media (max-width: 44rem) {
        .bar, nav { column-gap: 0.625rem; }
        .button { padding-inline: 0.75rem; }
        img { width: 40px; height: 40px; margin-inline-start: -5px; }
        .short { display: inline; }
        .long, .npm { display: none; }
        select { flex: 1 1 4rem; min-width: 0; max-width: 8rem; }
    }
    /* Text this large needs the screen more than the header does. */
    @media (max-width: 20rem) {
        header { position: static; }
    }
</style>
