"""Export finished Plozz compositions from Apple's local marketing bezels."""

import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
MASTERS = ROOT / "screenshots-src"
OUTPUT = ROOT / "src/assets/hero"

# Full Apple PNG canvas, screen layer origin and size from its companion PSD,
# then the largest useful export width. Keep the artwork's transparent margins.
FRAMES = {
    "tv": ((4300, 2780), (103, 119), (3840, 2160), 1920),
    "ipad": ((2300, 3000), (118, 124), (2064, 2752), 900),
    "iphone": ((1350, 2760), (72, 69), (1206, 2622), 480),
}


def export(device, bezel_path, reviewed):
    canvas, origin, screen, width = FRAMES[device]
    name = f"plozz-demo-{device}-home"
    master = MASTERS / f"{name}.png"
    if hashlib.sha256(master.read_bytes()).hexdigest() != reviewed[name]:
        raise ValueError(f"{name} does not match the reviewed capture")
    bezel = Image.open(bezel_path).convert("RGBA")
    capture = Image.open(master).convert("RGBA")
    if bezel.size != canvas or capture.width * screen[1] != capture.height * screen[0]:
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
    layer.paste(capture.resize(screen, Image.Resampling.LANCZOS), origin)
    layer.putalpha(ImageChops.multiply(layer.getchannel("A"), interior))
    layer.alpha_composite(bezel)
    layer.resize((width, round(width * canvas[1] / canvas[0])), Image.Resampling.LANCZOS).save(
        OUTPUT / f"{device}-home.webp", lossless=True
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for device in FRAMES:
        parser.add_argument(f"--{device}", type=Path, required=True, help="Apple's original bezel PNG")
    paths = vars(parser.parse_args())
    reviewed = {s["name"]: s["sha256"] for s in json.loads(
        (MASTERS / "provenance.json").read_text()
    )["screenshots"] if s["reviewed"]}
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for device, path in paths.items():
        export(device, path, reviewed)
