// svelte-whisper/solid — makes JSX, memos and effects follow an instance of the core.
import { createSignal, getOwner, onCleanup } from 'solid-js';

/**
 * const { t, locale } = useWhisper(whisper);
 *
 * Call it in a component, or once in a module for the whole app. `t(key, vars)` and `locale()` are reactive.
 */
export function useWhisper(whisper) {
    const [version, changed] = createSignal(0, { equals: false });
    const stop = whisper.subscribe(() => { changed(0); });
    // In a component it ends with the component; in a module it lasts as long as the app.
    if (getOwner()) onCleanup(stop);
    return {
        t: (key, vars) => version() < 0 ? '' : whisper.t(key, vars),
        locale: () => version() < 0 ? '' : whisper.getLocale(),
    };
}
