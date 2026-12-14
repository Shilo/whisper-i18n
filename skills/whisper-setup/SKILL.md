---
name: whisper-setup
description: Add Whisper i18n (the whisper-i18n package) to a single-page app in React, Preact, Vue, Solid, Svelte 5, Lit, Angular, Alpine or plain JavaScript, with its languages, or move hard-coded UI text into locale files. Use when asked to add i18n, localization, translations or a set of languages to an app that does not use whisper-i18n yet, to set up whisper-i18n, or to internationalize a component or move its text into locale files.
---

# Set up Whisper i18n

Whisper i18n is a runtime i18n library for client-side apps. The package root, `whisper-i18n`, is a framework-free core: `createWhisper()` makes an instance, and the app's components follow it through the adapter of their framework (`whisper-i18n/react`, `/preact`, `/vue`, `/solid`, `/lit`, `/angular`). `whisper-i18n/browser` adds detection, the remembered choice and `<html lang>`. A Svelte 5 app uses `whisper-i18n/svelte` instead, which holds one instance and has that browser behaviour built in. The locale files, the typed keys and the tools are the same for every framework. It runs in the browser only, so do not use it for server-side rendering.

First find the app's framework in its `package.json`, and use that entry and never another one. The README's "Frameworks" section has a quick start for each. If the app already uses whisper-i18n and you only need to move text into locale files, go to section 6.

## The whole job

Adding the library to an app is done when all of this is true. Work in this order, and finish the source language before translating anything:

1. The library is installed and initialised before the app renders (sections 1 to 3), with a language picker where the app keeps its settings (section 4).
2. Every text a user can see comes from the source locale file (sections 4 to 6), the app builds, and `npx whisper-i18n check --usage src` reports no undefined key.
3. The project is wired for upkeep (section 7): the locale folder in `package.json`, a check script, `TRANSLATING.md`, and a paragraph in the project's agent instructions.
4. Every language asked for is translated with the `whisper-translate` skill (`skills/whisper-translate/SKILL.md` in the package), and the check passes.

**Languages.** Use the languages the request names, as language tags: `pt-BR`, `zh-Hans`, not `pt_BR` or `cn`. The first one named, or the language the app's text is written in, is the source. If the request names no other language, set up the source alone, say so, and ask which languages to add. Do not create empty locale files: `whisper-i18n apply` creates each file when its translations arrive.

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

Do not name a key `other`, `one`, `two`, `few`, `many`, `zero` or a number: a group that has `other` and only such names is read as a plural. The file name is the locale id, a language tag. The other languages get their files (`fr.json`, `pt-BR.json`) next to it when they are translated, in section 7.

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
- Switch with `language.setLocale(id)`, which remembers the choice; `language.resetLocale()` goes back to the browser's language. A picker with an "Automatic" entry marks it selected while `getChoice()` is `undefined` (`language.getChoice()`, or `getChoice()` from the Svelte entry); never read `localStorage` for it.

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

The Svelte entry is a runes module that the app's Svelte plugin compiles; the app does not need runes switched on. Vite and Rollup need nothing else; an esbuild or other single-file build adds `define: { 'import.meta.env.DEV': 'false' }` to production builds, or it bundles the dev overlay. With webpack, make the `svelte-loader` rule also match `.svelte.js` files (`test: /\.svelte(\.js)?$/`). For Vitest component tests, set `resolve: { conditions: ['browser'] }`. Import from `whisper-i18n/svelte`, not from the package root (only `intl` and the types come from there), and skip `i18n.js` and `browser()`. A plain `.js` or `.ts` module that imports it is fine in the app, but any other tool that bundles such a module (a test harness or script with a build configuration of its own) needs the Svelte plugin too.

`src/main.js`:

```js
import { mount } from 'svelte';
import { init, registerLoader } from 'whisper-i18n/svelte';
import App from './App.svelte';

// Each locale becomes its own lazily loaded chunk. Only the active one is downloaded.
registerLoader(import.meta.glob('./locales/*.json'));
await init({ fallback: 'en', persistKey: 'my-app-locale' });
mount(App, { target: document.getElementById('app') });
```

If the build rejects top-level `await`, write `init(…).then(() => mount(App, { target: document.getElementById('app') }))`.

### Either way

`init` picks the starting locale in this order: the user's stored choice, the browser's language, `initial`, then `fallback`. Awaiting it before rendering means the first paint is already in that language.

To skip the extra request for the main language, bundle it and lazy-load the rest:

```js
import en from './locales/en.json';

whisper.addDictionary('en', en);
whisper.registerLoader(import.meta.glob(['./locales/*.json', '!./locales/en.json']));
```

In Svelte the same calls are the imported `addDictionary` and `registerLoader`, before `init`.

Bundle it when translations may lag behind the source (section 7): a missing key then shows the source text at once, with no download. `t` reads a bundled dictionary before `init` has run, which is also what unit tests of modules that call `t` need: import the file that adds it in the test setup.

With the main language bundled, it is the active locale while the user's own file downloads. An app that must open on a slow or stalled network can then wait a limited time before rendering: `await Promise.race([language.init({ fallback: 'en' }), new Promise(done => setTimeout(done, 1500))])`, or in Svelte the same race with `init(…)`. It opens in the main language and switches when the file arrives.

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
- Svelte legacy components: a component that still uses `export let`, `$:`, `$$props` or `$$restProps`, or has runes switched off (`runes: false`), only follows stores, so write the same calls with `$` in front there: `{$t('greeting', { name })}`, `{$formatNumber(total)}`, `{$locale}`, `bind:value={$locale}`. Only `t`, `locale`, `getChoice`, `has` and the formatters have a `---
name: whisper-setup
description: Add Whisper i18n (the whisper-i18n package) to a single-page app in React, Preact, Vue, Solid, Svelte 5, Lit, Angular, Alpine or plain JavaScript, with its languages, or move hard-coded UI text into locale files. Use when asked to add i18n, localization, translations or a set of languages to an app that does not use whisper-i18n yet, to set up whisper-i18n, or to internationalize a component or move its text into locale files.
---

# Set up Whisper i18n

Whisper i18n is a runtime i18n library for client-side apps. The package root, `whisper-i18n`, is a framework-free core: `createWhisper()` makes an instance, and the app's components follow it through the adapter of their framework (`whisper-i18n/react`, `/preact`, `/vue`, `/solid`, `/lit`, `/angular`). `whisper-i18n/browser` adds detection, the remembered choice and `<html lang>`. A Svelte 5 app uses `whisper-i18n/svelte` instead, which holds one instance and has that browser behaviour built in. The locale files, the typed keys and the tools are the same for every framework. It runs in the browser only, so do not use it for server-side rendering.

First find the app's framework in its `package.json`, and use that entry and never another one. The README's "Frameworks" section has a quick start for each. If the app already uses whisper-i18n and you only need to move text into locale files, go to section 6.

## The whole job

Adding the library to an app is done when all of this is true. Work in this order, and finish the source language before translating anything:

1. The library is installed and initialised before the app renders (sections 1 to 3), with a language picker where the app keeps its settings (section 4).
2. Every text a user can see comes from the source locale file (sections 4 to 6), the app builds, and `npx whisper-i18n check --usage src` reports no undefined key.
3. The project is wired for upkeep (section 7): the locale folder in `package.json`, a check script, `TRANSLATING.md`, and a paragraph in the project's agent instructions.
4. Every language asked for is translated with the `whisper-translate` skill (`skills/whisper-translate/SKILL.md` in the package), and the check passes.

**Languages.** Use the languages the request names, as language tags: `pt-BR`, `zh-Hans`, not `pt_BR` or `cn`. The first one named, or the language the app's text is written in, is the source. If the request names no other language, set up the source alone, say so, and ask which languages to add. Do not create empty locale files: `whisper-i18n apply` creates each file when its translations arrive.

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

Do not name a key `other`, `one`, `two`, `few`, `many`, `zero` or a number: a group that has `other` and only such names is read as a plural. The file name is the locale id, a language tag. The other languages get their files (`fr.json`, `pt-BR.json`) next to it when they are translated, in section 7.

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
- Switch with `language.setLocale(id)`, which remembers the choice; `language.resetLocale()` goes back to the browser's language. A picker with an "Automatic" entry marks it selected while `getChoice()` is `undefined` (`language.getChoice()`, or `getChoice()` from the Svelte entry); never read `localStorage` for it.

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

The Svelte entry is a runes module that the app's Svelte plugin compiles; the app does not need runes switched on. Vite and Rollup need nothing else; an esbuild or other single-file build adds `define: { 'import.meta.env.DEV': 'false' }` to production builds, or it bundles the dev overlay. With webpack, make the `svelte-loader` rule also match `.svelte.js` files (`test: /\.svelte(\.js)?$/`). For Vitest component tests, set `resolve: { conditions: ['browser'] }`. Import from `whisper-i18n/svelte`, not from the package root (only `intl` and the types come from there), and skip `i18n.js` and `browser()`. A plain `.js` or `.ts` module that imports it is fine in the app, but any other tool that bundles such a module (a test harness or script with a build configuration of its own) needs the Svelte plugin too.

`src/main.js`:

```js
import { mount } from 'svelte';
import { init, registerLoader } from 'whisper-i18n/svelte';
import App from './App.svelte';

// Each locale becomes its own lazily loaded chunk. Only the active one is downloaded.
registerLoader(import.meta.glob('./locales/*.json'));
await init({ fallback: 'en', persistKey: 'my-app-locale' });
mount(App, { target: document.getElementById('app') });
```

If the build rejects top-level `await`, write `init(…).then(() => mount(App, { target: document.getElementById('app') }))`.

### Either way

`init` picks the starting locale in this order: the user's stored choice, the browser's language, `initial`, then `fallback`. Awaiting it before rendering means the first paint is already in that language.

To skip the extra request for the main language, bundle it and lazy-load the rest:

```js
import en from './locales/en.json';

whisper.addDictionary('en', en);
whisper.registerLoader(import.meta.glob(['./locales/*.json', '!./locales/en.json']));
```

In Svelte the same calls are the imported `addDictionary` and `registerLoader`, before `init`.

Bundle it when translations may lag behind the source (section 7): a missing key then shows the source text at once, with no download. `t` reads a bundled dictionary before `init` has run, which is also what unit tests of modules that call `t` need: import the file that adds it in the test setup.

With the main language bundled, it is the active locale while the user's own file downloads. An app that must open on a slow or stalled network can then wait a limited time before rendering: `await Promise.race([language.init({ fallback: 'en' }), new Promise(done => setTimeout(done, 1500))])`, or in Svelte the same race with `init(…)`. It opens in the main language and switches when the file arrives.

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
- Svelte legacy components: a component that still uses `export let`, `$:`, `$$props` or `$$restProps`, or has runes switched off (`runes: false`), only follows stores, so write the same calls with `$` in front there: `{$t('greeting', { name })}`, `{$formatNumber(total)}`, `{$locale}`, `bind:value={$locale}`.  form; a helper of your own stays a plain call, so hand it `$t` or `$locale`. Match whichever kind the component already is; do not convert components as part of adding translations.
- `localeName(id)` gives each language its own name, cased as a label (`Español`, `Français`; Georgian and names with their own capital such as `isiZulu` are left alone), so language names need no translation keys and no table of your own. For a name inside a sentence use `localeName(id, locale, true)`, which returns the platform's name unchanged.
- `browser()` and the Svelte entry set `<html lang>` and `dir` themselves. Without them, set `lang` and `dir` (`localeDir(id)` from `whisper-i18n`) where the app renders.
- The language picker goes where the app keeps its settings, built from `getLocales()` and `localeName(id)` as above in any framework (in Vue, `locale` is a ref: `locale.value` in script). It switches when changed; inside a dialog with Save and Cancel, switch on Save like the dialog's other fields.
- In React and Preact the `t` of a render speaks that render's language. For a message shown right after `await language.setLocale(id)` in the same handler, call the `t` exported from `i18n.js`.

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
4. Keep each sentence in one key. Never join translated fragments: word order differs between languages. A sentence with markup around a value keeps the markup in the message, `"Delete <b>{name}</b>?"`, and is rendered as HTML with the value escaped first (the README's "Rich text" recipe).
5. Replace `toLocaleString()`, `toFixed()` and hand-built number, currency, percent or date strings with the formatters.
6. Use a plural object wherever the text depends on a count. `{count}` is inserted as it was passed: where the number must be shown formatted (decimals, thousands separators), pass a formatted copy too, `t('hours', { count, n: formatNumber(count, { maximumFractionDigits: 1 }, locale) })`, and write `{n} hours` in the forms.

While you do:

- Keep keys, not text, in data and constants (`{ label: 'nav.home' }`, then `t(item.label)`), and type such fields as `WhisperKey` from `whisper-i18n`: the usage scan counts a string that is exactly a key as used, but cannot tell a mistyped one from any other string; TypeScript can.
- Not interface text, so left as they are: the product's name, and data the app ships or the user typed (seed and demo records, default names). Say in your report what you left.
- Values that are stored, exported, sent to a server or compared in code stay as they are; translate them where they are shown, by id or code. An error the user sees carries a key and its variables, and keeps its English message for logs.
- Lists and sorting follow the locale: `intl('ListFormat', { type: 'conjunction' }, locale).format(names)` and `intl('Collator', undefined, locale).compare` (`intl` from `whisper-i18n`; in Svelte pass `getLocale()`), not `join(', ')` or a plain `sort()`.
- No `toUpperCase()` or `toLowerCase()` on translated text: Turkish `i`, German `ß`. A form the place needs is a message of its own.
- The same English in two roles (a "Save" button, a "Save" noun) is two keys.
- Tests and selectors that find elements by English text (`[aria-label="Close"]`) change in the same commit: use a `data-*` attribute or the element.

Before translating, run `npx whisper-i18n check --usage src`: it must report no `undefined` key, and every `unused` key is a text you added and forgot to use.

## 7. Wire the project for upkeep

From here on the source locale is the only file anyone edits by hand; the tools write the others. Four small things make that hold in later sessions:

1. **Tell the tools where the locales are**, in `package.json` (the folder is found by itself when it is `src/locales`; write it anyway):

   ```json
   { "whisper-i18n": { "locales": "src/locales", "source": "en", "usage": "src" } }
   ```

   A project that already has a catalog (a website beside the app, a part loaded later) lists every folder, each with the code that uses it, and every command then covers them all: `"locales": ["src/locales", { "dir": "site/locales", "usage": "site" }]`. No command needs `--dir`.

2. **Add the check** as a script, and chain it into the script the project's instructions or CI use to verify a change (`check`, `test` or `lint`), if there is one. Never into `build` or `dev`:

   ```json
   { "scripts": { "check:locales": "whisper-i18n check" } }
   ```

   It fails on a missing, outdated or extra translation, a broken placeholder, and a key in the code that no file has. If the user says the app's text is still changing and translations may lag until a release, add `--draft` to the everyday script (those three are then reported without failing) and add a second one without it for releases, `"check:locales:release": "whisper-i18n check"`, chained into the release script if the project has one.

3. **Write `TRANSLATING.md`** in the locale folder: what a translator of this app must know and cannot see in the files. Keep it short, and do not repeat `skills/whisper-translate/languages.md`, which holds the conventions of each language:

   ```md
   # Translating <App>

   `en.json` is the source and the only file edited by hand. After changing it: `npx whisper-i18n todo`, translate what it lists, `npx whisper-i18n apply <file>`. The steps and rules are in `node_modules/whisper-i18n/skills/whisper-translate/SKILL.md`.

   ## Audience and tone
   Who reads this app, and how it speaks to them: one or two sentences.

   ## What stays unchanged
   Product and brand names, file formats, units, key names, text the user typed.

   ## Terms
   | Concept | fr | de | … |   <- the product's own words, one row each, so they are the same everywhere

   ## Languages
   | File | Language | Notes |   <- a row per locale; Notes stays empty unless this app departs from languages.md
   ```

4. **Add a paragraph to the project's agent instructions** (`AGENTS.md` or `CLAUDE.md`, whichever the project has; if it has neither, ask before creating one), so a later session that changes a text knows the loop:

   ```md
   ## Localization

   Every text a user sees comes from `src/locales/en.json` through whisper-i18n: no hard-coded text in components. Edit `en.json` only; the other locale files are written by the tools. After changing it, run `npx whisper-i18n todo`, translate what it lists following `node_modules/whisper-i18n/skills/whisper-translate/SKILL.md` and `src/locales/TRANSLATING.md`, and apply it with `npx whisper-i18n apply <file>`. `npm run check:locales` must pass.
   ```

   Use the project's own paths and script name. For a project that translates before a release only, say that instead: which script is the everyday one and which gates a release.

Then translate: `npx whisper-i18n todo <locale> <locale> … --json` lists every source key for the languages asked for, and the `whisper-translate` skill takes it from there. The run of `apply` creates the locale files and `whisper-i18n.lock`, which is committed with them.

## 8. Apps with a service worker

Leave the PWA plugin's default precache list alone: it includes every locale chunk, and every language then works offline. To keep locale chunks out of the precache, read [service-worker.md](service-worker.md) first.
