import type { Translate, Whisper, WhisperKeys } from '../index.js';

/**
 * Make JSX, memos and effects follow an instance.
 *
 * ```tsx
 * const { t, locale } = useWhisper(whisper);
 * return <h1 lang={locale()}>{t('title')}</h1>;
 * ```
 *
 * Call it in a component, or once in a module for the whole app. `t(key, vars)` is reactive: JSX or a memo
 * that calls it updates when the locale or a dictionary changes. `locale()` is the active locale,
 * for `formatNumber(n, options, locale())` and the like.
 */
export function useWhisper<Dictionary>(whisper: Whisper<Dictionary>): { t: Translate<WhisperKeys<Dictionary>>; locale: () => string };
