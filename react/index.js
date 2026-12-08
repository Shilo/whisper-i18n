// svelte-whisper/react — makes a component follow an instance of the core.
import { useMemo, useSyncExternalStore } from 'react';

// A number per instance that changes with its locale and its dictionaries: what React compares between renders.
const versions = new WeakMap();

/**
 * const { t, locale } = useWhisper(whisper);
 *
 * Re-renders the component when the locale or a dictionary changes. `t` is a new function after each
 * change, so a memo or an effect that lists it as a dependency follows too.
 */
export function useWhisper(whisper) {
    // Counted from the first use on, for as long as the instance lives.
    if (!versions.has(whisper)) {
        versions.set(whisper, 0);
        whisper.subscribe(() => { versions.set(whisper, versions.get(whisper) + 1); });
    }
    const snapshot = () => versions.get(whisper);
    const version = useSyncExternalStore(whisper.subscribe, snapshot, snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the change itself
    return useMemo(() => ({ t: (key, vars) => whisper.t(key, vars), locale: whisper.getLocale() }), [whisper, version]);
}
