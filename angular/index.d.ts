import type { Signal } from '@angular/core';
import type { Translate, Whisper, WhisperKeys } from '../index.js';

/**
 * Make templates, computeds and effects follow an instance.
 *
 * ```ts
 * @Component({ template: `<h1 [lang]="i18n.locale()">{{ i18n.t('title') }}</h1>` })
 * export class Page {
 *     readonly i18n = useWhisper(whisper);
 * }
 * ```
 *
 * Call it where `inject()` works (a field initializer or the constructor of a component, a directive or
 * a service) and the subscription ends with its owner; or once in a module, for the whole app.
 * `t(key, vars)` reads a signal, so whatever calls it updates when the locale or a dictionary changes,
 * in `OnPush` components too, and without zone.js where Angular can run without it. `locale` is the
 * active locale as a signal, for `formatNumber(n, options, locale())` and the like.
 */
export function useWhisper<Dictionary>(whisper: Whisper<Dictionary>): { t: Translate<WhisperKeys<Dictionary>>; locale: Signal<string> };
