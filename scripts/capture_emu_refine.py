"""Refine emulator screenshots: open Smiski Series 1, own figures, recapture, strip Android chrome."""
from __future__ import annotations

import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache" / "emu-shots"
RAW = ROOT / "store" / "raw"
OUT = ROOT / "store" / "screenshots"
ADB = "adb"


def adb(*args: str) -> None:
    subprocess.run([ADB, *args], check=True, capture_output=True)


def dump() -> ET.Element:
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    adb("pull", "/sdcard/ui.xml", str(CACHE / "ui.xml"))
    return ET.parse(CACHE / "ui.xml").getroot()


def bounds(node: ET.Element):
    m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.attrib["bounds"])
    return tuple(map(int, m.groups()))


def center(b):
    return (b[0] + b[2]) // 2, (b[1] + b[3]) // 2


def find(root, text, contains=False):
    for n in root.iter("node"):
        t = n.attrib.get("text") or ""
        if contains and text.lower() in t.lower():
            return n
        if not contains and t == text:
            return n
    return None


def tap_text(text, contains=False, wait=1.0):
    root = dump()
    n = find(root, text, contains)
    if n is None:
        print("! missing", text)
        return False
    x, y = center(bounds(n))
    print("tap", text, x, y)
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)
    return True


def tap(x, y, wait=0.4):
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)


def shot(name: str) -> Path:
    remote = f"/sdcard/{name}.png"
    local = CACHE / f"{name}.png"
    adb("shell", "screencap", "-p", remote)
    adb("pull", remote, str(local))
    print("shot", local)
    return local


def strip_android_chrome(im: Image.Image) -> Image.Image:
    """Crop system status bar + gesture hint; keep in-app tab bar."""
    w, h = im.size
    top = int(h * 0.035)  # status bar
    bottom = int(h * 0.985)  # gesture pill only
    return im.crop((0, top, w, bottom))


def cover(im: Image.Image, size):
    tw, th = size
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = max(1, round(sw * scale)), max(1, round(sh * scale))
    r = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left, top = (nw - tw) // 2, (nh - th) // 2
    return r.crop((left, top, left + tw, top + th))


def main():
    CACHE.mkdir(parents=True, exist_ok=True)

    # Ensure on Smiski checklist
    tap_text("Smiski", contains=True, wait=1.5) or tap_text("Smiskis", contains=True, wait=1.5)
    time.sleep(1.0)

    # Collapse any open series, then open Series 1
    root = dump()
    s1 = find(root, "Series 1", contains=False) or find(root, "Series 1", contains=True)
    if s1 is not None:
        x, y = center(bounds(s1))
        tap(x, y, 1.2)

    # Tap checkboxes on first row of figure cards (top-right of tiles)
    # Approximate positions for 1290x2796 after Series 1 expands under ~1200y
    for x, y in [
        (470, 1380),
        (750, 1380),
        (1030, 1380),
        (470, 1680),
        (750, 1680),
        (1030, 1680),
        (470, 1980),
        (750, 1980),
        (1030, 1980),
    ]:
        tap(x, y, 0.25)
    time.sleep(0.8)
    checklist = shot("02-checklist")

    # Scroll down a bit for denser grid
    adb("shell", "input", "swipe", "650", "2000", "650", "1100", "350")
    time.sleep(0.8)
    progress = shot("03-progress")

    # Back to home for owned counts
    tap_text("Accueil", contains=True, wait=1.5) or tap(320, 2686, 1.5)
    time.sleep(1.2)
    home = shot("01-home")

    sizes = {"iphone67": (1290, 2796), "ipad129": (2048, 2732)}
    mapping = {
        "01-home.png": home,
        "02-checklist.png": checklist,
        "03-progress.png": progress,
    }
    RAW.mkdir(parents=True, exist_ok=True)
    for name, src in mapping.items():
        im = strip_android_chrome(Image.open(src).convert("RGB"))
        # Soft cream pad restored to exact ratio via cover
        im.save(RAW / name.replace(".png", ".jpg"), quality=92)
        for device, size in sizes.items():
            dest = OUT / device / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            cover(im, size).save(dest, format="PNG", optimize=True)
            print("wrote", dest.relative_to(ROOT), cover(im, size).size)


if __name__ == "__main__":
    main()
