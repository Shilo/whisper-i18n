<script>
    import { formatNumber } from 'whisper-i18n/svelte';
</script>

<!-- One kilobyte, as wide as it is everywhere on the page: the scale bar of a map. -->
<span class="scale"><i></i>{formatNumber(1, { style: 'unit', unit: 'kilobyte' })}</span>

<style>
    .scale {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.875rem;
        line-height: 1;
        white-space: nowrap;
    }
    i {
        box-sizing: border-box;
        width: var(--kb);
        height: 0.625rem;
        border: solid currentColor;
        border-width: 0 1px 1px;
    }
</style>
