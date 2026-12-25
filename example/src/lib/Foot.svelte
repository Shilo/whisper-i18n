<script>
    import { t } from 'whisper-i18n/svelte';
    import inline from '../../../editor/public/brand/inline.svg';
    import { editor, npm, repo, terms } from './links.js';
</script>

<footer class="brand">
    <div class="wrap">
        <img src={inline} alt="Whisper i18n" width="174" height="34" />
        <ul>
            <li><a href={editor}>{t('nav.editor')}</a></li>
            <li><a href={repo}>GitHub</a></li>
            <li><a href={npm}>npm</a></li>
            <li><a href="{repo}/tree/main/example/src">{t('foot.source')}</a></li>
            <li><a href="{repo}/blob/main/docs/brand.md">{t('foot.brand')}</a></li>
            <li><a href="{repo}/blob/main/LICENSE">{t('foot.license')}</a></li>
            <li><a href={terms}>{t('foot.terms')}</a></li>
        </ul>
    </div>
</footer>

<style>
    .wrap {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1.75rem 3rem;
        padding-block: 2.5rem;
        /* Nothing here is drawn to scale, and a flex row needs its own width. */
        container-type: normal;
    }
    ul {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 1.75rem;
        margin: 0;
        padding: 0;
        list-style: none;
    }
    a {
        display: inline-block;
        padding-block: 0.375rem;
        font-weight: 600;
    }
</style>
