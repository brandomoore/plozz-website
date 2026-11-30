"""Export finished Plozz compositions from Apple's local marketing bezels."""

import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageOps


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "src/assets/hero"

# Full Apple PNG canvas, screen layer origin and size from its companion PSD,
# then the largest useful export width. Keep the artwork's transparent margins.
FRAMES = {
    "ipad": ((2300, 3000), (118, 124), (2064, 2752), 900),
    "iphone": ((1350, 2760), (72, 69), (1206, 2622), 480),
}


def export(device, panel_dir, record, bezel_path=None):
    source = panel_dir / f"{device}-source.png"
    if hashlib.sha256(source.read_bytes()).hexdigest() != record["sha256"]:
        raise ValueError(f"{device} does not match the recorded App Store panel")
    capture = Image.open(source).crop(record["displayBounds"]).convert("RGBA")
    if device == "tv":
        capture.convert("RGB").save(OUTPUT / "tv-home.webp", lossless=True)
        return
    canvas, origin, screen, width = FRAMES[device]
    bezel = Image.open(bezel_path).convert("RGBA")
    if bezel.size != canvas or abs(capture.width - capture.height * screen[0] / screen[1]) > 1:
        raise ValueError(f"Incorrect bezel or capture dimensions for {device}")

    # Only the enclosed screen opening may reveal the capture. A rectangular
    # paste shows stray screenshot pixels outside the phone's rounded corners.
    mask = bezel.getchannel("A").point(lambda a: 0 if a == 255 else 255)
    center = (origin[0] + screen[0] // 2, origin[1] + screen[1] // 2)
    if mask.getpixel(center) != 255:
        raise ValueError(f"Expected a transparent screen opening for {device}")
    ImageDraw.floodfill(mask, center, 128)
    if mask.getpixel((0, 0)) == 128:
        raise ValueError(f"Screen opening is not enclosed for {device}")
    interior = mask.point(lambda a: 255 if a == 128 else 0)
    layer = Image.new("RGBA", canvas)
    layer.paste(ImageOps.pad(capture, screen, method=Image.Resampling.LANCZOS, color="black"), origin)
    layer.putalpha(ImageChops.multiply(layer.getchannel("A"), interior))
    layer.alpha_composite(bezel)
    layer.resize((width, round(width * canvas[1] / canvas[0])), Image.Resampling.LANCZOS).save(
        OUTPUT / f"{device}-home.webp", lossless=True
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--panels", type=Path, required=True, help="Directory of the three recorded store panels")
    for device in FRAMES:
        parser.add_argument(f"--{device}", type=Path, required=True, help="Apple's original bezel PNG")
    args = parser.parse_args()
    panels = json.loads((OUTPUT / "sources.json").read_text())["panels"]
    for device, record in panels.items():
        export(device, args.panels, record, getattr(args, device, None))
