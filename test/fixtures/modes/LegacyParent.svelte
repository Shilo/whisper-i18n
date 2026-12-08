<script>
    import { t } from 'svelte-whisper/svelte';
    import Runes from './Runes.svelte';

    export let name = 'legacy parent';
</script>

<section aria-label={name}><Runes label={$t('hello')} /></section>
