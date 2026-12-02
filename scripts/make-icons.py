#!/usr/bin/env python3
"""Draws the app icon: an emerald dome with a crescent, against a rising sun.

Writes assets/images/*.png. Requires rsvg-convert (brew install librsvg) and ImageMagick.
No four-pointed sparkles or crossing lines: at icon size they read as crosses.
"""
import pathlib
import subprocess
import tempfile

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "images"

GROUND = "#07363A"

DEFS = """
<linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#FFF9EA"/><stop offset="1" stop-color="#F1DDB0"/>
</linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#FFD36B"/><stop offset="1" stop-color="#F29A4A"/>
</linearGradient>
<linearGradient id="green" x1="0.15" y1="0" x2="0.75" y2="1">
  <stop offset="0" stop-color="#1F8C75"/><stop offset="1" stop-color="#07403C"/>
</linearGradient>
<linearGradient id="gold" x1="0.1" y1="0" x2="0.8" y2="1">
  <stop offset="0" stop-color="#FFF1C1"/><stop offset="0.45" stop-color="#F4C75A"/><stop offset="1" stop-color="#C4851A"/>
</linearGradient>
"""

BACKGROUND = '<rect width="1024" height="1024" fill="url(#ivory)"/>'


def onion(cx, base, half, top):
    """A pointed onion dome."""
    h = base - top
    return (
        f"M{cx - half} {base}C{cx - half * 1.12} {base - h * 0.42} {cx - half * 0.55} {base - h * 0.62} "
        f"{cx - half * 0.2} {base - h * 0.78}C{cx - half * 0.08} {base - h * 0.85} {cx} {base - h * 0.92} {cx} {top}"
        f"C{cx} {base - h * 0.92} {cx + half * 0.08} {base - h * 0.85} {cx + half * 0.2} {base - h * 0.78}"
        f"C{cx + half * 0.55} {base - h * 0.62} {cx + half * 1.12} {base - h * 0.42} {cx + half} {base}Z"
    )


def pointed(cx, base, half, height):
    """A pointed arch opening."""
    return (
        f"M{cx - half} {base}V{base - height * 0.55}"
        f"C{cx - half} {base - height * 0.78} {cx - half * 0.45} {base - height * 0.88} {cx} {base - height}"
        f"C{cx + half * 0.45} {base - height * 0.88} {cx + half} {base - height * 0.78} {cx + half} {base - height * 0.55}"
        f"V{base}Z"
    )


WINDOWS = "".join(f'<path d="{pointed(x, 778, 21, 70)}"/>' for x in (368, 440, 512, 584, 656))


def crescent(cx, cy, r, ox, oy, orad, fill):
    return (
        f'<mask id="moon" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">'
        f'<rect width="1024" height="1024" fill="#fff"/><circle cx="{ox}" cy="{oy}" r="{orad}" fill="#000"/></mask>'
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" mask="url(#moon)"/>'
    )


def mosque(fill, cornice):
    return (
        f'<path d="{onion(512, 668, 242, 252)}" fill="{fill}"/>'
        + crescent(512, 206, 54, 538, 184, 47, fill)
        + f'<rect x="262" y="662" width="500" height="34" rx="10" fill="{cornice}"/>'
        + f'<rect x="300" y="694" width="424" height="120" fill="{fill}"/>'
    )


def scene():
    """Sun, dome and ground. The ground runs far past the canvas so the scene can be scaled down."""
    return (
        '<circle cx="512" cy="520" r="332" fill="url(#sun)"/>'
        + mosque("url(#green)", "#0A4A43")
        + f'<g fill="#FFE7AE">{WINDOWS}</g>'
        + f'<rect x="-1024" y="806" width="3072" height="1024" fill="{GROUND}"/>'
        + '<rect x="-1024" y="806" width="3072" height="14" fill="#E3AC3F"/>'
    )


def medallion():
    """The icon as a disc, for backgrounds of any colour. The rim keeps the ground apart from a dark one."""
    return (
        f'<clipPath id="disc"><circle cx="512" cy="512" r="440"/></clipPath><g clip-path="url(#disc)">{BACKGROUND}{scene()}</g>'
        '<circle cx="512" cy="512" r="440" fill="none" stroke="#E3AC3F" stroke-width="12"/>'
    )


def silhouette():
    """One-colour version for themed icons. The windows are holes."""
    return (
        '<mask id="windows" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">'
        f'<rect width="1024" height="1024" fill="#fff"/><g fill="#000">{WINDOWS}</g></mask>'
        f'<g mask="url(#windows)">{mosque("#fff", "#fff")}</g>'
    )


def status_bar_mark():
    """A larger crescent and a single door: small windows turn to noise at 24dp."""
    return (
        '<mask id="door" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">'
        f'<rect width="1024" height="1024" fill="#fff"/><path d="{pointed(512, 900, 62, 170)}" fill="#000"/></mask>'
        + crescent(512, 190, 112, 566, 146, 96, "#fff")
        + f'<g mask="url(#door)" fill="#fff"><path d="{onion(512, 708, 290, 296)}"/>'
        '<rect x="196" y="696" width="632" height="52" rx="14"/><rect x="244" y="744" width="536" height="156"/></g>'
    )


def centred(body, scale, middle=512):
    """Scales about a point of the drawing and puts that point at the centre of the canvas."""
    return f'<g transform="translate(512 512) scale({scale}) translate(-512 -{middle})">{body}</g>'


def render(name, size, body, opaque=False):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>{DEFS}</defs>{body}</svg>'
    target = OUT / f"{name}.png"
    with tempfile.TemporaryDirectory() as tmp:
        source = pathlib.Path(tmp) / f"{name}.svg"
        source.write_text(svg)
        subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), str(source), "-o", str(target)], check=True)
    if opaque:  # The App Store rejects an icon with an alpha channel.
        subprocess.run(["magick", str(target), "-alpha", "off", str(target)], check=True)


OUT.mkdir(parents=True, exist_ok=True)
render("icon", 1024, BACKGROUND + scene(), opaque=True)
render("adaptive-background", 1024, BACKGROUND)
# Scaled so the dome stays inside the circle that Android launchers cut out.
render("adaptive-foreground", 1024, centred(scene(), 0.7))
render("adaptive-monochrome", 1024, centred(silhouette(), 0.74, 483))
render("splash-icon", 512, medallion())
render("notification-icon", 96, centred(status_bar_mark(), 1.12, 489))
