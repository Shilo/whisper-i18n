---
name: Whisper i18n homepage
description: A page that weighs itself, with every weight drawn to one kilobyte scale.
colors:
  ground: "#FFFFFF"
  surface: "#EDF6F2"
  ink: "#131C1A"
  ink-2: "#4A5955"
  rule: "#D3E2DC"
  control: "#6F8A82"
  accent: "#154F42"
  on-accent: "#FFFFFF"
  field: "#154F42"
  mint: "#C1EBDC"
colors-dark:
  ground: "#131C1A"
  surface: "#1B2825"
  ink: "#FFFFFF"
  ink-2: "#A9BDB6"
  rule: "#2C3D38"
  control: "#7A958C"
  accent: "#C1EBDC"
  on-accent: "#131C1A"
  field: "#154F42"
  mint: "#C1EBDC"
typography:
  display: "clamp(2.5rem, 1.5rem + 4.6vw, 5.25rem) / 1.02, 650, -0.03em"
  headline: "clamp(1.75rem, 1.3rem + 1.6vw, 2.5rem) / 1.12, 650, -0.02em"
  title: "1.125rem / 1.35, 600"
  body: "1.0625rem / 1.55"
  small: "0.9375rem"
  code: "0.875rem, ui-monospace stack"
rounded:
  tile: "2px"
  control: "6px"
  said: "10px, 2px at the end-start corner"
---

# Design system: Whisper i18n homepage

## Idea

**To scale.** The library's argument is its weight, so the page draws weights instead of describing them. The language
switcher is a chart: each language is a row, and its file lands beside the name at its real size.

## Rules

- **One scale.** `--kb` is the width of a kilobyte: the content width divided by the longest bar. That is the largest
  library compared, 21.6 kB, or this page itself where a server sends its files uncompressed (`--full` in
  `App.svelte`). Every `.tile` uses it and nothing else does. Never enlarge a small bar to make it look better; print its size beside it.
- **Real figures only.** Sizes of this page come from the browser. The others are the README's. If the browser gives no
  size, draw nothing, and say in words what is downloaded. A sum of both kinds says so beside it.
- **Dotted means "not here yet".** A language that is not downloaded, a message that is not translated. No other use.
- **The "said" shape marks what is chosen**: a language, a framework. It is the logo's speech bubble, with the tail at
  the start of the line. Buttons and fields use 6px.
- **The flash.** After a switch every translated string lights up for 0.9 s. Code does not, because it is not
  translated. A new kind of text gets the class `text` to take part.
- **No web fonts.** Every language is set in the reader's own system face, so none is a second-class one. Japanese and
  Arabic get no letter-spacing and taller lines.
- **Evergreen, white and mint.** Evergreen (`.brand`) opens and closes the page in both themes. The editor's band is mint
  by day and evergreen by night. The library's own bar is evergreen on white and white on dark, so it differs from mint.
- **Flat.** One-pixel rules, no gradients, no cards. The one shadow is under the open language list, which lies over the
  page. The only icons are the GitHub and npm marks in the header; each has its name as label and tooltip.
- **One grid.** Four parts for the heading, eight for the content; one column under 56rem. Use logical properties, so
  Arabic mirrors by itself. Code stays left to right.
- **Large text.** At 200% text on a 360 px screen a weight goes under its name, and the header wraps and scrolls away
  with the page. Give a column a width in `rem` only where the next one can wrap.
- **Motion** is the tile landing (240 ms) and the flash. Both are off with `prefers-reduced-motion`.

The dev overlay (`dev-overlay.js` at the repository root) is a separate surface and does not use these tokens.
