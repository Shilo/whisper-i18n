// svelte-whisper/angular — makes templates, computeds and effects follow an instance of the core.
import { DestroyRef, computed, inject, signal, untracked } from '@angular/core';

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
    // Untracked: an effect of the app may be what changes the locale, and before Angular 19 a signal
    // written inside an effect throws.
    const stop = whisper.subscribe(() => { untracked(() => version.update(n => n + 1)); });
    try {
        inject(DestroyRef).onDestroy(stop);
    } catch (error) {
        // No injection context (NG0203): a module-level call, which lives as long as the app.
        if (error.code !== -203) throw (stop(), error);
    }
    return {
        t: (key, vars) => version() < 0 ? '' : whisper.t(key, vars),
        locale: computed(() => version() < 0 ? '' : whisper.getLocale()),
    };
}
