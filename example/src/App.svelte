<script>
    import { getLocale, t } from 'whisper-i18n/svelte';
    import Calls from './lib/Calls.svelte';
    import Compare from './lib/Compare.svelte';
    import { total } from './lib/downloads.svelte.js';
    import EditorBand from './lib/EditorBand.svelte';
    import Foot from './lib/Foot.svelte';
    import Head from './lib/Head.svelte';
    import Hero from './lib/Hero.svelte';
    import { largest } from './lib/sizes.js';
    import Start from './lib/Start.svelte';
    import { arrived } from './lib/switcher.svelte.js';
    import UsedBy from './lib/UsedBy.svelte';

    arrived(); // init() has waited for the first language

    $effect(() => {
        document.title = t('meta.title');
    });

    // After a switch, every string lights up for a moment: `data-turn` starts that animation in app.css,
    // and alternates so that the next switch starts it again.
    let shown = getLocale();
    $effect(() => {
        if (getLocale() === shown) return;
        shown = getLocale();
        const { dataset } = document.documentElement;
        dataset.turn = dataset.turn === 'a' ? 'b' : 'a';
    });
</script>

<Head />
<!-- The bytes the scale spans: the largest library, or this page where a server sends its files uncompressed. -->
<main style:--full={Math.max(largest, total())}>
    <Hero />
    <Compare />
    <Calls />
    <Start />
    <EditorBand />
    <UsedBy />
</main>
<Foot />
