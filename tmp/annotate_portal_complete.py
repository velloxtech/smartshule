import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SHOT_DIR = ROOT / "documentation" / "teacher-manual" / "screenshots"
DESKTOP_OUT = SHOT_DIR / "annotated"
MOBILE_OUT = SHOT_DIR / "mobile" / "annotated"
DESKTOP_OUT.mkdir(parents=True, exist_ok=True)
MOBILE_OUT.mkdir(parents=True, exist_ok=True)

RED = (214, 31, 44, 255)
MAROON = (121, 19, 41, 255)
DARK = (32, 32, 32, 240)
WHITE = (255, 255, 255, 255)


def load_font(size):
    for p in ["C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/calibrib.ttf"]:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def draw_arrow_callout(draw, num, label, target, origin, scale=1.0, pill_side=None):
    tx, ty = target
    ox, oy = origin
    dx, dy = tx - ox, ty - oy
    dist = math.hypot(dx, dy) or 1.0
    ux, uy = dx / dist, dy / dist

    radius = int(17 * scale)
    head_len = int(18 * scale)
    head_w = int(10 * scale)
    line_w = max(3, int(4.5 * scale))

    sx = ox + ux * (radius + 2)
    sy = oy + uy * (radius + 2)
    bx = tx - ux * head_len
    by = ty - uy * head_len

    draw.line([(sx, sy), (bx, by)], fill=WHITE, width=line_w + 4)
    px, py = -uy, ux
    draw.polygon([(tx + ux * 2, ty + uy * 2), (bx + px * (head_w + 2.5), by + py * (head_w + 2.5)), (bx - px * (head_w + 2.5), by - py * (head_w + 2.5))], fill=WHITE)
    draw.line([(sx, sy), (bx, by)], fill=RED, width=line_w)
    draw.polygon([(tx, ty), (bx + px * head_w, by + py * head_w), (bx - px * head_w, by - py * head_w)], fill=RED)

    draw.ellipse([ox - radius - 2, oy - radius - 2, ox + radius + 2, oy + radius + 2], fill=WHITE)
    draw.ellipse([ox - radius, oy - radius, ox + radius, oy + radius], fill=MAROON)
    f_num = load_font(int(18 * scale))
    nb = draw.textbbox((0, 0), str(num), font=f_num)
    draw.text((ox - (nb[2] - nb[0]) / 2, oy - (nb[3] - nb[1]) / 2 - nb[1]), str(num), fill=WHITE, font=f_num)

    if label:
        f_lbl = load_font(int(13 * scale))
        lb = draw.textbbox((0, 0), label, font=f_lbl)
        lw, lh = lb[2] - lb[0], lb[3] - lb[1]
        pad_x, pad_y = int(8 * scale), int(4 * scale)
        pill_w, pill_h = lw + pad_x * 2, lh + pad_y * 2
        if pill_side is None:
            side = "right" if ox < (tx if abs(tx - ox) > 20 else 720 * scale) and tx < ox else "right"
            # default away from target
            side = "right" if ox > tx else "left"
        else:
            side = pill_side
        plx = ox + radius + int(8 * scale) if side == "right" else ox - radius - int(8 * scale) - pill_w
        ply = oy - pill_h / 2
        draw.rounded_rectangle([plx - 1, ply - 1, plx + pill_w + 1, ply + pill_h + 1], radius=int(pill_h / 2), fill=WHITE)
        draw.rounded_rectangle([plx, ply, plx + pill_w, ply + pill_h], radius=int(pill_h / 2), fill=DARK)
        draw.text((plx + pad_x, ply + pad_y - lb[1]), label, fill=WHITE, font=f_lbl)


def annotate(src, dst, callouts, scale=1.0):
    img = Image.open(src).convert("RGBA")
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(ov)
    for item in callouts:
        if len(item) == 5:
            num, lbl, tgt, orig, side = item
        else:
            num, lbl, tgt, orig = item
            side = None
        draw_arrow_callout(dr, num, lbl, tgt, orig, scale=scale, pill_side=side)
    Image.alpha_composite(img, ov).convert("RGB").save(dst, quality=95)
    print(f"Annotated {dst.relative_to(ROOT)} ({len(callouts)} arrows)")


DESKTOP_SPECS = {
    "18-schemes-of-work.png": [
        (1, "Import Scheme", (1120, 155), (960, 232), "left"),
        (2, "New Scheme", (1340, 155), (1240, 232), "left"),
        (3, "Class Filter", (520, 250), (420, 325), "left"),
    ],
    "19-lesson-plans.png": [
        (1, "New Lesson Plan", (1345, 152), (1185, 228), "left"),
        (2, "Class Filter", (520, 250), (420, 325), "left"),
        (3, "Search Plans", (500, 425), (695, 425), "right"),
    ],
    "37-learning-areas.png": [
        (1, "Search Subject", (1205, 318), (1035, 318), "left"),
        (2, "Grade Filter", (1362, 318), (1265, 240), "left"),
        (3, "Subject Card", (450, 480), (450, 620), "right"),
    ],
    "38-strands-outcomes.png": [
        (1, "Add Strand", (1360, 152), (1175, 152), "left"),
        (2, "Grade Filter", (390, 256), (390, 345), "right"),
        (3, "Learning Area", (680, 256), (680, 345), "right"),
    ],
    "39-syllabus-planning.png": [
        (1, "Academic Year", (415, 338), (415, 420), "right"),
        (2, "Term", (700, 338), (700, 420), "right"),
        (3, "Coverage Tracking", (1345, 585), (1170, 585), "left"),
    ],
    "40-coverage-tracking.png": [
        (1, "Academic Year", (415, 338), (415, 420), "right"),
        (2, "Term", (700, 338), (700, 420), "right"),
        (3, "All Subjects", (1345, 515), (1185, 515), "left"),
    ],
    "41-visual-cbe.png": [
        (1, "Record Photo", (1295, 165), (1090, 242), "left"),
        (2, "Q&A / Gallery Tabs", (465, 232), (710, 232), "right"),
        (3, "Filter Desk", (515, 318), (515, 400), "right"),
    ],
    "42-document-serial-center.png": [
        (1, "Serial Code Input", (680, 360), (680, 465), "right"),
        (2, "Verify Serial", (1335, 360), (1170, 465), "left"),
    ],
}

MOBILE_SPECS = {
    "m14-mobile-classes-streams.png": [
        (1, "Menu", (72, 212), (160, 312), "right"),
        (2, "Grade Card", (250, 880), (420, 770), "right"),
    ],
    "m23-mobile-schemes-of-work.png": [
        (1, "Menu", (72, 212), (160, 312), "right"),
        (2, "Import Scheme", (215, 470), (455, 470), "right"),
        (3, "New Scheme", (215, 575), (455, 575), "right"),
    ],
    "m27-mobile-assessment-tools.png": [
        (1, "Menu", (72, 212), (160, 312), "right"),
        (2, "Create Assessment", (425, 720), (425, 845), "right"),
    ],
    "m36-mobile-document-serial.png": [
        (1, "Menu", (72, 212), (160, 312), "right"),
        (2, "Serial Input", (390, 890), (240, 785), "right"),
        (3, "Verify Serial", (390, 1020), (390, 1145), "right"),
    ],
}


def main():
    for f, specs in DESKTOP_SPECS.items():
        src = SHOT_DIR / f
        if src.exists():
            annotate(src, DESKTOP_OUT / f, specs, scale=1.0)
    for f, specs in MOBILE_SPECS.items():
        src = SHOT_DIR / "mobile" / f
        if src.exists():
            annotate(src, MOBILE_OUT / f, specs, scale=1.25)


if __name__ == "__main__":
    main()
