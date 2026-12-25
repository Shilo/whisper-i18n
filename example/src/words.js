import { formatNumber, t } from 'whisper-i18n/svelte';

// A plain module can translate and format too. Called from markup, these run again when the locale changes.

/** @param {number} bytes */
export const kilobytes = bytes => formatNumber(bytes / 1000, {
    style: 'unit', unit: 'kilobyte', minimumFractionDigits: 1, maximumFractionDigits: 1,
});

/**
 * What the last switch did, in a sentence.
 * @param {string} outcome
 * @param {{ bytes: number, cached: boolean } | undefined} file
 */
export function report(outcome, file) {
    if (outcome === 'failed') return t('ledger.retry');
    if (outcome === 'memory') return t('ledger.memory');
    if (outcome !== 'loaded') return t('ledger.hint');
    if (!file) return t('ledger.unmeasured');
    return file.cached ? t('ledger.from_cache') : t('ledger.measured', { size: kilobytes(file.bytes) });
}
