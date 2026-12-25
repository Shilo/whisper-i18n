<script>
    import { t } from 'whisper-i18n/svelte';
</script>

<section class="wrap" aria-labelledby="used">
    <div class="split">
        <h2 id="used">{t('used.title')}</h2>
        <ul lang="en">
            {#each USED_BY as { name, href } (href)}
                <li><a {href} dir="ltr">{name}</a></li>
            {/each}
        </ul>
    </div>
</section>

<style>
    ul {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr));
        gap: 0.25rem 2rem;
        margin: 0;
        padding: 0;
        list-style: none;
    }
    a {
        display: inline-block;
        padding-block: 0.25rem;
        font-weight: 600;
    }
</style>
