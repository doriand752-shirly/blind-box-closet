"""
Build App Store screenshots from real device captures.

Sources: store/raw/*.jpg
Outputs: store/screenshots/{iphone67,ipad129}/*.png at exact ASC pixel sizes.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "store" / "raw"
OUT = ROOT / "store" / "screenshots"

SIZES = {
    "iphone67": (1290, 2796),
    "ipad129": (2048, 2732),
}

SHOTS = [
    "01-home.png",
    "02-checklist.png",
    "03-sheet.png",
    "04-community.png",
    "05-community-lists.png",
    "06-friends.png",
]


def cover_resize(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    tw, th = size
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = max(1, round(sw * scale)), max(1, round(sh * scale))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    return resized.crop((left, top, left + tw, top + th))


def fit_contain(im: Image.Image, size: tuple[int, int], fill: tuple[int, int, int]) -> Image.Image:
    tw, th = size
    sw, sh = im.size
    scale = min(tw / sw, th / sh)
    nw, nh = max(1, round(sw * scale)), max(1, round(sh * scale))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", size, fill)
    canvas.paste(resized, ((tw - nw) // 2, (th - nh) // 2))
    return canvas


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    for device, size in SIZES.items():
        out_dir = OUT / device
        out_dir.mkdir(parents=True, exist_ok=True)
        for old in out_dir.glob("*.png"):
            if old.name not in SHOTS:
                old.unlink()
                print(f"removed {old.relative_to(ROOT)}")
        for out_name in SHOTS:
            raw = RAW / out_name.replace(".png", ".jpg")
            if not raw.exists():
                raise FileNotFoundError(f"Missing screenshot: {raw}")
            im = Image.open(raw).convert("RGB")
            if im.size == size:
                framed = im
            elif device == "ipad129":
                framed = fit_contain(im, size, (244, 240, 232))
            else:
                framed = cover_resize(im, size)
            dest = out_dir / out_name
            framed.save(dest, format="PNG", optimize=True)
            print(f"wrote {dest.relative_to(ROOT)} {framed.size}")


if __name__ == "__main__":
    main()
