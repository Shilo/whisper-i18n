// Gzipped bytes, rounded as the tables in the README are: "Size and speed" and "How it compares".
export const core = 1400;
export const adapter = 200;
/** The Svelte entry in a typical app, core included. */
export const svelte = 2300;
/** The Svelte entry with every function, core included: this page uses nearly all of them. */
export const everything = 2600;

/** The largest library compared, which fills the width of the page: see --full in App.svelte. */
export const largest = 25100;

/** What an app ships, and how a language gets there. `note` is a message key. */
export const others = /** @type {const} */ ([
    { name: 'rosetta 1.1', bytes: 700, note: 'compare.bare' },
    { name: 'Whisper i18n', bytes: core + adapter, note: 'compare.on_demand' },
    { name: 'Lingui 6.13', bytes: 4500, note: 'compare.compiled' },
    { name: 'Transloco 8.4', bytes: 7600, note: 'compare.on_demand' },
    { name: 'svelte-i18n 4.0', bytes: 15300, note: 'compare.on_demand' },
    { name: 'react-intl 13.0', bytes: 15800, note: 'compare.own' },
    { name: 'i18next 27.2, react-i18next 18.0', bytes: 19100, note: 'compare.plugin' },
    { name: 'vue-i18n 11.7', bytes: largest, note: 'compare.own' },
]);
