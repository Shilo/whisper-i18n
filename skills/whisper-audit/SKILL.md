---
name: whisper-audit
description: Audit the translations of an app that uses Whisper i18n (whisper-i18n) for missing, outdated, extra, unused and undefined keys, placeholder mismatches and untranslated strings. Use when asked to check, validate or clean up translations or locale files, to find unused i18n keys, or before a release.
---

# Audit Whisper i18n locales

Run from the app's root, with `whisper-i18n` installed:

```bash
npx whisper-i18n check --usage src
```

Add `--json` when you want to process the result. Pass `--dir <folder> --source <id>` if the locales are not found. The command exits 1 when a locale has missing, outdated or extra keys, placeholder mismatches or ignored glossary terms, or when code uses a key the source locale does not have. Unused keys and identical strings are reported but do not fail it. With `--draft`, for an app whose text is still changing, missing, outdated and extra keys are reported without failing. It compares the locale files that exist: a language with no file is not reported.

## Reading the report

| Finding | Meaning | Fix |
|---|---|---|
| `missing` | In the source locale, not in this one. Users see the fallback language. | Translate it with the `whisper-translate` skill. |
| `outdated` | The source text changed after this was translated, so the translation says what the source used to say. Known from `whisper-i18n.lock`, which `apply` and `sync` keep; a project that has never run them has no outdated keys reported. | Translate it again with the `whisper-translate` skill, or `npx whisper-i18n keep <key>` if the translation still fits. |
| `extra` | In this locale, not in the source: a removed key, or a renamed one. Dead weight in the download. | `npx whisper-i18n sync`, which also carries the translation of a renamed key to its new name. |
| `placeholder mismatch` | The translation dropped, renamed or invented a `{placeholder}`. The value will render wrongly. | Correct the translation. |
| `differs from the glossary` | A fixed term in `glossary/<locale>.json` was overwritten. | `npx whisper-i18n sync` |
| `identical to source` | Same text as the source. Often a brand name or an untranslated string. | Review; translate the real ones. Not an error, and it never fails the check. A name that is kept on purpose stops being listed once it is pinned in `glossary/<locale>.json`. |
| `undefined` | Code references a key that is not a message in the source locale (a typo, or the name of a group or list). Users see the raw key. The scan reads code as text, so a call inside a comment is reported too. | Fix the typo or add the key to the source, then translate; delete a commented-out call. |
| `unused` | A source key that no code references. | Confirm, then delete it from the source and run `npx whisper-i18n sync`. |

## Before deleting an unused key

The scan is static. It counts a key as used when code calls `t()` or `$t()` with it (also as a method, such as `whisper.t()` or `i18n.t()`), or contains it as a string literal, and it treats everything under a dynamic key such as `` t(`skills.${id}`) `` or `t('skills.' + id)` as used (listed as `skills.*`). It cannot see keys built any other way: read from a server, or assembled from a prefix held in a variable. Search the code for the key's last segment before deleting it, and keep the key when in doubt. A key held in a variable is not checked for typos either; type such fields as `WhisperKey` so TypeScript checks them.

## Report

Summarise the counts per locale, list what you fixed, and list what needs a human decision: suspicious `identical` strings, `unused` keys you kept, and any sentence the app builds from several translated fragments.
