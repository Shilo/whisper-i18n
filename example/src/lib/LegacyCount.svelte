<svelte:options runes={false} />

<script>
    // Legacy syntax on purpose: Svelte follows only stores in this mode, so each call gets a `$` in front.
    // The option above is needed only because this project switches runes on for all its components.
    // In an app that has not, `export let` alone makes a component legacy.
    import { t } from 'whisper-i18n/svelte';

    export let count;
</script>

{$t('cart.items', { count })}
