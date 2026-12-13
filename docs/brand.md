# Whisper i18n brand assets

Use these files to link to Whisper i18n, feature it in a project, or write about it.

## Logos

Both logos have transparent backgrounds. The previews follow your theme. Choose the `-light` file for a light background and the plain filename for a dark one.

| Preview | Best for | Download |
| --- | --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="../editor/public/brand/inline.svg"><img src="../editor/public/brand/inline-light.svg" width="190" alt="Whisper i18n horizontal logo"></picture> | Navigation bars, footers and lists of tools | Dark background [SVG](https://shilo.github.io/whisper-i18n/brand/inline.svg) · [PNG](https://shilo.github.io/whisper-i18n/brand/inline.png)<br>Light background [SVG](https://shilo.github.io/whisper-i18n/brand/inline-light.svg) · [PNG](https://shilo.github.io/whisper-i18n/brand/inline-light.png) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="../editor/public/brand/stacked.svg"><img src="../editor/public/brand/stacked-light.svg" width="170" alt="Whisper i18n stacked logo"></picture> | README headers, project pages and cards | Dark background [SVG](https://shilo.github.io/whisper-i18n/brand/stacked.svg) · [PNG](https://shilo.github.io/whisper-i18n/brand/stacked.png)<br>Light background [SVG](https://shilo.github.io/whisper-i18n/brand/stacked-light.svg) · [PNG](https://shilo.github.io/whisper-i18n/brand/stacked-light.png) |

## Icons

The speech bubble has its own evergreen background. The favicon gives the W a little more room so its outline stays clear in a browser tab.

| Preview | Best for | Download |
| --- | --- | --- |
| <img src="../editor/public/brand/icon.svg" alt="Whisper i18n icon" width="72"> | Avatars, launchers and square links | [SVG](https://shilo.github.io/whisper-i18n/brand/icon.svg) · [PNG 1024 px](https://shilo.github.io/whisper-i18n/brand/icon-1024.png) · [512 px](https://shilo.github.io/whisper-i18n/brand/icon-512.png) · [192 px](https://shilo.github.io/whisper-i18n/brand/icon-192.png) |
| <img src="../editor/public/brand/favicon.svg" alt="Whisper i18n favicon" width="32"> | Browser tabs and bookmarks | [SVG](https://shilo.github.io/whisper-i18n/brand/favicon.svg) · [ICO 16, 32 and 48 px](https://shilo.github.io/whisper-i18n/brand/favicon.ico) · [PNG 16 px](https://shilo.github.io/whisper-i18n/brand/favicon-16.png) · [32 px](https://shilo.github.io/whisper-i18n/brand/favicon-32.png) · [48 px](https://shilo.github.io/whisper-i18n/brand/favicon-48.png) |
| <img src="../editor/public/brand/apple-touch-icon.png" alt="Whisper i18n home screen icon" width="56"> | A shortcut saved to an Apple home screen | [Apple touch icon, 180 px](https://shilo.github.io/whisper-i18n/brand/apple-touch-icon.png) |

## Social preview

The website and the GitHub repository share this 1280 × 640 image. [Download PNG](https://shilo.github.io/whisper-i18n/og.png).

<img src="../editor/public/og.png" alt="Whisper i18n — Tiny runtime i18n for single-page apps" width="640">

## Colors

| Name | Hex | Use |
| --- | --- | --- |
| Ink | `#131C1A` | Lettering and speech bubble on light backgrounds |
| White | `#FFFFFF` | Lettering and speech bubble on dark backgrounds |
| Evergreen | `#154F42` | Icon and social preview backgrounds |
| Mint | `#C1EBDC` | Description on the social preview |

## Link to Whisper i18n

Save both horizontal SVGs in your site's `/brand/` folder. This link follows the reader's color preference. If your header stays dark in both themes, use `inline.svg` throughout.

```html
<a href="https://shilo.github.io/whisper-i18n/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="/brand/inline.svg">
    <img src="/brand/inline-light.svg" alt="Whisper i18n" width="225" height="44">
  </picture>
</a>
```

For a square link, save `icon.svg` in the same folder.

```html
<a href="https://shilo.github.io/whisper-i18n/">
  <img src="/brand/icon.svg" alt="Whisper i18n" width="48" height="48">
</a>
```

## Usage guidelines

- Write **Whisper i18n** with a capital W and a space. Use `whisper-i18n` for the npm package and imports.
- Leave at least the width of the dot over the i in Whisper around the logo. For the icon, leave one outline thickness.
- Keep the proportions and colors intact. Don't stretch, rotate, recolor or add effects to the artwork.
- Use a plain background with enough contrast to read the small i18n lettering. Use the icon if the name would be too small.
- Don't use the artwork as your own mark or suggest that Whisper i18n endorses or sponsors your project.

Whisper i18n uses the [MIT license](../LICENSE). For questions about the artwork, [open an issue](https://github.com/Shilo/whisper-i18n/issues/new).

---

## Maintaining the brand artwork

The W is a speech bubble. Its top and baseline line up with the h, with only the tail extending below. In the stacked logo, i18n sits under the h, clear of the tail and the p. The horizontal layout moves i18n onto the main line for shorter spaces.

The two masters live in [editor/public/brand/](../editor/public/brand/). [stacked.svg](../editor/public/brand/stacked.svg) contains three paths in order, the W, the remaining letters and i18n. [tagline.svg](../editor/public/brand/tagline.svg) holds the description for the social preview. The lettering uses DM Sans and Geist Mono converted to paths, so no fonts need to be installed.

From the repository root, run the [export script](../scripts/brand.py) with [uv](https://docs.astral.sh/uv/).

```sh
uv run scripts/brand.py
```

The script generates the horizontal layout, light-background variants, PNGs, icons and ICO. It also updates the standalone demo's favicon and the logo URL used by the published 3.0.3 README. Edit the masters and commit the regenerated files together.

The same command recreates [editor/public/og.png](../editor/public/og.png) from the white stacked logo and mint description on evergreen. Keep both inside the middle 90% of the canvas and the opaque PNG under 1 MB. After deploying, upload that exact file under **Settings → General → Social preview** on GitHub. Both site pages already reference the [hosted image](https://shilo.github.io/whisper-i18n/og.png).
