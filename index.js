// whisper-i18n — tiny runtime i18n. This is the core: plain JavaScript that knows nothing of a
// framework, the page, storage or the browser's languages. Adapters (./svelte, ./react and the others)
// make an instance reactive; an app without a framework uses one as it is.

// Registries have no prototype, so ids and keys such as "constructor" are just strings.
const blank = () => Object.create(null);

// Intl objects, shared by every instance: they are slow to construct, fast to reuse and hold no state of ours.
const formatters = blank();

/**
 * One independent set of dictionaries with one active locale. An app has one; a page that embeds
 * several apps has one each, and they share nothing.
 */
export function createWhisper() {
    // Dictionaries are stored flattened to their messages, so `a.b.c` is a single property lookup.
    const dictionaries = blank();
    const loaders = blank();
    const loaded = blank();
    const pending = blank();
    const missing = blank();
    const subscribers = new Set();

    let current = '';
    let fallback = 'en';
    let options = {};
    let warn = true;
    let request = 0;
    let fallbackTried = false;
    let active, backup, anyLoader;

    // --- Setup ---

    async function init(opts = {}) {
        options = opts;
        fallback = opts.fallback || 'en';
        warn = opts.warn ?? !opts.onMissing;
        fallbackTried = false;
        refresh();
        // First candidate that loads wins: `initial`, in order, then the fallback.
        // A Set: when several of them name the same locale, it is tried once.
        for (const candidate of new Set([].concat(opts.initial, fallback))) {
            if (!candidate) continue;
            const mine = request + 1;
            // Stop on success, and also when a newer setLocale() took over while this one was loading.
            if (await change(candidate) !== false || request !== mine) return;
        }
        // Nothing could be loaded: a language on the page stays. Without one, a defined locale, and keys render as-is.
        if (!active) apply(fallback);
    }

    function addDictionary(locale, dict) {
        flatten(dict, '', dictionaries[locale] ??= blank());
        if (locale === current || locale === fallback) refresh();
    }

    /**
     * registerLoader('es', () => import('./locales/es.json'))
     * registerLoader(import.meta.glob('./locales/*.json'))
     * registerLoader(locale => fetch(`/locales/${locale}.json`).then(response => response.json()))
     */
    function registerLoader(locale, loader) {
        if (loader) loaders[locale] = loader;
        // A function alone loads every locale that has neither a loader of its own nor a dictionary.
        else if (typeof locale === 'function') anyLoader = locale;
        else if (typeof locale === 'object') {
            for (const path in locale) loaders[path.replace(/^.*\/|\.[^.]*$/g, '')] = locale[path];
        }
    }

    function loadLocale(locale) {
        if (ready(locale)) return Promise.resolve(true);
        return pending[locale] ??= (async () => {
            const loader = loaders[locale];
            try {
                let dict = await (loader || anyLoader)?.(locale);
                // `import('./fr.json')` resolves to a module: its dictionary is the default export.
                if (dict?.[Symbol.toStringTag] === 'Module') dict = dict.default;
                if (dict && typeof dict === 'object' && !Array.isArray(dict)) {
                    // Anything added with addDictionary() stays on top of the loaded file.
                    dictionaries[locale] = Object.assign(flatten(dict, '', blank()), dictionaries[locale]);
                    if (loader) loaded[locale] = true;
                    if (locale === current || locale === fallback) refresh();
                    return true;
                }
            } catch (error) {
                console.error(`whisper-i18n: Failed to load locale "${locale}"`, error);
            }
            return false;
            // Cleared once settled, so a failed load can be retried.
        })().finally(() => { delete pending[locale]; });
    }

    // --- Locale ---

    /** Resolves true once `locale` is active, false if it could not be loaded, undefined if a newer call won. */
    function setLocale(locale) {
        return change(locale);
    }

    function getLocale() {
        return current;
    }

    function getLocales() {
        return Object.keys({ ...loaders, ...dictionaries });
    }

    /** Calls `run` after every change of the locale or of a dictionary in use. Returns the way to stop. */
    function subscribe(run) {
        // A subscription of its own, so one function subscribed twice is stopped once at a time.
        const own = () => run();
        subscribers.add(own);
        return () => { subscribers.delete(own); };
    }

    // --- Translation ---

    /** Translate. Always returns a string. */
    function t(key, vars) {
        let value = find(active, key, vars, current);
        if (value === undefined) {
            if (current) reportMissing(key);
            value = find(backup, key, vars, fallback);
            if (value === undefined) {
                // A lazily registered fallback is fetched on the first miss, then the text heals itself.
                if (current && !fallbackTried && !ready(fallback)) {
                    fallbackTried = true;
                    loadLocale(fallback);
                }
                return key;
            }
        }
        value = '' + value; // a number or boolean in the JSON becomes text
        return vars == null ? value : interpolate(value, vars);
    }

    /** Whether `t(key)` has a message to give, in the active locale or the fallback. Reports nothing. */
    function has(key) {
        return (find(active, key) ?? find(backup, key)) !== undefined;
    }

    // --- Internals ---

    // A locale with a loader of its own is ready once the loader has delivered: translations added with
    // addDictionary() sit on top of it and never stand in for it. Without one, having a dictionary is
    // enough, so a language the app bundles is never asked of the loader for every locale.
    function ready(locale) {
        return loaders[locale] ? loaded[locale] : dictionaries[locale];
    }

    function refresh() {
        active = dictionaries[current];
        backup = current === fallback ? undefined : dictionaries[fallback];
        // A copy: a subscriber may stop itself or add another, which then waits for the next change.
        // One that throws does not keep the change from the others, such as an adapter.
        for (const run of [...subscribers]) {
            try {
                run();
            } catch (error) {
                console.error(error);
            }
        }
    }

    // true: applied · false: could not load · undefined: superseded by a newer call
    function change(next) {
        const id = ++request;
        if (ready(next)) return Promise.resolve(apply(next));
        // While the first language downloads, a fallback already in memory is the active locale,
        // so an app that mounts before the file arrives has a real locale and switches when it comes.
        if (!current && ready(fallback)) apply(fallback);
        // A locale that cannot be loaded leaves the active one. With none yet, as when it took over from
        // an init() that was still loading, the fallback is: keys render as they are, never under no locale.
        return loadLocale(next).then(ok => id === request ? ok ? apply(next) : (current || apply(fallback), false) : undefined);
    }

    function apply(next) {
        if (next !== current) {
            current = next;
            fallbackTried = false; // a fallback that could not be fetched is asked for again
            refresh();
        }
        return true;
    }

    function reportMissing(key) {
        const onMissing = options.onMissing;
        if (!key || (!warn && !onMissing)) return;
        const seen = missing[current] ??= new Set();
        if (seen.has(key)) return;
        seen.add(key);
        if (warn) console.warn(`whisper-i18n: Missing "${key}" for locale "${current}"`);
        if (onMissing) onMissing({ locale: current, key });
    }

    return { init, addDictionary, registerLoader, loadLocale, setLocale, getLocale, getLocales, subscribe, t, has, missing };
}

// --- Formatting (Intl, cached) ---
// Plain functions of their arguments: an instance is not involved, so an app that imports none of them ships none.

export function formatNumber(value, opts, locale) {
    return intl('NumberFormat', opts, locale).format(value);
}

/** 0.256 → '26%'. `precision` is the maximum number of decimals. */
export function formatPercent(value, precision = 0, locale) {
    return formatNumber(value, { style: 'percent', maximumFractionDigits: precision }, locale);
}

export function formatDate(value, opts, locale) {
    return intl('DateTimeFormat', opts, locale).format(value);
}

/**
 * Language name for a locale id, cased as a label: its own name by default ('ja' → '日本語', 'es' → 'Español').
 * `inSentence` returns the platform's name as it is, which many languages write in lowercase.
 */
export function localeName(id, displayLocale = id, inSentence) {
    try {
        const names = intl('DisplayNames', { type: 'language' }, displayLocale);
        const name = names.of(id);
        // Cased only when the platform has a name for the id's own language: asked with `fallback: 'none'` it answers with
        // a name or with nothing, never with the id. Without one, `name` is a code and stays as it is.
        return inSentence || !intl('DisplayNames', { type: 'language', fallback: 'none' }, displayLocale).of(new Intl.Locale(id).language)
            ? name
            // A name that starts in lowercase gets a capital, by the rules of the language it is written in
            // (Turkish i → İ). Left alone: a first word that carries its own capital ('isiZulu', 'i-Afrikaans') and
            // Georgian, whose capitals are never a first letter. The palochka Ӏ is an uppercase letter that Chechen
            // and its neighbours write inside lowercase words.
            : name.replace(/^(?!\p{sc=Geor})\p{Ll}(?!\S*(?!Ӏ)\p{Lu})/u,
                letter => letter.toLocaleUpperCase(names.resolvedOptions().locale));
    } catch {
        return id;
    }
}

// --- Locale ids ---

/**
 * The id in `locales` that best serves a reader who prefers `languages`, in their order, or ''.
 * matchLocale(navigator.languages, whisper.getLocales())
 */
export function matchLocale(languages, locales) {
    locales = [...locales]; // read once for each language: an iterator would be used up by the first
    for (const tag of languages) {
        const want = expand(tag);
        let best, rank = 0;
        for (const id of locales) {
            const have = expand(id);
            if (want && have && norwegian(have) === norwegian(want)) {
                // The same script first: the very id, the same region, a locale without a region, any other
                // region. Then a script its readers can also read (zh-TW takes zh-Hans when there is no
                // zh-Hant, sr-Latn takes sr-Cyrl), before the reader's next language. Never a script they
                // cannot read: Punjabi in Arabic letters is not Punjabi in Gurmukhi.
                const region = new Intl.Locale(id).region;
                const score = have.script !== want.script ? +/Han.Han|^(Latn|Cyrl){2}/.test(have.script + want.script)
                    : id.toLowerCase() === tag.toLowerCase() ? 5 : !region ? 3 : region === want.region ? 4 : 2;
                if (score > rank) rank = score, best = id;
            }
        }
        if (best) return best;
    }
    return '';
}

/** 'rtl' for a locale written from right to left, by its script: for a `dir` attribute. */
export function localeDir(locale) {
    return /^(Arab|Hebr|Thaa|Syrc|Nkoo|Adlm|Rohg)$/.test(expand(locale)?.script) ? 'rtl' : 'ltr';
}

// --- Internals ---

// The message at `key`. For a plural group (`key.one`, `key.other`, …) the form that fits
// vars.count: an exact number first, then the language's plural category, then `other`.
function find(dict, key, vars, locale) {
    let value = dict?.[key];
    if (value === undefined && dict?.[key + '.other'] !== undefined) {
        const count = vars?.count;
        if (typeof count === 'number') {
            value = dict[key + '.' + count] ?? dict[key + '.' + intl('PluralRules', undefined, locale).select(count)];
        }
        value ??= dict[key + '.other'];
    }
    return value;
}

function interpolate(text, vars) {
    let open = text.indexOf('{');
    if (open < 0) return text;
    let out = '', last = 0, close, next;
    while (open >= 0 && (close = text.indexOf('}', open)) >= 0) {
        // The nearest brace opens the placeholder: one of the text's own does not take the next with it.
        while ((next = text.indexOf('{', open + 1)) >= 0 && next < close) open = next;
        const name = text.slice(open + 1, close).trim();
        const value = Object.hasOwn(vars, name) ? vars[name] : null; // never something inherited, like {constructor}
        if (value != null) {
            out += text.slice(last, open) + String(value);
            last = close + 1;
        }
        open = next;
    }
    return out + text.slice(last);
}

function flatten(node, prefix, out) {
    for (const key in node) {
        const value = node[key];
        if (value == null) continue; // a null in JSON reads as "not translated yet"
        if (typeof value === 'object') flatten(value, prefix + key + '.', out);
        else out[prefix + key] = value;
    }
    return out;
}

/**
 * Any Intl object for `locale` (the platform's own when omitted), built once and reused:
 * intl('ListFormat', { type: 'conjunction' }, locale).format(names)
 */
export function intl(type, opts, locale = '') {
    const cache = formatters[type] ??= new Map();
    const id = opts ? locale + JSON.stringify(opts) : locale;
    let formatter = cache.get(id);
    if (!formatter) {
        try {
            formatter = new Intl[type](locale || undefined, opts);
        } catch {
            formatter = new Intl[type](undefined, opts); // the locale id is not a valid language tag
        }
        if (cache.size > 200) cache.clear(); // options built at runtime must not grow it without limit
        cache.set(id, formatter);
    }
    return formatter;
}

// A locale's language. `no` is Norwegian as most of it is written, Bokmål: the same language as `nb`.
const norwegian = locale => locale.language.replace(/^no$/, 'nb');

// What a language tag implies, from the platform: `pt` is pt-Latn-BR, `fa` is fa-Arab-IR.
// Undefined for an id that is not a language tag.
function expand(tag) {
    try {
        return new Intl.Locale(tag).maximize();
    } catch { }
}
