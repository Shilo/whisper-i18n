# Changelog

## Unreleased

Nothing in the library's code changed.

- **The README says what the library is for and what it is not for**, in one place: [When to use it, and when not](https://github.com/Shilo/whisper-i18n#when-to-use-it-and-when-not), with the library to use instead for each need it does not cover, the closest alternatives, and how much its size matters. `llms.txt` tells coding agents the same.
- **The README presents the translation editor as a reason to use the library**: users of an open-source app can correct its translations in the browser and send a pull request. It also names the other tools that do this, Fink, Weblate and Crowdin, and how they differ.
- **The comparison covers next-intl and Angular's own i18n**, names each library's frameworks, and has the sizes of their current releases: vue-i18n, react-intl and i18next grew. Corrected: Paraglide has an experimental option that ships one language per build, typesafe-i18n's generator is recommended and not required, and rosetta is 0.7 kB with its two dependencies, not 0.3 kB.

## 3.1.3

- **Going back to "Automatic" while offline keeps the page readable.** `resetLocale()`, in the Svelte entry and in `browser()`, showed raw keys such as `hero.title` when neither the browser's language nor the fallback had been downloaded and neither could be loaded. The language on the page now stays.
- **The homepage and the editor**: a shorter start page for the editor, without the sample table that looked like a form; language lists styled like the rest of the page in browsers that allow it; GitHub and npm as icons, and the terms, on the homepage.

## 3.1.2

Nothing in the library's code changed.

- **The project has a homepage**, https://shilo.github.io/whisper-i18n/, which replaces the demo page at `/demo/` and is what npm now links to.
- **The editor moved to https://shilo.github.io/whisper-i18n/editor/**, with a new interface that works through one language at a time. A "Help translate" link should point there: `https://shilo.github.io/whisper-i18n/editor/?repo=owner/name&path=src/locales`. Links to the old address are sent on.
- **The quick starts in the README are complete**: a second language file, exported components, and the HTML that the example without a framework needs.

## 3.1.1

- `apply` checks every locale file of the folder before writing any, so a locale that is not valid JSON no longer leaves the one being applied written and the lock behind.
- `apply` across catalogs accepts keys in a locale that is the source of another catalog than theirs.
- The lock is no longer rewritten on every run in a checkout that turned its line endings into CRLF.
- The README and the translate skill say that a translation updated by hand after its source was reworded stays outdated until `keep`.

## 3.1.0

Keeping many languages in step with the source is now two commands, and adding the library to an app with its languages is one prompt. The Svelte entry and `browser()` now offer the same API and behave the same around the user's choice.

- **Svelte: `getChoice()`**, as `browser()` has it: the language the user chose, or `undefined` while the app follows the browser, for a picker with an "Automatic" entry. Reactive, and `$getChoice()` in a legacy component.
- **Svelte: `has(key)`**, the core's check for a key that comes from data, reactive, and `$has(key)` in a legacy component.
- **Svelte: `init({ locales })`** names what can be detected with one loader for every locale or the fetch by convention, as `browser(whisper, { locales })` does. Without it such an app could not start in the browser's language.
- **`browser()`: choosing the language already shown no longer leaves an empty dictionary behind**, which passed for its file when that file had failed to load. The choice is still stored at once; the app is told of it once the switch resolves `true`.
- **A stored choice is the choice once it is shown.** `browser()`'s `getChoice()` no longer returns a stored language that is still loading or could not be loaded; the Svelte entry's behaves the same.
- **`matchLocale` takes any iterable** of locales, as its type says: an iterator was used up by the first preferred language.
- **Preact: a component given another instance** follows it even when that instance changed between the render and the effect.
- **`whisper-i18n todo`** lists what needs a translator, with the source text: keys that are missing, and keys that are outdated because their source text changed after they were translated. Locales that need the same keys are listed together, so a change of the source is one list for every language. `todo nl` lists a new language.
- **`apply` takes every locale in one file.** `whisper-i18n apply work.json` with `{ "fr": { … }, "de": { … } }` writes them all, creates the files of new languages, tidies the locales that are not in the file, and refuses the whole file before writing if any part of it is wrong. `apply <locale> <file>` is unchanged. Both now report a translation that lost or invented a placeholder.
- **Reworded source strings are tracked.** `apply` and `sync` keep `whisper-i18n.lock` in the locale folder: a fingerprint of the source text each key was translated from. `check` reports a key whose source changed since as `outdated`, in every locale that has not translated it again, and exits 1 for it. Commit the file. A project gets it on its first `apply` or `sync`; until then nothing is reported as outdated. `diff --since` is no longer needed to find them.
- **A renamed key keeps its translations.** When a key leaves the source and another appears with the same text, `apply` and `sync` carry each locale's translation over instead of dropping it, so moving a group of keys costs no translation. Where several keys share a text, an old and a new one are paired only when they kept their name or their group, or are the last two left; otherwise the key is listed as missing.
- **`whisper-i18n keep <key>`** marks a reworded source whose translations still fit, such as a corrected typo, as up to date in every locale; `keep <group>` does it for everything under a group.
- **`check --draft`**, for an app whose text is still changing: missing, outdated and extra keys are reported and do not fail, so translations can catch up before a release. A key in the code that no file has, a broken placeholder and an ignored glossary term still fail. A locale that is only behind is marked `…`, not `✖`.
- **Several catalogs in one project.** `"locales"` in `package.json` may list folders, each a path or `{ "dir", "source", "usage" }`. Every command then covers them all, `apply` and `keep` send each key to the folder whose source has it (to each, when several give it the same text), and `apply` checks every folder before writing any; and a key the code uses is undefined only if no folder has it. `"usage"` in the config is the folder `check` scans without `--usage`.
- **`apply` and `sync` leave a locale file alone when its content did not change**, so a layout of the project's formatter (Prettier) survives a sync that changed nothing. A file that is written keeps its indentation and line endings, as before; run the formatter after a change.
- **A failed `check` says what to run next**, and prints one line per locale that is in step.
- **Agent skills.** `whisper-setup` covers the whole job, from install to the last language, and wires the project for upkeep: the config and check script in `package.json`, a short `TRANSLATING.md`, and a paragraph in the project's agent instructions. `whisper-translate` is the new loop (`todo`, one file, `apply`), says what needs no translator, and ships `languages.md`: form of address, plural forms and punctuation for 22 languages, so an app's `TRANSLATING.md` holds only what is its own. The README has the one prompt that starts it.
- The reports of `apply` and `sync` name `removed` keys (they were "stale removed") and add `renamed`, `outdated` and `placeholders`; `check` prints an `outdated` count per locale.

## 3.0.4

- The npm README opens with the theme-aware Whisper i18n logo and links to the live demo, quick start, frameworks, editor and brand assets. No changes to the runtime, adapters or CLI.

## 3.0.3

- The npm README, editor and demo now use the Whisper i18n speech-bubble logo. The editor and demo share one social preview image. No changes to the runtime, adapters or CLI.

## 3.0.2

- **`check --usage` reads `.html` files.** Keys used only in Angular templates (`templateUrl`) were reported as unused, and a mistyped key there went unnoticed.
- **Agent skills.** `whisper-translate` gets the plural rules right (a missing form falls back to `other`, every form keeps `{count}`), says what a glossary entry pins, and adds reviewing a translation, the editor link for human translators and a `TRANSLATING.md` outline. `whisper-setup` adds the rules real apps needed while moving text (keys in data typed as `WhisperKey`, untranslated stored values, `intl` for lists and sorting, no case changes, tests that match English text) and the check in CI, sets up Svelte in `main.js` as the README does, and moves the service worker notes to `service-worker.md`. `whisper-audit` says what the check cannot see.

## 3.0.1

- **The `whisper-i18n` command ships again.** npm dropped it from 3.0.0 while publishing, because its path in `package.json` started with `./`. A test now runs a dry publish and fails on any correction npm would make.

## 3.0.0

The library is now Whisper i18n, the npm package `whisper-i18n` (it was `svelte-whisper`, installed from GitHub): a framework-free core with adapters for React, Vue, Angular, Svelte, Preact, Solid and Lit. The Svelte API is unchanged and has moved to `whisper-i18n/svelte`.

### Breaking

- **A new name, on npm.** `npm uninstall svelte-whisper && npm install whisper-i18n`. Every import path, the `declare module` of typed keys, the `whisper-i18n` command, the `"whisper-i18n"` key in `package.json` for its config, and the console prefix use the new name. Nothing answers to the old one.
- **Svelte apps import from `whisper-i18n/svelte`.** Replace `from 'svelte-whisper'` with `from 'whisper-i18n/svelte'` in every file; nothing else changes. Every export is there with the behaviour of 2.3: `init`, `t`, `locale`, the formatters and their `$` forms, detection, `persistKey`, `<html lang>`, the fetch by convention and the dev overlay. There is no alias at the old path: the package root is the core, which has no `t` or `init` export, so a missed file fails at build time.
- **The typed-keys registration names the package root.** `declare module 'whisper-i18n' { interface Register { … } }`: the core owns `Register`, and every entry reads it.
- **Frameworks are optional peer dependencies.** Installing the package installs no framework. An app on the Svelte entry still needs Svelte 5; React 18.3 or 19, Preact 10.4 or newer, Vue 3.2 or newer, Solid 1.9 or 2 and Angular 17 or newer are declared the same way for their adapters. The Lit adapter imports nothing, so Lit is not declared.

### Added

- **The core, `whisper-i18n`.** `createWhisper()` returns an independent instance with `init`, `addDictionary`, `registerLoader`, `loadLocale`, `setLocale`, `getLocale`, `getLocales`, `t`, `subscribe` and `missing`. It is plain JavaScript with no imports, and it reads nothing from the page, the browser or storage: the app passes the starting locale in (`initial`, one id or a list in order of preference) and is told about changes through `subscribe`. Instances share no state, so an app embedded in another one, or several on one page, each have their own language.
- **Core helpers.** `formatNumber`, `formatPercent`, `formatDate` and `localeName` as plain functions of an explicit locale; `matchLocale(languages, locales)`, the matching behind `detectLocale()`; `localeDir(id)`, the direction behind `<html dir>`.
- **`whisper-i18n/react`, `/vue` and `/solid`.** One function each, `useWhisper(whisper)`, returning `{ t, locale }` in the framework's own reactivity: `useSyncExternalStore` in React, a ref in Vue, a signal in Solid. Tested with React 18.3 and 19, Vue 3.2 and 3.5, Solid 1.9 and 2.0.
- **`whisper-i18n/preact`.** The same `useWhisper(whisper)` written with `preact/hooks` alone, for apps that do not ship `preact/compat`; an app that aliases React to `preact/compat` may use `whisper-i18n/react`, which is tested that way too. Tested with Preact 10.4 and 11.
- **`whisper-i18n/angular`.** `useWhisper(whisper)` returns `{ t, locale }` on a signal, so templates, `computed` and `effect` follow, in `OnPush` components, and without zone.js where Angular can run without it. Called where `inject()` works it ends with its owner. Tested with Angular 17, 21 and 22.
- **`whisper-i18n/lit`.** `new WhisperController(element, whisper)`, a reactive controller with `t` and `locale`: the element renders again on a change while it is connected, and catches up when it comes back. Tested with Lit 2.0 and 3.
- **`whisper-i18n/browser`.** `browser(whisper, { persistKey })` gives an instance of the core what the Svelte entry gives a Svelte app: detection of the reader's language, the remembered choice, `<html lang>` and `dir`. Its `getChoice()` is the locale the reader chose, or `undefined` while the app follows the browser, for a picker with an "Automatic" entry. Optional, 0.8 kB with the `matchLocale` and `localeDir` it uses, and only in the bundle of an app that imports it.
- **`whisper.has(key)`**: whether there is a message for a key that comes from data, without reporting it missing or fetching the fallback.
- **`intl(type, options, locale)`**, the cache behind the formatters, for the `Intl` classes that have no function of their own: `ListFormat`, `RelativeTimeFormat`, ordinal `PluralRules`, `Collator`.
- **An Alpine recipe** in the README, run as written by the test suite.
- **A quick start for every framework** in the README, under Frameworks.
- **`registerLoader(loader)`** with a function alone registers one loader for every locale that has neither a loader of its own nor a dictionary, and every loader is given the locale id. In the Svelte entry it replaces the fetch by convention.
- **Typed keys for one instance.** `createWhisper<typeof en>()` types the keys of that instance from its own dictionary and leaves `Register` alone, so an app embedded in another one and its host do not see each other's keys. `useWhisper` keeps the instance's keys.
- **`whisper-i18n check --usage` reads `.vue` files**, and checks the key of a method call, `whisper.t('key')`, as it does `t('key')`: that is how the core is called.

### Changed

- **`setLocale` resolves `undefined`, not `false`, when a newer call overtook it.** `false` now means one thing, that the locale could not be loaded: `if (await setLocale(id) === false)` is where to tell the reader. Code that only tests the result for truth is unaffected.
- **Detection tries each of the reader's languages whole before the next one.** `matchLocale` and `detectLocale()` used to match a language in the same script only, so a `zh-TW` reader of an app with `zh-Hans` got the fallback, usually English. Now the same script still wins (`zh-TW` finds `zh-Hant`), and without it the reader gets a script they can also read: Simplified for Traditional Chinese and the reverse, Latin for Cyrillic and the reverse. A script they cannot read (Punjabi in Arabic letters and in Gurmukhi) and another language never match. `no` and `nb` are read as the same Norwegian.
- **Benchmarks run each entry in a process of its own**, and report the core and the Svelte entry.

### Fixed

- **A `setLocale` that takes over from an `init` still loading, and then fails, no longer leaves the app without a locale.** The fallback becomes the active one, as after an `init` that could load nothing. 2.3 had the same gap.
- **A subscriber may stop itself, or subscribe again, while a change is being told**, as a plain view does when it rebuilds itself; the one it adds waits for the next change. One that throws is logged and no longer keeps the change from the subscribers after it.
- **A brace of the text itself no longer takes the next placeholder with it.** `"Use { and {name}"` and `"a { color: {color} }"` were returned unfilled. The nearest brace opens a placeholder, so `{{name}}`, which is not this library's syntax and used to be left as it was, now reads `{Ada}`.
- **A fallback that could not be fetched is asked for again after the next change of locale**, not only after a reload: an app that starts offline gets its fallback once it is back.
- **`matchLocale('fr', locales)` is a type error.** A string is a list of letters, so it matched nothing; one tag is `matchLocale(['fr'], locales)`.

### Size

- Core: 1,402 B gzip for `createWhisper`, 1,918 B with every export.
- Svelte entry, core included: 2,197 B gzip for a typical app (was 1,779), 2,522 B with every export (was 2,106); 48 B of that is detection trying a language whole (below). The split costs a Svelte app about 330 B: the instance's interface cannot be minified or tree-shaken the way module-level functions were, and the adapter wraps what it adds to it. The budgets go to 2,200 and 2,530.
- Adapters, on top of the core: Lit 202 B gzip, Vue 208, Solid 216, React 221, Preact 249, Angular 250. Each has a budget of its own.
- Speed is unchanged for Svelte (10.6 ns for a repeated key, was 11.0) and the core alone is faster (6.5 ns).

## 2.3.0

### Changed

- **`localeName` cases a name as a label.** The platform usually names languages in the form for running text, which Spanish, French, Russian and many others write in lowercase, so a language menu built as the README shows listed "español" and "français". A name that starts in lowercase now gets a capital: `localeName('es')` is `Español` and `localeName('de', 'fr')` is `Allemand`. The letter is raised by the rules of the language the name is written in (Turkish and Azerbaijani "i" becomes "İ"). Names without case, Georgian, and names whose first word carries its own capital, such as `isiZulu`, are left as they are, and so is the code the platform returns for a language it cannot name. This is one rule for every language, similar in intent to the sentence casing of Android's language picker; it does not follow the per-language list rules in Unicode's data, which leave a few languages such as Polish and Catalan in lowercase.

  If you put `localeName()` inside a sentence, pass the new third argument to keep the old result.

### Added

- **`localeName(id, displayLocale, true)`** returns the platform's name unchanged, for a name that goes into a sentence: `localeName('es', 'es', true)` is `español`.

### Size

- 1,779 B gzip for a typical app, unchanged. With every export: 2,106 B (was 2,011); the budget for that bundle goes from 2,050 to 2,150.

## 2.2.0

### Changed

- **A bundled fallback is active while the chosen language downloads.** When the fallback language is already in memory (`addDictionary`) and `init` has to download the user's language, the fallback is the active locale until the file arrives: `getLocale()` returns it instead of `''`, and `<html lang>` is set. An app that mounts before `init` resolves, for example after a short wait on a slow network, now has a real locale to pass to `Intl` and to compare against, and switches when the file arrives. Nothing changes for an app that awaits `init`, when the fallback is lazy, or when the chosen language is already in memory. The README has the recipe: "Do not wait for a slow language file".
- **Size.** 1,779 B gzip for a typical app (was 1,770), 2,011 B with every export (was 1,999).

## 2.1.1

Documentation only; the library code is the same as 2.1.0.

### Fixed

- **Service worker advice.** The README and the `whisper-setup` skill told every PWA to keep locale chunks out of the precache and cache them on first use. A first visit loads its language before the worker controls the page, so nothing was cached, and a user who then went offline saw keys instead of text. The default precache is now the recommendation; leaving the locale chunks out is described as an option for apps with many languages, with what it costs offline and the advice to bundle the fallback language.

## 2.1.0

Runes, legacy and mixed apps all work without a change to the app. Legacy components get one rule: put `$` in front.

### Added

- **`$formatNumber`, `$formatPercent`, `$formatDate`.** The formatters are stores of themselves, like `t`, so a legacy component writes `{$formatNumber(n)}` where it wrote `formatNumber(n, undefined, $locale)`. The third `locale` argument stays, for formatting in an explicit locale. An app that imports no formatter ships none of them.

### Fixed

- **Production builds on Vite 5 and Vite 6.0.** These pass the module through esbuild before the Svelte plugin sees it, and that dropped the read of the locale signal: plain `t()` and `getLocale()` in runes components stopped updating after a switch, in production only.

### Changed

- **Any Svelte 5.** `peerDependencies.svelte` is `^5.0.0` (was `^5.9.0`), and CI runs the tests at 5.0.0 and at the newest release. Svelte 4 is not supported. The README's `bind:value={getLocale, setLocale}` recipe still needs 5.9, for function bindings.
- **Size.** Unchanged: 1,770 B gzip for a typical app, 1,999 B with every export.

## 2.0.0

A rewrite on Svelte 5 runes with a smaller API. Runes code calls plain functions; legacy components (`export let`, `$:`) keep `$t` and `$locale`, because stores are the only thing Svelte follows there.

### Replaced

| 1.x | 2.0 |
|---|---|
| `tr('key')` | `t('key')`: one reactive function for markup, `$derived`, `$effect` and plain modules |
| `$t('key')` | Unchanged in legacy components (`t` is also a store). Elsewhere, `t('key')`. |
| `$locale` | Unchanged in legacy components. Elsewhere, `getLocale()`. |
| `locale.set('fr')` | Still there; `setLocale('fr')` is the usual call. In a runes form control, `bind:value={getLocale, setLocale}`. |
| `formatPercent(0.2, 1)` | Unchanged call, now locale-aware (`20 %` in French) and with an optional third argument for the locale |
| `getFallbackLocale()` | Removed. You passed the fallback to `init`. |
| Automatic `{}` placeholders | `{0}`, `{1}`: indexed placeholders can be reordered by a translation |
| `t()` returning arrays and objects | `t()` always returns a string; address list items by index (`rules.0`) |
| `init({ detect: { ja: 'jp' } })` mapping | Removed. Detection needs no configuration; name locale files with real language tags. |
| `index.js` importing `svelte/store` | `index.svelte.js`, a runes module with no dependencies, compiled by your app's Svelte plugin. The two stores implement the store contract directly. |
| `svelte-whisper/dev-overlay` export | Removed. The overlay is internal. |

Requires `svelte@^5.9.0`.

### Added

- **Plurals.** A dictionary value that is an object with an `other` form (`one`, `few`, `many`, `other`, or an exact number such as `"0"`) is selected by a numeric `count`, using the browser's `Intl.PluralRules`.
- **Formatting.** `formatNumber(value, options?, locale?)` accepts every `Intl.NumberFormat` option (currency, percent, compact, units). New `formatDate(value, options?, locale?)` and `localeName(id, displayLocale?)`.
- **Everything is reactive in runes code.** `t()`, `getLocale()` and the formatters (unless given a locale of their own) re-run inside markup, `$derived` and `$effect` when the locale or a dictionary changes. In 1.x, `{formatNumber(n)}` kept the old locale's format after a switch. In a legacy component, pass the locale: `formatNumber(n, options, $locale)`.
- **Glob registration.** `registerLoader(import.meta.glob('./locales/*.json'))` registers every file, using the file name as the locale id.
- **Lazy fallback.** A fallback locale that is registered with a loader is downloaded the first time a key is missing, then the text updates. In 1.x it was never loaded, so users saw raw keys.
- `loadLocale(id)` to preload a locale, `getLocale()`, and `detectLocale()`.
- `<html lang>` and `dir` follow the active locale.
- Typed keys at no runtime cost, by augmenting the `Register` interface.
- `svelte-whisper` command line tool: `check`, `diff`, `apply`, `sync`, `keys`.
- Agent skills in `skills/`: `whisper-setup`, `whisper-translate`, `whisper-audit`.

### Changed behaviour

- **A failed load keeps the current locale.** `setLocale('ja')` no longer switches when the file cannot be downloaded. The promise resolves `false`, and `init()` moves on to its next candidate.
- **`setLocale()` resolves a boolean**, and when several calls overlap the last one wins, whichever download finishes first.
- **Number and percent output is locale-aware throughout**, including spacing and separators (`20 %` in French).
- **Unknown locales are not fetched once loaders exist.** The zero-config request for `{base}locales/{locale}.json` applies only while no loader is registered, and it honours Vite's `base`.
- **Detection** matches by language and script as the browser understands them: `zh-TW` selects `zh-Hant` and never `zh-Hans`, `pt` selects `pt-BR`, `en-GB` prefers a plain `en` and otherwise takes another region of English, and a different language that shares a prefix no longer matches (`fil` no longer selects `fi`).
- **`null` interpolation values** leave the placeholder in place, as `undefined` does.
- **Loader results** are unwrapped only when they are an ES module (`() => import('./fr.json')`). A loader you write yourself returns the dictionary itself.
- **`addDictionary`** merges nested groups deeply and `null` values read as "not translated". For a locale that also has a loader, added translations sit on top of the loaded file and the loader still runs; in 1.x an added dictionary stopped the loader from ever running.
- Keys and locale ids named like `Object.prototype` members (`constructor`, `toString`) are ordinary strings.
- Missing keys are not reported before a locale is active, and the dev overlay is not mounted under browser automation.

### Performance

Dictionaries are flattened when added, so a nested key costs one lookup: about 10 ns against 29 ns in 1.x for a 600-message dictionary. Interpolation is about two and a half times faster. Calling the translate function outside markup no longer subscribes and unsubscribes on every call.
