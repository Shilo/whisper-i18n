# Svelte Whisper 🤫

Tiny runtime i18n for single-page apps. Locales load on demand, the API is a handful of functions, and the whole thing adds about **2.2 kB** to a Svelte 5 app, or **1.4 kB** to an app without a framework. React, Preact, Vue, Solid, Lit and Angular apps use the same core through an adapter of about 0.2 kB.

It is for apps that render in the browser. There is no build step and no server integration: see [How it compares](#how-it-compares) for when another library fits better.

```svelte
<script>
    import { t, setLocale } from 'svelte-whisper/svelte';
</script>

<h1>{t('greeting', { name: 'Ada' })}</h1>
<p>{t('cart.items', { count: 3 })}</p>

<button onclick={() => setLocale('fr')}>Français</button>
```

In a component, write `{t('key')}`. If the component is in Svelte's legacy mode (it still uses `export let` or `$:`, or runes are switched off for it), put a `$` in front: `{$t('key')}`, `{$formatNumber(n)}`, `{$locale}`. The `$` forms work in every component, so when in doubt, use them. In `.js` and `.ts` files, call the plain functions.

| Your app | You write | You change |
|---|---|---|
| Runes | `t('key')`, `getLocale()`, `formatNumber(n)` | Nothing |
| Legacy (`export let`, `$:`) | `$t('key')`, `$locale`, `$formatNumber(n)` | Nothing: runes can stay off |
| Mixed | The `$` forms in legacy components, either form in runes components | Nothing |

Only `t`, `locale` and the formatters have a `$` form; a helper of your own stays a plain call, so hand it `$t` or `$locale`. See [Legacy components](#legacy-components).

| Import | For | Supports | Gzipped |
|---|---|---|---|
| `svelte-whisper` | The core: plain JavaScript for any app, with or without a framework. See [Without Svelte](#without-svelte). | Browsers since 2022 (Chrome 93, Firefox 92, Safari 15.4), Node 18 | 1.4 kB |
| `svelte-whisper/browser` | Optional, for any of the entries below except Svelte, which has it built in: detects the reader's language, remembers their choice, keeps `<html lang>` in step. See [Without Svelte](#without-svelte). | The same | 0.8 kB, `matchLocale` and `localeDir` included |
| `svelte-whisper/react` | `useWhisper`, which makes components follow the core. | React 18.3 and 19 | 0.2 kB on top of the core |
| `svelte-whisper/preact` | The same hook, on `preact/hooks` alone. | Preact 10.4 and newer, and 11 | 0.2 kB on top of the core |
| `svelte-whisper/vue` | The same function for Vue. | Vue 3.2 and newer | 0.2 kB on top of the core |
| `svelte-whisper/solid` | The same function for Solid. | Solid 1.9 and 2 | 0.2 kB on top of the core |
| `svelte-whisper/svelte` | Svelte single-page apps: the full API, with detection, persistence and `<html lang>`. Most of this page. | Svelte 5 | 2.2 kB, core included |
| `svelte-whisper/lit` | `WhisperController`, a reactive controller for elements. | Lit 2 and 3 | 0.2 kB on top of the core |
| `svelte-whisper/angular` | `useWhisper`, with signals. | Angular 17 and newer | 0.2 kB on top of the core |

The adapters are listed by how much each framework is downloaded from npm. [Frameworks](#frameworks) has a quick start for each, and Alpine gets [a recipe](#alpine) instead of an adapter.

- **Small.** 2.2 kB gzipped for a typical Svelte app, 1.4 kB for the core alone. No dependencies. No extra build plugin, no code generation.
- **Lazy.** Each language is its own chunk, downloaded when it is first needed. Users never pay for a language they do not read.
- **Complete enough.** Interpolation, plurals, number, date and percent formatting, browser language detection, persistence, fallbacks, typed keys, and tooling for missing translations.
- **Fast.** A lookup is one property read, about 7 ns; in Svelte one signal read more, about 11 ns. See [Size and speed](#size-and-speed).
- **Yours to place.** The core reads nothing from the page, the browser or storage, and every instance is independent, so an editor embedded in another app keeps its own language. See [Embedding](#embedding).

[![The demo app: a language switcher, a list of the locale files downloaded so far, and live examples of interpolation, plurals, formatting, fallback and missing keys](docs/assets/demo-light.png)](https://shilo.github.io/svelte-whisper/demo/)

**[Try the live demo](https://shilo.github.io/svelte-whisper/demo/)**, or read its source in [`example/`](example): it is the recommended setup in about a hundred lines. It is built for client-side apps: a Vite single-page app or a PWA. See [How it compares](#how-it-compares) for when another library fits better.

## Why this one, and why not

Most i18n libraries are either a large runtime, or small because a compiler does the work before the app ships. This one is a small runtime: nothing to set up in the build, each language downloaded when it is first shown, and 1.4 kB of library.

| | svelte-whisper | Popular runtime libraries<br>i18next, vue-i18n, react-intl, svelte-i18n | Compiled libraries<br>Paraglide, Lingui, typesafe-i18n |
|---|---|---|---|
| Works without a build step | ✅ Yes. The checks are a CLI you may run, not a step you must | ✅ Yes | ❌ No: a compiler or generator has to run |
| Downloads a language when it is first shown | ✅ Built in, the fallback language too | ⚠️ Built in for some; a plugin or your own code for others | ⚠️ Varies. Paraglide puts every language in the build |
| What the app ships, gzip | ✅ 1.4 kB | ❌ 15 to 22 kB | ✅ 1 to 5 kB, plus generated code |
| Keys checked by TypeScript | ✅ Yes, read from your JSON: nothing to generate or keep in step | ⚠️ With extra setup, where supported | ✅ Yes, and the values a message needs |
| One library across frameworks | ✅ Seven adapters, and plain JavaScript | ⚠️ i18next; the others serve one framework | ⚠️ Varies |
| Finds missing, unused and mismatched translations | ✅ A CLI, and an overlay in Vite's dev mode | ⚠️ Separate tools | ✅ At compile time |
| Server-side rendering | ❌ No | ✅ Yes | ✅ Yes |
| ICU MessageFormat: `select`, gender, nested plurals | ❌ No. Placeholders and plural forms | ✅ Yes, some through a plugin | ✅ Mostly |
| Loading part of a language per page | ⚠️ [A recipe](#load-part-of-a-language-later) | ✅ i18next namespaces | ✅ Paraglide ships only the messages a page uses |
| Plugins, hosted translation services, a community | ❌ No. It is young, and its author's apps are [what it is tested on](#used-by) | ✅ Yes, i18next above all | ⚠️ Some |

**Use it when** the app renders in the browser, you want languages loaded on demand without touching the build, and bytes matter: single-page apps, PWAs, editors and widgets embedded in other pages.

**Choose something else when** the app renders on a server, your translators deliver ICU messages, you have thousands of messages to split by route, or you want a hosted translation service to plug in. [How it compares](#how-it-compares) names the libraries and has the measured sizes.

## Contents

- [Why this one, and why not](#why-this-one-and-why-not)
- [Install](#install)
- [Quick start](#quick-start)
- [Translating](#translating)
- [Legacy components](#legacy-components)
- [Formatting](#formatting)
- [Locales](#locales)
- [Missing keys](#missing-keys)
- [Typed keys](#typed-keys)
- [Without Svelte](#without-svelte)
- [Frameworks](#frameworks): React, Preact, Vue, Solid, Svelte, Lit, Angular
- [API](#api)
- [Recipes](#recipes)
- [Locale tools and agent skills](#locale-tools-and-agent-skills)
- [Editor](#editor)
- [Size and speed](#size-and-speed)
- [How it compares](#how-it-compares)
- [Used by](#used-by)
- [Changes from 2.x](#changes-from-2x)

## Install

```bash
npm install github:Shilo/svelte-whisper
```

Pin a release by adding its tag: `github:Shilo/svelte-whisper#v3.0.0`. Installing it installs no framework: each entry uses the one your app already has, and declares it as an optional peer (React 18.3 or 19, Preact 10.4 or newer, Vue 3.2 or newer, Solid 1.9 or 2, Svelte 5, Angular 17 or newer; the Lit entry imports nothing).

The Svelte entry requires Svelte 5, any 5.x release; Svelte 4 is not supported. It is one runes module, `svelte/index.svelte.js`, which your app's Svelte plugin compiles like any other, whatever your own `runes` setting is. Because it is compiled with your app, it cannot be imported from plain Node without Svelte; the core, `svelte-whisper`, can.

- Vite (5 to 8) with `@sveltejs/vite-plugin-svelte`, and Rollup with `rollup-plugin-svelte` need nothing else.
- esbuild with `esbuild-svelte`, or any build that puts everything in one file (Rollup's `inlineDynamicImports`, an IIFE): add `define: { 'import.meta.env.DEV': 'false' }` to production builds. Without it the [dev overlay](#dev-overlay) never runs but is bundled, about 4.7 kB gzip.
- webpack: the `svelte-loader` rule must also match `.svelte.js` files, as for any runes module: `test: /\.svelte(\.js)?$/`.
- Vitest component tests need `resolve: { conditions: ['browser'] }`, as for any Svelte 5 component test.

## Quick start

Put one JSON file per language in `src/locales/`. The file name is the locale id.

```json
{
    "greeting": "Hello {name}!",
    "nav": { "home": "Home", "settings": "Settings" },
    "cart": {
        "items": { "0": "Your cart is empty", "one": "{count} item", "other": "{count} items" }
    }
}
```

Register the files and initialise before mounting the app:

```js
// src/main.js
import { mount } from 'svelte';
import { init, registerLoader } from 'svelte-whisper/svelte';
import App from './App.svelte';

registerLoader(import.meta.glob('./locales/*.json'));
await init({ fallback: 'en', persistKey: 'my-app-locale' });

mount(App, { target: document.getElementById('app') });
```

`import.meta.glob` makes every locale a separate chunk. `init` picks the starting locale and waits for its dictionary, so the first paint is already in that language. If your build target has no top-level `await`, as with the default target of Vite 5 and 6, write `init({ … }).then(() => mount(…))`.

### Without any setup

If you register nothing, locales are fetched from your public folder: `setLocale('en')` requests `locales/en.json`. This is handy for prototypes. The fetched files are not hashed or bundled, so prefer loaders for production. Nothing tells the library which languages exist, so the browser's language is not detected and `getLocales()` lists only what has been loaded.

## Translating

`t(key, vars?)` is the whole translation API, and it works the same everywhere:

```svelte
<script>
    import { t } from 'svelte-whisper/svelte';

    const title = $derived(t('nav.settings').toUpperCase());
</script>

<h1>{t('nav.home')}</h1>
<h2>{title}</h2>
<button onclick={() => alert(t('greeting', { name: 'Ada' }))}>…</button>
```

It is reactive in the Svelte sense: markup, `$derived` and `$effect` that call it run again when the locale or a dictionary changes. The same holds when the call is inside a helper in a plain `.js` or `.ts` module, such as a toast or a formatter of your own.

**Keys** are dotted paths into your JSON: `nav.home`. A key that is missing from the active locale is looked up in the fallback locale, and if it is missing there too, the key itself is returned. A fallback that is loaded lazily is downloaded the first time it is needed, so that first key shows as itself until the file arrives.

**Interpolation** replaces placeholders with values:

| Dictionary | Call | Result |
|---|---|---|
| `"Hello {name}!"` | `t('greeting', { name: 'Ada' })` | Hello Ada! |
| `"{0} of {1}"` | `t('progress', [3, 10])` | 3 of 10 |

A placeholder with no matching value is left as written, so mistakes are visible. Indexed placeholders can appear in any order, which lets a translation reorder them.

**Plurals** are objects keyed by plural category, chosen by a numeric `count`:

```json
{ "items": { "0": "Your cart is empty", "one": "{count} item", "other": "{count} items" } }
```

```svelte
{t('items', { count })}
```

An exact number (`"0"`) wins, then the category the browser's `Intl.PluralRules` gives for the language the text is in (the fallback's rules when the text comes from the fallback), then `other`. Each language uses the categories it needs: Japanese needs only `other`, Russian needs `one`, `few`, `many` and `other`. Every plural group must have an `other` form, which is also what `t('items')` returns when no count is given. `count` must be a number: a string such as the value of an input selects `other`, so pass `Number(value)`. `{count}` is inserted as it was passed; to show `1,234 items`, pass a formatted copy as well, `t('items', { count, n: formatNumber(count) })`, and write `{n} items`.

**Always a string.** `t()` returns text and nothing else. A number or boolean in the JSON comes back as text, and items of a list are addressed by index: `t('rules.0')`. A key that points at a group or a list is not a message, so it comes back as the key, like any other missing key.

## Legacy components

Svelte 5 compiles a component in its legacy mode when it still uses `export let`, `$:`, `$$props` or `$$restProps`, or when runes are switched off for it (`runes: false`). There it follows **stores only**, so the rule is one sentence: in a legacy component, put `$` in front of `t`, `locale` and the formatters. `t`, `formatNumber`, `formatPercent` and `formatDate` are stores of themselves, and `locale` is a store of the active locale.

```svelte
<script>
    import { t, locale, formatNumber } from 'svelte-whisper/svelte';
    export let total;
</script>

<h1>{$t('greeting', { name: 'Ada' })}</h1>
<p>{$formatNumber(total, { style: 'currency', currency: 'EUR' })}</p>

<select bind:value={$locale}>
    <option value="en">English</option>
    <option value="fr">Français</option>
</select>
```

| | Any other component | Legacy component |
|---|---|---|
| Translate | `t('key')` | `$t('key')` |
| Read the locale | `getLocale()` | `$locale` |
| Switch | `setLocale(id)` | `setLocale(id)`, `$locale = id` or `bind:value={$locale}` |
| Format | `formatNumber(n)`, `formatPercent(x)`, `formatDate(d)` | `$formatNumber(n)`, `$formatPercent(x)`, `$formatDate(d)` |

A plain call such as `{t('key')}` is not followed reliably in a legacy component: depending on the Svelte version, it can keep the old language until one of its own arguments changes. Write `$t`. The `$` forms work in every component, so an app that mixes both kinds can use them everywhere and convert at its own pace. Plain `.js` and `.ts` modules always use the functions, and only the library's own exports have a `$` form, so a helper that a legacy component calls from its markup must be handed `$t` or `$locale` as an argument: `{label(item, $t)}`.

`bind:value={$locale}` leaves the control on the chosen language when its download fails. Where that can happen, use the picker under [Locales](#locales) with `value={$locale}`.

## Formatting

Thin wrappers over `Intl`, bound to the active locale. Formatter objects are cached, and calls update when the locale changes, exactly like `t()`.

```svelte
<script>
    import { formatNumber, formatPercent, formatDate } from 'svelte-whisper/svelte';
</script>

{formatNumber(1234567.5)}                                        <!-- 1,234,567.5 · 1.234.567,5 -->
{formatNumber(42, { style: 'currency', currency: 'EUR' })}       <!-- €42.00 · 42,00 € -->
{formatNumber(1500000, { notation: 'compact' })}                 <!-- 1.5M · 150万 -->
{formatPercent(0.256)}                                           <!-- 26% · 26 % -->
{formatPercent(0.256, 1)}                                        <!-- 25.6% · 25,6 % -->
{formatDate(new Date(2026, 2, 5), { dateStyle: 'long' })}        <!-- March 5, 2026 · 5 mars 2026 -->
```

`formatNumber` and `formatDate` take any [`Intl.NumberFormat`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#options) or [`Intl.DateTimeFormat`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#options) option, and an optional third argument to format in a specific locale. For anything else `Intl` offers, pass `getLocale()` to it yourself.

## Locales

```svelte
<script>
    import { getLocale, setLocale, getLocales, localeName, resetLocale } from 'svelte-whisper/svelte';
</script>

<select
    value={getLocale()}
    onchange={async event => {
        const select = event.currentTarget;
        // Not true: this switch did not happen (the download failed, or a newer one overtook it). Show the active language.
        if (!await setLocale(select.value)) select.value = getLocale();
    }}
>
    {#each getLocales() as id}
        <option value={id}>{localeName(id)}</option>
    {/each}
</select>

<button onclick={resetLocale}>Use my browser's language</button>
```

When every language is bundled, or a failed download is handled elsewhere, the picker is one line: `<select bind:value={getLocale, setLocale}>` (a function binding, Svelte 5.9 or newer). In a [legacy component](#legacy-components), read the locale as `$locale` in either form.

- `getLocale()` is the active locale, and is reactive. `setLocale(id)` switches.
- Switching downloads the dictionary if needed and only then changes the text. The promise resolves `true` once active, `false` if the download failed, and `undefined` if a newer switch overtook this one: `if (await setLocale(id) === false)` is where to say that a language could not be loaded.
- `localeName('ja')` returns `日本語`: every language is listed under its own name, with no translation keys to maintain. `localeName('ja', 'en')` returns `Japanese`. Names are cased as labels: `localeName('es')` is `Español`, where the platform gives `español`. Names without case, such as `日本語`, Georgian names, and names whose first word carries its own capital, such as `isiZulu`, are left as they are. For a name inside a sentence, pass `true` as the third argument to get the platform's name unchanged: `localeName('es', 'es', true)` is `español`.
- `loadLocale(id)` downloads a locale without switching, for example on hover.
- A locale id is a language tag, as the browser writes it: `pt-BR` and `zh-Hant`, not `pt_BR`. Plural rules, names, formatting and detection all come from the id.
- `<html lang>` and `dir` are kept in step. Direction comes from the script the browser associates with the locale, so Arabic, Hebrew, Persian, Urdu and the rest are `rtl` without a list of languages.

### How the starting locale is chosen

`init()` tries these in order and uses the first that loads:

1. The choice stored under `persistKey`.
2. The browser's languages (`navigator.languages`), matched against your locales by language and script: an exact id first (`pt-BR`), then the same region, then a locale without a region (`en-GB` → `en`), then any region (`en-GB` → `en-US`). The browser fills in what a tag implies, so `zh-TW` finds `zh-Hant` before `zh-Hans`, with nothing to configure. Each language is tried whole before the next one in the list, because nobody lists every variant of what they read: with no `zh-Hant`, a `zh-TW, en` reader gets `zh-Hans`, not English. That reaches across scripts only where readers do (Simplified and Traditional Chinese, Latin and Cyrillic), never to a script they cannot read (Punjabi in Arabic letters and in Gurmukhi), and never to another language. `no` and `nb` are the same Norwegian.
3. `initial`.
4. `fallback`.

Only an explicit `setLocale()` is stored. A detected locale is not, so a user who changes their browser language gets the new one. `resetLocale()` forgets the stored choice and chooses again.

## Missing keys

A key that is missing from the active locale is reported once per locale, even when the fallback provides text for it.

```js
await init({
    fallback: 'en',
    onMissing: ({ locale, key }) => fetch('/missing', { method: 'POST', body: `${locale}:${key}` }),
});
```

Without `onMissing`, each one is logged with `console.warn`. Pass `warn: false` for silence, or `warn: true` to keep the warnings alongside your handler.

### Dev overlay

In Vite's dev server a small badge appears when keys are missing. Open it to see them grouped by locale as you move through the app. Click a key to copy it, or use **Copy JSON** to get a skeleton of every missing key, ready to paste into a locale file.

![The dev overlay listing missing keys](docs/assets/dev-overlay.png)

The overlay is a separate chunk that is requested only in Vite's dev mode, and it stays out of the way of browser automation. Vite leaves it out of production builds. Another bundler may emit the chunk, which is then never requested; one that writes a single file needs [one setting](#install) to leave it out. Turn it off with `devOverlay: false`.

To check every key without clicking through the app, use [`svelte-whisper check`](#locale-tools-and-agent-skills).

## Typed keys

Tell the library about your source dictionary once, and keys autocomplete and are type-checked. There is no generated code and no runtime cost.

```ts
// src/whisper.d.ts
import type en from './locales/en.json';

declare module 'svelte-whisper' {
    interface Register {
        dictionary: typeof en;
    }
}
```

```ts
t('nav.home');   // ok
t('nav.hmoe');   // type error
```

This needs `"resolveJsonModule": true`. Valid keys are the paths that hold a message: strings, plural groups and the items of lists. For a key built at runtime, cast it: `` t(`skills.${id}` as WhisperKey) ``.

The dictionary is registered on the core, `'svelte-whisper'`, whichever entry you import from: one registration types `t` in the core and in every adapter.

## Without Svelte

The core is plain JavaScript with no imports. It knows messages, locales, loaders, plurals and `Intl`, and nothing about a framework, the page, storage or the browser's languages. An app creates an instance and decides those things itself:

```js
// src/i18n.js
import { createWhisper } from 'svelte-whisper';
import { browser } from 'svelte-whisper/browser';

export const whisper = createWhisper();
export const { t } = whisper;

whisper.registerLoader(import.meta.glob('./locales/*.json'));

// Optional: the stored choice, then the browser's language, then the fallback; and <html lang> and dir.
export const language = browser(whisper, { persistKey: 'my-app-locale' });
await language.init({ fallback: 'en' });
```

```js
import { whisper, t, language } from './i18n.js';

function render() {
    title.textContent = t('greeting', { name: 'Ada' });
    picker.value = language.getChoice() ?? 'auto';
}

render();
whisper.subscribe(render);   // after every change of the locale or of a dictionary in use

picker.onchange = () => picker.value === 'auto' ? language.resetLocale() : language.setLocale(picker.value);
```

`browser()` is 0.8 kB with the `matchLocale` and `localeDir` it uses, and only in the bundle of an app that imports it. It is what the Svelte entry does for a Svelte app: `language.setLocale` remembers a choice once it is the active locale, `resetLocale` forgets it, and storage that is blocked or missing is no error. An app that decides these things differently (a language from the URL, a choice kept on a server, an embedded editor told its language by its host) leaves it out and calls `whisper.init({ initial })` itself.

An instance has the functions this page describes for Svelte, with the same behaviour: `init`, `addDictionary`, `registerLoader`, `loadLocale`, `setLocale`, `getLocale`, `getLocales` and `t`. They are plain functions, so take them off the instance once (`const { t } = whisper`) and call sites read `t('key')`, which is also what the [locale tools](#locale-tools-and-agent-skills) look for. What the Svelte entry does for a standalone app is yours to do, in a line or two each:

| The Svelte entry | With the core |
|---|---|
| Follows the locale in markup | `whisper.subscribe(render)`, or an [adapter](#frameworks) |
| Detects the browser's language | `browser()`, or `matchLocale(navigator.languages, whisper.getLocales())` passed as `initial` |
| Remembers the choice (`persistKey`) | `browser()`, or store it after `setLocale` resolves `true` and pass it first in `initial` |
| Sets `<html lang>` and `dir` | `browser()`, or set them where you render, on your own element, with `localeDir(id)` |
| `formatNumber(n)` in the active locale | `formatNumber(n, options, whisper.getLocale())` |
| Fetches `locales/<id>.json` when nothing is registered | `` whisper.registerLoader(id => fetch(`/locales/${id}.json`).then(r => r.json())) `` |
| Dev overlay | `onMissing`, and `whisper.missing` lists what was reported |

`initial` takes one locale or a list in order of preference; empty entries are skipped and the first that loads wins, then `fallback`. `subscribe(run)` calls `run` after each change, not at once, and returns the function that stops that subscription. A subscriber added while a change is being told waits for the next one, and one that throws is logged and does not keep the change from the others. There is nothing to dispose of: an instance that is no longer referenced is garbage, including a download still on its way.

### Embedding

Instances share nothing, so an app embedded in another one, such as an editor in a web component, has its own, and a page can hold several with different languages. The host passes its language in; the embedded app follows it and leaves the page alone:

```js
import { createWhisper, matchLocale, localeDir } from 'svelte-whisper';

export function createEditor(target, { locale }) {
    const whisper = createWhisper();
    whisper.addDictionary('en', en);
    whisper.registerLoader(import.meta.glob(['./locales/*.json', '!./locales/en.json']));
    // The host names its language its own way; the editor shows its closest catalog, or English.
    const closest = id => matchLocale([id], whisper.getLocales());

    const render = () => {
        target.lang = whisper.getLocale();          // its own element, never <html>
        target.dir = localeDir(whisper.getLocale());
        // …
    };
    const stop = whisper.subscribe(render);
    whisper.init({ initial: closest(locale) });
    render();

    return {
        setLocale: id => whisper.setLocale(closest(id) || 'en'),   // the host calls this when its language changes
        destroy: stop,
    };
}
```

The host, on any entry, forwards its language: in Svelte, `$effect(() => { editor.setLocale(getLocale()); })`. The embedded app has no picker, stores nothing and never detects; run standalone, the same code gets a picker and a stored choice from the page that mounts it. Host and editor may each bundle their own copy of the core, of different versions: all they exchange is a locale id.

An embedded app in TypeScript names its dictionary where it creates the instance, `createWhisper<typeof en>()`, and registers nothing. Its instance is a `Whisper<typeof en>`; a helper that takes any instance is generic, `<D>(whisper: Whisper<D>)`. A [registration](#typed-keys) is one per program, and it belongs to the host: an embedded app that also registered would have its keys checked against the host's dictionary wherever the two are type-checked together.

## Frameworks

Every framework uses the same core. Create the instance once, as in [Without Svelte](#without-svelte), then make your components follow it with the adapter of your framework: one import, about 0.2 kB, and no provider, because the instance is an import.

```js
// src/i18n.js: the same file for every framework below
import { createWhisper, matchLocale } from 'svelte-whisper';

export const whisper = createWhisper();

whisper.registerLoader(import.meta.glob('./locales/*.json'));
await whisper.init({ fallback: 'en', initial: matchLocale(navigator.languages, whisper.getLocales()) });
```

To have the reader's choice remembered and `<html lang>` kept in step as well, replace the last line with [`browser()`](#without-svelte): `await browser(whisper, { persistKey: 'my-app-locale' }).init({ fallback: 'en' })`.

`import.meta.glob` is Vite's. With webpack, Rspack, Next (in client components) or the Angular CLI, register one loader for every locale and name the languages yourself, because a loader cannot be asked which files exist:

```js
const locales = ['en', 'fr', 'de'];

whisper.registerLoader(id => import(`./locales/${id}.json`));
whisper.init({ fallback: 'en', initial: matchLocale(navigator.languages, locales) });
```

With `browser()`, pass the list as `locales`: `browser(whisper, { locales, persistKey })`. Build the language picker from the same list: `getLocales()` knows only the locales that have a loader of their own or are already in memory. Where top-level `await` is not available, render after `init(…).then(…)`.

To switch, call `whisper.setLocale(id)` from anywhere. Detection, the stored choice and `<html lang>` are the app's, as in [Without Svelte](#without-svelte). Open your framework:

<details>
<summary><strong>React</strong> (18.3 and 19): <code>svelte-whisper/react</code></summary>

```jsx
import { useWhisper } from 'svelte-whisper/react';
import { formatNumber } from 'svelte-whisper';
import { whisper } from './i18n.js';

function Cart({ count, total }) {
    const { t, locale } = useWhisper(whisper);
    return (
        <p lang={locale}>
            {t('cart.items', { count })}: {formatNumber(total, { style: 'currency', currency: 'EUR' }, locale)}
            <button onClick={() => whisper.setLocale('fr')}>Français</button>
        </p>
    );
}
```

The component re-renders when the locale or a dictionary changes. `t` is a new function after each change and the same one otherwise, so `useMemo`, `useEffect`, `memo` and the React Compiler follow it as a dependency.

</details>

<details>
<summary><strong>Preact</strong> (10.4 and newer, and 11): <code>svelte-whisper/preact</code></summary>

```jsx
import { useWhisper } from 'svelte-whisper/preact';
import { whisper } from './i18n.js';

function Cart({ count }) {
    const { t, locale } = useWhisper(whisper);
    return (
        <p lang={locale}>
            {t('cart.items', { count })}
            <button onClick={() => whisper.setLocale('fr')}>Français</button>
        </p>
    );
}
```

The same hook as React's, written with `preact/hooks` alone, so an app that does not use `preact/compat` does not start shipping it. An app that aliases `react` to `preact/compat` may use `svelte-whisper/react` instead; both are tested.

</details>

<details>
<summary><strong>Vue</strong> (3.2 and newer): <code>svelte-whisper/vue</code></summary>

```vue
<script setup>
import { useWhisper } from 'svelte-whisper/vue';
import { whisper } from './i18n.js';

const { t, locale } = useWhisper(whisper);   // locale is a ref
</script>

<template>
    <p :lang="locale">{{ t('cart.items', { count: 3 }) }}</p>
    <button @click="whisper.setLocale('fr')">Français</button>
</template>
```

`t(key, vars)` is reactive wherever it is called: templates, computeds, watchers and effects. Call `useWhisper` in `setup`, where it ends with the component, or once in a module (`export const { t, locale } = useWhisper(whisper)`) for the whole app.

</details>

<details>
<summary><strong>Solid</strong> (1.9 and 2): <code>svelte-whisper/solid</code></summary>

```jsx
import { useWhisper } from 'svelte-whisper/solid';
import { whisper } from './i18n.js';

function Cart(props) {
    const { t, locale } = useWhisper(whisper);   // locale is an accessor
    return (
        <p lang={locale()}>
            {t('cart.items', { count: props.count })}
            <button onClick={() => whisper.setLocale('fr')}>Français</button>
        </p>
    );
}
```

`t(key, vars)` is reactive wherever it is called: JSX, memos and effects. Call `useWhisper` in a component, where it ends with the component, or once in a module for the whole app.

</details>

<details>
<summary><strong>Svelte</strong> (5): <code>svelte-whisper/svelte</code></summary>

```svelte
<script>
    import { t, setLocale } from 'svelte-whisper/svelte';
</script>

<p>{t('cart.items', { count: 3 })}</p>
<button onclick={() => setLocale('fr')}>Français</button>
```

The Svelte entry is more than an adapter: it is the whole API of a standalone app, with detection, the stored choice, `<html lang>` and a dev overlay, and it needs no `i18n.js`. Start at [Quick start](#quick-start); most of this page describes it.

</details>

<details>
<summary><strong>Lit</strong> (2 and 3): <code>svelte-whisper/lit</code></summary>

```js
import { LitElement, html } from 'lit';
import { WhisperController } from 'svelte-whisper/lit';
import { whisper } from './i18n.js';

class ShopCart extends LitElement {
    i18n = new WhisperController(this, whisper);

    render() {
        return html`
            <p lang=${this.i18n.locale}>${this.i18n.t('cart.items', { count: 3 })}</p>
            <button @click=${() => whisper.setLocale('fr')}>Français</button>
        `;
    }
}
customElements.define('shop-cart', ShopCart);
```

A reactive controller: the element renders again when the locale or a dictionary changes, for as long as it is connected, and catches up when it comes back. The adapter imports nothing, so it works with any element that hosts reactive controllers. A custom element without Lit needs no adapter: `whisper.subscribe(render)` in `connectedCallback`, and call what it returns in `disconnectedCallback`.

</details>

<details>
<summary><strong>Angular</strong> (17 and newer): <code>svelte-whisper/angular</code></summary>

```ts
import { Component } from '@angular/core';
import { useWhisper } from 'svelte-whisper/angular';
import { whisper } from './i18n';

@Component({
    selector: 'shop-cart',
    standalone: true,   // the default since Angular 19
    template: `
        <p [lang]="i18n.locale()">{{ i18n.t('cart.items', { count: 3 }) }}</p>
        <button (click)="whisper.setLocale('fr')">Français</button>
    `,
})
export class ShopCart {
    readonly whisper = whisper;
    readonly i18n = useWhisper(whisper);   // locale is a signal
}
```

`t(key, vars)` reads a signal, so templates, `computed` and `effect` follow it, in `OnPush` components too, and without zone.js where Angular can run without it (18 and newer). An `effect` of yours may call `whisper.setLocale`. Call `useWhisper` where `inject()` works (a field initializer or a constructor) and it ends with its owner, or once in a module for the whole app. The Angular CLI has no `import.meta.glob`: register each file instead, `whisper.registerLoader('fr', () => import('./locales/fr.json'))`, and start the app when the first language is there, `whisper.init({ … }).then(() => bootstrapApplication(App))`.

</details>

<details>
<summary><strong>No framework</strong>: <code>svelte-whisper</code></summary>

```js
import { whisper } from './i18n.js';

function render() {
    document.documentElement.lang = whisper.getLocale();
    title.textContent = whisper.t('greeting', { name: 'Ada' });
}

render();
whisper.subscribe(render);   // after every change of the locale or of a dictionary in use
```

See [Without Svelte](#without-svelte) for the rest, and [Embedding](#embedding) for an app that lives inside another one.

</details>

Alpine needs no adapter, only [a few lines once per app](#alpine). There is no adapter for Stencil (its components are custom elements: subscribe as above) or for Qwik (an instance lives in memory, which a resumable app cannot serialize).

## API

The Svelte entry: fourteen functions and the `locale` store, all named exports of `svelte-whisper/svelte` (`t` and the three formatters are also stores of themselves). [The core](#the-core) follows.

```js
// Setup, once, before mounting
registerLoader(import.meta.glob('./locales/*.json'));   // lazy: one chunk per file
registerLoader('fr', () => import('./fr.json'));        // or one locale at a time
addDictionary('en', en);                                // or already in memory, with no loader for 'en'
await init({ fallback: 'en', persistKey: 'locale' });

// Translate and format: reactive in markup, $derived and $effect
t('greeting', { name: 'Ada' });                         // 'Hello Ada!'
t('cart.items', { count: 3 });                          // '3 items'
formatNumber(1234.5);                                   // '1,234.5'
formatPercent(0.256);                                   // '26%'
formatDate(new Date(2026, 2, 5), { dateStyle: 'long' }); // 'March 5, 2026'

// Locale
getLocale();                                            // 'en'
await setLocale('fr');                                  // true once active
await loadLocale('ja');                                 // preload without switching
await resetLocale();                                    // forget the stored choice, follow the browser
getLocales();                                           // ['en', 'fr', 'ja']
detectLocale();                                         // best match for the browser, or ''
localeName('ja');                                       // '日本語'
localeName('es');                                       // 'Español', cased as a label
localeName('es', 'es', true);                           // 'español', as the platform names it
```

### Setup

| | |
|---|---|
| `init(options?)` | Choose the starting locale and load it. Returns a promise. Until the file arrives, a fallback that is already in memory is the active locale. |
| `registerLoader(id, loader)` | Register an async function that returns a dictionary, or the module of one (`() => import('./fr.json')`). It runs once, on first use, and again only if it failed. |
| `registerLoader(globRecord)` | Register every entry of an `import.meta.glob` result. The file name is the locale id. |
| `registerLoader(loader)` | Register one async function for every locale that has neither a loader of its own nor a dictionary, so a language you bundle is never requested. It is given the locale id. |
| `addDictionary(id, dict)` | Add translations that are already in memory. Merges with what is there, and stays on top of whatever the locale's loader delivers. Without a loader of its own, this alone makes the locale usable, so the loader for every locale is not asked for it: add to such a locale after `loadLocale(id)`. |

`init` options:

| Option | Default | |
|---|---|---|
| `fallback` | `'en'` | Locale used for keys missing from the active one. |
| `initial` | | Starting locale when nothing is stored or detected. |
| `persistKey` | | `localStorage` key for the user's explicit choice. |
| `detect` | `true` | Start in the browser's language when you have it. `false` turns it off. |
| `onMissing` | | `({ locale, key }) => void`, once per missing key and locale. |
| `warn` | `true` | `console.warn` on missing keys. Defaults to `false` when `onMissing` is set. |
| `devOverlay` | `true` | The missing-key overlay in Vite dev mode. |

### Locale

| | |
|---|---|
| `getLocale()` | The active locale id. Reactive. |
| `locale` | The same as a store, for [legacy components](#legacy-components): `$locale`, `bind:value={$locale}`. |
| `setLocale(id)` | Switch, loading first if needed, and remember the choice. Resolves `true`, `false` if the load failed, or `undefined` if a newer call replaced this one. |
| `loadLocale(id)` | Load without switching. Resolves `true` or `false`. |
| `resetLocale()` | Forget the stored choice and choose again as `init` did. |
| `getLocales()` | Every id that has a loader or a dictionary. |
| `detectLocale()` | The locale that best matches the browser's languages, or `''`. |
| `localeName(id, displayLocale?, inSentence?)` | A language's name, in its own language by default. A name that starts in lowercase gets a capital, as a label, except Georgian and a first word with its own capital (`isiZulu`); `inSentence` returns the platform's name unchanged. |

### Translation and formatting

| | |
|---|---|
| `t(key, vars?)` | Translate. Reactive. Also a store of itself: `$t(key, vars?)` in legacy components. |
| `formatNumber(value, options?, locale?)` | `Intl.NumberFormat`. Reactive unless `locale` is given. |
| `formatPercent(value, precision?, locale?)` | `0.256` → `26%`. `precision` is the maximum number of decimals. Reactive unless `locale` is given. |
| `formatDate(value, options?, locale?)` | `Intl.DateTimeFormat`. Takes a `Date` or a timestamp. Reactive unless `locale` is given. |

"Reactive" means that markup, `$derived` and `$effect` calling the function run again after a locale or dictionary change. A [legacy component](#legacy-components) does not track function calls, so there put `$` in front: each of these four is also a store of itself.

### The core

Named exports of `svelte-whisper`. Nothing here touches the page, storage or the network.

| | |
|---|---|
| `createWhisper()` | A new instance: its own dictionaries, loaders, locale and subscribers. |
| `whisper.init(options?)` | Set the options, then choose the starting locale: `initial`, in order, then `fallback`. Options: `fallback`, `initial` (an id or a list of them), `onMissing`, `warn`. |
| `whisper.addDictionary`, `registerLoader`, `loadLocale`, `setLocale`, `getLocale`, `getLocales`, `t` | As above, for this instance. Not reactive by themselves, and `setLocale` stores nothing. |
| `whisper.has(key)` | Whether `t(key)` has a message to give, in the active locale or the fallback: for a key that comes from data. Reports nothing as missing and fetches nothing. |
| `whisper.subscribe(run)` | Call `run()` after every change of the locale or of a dictionary in use. Returns the function that stops it. |
| `whisper.missing` | The missing keys reported so far: `{ fr: Set { 'nav.home' } }`. Delete a locale to have its keys reported again. |
| `formatNumber(value, options?, locale?)`, `formatPercent(value, precision?, locale?)`, `formatDate(value, options?, locale?)` | The cached `Intl` formatters as plain functions: pass the locale, or get the platform's own. |
| `intl(type, options?, locale?)` | Any other `Intl` object from the same cache, built once and reused: `intl('ListFormat', { type: 'conjunction' }, locale).format(names)`, `intl('RelativeTimeFormat', { numeric: 'auto' }, locale)`, `intl('PluralRules', { type: 'ordinal' }, locale).select(place)`. In Svelte, pass `getLocale()` and the call is reactive. |
| `localeName(id, displayLocale?, inSentence?)` | As above. The Svelte entry exports the same function. |
| `matchLocale(languages, locales)` | The id in `locales` that best fits a list of preferred languages, or `''`. What `detectLocale()` does with `navigator.languages`. |
| `localeDir(id)` | `'rtl'` or `'ltr'`, from the locale's script. |

`browser(whisper, { persistKey?, locales?, root? })`, the one export of `svelte-whisper/browser`, returns `{ init, setLocale, resetLocale, getChoice, detectLocale }`, which behave as the Svelte entry's do; `getChoice()` is the locale the reader chose, on this visit or an earlier one, and `undefined` while the app follows the browser: what a picker with an "Automatic" entry marks as selected. `locales` names what can be detected when the instance cannot list its locales itself; `root` is the element that gets `lang` and `dir`, `<html>` by default and `null` for none.

`useWhisper(whisper)`, the one export of `svelte-whisper/react`, `/preact`, `/vue`, `/solid` and `/angular`, returns `{ t, locale }`: `locale` is a string in React and Preact, a ref in Vue, an accessor in Solid and a signal in Angular. `svelte-whisper/lit` exports `WhisperController`: `new WhisperController(element, whisper)` has `t` and `locale`, a string.

## Recipes

### Bundle the main language

With every language lazy, the app waits for one small extra request before it renders. To avoid it, put your main language in the bundle and keep the others lazy:

```js
import en from './locales/en.json';

addDictionary('en', en);
registerLoader(import.meta.glob(['./locales/*.json', '!./locales/en.json']));
await init({ fallback: 'en' });
```

The trade is download size: every user now receives the main language, including those who read another one.

### Do not wait for a slow language file

While the chosen language downloads, a main language that is in the bundle is already the active locale: `getLocale()` returns it and `t()` reads it. So the app does not have to wait for the file. Give it a moment, then open in the main language; the text switches when the file arrives:

```js
await Promise.race([init({ fallback: 'en' }), new Promise(done => setTimeout(done, 1500))]);
mount(App, { target: document.getElementById('app') });
```

On a normal connection the file wins the race and the first paint is in the user's language, as before.

### Load part of a language later

A language is one file, and usually that is right: a few hundred messages are a few kilobytes. When one part of the app is large and rarely opened, give its messages files of their own and add them when the part opens. `addDictionary` merges into the language that is there:

```js
// src/i18n-part.js: one part, in the fallback language and the active one
export function part(whisper, files, { fallback = 'en', setLocale = whisper.setLocale } = {}) {
    const have = new Set();
    let used = false;
    // The language itself first: words added to a language that is not there yet would stand in for it.
    const add = async id => {
        if (have.has(id) || !files[id] || !await whisper.loadLocale(id)) return;
        const words = await files[id]();
        have.add(id);
        whisper.addDictionary(id, words.default ?? words);
    };
    return {
        load: () => (used = true, Promise.all([add(fallback), add(whisper.getLocale())])),
        // In place of setLocale: the part's words arrive with the language, so nothing shows in the fallback first.
        setLocale: async id => { if (used) await add(id).catch(console.error); return setLocale(id); },
    };
}
```

```js
const reports = part(whisper, import.meta.glob('./locales/reports/*.json', { import: 'default' }));

openReports.onclick = async () => { await reports.load(); showReports(); };
picker.onchange = () => reports.setLocale(picker.value);
```

Keep the part's keys under a name of their own (`reports.title`), so the two files never hold the same key. The part follows the switches made through its own `setLocale`: when the app switches with `browser()`, pass that one, `part(whisper, files, { setLocale: language.setLocale })`, and after a `resetLocale()` call `load()` again. With the Svelte entry, pass `{ getLocale, loadLocale, setLocale, addDictionary }` in place of the instance. `svelte-whisper check` reads one folder of locale files at a time: run it once per folder.

### Rich text

Dictionaries are part of your code, so it is safe to keep markup in them and render it with `{@html}`:

```json
{ "terms": "I accept the <a href=\"/terms\">terms</a>." }
```

```svelte
<p>{@html t('terms')}</p>
```

Escape any user-supplied value before interpolating it into such a string.

### Whole sentences only

Do not assemble a sentence from translated pieces. `t('your') + ' ' + t('cart')` cannot be translated correctly, because word order, agreement and particles differ between languages. Give each sentence its own key and use placeholders for the parts that vary.

### Apps with a service worker

PWA plugins precache every build chunk by default, locale chunks included. That is the right setup for most apps, and it needs no configuration: the page still requests only the language in use, the worker fetches the others in the background on install, and every language works offline.

An app with many languages can keep them out of the precache and cache each one on first use instead. That saves the downloads and costs offline coverage: a first visit is not cached at all, because its language loads before the worker controls the page. Bundle the fallback language if you do this. The [`whisper-setup` skill](skills/whisper-setup/SKILL.md#7-apps-with-a-service-worker) has the `vite-plugin-pwa` configuration and the trade-offs.

### Tests

Test through your Svelte-aware runner, set up as under [Install](#install). In the setup, call `addDictionary` with a small dictionary and `await init({ detect: false, devOverlay: false })`; `setLocale` is then synchronous.

### Alpine

Alpine has no adapter, because it is set up once per app and not once per component. Register two magics before Alpine starts, and every expression that uses them follows the locale and the dictionaries:

```js
import Alpine from 'alpinejs';
import { whisper } from './i18n.js';

// One reactive number that changes with the instance: reading it is what makes an expression follow.
const changes = Alpine.reactive({ count: 0 });
whisper.subscribe(() => { changes.count++; });

Alpine.magic('t', () => (key, vars) => changes.count < 0 ? '' : whisper.t(key, vars));
Alpine.magic('locale', () => changes.count < 0 ? '' : whisper.getLocale());
Alpine.start();
```

```html
<main x-data>
    <h1 x-text="$t('hello')" :lang="$locale"></h1>
    <p x-text="$t('items', { count: 2 })"></p>
    <button @click="whisper.setLocale('fr')">Français</button>
</main>
```

`whisper` in the button is a global of your own (`window.whisper = whisper`); a method on an `Alpine.data` component does the same without one. `test/recipes.test.js` runs this recipe as written against Alpine.

## Locale tools and agent skills

A zero-dependency command line tool ships with the package. It never touches your bundle.

```bash
npx svelte-whisper check --usage src   # missing, extra, unused and undefined keys, placeholder mismatches
npx svelte-whisper diff --since v1.4.0 # source strings added or reworded since a commit
npx svelte-whisper apply fr new.json   # merge translations, drop stale keys, keep source order
npx svelte-whisper sync                # tidy every locale without translating
```

`check` exits with an error when a locale is out of step with the source, or when `--usage` finds code using a key that does not exist, so it works as a CI gate. The scan reads your code as text: it checks every key written as a string straight inside `t(` or `$t(`, also as a method (`whisper.t(`), in comments too, and takes `` t(`nav.${id}`) `` as using everything under `nav.`. A key passed in a variable is not checked.

`check` finds the locale folder itself, or reads it from `package.json`:

```json
{ "svelte-whisper": { "locales": "src/locales", "source": "en" } }
```

Only files named like a language tag (`fr.json`, `pt-BR.json`) are treated as locales. Fixed terms that must never be retranslated go in `glossary/<locale>.json` beside the locale files, in the same shape. `apply` and `sync` write them over anything else, and `check` fails if one is changed.

### Agent skills

The [`skills/`](skills) folder teaches coding agents (Claude Code, Codex, Cursor and others that read the Agent Skills format) to do the routine work with these tools:

| Skill | Use it to |
|---|---|
| [`whisper-setup`](skills/whisper-setup/SKILL.md) | Add svelte-whisper to an app, or move hard-coded text into locale files. |
| [`whisper-translate`](skills/whisper-translate/SKILL.md) | Translate new and changed strings, or add a language, without retranslating everything. |
| [`whisper-audit`](skills/whisper-audit/SKILL.md) | Find missing, unused and broken translations. |

Install them into a project with:

```bash
npx skills add Shilo/svelte-whisper
```

Project-specific guidance (tone, brand names, notes per language) belongs in a `TRANSLATING.md` file in your locale folder; the translate skill reads it.

## Editor

A companion editor lets translators work on the JSON files in a grid, in the browser, and send their changes as a pull request. It runs entirely client-side and talks to GitHub directly.

**[Open the editor](https://shilo.github.io/svelte-whisper/)** · [About and self-hosting](editor/README.md)

## Size and speed

Measured with `npm run size` (the Svelte entry compiled as an app's Svelte plugin would, everything minified with esbuild, the framework's own runtime not counted):

| Imports | Minified | Gzip | Brotli |
|---|---|---|---|
| Core: `createWhisper` | 2.7 kB | 1.4 kB | 1.3 kB |
| Core, every export | 3.8 kB | 1.9 kB | 1.8 kB |
| Typical Svelte app: `init`, `t`, `getLocale`, `setLocale`, `registerLoader`, core included | 4.4 kB | 2.2 kB | 2.0 kB |
| Svelte, every export, core included | 5.3 kB | 2.5 kB | 2.3 kB |
| An adapter (React, Preact, Vue, Solid, Lit or Angular), on top of the core | 0.3 kB | 0.2 kB | 0.2 kB |
| `browser()`, with the `matchLocale` and `localeDir` it uses | 1.4 kB | 0.8 kB | 0.7 kB |

The core imports nothing. The Svelte entry imports the core and, in dev mode, its own overlay; the other adapters import only their framework. A size budget for every entry is enforced in CI, along with what each entry may load: the core no framework, an adapter no other adapter.

Measured with `npm run bench` (Node 25, one core of a desktop CPU, a 600-message dictionary):

| Operation | Core | Svelte |
|---|---|---|
| Key lookup | 7–11 ns | 11–15 ns |
| Missing key | 29 ns | 30 ns |
| Interpolation, two placeholders | 160 ns | 165 ns |
| Plural | 405 ns | 405 ns |
| `formatNumber` | 350 ns | 355 ns |

Dictionaries are flattened once when they are added, which is why nesting depth does not matter.

## How it compares

Svelte Whisper is deliberately small: a runtime library with no compiler, no message-format parser and no server integration. Each language is one JSON file that is downloaded when it is first used, so an app in fifty languages ships one of them to each reader, and adding a language adds no code. That is the right trade for a client-side app, and the wrong one for some others.

| | Build step | Loads a language on demand | What the app ships, gzip |
|---|---|---|---|
| **svelte-whisper 3.0** | None | Built in | 1.4 kB, plus 0.2 kB for an adapter; 2.2 kB for Svelte |
| [i18next](https://www.i18next.com) 27.2 with react-i18next 18.0 | None | With a backend plugin | 18.6 kB |
| [react-intl](https://formatjs.github.io) 12.2 | None | Yours to write | 15.1 kB |
| [vue-i18n](https://vue-i18n.intlify.dev) 11.4 | None | Yours to write | 21.6 kB |
| [svelte-i18n](https://github.com/kaisermann/svelte-i18n) 4.0 | None | Built in | 15.3 kB |
| [Transloco](https://jsverse.gitbook.io/transloco) 8.4 | None | Built in | 7.5 kB |
| [ngx-translate](https://ngx-translate.org) 18.1 | None | Built in | 8.4 kB |
| [Lingui](https://lingui.dev) 6.12 | Catalogs are compiled | Built in | 4.5 kB |
| [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) 3.5 | Compiler | No: every language is in the build | Depends on the messages you use |
| [typesafe-i18n](https://github.com/codingcommons/typesafe-i18n) 5.27 | Generator | Built in | 1.3 kB plus generated code |
| [@lit/localize](https://lit.dev/docs/localization/overview/) 0.12 | CLI generates the locale modules | Built in | 1.5 kB |
| [@nanostores/i18n](https://github.com/nanostores/i18n) 1.3 | None | Built in, per component | 1.9 kB with nanostores, plus a binding |
| [@solid-primitives/i18n](https://primitives.solidjs.community/package/i18n) 3.0 | None | Yours to write | 0.5 kB |
| [rosetta](https://github.com/lukeed/rosetta) 1.1 | None | Yours to write | 0.3 kB |

Sizes of the other libraries were measured in December 2026 the way `npm run size` measures this one: the imports a small app needs, bundled and minified with esbuild, the framework's own runtime not counted.

The large libraries give more for their size, listed below. The small ones are as small or smaller, and leave more to the app: rosetta and @solid-primitives/i18n have no loading, no plural rules and (rosetta) no reactivity. @nanostores/i18n is the nearest in spirit; it needs the nanostores state library, declares its messages in code with the main language in the bundle, and can load translations per component, which Svelte Whisper cannot.

Choose something else when you need:

- **Server-side rendering or localised routes**: Next, Nuxt, SvelteKit, Angular SSR, React Server Components. An instance holds one locale and the quick starts read `navigator`, which suits a page in a browser and not a server answering many readers. i18next, vue-i18n and Paraglide are built for per-request locales.
- **ICU MessageFormat**, with `select`, gender, ordinals or nested plurals inside one message. react-intl, svelte-i18n, Lingui and i18next support it. Svelte Whisper has plural objects and placeholders, nothing more.
- **Thousands of messages, loaded per route.** A language is one file, downloaded whole, and [a part of it loaded later](#load-part-of-a-language-later) is yours to wire. i18next splits a language into namespaces, and Paraglide ships only the messages a page uses.
- **A translation ecosystem.** i18next has plugins, extraction tools and hosted services. Svelte Whisper has a CLI that checks locale files, and an editor.
- **Placeholders checked by the compiler.** Keys are typed here; the values a message needs are checked by `svelte-whisper check`, not at the call site. Paraglide and typesafe-i18n type both.

## Used by

- [PixelDoll](https://pixeldoll.app): dresses up 2D game characters with swappable, pixel-perfect equipment layers. Svelte, ten languages.
- [Pixiful](https://pixiful.app): a minimalist pixel-art editor that embeds in any web app as a web component. The core alone, with no framework.
- [Run! Goddess Backpack Planner](https://rgbp.app): plan and share Backpack Tech builds for Run! Goddess. Svelte.

Using it in your app? Open a pull request to add it here.

## Changes from 2.x

Version 3 moves the Svelte API, unchanged, from `svelte-whisper` to `svelte-whisper/svelte`: replace the import path and a Svelte app is done. The package root is now the framework-free core. The typed-keys registration stays on `'svelte-whisper'`. The [changelog](CHANGELOG.md) has the details, and what version 2 replaced from 1.x.

## License

[MIT](LICENSE)
