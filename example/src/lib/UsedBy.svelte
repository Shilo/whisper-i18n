<script>
    import { t } from 'whisper-i18n/svelte';

    // The README's list, in its order.
    const apps = {
        'Shilo’s Portfolio': 'shilo',
        PixelDoll: 'PixelDoll',
        Pixiful: 'pixiful',
        Pixilate: 'pixilate',
        SimplySay: 'SimplySay',
        Tocktivity: 'tocktivity',
        ByteBroom: 'ByteBroom',
        WordTaxi: 'WordTaxi',
        GetContext: 'GetContext',
        Colorfetti: 'colorfetti',
        'PixelLab Pip': 'pixellab-pip',
        'Run! Goddess Backpack Planner': 'rg-backpack-planner',
    };
</script>

<section class="wrap" aria-labelledby="used">
    <div class="split">
        <h2 id="used">{t('used.title')}</h2>
        <ul lang="en">
            {#each Object.entries(apps) as [name, repo] (repo)}
                <li><a href="https://github.com/Shilo/{repo}" dir="ltr">{name}</a></li>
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
