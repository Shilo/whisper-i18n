---
name: Whisper i18n editor
description: The source text speaks and the translator answers beside it. Shares its colours, header and shapes with the homepage.
colors:
  ground: "#FFFFFF"
  surface: "#EDF6F2"
  ink: "#131C1A"
  ink-2: "#4A5955"
  rule: "#D3E2DC"
  box: "#6F8A82"
  act: "#154F42"
  on-act: "#FFFFFF"
  act-hover: "#0E3A30"
  todo: "#D9F2E9"
  alert: "#B3261E"
  alert-wash: "#FCECEA"
  bar: "#154F42"
  bar-line: "#6FA394"
colors-dark:
  ground: "#131C1A"
  surface: "#1B2825"
  ink: "#FFFFFF"
  ink-2: "#A9BDB6"
  rule: "#2C3D38"
  box: "#7A958C"
  act: "#C1EBDC"
  on-act: "#131C1A"
  act-hover: "#DDF6ED"
  todo: "#1A4238"
  alert: "#FFB0A6"
  alert-wash: "#3B1D1A"
typography:
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif"
  mono: "ui-monospace, 'SF Mono', 'Cascadia Mono', 'Segoe UI Mono', Menlo, Consolas, monospace"
  sizes: { small: "0.8125rem", ui: "0.875rem", body: "1rem", title: "1.125rem", heading: "1.5rem", start: "1.75rem to 2.5rem" }
rounded:
  cell: "0"
  control: "6px"
  panel: "10px"
  tail: "10px 10px 10px 2px"
spacing: ["0.25rem", "0.5rem", "0.75rem", "1rem", "1.5rem", "2rem", "3rem"]
---

# Design System: Whisper i18n editor

## Idea

The logo is a W that is also a speech bubble. In the editor the source text speaks, and the translator answers beside it. Everything else is quiet: a white page, thin rules, system type.

Two brand colours carry the meaning, and they swap roles in the dark:

| | Light | Dark |
|---|---|---|
| **What waits for you** (an untranslated box) | Mint `todo` | Evergreen `todo` |
| **What you do** (buttons, links, focus, your edits) | Evergreen `act` | Mint `act` |

The tokens are at the top of `editor/src/app.css`. `ground` to `on-act`, the header and the shapes are the homepage's too: change them in both places.

## Rules

- **One language at a time.** The source and one translation are the normal view. All languages is for people who look after all of them.
- **Show the gap.** An untranslated box is the only tinted box in the grid. As the work is done, the column turns white.
- **Dotted means "not here yet".** A dotted line is never decoration.
- **The tail belongs to an answer.** The corner of 2px at the bottom start, 10px elsewhere, is for the box being typed in and the example on the start page. An edited box keeps a small tail in the same corner. In a right-to-left column the tail is on the right.
- **Unsent work is never hidden.** The status bar, the Edited filter, drafts and the review cover every file, also when a column is not on screen. Edited shows the columns it needs.
- **Red means something is wrong:** an error, a placeholder problem, a removal. It always comes with words.
- **One filled button on a screen:** the next step.
- **State is never colour alone.** A missing box says "Not translated", a warning is written under its box, an edit has a mark and a spoken label.

## Colour

Text reaches 5.5:1 or more on every ground it is used on, and control outlines 3:1. `rule` separates; `box` outlines a control and marks where a group of keys ends. `surface` is for bars, headers and quiet panels, never for a box someone types in. The header is Evergreen in both themes, with white text and white focus rings.

## Type

System fonts only: the editor shows any script, and no font of our own would cover them. Translations are 16px at a line height of 1.5, or 1.7 for Japanese, Korean and Chinese, and stop at 70 characters while the whole cell stays clickable. Nothing is smaller than 13px. No tracked capitals: they do not exist in most scripts. Monospace is for keys, codes and paths; a key has a light prefix and a bold last part.

## Shape and depth

Cells are square, controls 6px, panels and dialogs 10px. Lines are 1px. Only dialogs, lists and passing messages have a shadow. Controls are 36px high, 44px on a touch screen.

## Layout

- **Header**, 56px: the logo leads to the homepage; then the repository in use, the interface language and the account.
- **Toolbar:** the language to translate into comes first, then All / Missing / Edited with their counts, Next missing, search, and adding a key or language. All languages adds a row of columns to show.
- **Grid:** key, source, translation. The header row and key column stay in sight; with all languages, so does the source from 64rem. A box that gets focus is never under them.
- **Status bar:** what is unsent and where, and the way to the review.
- **Phone** (below 48rem): the page scrolls, not a box in it. Each key is its source with the answer below. The language and filter stay at the top, unless the screen is short or the text very large; the count, next gap and review stay at the bottom, near the thumb.
- **Start:** the headline, the two ways in side by side, and what GitHub will ask for, all in view. Details of the sign-in open below.
- **Large text:** at 200% rows wrap, buttons break their text, and nothing runs off the screen.
- **Messages** that must be read push the grid down; passing ones float above the status bar. What concerns sending, failures included, is said in the review.

## Motion

120ms on controls, about 200ms on overlays, one ease-out curve. With reduced motion, none.

## Words

Plain, quiet and precise. A button names what it does. An error says what happened and what to do next. No exclamation marks, no emoji.
