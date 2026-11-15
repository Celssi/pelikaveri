#!/usr/bin/env python3
"""Generate Pelikaveri favicon, PWA icons, maskable icons, and iOS splash screens."""

from __future__ import annotations

import io
import struct
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
ICONS = PUBLIC / "icons"
SPLASH = PUBLIC / "splash"

INDIGO = (49, 46, 129, 255)
CREAM = (250, 246, 238, 255)
PIP = (49, 46, 129, 255)

ANY_SIZES = (16, 32, 48, 72, 96, 128, 144, 152, 180, 192, 256, 384, 512)
MASKABLE_SIZES = (192, 512)
SPLASH_DEVICES = (
    (320, 568, 2),
    (375, 667, 2),
    (414, 736, 3),
    (375, 812, 3),
    (414, 896, 2),
    (414, 896, 3),
    (390, 844, 3),
    (428, 926, 3),
    (393, 852, 3),
    (430, 932, 3),
    (402, 874, 3),
    (440, 956, 3),
    (768, 1024, 2),
    (834, 1112, 2),
    (834, 1194, 2),
    (1024, 1366, 2),
)


def die(canvas: Image.Image, margin: float) -> None:
    draw = ImageDraw.Draw(canvas)
    size = canvas.width
    box = (margin, margin, size - margin, size - margin)
    radius = (size - margin * 2) * 0.18
    draw.rounded_rectangle(box, radius=radius, fill=CREAM)
    inner = size - margin * 2
    positions = {
        0: (0.28, 0.28),
        1: (0.72, 0.28),
        2: (0.50, 0.50),
        3: (0.28, 0.72),
        4: (0.72, 0.72),
    }
    pip = max(inner * 0.075, 2)
    for x, y in positions.values():
        cx = margin + inner * x
        cy = margin + inner * y
        draw.ellipse((cx - pip, cy - pip, cx + pip, cy + pip), fill=PIP)


def compose(size: int, margin_ratio: float, background: tuple[int, int, int, int]) -> Image.Image:
    image = Image.new("RGBA", (size, size), background)
    die(image, size * margin_ratio)
    return image


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=True)


def write_favicon(master: Image.Image) -> None:
    images = [master.resize((size, size), Image.Resampling.LANCZOS) for size in (16, 32, 48)]
    entries: list[tuple[int, int, bytes]] = []
    for image in images:
        buffer = io.BytesIO()
        image.save(buffer, format="PNG")
        data = buffer.getvalue()
        width, height = image.size
        entries.append((width if width < 256 else 0, height if height < 256 else 0, data))

    offset = 6 + 16 * len(entries)
    with (PUBLIC / "favicon.ico").open("wb") as handle:
        handle.write(struct.pack("<HHH", 0, 1, len(entries)))
        blobs: list[bytes] = []
        for width, height, data in entries:
            handle.write(struct.pack("<BBBBHHII", width, height, 0, 0, 1, 32, len(data), offset))
            blobs.append(data)
            offset += len(data)
        for data in blobs:
            handle.write(data)


def main() -> None:
    ICONS.mkdir(parents=True, exist_ok=True)
    master = compose(1024, 0.16, INDIGO)
    for size in ANY_SIZES:
        image = master.resize((size, size), Image.Resampling.LANCZOS)
        save_png(image, ICONS / f"icon-{size}x{size}.png")
    apple = master.resize((180, 180), Image.Resampling.LANCZOS)
    save_png(apple, ICONS / "apple-touch-icon.png")
    save_png(apple, PUBLIC / "apple-touch-icon.png")
    save_png(master.resize((32, 32), Image.Resampling.LANCZOS), ICONS / "favicon-32x32.png")
    save_png(master.resize((16, 16), Image.Resampling.LANCZOS), ICONS / "favicon-16x16.png")
    for size in MASKABLE_SIZES:
        save_png(compose(size, 0.28, INDIGO), ICONS / f"maskable-{size}x{size}.png")
    write_favicon(master)

    SPLASH.mkdir(parents=True, exist_ok=True)
    for css_w, css_h, ratio in SPLASH_DEVICES:
        width, height = css_w * ratio, css_h * ratio
        canvas = Image.new("RGBA", (width, height), CREAM)
        mark = max(int(min(width, height) * 0.22), 96)
        icon = master.resize((mark, mark), Image.Resampling.LANCZOS)
        canvas.alpha_composite(icon, ((width - mark) // 2, (height - mark) // 2))
        save_png(canvas, SPLASH / f"apple-splash-{width}x{height}.png")
    print(f"Wrote icons to {ICONS} and splashes to {SPLASH}")


if __name__ == "__main__":
    main()
