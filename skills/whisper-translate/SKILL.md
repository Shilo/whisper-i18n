---
name: whisper-translate
description: Translate or update the locale JSON files of an app that uses Whisper i18n (whisper-i18n) from its source locale. Use when asked to update, sync or fix translations, translate newly added strings, add a new language, review a translation or a translation pull request, after the source locale changes, or when `whisper-i18n check` reports missing keys.
---

# Translate Whisper i18n locales

The source locale file (usually `en.json`) is the single source of truth for keys, nesting, order and placeholders. Every other locale mirrors it. Translate only what is missing or changed; never rewrite a whole locale file by hand.

All commands are run from the app's root. They need `whisper-i18n` installed in the project.

## Steps

1. **Find the work.**

   ```bash
   npx whisper-i18n check --json
   ```

   Per locale this lists `missing` keys (translate these), `placeholders` and `glossary` mismatches (fix these) and `extra` keys (step 5 removes them). It exits 1 while there is work left; that is expected here. If the command cannot find the locales, pass `--dir <folder> --source <id>`, and pass the same flags to every command below.

2. **Find reworded source strings**, when the source text may have changed since the locales were last translated. Use the last commit that touched a target locale as the reference:

   ```bash
   git log -1 --format=%H -- src/locales/fr.json      # use your own locale folder
   npx whisper-i18n diff --since THAT_COMMIT --json
   ```

   Every key under `changed` needs a fresh translation in every locale. Skip this step when only new keys were added. The reference only reaches back to the last translation commit: a source string reworded before it, and never retranslated, will not show up, so pick an older commit if translations are known to be behind.

3. **Read the project's rules**, if they exist, in the locale folder:
   - `TRANSLATING.md`: tone, audience, brand names, per-language notes.
   - `glossary/<locale>.json`, in the same shape as a locale file: each entry pins the whole message of its key. The tools write these values over anything you produce, so do not translate those keys. Where the same term appears inside another sentence, use the glossary's wording; nothing checks that.

4. **Read the source text** of the keys you need:

   ```bash
   npx whisper-i18n keys --json
   ```

5. **Translate and apply, one locale at a time.** Write only the keys from steps 1 and 2 to a temporary JSON file outside the locale folder. Dotted keys are fine: `{ "nav.home": "Accueil", "cart.items": { "one": "…", "other": "…" } }`. A key the source does not have stops `apply` with an error. Then:

   ```bash
   npx whisper-i18n apply fr translations.fr.json
   ```

   `apply` merges your keys, keeps every other existing translation, removes keys that no longer exist in the source, and rewrites the file in source order and indentation. Delete the temporary file afterwards, and run the project's formatter (Prettier, for example) on the locale files if it has one.

6. **Verify.** `npx whisper-i18n check` must exit 0. If it reports a placeholder mismatch, fix that key and apply again.

7. **Report** per locale: keys translated, stale keys removed, glossary terms applied, and anything you were unsure about.

## Adding a language

Run step 5 with the new locale id and a file containing every source key; `apply` creates `<locale>.json`. For a large source, apply in batches: `apply` keeps what earlier batches wrote. Use a valid language tag as the id (`pt-BR`, `zh-Hant`), because the file name becomes the locale id. Apps that register `import.meta.glob('./locales/*.json')` pick the new file up automatically; so do apps with one loader for every locale, though they also keep their own list of locale ids (for detection and the picker): add the id there. Otherwise add a `registerLoader('<id>', () => import('./locales/<id>.json'))` call next to the others (`whisper.registerLoader` on an instance of the core).

Add the language's notes to `TRANSLATING.md`: its form of address, the plural forms it uses, its punctuation. If the app has no `TRANSLATING.md` yet, create one in the locale folder with: audience and tone, what stays unchanged (brand names, units, data), a table of the product's terms per language, and rules per language.

## Reviewing a translation

For a pull request, a branch, or your own work before you report it:

1. List what changed: `git diff <base> -- <locale folder>`, and `npx whisper-i18n diff --since <base>` for the source.
2. Run `npx whisper-i18n check`.
3. Read every changed value next to its source, `TRANSLATING.md` and the glossary: meaning, the role in the interface (a button or a noun), terms, form of address, every plural form.
4. Report what is wrong and why, per key; do not rewrite the translation yourself unless asked.

A human translator can work in the browser with the companion editor: send `https://shilo.github.io/whisper-i18n/?repo=owner/name&path=src/locales&lang=fr` (add `&branch=…` for another branch). It returns a pull request to review as above.

## Translation rules

- Translate values, never keys.
- Write what a native speaker would write in this product, not a literal rendering. Keep the register consistent with the locale's existing strings.
- Keep every `{placeholder}` exactly as written, including indexed ones such as `{0}`. Move it wherever the target grammar needs it.
- Do not attach a grammatical ending (a Korean particle, a Turkish suffix) to a placeholder: it depends on the inserted word. Rewrite the sentence so none is needed.
- Keep markup inside strings (`<br>`, `**bold**`, links) intact.
- Leave these identical to the source: values made only of placeholders, numbers or symbols; URLs; brand and product names, unless the project's rules say otherwise.
- **Plurals.** A value such as `{ "one": "{count} item", "other": "{count} items" }` is selected by `Intl.PluralRules`. Always include `other`; a category the value leaves out falls back to it. Write only the forms the language needs: Japanese, Chinese, Korean and Indonesian need only `other`; Russian and Polish `one`, `few`, `many`, `other`; Arabic all six. The `many` of French, Spanish and Portuguese (exact millions) can be left out. Every category form keeps `{count}`, because `one` can cover more than 1 (French: 0 and 1.5); `check` does not see a form that lost it. Exact-number keys such as `"0"` may be kept and need no `{count}`.
- A sentence must be one key. If the source builds a sentence from several translated fragments, say so in your report instead of translating fragment by fragment: word order and agreement will break in other languages.
- Do not retranslate strings that are already translated unless the source changed or you were asked to improve them.
