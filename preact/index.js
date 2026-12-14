// whisper-i18n/preact — makes a component follow an instance of the core.
import { useLayoutEffect, useMemo, useState } from 'preact/hooks';

// A number per instance that changes with its locale and its dictionaries: what a render compares.
// One count for every instance, so a component given another instance never sees the number it had.
const versions = new WeakMap();
let count = 0;

/**
 * const { t, locale } = useWhisper(whisper);
 *
 * Re-renders the component when the locale or a dictionary changes. `t` is a new function after each
 * change, so a memo or an effect that lists it as a dependency follows too. Only `preact/hooks` is
 * imported, so an app that does not use `preact/compat` does not start shipping it.
 */
export function useWhisper(whisper) {
    // Counted from the first use on, for as long as the instance lives.
    if (!versions.has(whisper)) {
        versions.set(whisper, ++count);
        whisper.subscribe(() => { versions.set(whisper, ++count); });
    }
    const version = versions.get(whisper);
    const seen = useState(version)[1];
    useLayoutEffect(() => {
        // Renders again when the instance changed, also between this render and this effect.
        const check = () => seen(versions.get(whisper));
        check();
        return whisper.subscribe(check);
    }, [whisper]);
    return useMemo(() => ({ t: (key, vars) => whisper.t(key, vars), locale: whisper.getLocale() }), [whisper, version]);
}
