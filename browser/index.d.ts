import type { Whisper, WhisperOptions } from '../index.js';

export type * from '../index.js';

export interface BrowserOptions {
    /** `localStorage` key for the reader's explicit choice. Without it nothing is stored. */
    persistKey?: string;
    /**
     * The locales the app has, for detection. Needed only when the instance cannot list them itself:
     * with one loader for every locale, `getLocales()` knows only what has been loaded.
     */
    locales?: Iterable<string> & object;
    /** The element whose `lang` and `dir` follow the locale. Default `<html>`; `null` for none. */
    root?: { lang: string; dir: string } | null;
}

export interface BrowserInitOptions extends Omit<WhisperOptions, 'initial'> {
    /** Starting locale when nothing is stored or detected. */
    initial?: string;
    /** Start in the browser's language when the app has it. Default `true`. */
    detect?: boolean;
}

export interface WhisperBrowser {
    /** Choose the starting locale (stored choice → browser language → `initial` → `fallback`) and load it. */
    init(options?: BrowserInitOptions): Promise<void>;
    /**
     * Switch locale and remember the choice. Resolves `true` once active, `false` if it could not be
     * loaded, and `undefined` if a newer call won. Only a choice that became active is remembered.
     */
    setLocale(locale: string): Promise<boolean | undefined>;
    /** Forget the choice and choose again as `init` did: the "Automatic" entry of a picker. */
    resetLocale(): Promise<void>;
    /** The locale the reader chose, now or on an earlier visit, or `undefined` while the app follows the browser. */
    getChoice(): string | undefined;
    /** Best match for the browser's languages among the app's locales, or `''`. */
    detectLocale(): string;
}

/**
 * The browser side of a standalone app, for an instance of the core: it detects the reader's language,
 * remembers their choice and keeps `<html lang>` and `dir` in step. Call it once, before the app
 * renders, and use its `init`, `setLocale` and `resetLocale` in place of the instance's.
 *
 * ```ts
 * const language = browser(whisper, { persistKey: 'my-app-locale' });
 * await language.init({ fallback: 'en' });
 * ```
 */
export function browser<Dictionary>(whisper: Whisper<Dictionary>, options?: BrowserOptions): WhisperBrowser;
