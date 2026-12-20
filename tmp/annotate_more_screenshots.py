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
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/calibrib.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_arrow_callout(draw, num, label, target, origin, scale=1.0):
    tx, ty = target
    ox, oy = origin
    dx, dy = tx - ox, ty - oy
    dist = math.hypot(dx, dy) or 1.0
    ux, uy = dx / dist, dy / dist

    radius = int(17 * scale)
    head_len = int(18 * scale)
    head_w = int(10 * scale)
    line_w = max(3, int(4.5 * scale))

    # Start slightly outside the badge
    sx = ox + ux * (radius + 2)
    sy = oy + uy * (radius + 2)
    # Arrowhead base slightly before target tip
    bx = tx - ux * head_len
    by = ty - uy * head_len

    # White halo under shaft & arrowhead
    draw.line([(sx, sy), (bx, by)], fill=WHITE, width=line_w + 4)
    px, py = -uy, ux
    poly_halo = [
        (tx + ux * 2, ty + uy * 2),
        (bx + px * (head_w + 2.5), by + py * (head_w + 2.5)),
        (bx - px * (head_w + 2.5), by - py * (head_w + 2.5)),
    ]
    draw.polygon(poly_halo, fill=WHITE)

    # Red shaft & arrowhead
    draw.line([(sx, sy), (bx, by)], fill=RED, width=line_w)
    poly = [
        (tx, ty),
        (bx + px * head_w, by + py * head_w),
        (bx - px * head_w, by - py * head_w),
    ]
    draw.polygon(poly, fill=RED)

    # Number badge circle
    draw.ellipse(
        [ox - radius - 2, oy - radius - 2, ox + radius + 2, oy + radius + 2],
        fill=WHITE,
    )
    draw.ellipse([ox - radius, oy - radius, ox + radius, oy + radius], fill=MAROON)
    f_num = load_font(int(18 * scale))
    nb = draw.textbbox((0, 0), str(num), font=f_num)
    nw, nh = nb[2] - nb[0], nb[3] - nb[1]
    draw.text((ox - nw / 2, oy - nh / 2 - nb[1]), str(num), fill=WHITE, font=f_num)

    # Pill label placed away from target side
    if label:
        f_lbl = load_font(int(13 * scale))
        lb = draw.textbbox((0, 0), label, font=f_lbl)
        lw, lh = lb[2] - lb[0], lb[3] - lb[1]
        pad_x, pad_y = int(8 * scale), int(4 * scale)
        pill_w = lw + pad_x * 2
        pill_h = lh + pad_y * 2

        if ox < 720 * scale if scale == 1.0 else (ox < 390 or (num == 3 and label == "Change Photo")):
            plx = ox + radius + int(8 * scale)
        else:
            plx = ox - radius - int(8 * scale) - pill_w
        ply = oy - pill_h / 2

        draw.rounded_rectangle(
            [plx - 1, ply - 1, plx + pill_w + 1, ply + pill_h + 1],
            radius=int(pill_h / 2),
            fill=WHITE,
        )
        draw.rounded_rectangle(
            [plx, ply, plx + pill_w, ply + pill_h],
            radius=int(pill_h / 2),
            fill=DARK,
        )
        draw.text((plx + pad_x, ply + pad_y - lb[1]), label, fill=WHITE, font=f_lbl)


def annotate(src_path, dst_path, callouts, scale=1.0):
    img = Image.open(src_path).convert("RGBA")
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for num, label, target, origin in callouts:
        draw_arrow_callout(draw, num, label, target, origin, scale=scale)
    out = Image.alpha_composite(img, overlay).convert("RGB")
    out.save(dst_path, quality=95)
    print(f"Saved {dst_path.relative_to(ROOT)} ({len(callouts)} arrows)")


MOBILE_SPECS = {
    "m08-mobile-ediary.png": [
        (1, "Menu", (72, 212), (160, 318)),
        (2, "Record Diary", (360, 695), (560, 595)),
        (3, "Class Stream", (305, 862), (150, 965)),
    ],
    "m09-mobile-messages.png": [
        (1, "Menu", (72, 212), (160, 318)),
        (2, "Unread", (120, 524), (360, 524)),
        (3, "Search Staff", (390, 672), (240, 775)),
    ],
    "m10-mobile-profile.png": [
        (1, "Edit Info", (195, 698), (110, 590)),
        (2, "Request Edit", (550, 698), (645, 590)),
        (3, "Change Photo", (208, 972), (430, 972)),
        (4, "Security Tab", (602, 1618), (540, 1495)),
    ],
}

DESKTOP_SPECS = {
    "01-landing-page.png": [
        (1, "Sign In", (1204, 42), (1035, 130)),
        (2, "School Portal Login", (216, 680), (430, 755)),
    ],
    "05-header-term-dropdown.png": [
        (1, "Term Switcher", (358, 86), (545, 140)),
        (2, "Active Term", (432, 272), (650, 272)),
    ],
    "06-header-profile-menu.png": [
        (1, "Profile Menu", (1315, 34), (1085, 85)),
        (2, "My Profile", (1280, 188), (1055, 188)),
        (3, "Change Password", (1280, 330), (1040, 330)),
        (4, "Sign Out", (1280, 378), (1085, 412)),
    ],
    "11-school-geofencing.png": [
        (1, "Refresh GPS", (1340, 185), (1130, 185)),
        (2, "Clock-In Lock", (1295, 305), (1055, 305)),
        (3, "Today's Status", (475, 528), (475, 650)),
    ],
    "22-formative-assessments.png": [
        (1, "Record Assessment", (1092, 222), (1250, 148)),
        (2, "Class Filter", (415, 322), (350, 415)),
        (3, "Stream Filter", (700, 322), (630, 415)),
        (4, "Learning Area", (985, 322), (915, 415)),
        (5, "Find Learner", (1265, 322), (1205, 415)),
    ],
    "24-master-broadsheet.png": [
        (1, "Download PDF", (1075, 290), (1240, 210)),
        (2, "Stream", (435, 568), (435, 470)),
        (3, "Recalculate", (1295, 568), (1110, 470)),
    ],
    "26-cbe-report-cards.png": [
        (1, "Print / PDF", (918, 174), (740, 118)),
        (2, "Sign Report", (1330, 174), (1180, 118)),
        (3, "Learner", (805, 288), (650, 355)),
        (4, "Auto-Compile", (1335, 288), (1150, 355)),
    ],
    "27-ediary-assignments.png": [
        (1, "Record Homefun", (1250, 164), (1040, 232)),
        (2, "Class Stream", (488, 245), (675, 315)),
    ],
    "29-staff-messages.png": [
        (1, "Unread", (1375, 160), (1205, 160)),
        (2, "Search Staff", (430, 238), (645, 238)),
    ],
}


def main():
    for fname, callouts in MOBILE_SPECS.items():
        annotate(SHOT_DIR / "mobile" / fname, MOBILE_OUT / fname, callouts, scale=1.25)
    for fname, callouts in DESKTOP_SPECS.items():
        annotate(SHOT_DIR / fname, DESKTOP_OUT / fname, callouts, scale=1.0)


if __name__ == "__main__":
    main()
