import { getChoice, getLocale, has, loadLocale, resetLocale, setLocale } from 'whisper-i18n/svelte';

// The switch itself is setLocale(). This file only keeps what it did, so the page can say so.

/** The last choice: a language or 'auto'. @type {{ id: string, outcome: '' | 'sent' | 'slow' | 'loaded' | 'memory' | 'failed' }} */
export const last = $state({ id: '', outcome: '' });

/** The languages in memory, in the order they arrived. @type {Record<string, true>} */
export const loaded = $state({});

/** Notes the language on the page: once it is mounted, and after "Automatic". None, if not even English arrived. */
export function arrived() {
    if (has('meta.title')) loaded[getLocale()] = true;
}

/** What a picker shows: the choice on its way, else the one in force, else 'auto' while the page follows the browser. */
export const choice = () => last.outcome === 'sent' || last.outcome === 'slow' ? last.id : getChoice() ?? 'auto';

/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer;

/** @param {string} id @param {typeof last.outcome} outcome */
function note(id, outcome) {
    clearTimeout(timer);
    last.id = id;
    last.outcome = outcome;
}

/** @param {string} id */
export async function choose(id) {
    // A language that is in memory is on the page before setLocale() returns.
    note(id, loaded[id] ? 'memory' : 'sent');
    const done = setLocale(id);
    if (loaded[id]) return;
    // Most files are here sooner than this, and a label that only flickers helps nobody.
    timer = setTimeout(note, 200, id, 'slow');
    // The same download, not a second one. It arrives even when a newer choice takes over.
    loadLocale(id).then(ok => { if (ok) loaded[id] = true; });
    const ok = await done;
    // undefined: a newer choice took over, and reports for itself.
    if (ok !== undefined) note(id, ok ? 'loaded' : 'failed');
}

/** Forget the saved choice and follow the browser's languages again. */
export async function automatic() {
    note('auto', 'sent');
    await resetLocale();
    arrived();
    if (last.id === 'auto') note('auto', '');
}
