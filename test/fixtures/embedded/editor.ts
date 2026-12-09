// An editor written without a framework, as an app embeds it: the kind of consumer the core is for.
// It owns one instance per editor, takes the language from its host, and touches nothing outside
// the element it was given.
import { createWhisper, localeDir, matchLocale, type Whisper } from 'svelte-whisper';

const en = {
    title: 'Pixel editor',
    layers: { one: '{count} layer', other: '{count} layers' },
};

const catalogs: Record<string, () => Promise<unknown>> = {
    fr: async () => ({ title: 'Éditeur de pixels', layers: { one: '{count} calque', other: '{count} calques' } }),
    ar: async () => ({ title: 'محرر البكسل' }),
};

export interface Editor {
    /** The host's language, as the host names it. The editor shows its closest catalog, or English. */
    setLocale(locale: string): Promise<boolean | undefined>;
    destroy(): void;
    readonly whisper: Whisper;
}

export function createEditor(target: HTMLElement, options: { locale?: string; layers?: number } = {}): Editor {
    const whisper = createWhisper();
    whisper.addDictionary('en', en);
    whisper.registerLoader(catalogs);
    const closest = (locale = '') => matchLocale([locale], whisper.getLocales());

    const heading = target.appendChild(document.createElement('h2'));
    const status = target.appendChild(document.createElement('p'));
    const render = () => {
        const locale = whisper.getLocale();
        target.lang = locale;
        target.dir = localeDir(locale);
        heading.textContent = whisper.t('title');
        status.textContent = whisper.t('layers', { count: options.layers ?? 1 });
    };
    const stop = whisper.subscribe(render);
    whisper.init({ initial: closest(options.locale), warn: false });
    render();

    return {
        whisper,
        setLocale: locale => whisper.setLocale(closest(locale) || 'en'),
        destroy() {
            stop();
            target.replaceChildren();
        },
    };
}
