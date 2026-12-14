# Conventions per language

Defaults for interface text, so an app's `TRANSLATING.md` only has to record what it decides differently. The app's own file and its existing translations win over this page. Plural forms are the categories `Intl.PluralRules` selects for cardinal numbers; write those and no others, and always `other`.

| Id | Language | Plural forms | Address | Buttons and menu rows |
|---|---|---|---|---|
| `es` | Spanish | `one`, `other` | `tú` | Infinitive: Guardar |
| `zh-Hans` | Chinese, Simplified | `other` | No pronoun where the subject is clear; `您` when one is needed | Verb: 保存 |
| `zh-Hant` | Chinese, Traditional | `other` | As Simplified | Verb: 儲存 |
| `pt-BR` | Portuguese, Brazil | `one`, `other` | `você` | Infinitive: Salvar |
| `pt-PT` | Portuguese, Portugal | `one`, `other` | Formal, without `você` | Infinitive: Guardar |
| `ja` | Japanese | `other` | です/ます, no pronoun | Noun or dictionary form: 保存, 閉じる |
| `de` | German | `one`, `other` | `du`; `Sie` for business software | Infinitive: Speichern |
| `fr` | French | `one`, `other` | `vous` | Infinitive: Enregistrer |
| `ko` | Korean | `other` | 해요체, or 합니다체 for formal products; one of them throughout | Noun form: 저장, 내보내기 |
| `tr` | Turkish | `one`, `other` | Polite plural (`siz`) | Imperative: Kaydet |
| `id` | Indonesian | `other` | `Anda` | Verb base: Simpan |
| `ru` | Russian | `one`, `few`, `many`, `other` | `вы`, lowercase | Infinitive: Сохранить |
| `uk` | Ukrainian | `one`, `few`, `many`, `other` | `ви`, lowercase | Infinitive: Зберегти |
| `pl` | Polish | `one`, `few`, `many`, `other` | Informal second person, or impersonal | Imperative: Zapisz |
| `it` | Italian | `one`, `other` | `tu` | Imperative: Salva |
| `nl` | Dutch | `one`, `other` | `je` | Infinitive: Opslaan |
| `sv` | Swedish | `one`, `other` | `du` | Imperative: Spara |
| `ar` | Arabic | `zero`, `one`, `two`, `few`, `many`, `other` | Modern Standard Arabic, masculine singular as the neutral form | Verbal noun: حفظ |
| `he` | Hebrew | `one`, `two`, `other` | Forms that do not address one gender: infinitive or plural | Verbal noun or infinitive: שמירה |
| `hi` | Hindi | `one`, `other` | `आप` | Imperative with `आप`: सहेजें |
| `vi` | Vietnamese | `other` | `bạn` | Verb: Lưu |
| `th` | Thai | `other` | Neutral, without ครับ/ค่ะ | Verb: บันทึก |

The `many` that `Intl.PluralRules` also has for Spanish, Portuguese, French and Italian covers exact millions and can be left out.

## Notes

- **Spanish.** Neutral, international Spanish unless the app targets one country. Opening marks: `¿…?`, `¡…!`. Sentence case in headings.
- **Chinese.** Full-width punctuation (`，。：？！`), no space between Chinese characters, no plural forms; add a measure word where natural (`{count} 个文件`). Traditional Chinese is written with Taiwan's vocabulary (軟體, 設定, 檔案), not converted from Simplified, and quotes with `「」`. Whether a space goes between Chinese and Latin words or numbers: follow the existing strings.
- **Portuguese.** Brazil and Portugal differ in words (arquivo / ficheiro, tela / ecrã, salvar / guardar) and in address; never copy one into the other.
- **Japanese.** Full-width punctuation (`、。`), `「」` for quotes, no spaces between words, half-width digits, a counter after a number where natural (`{count}件`, `{count}枚`). Headings are noun phrases. Loanwords in katakana keep the long-vowel mark (ユーザー).
- **German.** Runs about a third longer than English: choose the shorter correct wording, and check tight labels in the interface. Quotes `„…“`. Key names as on a German keyboard (`Strg`, `Umschalt`, `Entf`) if the app shows them as words.
- **French.** A no-break space (U+00A0) before `:` and a narrow no-break space (U+202F) before `; ! ?` and inside `« »`. They look like ordinary spaces and nothing checks them: write them as `\u00a0` and `\u202f` in the JSON you give to `apply`. Sentence case in headings, accents on capitals (`État`). `one` covers 0 and 1.
- **Korean.** No particle attached to a placeholder (`{name}을(를)` is not acceptable): put the value after a colon or reword. Headings are noun phrases.
- **Turkish.** No suffix attached to a placeholder: reword. A noun after a number stays singular (`{count} dosya`), so `one` and `other` often hold the same text. Never change the case of text in code: `i`/`İ` and `ı`/`I` are different letters.
- **Indonesian, Vietnamese, Thai.** No plural inflection. Thai has no spaces between words; a space separates phrases.
- **Russian, Ukrainian, Polish.** Every plural form is needed and each keeps `{count}`: `one` is 1, 21, 31; `few` is 2 to 4, 22 to 24; `many` is 0, 5 to 20. Quotes: `«…»` in Russian and Ukrainian, `„…”` in Polish.
- **Arabic, Hebrew.** Arabic `one` and `two`, and Hebrew `two`, are exactly 1 and 2 and are usually written without the digit (مهمة واحدة, مهمتان); the other forms keep `{count}`. Right to left: `browser()` and the Svelte entry set `dir` on `<html>`; check the layout once in the interface. Arabic punctuation (`،` `؟`). Western digits unless the app chooses otherwise. A placeholder that inserts Latin text or a number in the middle of a sentence may be displayed out of order: put it at the end, after a colon, where the sentence allows.
- **Everywhere.** Quotation marks, decimal separators and date order follow the language, and the formatters do the numbers and dates. Product names, file formats, units and key names in a placeholder stay as they are.
