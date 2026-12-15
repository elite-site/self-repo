#!/usr/bin/env python3
"""
Generate transparent, theme-adapted ELITE & SASI logos, vector favicons,
and PWA/Apple icon sets.

Why this pipeline exists:
- The source seals (`assets/elite logo.png`, `assets/sasi logo.png`) sit on solid
  white backgrounds with dark ink (navy ring, black hands, dark typography).
- Simply removing white makes dark ink invisible on dark surfaces; keeping a
  white box looks pasted-on.
- We therefore perform white-decontaminated alpha matting to produce:
  1. Light-theme transparent logos (`elite-logo.png`/`.webp`, `sasi-logo.png`/`.webp`)
  2. Dark-theme transparent logos (`elite-logo-dark.png`/`.webp`, `sasi-logo-dark.png`/`.webp`)
     where neutral dark ink shifts to crisp slate-white (#F1F5F9) while
     preserving the crimson ELITE wordmark and vibrant petals.
- And we emit crisp vector `favicon.svg` marks (with `prefers-color-scheme: dark`
  support) plus rasterized `favicon-32.png`, `apple-touch-icon.png`,
  `icon-192.png`, `icon-512.png`, and `site.webmanifest`.
"""

import json
import shutil
import subprocess
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).parent.parent
ASSETS = ROOT / "assets"
WEB_PUBLIC = ROOT / "web" / "public"
ADMIN_PUBLIC = ROOT / "admin-client" / "public"

ELITE_SOURCE = ASSETS / "elite logo.png"
SASI_SOURCE = ASSETS / "sasi logo.png"

# Emblem bounding box on the 1254x1254 source ELITE seal
EMBLEM_BOX = (36, 9, 1218, 1200)


def _clamp_u8(val: float) -> int:
    if val <= 0:
        return 0
    if val >= 255:
        return 255
    return int(round(val))


def remove_white_bg_decontaminated(im: Image.Image) -> Image.Image:
    """
    Remove near-white background cleanly with white-decontamination on edge
    pixels so dark rings/hands have zero white halo on dark backgrounds.
    """
    rgba = im.convert("RGBA")
    w, h = rgba.size
    src = rgba.load()
    out = Image.new("RGBA", (w, h))
    dst = out.load()

    # Smooth ramp for near-white neutral pixels:
    # min_c >= 246 & chroma <= 18 -> fully transparent
    # min_c <= 212 or chroma >= 30 -> fully opaque
    hi_luma = 246.0
    lo_luma = 212.0

    for y in range(h):
        for x in range(w):
            r, g, b, a = src[x, y]
            if a == 0:
                dst[x, y] = (0, 0, 0, 0)
                continue

            cmax = max(r, g, b)
            cmin = min(r, g, b)
            chroma = cmax - cmin

            if cmin >= hi_luma and chroma <= 20:
                dst[x, y] = (0, 0, 0, 0)
                continue

            # Compute how close the pixel is to neutral white
            if chroma < 32 and cmin > lo_luma:
                # t = 0 at lo_luma (opaque), t = 1 at hi_luma (transparent)
                luma_t = (cmin - lo_luma) / (hi_luma - lo_luma)
                chroma_t = max(0.0, 1.0 - max(0, chroma - 14) / 18.0)
                alpha_f = max(0.0, min(1.0, 1.0 - luma_t * chroma_t))
                new_a = int(round(a * alpha_f))
                if new_a <= 2:
                    dst[x, y] = (0, 0, 0, 0)
                    continue
                # Decontaminate white bleed: C = alpha_f * F + (1 - alpha_f) * 255
                inv = 1.0 - alpha_f
                nr = _clamp_u8((r - inv * 255.0) / alpha_f)
                ng = _clamp_u8((g - inv * 255.0) / alpha_f)
                nb = _clamp_u8((b - inv * 255.0) / alpha_f)
                dst[x, y] = (nr, ng, nb, new_a)
            else:
                dst[x, y] = (r, g, b, a)

    return out


def make_dark_theme_variant(im: Image.Image, brighten_navy_text: bool = False) -> Image.Image:
    """
    Adapt a transparent light-mode logo for dark surfaces:
    - Dark neutral & dark-navy ink (outer ring, curved lettering, black hands,
      dark tech icons) maps cleanly to crisp slate-white (#F1F5F9) so nothing
      vanishes or looks hollow on dark canvases.
    - Saturated brand colors (ELITE red, colorful petals, seals) are preserved;
      optional `brighten_navy_text` lifts dark blue text (like SASI's subtitle)
      to bright sky-slate so it stays legible on dark backgrounds.
    """
    rgba = im.convert("RGBA")
    w, h = rgba.size
    src = rgba.load()
    out = Image.new("RGBA", (w, h))
    dst = out.load()

    target_r, target_g, target_b = 241, 245, 249  # #F1F5F9

    for y in range(h):
        for x in range(w):
            r, g, b, a = src[x, y]
            if a == 0:
                dst[x, y] = (0, 0, 0, 0)
                continue

            cmax = max(r, g, b)
            cmin = min(r, g, b)
            chroma = cmax - cmin
            luma = 0.2126 * r + 0.7152 * g + 0.0722 * b

            # Dark neutral and dark navy ink (outer ring: ~(8,18,43)-(13,29,68), hands: ~(0,0,0))
            if chroma <= 78 and luma < 145:
                ink_weight = max(0.0, min(1.0, (145.0 - luma) / 100.0))
                chroma_weight = max(0.0, min(1.0, (78.0 - chroma) / 24.0))
                blend = ink_weight * chroma_weight
                nr = _clamp_u8(r * (1.0 - blend) + target_r * blend)
                ng = _clamp_u8(g * (1.0 - blend) + target_g * blend)
                nb = _clamp_u8(b * (1.0 - blend) + target_b * blend)
                dst[x, y] = (nr, ng, nb, a)
            elif brighten_navy_text and b > r + 45 and b > g + 45 and luma < 90:
                # Lift dark royal-navy subtitle text (e.g. "Department of IT") to soft ice-blue
                dst[x, y] = (_clamp_u8(148 + r * 0.6), _clamp_u8(178 + g * 0.6), 252, a)
            elif luma < 75 and chroma > 78:
                scale = 1.25
                dst[x, y] = (_clamp_u8(r * scale), _clamp_u8(g * scale), _clamp_u8(b * scale), a)
            else:
                dst[x, y] = (r, g, b, a)

    return out


def square_pad(im: Image.Image, pad_ratio: float = 0.03) -> Image.Image:
    """Pad an RGBA image into a square canvas with transparent margins."""
    w, h = im.size
    side = int(round(max(w, h) * (1.0 + 2.0 * pad_ratio)))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - w) // 2, (side - h) // 2), im)
    return canvas


def save_png_and_webp(im: Image.Image, png_path: Path, webp_path: Path, size: tuple[int, int] | None = None) -> None:
    target = im.resize(size, Image.LANCZOS) if size else im
    target.save(png_path, format="PNG", optimize=True)
    target.save(webp_path, format="WEBP", quality=92, method=6)


def build_favicon_svg(is_admin: bool = False) -> str:
    """
    Clean vector ELITE favicon mark inspired by the emblem's cupped hands +
    radiant rising petals/spark, with `prefers-color-scheme: dark` adaptation.
    """
    ring_stroke_light = "#0F172A"
    ring_stroke_dark = "#F8FAFC"
    hands_light = "#0F172A"
    hands_dark = "#F1F5F9"
    badge_dot = (
        '<circle cx="51" cy="51" r="9" class="ops-dot"/>'
        '<path d="M47.5 51l2.3 2.3 4.7-4.7" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
        if is_admin
        else ""
    )

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <style>
    .ring {{ stroke: {ring_stroke_light}; fill: none; }}
    .hands {{ fill: {hands_light}; }}
    .petal-main {{ fill: #E11D48; }}
    .petal-warm {{ fill: #F59E0B; }}
    .petal-cool {{ fill: #2563EB; }}
    .ops-dot {{ fill: #E11D48; stroke: #FFFFFF; stroke-width: 2; }}
    @media (prefers-color-scheme: dark) {{
      .ring {{ stroke: {ring_stroke_dark}; }}
      .hands {{ fill: {hands_dark}; }}
      .petal-main {{ fill: #FB7185; }}
      .petal-warm {{ fill: #FBBF24; }}
      .petal-cool {{ fill: #60A5FA; }}
      .ops-dot {{ fill: #F43F5E; stroke: #0F172A; }}
    }}
  </style>
  <circle cx="32" cy="32" r="28" class="ring" stroke-width="3.5"/>
  <!-- Rising petals / spark -->
  <path class="petal-warm" d="M23.5 35.5c-3.5-5.5-2.5-12.5 2-17.5 3.5 5 4 11.5 1.2 17.5z"/>
  <path class="petal-cool" d="M40.5 35.5c3.5-5.5 2.5-12.5-2-17.5-3.5 5-4 11.5-1.2 17.5z"/>
  <path class="petal-main" d="M32 13c-5.2 6.8-5.6 15.2 0 22.8 5.6-7.6 5.2-16 0-22.8z"/>
  <!-- Cupped hands silhouette -->
  <path class="hands" d="M13 28.5c-.8 7.5 2.2 15.5 9.5 19.6 2.9 1.6 6.1 2.4 9.5 2.4-2.5-4.3-4.6-8.4-8.8-11.2-3.4-2.3-7.1-5.8-10.2-10.8z"/>
  <path class="hands" d="M51 28.5c.8 7.5-2.2 15.5-9.5 19.6-2.9 1.6-6.1 2.4-9.5 2.4 2.5-4.3 4.6-8.4 8.8-11.2 3.4-2.3 7.1-5.8 10.2-10.8z"/>
  {badge_dot}
</svg>
"""


def build_dark_favicon_svg_for_raster(svg_text: str) -> str:
    """Resolve light-theme classes inline for clean 32x32 PNG rasterization."""
    return (
        svg_text.replace('class="ring"', 'stroke="#0F172A" fill="none"')
        .replace('class="hands"', 'fill="#0F172A"')
        .replace('class="petal-main"', 'fill="#E11D48"')
        .replace('class="petal-warm"', 'fill="#F59E0B"')
        .replace('class="petal-cool"', 'fill="#2563EB"')
        .replace('class="ops-dot"', 'fill="#E11D48" stroke="#FFFFFF" stroke-width="2"')
    )


def rasterize_svg_png(svg_text: str, out_path: Path, size: int = 32) -> bool:
    """Rasterize SVG cleanly using sharp (libvips) if node_modules/sharp is present."""
    sharp_dir = ROOT / "backend" / "node_modules" / "sharp"
    node_bin = shutil.which("node")
    if not sharp_dir.exists() or not node_bin:
        return False

    resolved_svg = build_dark_favicon_svg_for_raster(svg_text)
    script = (
        "const sharp = require('./backend/node_modules/sharp');"
        "const fs = require('fs');"
        "const svg = fs.readFileSync(0);"
        f"sharp(svg).resize({size}, {size}).png({{ compressionLevel: 9 }}).toFile({json.dumps(str(out_path))})"
        ".catch(e => { console.error(e); process.exit(1); });"
    )
    subprocess.run([node_bin, "-e", script], input=resolved_svg.encode("utf-8"), cwd=ROOT, check=True)
    return True


def build():
    print("Loading source ELITE logo...")
    raw_elite = Image.open(ELITE_SOURCE)
    cropped_elite = raw_elite.crop(EMBLEM_BOX)

    print("Removing white background (decontaminated alpha)...")
    elite_light = square_pad(remove_white_bg_decontaminated(cropped_elite), pad_ratio=0.025)
    elite_dark = make_dark_theme_variant(elite_light)

    WEB_PUBLIC.mkdir(parents=True, exist_ok=True)
    ADMIN_PUBLIC.mkdir(parents=True, exist_ok=True)

    # Save 512x512 transparent logos (light + dark) in both web & admin
    for target_dir in (WEB_PUBLIC, ADMIN_PUBLIC):
        save_png_and_webp(elite_light, target_dir / "elite-logo.png", target_dir / "elite-logo.webp", (512, 512))
        save_png_and_webp(elite_dark, target_dir / "elite-logo-dark.png", target_dir / "elite-logo-dark.webp", (512, 512))

    # Clean SASI banner logo (light + dark) for web
    if SASI_SOURCE.exists():
        print("Processing SASI logo...")
        raw_sasi = Image.open(SASI_SOURCE)
        sasi_light = remove_white_bg_decontaminated(raw_sasi)
        bbox = sasi_light.getbbox()
        if bbox:
            sasi_light = sasi_light.crop(bbox)
        sasi_dark = make_dark_theme_variant(sasi_light, brighten_navy_text=True)
        save_png_and_webp(sasi_light, WEB_PUBLIC / "sasi-logo.png", WEB_PUBLIC / "sasi-logo.webp")
        save_png_and_webp(sasi_dark, WEB_PUBLIC / "sasi-logo-dark.png", WEB_PUBLIC / "sasi-logo-dark.webp")

    # Vector favicons
    web_svg = build_favicon_svg(is_admin=False)
    admin_svg = build_favicon_svg(is_admin=True)
    (WEB_PUBLIC / "favicon.svg").write_text(web_svg)
    (ADMIN_PUBLIC / "favicon.svg").write_text(admin_svg)

    # 32x32 PNG favicons
    if not rasterize_svg_png(web_svg, WEB_PUBLIC / "favicon-32.png", 32):
        elite_light.resize((32, 32), Image.LANCZOS).save(WEB_PUBLIC / "favicon-32.png", optimize=True)
    if not rasterize_svg_png(admin_svg, ADMIN_PUBLIC / "favicon-32.png", 32):
        elite_light.resize((32, 32), Image.LANCZOS).save(ADMIN_PUBLIC / "favicon-32.png", optimize=True)

    # Apple touch icon (180x180 opaque dark-slate backdrop so iOS never adds black border)
    apple_bg = Image.new("RGBA", (180, 180), (15, 23, 42, 255))
    apple_mark = elite_dark.resize((148, 148), Image.LANCZOS)
    apple_bg.paste(apple_mark, (16, 16), apple_mark)
    apple_icon = apple_bg.convert("RGB")
    apple_icon.save(WEB_PUBLIC / "apple-touch-icon.png", optimize=True)
    apple_icon.save(ADMIN_PUBLIC / "apple-touch-icon.png", optimize=True)

    # Transparent PWA icons (192x192 & 512x512)
    icon192 = elite_light.resize((192, 192), Image.LANCZOS)
    icon512 = elite_light.resize((512, 512), Image.LANCZOS)
    icon192.save(WEB_PUBLIC / "icon-192.png", optimize=True)
    icon512.save(WEB_PUBLIC / "icon-512.png", optimize=True)
    icon192.save(ADMIN_PUBLIC / "icon-192.png", optimize=True)
    icon512.save(ADMIN_PUBLIC / "icon-512.png", optimize=True)

    # Web & Admin manifests
    web_manifest = {
        "name": "ELITE Student Portal",
        "short_name": "ELITE",
        "description": "SASI Institute of Technology - Department of IT",
        "start_url": "/",
        "display": "standalone",
        "background_color": "#0F172A",
        "theme_color": "#E11D48",
        "icons": [
            {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        ],
    }
    (WEB_PUBLIC / "site.webmanifest").write_text(json.dumps(web_manifest, indent=2))

    admin_manifest = {
        **web_manifest,
        "name": "ELITE Admin Portal",
        "short_name": "ELITE Admin",
        "start_url": "/admin/",
        "icons": [
            {"src": "/admin/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "/admin/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        ],
    }
    (ADMIN_PUBLIC / "site.webmanifest").write_text(json.dumps(admin_manifest, indent=2))

    print("Done generating transparent logos, favicons, and manifests.")


if __name__ == "__main__":
    build()
