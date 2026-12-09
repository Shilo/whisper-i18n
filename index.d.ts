/**
 * Register your source dictionary to get autocompleted, type-checked keys, in the core and in every adapter.
 * Costs nothing at runtime.
 *
 * ```ts
 * import type en from './locales/en.json';
 *
 * declare module 'svelte-whisper' {
 *     interface Register {
 *         dictionary: typeof en;
 *     }
 * }
 * ```
 */
export interface Register {}

// Every path that holds a message: leaves, plural groups ({ one, other, … }) and the items of lists.
// A plain group such as `nav`, or a list itself, is not a message, so it is not a key.
type Paths<T, P extends string = ''> = {
    [K in keyof T & string]: Message<NonNullable<T[K]>, `${P}${K}`>;
}[keyof T & string];

type Message<V, P extends string> = V extends readonly (infer U)[]
    ? Message<NonNullable<U>, `${P}.${number}`>
    : V extends object
      ? (V extends { other: string | number | boolean } ? P : never) | Paths<V, `${P}.`>
      : P;

type Registered = Register extends { dictionary: infer D } ? D : unknown;

/** The keys of a dictionary: its message paths, or any string when there is no dictionary to read them from. */
export type WhisperKeys<Dictionary> = unknown extends Dictionary ? string : Paths<Dictionary>;

/** A translation key: any string, or the message paths of the registered dictionary. */
export type WhisperKey = WhisperKeys<Registered>;

export type WhisperDictionary = Record<string, unknown>;

/** Values for named placeholders (`{ user: 'Ada' }` for `{user}`) or indexed ones (`['Ada']` for `{0}`). */
export type WhisperVars = Record<string, unknown> | readonly unknown[];

/** Resolves to a dictionary, or to the module of one (`() => import('./fr.json')`). It is given the locale id. */
export type WhisperLoader = (locale: string) => Promise<unknown>;

export type Translate<Key extends string = WhisperKey> = (key: Key, vars?: WhisperVars) => string;

export interface MissingKeyEntry {
    locale: string;
    key: string;
}

export interface WhisperOptions {
    /** Locale used when a key is missing from the active one. Default `'en'`. */
    fallback?: string;
    /**
     * Starting locale, or several in order of preference: the first that loads becomes active, and the
     * fallback when none does. Empty entries are skipped, so `[stored, detected]` needs no checks.
     */
    initial?: string | readonly (string | false | null | undefined)[];
    /** Called once per locale + key that is missing from the active locale. */
    onMissing?: (entry: MissingKeyEntry) => void;
    /** `console.warn` on missing keys. Default `true` unless `onMissing` is set. */
    warn?: boolean;
}

/**
 * One independent set of dictionaries with one active locale. `Dictionary` types its keys: the registered
 * dictionary by default, or the one given to `createWhisper<typeof en>()`.
 */
export interface Whisper<Dictionary = Registered> {
    /**
     * Set the options, choose the starting locale (`initial` → `fallback`) and load its dictionary.
     * Until it arrives, a fallback that is already in memory is the active locale.
     */
    init(options?: WhisperOptions): Promise<void>;

    /** Merge translations into a locale that is already in memory, such as a bundled default. */
    addDictionary(locale: string, dict: WhisperDictionary): void;

    /** Register a lazy loader for one locale. It runs the first time the locale is needed. */
    registerLoader(locale: string, loader: WhisperLoader): void;
    /**
     * Register every file of a glob, using each file name as the locale id:
     * `registerLoader(import.meta.glob('./locales/*.json'))`.
     */
    registerLoader(loaders: Record<string, WhisperLoader>): void;
    /**
     * Register one loader for every locale that has neither a loader of its own nor a dictionary,
     * so a language you bundle with `addDictionary` is never requested:
     * ``registerLoader(locale => fetch(`/locales/${locale}.json`).then(response => response.json()))``.
     */
    registerLoader(loader: WhisperLoader): void;

    /** Load a locale without switching to it. Resolves `false` if it could not be loaded. */
    loadLocale(locale: string): Promise<boolean>;

    /**
     * Switch locale, loading it first if needed. Synchronous when its dictionary is in memory.
     * Resolves `true` once active, `false` if it could not be loaded, and `undefined` if a newer call won:
     * `if (await setLocale(id) === false)` is the place for "could not load".
     */
    setLocale(locale: string): Promise<boolean | undefined>;

    /** The active locale, or `''` before the first one is. */
    getLocale(): string;

    /** Every locale with a loader or a dictionary. */
    getLocales(): string[];

    /** Translate. Always returns a string: the message, or the key itself when there is none. */
    t: Translate<WhisperKeys<Dictionary>>;

    /**
     * Whether `t(key)` has a message to give, in the active locale or the fallback: for a key that comes
     * from data. Unlike `t`, it reports nothing as missing and fetches nothing.
     */
    has(key: string): boolean;

    /**
     * Call `run` after every change of the locale or of a dictionary in use: a key that `t` resolved
     * may now resolve to other text. Returns the function that stops it.
     */
    subscribe(run: () => void): () => void;

    /**
     * The missing keys reported so far, by locale. Delete a locale to have its keys reported again;
     * nothing else clears it, not even another `init`.
     */
    readonly missing: Record<string, Set<string>>;
}

/**
 * Create an instance. It reads nothing from the page, the browser or storage: the app decides the
 * locale and passes it in. Instances share no state, so an embedded app has its own.
 *
 * Its keys are those of the registered dictionary. An app that shares a page, and so a type check, with
 * another one registers nothing and names its dictionary here instead, so neither sees the other's keys:
 *
 * ```ts
 * import en from './locales/en.json';
 *
 * const whisper = createWhisper<typeof en>();
 * ```
 */
export function createWhisper<Dictionary = Registered>(): Whisper<Dictionary>;

/** `Intl.NumberFormat` for `locale` (the platform's own when omitted), built once and reused. */
export function formatNumber(value: number | bigint, options?: Intl.NumberFormatOptions, locale?: string): string;

/**
 * A fraction as a percentage: `formatPercent(0.256)` → `26%`, `formatPercent(0.256, 1)` → `25.6%`.
 * `precision` is the maximum number of decimals.
 */
export function formatPercent(value: number, precision?: number, locale?: string): string;

/** `Intl.DateTimeFormat` for `locale` (the platform's own when omitted), built once and reused. */
export function formatDate(value: Date | number, options?: Intl.DateTimeFormatOptions, locale?: string): string;

/** The `Intl` classes that format or compare for a locale. */
export type IntlType = Extract<
    'Collator' | 'DateTimeFormat' | 'DisplayNames' | 'ListFormat' | 'NumberFormat' | 'PluralRules' | 'RelativeTimeFormat' | 'Segmenter',
    keyof typeof Intl // those the app's `lib` knows: ListFormat is ES2021, Segmenter ES2022
>;

/**
 * Any `Intl` object for `locale` (the platform's own when omitted), built once and reused, as the
 * formatters above are: `intl('ListFormat', { type: 'conjunction' }, locale).format(names)`,
 * `intl('PluralRules', { type: 'ordinal' }, locale).select(place)`.
 */
export function intl<Type extends IntlType>(
    type: Type,
    options?: ConstructorParameters<(typeof Intl)[Type]>[1],
    locale?: string,
): InstanceType<(typeof Intl)[Type]>;

/**
 * The language name of a locale id, in its own language by default
 * (`localeName('ja')` → `日本語`) or in `displayLocale`.
 *
 * The name is cased as a label: one that starts in lowercase gets a capital
 * (`localeName('es')` → `Español`), unless its first word has a capital of its own
 * (`isiZulu`) or it is Georgian, which has no capital first letters. Pass `inSentence`
 * to get the platform's name as it is, for running text
 * (`localeName('es', 'es', true)` → `español`).
 */
export function localeName(locale: string, displayLocale?: string, inSentence?: boolean): string;

/**
 * The id in `locales` that best serves a reader who prefers `languages`, in their order, or `''`:
 * `matchLocale(navigator.languages, whisper.getLocales())`. Each language is tried whole before the
 * next: `zh-TW` finds `zh-Hant`, else `zh-Hans` (a script its readers can also read), and only then the
 * reader's next language. A script they cannot read, or another language, never matches. Both are lists: for one tag, `matchLocale([tag], locales)`.
 */
export function matchLocale(languages: Iterable<string> & object, locales: Iterable<string> & object): string;

/** The direction a locale is written in, from its script, for a `dir` attribute. */
export function localeDir(locale: string): 'ltr' | 'rtl';
