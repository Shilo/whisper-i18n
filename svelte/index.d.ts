import type { Translate, WhisperDictionary, WhisperLoader, WhisperOptions as CoreOptions } from '../index.js';

export type * from '../index.js';
export { localeName } from '../index.js';

/** The core's options, and what a standalone app in a browser adds to them. */
export interface WhisperOptions extends Omit<CoreOptions, 'initial'> {
    /** Starting locale when nothing is stored and nothing is detected. */
    initial?: string;
    /** localStorage key that remembers the user's explicit choice. */
    persistKey?: string;
    /** Start in the browser's language when one of your locales matches it. Default `true`. */
    detect?: boolean;
    /**
     * The locales the app has, for detection. Needed only when they cannot be listed otherwise: with one
     * loader for every locale, or the fetch by convention, `getLocales()` knows only what has been loaded.
     */
    locales?: Iterable<string> & object;
    /** Missing-key panel in Vite dev mode. Default `true`; never part of a production build. */
    devOverlay?: boolean;
}

/**
 * Choose the starting locale (stored choice → browser language → `initial` → `fallback`)
 * and load its dictionary. Until it arrives, a fallback that is already in memory is the active locale.
 */
export function init(options?: WhisperOptions): Promise<void>;

/** Merge translations into a locale that is already in memory, such as a bundled default. */
export function addDictionary(locale: string, dict: WhisperDictionary): void;

/**
 * Register a lazy loader: it resolves to a dictionary, or to the module of one
 * (`() => import('./fr.json')`). It runs the first time the locale is needed.
 */
export function registerLoader(locale: string, loader: WhisperLoader): void;
/**
 * Register every file of a glob, using each file name as the locale id:
 * `registerLoader(import.meta.glob('./locales/*.json'))`.
 */
export function registerLoader(loaders: Record<string, WhisperLoader>): void;
/** Register one loader for every locale that has neither a loader of its own nor a dictionary. It replaces the fetch by convention. */
export function registerLoader(loader: WhisperLoader): void;

/** Load a locale without switching to it. Resolves `false` if it could not be loaded. */
export function loadLocale(locale: string): Promise<boolean>;

/**
 * Switch locale, loading it first if needed, and remember the choice when `persistKey` is set.
 * Resolves `true` once active, `false` if it could not be loaded, and `undefined` if a newer call won.
 */
export function setLocale(locale: string): Promise<boolean | undefined>;

/** Forget the stored choice and choose again as `init` did. */
export function resetLocale(): Promise<void>;

/** The active locale. Reactive: use it in markup, `$derived` and `$effect`. */
export function getLocale(): string;

/** Every locale with a loader or a dictionary. */
export function getLocales(): string[];

/** The known locale that best matches the browser's languages, or `''`. */
export function detectLocale(): string;

/**
 * The locale the user chose, now or on an earlier visit, or `undefined` while the app follows the browser:
 * what a picker with an "Automatic" entry marks as selected. Reactive. In a legacy component, `$getChoice()`.
 */
export const getChoice: (() => string | undefined) & Subscribable<() => string | undefined>;

interface Subscribable<T> {
    subscribe(run: (value: T) => void): () => void;
}

/**
 * Translate. Always returns a string: the message, or the key itself when there is none.
 * Reactive: `{t('key', vars)}` in markup, or inside `$derived` and `$effect`, updates when the
 * locale or a dictionary changes.
 *
 * In a legacy component (one that uses `export let`, `$:`, `$$props` or `$$restProps`, or has runes switched off),
 * Svelte only follows stores, so write `{$t('key', vars)}`: `t` is also a store of itself.
 */
export const t: Translate & Subscribable<Translate>;

/**
 * Whether `t(key)` has a message to give, in the active locale or the fallback: for a key that comes from
 * data. Reports nothing as missing and fetches nothing. Reactive. In a legacy component, `$has(key)`.
 */
export const has: ((key: string) => boolean) & Subscribable<(key: string) => boolean>;

/**
 * The active locale as a store, for legacy components (`export let`, `$:`): `{$locale}`,
 * `bind:value={$locale}`, or `helper($locale)` for a function of your own. In runes code use
 * `getLocale()` and `setLocale()`.
 */
export const locale: Subscribable<string> & { set: (locale: string) => Promise<boolean | undefined> };

type FormatNumber = (value: number | bigint, options?: Intl.NumberFormatOptions, locale?: string) => string;
type FormatPercent = (value: number, precision?: number, locale?: string) => string;
type FormatDate = (value: Date | number, options?: Intl.DateTimeFormatOptions, locale?: string) => string;

/**
 * `Intl.NumberFormat` for the active locale (or `locale`). Reactive unless `locale` is given:
 * `{formatNumber(n)}` in markup, or inside `$derived` and `$effect`.
 *
 * In a legacy component (see `t`), write `{$formatNumber(n)}`: it is also a store of itself.
 */
export const formatNumber: FormatNumber & Subscribable<FormatNumber>;

/**
 * A fraction as a percentage: `formatPercent(0.256)` → `26%`, `formatPercent(0.256, 1)` → `25.6%`.
 * `precision` is the maximum number of decimals. Reactive unless `locale` is given.
 *
 * In a legacy component (see `t`), write `{$formatPercent(n)}`: it is also a store of itself.
 */
export const formatPercent: FormatPercent & Subscribable<FormatPercent>;

/**
 * `Intl.DateTimeFormat` for the active locale (or `locale`). Reactive unless `locale` is given:
 * `{formatDate(date)}` in markup, or inside `$derived` and `$effect`.
 *
 * In a legacy component (see `t`), write `{$formatDate(date)}`: it is also a store of itself.
 */
export const formatDate: FormatDate & Subscribable<FormatDate>;
