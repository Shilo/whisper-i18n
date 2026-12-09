// Typed keys: `t(…)` now autocompletes from the English file,
// and a typo is underlined in the editor. Types only, nothing ships to the browser.
import type en from './locales/en.json';

declare module 'whisper-i18n' {
    interface Register {
        dictionary: typeof en;
    }
}
