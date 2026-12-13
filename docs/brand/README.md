# Whisper i18n

The speech bubble is the first letter of Whisper. Its body aligns with the top and baseline of the h. The tail extends below the baseline. Keep the W and the rest of the name together. In the primary logo, i18n starts at the left edge of the h, clear of both the speech tail and the p.

![Whisper i18n](svg/logo.svg)

| Artwork | Suggested use | Minimum display width |
| --- | --- | --- |
| [Primary logo](svg/logo.svg) | Documentation and project pages | 125 px |
| [Symbol](svg/symbol.svg) | Browser tabs, avatars and compact controls | 16 px |

Use the full name **Whisper i18n** for accessible text. When the same words are already visible beside an image, use empty alt text for that image. Keep clear space around each logo of at least the diameter of the dot over the i in Whisper. For the symbol alone, leave at least one outline thickness. Preserve the proportions, the open center and the position of the tail.

## Light and dark surfaces

Both SVGs directly inside `svg/` switch from ink (#131C1A) to white (#FFFFFF) using `prefers-color-scheme`. For an image embedded with `<img>`, set the appropriate CSS `color-scheme` on the page or the image’s parent. The files follow the color scheme. They cannot sample the background. For an always-light or always-dark panel, use [black](svg/black/) or [white](svg/white/). For SVG markup embedded directly in HTML, [inline](svg/inline/) inherits the surrounding CSS text color.

[Evergreen](svg/evergreen/) (#12826D) is an optional single-color accent drawn from the editor’s greens. Use ink or white for the smallest text. The app tile uses white on dark green (#154F42).

```html
<img src="svg/logo.svg" width="201" alt="Whisper i18n">
```

## Files in the download

[Download the full logo kit](whisper-i18n-logo-kit.zip) and extract it before opening the preview.

- Open `preview.html` to compare the artwork and see it in context. Keep it beside the asset folders.
- `png/` contains transparent PNGs at multiple widths. Select a file at least twice the intended display width when possible.
- `web/` contains an adaptive SVG favicon, a green ICO with 16, 32 and 48 px images, Apple touch and app icons, a minimal web manifest and an HTML example. Adjust relative paths for the host page. Merge the icons into any existing manifest.
- `social/` includes a square app tile and a version with extra room for a circular avatar crop.
- `print/` contains vector PDFs in solid process black. For color printing, proof the SVG colors with the printer.

The lettering uses outlined DM Sans and Geist Mono, both released under the SIL Open Font License. The artwork has no font or network dependencies.
