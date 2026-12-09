---
name: whisper-setup
description: Add Whisper i18n (the whisper-i18n package) to a single-page app in React, Preact, Vue, Solid, Svelte 5, Lit, Angular, Alpine or plain JavaScript, or move hard-coded UI text into locale files. Use when asked to add i18n, localization, translations or multiple languages to an app, to set up whisper-i18n, or to internationalize a component.
---

# Set up Whisper i18n

Whisper i18n is a runtime i18n library for client-side apps. The package root, `whisper-i18n`, is a framework-free core: `createWhisper()` makes an instance, and the app's components follow it through the adapter of their framework (`whisper-i18n/react`, `/preact`, `/vue`, `/solid`, `/lit`, `/angular`). `whisper-i18n/browser` adds detection, the remembered choice and `<html lang>`. A Svelte 5 app uses `whisper-i18n/svelte` instead, which holds one instance and has that browser behaviour built in. The locale files, the typed keys and the tools are the same for every framework. It runs in the browser only, so do not use it for server-side rendering.

First find the app's framework in its `package.json`, and use that entry and never another one. The README's "Frameworks" section has a quick start for each.

## 1. Install

```bash
npm install whisper-i18n
```

It installs no framework: each entry uses the one the app already has. Supported: React 18.3 or 19, Preact 10.4 or newer, Vue 3.2 or newer, Solid 1.9 or 2, Svelte 5 (any 5.x; Svelte 4 is not supported), Lit 2 or 3, Angular 17 or newer.

## 2. Create the source locale

`src/locales/en.json` (or the app's main language). Group keys by feature, in camelCase:

```json
{
  "nav": { "home": "Home", "settings": "Settings" },
  "greeting": "Hello {name}!",
  "cart": { "items": { "0": "Your cart is empty", "one": "{count} item", "other": "{count} items" } }
}
```

Add one file per additional language next to it (`fr.json`, `pt-BR.json`). The file name is the locale id; use valid language tags.

## 3. Initialise before rendering

### Every framework except Svelte

`src/i18n.js`:

```js
import { createWhisper } from 'whisper-i18n';
import { browser } from 'whisper-i18n/browser';

export const whisper = createWhisper();
export const { t } = whisper;

// Each locale becomes its own lazily loaded chunk. Only the active one is downloaded.
whisper.registerLoader(import.meta.glob('./locales/*.json'));

// The stored choice, then the browser's language, then the fallback; and <html lang> and dir.
export const language = browser(whisper, { persistKey: 'my-app-locale' });
await language.init({ fallback: 'en' });
```

Import this file before the app renders (from the file that mounts or bootstraps the app), so the first paint is already in the chosen language. If the build rejects top-level `await` (the default target of Vite 5 and 6 does), export the promise of `language.init(…)` and render in its `.then`.

- `import.meta.glob` is Vite's. With webpack, Rspack, Next (client components) or the Angular CLI, register one loader for every locale and name the languages: `` whisper.registerLoader(id => import(`./locales/${id}.json`)) `` and `browser(whisper, { locales: ['en', 'fr'], persistKey: 'my-app-locale' })`. Registering each file also works: `whisper.registerLoader('fr', () => import('./locales/fr.json'))`.
- An app that takes its language from elsewhere (the URL, its server, a host page) leaves `browser()` out and calls `whisper.init({ fallback: 'en', initial })` itself.
- Switch with `language.setLocale(id)`, which remembers the choice; `language.resetLocale()` goes back to the browser's language.

Then make components follow the instance:

| Framework | In a component |
|---|---|
| React, Preact | `const { t, locale } = useWhisper(whisper)` from `whisper-i18n/react` or `whisper-i18n/preact`. `t` changes identity on each change: list it in dependency arrays. |
| Vue | `const { t, locale } = useWhisper(whisper)` from `whisper-i18n/vue` in `<script setup>`; `locale` is a ref. |
| Solid | `const { t, locale } = useWhisper(whisper)` from `whisper-i18n/solid`; `locale` is an accessor. |
| Angular | `readonly i18n = useWhisper(whisper)` from `whisper-i18n/angular` as a field; `{{ i18n.t('key') }}` and `i18n.locale()` in the template. |
| Lit | `i18n = new WhisperController(this, whisper)` from `whisper-i18n/lit` as a class field; `this.i18n.t('key')` and `this.i18n.locale` in `render()`. |
| Alpine | No adapter: the README's Alpine recipe registers `$t` and `$locale` magics once. |
| None | `whisper.subscribe(render)` calls `render` after every change and returns the stop function. |

### Svelte

The Svelte entry is a runes module that the app's Svelte plugin compiles; the app does not need runes switched on. Vite and Rollup need nothing else; an esbuild or other single-file build adds `define: { 'import.meta.env.DEV': 'false' }` to production builds, or it bundles the dev overlay. With webpack, make the `svelte-loader` rule also match `.svelte.js` files (`test: /\.svelte(\.js)?$/`). For Vitest component tests, set `resolve: { conditions: ['browser'] }`. Import everything from `whisper-i18n/svelte`, never from the package root, and skip `i18n.js` and `browser()`.

`src/lib/i18n.js`:

```js
import { init, registerLoader } from 'whisper-i18n/svelte';

export function setupI18n() {
    // Each locale becomes its own lazily loaded chunk. Only the active one is downloaded.
    registerLoader(import.meta.glob('../locales/*.json'));
    return init({ fallback: 'en', persistKey: 'my-app-locale' });
}
```

`src/main.js`:

```js
import { mount } from 'svelte';
import { setupI18n } from './lib/i18n.js';
import App from './App.svelte';

await setupI18n();
mount(App, { target: document.getElementById('app') });
```

If the build rejects top-level `await`, write `setupI18n().then(() => mount(App, { target: document.getElementById('app') }))`.

### Either way

`init` picks the starting locale in this order: the user's stored choice, the browser's language, `initial`, then `fallback`. Awaiting it before rendering means the first paint is already in that language.

To skip the extra request for the main language, bundle it and lazy-load the rest:

```js
import en from './locales/en.json';

whisper.addDictionary('en', en);
whisper.registerLoader(import.meta.glob(['./locales/*.json', '!./locales/en.json']));
```

In Svelte the same calls are the imported `addDictionary` and `registerLoader`, before `init` in `setupI18n`, with the paths relative to `src/lib/`: `'../locales/en.json'`.

With the main language bundled, it is the active locale while the user's own file downloads. An app that must open on a slow or stalled network can then wait a limited time before rendering: `await Promise.race([language.init({ fallback: 'en' }), new Promise(done => setTimeout(done, 1500))])`, or in Svelte the same race with `setupI18n()`. It opens in the main language and switches when the file arrives.

## 4. Translate in components and modules

React, as an example of an adapter:

```jsx
import { useWhisper } from 'whisper-i18n/react';
import { formatNumber, localeName } from 'whisper-i18n';
import { whisper, language } from './i18n.js';

export function Cart({ name, count, total }) {
    const { t, locale } = useWhisper(whisper);
    return (
        <>
            <h1>{t('greeting', { name })}</h1>
            <p>{t('cart.items', { count })} · {formatNumber(total, { style: 'currency', currency: 'EUR' }, locale)}</p>
            <select value={locale} onChange={e => language.setLocale(e.currentTarget.value)}>
                {whisper.getLocales().map(id => <option key={id} value={id}>{localeName(id)}</option>)}
            </select>
        </>
    );
}
```

Svelte:

```svelte
<script>
    import { t, getLocale, setLocale, getLocales, localeName, formatNumber, formatDate } from 'whisper-i18n/svelte';
    let { name, count, total } = $props();
</script>

<h1>{t('greeting', { name })}</h1>
<p>{t('cart.items', { count })}</p>
<p>{formatNumber(total, { style: 'currency', currency: 'EUR' })} · {formatDate(Date.now(), { dateStyle: 'medium' })}</p>

<select value={getLocale()} onchange={async e => { const s = e.currentTarget; if (!await setLocale(s.value)) s.value = getLocale(); }}>
    {#each getLocales() as id}
        <option value={id}>{localeName(id)}</option>
    {/each}
</select>
```

- `t('key', vars)` everywhere: components, event handlers and plain `.js`/`.ts` modules. It returns the text of the moment; a component follows the locale through its adapter. In Svelte `t` is reactive by itself: markup, `$derived` and `$effect` that call it, directly or through a function, run again when the locale changes. A value computed once at the top level of a module does not follow the locale in any framework.
- Placeholders: named `{name}` with an object, indexed `{0}` with an array.
- Plurals: an object value keyed by plural category, selected by a numeric `count`.
- Numbers, dates and percentages: `formatNumber`, `formatDate` and `formatPercent(value, precision?)`. The core's, from `whisper-i18n`, take the locale as the last argument: pass the `locale` the adapter gives, or `whisper.getLocale()`. The Svelte entry's follow the active locale and update on a switch, and take a locale as an optional last argument to format in another language.
- Svelte legacy components: a component that still uses `export let`, `$:`, `$$props` or `$$restProps`, or has runes switched off (`runes: false`), only follows stores, so write the same calls with `$` in front there: `{$t('greeting', { name })}`, `{$formatNumber(total)}`, `{$locale}`, `bind:value={$locale}`. Only `t`, `locale` and the formatters have a `$` form; a helper of your own stays a plain call, so hand it `$t` or `$locale`. Match whichever kind the component already is; do not convert components as part of adding translations.
- `localeName(id)` gives each language its own name, cased as a label (`Español`, `Français`; Georgian and names with their own capital such as `isiZulu` are left alone), so language names need no translation keys and no table of your own. For a name inside a sentence use `localeName(id, locale, true)`, which returns the platform's name unchanged.
- `browser()` and the Svelte entry set `<html lang>` and `dir` themselves. Without them, set `lang` and `dir` (`localeDir(id)` from `whisper-i18n`) where the app renders.

## 5. Typed keys (TypeScript or checked JS)

`src/whisper.d.ts`:

```ts
import type en from './locales/en.json';

declare module 'whisper-i18n' {
    interface Register {
        dictionary: typeof en;
    }
}
```

The module to augment is `'whisper-i18n'`, the core, whichever entry the app imports from. Keys now autocomplete, and a mistyped key is a type error. Needs `"resolveJsonModule": true`.

## 6. Moving hard-coded text into the dictionary

For each component:

1. Add a key per user-visible string to the source locale, under the component's feature group. Include text in attributes users perceive: `placeholder`, `title`, `alt`, `aria-label`.
2. Replace the literal with `t('group.key')`.
3. Turn interpolated values into placeholders: `` `Hello ${name}` `` becomes `"Hello {name}"` with `t('greeting', { name })`.
4. Keep each sentence in one key. Never join translated fragments: word order differs between languages.
5. Replace `toLocaleString()`, `toFixed()` and hand-built number, currency, percent or date strings with the formatters.
6. Use a plural object wherever the text depends on a count.

Then run the `whisper-translate` skill to fill the other locales, and the `whisper-audit` skill to check the locales against the source and the code against the keys:

```bash
npx whisper-i18n check --usage src
```

## 7. Apps with a service worker

A PWA plugin's default precache list includes every locale chunk. **Leave it that way unless the app has a reason not to.** The page still requests only the language in use; the worker fetches the others in the background when the app is installed, and every language then works offline. Nothing needs configuring.

Keep the locale chunks out of the precache only when the app ships many languages and the size of the install matters. Know what that costs offline first:

- A file is cached only when it is requested while the worker controls the page. On a first visit the language loads before that, so it is not cached until the next online visit: a user who goes offline after one visit gets no language file, and sees keys instead of text.
- A language the user has not opened, and a lazily loaded fallback, are not available offline.

So bundle the fallback language (section 3, the `addDictionary` variant): the app then always has text, in the fallback language when the user's own is not cached yet.

To do it, give the locale chunks a folder of their own, keep that folder out of the precache, and cache each file the first time it is used. In `vite.config.js`, name the chunks (Vite 8; on Vite 7 the option is `rollupOptions`):

```js
build: {
    rolldownOptions: {
        output: {
            chunkFileNames: chunk =>
                chunk.facadeModuleId?.includes('/locales/') ? 'assets/locales/[name]-[hash].js' : 'assets/[name]-[hash].js',
        },
    },
},
```

Then, with `vite-plugin-pwa`:

```js
VitePWA({
    workbox: {
        globIgnores: ['**/assets/locales/**'],
        runtimeCaching: [{ urlPattern: /\/assets\/locales\//, handler: 'CacheFirst' }],
    },
})
```

Build, then confirm that `dist/assets/locales/` holds one file per lazy language and that the generated service worker's precache list contains none of them. Then test it the way a new user meets it: a fresh browser profile, one visit, offline, reload.
