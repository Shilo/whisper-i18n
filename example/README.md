# <img src="../editor/public/brand/icon.svg" width="32" alt=""> Whisper i18n homepage and example

The project's homepage, https://shilo.github.io/whisper-i18n/, is this app: a Svelte 5 + Vite single-page app that
uses the library for everything it says. Read `src/` as documentation too: `src/main.js` is the recommended setup for
a Svelte app. It uses the Svelte entry, `whisper-i18n/svelte`; apps in React, Preact, Vue, Solid, Lit, Angular or plain
JavaScript use the core and an adapter instead, as in the [Frameworks](../README.md#frameworks) section of the README.

![The homepage in light mode](../docs/assets/demo-light.png)

## What to look at

- **Lazy loading you can watch.** Five languages, one file each. The list at the top is the language switcher and a
  chart: a file lands beside its language at its real size, read from the Resource Timing API. Go back to a language
  and nothing is requested. Every weight on the page is drawn to that one scale.
- **Setup.** `src/main.js` registers the files and calls `init()` with a `persistKey`, so `setLocale()` remembers the
  choice. *Automatic*, in the header, calls `resetLocale()` and is selected while `getChoice()` is `undefined`.
- **Every state of a switch.** `src/lib/switcher.svelte.js` tells apart a language already in memory, a slow download, a failed
  one and one that a newer choice replaced, from what `setLocale()` returns.
- **Calls with values you can change.** Placeholders, plural forms, numbers and dates, each beside its result.
- **Fallback.** One message exists only in English. `src/lib/Calls.svelte` adds it with `addDictionary()` and it is in
  no locale file, so nobody is asked to translate it.
- **A legacy component.** `src/lib/LegacyCount.svelte` switches runes off for itself and writes `$t`.
- **`t()` outside components.** `src/words.js` translates and formats from a plain module and stays reactive.
- **A native list, styled.** The *Automatic* list in `src/lib/Head.svelte` is a plain `<select>` with
  `appearance: base-select`. A browser without it keeps its own list.
- **Typed keys.** `src/whisper.d.ts` registers `en.json`, so keys autocomplete and typos are underlined.

## Run it

```sh
npm install
npm run dev       # http://localhost:5173, with the dev overlay
npm run build     # each locale becomes its own chunk in dist/assets/locales/
npm run preview
```

The example depends on the library in the parent folder (`"whisper-i18n": "file:.."`). To deploy under a sub-path, set
`BASE_PATH`: `BASE_PATH=/whisper-i18n/ npm run build`. The Pages workflow does this, and puts the [editor](../editor)
beside it at `/editor/`; run alone, the links to the editor lead nowhere. The dev server and `npm run preview` do not
compress, so files look larger there than on the site.

After changing `src/locales/en.json`, check the other languages from the repository root:

```sh
node bin/whisper-i18n.js check --dir example/src/locales --usage example/src
```

## Source map

| File | What it does |
| --- | --- |
| `src/main.js` | The setup: `registerLoader(import.meta.glob(...))` and `init({ fallback, persistKey })`. |
| `src/locales/*.json` | One dictionary per language; the file name is the locale id. |
| `src/App.svelte` | The order of the page, its title, and the flash after a switch. |
| `src/words.js` | `t()` and `formatNumber()` in a plain JavaScript module. |
| `src/whisper.d.ts` | Typed keys through the `Register` interface. Types only. |
| `src/lib/Ledger.svelte`, `Compare.svelte` | The switcher and the comparison, drawn to scale. |
| `src/lib/switcher.svelte.js` | Calls `setLocale()` and `resetLocale()`, and keeps what came of it. |
| `src/lib/downloads.svelte.js` | Reads the size of each locale file from the browser. For this page, not needed in your app. |
| `used-by.js`, `src/env.d.ts` | Reads the apps under "Used by" from the README when the page is built, so a push that adds one there updates the page. |
| `src/lib/sizes.js`, `snippets.js` | The README's measured sizes, and its quick start as whole files to copy. Change them together with the README. |
| `src/app.css` | The colours, the scale and the few shared styles. See [DESIGN.md](DESIGN.md). |
