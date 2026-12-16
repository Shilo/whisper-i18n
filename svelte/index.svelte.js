// whisper-i18n/svelte — the core, reactive for Svelte 5 single-page apps: one instance for the app,
// a signal that markup follows, stores for components without runes, and the browser side of a
// standalone app (the user's languages, the remembered choice, <html lang>).
import {
    createWhisper, matchLocale, localeDir,
    formatNumber as number, formatPercent as percent, formatDate as date,
} from '../index.js';

export { localeName } from '../index.js';

const whisper = createWhisper();
const translate = whisper.t;
const overlay = new Set();

// The only reactive state. t(), getLocale() and the formatters read it, so markup, $derived and
// $effect that call them re-run when the locale or a dictionary changes. Everything else is plain data.
let version = $state(0);
let stamp = 0;

let options = {};
let shown = '';
// `choice` is the user's choice, once it is shown; `chosen` one on its way, from setLocale or from storage.
let choice, chosen;
let conventional = true;

// Vite replaces import.meta.env.* at build time; elsewhere the lookup throws and '/' stays.
let base = '/';
try { base = import.meta.env.BASE_URL || base; } catch { }

// Zero-config: until a loader is registered, locales are fetched by convention.
whisper.registerLoader(async locale => {
    if (conventional) {
        const response = await fetch(`${base}locales/${locale}.json`);
        if (response.ok) return response.json();
    }
});

// First of all subscribers, so the signal and the page are current before a store calls back.
whisper.subscribe(() => {
    store();
    const next = whisper.getLocale();
    if (next !== shown && typeof document !== 'undefined') {
        const root = document.documentElement;
        root.lang = shown = next;
        root.dir = localeDir(next);
    }
    // Written from a plain counter, never read back, so a change made inside an effect
    // does not make that effect depend on (and re-run from) its own change.
    version = ++stamp;
});

// --- Setup ---

export async function init(opts = {}) {
    options = opts;
    forget();
    choice = undefined;
    // A stored choice counts once it is shown. One that cannot be is no choice on this visit, and stays
    // stored for the next. Only setLocale and start change the locale here, and both set `chosen` anew.
    await start(persisted('getItem'));

    // Dev overlay: a separate chunk, requested only by the Vite dev server.
    // In production builds this whole branch is removed.
    try {
        if (import.meta.env.DEV && opts.devOverlay !== false && !navigator.webdriver) {
            import('../dev-overlay.js').then(m => m.mount({
                keys: () => Object.keys(whisper.missing).flatMap(locale => [...whisper.missing[locale]].map(key => ({ locale, key }))),
                listen: fn => overlay.add(fn),
                clear: forget,
            })).catch(() => { });
        }
    } catch { }
}

export const { addDictionary, loadLocale, getLocales } = whisper;

/**
 * registerLoader('es', () => import('./locales/es.json'))
 * registerLoader(import.meta.glob('./locales/*.json'))
 */
export function registerLoader(locale, loader) {
    // The fetch by convention ends with the first loader. A glob that matched no file registers none.
    conventional &&= !loader && !Object.keys(locale).length;
    whisper.registerLoader(locale, loader);
}

// --- Locale ---

/** Resolves true once `locale` is active, false if it could not be loaded, undefined if a newer call won. */
export function setLocale(locale) {
    const done = whisper.setLocale(chosen = locale);
    // The language already shown is stored at once. It changes no locale, so markup and stores are told of the
    // choice once the switch succeeded, when its dictionary is sure to be there: adding nothing to it then calls
    // the subscribers, and never stands in for a file that could not be loaded.
    if (store()) done.then(ok => ok && addDictionary(locale, {}));
    return done;
}

export function resetLocale() {
    persisted('removeItem');
    choice = undefined;
    return start();
}

/** The active locale. Reactive. */
export function getLocale() {
    // The result depends on the signal on purpose: a minifier that runs before the Svelte plugin
    // (as in Vite 5 and 6.0) removes a read whose value is unused, and with it the reactivity.
    return version < 0 ? '' : whisper.getLocale();
}

/** Best match for the browser's preferred languages among known locales, or ''. */
export function detectLocale() {
    return typeof navigator === 'undefined' ? '' : matchLocale([...navigator.languages || [], navigator.language || ''], options.locales || getLocales());
}

/**
 * The locale the user chose, now or on an earlier visit, or undefined while the app follows the browser:
 * what a picker with an "Automatic" entry marks as selected. Reactive, and a store of itself.
 */
export const getChoice = /* @__PURE__ */ storeOf(function getChoice() {
    return version < 0 ? '' : choice;
});

// --- Translation ---

/**
 * Translate. Always returns a string. Reactive: `{t('key', vars)}` in markup, or inside $derived and $effect.
 * In a legacy component (`export let`, `$:`), write `{$t('key', vars)}`: `t` is also a store of itself.
 */
export const t = /* @__PURE__ */ storeOf(function t(key, vars) {
    // Reading the signal makes t() reactive.
    return version < 0 ? '' : translate(key, vars);
});

/** The active locale as a store, for legacy components: `$locale`, `bind:value={$locale}`. */
export const locale = /* @__PURE__ */ storeOf({ set: setLocale }, () => whisper.getLocale());

/** Whether `t(key)` has a message to give, in the active locale or the fallback. Reactive, and a store of itself. */
export const has = /* @__PURE__ */ storeOf(function has(key) {
    return version >= 0 && whisper.has(key);
});

// --- Formatting (Intl, bound to the active locale) ---
// Like `t`, each formatter is also a store of itself: `{$formatNumber(n)}` in a legacy component.
// The annotations let an app that imports none of them drop all three.

export const formatNumber = /* @__PURE__ */ storeOf(function formatNumber(value, opts, loc = getLocale()) {
    return number(value, opts, loc);
});

/** 0.256 → '26%'. `precision` is the maximum number of decimals. */
export const formatPercent = /* @__PURE__ */ storeOf(function formatPercent(value, precision, loc = getLocale()) {
    return percent(value, precision, loc);
});

export const formatDate = /* @__PURE__ */ storeOf(function formatDate(value, opts, loc = getLocale()) {
    return date(value, opts, loc);
});

// --- Internals ---

// Makes `value` a Svelte store: `subscribe` calls back now and on every change, and returns an
// unsubscribe function. A function becomes a store of itself, so `$fn(…)` re-runs on a change.
function storeOf(value, read = () => value) {
    value.subscribe = fn => {
        const run = () => fn(read());
        run();
        return whisper.subscribe(run);
    };
    return value;
}

// Choose as the core does, from what the browser knows: stored choice → browser language → initial → fallback.
// Nothing chosen here is persisted; only explicit setLocale() calls are.
function start(stored) {
    chosen = stored; // a choice still on its way is given up; a stored one counts once it is shown
    const config = { ...options, initial: [stored, options.detect !== false && detectLocale(), options.initial] };
    try {
        if (import.meta.env.DEV) {
            config.warn ??= !config.onMissing;
            // The overlay hears first, so it still does when the app's own hook throws.
            config.onMissing = entry => {
                for (const fn of overlay) fn(entry);
                options.onMissing?.(entry);
            };
        }
    } catch { }
    return whisper.init(config);
}

// Starts a fresh report: a key that is still missing is reported again.
function forget() {
    for (const id in whisper.missing) delete whisper.missing[id];
}

// Only an explicit choice is stored, and only once it is the active locale: at once when its dictionary
// is in memory, and otherwise when the download lands, before anything that follows the change runs.
function store() {
    if (chosen && chosen === whisper.getLocale()) {
        persisted('setItem', chosen);
        const changed = choice !== chosen;
        choice = chosen;
        chosen = undefined;
        return changed;
    }
}

// localStorage can be missing or throw (private mode, sandboxed iframes): persistence is best-effort.
function persisted(method, value) {
    try {
        return options.persistKey && localStorage[method](options.persistKey, value);
    } catch { }
}
