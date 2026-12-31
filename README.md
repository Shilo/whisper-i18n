<h1 align="center">
  <a href="https://shilo.github.io/whisper-i18n/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="editor/public/brand/stacked.svg">
      <img src="editor/public/brand/stacked-light.svg" width="288" alt="Whisper i18n">
    </picture>
  </a>
</h1>

**More languages, not more weight.** An i18n library with a 1.4 kB gzipped core, for single-page apps in React, Vue, Angular, Svelte, Preact, Solid, Lit or plain JavaScript. Each language is one small file, downloaded when someone first reads it.

**[Website and live demo](https://shilo.github.io/whisper-i18n/)** · [npm](https://www.npmjs.com/package/whisper-i18n) · [Quick start](#quick-start) · [Frameworks](#frameworks) · [Editor](https://shilo.github.io/whisper-i18n/editor/) · [Brand assets](docs/brand.md)

Use it with any framework or none: the API is a handful of functions. React, Preact, Vue, Solid, Lit and Angular components follow the core through an adapter of about 0.2 kB; Svelte has an entry of its own, about **2.3 kB** with the core, with detection, persistence and a dev overlay built in.

It is for apps that render in the browser. There is no build step and no server integration: see [When to use it, and when not](#when-to-use-it-and-when-not).

```js
// src/i18n.js
import { createWhisper } from 'whisper-i18n';
import { browser } from 'whisper-i18n/browser';

export const whisper = createWhisper();
export const { t } = whisper;

whisper.registerLoader(import.meta.glob('./locales/*.json'));
export const language = browser(whisper, { persistKey: 'my-app-locale' });
await language.init({ fallback: 'en' });   // the stored choice, else the browser's language, else the fallback

t('greeting', { name: 'Ada' });   // 'Hello Ada!', in the active language
t('cart.items', { count: 3 });    // '3 items'
language.setLocale('fr');         // switch, and remember the choice
```

In a component, the adapter of your framework makes it follow the locale: `const { t } = useWhisper(whisper)` in React, Preact, Vue, Solid and Angular, `new WhisperController(this, whisper)` in Lit, and in Svelte `t` is imported from `whisper-i18n/svelte`. See [Frameworks](#frameworks).

- **Small.** 1.4 kB gzipped for the core, 0.2 kB more for an adapter, 2.3 kB for a typical Svelte app. No dependencies. No extra build plugin, no code generation.
- **Lazy.** Each language is its own chunk, downloaded when it is first needed. Users never pay for a language they do not read.
- **Complete enough.** Interpolation, plurals, number, date and percent formatting, browser language detection, persistence, fallbacks, typed keys, and tooling for missing translations.
- **Fast.** A lookup is one property read, about 7 ns; in Svelte one signal read more, about 11 ns. See [Size and speed](#size-and-speed).
- **Yours to place.** The core reads nothing from the page, the browser or storage, and every instance is independent, so an editor embedded in another app keeps its own language. See [Embedding](#embedding).
- **Open to volunteers.** One link lets your users correct a translation in the browser and send it to you as a pull request, with nothing for you to set up. See [Editor](#editor).

| Import | For | Supports | Gzipped |
|---|---|---|---|
| `whisper-i18n` | The core: plain JavaScript for any app, with or without a framework. See [Quick start](#quick-start). | Browsers since 2022 (Chrome 93, Firefox 92, Safari 15.4), Node 18 | 1.4 kB |
| `whisper-i18n/browser` | Optional, for any of the entries below except Svelte, which has it built in: detects the reader's language, remembers their choice, keeps `<html lang>` in step. See [Quick start](#quick-start). | The same | 0.8 kB, `matchLocale` and `localeDir` included |
| `whisper-i18n/react` | `useWhisper`, which makes components follow the core. | React 18.3 and 19 | 0.2 kB on top of the core |
| `whisper-i18n/preact` | The same hook, on `preact/hooks` alone. | Preact 10.4 and newer, and 11 | 0.2 kB on top of the core |
| `whisper-i18n/vue` | The same function for Vue. | Vue 3.2 and newer | 0.2 kB on top of the core |
| `whisper-i18n/solid` | The same function for Solid. | Solid 1.9 and 2 | 0.2 kB on top of the core |
| `whisper-i18n/svelte` | Svelte single-page apps: one built-in instance whose functions are reactive in markup, with detection, persistence, `<html lang>` and a dev overlay. See [Svelte](#svelte). | Svelte 5 | 2.3 kB, core included |
| `whisper-i18n/lit` | `WhisperController`, a reactive controller for elements. | Lit 2 and 3 | 0.2 kB on top of the core |
| `whisper-i18n/angular` | `useWhisper`, with signals. | Angular 17 and newer | 0.2 kB on top of the core |

The adapters are listed by how much each framework is downloaded from npm. [Frameworks](#frameworks) has a quick start for each, and Alpine gets [a recipe](#alpine) instead of an adapter.

[![The homepage: a list of languages where each downloaded file is drawn at its real size next to the library, and a bar chart comparing i18n libraries on the same scale](docs/assets/demo-light.png)](https://shilo.github.io/whisper-i18n/)

**[Try the live demo](https://shilo.github.io/whisper-i18n/)**, or read its source in [`example/`](example): the project's homepage, a Svelte app that shows the recommended setup for one. Whisper i18n is built for client-side apps: a Vite single-page app or a PWA.

## When to use it, and when not

Whisper i18n puts a web app that runs in the browser into several languages, with as little code as that takes. None of its features is unique. What is uncommon is having these four together:

- **Small**: 1.4 kB, where most popular runtime libraries are 7 to 25 kB.
- **No build step**: no compiler, no generated files.
- **Languages load on demand**: built in, one file for each.
- **Any framework**: the same functions, locale files and tools in seven of them, or in none.

Each popular library in [the comparison](#how-it-compares) gives up at least one of the four, most of them to offer more than this one does. That is the trade: if you need something from the second list below, their extra weight is worth it.

**The closest alternatives:** [@nanostores/i18n](https://github.com/nanostores/i18n) is the most like this one: small, no build step, loaded on demand, for several frameworks. [i18next](https://www.i18next.com) is the one to take if you want something popular and mature that works with any framework.

### Good for

- **Single-page apps and PWAs with some hundreds of messages.** The smaller the app, the more of its download an i18n library is.
- **Apps in many languages.** Each reader downloads the one they read, so the twentieth language costs the other readers nothing.
- **Widgets, editors and web components inside someone else's page.** The library's weight is the host's to carry, and every instance keeps its own language. See [Embedding](#embedding).
- **Pages in plain JavaScript**, and **several apps in different frameworks** that should all be translated the same way.
- **Open-source apps in languages their author does not speak.** Such translations are often made by a machine, and the people who notice the mistakes are the users. With a "Help translate" link they correct them in the [editor](#editor), and you get a pull request to review.
- **Projects translated by coding agents.** The [locale tools](#locale-tools-and-agent-skills) list what is missing and what went out of date when its source text changed.

### Not for

| You need | Use instead |
|---|---|
| Server-side rendering, server components or localised routes: Next, Nuxt, SvelteKit, Angular SSR. An instance holds one locale, which suits a page in a browser and not a server answering many readers | next-intl, i18next, vue-i18n, Paraglide |
| Components inside a translated sentence, such as a router link. A message here is text, or [HTML that you escape yourself](#rich-text) | react-i18next, react-intl, next-intl, vue-i18n, Lingui, Paraglide |
| ICU MessageFormat: `select`, gender, ordinals such as "2nd", nested plurals | react-intl, next-intl, Lingui, svelte-i18n, i18next with a plugin, or Paraglide with a syntax of its own |
| Thousands of messages, split by route. Here that is [a recipe](#load-part-of-a-language-later) | i18next namespaces, or Paraglide, which ships only the messages a page uses |
| A regional file with only its differences: `fr-CA`, then `fr`, then English. There is one fallback language here | i18next, vue-i18n |
| The compiler to check the values a message needs, not only its key. Here [the CLI](#locale-tools-and-agent-skills) checks them | Paraglide, typesafe-i18n |
| Plugins, a hosted translation service, a large community, years of production use | i18next |

### How much the size matters

Less than a chart suggests, in some apps. This library is about 17 kB smaller than i18next with its React binding: on a 10 Mbit/s connection that is roughly 14 ms of download, on a slow 400 kbit/s one a third of a second. It counts in a small app, in a widget and on slow phones; next to 500 kB of application code it does not. Lookup speed is no reason to switch either: a screen holds a few hundred messages, and no library here makes a reader wait for them.

**If i18next or another library already works in your app, keep it.** This one is young, and most of the apps [it is used in](#used-by) are its author's.

## Contents

- [When to use it, and when not](#when-to-use-it-and-when-not)
- [Install](#install)
- [Quick start](#quick-start)
- [Translating](#translating)
- [Formatting](#formatting)
- [Locales](#locales)
- [Missing keys](#missing-keys)
- [Typed keys](#typed-keys)
- [Embedding](#embedding)
- [Frameworks](#frameworks): [React](#react), [Preact](#preact), [Vue](#vue), [Solid](#solid), [Svelte](#svelte), [Lit](#lit), [Angular](#angular), [no framework](#no-framework)
- [API](#api)
- [Recipes](#recipes)
- [Locale tools and agent skills](#locale-tools-and-agent-skills): [keeping translations in step](#keeping-translations-in-step)
- [Editor](#editor)
- [Size and speed](#size-and-speed)
- [How it compares](#how-it-compares)
- [Used by](#used-by)

## Install

```bash
npm install whisper-i18n
```

Installing it installs no framework: each entry uses the one your app already has, and declares it as an optional peer (React 18.3 or 19, Preact 10.4 or newer, Vue 3.2 or newer, Solid 1.9 or 2, Svelte 5, Angular 17 or newer; the Lit entry imports nothing). The Svelte entry is compiled by your app's Svelte plugin; [Build tools](#build-tools) has the notes for it.

### With a coding agent

The package carries its own instructions for coding agents, so setting up an app, its languages included, is one prompt. Paste it into Claude Code, Codex, Cursor or another agent, with your own list of languages:

```text
Add Whisper i18n to this app. Run `npm install whisper-i18n`, then read
node_modules/whisper-i18n/skills/whisper-setup/SKILL.md and follow it to the end.
Languages: English (source), Spanish, Simplified Chinese, Brazilian Portuguese, Japanese,
German, French, Korean, Turkish, Indonesian.
```

The agent installs the library for the app's framework, moves the app's text into `en.json`, translates it, and leaves the project set up so that a later change of `en.json` is translated with two commands: see [Keeping translations in step](#keeping-translations-in-step). If the app's text is still changing every day, add "Translations may lag behind until a release" and the everyday check will not fail on them.

## Quick start

Put one JSON file per language in `src/locales/`. The file name is the locale id. This is `en.json`:

```json
{
    "greeting": "Hello {name}!",
    "nav": { "home": "Home", "settings": "Settings" },
    "cart": {
        "items": { "0": "Your cart is empty", "one": "{count} item", "other": "{count} items" }
    }
}
```

And `fr.json`, with the same keys:

```json
{
    "greeting": "Bonjour {name} !",
    "nav": { "home": "Accueil", "settings": "Paramètres" },
    "cart": {
        "items": { "0": "Panier vide", "one": "{count} article", "other": "{count} articles" }
    }
}
```

Then create one instance for the app, in a file of its own, and initialise it before the app renders. This file is the same in every framework except Svelte, whose entry [has it built in](#svelte):

```js
// src/i18n.js
import { createWhisper } from 'whisper-i18n';
import { browser } from 'whisper-i18n/browser';

export const whisper = createWhisper();
export const { t } = whisper;

whisper.registerLoader(import.meta.glob('./locales/*.json'));

// Optional: the stored choice, then the browser's language, then the fallback; and <html lang> and dir.
export const language = browser(whisper, { persistKey: 'my-app-locale' });
await language.init({ fallback: 'en' });
```

`import.meta.glob` makes every locale a separate chunk. `init` picks the starting locale and waits for its dictionary, so the first paint is already in that language. If your build target has no top-level `await`, as with the default target of Vite 5 and 6 or an Angular app with zone.js, render after `init(…).then(…)`.

The core is plain JavaScript with no imports. It knows messages, locales, loaders, plurals and `Intl`, and nothing about a framework, the page, storage or the browser's languages. An instance has `init`, `addDictionary`, `registerLoader`, `loadLocale`, `setLocale`, `getLocale`, `getLocales`, `t`, `has` and `subscribe`. They are plain functions, so take them off the instance once (`const { t } = whisper`) and call sites read `t('key')`, which is also what the [locale tools](#locale-tools-and-agent-skills) look for.

Now make your components follow the instance with the adapter of your framework: see [Frameworks](#frameworks). Without a framework, render again when it changes:

```html
<h1 id="title"></h1>
<select id="picker" aria-label="Language">
    <option value="auto">Automatic</option>
    <option value="en">English</option>
    <option value="fr">Français</option>
</select>
```

```js
import { whisper, t, language } from './i18n.js';

const title = document.getElementById('title');
const picker = document.getElementById('picker');

function render() {
    title.textContent = t('greeting', { name: 'Ada' });
    picker.value = language.getChoice() ?? 'auto';
}

render();
whisper.subscribe(render);   // after every change of the locale or of a dictionary in use

picker.onchange = () => picker.value === 'auto' ? language.resetLocale() : language.setLocale(picker.value);
```

`browser()` is 0.8 kB with the `matchLocale` and `localeDir` it uses, and only in the bundle of an app that imports it. It is what the Svelte entry does for a Svelte app: `language.setLocale` remembers a choice once it is the active locale, `resetLocale` forgets it, and storage that is blocked or missing is no error. An app that decides these things differently (a language from the URL, a choice kept on a server, an embedded editor told its language by its host) leaves it out and calls `whisper.init({ initial })` itself, for example with the browser's language:

```js
import { createWhisper, matchLocale } from 'whisper-i18n';

export const whisper = createWhisper();

whisper.registerLoader(import.meta.glob('./locales/*.json'));
await whisper.init({ fallback: 'en', initial: matchLocale(navigator.languages, whisper.getLocales()) });
```

`initial` takes one locale or a list in order of preference; empty entries are skipped and the first that loads wins, then `fallback`. `subscribe(run)` calls `run` after each change, not at once, and returns the function that stops that subscription. A subscriber added while a change is being told waits for the next one, and one that throws is logged and does not keep the change from the others. There is nothing to dispose of: an instance that is no longer referenced is garbage, including a download still on its way.

### Without Vite

`import.meta.glob` is Vite's. With webpack, Rspack, Next (in client components) or the Angular CLI, register one loader for every locale and name the languages yourself, because a loader cannot be asked which files exist:

```js
const locales = ['en', 'fr', 'de'];

whisper.registerLoader(id => import(`./locales/${id}.json`));
whisper.init({ fallback: 'en', initial: matchLocale(navigator.languages, locales) });
```

With `browser()`, pass the list as `locales`: `browser(whisper, { locales, persistKey })`. Build the language picker from the same list: `getLocales()` knows only the locales that have a loader of their own or are already in memory.

### What the core leaves to the app

The core does nothing to the page by itself. Each of these is a line or two, or `browser()`, and the Svelte entry does them all for a Svelte app:

| | With the core | In the Svelte entry |
|---|---|---|
| Follows the locale in markup | `whisper.subscribe(render)`, or an [adapter](#frameworks) | Built in: `t()` and the formatters are reactive |
| Detects the browser's language | `browser()`, or `matchLocale(navigator.languages, whisper.getLocales())` passed as `initial` | Built in |
| Remembers the choice | `browser()`, or store it after `setLocale` resolves `true` and pass it first in `initial` | `persistKey` |
| Sets `<html lang>` and `dir` | `browser()`, or set them where you render, on your own element, with `localeDir(id)` | Built in |
| Formats in the active locale | `formatNumber(n, options, whisper.getLocale())` | `formatNumber(n)` |
| Fetches `locales/<id>.json` when nothing is registered | `` whisper.registerLoader(id => fetch(`/locales/${id}.json`).then(r => r.json())) `` | [Built in](#without-any-setup) |
| Shows missing keys while you work | `onMissing`, and `whisper.missing` lists what was reported | The [dev overlay](#dev-overlay) |

## Translating

`t(key, vars?)` is the whole translation API, and it works the same in every entry:

```js
t('nav.home');                     // 'Home'
t('greeting', { name: 'Ada' });    // 'Hello Ada!'
```

`t()` returns the text in the active locale at the moment it is called. A component follows the locale through the adapter of its framework, which renders it again when the locale or a dictionary changes; without one, call `t()` again from `whisper.subscribe`. In the Svelte entry `t()` is [reactive by itself](#svelte).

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

```js
t('items', { count });
```

An exact number (`"0"`) wins, then the category the browser's `Intl.PluralRules` gives for the language the text is in (the fallback's rules when the text comes from the fallback), then `other`. Each language uses the categories it needs: Japanese needs only `other`, Russian needs `one`, `few`, `many` and `other`. Every plural group must have an `other` form, which is also what `t('items')` returns when no count is given. `count` must be a number: a string such as the value of an input selects `other`, so pass `Number(value)`. `{count}` is inserted as it was passed; to show `1,234 items`, pass a copy formatted with [`formatNumber`](#formatting) as well, `t('items', { count, n })`, and write `{n} items`.

**Always a string.** `t()` returns text and nothing else. A number or boolean in the JSON comes back as text, and items of a list are addressed by index: `t('rules.0')`. A key that points at a group or a list is not a message, so it comes back as the key, like any other missing key.

`whisper.has(key)` tells whether `t(key)` has a message to give, for a key that comes from data; see [API](#api).

## Formatting

Thin wrappers over `Intl`. Formatter objects are cached, so a call builds nothing after the first.

```js
import { formatNumber, formatPercent, formatDate } from 'whisper-i18n';

const locale = whisper.getLocale();

formatNumber(1234567.5, {}, locale);                                 // 1,234,567.5 · 1.234.567,5
formatNumber(42, { style: 'currency', currency: 'EUR' }, locale);    // €42.00 · 42,00 €
formatNumber(1500000, { notation: 'compact' }, locale);              // 1.5M · 150万
formatPercent(0.256, 0, locale);                                     // 26% · 26 %
formatPercent(0.256, 1, locale);                                     // 25.6% · 25,6 %
formatDate(new Date(2026, 2, 5), { dateStyle: 'long' }, locale);     // March 5, 2026 · 5 mars 2026
```

`formatNumber` and `formatDate` take any [`Intl.NumberFormat`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#options) or [`Intl.DateTimeFormat`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#options) option. In the core they are plain functions of their arguments: pass the locale last, or get the platform's own. For anything else `Intl` offers, `intl(type, options, locale)` gives it from the same cache.

The Svelte entry exports the same three bound to the active locale: leave the locale out, `formatNumber(1234567.5)`, and markup that calls them updates when the locale changes, exactly like `t()`. A locale passed as the last argument formats in that locale instead.

## Locales

A language picker, in plain JavaScript:

```js
import { localeName } from 'whisper-i18n';
import { whisper } from './i18n.js';

picker.replaceChildren(...whisper.getLocales().map(id => new Option(localeName(id), id)));
picker.value = whisper.getLocale();
picker.onchange = async () => {
    // Not true: this switch did not happen (the download failed, or a newer one overtook it). Show the active language.
    if (!await whisper.setLocale(picker.value)) picker.value = whisper.getLocale();
};
```

With `browser()`, switch through `language.setLocale` instead, so the choice is remembered, and offer `language.resetLocale()` as "Use my browser's language". The Svelte version of this picker is under [Svelte](#a-language-picker).

- `getLocale()` is the active locale. `setLocale(id)` switches.
- Switching downloads the dictionary if needed and only then changes the text. The promise resolves `true` once active, `false` if the download failed, and `undefined` if a newer switch overtook this one: `if (await setLocale(id) === false)` is where to say that a language could not be loaded.
- `localeName('ja')` returns `日本語`: every language is listed under its own name, with no translation keys to maintain. `localeName('ja', 'en')` returns `Japanese`. Names are cased as labels: `localeName('es')` is `Español`, where the platform gives `español`. Names without case, such as `日本語`, Georgian names, and names whose first word carries its own capital, such as `isiZulu`, are left as they are. For a name inside a sentence, pass `true` as the third argument to get the platform's name unchanged: `localeName('es', 'es', true)` is `español`.
- `loadLocale(id)` downloads a locale without switching, for example on hover.
- A locale id is a language tag, as the browser writes it: `pt-BR` and `zh-Hant`, not `pt_BR`. Plural rules, names, formatting and detection all come from the id.
- `browser()` and the Svelte entry keep `<html lang>` and `dir` in step; with the core alone, `localeDir(id)` gives the direction. Direction comes from the script the browser associates with the locale, so Arabic, Hebrew, Persian, Urdu and the rest are `rtl` without a list of languages.

### How the starting locale is chosen

`init()` of `browser()` and of the Svelte entry tries these in order and uses the first that loads:

1. The choice stored under `persistKey`.
2. The browser's languages (`navigator.languages`), matched against your locales by language and script: an exact id first (`pt-BR`), then the same region, then a locale without a region (`en-GB` → `en`), then any region (`en-GB` → `en-US`). The browser fills in what a tag implies, so `zh-TW` finds `zh-Hant` before `zh-Hans`, with nothing to configure. Each language is tried whole before the next one in the list, because nobody lists every variant of what they read: with no `zh-Hant`, a `zh-TW, en` reader gets `zh-Hans`, not English. That reaches across scripts only where readers do (Simplified and Traditional Chinese, Latin and Cyrillic), never to a script they cannot read (Punjabi in Arabic letters and in Gurmukhi), and never to another language. `no` and `nb` are the same Norwegian.
3. `initial`.
4. `fallback`.

Only an explicit `setLocale()` is stored. A detected locale is not, so a user who changes their browser language gets the new one. `resetLocale()` forgets the stored choice and chooses again.

The core's own `whisper.init()` tries only the `initial` you give it, in order, then `fallback`; `matchLocale(languages, locales)` is the matching of step 2, for an app that detects by itself.

## Missing keys

A key that is missing from the active locale is reported once per locale, even when the fallback provides text for it.

```js
await whisper.init({
    fallback: 'en',
    onMissing: ({ locale, key }) => fetch('/missing', { method: 'POST', body: `${locale}:${key}` }),
});
```

Without `onMissing`, each one is logged with `console.warn`. Pass `warn: false` for silence, or `warn: true` to keep the warnings alongside your handler. `whisper.missing` lists what has been reported so far, by locale. A Svelte app also gets the [dev overlay](#dev-overlay) in Vite's dev server.

To check every key without clicking through the app, use [`whisper-i18n check`](#locale-tools-and-agent-skills).

## Typed keys

Tell the library about your source dictionary once, and keys autocomplete and are type-checked. There is no generated code and no runtime cost.

```ts
// src/whisper.d.ts
import type en from './locales/en.json';

declare module 'whisper-i18n' {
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

The dictionary is registered on the core, `'whisper-i18n'`, whichever entry you import from: one registration types `t` in the core and in every adapter.

## Embedding

Instances share nothing, so an app embedded in another one, such as an editor in a web component, has its own, and a page can hold several with different languages. The host passes its language in; the embedded app follows it and leaves the page alone:

```js
import { createWhisper, matchLocale, localeDir } from 'whisper-i18n';
import en from './locales/en.json';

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

The host, on any entry, forwards its language: with the core, `whisper.subscribe(() => editor.setLocale(whisper.getLocale()))`; in Svelte, `$effect(() => { editor.setLocale(getLocale()); })`. The embedded app has no picker, stores nothing and never detects; run standalone, the same code gets a picker and a stored choice from the page that mounts it. Host and editor may each bundle their own copy of the core, of different versions: all they exchange is a locale id.

An embedded app in TypeScript names its dictionary where it creates the instance, `createWhisper<typeof en>()`, and registers nothing. Its instance is a `Whisper<typeof en>`; a helper that takes any instance is generic, `<D>(whisper: Whisper<D>)`. A [registration](#typed-keys) is one per program, and it belongs to the host: an embedded app that also registered would have its keys checked against the host's dictionary wherever the two are type-checked together.

## Frameworks

Every framework uses the same core. Create the instance once, as in [Quick start](#quick-start), then make your components follow it with the adapter of your framework: one import, about 0.2 kB, and no provider, because the instance is an import. To switch, call `language.setLocale(id)` from anywhere, which remembers the choice, or `whisper.setLocale(id)` without `browser()`. Svelte is the exception: its entry holds the instance itself.

### React

React 18.3 and 19: `whisper-i18n/react`.

```jsx
import { useWhisper } from 'whisper-i18n/react';
import { formatNumber } from 'whisper-i18n';
import { whisper, language } from './i18n.js';

export function Cart({ count, total }) {
    const { t, locale } = useWhisper(whisper);
    return (
        <p lang={locale}>
            {t('cart.items', { count })}: {formatNumber(total, { style: 'currency', currency: 'EUR' }, locale)}
            <button onClick={() => language.setLocale('fr')}>Français</button>
        </p>
    );
}
```

The component re-renders when the locale or a dictionary changes. `t` is a new function after each change and the same one otherwise, so `useMemo`, `useEffect`, `memo` and the React Compiler follow it as a dependency.

### Preact

Preact 10.4 and newer, and 11: `whisper-i18n/preact`.

```jsx
import { useWhisper } from 'whisper-i18n/preact';
import { whisper, language } from './i18n.js';

export function Cart({ count }) {
    const { t, locale } = useWhisper(whisper);
    return (
        <p lang={locale}>
            {t('cart.items', { count })}
            <button onClick={() => language.setLocale('fr')}>Français</button>
        </p>
    );
}
```

The same hook as React's, written with `preact/hooks` alone, so an app that does not use `preact/compat` does not start shipping it. An app that aliases `react` to `preact/compat` may use `whisper-i18n/react` instead; both are tested.

### Vue

Vue 3.2 and newer: `whisper-i18n/vue`.

```vue
<script setup>
import { useWhisper } from 'whisper-i18n/vue';
import { whisper, language } from './i18n.js';

const { t, locale } = useWhisper(whisper);   // locale is a ref
</script>

<template>
    <p :lang="locale">{{ t('cart.items', { count: 3 }) }}</p>
    <button @click="language.setLocale('fr')">Français</button>
</template>
```

`t(key, vars)` is reactive wherever it is called: templates, computeds, watchers and effects. Call `useWhisper` in `setup`, where it ends with the component, or once in a module (`export const { t, locale } = useWhisper(whisper)`) for the whole app.

### Solid

Solid 1.9 and 2: `whisper-i18n/solid`.

```jsx
import { useWhisper } from 'whisper-i18n/solid';
import { whisper, language } from './i18n.js';

export function Cart(props) {
    const { t, locale } = useWhisper(whisper);   // locale is an accessor
    return (
        <p lang={locale()}>
            {t('cart.items', { count: props.count })}
            <button onClick={() => language.setLocale('fr')}>Français</button>
        </p>
    );
}
```

`t(key, vars)` is reactive wherever it is called: JSX, memos and effects. Call `useWhisper` in a component, where it ends with the component, or once in a module for the whole app.

### Svelte

Svelte 5: `whisper-i18n/svelte`.

```svelte
<script>
    import { t, setLocale } from 'whisper-i18n/svelte';
</script>

<h1>{t('greeting', { name: 'Ada' })}</h1>
<p>{t('cart.items', { count: 3 })}</p>

<button onclick={() => setLocale('fr')}>Français</button>
```

The Svelte entry is more than an adapter: it holds one instance of the core and is the whole API of a standalone app, with detection, the stored choice, `<html lang>` and a dev overlay built in, so a Svelte app needs no `i18n.js` and no `browser()`. Its functions are the instance's, with the same behaviour, imported directly: `t`, `getLocale`, `setLocale`, `loadLocale`, `getLocales`, `addDictionary`, `registerLoader` and `init`, plus `resetLocale`, `getChoice`, `detectLocale`, `has`, `localeName`, the `locale` store and the formatters bound to the active locale. The [API](#the-svelte-entry) lists them.

#### Set up a Svelte app

Register the files and initialise before mounting the app:

```js
// src/main.js
import { mount } from 'svelte';
import { init, registerLoader } from 'whisper-i18n/svelte';
import App from './App.svelte';

registerLoader(import.meta.glob('./locales/*.json'));
await init({ fallback: 'en', persistKey: 'my-app-locale' });

mount(App, { target: document.getElementById('app') });
```

`import.meta.glob` makes every locale a separate chunk. `init` picks the starting locale [as `browser()` does](#how-the-starting-locale-is-chosen) and waits for its dictionary, so the first paint is already in that language. If your build target has no top-level `await`, as with the default target of Vite 5 and 6, write `init({ … }).then(() => mount(…))`.

#### Without any setup

If you register nothing, locales are fetched from your public folder: `setLocale('en')` requests `locales/en.json`. This is handy for prototypes. The fetched files are not hashed or bundled, so prefer loaders for production. Nothing tells the library which languages exist, so `getLocales()` lists only what has been loaded, and the browser's language is detected only among the ids you pass as `init({ locales: ['en', 'fr', 'ja'] })`. The same goes for one loader for every locale.

#### Reactivity

`t()` is reactive in the Svelte sense: markup, `$derived` and `$effect` that call it run again when the locale or a dictionary changes. The same holds when the call is inside a helper in a plain `.js` or `.ts` module, such as a toast or a formatter of your own. `getLocale()` and the formatters are reactive in the same way.

```svelte
<script>
    import { t } from 'whisper-i18n/svelte';

    const title = $derived(t('nav.settings').toUpperCase());
</script>

<h1>{t('nav.home')}</h1>
<h2>{title}</h2>
<button onclick={() => alert(t('greeting', { name: 'Ada' }))}>…</button>
```

```svelte
<script>
    import { formatNumber, formatPercent, formatDate } from 'whisper-i18n/svelte';
</script>

{formatNumber(1234567.5)}                                        <!-- 1,234,567.5 · 1.234.567,5 -->
{formatNumber(42, { style: 'currency', currency: 'EUR' })}       <!-- €42.00 · 42,00 € -->
{formatPercent(0.256)}                                           <!-- 26% · 26 % -->
{formatDate(new Date(2026, 2, 5), { dateStyle: 'long' })}        <!-- March 5, 2026 · 5 mars 2026 -->
```

#### A language picker

```svelte
<script>
    import { getLocale, setLocale, getLocales, localeName, resetLocale } from 'whisper-i18n/svelte';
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

`getChoice()` is the language the user chose, on this visit or an earlier one, and `undefined` while the app follows the browser. A picker with an "Automatic" entry marks it as selected: `value={getChoice() ?? 'auto'}`, with `resetLocale()` for `'auto'`.

When every language is bundled, or a failed download is handled elsewhere, the picker is one line: `<select bind:value={getLocale, setLocale}>` (a function binding, Svelte 5.9 or newer). In a [legacy component](#legacy-components), read the locale as `$locale` in either form.

#### Legacy components

In a component, write `{t('key')}`. If the component is in Svelte's legacy mode (it still uses `export let` or `$:`, or runes are switched off for it), put a `$` in front: `{$t('key')}`, `{$formatNumber(n)}`, `{$locale}`. The `$` forms work in every component, so when in doubt, use them. In `.js` and `.ts` files, call the plain functions.

| Your app | You write | You change |
|---|---|---|
| Runes | `t('key')`, `getLocale()`, `formatNumber(n)` | Nothing |
| Legacy (`export let`, `$:`) | `$t('key')`, `$locale`, `$formatNumber(n)` | Nothing: runes can stay off |
| Mixed | The `$` forms in legacy components, either form in runes components | Nothing |

Svelte 5 compiles a component in its legacy mode when it still uses `export let`, `$:`, `$$props` or `$$restProps`, or when runes are switched off for it (`runes: false`). There it follows **stores only**, so the rule is one sentence: in a legacy component, put `$` in front of `t`, `locale`, `getChoice`, `has` and the formatters. `t`, `getChoice`, `has`, `formatNumber`, `formatPercent` and `formatDate` are stores of themselves, and `locale` is a store of the active locale.

```svelte
<script>
    import { t, locale, formatNumber } from 'whisper-i18n/svelte';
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
| The user's choice, a key's presence | `getChoice()`, `has(key)` | `$getChoice()`, `$has(key)` |

A plain call such as `{t('key')}` is not followed reliably in a legacy component: depending on the Svelte version, it can keep the old language until one of its own arguments changes. Write `$t`. The `$` forms work in every component, so an app that mixes both kinds can use them everywhere and convert at its own pace. Plain `.js` and `.ts` modules always use the functions, and only the library's own exports have a `$` form, so a helper of your own stays a plain call: a helper that a legacy component calls from its markup must be handed `$t` or `$locale` as an argument, `{label(item, $t)}`.

`bind:value={$locale}` leaves the control on the chosen language when its download fails. Where that can happen, use the [picker above](#a-language-picker) with `value={$locale}`.

#### Dev overlay

In Vite's dev server a small badge appears when keys are missing. Open it to see them grouped by locale as you move through the app. Click a key to copy it, or use **Copy JSON** to get a skeleton of every missing key, ready to paste into a locale file.

![The dev overlay listing missing keys](docs/assets/dev-overlay.png)

The overlay is a separate chunk that is requested only in Vite's dev mode, and it stays out of the way of browser automation. Vite leaves it out of production builds. Another bundler may emit the chunk, which is then never requested; one that writes a single file needs [one setting](#build-tools) to leave it out. Turn it off with `devOverlay: false`.

#### Build tools

The Svelte entry requires Svelte 5, any 5.x release; Svelte 4 is not supported. It is one runes module, `svelte/index.svelte.js`, which your app's Svelte plugin compiles like any other, whatever your own `runes` setting is. Because it is compiled with your app, it cannot be imported from plain Node without Svelte; the core, `whisper-i18n`, can.

- Vite (5 to 8) with `@sveltejs/vite-plugin-svelte`, and Rollup with `rollup-plugin-svelte` need nothing else.
- esbuild with `esbuild-svelte`, or any build that puts everything in one file (Rollup's `inlineDynamicImports`, an IIFE): add `define: { 'import.meta.env.DEV': 'false' }` to production builds. Without it the [dev overlay](#dev-overlay) never runs but is bundled, about 4.7 kB gzip.
- webpack: the `svelte-loader` rule must also match `.svelte.js` files, as for any runes module: `test: /\.svelte(\.js)?$/`.
- Vitest component tests need `resolve: { conditions: ['browser'] }`, as for any Svelte 5 component test.

### Lit

Lit 2 and 3: `whisper-i18n/lit`.

```js
import { LitElement, html } from 'lit';
import { WhisperController } from 'whisper-i18n/lit';
import { whisper, language } from './i18n.js';

class ShopCart extends LitElement {
    i18n = new WhisperController(this, whisper);

    render() {
        return html`
            <p lang=${this.i18n.locale}>${this.i18n.t('cart.items', { count: 3 })}</p>
            <button @click=${() => language.setLocale('fr')}>Français</button>
        `;
    }
}
customElements.define('shop-cart', ShopCart);
```

A reactive controller: the element renders again when the locale or a dictionary changes, for as long as it is connected, and catches up when it comes back. The adapter imports nothing, so it works with any element that hosts reactive controllers. A custom element without Lit needs no adapter: `whisper.subscribe(render)` in `connectedCallback`, and call what it returns in `disconnectedCallback`.

### Angular

Angular 17 and newer: `whisper-i18n/angular`.

```ts
import { Component } from '@angular/core';
import { useWhisper } from 'whisper-i18n/angular';
import { whisper, language } from './i18n';

@Component({
    selector: 'shop-cart',
    standalone: true,   // the default since Angular 19
    template: `
        <p [lang]="i18n.locale()">{{ i18n.t('cart.items', { count: 3 }) }}</p>
        <button (click)="language.setLocale('fr')">Français</button>
    `,
})
export class ShopCart {
    readonly language = language;
    readonly i18n = useWhisper(whisper);   // locale is a signal
}
```

`t(key, vars)` reads a signal, so templates, `computed` and `effect` follow it, in `OnPush` components too, and without zone.js where Angular can run without it (18 and newer). An `effect` of yours may call `setLocale`. Call `useWhisper` where `inject()` works (a field initializer or a constructor) and it ends with its owner, or once in a module for the whole app. The Angular CLI has no `import.meta.glob`: register each file instead, `whisper.registerLoader('fr', () => import('./locales/fr.json'))`, and start the app when the first language is there, `whisper.init({ … }).then(() => bootstrapApplication(App))`.

### No framework

The core alone: `whisper-i18n`.

```js
import { whisper } from './i18n.js';

const title = document.getElementById('title');

function render() {
    document.documentElement.lang = whisper.getLocale();
    title.textContent = whisper.t('greeting', { name: 'Ada' });
}

render();
whisper.subscribe(render);   // after every change of the locale or of a dictionary in use
```

See [Quick start](#quick-start) for the rest, and [Embedding](#embedding) for an app that lives inside another one.

Alpine needs no adapter, only [a few lines once per app](#alpine). There is no adapter for Stencil (its components are custom elements: subscribe as above) or for Qwik (an instance lives in memory, which a resumable app cannot serialize).

## API

The core first: an instance from `createWhisper()` and a few plain functions, named exports of `whisper-i18n`. Nothing in it touches the page, storage or the network. Then `browser()`, the adapters, and [the Svelte entry](#the-svelte-entry), which exports the same functions bound to one built-in instance.

```js
import { createWhisper, formatNumber, localeName, matchLocale, localeDir, intl } from 'whisper-i18n';

// Setup, once, before rendering
const whisper = createWhisper();
const { t } = whisper;
whisper.registerLoader(import.meta.glob('./locales/*.json'));   // lazy: one chunk per file
whisper.registerLoader('fr', () => import('./fr.json'));        // or one locale at a time
whisper.addDictionary('en', en);                                // or already in memory, with no loader for 'en'
await whisper.init({ fallback: 'en', initial: matchLocale(navigator.languages, whisper.getLocales()) });

// Translate and format
t('greeting', { name: 'Ada' });                                 // 'Hello Ada!'
t('cart.items', { count: 3 });                                  // '3 items'
whisper.has('nav.home');                                        // true
formatNumber(1234.5, {}, whisper.getLocale());                  // '1,234.5'

// Locale
whisper.getLocale();                                            // 'en'
await whisper.setLocale('fr');                                  // true once active
await whisper.loadLocale('ja');                                 // preload without switching
whisper.getLocales();                                           // ['en', 'fr', 'ja']
localeName('ja');                                               // '日本語'
localeName('es');                                               // 'Español', cased as a label
localeName('es', 'es', true);                                   // 'español', as the platform names it
localeDir('ar');                                                // 'rtl'
const stop = whisper.subscribe(render);                         // after every change
```

### Setup

| | |
|---|---|
| `createWhisper()` | A new instance: its own dictionaries, loaders, locale and subscribers. |
| `whisper.init(options?)` | Set the options, then choose the starting locale: `initial`, in order, then `fallback`, and load it. Returns a promise. Until the file arrives, a fallback that is already in memory is the active locale. |
| `whisper.registerLoader(id, loader)` | Register an async function that returns a dictionary, or the module of one (`() => import('./fr.json')`). It runs once, on first use, and again only if it failed. |
| `whisper.registerLoader(globRecord)` | Register every entry of an `import.meta.glob` result. The file name is the locale id. |
| `whisper.registerLoader(loader)` | Register one async function for every locale that has neither a loader of its own nor a dictionary, so a language you bundle is never requested. It is given the locale id. |
| `whisper.addDictionary(id, dict)` | Add translations that are already in memory. Merges with what is there, and stays on top of whatever the locale's loader delivers. Without a loader of its own, this alone makes the locale usable, so the loader for every locale is not asked for it: add to such a locale after `loadLocale(id)`. |

`init` options:

| Option | Default | | Where |
|---|---|---|---|
| `fallback` | `'en'` | Locale used for keys missing from the active one. | Every `init` |
| `initial` | | Starting locale when nothing is stored or detected. The core's `init` also takes a list, in order of preference. | Every `init` |
| `onMissing` | | `({ locale, key }) => void`, once per missing key and locale. | Every `init` |
| `warn` | `true` | `console.warn` on missing keys. Defaults to `false` when `onMissing` is set. | Every `init` |
| `detect` | `true` | Start in the browser's language when you have it. `false` turns it off. | `browser()` and the Svelte entry |
| `locales` | | The ids that can be detected, when they cannot be listed otherwise: one loader for every locale, or the fetch by convention. | The Svelte entry; for `browser()`, an option of `browser()` itself |
| `persistKey` | | `localStorage` key for the user's explicit choice. | The Svelte entry; for `browser()`, an option of `browser()` itself |
| `devOverlay` | `true` | The missing-key overlay in Vite dev mode. | The Svelte entry |

### Locale

| | |
|---|---|
| `whisper.getLocale()` | The active locale id. |
| `whisper.setLocale(id)` | Switch, loading first if needed. Resolves `true`, `false` if the load failed, or `undefined` if a newer call replaced this one. Stores nothing. |
| `whisper.loadLocale(id)` | Load without switching. Resolves `true` or `false`. |
| `whisper.getLocales()` | Every id that has a loader or a dictionary. |
| `whisper.subscribe(run)` | Call `run()` after every change of the locale or of a dictionary in use. Returns the function that stops it. |
| `localeName(id, displayLocale?, inSentence?)` | A language's name, in its own language by default. A name that starts in lowercase gets a capital, as a label, except Georgian and a first word with its own capital (`isiZulu`); `inSentence` returns the platform's name unchanged. |
| `matchLocale(languages, locales)` | The id in `locales` that best fits a list of preferred languages, or `''`. What detection does with `navigator.languages`. |
| `localeDir(id)` | `'rtl'` or `'ltr'`, from the locale's script. |

### Translation and formatting

| | |
|---|---|
| `whisper.t(key, vars?)` | Translate. |
| `whisper.has(key)` | Whether `t(key)` has a message to give, in the active locale or the fallback: for a key that comes from data. Reports nothing as missing and fetches nothing. |
| `whisper.missing` | The missing keys reported so far: `{ fr: Set { 'nav.home' } }`. Delete a locale to have its keys reported again. |
| `formatNumber(value, options?, locale?)` | `Intl.NumberFormat`, cached. Without a locale, the platform's own. |
| `formatPercent(value, precision?, locale?)` | `0.256` → `26%`. `precision` is the maximum number of decimals. |
| `formatDate(value, options?, locale?)` | `Intl.DateTimeFormat`. Takes a `Date` or a timestamp. |
| `intl(type, options?, locale?)` | Any other `Intl` object from the same cache, built once and reused: `intl('ListFormat', { type: 'conjunction' }, locale).format(names)`, `intl('RelativeTimeFormat', { numeric: 'auto' }, locale)`, `intl('PluralRules', { type: 'ordinal' }, locale).select(place)`. In Svelte, pass `getLocale()` and the call is reactive. |

### Browser and adapters

`browser(whisper, { persistKey?, locales?, root? })`, the one export of `whisper-i18n/browser`, returns `{ init, setLocale, resetLocale, getChoice, detectLocale }`, which behave as the Svelte entry's do; `getChoice()` is the locale the reader chose, on this visit or an earlier one, and `undefined` while the app follows the browser: what a picker with an "Automatic" entry marks as selected. `locales` names what can be detected when the instance cannot list its locales itself; `root` is the element that gets `lang` and `dir`, `<html>` by default and `null` for none.

`useWhisper(whisper)`, the one export of `whisper-i18n/react`, `/preact`, `/vue`, `/solid` and `/angular`, returns `{ t, locale }`: `locale` is a string in React and Preact, a ref in Vue, an accessor in Solid and a signal in Angular. `whisper-i18n/lit` exports `WhisperController`: `new WhisperController(element, whisper)` has `t` and `locale`, a string.

### The Svelte entry

Sixteen functions and the `locale` store, all named exports of `whisper-i18n/svelte` (`t`, `getChoice`, `has` and the three formatters are also stores of themselves). They are the functions above, bound to the entry's own instance, with these differences:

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
getChoice();                                            // 'fr', or undefined while following the browser
await resetLocale();                                    // forget the stored choice, follow the browser
getLocales();                                           // ['en', 'fr', 'ja']
detectLocale();                                         // best match for the browser, or ''
localeName('ja');                                       // '日本語'
```

| | |
|---|---|
| `init(options?)` | As the core's, with `detect`, `locales`, `persistKey` and `devOverlay`, and [the order](#how-the-starting-locale-is-chosen) of `browser()`. |
| `getLocale()` | The active locale id. Reactive. |
| `locale` | The same as a store, for [legacy components](#legacy-components): `$locale`, `bind:value={$locale}`. |
| `setLocale(id)` | Switch, loading first if needed, and remember the choice. Resolves `true`, `false` if the load failed, or `undefined` if a newer call replaced this one. |
| `resetLocale()` | Forget the stored choice and choose again as `init` did. |
| `getChoice()` | The locale the user chose, on this visit or an earlier one, once it is shown; `undefined` while the app follows the browser. Reactive. Also a store of itself. |
| `has(key)` | Whether `t(key)` has a message to give. Reactive. Also a store of itself. |
| `detectLocale()` | The locale that best matches the browser's languages, or `''`. |
| `t(key, vars?)` | Translate. Reactive. Also a store of itself: `$t(key, vars?)` in legacy components. |
| `formatNumber(value, options?, locale?)` | `Intl.NumberFormat`. Reactive unless `locale` is given. |
| `formatPercent(value, precision?, locale?)` | `0.256` → `26%`. `precision` is the maximum number of decimals. Reactive unless `locale` is given. |
| `formatDate(value, options?, locale?)` | `Intl.DateTimeFormat`. Takes a `Date` or a timestamp. Reactive unless `locale` is given. |

`addDictionary`, `registerLoader`, `loadLocale`, `getLocales` and `localeName` are the core's. "Reactive" means that markup, `$derived` and `$effect` calling the function run again after a locale or dictionary change. A [legacy component](#legacy-components) does not track function calls, so there put `$` in front: `t`, `getChoice`, `has` and the three formatters are also stores of themselves.

## Recipes

### Bundle the main language

With every language lazy, the app waits for one small extra request before it renders. To avoid it, put your main language in the bundle and keep the others lazy:

```js
import en from './locales/en.json';

whisper.addDictionary('en', en);
whisper.registerLoader(import.meta.glob(['./locales/*.json', '!./locales/en.json']));
await whisper.init({ fallback: 'en' });
```

With the Svelte entry, the same calls are imported functions: `addDictionary`, `registerLoader`, `init`. The trade is download size: every user now receives the main language, including those who read another one.

### Do not wait for a slow language file

While the chosen language downloads, a main language that is in the bundle is already the active locale: `getLocale()` returns it and `t()` reads it. So the app does not have to wait for the file. Give it a moment, then open in the main language; the text switches when the file arrives:

```js
await Promise.race([whisper.init({ fallback: 'en' }), new Promise(done => setTimeout(done, 1500))]);
render();
```

With `browser()`, race `language.init(…)`; in Svelte, race `init(…)` and then `mount(App, { target: document.getElementById('app') })`. On a normal connection the file wins the race and the first paint is in the user's language, as before.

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

Keep the part's keys under a name of their own (`reports.title`), so the two files never hold the same key. The part follows the switches made through its own `setLocale`: when the app switches with `browser()`, pass that one, `part(whisper, files, { setLocale: language.setLocale })`, and after a `resetLocale()` call `load()` again. With the Svelte entry, pass `{ getLocale, loadLocale, setLocale, addDictionary }` in place of the instance. List the part's folder in `package.json` beside the main one, and the [locale tools](#locale-tools-and-agent-skills) cover both.

### Rich text

Dictionaries are part of your code, so it is safe to keep markup in them and render it as HTML: `innerHTML` in plain JavaScript, `{@html}` in Svelte, `v-html` in Vue, `dangerouslySetInnerHTML` in React.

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

An app with many languages can keep them out of the precache and cache each one on first use instead. That saves the downloads and costs offline coverage: a first visit is not cached at all, because its language loads before the worker controls the page. Bundle the fallback language if you do this. The [`whisper-setup` skill](skills/whisper-setup/service-worker.md) has the `vite-plugin-pwa` configuration and the trade-offs.

### Tests

Create an instance per test, call `addDictionary` with a small dictionary and `await whisper.init({ warn: false })`; `setLocale` is then synchronous. With the Svelte entry, test through your Svelte-aware runner, set up as under [Build tools](#build-tools), and in the setup call `addDictionary` and `await init({ detect: false, devOverlay: false })`.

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
npx whisper-i18n todo                # what needs translating, in every locale, with the source text
npx whisper-i18n apply new.json      # merge translations for every locale: { "fr": { "nav.home": "Accueil" } }
npx whisper-i18n apply fr new.json   # or for one locale
npx whisper-i18n sync                # tidy every locale without translating
npx whisper-i18n keep nav.home       # a reworded source whose translations still fit
npx whisper-i18n check --usage src   # missing, outdated, extra, unused and undefined keys, placeholder mismatches
npx whisper-i18n diff --since v1.4.0 # source strings added or reworded since a commit
```

### Keeping translations in step

The source locale, usually `en.json`, is the only file you edit. The tools write the others:

1. Change `en.json`: add, reword, rename or remove messages.
2. `npx whisper-i18n todo` lists what now needs a translator: keys that are **missing**, and keys that are **outdated** because their source text changed after they were translated. Locales that need the same keys are listed together, so after a change that is one list for every language.
3. Translate them, by an agent with the [`whisper-translate` skill](#agent-skills) or by hand, into one file for all locales, and `npx whisper-i18n apply <file>`. It merges them, keeps every other translation, drops the keys that left the source, and writes each locale in the source's order.

What needs no translator is done without one. A key that was renamed or moved, with its text unchanged, keeps its translations, so regrouping keys costs nothing. A removed key is dropped by `sync`. A reworded source whose translations are still right, such as a corrected typo, is settled with `keep <key>`.

The tools know this from `whisper-i18n.lock`, which `apply` and `sync` keep in the locale folder: a fingerprint of the source text each key was translated from. Commit it. It is never read by the app, and a translation corrected by hand or through the [editor](#editor) is left as it is. One updated by hand after its source was reworded is still reported outdated until `npx whisper-i18n keep <key>` marks it current.

`check` exits with an error when a locale is out of step with the source, or when `--usage` finds code using a key that does not exist, so it works as a CI gate. An app whose text is still changing every day can let translations fall behind and catch up before a release: `check --draft` reports missing, outdated and extra keys without failing, and still fails on a key the code uses that no file has and on a broken placeholder. A missing key shows the fallback language meanwhile, and the lock keeps the list however often a string is reworded.

### The usage scan

 The scan reads your code as text (`.js`, `.ts`, `.jsx`, `.tsx`, `.mjs`, `.svelte`, `.vue` and `.html` files, so Angular templates too): it checks every key written as a string straight inside `t(` or `$t(`, also as a method (`whisper.t(`), in comments too, and takes `` t(`nav.${id}`) `` as using everything under `nav.`. A string that is exactly a key, such as `{ label: 'nav.home' }` in a table of data, counts as a use of it; a key passed in a variable is not checked for typos.

`check` finds the locale folder itself, or reads it from `package.json`, with the folder whose code it scans:

```json
{ "whisper-i18n": { "locales": "src/locales", "source": "en", "usage": "src" } }
```

An app with several catalogs, such as its own and its website's, or a part [loaded later](#load-part-of-a-language-later), lists them all. Every command then works on each folder, and `apply` and `keep` send each key to the folder whose source has it (a key that several folders give the same text goes to each), checking every folder before writing any, so the loop above stays two commands. A key moved from one folder to another is translated again. `--dir` picks one folder.

```json
{ "whisper-i18n": { "locales": ["src/locales", "src/locales/reports", { "dir": "site/locales", "usage": "site" }], "usage": "src" } }
```

Only files named like a language tag (`fr.json`, `pt-BR.json`) are treated as locales. `todo fr nl` lists the work of those locales only, and a locale without a file is a new language: every key is listed, and `apply` creates the file. Messages that must never be retranslated go in `glossary/<locale>.json` beside the locale files, in the same shape: each entry pins the whole message of its key. `apply` and `sync` write them over anything else, and `check` fails if one is changed. A term inside longer sentences is not enforced; list such terms in `TRANSLATING.md`.

### Agent skills

The [`skills/`](skills) folder teaches coding agents (Claude Code, Codex, Cursor and others that read the Agent Skills format) to do the routine work with these tools:

| Skill | Use it to |
|---|---|
| [`whisper-setup`](skills/whisper-setup/SKILL.md) | Add Whisper i18n to an app with its languages, or move hard-coded text into locale files. |
| [`whisper-translate`](skills/whisper-translate/SKILL.md) | Translate new and reworded strings, or add a language, without retranslating everything. |
| [`whisper-audit`](skills/whisper-audit/SKILL.md) | Find missing, outdated, unused and broken translations. |

They ship in the npm package, at `node_modules/whisper-i18n/skills/`, so an agent can be pointed at them with nothing else installed, as [the setup prompt](#with-a-coding-agent) does. To have your agent find them by itself, install them into the project:

```bash
npx skills add Shilo/whisper-i18n
```

What is particular to your app (audience and tone, names that stay unchanged, the product's own terms) belongs in a `TRANSLATING.md` file in your locale folder; the translate skill reads it, and the setup skill writes the first one. The conventions of each language, such as its form of address, plural forms and punctuation, are [in the skill](skills/whisper-translate/languages.md) and need not be repeated there.

## Editor

Most developers edit the JSON files in their own editor, or have an AI agent do it with the [locale tools](#locale-tools-and-agent-skills). The companion editor is for everyone else: an app's users, a team's translators, volunteers who would rather not touch JSON or git. They open your repository's locale folder in a grid, one row per key and one column per language, fill in what is missing, and send a pull request. No setup and no write access: a GitHub account is enough, and a fork is made for them. It runs in the browser and talks to GitHub directly, and its own interface speaks ten languages, through Whisper i18n.

Put a "Help translate" link in your README or on your app's about page, with your repository and locales folder:

```md
[Help translate](https://shilo.github.io/whisper-i18n/editor/?repo=owner/name&path=src/locales)
```

Add `&lang=fr` to show one language next to the source, and `&branch=…` for a branch other than the default.

It suits an open-source app that was translated by a machine into languages its author cannot check: whoever reads one of them can put it right, and you review their pull request like any other.

**It is not the only one.** inlang's [Fink](https://fink.inlang.com/), which inspired it, does the same for i18next, next-intl and Paraglide in a repository with a `project.inlang` folder. [Weblate](https://weblate.org) and [Crowdin](https://crowdin.com) send pull requests too, are free for open-source projects that meet their conditions, and do far more: translation memory, review steps, many file formats. You set up a project there first. This editor does one job, for JSON files on GitHub, and needs no configuration file, no registration and no server of yours.

**[Open the editor](https://shilo.github.io/whisper-i18n/editor/)** · [Try it on sample files](https://shilo.github.io/whisper-i18n/editor/?demo) · [About and self-hosting](editor/README.md)

## Size and speed

Measured with `npm run size` (the Svelte entry compiled as an app's Svelte plugin would, everything minified with esbuild, the framework's own runtime not counted):

| Imports | Minified | Gzip | Brotli |
|---|---|---|---|
| Core: `createWhisper` | 2.7 kB | 1.4 kB | 1.3 kB |
| Core, every export | 3.8 kB | 1.9 kB | 1.8 kB |
| An adapter (React, Preact, Vue, Solid, Lit or Angular), on top of the core | 0.3 kB | 0.2 kB | 0.2 kB |
| `browser()`, with the `matchLocale` and `localeDir` it uses | 1.4 kB | 0.8 kB | 0.7 kB |
| Typical Svelte app: `init`, `t`, `getLocale`, `setLocale`, `registerLoader`, core included | 4.5 kB | 2.3 kB | 2.1 kB |
| Svelte, every export, core included | 5.5 kB | 2.6 kB | 2.4 kB |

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

[When to use it, and when not](#when-to-use-it-and-when-not) says which needs lead to which library. These are the facts behind it: the widely used libraries first, then the small ones.

| | Whisper i18n | Popular runtime libraries<br>i18next, next-intl, vue-i18n, react-intl, svelte-i18n | Compiled libraries<br>Paraglide, Lingui, typesafe-i18n |
|---|---|---|---|
| Works without a build step | ✅ Yes. The checks are a CLI you may run, not a step you must | ✅ Yes | ❌ Not as intended: a compiler or generator does part of the work |
| Downloads a language when it is first shown | ✅ Built in, the fallback language too | ⚠️ Built in for some; a plugin or your own code for others | ⚠️ Varies. By default Paraglide puts every language in the build |
| What the app ships, gzip | ✅ 1.4 kB | ❌ 12 to 25 kB | ✅ 1 to 5 kB, plus generated code |
| Keys checked by TypeScript | ✅ Yes, read from your JSON: nothing to generate or keep in step | ⚠️ With extra setup, where supported | ✅ Yes, and with some the values a message needs |
| One library across frameworks | ✅ Seven adapters, and plain JavaScript | ⚠️ i18next; the others serve one framework, or mostly one | ✅ Several each |
| Finds missing, outdated, unused and mismatched translations | ✅ A CLI, and an overlay in Vite's dev mode | ⚠️ Separate tools | ⚠️ Missing ones, at compile time; the rest varies |
| Volunteers translate in the browser and send a pull request | ✅ [The editor](#editor): free, with nothing to set up in the project | ⚠️ With another tool: Fink for i18next and next-intl, or a service such as Weblate or Crowdin | ⚠️ With another tool: Fink for Paraglide, or a service |
| Server-side rendering | ❌ No | ✅ Yes | ✅ Yes |
| Components inside a translated sentence | ❌ No. HTML in the message | ✅ Most | ✅ Lingui and Paraglide |
| ICU MessageFormat: `select`, gender, nested plurals | ❌ No. Placeholders and plural forms | ⚠️ Most, i18next through a plugin | ✅ Lingui; Paraglide has the same in a syntax of its own |
| Loading part of a language per page | ⚠️ [A recipe](#load-part-of-a-language-later) | ⚠️ i18next namespaces; your own code for others | ✅ Paraglide ships only the messages a page uses |
| Plugins, hosted translation services, a community | ❌ No | ✅ Yes, i18next above all | ⚠️ Some |

| | Frameworks | Build step | Loads a language on demand | What the app ships, gzip |
|---|---|---|---|---|
| **Whisper i18n 3.1** | Seven, or none | None | Built in | 1.4 kB, plus 0.2 kB for an adapter; 2.3 kB for Svelte |
| [i18next](https://www.i18next.com) 27.2 with react-i18next 18.0 | Any, through bindings | None | With a backend plugin | 19.1 kB |
| [next-intl](https://next-intl.dev) 4.17 | Next; its core, use-intl, for React | None | Yours to write | 11.9 kB, measured as use-intl |
| [vue-i18n](https://vue-i18n.intlify.dev) 11.7 | Vue | None | Yours to write | 25.1 kB |
| [react-intl](https://formatjs.github.io) 13.0 | React; vue-intl is its sister for Vue | None | Yours to write | 15.8 kB |
| [Lingui](https://lingui.dev) 6.13 | React, Vue, Solid | Catalogs are compiled | Built in | 4.5 kB |
| [Paraglide JS](https://inlang.com/m/gerre34r/library-inlang-paraglideJs) 3.5 | Any | Compiler | No: every language is in the build. An [experimental option](https://paraglidejs.com/compiling-messages) for Vite 8 makes one build per language | Depends on the messages you use, and on the number of languages |
| [ngx-translate](https://ngx-translate.org) 18.2 | Angular | None | Built in | 8.5 kB |
| [Angular's own i18n](https://angular.dev/guide/i18n) | Angular | Compiler, one copy of the app per language | No: another language is another copy | Not measured: the text is compiled in |
| [Transloco](https://jsverse.gitbook.io/transloco) 8.4 | Angular | None | Built in | 7.6 kB |
| [svelte-i18n](https://github.com/kaisermann/svelte-i18n) 4.0 | Svelte | None | Built in | 15.3 kB |
| [typesafe-i18n](https://github.com/codingcommons/typesafe-i18n) 5.27 | React, Vue, Angular, Svelte, Solid | Generator, recommended | Built in, generated | 1.2 kB plus generated code |
| [@nanostores/i18n](https://github.com/nanostores/i18n) 2.1 | React, Preact, Vue, Svelte | None | Built in, per component | 2.0 kB with nanostores, plus a binding |
| [@lit/localize](https://lit.dev/docs/localization/overview/) 0.12 | Lit | CLI generates the locale modules | Built in | 1.5 kB |
| [@solid-primitives/i18n](https://primitives.solidjs.community/package/i18n) 3.0 | Solid | None | Yours to write | 0.5 kB |
| [rosetta](https://github.com/lukeed/rosetta) 1.1 | Any, without bindings | None | Yours to write | 0.7 kB |

Sizes of the other libraries were measured in December 2026 the way `npm run size` measures this one: the imports a small app needs, bundled and minified with esbuild, the framework's own runtime not counted. vue-i18n was measured with its legacy API and developer tools switched off.

The nearest libraries are two small ones. @nanostores/i18n needs the nanostores state library, declares its messages in code with the main language in the bundle, and can load translations per component, which Whisper i18n cannot. typesafe-i18n also checks the values a message needs, and is at its best with its generator running. rosetta and @solid-primitives/i18n are smaller than this one and leave more to the app: no loading, no plural rules and (rosetta) no reactivity.

## Used by

GitHub also lists [public repositories that depend on Whisper i18n](https://github.com/Shilo/whisper-i18n/network/dependents).

1. [Shilo's Portfolio](https://github.com/Shilo/shilo) - An interactive showcase of Shilo’s career, technical skills, and open-source tools for game and software development.<br>
   `10 languages` · `JavaScript` · `Web`
2. [XIDA Games](https://games.xida.net/) - Play your way. Free every day. Fun right away. Discover original games on your phone or computer. Jump in without an account and help shape the games you love.<br>
   `10 languages` · `TypeScript` · `PHP` · `Web (desktop and mobile)`<br>
   English, Spanish, Simplified Chinese, Brazilian Portuguese, Japanese, German, French, Korean, Turkish, Indonesian.
3. [PixelDoll](https://github.com/Shilo/PixelDoll) - Dress up your 2D game characters with pixel-perfect paper dolling. Generate swappable, frame-aligned equipment layers with PixelLab AI and export them to any game engine.<br>
   `10 languages` · `Svelte` · `Web` · `Windows` · `macOS` · `Linux`
4. [Pixiful](https://github.com/Shilo/pixiful) - Full of pixels, not tools. A high-performance, minimalistic pixel art editor for the browser: draw and animate with just the controls you need, or embed it in any web app as a web component.<br>
   `10 languages` · `TypeScript` · `Web`
5. [Pixilate](https://github.com/Shilo/pixilate) - Every pixel is a true pixel. Turn AI-generated or handmade images into real pixel art at the exact size you choose, with a clean palette and no generative AI needed.<br>
   `10 languages` · `Svelte` · `Web`
6. [SimplySay](https://github.com/Shilo/SimplySay) - Less to read, everything you need. AI agents reply in short, plain messages, with the answer first.<br>
   `10 languages` · `JavaScript` · `Web`
7. [Tocktivity](https://github.com/Shilo/tocktivity) - Make every tick and tock count. A time tracker for freelancers to run multiple timers at once, track hours by client and project, and create invoices.<br>
   `10 languages` · `Svelte` · `Web`
8. [ByteBroom](https://github.com/Shilo/ByteBroom) - Sweep away dev trash and turn wasted bytes into free space. Find, review, and remove stale AI conversations, Git branches, worktrees, processes, caches, and leftover files across your development environment.<br>
   `10 languages` · `TypeScript` · `Rust` · `Windows`
9. [WordTaxi](https://github.com/Shilo/WordTaxi) - Takes your words to any language. Read messages in your language and reply in theirs, right in the chat.<br>
   `40 languages` · `TypeScript` · `Rust` · `Windows`
10. [GetContext](https://github.com/Shilo/GetContext) - Know what your AI agents changed. A desktop Git client for AI-assisted development: review changes across repos, turn review notes into AI prompts, commit with AI in one click, and clean up stale branches and worktrees.<br>
    `10 languages` · `JavaScript` · `Windows` · `macOS` · `Linux`
11. [Colorfetti](https://github.com/Shilo/colorfetti) - Throw your pixels a palette party. Recolor images, sprites and animated GIFs with a palette from your artwork, a preset or your own, all in your browser.<br>
    `10 languages` · `Svelte` · `Web`
12. [PixelLab Pip](https://github.com/Shilo/pixellab-pip) - Meet PixelLab Pip: a tiny pup who fetches the right PixelLab workflow. Create, edit, and animate pixel art in your coding agent with this unofficial PixelLab skill.<br>
    `10 languages` · `TypeScript` · `Web`
13. [Pinertia](https://github.com/XIDA/pinertia) - A ball in motion stays in play. Open-source 3D physics engine for pinball and other fast-paced ball games: precise, lightweight, and written in TypeScript.<br>
    `10 languages` · `TypeScript` · `Web`
14. [Run! Goddess Backpack Planner](https://github.com/Shilo/rg-backpack-planner) - Plan your backpack before you spend a Tech Crystal. An unofficial build planner for the mobile game Run! Goddess: level its three Backpack Tech trees, see what they cost, compare builds, and share them by link or image.<br>
    `4 languages` · `Svelte` · `Web`

Using it in your app? Open a pull request to add it here.

## License

[MIT](LICENSE) · [Terms & privacy](https://github.com/Shilo/Shilo/blob/main/TERMS.md)
