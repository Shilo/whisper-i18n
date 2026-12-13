# /// script
# requires-python = ">=3.11"
# dependencies = ["resvg-py==0.5.0", "pillow==13.0.0"]
# ///
"""Run uv run scripts/brand.py from the checkout. No fonts or npm packages needed."""

from io import BytesIO
from pathlib import Path
from struct import pack
from xml.etree import ElementTree as ET

from PIL import Image
from resvg_py import svg_to_bytes

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "editor/public/brand"
GREEN = "#154F42"
INK = "#131C1A"
WHITE = "#FFFFFF"
ET.register_namespace("", "http://www.w3.org/2000/svg")


def svg(width, height, body, fill=WHITE):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
            f'width="{width}" height="{height}" role="img" fill="{fill}">\n'
            f'<title>Whisper i18n</title>\n{body}\n</svg>\n')


def write(path, text):
    path.write_text(text, encoding="utf-8", newline="\n")


def render(art, path, width, opaque=False):
    data = svg_to_bytes(svg_string=art, width=width, skip_system_fonts=True)
    image = Image.open(BytesIO(data))
    if opaque:
        if image.getchannel("A").getextrema() != (255, 255):
            raise ValueError(f"{path} has a transparent background")
        image = image.convert("RGB")
    image.save(path, optimize=True)


def favicon_ico():
    # ICO directory entries point to complete PNGs, with no further resampling.
    sizes = (16, 32, 48)
    directory = pack("<HHH", 0, 1, len(sizes))
    payload = b""
    for size in sizes:
        data = (BRAND / f"favicon-{size}.png").read_bytes()
        offset = 6 + 16 * len(sizes) + len(payload)
        directory += pack("<BBBBHHII", size, size, 0, 0, 1, 32, len(data), offset)
        payload += data
    (BRAND / "favicon.ico").write_bytes(directory + payload)


stacked = (BRAND / "stacked.svg").read_text(encoding="utf-8")
bubble, letters, suffix = ET.fromstring(stacked).findall("{*}path")

# Keep the W and hisper together. Move i18n from below the h onto the baseline.
suffix.set("transform", "translate(829 159.12) scale(1.4) translate(-240.59 -243.37)")
row = "\n".join(ET.tostring(p, encoding="unicode").strip() for p in (bubble, letters, suffix))
inline = svg(1100, 216, row)
for name, artwork in (("stacked", stacked), ("inline", inline)):
    for variant, color in (("", WHITE), ("-light", INK)):
        stem = name + variant
        art = artwork.replace(WHITE, color)
        if stem != "stacked":
            write(BRAND / f"{stem}.svg", art)
        render(art, BRAND / f"{stem}.png", 1604 if name == "stacked" else 2200)

# The published npm 3.0.3 README still links to this exact path.
adaptive = stacked.replace(f'fill="{WHITE}"', f'class="whisper-i18n-auto" fill="{INK}"')
style = '<style>@media (prefers-color-scheme:dark){.whisper-i18n-auto{fill:#fff}}</style>'
write(ROOT / "docs/brand/svg/logo.svg", adaptive.replace("</title>", "</title>\n" + style))

# The W path uses a 256-unit square before the wordmark transform.
def tile(scale, radius):
    inset = 128 * (1 - scale)
    return svg(256, 256,
               f'<rect width="256" height="256" rx="{radius}" fill="{GREEN}"/>\n'
               f'<path transform="translate({inset:g} {inset:g}) scale({scale})" '
               f'fill-rule="evenodd" d="{bubble.get("d")}"/>')


icon = tile(0.8, 0)
favicon = tile(0.96, 44)
write(BRAND / "icon.svg", icon)
write(BRAND / "favicon.svg", favicon)
write(ROOT / "example/public/favicon.svg", favicon)
for size in (16, 32, 48):
    render(favicon, BRAND / f"favicon-{size}.png", size)
favicon_ico()
for size in (192, 512, 1024):
    render(icon, BRAND / f"icon-{size}.png", size, opaque=True)
render(icon, BRAND / "apple-touch-icon.png", 180, opaque=True)

# Reuse the outlined logo and caption, centered well inside the 90% crop area.
tagline = (BRAND / "tagline.svg").read_text(encoding="utf-8")
card = svg(1280, 640,
           f'<rect width="1280" height="640" fill="{GREEN}"/>'
           f'<g transform="translate(257 138) scale({766 / 802})">{stacked}</g>'
           f'<g transform="translate(264 447)">{tagline}</g>')
render(card, BRAND.parent / "og.png", 1280, opaque=True)
