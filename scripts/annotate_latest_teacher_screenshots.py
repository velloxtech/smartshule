from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "documentation/user-manuals/screenshots"
DASHBOARD = ROOT / "docs/audits/evidence/after/TEACHER-dashboard-1440.png"
ATTENDANCE = ROOT / "docs/audits/evidence/after/TEACHER-attendance-register-1440.png"

FONT_PATH = Path("C:/Windows/Fonts/arial.ttf")
FONT_BOLD_PATH = Path("C:/Windows/Fonts/arialbd.ttf")


def font(size, bold=False):
    path = FONT_BOLD_PATH if bold else FONT_PATH
    return ImageFont.truetype(str(path), size) if path.exists() else ImageFont.load_default()


def arrow(draw, start, end, color=(122, 28, 53), width=8):
    draw.line([start, end], fill=color, width=width)
    x1, y1 = start
    x2, y2 = end
    dx, dy = x2 - x1, y2 - y1
    length = max((dx * dx + dy * dy) ** 0.5, 1)
    ux, uy = dx / length, dy / length
    px, py = -uy, ux
    size = 28
    left = (x2 - ux * size + px * size * 0.55, y2 - uy * size + py * size * 0.55)
    right = (x2 - ux * size - px * size * 0.55, y2 - uy * size - py * size * 0.55)
    draw.polygon([end, left, right], fill=color)


def callout(draw, number, label, target, box, color=(122, 28, 53)):
    x, y = box
    text_font = font(28, True)
    small_font = font(23, False)
    bbox = draw.multiline_textbbox((0, 0), label, font=small_font, spacing=4)
    w = max(180, bbox[2] - bbox[0] + 76)
    h = bbox[3] - bbox[1] + 58
    draw.rounded_rectangle((x, y, x + w, y + h), radius=18, fill=(255, 248, 250), outline=color, width=5)
    draw.ellipse((x + 16, y + 15, x + 58, y + 57), fill=color)
    draw.text((x + 29, y + 18), str(number), font=font(23, True), fill="white", anchor="ma")
    draw.multiline_text((x + 72, y + 15), label, font=small_font, fill=(30, 30, 30), spacing=4)
    arrow(draw, (x + w / 2, y + h), target, color=color)


def make(source, destination, annotations):
    image = Image.open(source).convert("RGB")
    draw = ImageDraw.Draw(image)
    for number, label, target, box in annotations:
        callout(draw, number, label, target, box)
    image.save(destination, quality=95)


make(
    DASHBOARD,
    OUT / "latest_teacher_step_01_identity.png",
    [(1, "Profile / role", (1350, 55), (1000, 140))],
)
make(
    DASHBOARD,
    OUT / "latest_teacher_step_02_dashboard.png",
    [(1, "Welcome + active term", (460, 145), (70, 350)),
     (2, "Clock-in status", (1250, 315), (1000, 430))],
)
make(
    ATTENDANCE,
    OUT / "latest_teacher_step_03_attendance.png",
    [(1, "Assigned class / date", (600, 215), (70, 320)),
     (2, "Mark learner status", (760, 650), (1000, 740)),
     (3, "Save attendance", (1270, 215), (930, 320))],
)
make(
    DASHBOARD,
    OUT / "latest_teacher_step_04_formative.png",
    [(1, "Upload Marks", (1310, 140), (850, 320)),
     (2, "Marks / evaluation card", (760, 420), (70, 650))],
)
make(
    DASHBOARD,
    OUT / "latest_teacher_step_05_summative.png",
    [(1, "Upload Marks", (1310, 140), (850, 320)),
     (2, "CBC marks recorded", (780, 420), (70, 650))],
)
make(
    DASHBOARD,
    OUT / "latest_teacher_step_06_scheme.png",
    [(1, "Syllabus Coverage Plan", (1160, 140), (820, 320)),
     (2, "Scheme of Work", (1050, 570), (70, 700))],
)
make(
    DASHBOARD,
    OUT / "latest_teacher_step_07_records.png",
    [(1, "Work Plan / Lesson Plan", (850, 570), (70, 700)),
     (2, "Digital Diary & Media", (150, 600), (850, 780))],
)
make(
    DASHBOARD,
    OUT / "latest_teacher_step_08_timetable.png",
    [(1, "My Timetable", (1130, 570), (70, 700)),
     (2, "Teaching schedule", (560, 760), (850, 850))],
)
make(
    ATTENDANCE,
    OUT / "latest_teacher_step_09_salary.png",
    [(1, "Salary Payment Acknowledgement", (130, 700), (500, 760))],
)

print("Created annotated latest teacher screenshots in", OUT)
