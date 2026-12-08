// svelte-whisper/vue — makes templates, computeds and watchers follow an instance of the core.
import { computed, getCurrentScope, onScopeDispose, shallowRef } from 'vue';

/**
 * const { t, locale } = useWhisper(whisper);
 *
 * Call it in `setup`, or once in a module for the whole app. `t(key, vars)` is reactive, and `locale` is a ref.
 */
export function useWhisper(whisper) {
    const version = shallowRef(0);
    const stop = whisper.subscribe(() => { version.value++; });
    // In a component it ends with the component; in a module it lasts as long as the app.
    if (getCurrentScope()) onScopeDispose(stop);
    return {
        t: (key, vars) => version.value < 0 ? '' : whisper.t(key, vars),
        locale: computed(() => version.value < 0 ? '' : whisper.getLocale()),
    };
}
