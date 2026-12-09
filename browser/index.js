// svelte-whisper/browser — the browser side of a standalone app, for an instance of the core: the
// reader's languages, the remembered choice and <html lang>. What the Svelte entry does for a Svelte app.
import { localeDir, matchLocale } from '../index.js';

export function browser(whisper, { persistKey, locales, root } = {}) {
    let options = {};
    let choice, wanted, shown;

    // localStorage can be missing or throw (private mode, sandboxed iframes): remembering is best-effort.
    const stored = (method, value) => {
        try {
            return persistKey && localStorage[method](persistKey, value);
        } catch { }
    };

    const detectLocale = () => typeof navigator === 'undefined' ? ''
        : matchLocale([...navigator.languages || [], navigator.language || ''], locales || whisper.getLocales());

    // Stored choice → browser language → initial → fallback. Nothing chosen here is stored.
    const start = () => whisper.init({ ...options, initial: [choice, options.detect !== false && detectLocale(), options.initial] });

    // A choice is kept once it is the active locale: at once when its dictionary is in memory, else when it lands.
    const keep = () => {
        if (wanted === whisper.getLocale()) {
            stored('setItem', wanted);
            const changed = choice !== wanted;
            choice = wanted;
            wanted = undefined;
            return changed;
        }
    };

    // The first subscriber when this is set up before the app renders, so the choice and the page are current for the rest.
    whisper.subscribe(() => {
        keep();
        const locale = whisper.getLocale();
        const element = root === undefined && typeof document !== 'undefined' ? document.documentElement : root;
        if (element && locale && locale !== shown) {
            element.lang = shown = locale;
            element.dir = localeDir(locale);
        }
    });

    return {
        init(opts = {}) {
            options = opts;
            wanted = undefined;
            choice = stored('getItem') || undefined;
            // A stored choice that could not be shown (a language the app dropped, or one that did not load) is no choice now.
            return start().then(() => {
                if (choice !== whisper.getLocale()) choice = undefined;
            });
        },
        setLocale(locale) {
            const done = whisper.setLocale(wanted = locale);
            // A choice that is already the active locale changes no locale, so the app is told of it here:
            // adding nothing to the active dictionary calls the subscribers.
            if (keep()) whisper.addDictionary(locale, {});
            // One that failed or was overtaken is given up, so a later change of the instance's own is not taken for it.
            done.then(() => {
                if (wanted === locale) wanted = undefined;
            });
            return done;
        },
        resetLocale() {
            stored('removeItem');
            choice = wanted = undefined;
            return start();
        },
        getChoice: () => choice,
        detectLocale,
    };
}
