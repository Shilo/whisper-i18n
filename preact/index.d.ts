import type { Translate, Whisper, WhisperKeys } from '../index.js';

/**
 * Make a component follow an instance: it re-renders when the locale or a dictionary changes.
 *
 * ```tsx
 * const { t, locale } = useWhisper(whisper);
 * return <h1 lang={locale}>{t('title')}</h1>;
 * ```
 *
 * `t` is a new function after each change, so `useMemo` and `useEffect` follow it. `locale` is the
 * active locale, for `formatNumber(n, options, locale)` and the like. It imports `preact/hooks` only;
 * an app that aliases React to `preact/compat` may use `svelte-whisper/react` instead.
 */
export function useWhisper<Dictionary>(whisper: Whisper<Dictionary>): { t: Translate<WhisperKeys<Dictionary>>; locale: string };
