import type { ComputedRef } from 'vue';
import type { Translate, Whisper, WhisperKeys } from '../index.js';

/**
 * Make templates, computeds and watchers follow an instance.
 *
 * ```ts
 * const { t, locale } = useWhisper(whisper);
 * ```
 *
 * Call it in `setup`, or once in a module for the whole app. `t(key, vars)` is reactive: a template or a
 * computed that calls it updates when the locale or a dictionary changes. `locale` is the active locale
 * as a ref, for `formatNumber(n, options, locale.value)` and the like.
 */
export function useWhisper<Dictionary>(whisper: Whisper<Dictionary>): { t: Translate<WhisperKeys<Dictionary>>; locale: ComputedRef<string> };
