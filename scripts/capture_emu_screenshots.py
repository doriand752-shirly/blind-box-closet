"""Navigate Blind Box Closet on a connected Android emulator and capture real screenshots."""
from __future__ import annotations

import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache" / "emu-shots"
RAW = ROOT / "store" / "raw"
OUT = ROOT / "store" / "screenshots"
ADB = "adb"


def run(args: list[str], check=True) -> subprocess.CompletedProcess:
    return subprocess.run(args, check=check, capture_output=True)


def adb(*args: str, check=True) -> subprocess.CompletedProcess:
    return run([ADB, *args], check=check)


def dump_ui() -> ET.Element:
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    adb("pull", "/sdcard/ui.xml", str(CACHE / "ui.xml"))
    return ET.parse(CACHE / "ui.xml").getroot()


def bounds(node: ET.Element) -> tuple[int, int, int, int]:
    m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.attrib.get("bounds", ""))
    if not m:
        raise ValueError("no bounds")
    return tuple(map(int, m.groups()))  # type: ignore


def center(b: tuple[int, int, int, int]) -> tuple[int, int]:
    return (b[0] + b[2]) // 2, (b[1] + b[3]) // 2


def find_by_text(root: ET.Element, text: str, contains=False) -> ET.Element | None:
    for n in root.iter("node"):
        t = n.attrib.get("text") or ""
        if contains and text.lower() in t.lower():
            return n
        if not contains and t == text:
            return n
    return None


def tap_text(text: str, contains=False, wait=1.2) -> bool:
    root = dump_ui()
    n = find_by_text(root, text, contains=contains)
    if n is None:
        print(f"! not found: {text}")
        return False
    x, y = center(bounds(n))
    print(f"tap {text!r} @ {x},{y}")
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)
    return True


def tap_xy(x: int, y: int, wait=1.0) -> None:
    print(f"tap xy {x},{y}")
    adb("shell", "input", "tap", str(x), str(y))
    time.sleep(wait)


def screenshot(name: str) -> Path:
    remote = f"/sdcard/{name}.png"
    local = CACHE / f"{name}.png"
    adb("shell", "screencap", "-p", remote)
    adb("pull", remote, str(local))
    print(f"shot {local.relative_to(ROOT)} ({local.stat().st_size} bytes)")
    return local


def texts() -> list[str]:
    root = dump_ui()
    out = []
    for n in root.iter("node"):
        t = (n.attrib.get("text") or "").strip()
        if t:
            out.append(t)
    return out


def wait_for(text: str, timeout=40, contains=True) -> bool:
    t0 = time.time()
    while time.time() - t0 < timeout:
        ts = texts()
        for t in ts:
            if (contains and text.lower() in t.lower()) or (not contains and t == text):
                print(f"found {text!r}")
                return True
        time.sleep(1.2)
    print(f"timeout waiting for {text!r}; saw {ts[:12]}")
    return False


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    RAW.mkdir(parents=True, exist_ok=True)

    # Language
    if wait_for("Continue", timeout=20) or wait_for("Continuer", timeout=5):
        tap_text("Français") or tap_text("Fran") or True
        tap_text("Continue") or tap_text("Continuer")

    # Auth / guest
    if wait_for("sans compte", timeout=25) or wait_for("without", timeout=5) or wait_for("Continuer", timeout=5):
        if not (tap_text("sans compte", contains=True) or tap_text("without", contains=True)):
            # Fall back: last primary button
            tap_text("Continuer", contains=True) or tap_text("Continue", contains=True)

    # Onboarding brands
    if wait_for("collection", timeout=25) or wait_for("Smiski", timeout=10):
        for brand in ("Smiski", "Labubu", "Sonny"):
            tap_text(brand, contains=True, wait=0.4)
        tap_text("Continuer", contains=True) or tap_text("Continue", contains=True) or tap_text("Commencer", contains=True)

    # Home
    wait_for("Collections", timeout=30) or wait_for("Accueil", timeout=10)
    time.sleep(1.5)
    home = screenshot("01-home")

    # Open Smiski
    tap_text("Smiski", contains=True)
    wait_for("Main", timeout=20) or wait_for("Tous", timeout=10)
    time.sleep(1.0)

    # Expand first series if collapsed
    root = dump_ui()
    series = find_by_text(root, "Series", contains=True) or find_by_text(root, "Moving", contains=True)
    if series is not None:
        x, y = center(bounds(series))
        tap_xy(x, y, wait=1.5)

    # Own a few figures by tapping checkboxes roughly in the grid area
    # Grid starts ~ mid screen; tap top-right of first few cards
    for x, y in [(980, 1450), (1180, 1450), (420, 1750), (720, 1750), (1020, 1750), (420, 2050)]:
        tap_xy(x, y, wait=0.35)
    time.sleep(0.8)
    checklist = screenshot("02-checklist")

    # Scroll a bit for a denser progress view
    adb("shell", "input", "swipe", "650", "2100", "650", "900", "400")
    time.sleep(1.0)
    progress = screenshot("03-progress")

    # Also capture home again after ownership so counts look real
    tap_text("Accueil", contains=True) or tap_xy(320, 2680, wait=1.5)
    time.sleep(1.2)
    home2 = screenshot("01-home-owned")

    # Publish raw + ASC-sized outputs (already 1290x2796 on emulator)
    from PIL import Image

    mapping = {
        "01-home.png": home2 if home2.exists() else home,
        "02-checklist.png": checklist,
        "03-progress.png": progress,
    }
    sizes = {"iphone67": (1290, 2796), "ipad129": (2048, 2732)}

    def cover(im: Image.Image, size):
        tw, th = size
        sw, sh = im.size
        scale = max(tw / sw, th / sh)
        nw, nh = max(1, round(sw * scale)), max(1, round(sh * scale))
        r = im.resize((nw, nh), Image.Resampling.LANCZOS)
        left, top = (nw - tw) // 2, (nh - th) // 2
        return r.crop((left, top, left + tw, top + th))

    for name, src in mapping.items():
        im = Image.open(src).convert("RGB")
        raw_jpg = RAW / name.replace(".png", ".jpg")
        im.save(raw_jpg, quality=92)
        for device, size in sizes.items():
            dest = OUT / device / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            cover(im, size).save(dest, format="PNG", optimize=True)
            print(f"wrote {dest.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
