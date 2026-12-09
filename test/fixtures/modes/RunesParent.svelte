<script>
    import { t } from 'whisper-i18n/svelte';
    import Legacy from './Legacy.svelte';

    let { name = 'runes parent' } = $props();
</script>

<section aria-label={name}><Legacy label={t('hello')} /></section>
