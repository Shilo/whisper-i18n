# Working on Whisper i18n

Whisper i18n (the npm package `whisper-i18n`; write "Whisper i18n" in prose) is a tiny runtime i18n library for single-page apps: a framework-free core at the package root, and adapters for React, Vue, Angular, Svelte 5, Preact, Solid and Lit as subpaths. No framework comes first: write docs for an app on any of them. Read `README.md` for what it does and `llms.txt` for how apps use it.

## What the project optimises for

In this order: simplicity, runtime speed, bundle size, and as little network traffic as possible. A change that adds API surface, bytes or a dependency needs a concrete user problem behind it. Prefer a platform feature (`Intl`, dynamic `import()`) over code of our own, and prefer a recipe in the README over a new export.

- The core is one plain JavaScript module, `index.js`, with a hand-written `index.d.ts`. It imports nothing and names no framework and no browser object: no `document`, `navigator`, `localStorage`, `fetch` or `import.meta`. Where the language comes from, where a choice is stored and which element gets `lang` are the app's decisions, passed in. `test/core.test.js` and `npm run size` both check this.
- The core has no module-level state of its own except the shared cache of `Intl` objects. Everything else belongs to an instance from `createWhisper()`, kept in closure variables, which minify; an instance's functions never use `this`, so they work detached. Instances share nothing: an app embedded in another one has its own.
- An adapter is one file in its own folder (`svelte/`, `react/`, `preact/`, `vue/`, `solid/`, `lit/`, `angular/`) with a hand-written `index.d.ts`. It may import its framework and, for Svelte, the core; never another adapter, and the core never imports an adapter. React, Preact, Vue, Solid and Angular get one function, `useWhisper(whisper)`, that takes the instance: no provider, no default instance, no copy of the core's state. Lit gets one class, `WhisperController`, because a reactive controller is how a Lit element is extended; it imports nothing, so Lit is no peer dependency.
- `browser/` is the one helper that names browser objects, for apps on the core: detection, the remembered choice and `<html lang>`, behind one function, `browser(whisper, options)`. It imports the core and nothing else, and no entry imports it: the Svelte adapter has the same behaviour built in, so a change to one is made in both, and `test/browser.test.js` and `test/svelte.test.js` hold them to it.
- A framework gets an adapter when it saves its apps code in every component and the framework is in wide use; what is set up once per app (Alpine) is a recipe in the README, run as written by `test/recipes.test.js`. The README lists the adapters by npm downloads of their framework.
- The Svelte adapter, `svelte/index.svelte.js`, is a runes module with one default instance: the API of a standalone Svelte app, including what only such an app wants (detection, `persistKey`, `<html lang>`, the fetch by convention, the dev overlay). Everything is shipped as source and compiled by the consuming app's bundler; there is no build step of our own, so keep it that way.
- Runes only, everywhere in this repository: no `svelte/store` import, no legacy component syntax, and no SvelteKit. Two exceptions: the fixtures in `test/fixtures/`, and the one component in `example/` that demonstrates legacy syntax. The library still serves apps that have legacy components (`export let`, `$:`): `t`, `locale`, `getChoice`, `has`, `formatNumber`, `formatPercent` and `formatDate` implement the store contract by hand, because stores are all Svelte follows there. The rule for those apps is one sentence: in a legacy component, put `$` in front. A new export that depends on the active locale gets a `$` form too; one that does not (`localeName`, `getLocales`) gets none. `example/` and `editor/` are plain Vite + Svelte apps with `compilerOptions.runes` switched on.
- The Svelte adapter imports nothing but the core and its own dev overlay (in dev mode), and has one `$state` signal. Do not add dependencies, and keep dictionaries as plain non-reactive data.
- Read the signal where the result depends on it (`version < 0 ? '' : current`), never as a bare statement such as `void version;`: Vite 5 and 6.0 minify the module before the Svelte plugin sees it and drop such a read, and reactivity with it. `test/runes.test.js` checks this.
- An export that is also a store is built with `/* @__PURE__ */ storeOf(…)`, the one helper behind `t`, `locale` and the formatters, so an app that does not import it does not ship it; its arguments must be free of side effects too (a closure, not a property read), or the bundler keeps the call. In the core, what an app may not need is a plain exported function (`formatNumber`, `matchLocale`), never a method of the instance, for the same reason. `npm run size` shows whether the typical bundles stayed the same.
- Every Svelte 5 release is supported (`peerDependencies.svelte` is `^5.0.0`, optional, so installing the package installs no framework). CI runs the tests at the oldest supported release of each framework (Svelte 5.0.0, React 18.3, Preact 10.4, Vue 3.2.0, Solid 1.9, Lit 2.0, Angular 17.0: the floors of the optional peer ranges, and for Lit of what the README promises) and at the newest, so do not use a newer API in an adapter, and check anything Svelte compiles differently across 5.x in `test/modes.test.js`.
- This is a 3.0 with no compatibility layer: do not add aliases, deprecated exports or shims for 1.x or 2.x. The package root is the core; it does not re-export an adapter.
- Anything not needed at startup must stay lazy: locale files load on demand, and `dev-overlay.js` is requested only by the Vite dev server.
- `npm run size` enforces a gzip budget. If a change needs more room, raise the budget deliberately in `scripts/size.js` and justify it in the commit message.

## Layout

| Path | What it is |
|---|---|
| `index.js`, `index.d.ts` | The core and its types: `whisper-i18n` |
| `svelte/` | The Svelte adapter, a runes module, and its types: `whisper-i18n/svelte` |
| `react/`, `preact/`, `vue/`, `solid/`, `angular/` | `useWhisper` for each framework: `whisper-i18n/react` and so on |
| `lit/` | `WhisperController`, a reactive controller: `whisper-i18n/lit` |
| `browser/` | `browser()`, the browser side of a standalone app for an instance of the core: `whisper-i18n/browser` |
| `dev-overlay.js` | Dev-only missing-key overlay, vanilla JS in a Shadow DOM, mounted by the Svelte adapter |
| `bin/whisper-i18n.js` | Locale tools (`todo`, `apply`, `sync`, `keep`, `check`, `diff`, `keys`), Node only, zero dependencies; `apply` and `sync` keep `whisper-i18n.lock` in an app's locale folder |
| `skills/` | Agent skills shipped to consumers; they drive the CLI |
| `test/` | `node --test` suites, one per entry (`core`, `browser`, `svelte`, `react`, `preact`, `vue`, `solid`, `lit`, `angular`), each mounting real components of its framework in happy-dom; `recipes.test.js` runs the README's recipes as written (Alpine against Alpine, a part of a language); `modes.test.js` mounts the components in `fixtures/modes/` in happy-dom; `embedded.test.js` runs a Svelte host with framework-free editors from `fixtures/embedded/`; `package.test.js` packs and installs the package |
| `type-tests/` | Compile-time checks of every entry's `index.d.ts`, with and without a registered dictionary |
| `scripts/` | `compile.js` (compiles the Svelte adapter for tests and measurements), `size.js`, `bench.js`, `versions.js` (CI: fails unless the requested release of each framework is the one installed) |
| `editor/` | Companion locale editor, deployed to GitHub Pages at `/whisper-i18n/editor/` (its own `package.json`); its interface is localized with the library (`whisper-i18n` from `file:..`), and it is not part of the npm package |
| `example/` | The homepage, deployed at `/whisper-i18n/`, and the reference setup of a Svelte app (its own `package.json`) |

## Commands

```bash
npm run check        # tests, type checks and size budget: run before every commit
npm test             # runtime tests only
npm run bench        # micro-benchmarks
```

`example/` and `editor/` are separate projects: run `npm install` and `npm run dev` inside each.

## Conventions

- Every behaviour change comes with a test. Core tests create an instance each. The Svelte adapter keeps a module-level instance, so its tests load a fresh compiled copy with `load()` from `test/helpers.js`, check reactivity in real effects with `observe()`, and compile components against the URL of a fresh copy from `fresh()`. Behaviour the core and the Svelte adapter share is tested once, through the adapter, in `test/svelte.test.js`.
- A new function of the core belongs to the instance when it needs the instance's state and is a plain export when it does not. Add it to the Svelte adapter only when a Svelte app needs it bound to the active locale.
- Keep `README.md`, `llms.txt`, every `index.d.ts`, `CHANGELOG.md` and the skills in step with the code in the same change.
- The tagline and the description are the same words in the README, `package.json`, the homepage and the GitHub repository's About. `test/branding.test.js` compares the first three; change the fourth with `gh repo edit --description`.
- The homepage's "Used by" is the README's list, read at build time: add an app to the README only.
- Published claims about size and speed must come from `npm run size` and `npm run bench`.
- `setLocale` must stay synchronous when the dictionary is already in memory, in the core and through every adapter.
- Commit messages follow Conventional Commits.

## Releasing

npm publishes through `.github/workflows/publish.yml` with trusted publishing: no token exists, and nobody publishes by hand.

1. Move the changes under a new `## x.y.z` heading in `CHANGELOG.md`; the workflow turns that section into the GitHub Release.
2. On `main`, with `npm run check` passing: `npm version patch|minor|major` (it commits and tags), then `git push --follow-tags`.
3. The workflow runs the checks again, publishes the version with provenance and creates the release. A version already on npm is skipped, so a failed run can be re-run.
