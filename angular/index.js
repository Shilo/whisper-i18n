// svelte-whisper/angular — makes templates, computeds and effects follow an instance of the core.
import { DestroyRef, computed, inject, signal } from '@angular/core';

/**
 * readonly i18n = useWhisper(whisper);          // in a component, a directive or a service
 * <h1 [lang]="i18n.locale()">{{ i18n.t('title') }}</h1>
 *
 * `t(key, vars)` reads a signal, so a template, a `computed` or an `effect` that calls it updates when
 * the locale or a dictionary changes. Where something is created and destroyed (a component, a
 * directive, a service) the subscription ends with it; called once in a module, it serves the whole app.
 */
export function useWhisper(whisper) {
    const version = signal(0);
    const stop = whisper.subscribe(() => { version.update(n => n + 1); });
    try {
        inject(DestroyRef).onDestroy(stop);
    } catch {
        // No injection context: a module-level call, which lives as long as the app.
    }
    return {
        t: (key, vars) => version() < 0 ? '' : whisper.t(key, vars),
        locale: computed(() => version() < 0 ? '' : whisper.getLocale()),
    };
}
