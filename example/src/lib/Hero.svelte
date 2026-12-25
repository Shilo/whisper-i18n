<script>
    import { t } from 'whisper-i18n/svelte';
    import { kilobytes } from '../words.js';
    import CopyButton from './CopyButton.svelte';
    import Ledger from './Ledger.svelte';
    import { editor } from './links.js';
    import { core } from './sizes.js';
    import { install } from './snippets.js';
</script>

<section class="brand">
    <div class="wrap">
        <h1>{t('hero.title')}</h1>
        <div class="split">
            <div class="about">
                <p class="lede">{t('hero.lede', { size: kilobytes(core) })}</p>
                <div class="install" dir="ltr">
                    <code id="install">{install}</code>
                    <CopyButton text={install} about="install" />
                </div>
                <p class="actions">
                    <a class="button solid" href="#start">{t('hero.start')}</a>
                    <a class="button" href={editor}>{t('hero.editor')}</a>
                </p>
            </div>
            <Ledger />
        </div>
    </div>
</section>

<style>
    .wrap {
        padding-block: clamp(2.5rem, 6vw, 4.5rem) clamp(3rem, 7vw, 5.5rem);
    }
    h1 {
        max-width: 15ch;
        margin: 0 0 clamp(1.75rem, 4vw, 3.5rem);
        /* 17vw: the longest word still fits a phone at 200% text. */
        font-size: min(clamp(2.5rem, 1.5rem + 4.6vw, 5.25rem), 17vw);
        overflow-wrap: break-word;
        font-weight: 650;
        line-height: 1.02;
        letter-spacing: -0.03em;
        text-wrap: balance;
    }
    .lede {
        margin: 0;
        font-size: 1.1875rem;
        line-height: 1.5;
        text-wrap: pretty;
    }
    .install {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-block: 1.75rem 0.75rem;
        padding: 0.5rem 0.5rem 0.5rem 0.875rem;
        border: 1px solid var(--control);
        border-radius: var(--radius);
    }
    .install code {
        font-size: 0.9375rem;
    }
    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin: 0;
    }
    .actions .button {
        flex: 1 1 auto;
    }
</style>
