---
name: whisper-translate
description: Translate or update the locale JSON files of an app that uses Whisper i18n (whisper-i18n) from its source locale. Use after adding, rewording, renaming or removing text in the source locale, when asked to update, sync or fix translations, to add a new language, to review a translation or a translation pull request, or when `whisper-i18n check` reports missing or outdated keys.
---

# Translate Whisper i18n locales

The source locale file (usually `en.json`) is where text changes. Every other locale mirrors its keys, nesting and order: write translations with `apply` rather than editing those files, so `whisper-i18n.lock` knows they are current.

All commands are run from the app's root, with `whisper-i18n` installed. If a command cannot find the locales, pass `--dir <folder> --source <id>` to every command. An app that lists several locale folders in `package.json` needs nothing more: every command covers them all, its `--json` output is keyed by folder, and `apply` sends each key to the folder that has it.

## The loop

1. **List the work.**

   ```bash
   npx whisper-i18n todo --json
   ```

   ```json
   { "source": "en", "todo": [ { "locales": ["de", "fr", "ja"], "missing": { "nav.docs": "Docs" }, "outdated": { "nav.home": "Home page" } } ], "sync": false }
   ```

   `missing` keys have no translation yet. `outdated` keys have one, made from an older source text: translate them again from the text shown. Locales that need the same keys share one entry. An empty `todo` means nothing to translate. `sync` says the files need tidying (a removed or renamed key): `apply` in step 3 does that too, so run `npx whisper-i18n sync` only when `todo` is empty, and stop there.

2. **Read the project's rules**, in the locale folder:
   - `TRANSLATING.md`: audience, tone, names that stay unchanged, the product's terms, choices per language.
   - `glossary/<locale>.json`: whole messages that are pinned. The tools write them, so they never appear in `todo`; use their wording where the same term appears inside another sentence.
   - [languages.md](languages.md), beside this file: the conventions of each language (form of address, plural forms, punctuation). `TRANSLATING.md` wins where the two differ.
   - For an `outdated` key, and whenever a term must match, read the locale's existing translation first.

3. **Translate and apply, every locale in one file.** Write a temporary JSON file outside the locale folder, one object per locale, holding only the keys from step 1. Dotted keys are fine:

   ```json
   {
     "de": { "nav.docs": "Doku", "nav.home": "Startseite" },
     "fr": { "nav.docs": "Docs", "cart.items": { "one": "{count} article", "other": "{count} articles" } }
   }
   ```

   ```bash
   npx whisper-i18n apply translations.json
   ```

   `apply` merges the keys, keeps every other translation, carries the translation of a renamed key over, removes keys that left the source, rewrites each file in source order (a file whose content did not change is left as it is), and tidies the locales that are not in the file. A key the source does not have stops it before anything is written. Its report lists per locale what is `still missing`, still `outdated`, and any `placeholder mismatch` in what you gave it: fix those and apply again. Delete the temporary file, and run the project's formatter on the locale files if it has one: a file that `apply` wrote comes out in its own layout.

4. **Verify.** `npx whisper-i18n check` must exit 0 (use the project's own check script if it has one).

5. **Report** per locale: keys translated, anything you were unsure about, and any sentence the source builds from fragments.

For a large job (a new language, or more than about a hundred keys per locale), translate one language at a time, each in a subagent if you have them: give it step 2, the translation rules below and the keys with their source text, and have it write `{ "<locale>": { … } }` to a file of its own. Apply the files yourself, one after another, when they are done: `apply` keeps what earlier runs wrote, and runs that overlap could each miss what the other recorded in the lock.

## What does not need translating

- **A renamed or moved key** whose source text is unchanged keeps its translations: `apply` and `sync` carry them over. Rename the key in the source file and in the code, nothing else. A key that is renamed and reworded in one edit is a new key and is translated like one; so are keys that share their text with another renamed key when the tools cannot tell which is which. Both are listed by `todo`.
- **A removed key**: `npx whisper-i18n sync` drops it everywhere.
- **A source change that leaves the translations right** (a typo, punctuation, capitalisation that the other languages do not share): `npx whisper-i18n keep <key>` marks the key up to date in every locale. `keep <group>` does it for everything under a group. Use it only after reading the translations; for one locale, apply its existing text again instead.

The tools know this from `whisper-i18n.lock` in the locale folder, a fingerprint of the source text each key was translated from. Never edit it; commit it with the locale files.

## When the app's text is still changing

A missing key shows the source language, so an app whose interface changes daily may let translations fall behind and catch up before a release: the lock keeps the list, however many times a string is reworded. Such a project runs `whisper-i18n check --draft` in its everyday checks (translations that are behind are reported and do not fail; a mistyped key or a broken placeholder still does) and plain `whisper-i18n check` before a release. Follow what the project's instructions say; without any, translate in the same change.

## Adding a language

```bash
npx whisper-i18n todo nl --json
```

A locale without a file lists every source key. Translate and apply as above; `apply` creates `<locale>.json`. Use a valid language tag as the id (`pt-BR`, `zh-Hant`), because the file name becomes the locale id. Apps that register `import.meta.glob('./locales/*.json')` pick the new file up automatically; so do apps with one loader for every locale, though they also keep their own list of locale ids (for detection and the picker): add the id there. Otherwise add a `registerLoader('<id>', () => import('./locales/<id>.json'))` call next to the others (`whisper.registerLoader` on an instance of the core).

Add the language to the table in `TRANSLATING.md`, with any choice that differs from [languages.md](languages.md).

## Reviewing a translation

For a pull request, a branch, or your own work before you report it:

1. List what changed: `git diff <base> -- <locale folder>`, and `npx whisper-i18n diff --since <base>` for the source.
2. Run `npx whisper-i18n check`.
3. Read every changed value next to its source, `TRANSLATING.md` and the glossary: meaning, the role in the interface (a button or a noun), terms, form of address, every plural form.
4. Report what is wrong and why, per key; do not rewrite the translation yourself unless asked.

A human translator can work in the browser with the companion editor: send `https://shilo.github.io/whisper-i18n/editor/?repo=owner/name&path=src/locales&lang=fr` (add `&branch=…` for another branch). It returns a pull request to review as above. A translation corrected by hand is kept by every later `apply` and `sync`; one updated by hand after its source was reworded stays outdated until `keep <key>`.

## Translation rules

- Translate values, never keys.
- Write what a native speaker would write in this product, not a literal rendering. Keep the register consistent with the locale's existing strings.
- Keep every `{placeholder}` exactly as written, including indexed ones such as `{0}`. Move it wherever the target grammar needs it.
- Do not attach a grammatical ending (a Korean particle, a Turkish suffix) to a placeholder: it depends on the inserted word. Rewrite the sentence so none is needed.
- Keep markup inside strings (`<br>`, `**bold**`, links) intact.
- Leave these identical to the source: values made only of placeholders, numbers or symbols; URLs; brand and product names, unless the project's rules say otherwise.
- **Plurals.** A value such as `{ "one": "{count} item", "other": "{count} items" }` is selected by `Intl.PluralRules`. Always include `other`; a category the value leaves out falls back to it. Write only the forms the language needs ([languages.md](languages.md) lists them). A category form keeps `{count}`, because `one` can cover more than 1 (French: 0 and 1.5); `check` does not see a form that lost it. The exception is a category that is one number in that language and is written without a digit, such as Arabic `one` and `two`. Exact-number keys such as `"0"` may be kept and need no `{count}`.
- A sentence must be one key. If the source builds a sentence from several translated fragments, say so in your report instead of translating fragment by fragment: word order and agreement will break in other languages.
- Do not retranslate strings that are already translated unless `todo` lists them or you were asked to improve them.
