import os
import re
from pathlib import Path
from PIL import Image as PILImage
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch, cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle,
    PageBreak, KeepTogether, HRFlowable
)

ROOT = Path(os.getcwd())
MANUAL_DIR = ROOT / "documentation" / "teacher-manual"
LOGO_PATH = ROOT / "Frontend" / "smartshule" / "public" / "logo.png"

PRIMARY_HEX = "791329"
SOFT_BG_HEX = "FDF2F4"
PRIMARY_RGB = RGBColor(0x79, 0x13, 0x29)
DARK_RGB = RGBColor(0x2B, 0x2B, 0x2B)
MUTED_RGB = RGBColor(0x55, 0x55, 0x55)

PRIMARY_COLOR = colors.HexColor("#791329")
DARK_COLOR = colors.HexColor("#40000E")
TEXT_COLOR = colors.HexColor("#222222")
MUTED_COLOR = colors.HexColor("#5C5C5C")
SOFT_BG = colors.HexColor("#FDF2F4")
BORDER_COLOR = colors.HexColor("#E5CBD1")
LIGHT_GRAY = colors.HexColor("#F5F5F5")


def strip_md_inline(text):
    return re.sub(r'[`*]', '', re.sub(r'\*\*(.*?)\*\*', r'\1', text)).strip()


def md_to_rl(text):
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    text = re.sub(r'\*\*(.*?)\*\*', r'<b>\1</b>', text)
    text = re.sub(r'\*(.*?)\*', r'<i>\1</i>', text)
    text = re.sub(r'`(.*?)`', r'<font face="Courier" size="8.5" color="#791329">\1</font>', text)
    return text


def add_rich_runs(paragraph, text, base_size=10.5, base_color=DARK_RGB):
    for part in re.compile(r'(\*\*.*?\*\*|\*.*?\*|`.*?`)').split(text):
        if not part:
            continue
        if part.startswith('**') and part.endswith('**'):
            r = paragraph.add_run(part[2:-2]); r.bold = True; r.font.size = Pt(base_size); r.font.color.rgb = base_color
        elif part.startswith('*') and part.endswith('*'):
            r = paragraph.add_run(part[1:-1]); r.italic = True; r.font.size = Pt(base_size); r.font.color.rgb = base_color
        elif part.startswith('`') and part.endswith('`'):
            r = paragraph.add_run(part[1:-1]); r.font.name = 'Consolas'; r.font.size = Pt(base_size - 1); r.font.color.rgb = PRIMARY_RGB
        else:
            r = paragraph.add_run(part); r.font.size = Pt(base_size); r.font.color.rgb = base_color


def set_cell_shading(cell, fill_hex):
    cell._tc.get_or_add_tcPr().append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>'))


def set_bottom_border(paragraph, color_hex=PRIMARY_HEX, size="12"):
    paragraph._p.get_or_add_pPr().append(parse_xml(
        f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="{size}" w:space="4" w:color="{color_hex}"/></w:pBdr>'
    ))


def parse_md(md_text):
    lines = md_text.splitlines()
    blocks, i = [], 0
    while i < len(lines):
        line = lines[i].strip()
        if not line: i += 1; continue
        if line == '---': blocks.append(('hr', '')); i += 1; continue
        if line.startswith('# '): blocks.append(('h1', line[2:].strip())); i += 1; continue
        if line.startswith('## '): blocks.append(('h2', line[3:].strip())); i += 1; continue
        if line.startswith('### '): blocks.append(('h3', line[4:].strip())); i += 1; continue
        if line.startswith('> '):
            ql = []
            while i < len(lines) and lines[i].strip().startswith('> '):
                ql.append(lines[i].strip()[2:]); i += 1
            blocks.append(('quote', ' '.join(ql))); continue
        m = re.match(r'^!\[(.*?)\]\((.*?)\)$', line)
        if m:
            alt, src = m.group(1), m.group(2); cap = ''
            if i + 1 < len(lines) and lines[i + 1].strip().startswith('*Figure'):
                cap = lines[i + 1].strip().strip('*'); i += 1
            blocks.append(('image', (alt, src, cap))); i += 1; continue
        if line.startswith('|'):
            tl = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                tl.append(lines[i].strip()); i += 1
            rows = [[c.strip() for c in r.strip('|').split('|')] for r in tl if not re.match(r'^\|[\s:\-\|]+\|$', r)]
            if rows: blocks.append(('table', rows))
            continue
        if re.match(r'^\d+\.\s+', line):
            blocks.append(('ol', re.sub(r'^\d+\.\s+', '', line), line.split('.')[0])); i += 1; continue
        if line.startswith('- '):
            blocks.append(('ul', line[2:].strip())); i += 1; continue
        blocks.append(('p', line)); i += 1
    return blocks


def build_edition(edition_name, md_filename, base_out_name, subtitle, platform_label):
    md_path = MANUAL_DIR / md_filename
    blocks = parse_md(md_path.read_text(encoding='utf-8'))
    docx_out = MANUAL_DIR / f"{base_out_name}.docx"
    pdf_out = MANUAL_DIR / f"{base_out_name}.pdf"

    # --- DOCX ---
    doc = Document()
    for s in doc.sections:
        s.top_margin = s.bottom_margin = s.left_margin = s.right_margin = Inches(0.75)
        s.different_first_page_header_footer = True
        hdr = s.header.paragraphs[0]
        hdr.text = f"SmartShule Teacher User Manual — {edition_name} Edition (v1.2)"
        hdr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        hdr.runs[0].font.size = Pt(8.5); hdr.runs[0].font.color.rgb = MUTED_RGB
        ftr = s.footer.paragraphs[0]; ftr.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = ftr.add_run(f"Grace Seeds School  •  {edition_name} Edition  •  Page ")
        r.font.size = Pt(8.5); r.font.color.rgb = MUTED_RGB
        fld = OxmlElement('w:fldSimple'); fld.set(qn('w:instr'), 'PAGE'); ftr._p.append(fld)

    doc.styles['Normal'].font.name = 'Calibri'; doc.styles['Normal'].font.size = Pt(10.5)
    p_top = doc.add_paragraph(); p_top.alignment = WD_ALIGN_PARAGRAPH.CENTER; p_top.paragraph_format.space_before = Pt(36)
    if LOGO_PATH.exists(): p_top.add_run().add_picture(str(LOGO_PATH), width=Inches(1.4))
    pb = doc.add_paragraph(); pb.alignment = WD_ALIGN_PARAGRAPH.CENTER; pb.paragraph_format.space_before = Pt(18)
    rb = pb.add_run(f"GRACE SEEDS SCHOOL  •  {edition_name.upper()} EDITION"); rb.bold = True; rb.font.size = Pt(12); rb.font.color.rgb = PRIMARY_RGB
    pt = doc.add_paragraph(); pt.alignment = WD_ALIGN_PARAGRAPH.CENTER; pt.paragraph_format.space_before = Pt(28)
    rt = pt.add_run("Teacher User Manual"); rt.bold = True; rt.font.size = Pt(34); rt.font.color.rgb = PRIMARY_RGB
    ps = doc.add_paragraph(); ps.alignment = WD_ALIGN_PARAGRAPH.CENTER; ps.paragraph_format.space_before = Pt(8)
    rs = ps.add_run(subtitle); rs.font.size = Pt(13.5); rs.font.color.rgb = MUTED_RGB
    pl = doc.add_paragraph(); pl.alignment = WD_ALIGN_PARAGRAPH.CENTER; set_bottom_border(pl, PRIMARY_HEX, "18")
    pm = doc.add_paragraph(); pm.alignment = WD_ALIGN_PARAGRAPH.CENTER; pm.paragraph_format.space_before = Pt(130)
    for ml in [f"Edition: {edition_name} Edition", f"Platform: {platform_label}", "Role Covered: Teacher (CBC Educator)", "Version: 1.2 (With Callout Arrows)", "Date of Preparation: December 20, 2026"]:
        pm.add_run(ml + "\n").font.size = Pt(11)
    doc.add_page_break()

    started = False
    for b in blocks:
        kind = b[0]
        if kind == 'h2' and 'Table of Contents' in b[1]: started = True
        if not started: continue
        if kind == 'h2':
            t = strip_md_inline(b[1])
            if t.startswith('3.'): doc.add_page_break()
            p = doc.add_paragraph(); p.paragraph_format.space_before = Pt(15); p.paragraph_format.space_after = Pt(6); p.paragraph_format.keep_with_next = True
            r = p.add_run(t); r.bold = True; r.font.size = Pt(16); r.font.color.rgb = PRIMARY_RGB
            set_bottom_border(p, PRIMARY_HEX, "8")
        elif kind == 'h3':
            p = doc.add_paragraph(); p.paragraph_format.space_before = Pt(10); p.paragraph_format.space_after = Pt(4); p.paragraph_format.keep_with_next = True
            r = p.add_run(strip_md_inline(b[1])); r.bold = True; r.font.size = Pt(12); r.font.color.rgb = RGBColor(0x40, 0x00, 0x0E)
        elif kind == 'p':
            p = doc.add_paragraph(); p.paragraph_format.space_after = Pt(5); p.paragraph_format.line_spacing = 1.15; add_rich_runs(p, b[1])
        elif kind == 'ul':
            p = doc.add_paragraph(style='List Bullet'); p.paragraph_format.space_after = Pt(2.5); add_rich_runs(p, b[1], base_size=10)
        elif kind == 'ol':
            p = doc.add_paragraph(); p.paragraph_format.left_indent = Inches(0.28); p.paragraph_format.first_line_indent = Inches(-0.18); p.paragraph_format.space_after = Pt(2.5)
            rn = p.add_run(f"{b[2]}. "); rn.bold = True; rn.font.size = Pt(10); rn.font.color.rgb = PRIMARY_RGB; add_rich_runs(p, b[1], base_size=10)
        elif kind == 'quote':
            tbl = doc.add_table(rows=1, cols=1); tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
            cell = tbl.cell(0, 0); set_cell_shading(cell, SOFT_BG_HEX)
            p = cell.paragraphs[0]; p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(4); add_rich_runs(p, b[1], base_size=9.5)
            doc.add_paragraph().paragraph_format.space_after = Pt(2)
        elif kind == 'image':
            alt, src, cap = b[1]; img_path = MANUAL_DIR / src
            if img_path.exists():
                with PILImage.open(img_path) as im: iw, ih = im.size
                w_in = Inches(3.1) if ih > iw else Inches(6.55)
                p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_before = Pt(6); p.paragraph_format.keep_with_next = True
                p.add_run().add_picture(str(img_path), width=w_in)
                if cap:
                    cp = doc.add_paragraph(); cp.alignment = WD_ALIGN_PARAGRAPH.CENTER; cp.paragraph_format.space_after = Pt(8)
                    rc = cp.add_run(cap); rc.italic = True; rc.font.size = Pt(9); rc.font.color.rgb = MUTED_RGB
        elif kind == 'table':
            rows = b[1]; ncols = max(len(r) for r in rows)
            tbl = doc.add_table(rows=len(rows), cols=ncols); tbl.style = 'Table Grid'
            for r_idx, r_data in enumerate(rows):
                for c_idx in range(ncols):
                    cell = tbl.cell(r_idx, c_idx); txt = r_data[c_idx] if c_idx < len(r_data) else ''
                    p = cell.paragraphs[0]; p.paragraph_format.space_before = Pt(3); p.paragraph_format.space_after = Pt(3)
                    if r_idx == 0:
                        set_cell_shading(cell, PRIMARY_HEX)
                        rr = p.add_run(strip_md_inline(txt)); rr.bold = True; rr.font.size = Pt(9.5); rr.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                    else:
                        if r_idx % 2 == 0: set_cell_shading(cell, "FAF7F8")
                        add_rich_runs(p, txt, base_size=9.2)
            doc.add_paragraph().paragraph_format.space_after = Pt(4)
    doc.save(str(docx_out))

    # --- PDF ---
    styles = getSampleStyleSheet()
    s_h2 = ParagraphStyle('H2', parent=styles['Heading2'], fontName='Helvetica-Bold', fontSize=14.5, leading=18, textColor=PRIMARY_COLOR, spaceBefore=14, spaceAfter=4, keepWithNext=True)
    s_h3 = ParagraphStyle('H3', parent=styles['Heading3'], fontName='Helvetica-Bold', fontSize=11, leading=14.5, textColor=DARK_COLOR, spaceBefore=10, spaceAfter=3, keepWithNext=True)
    s_body = ParagraphStyle('Body', parent=styles['Normal'], fontName='Helvetica', fontSize=9.4, leading=13.2, textColor=TEXT_COLOR, spaceAfter=4, alignment=TA_LEFT)
    s_bullet = ParagraphStyle('Bullet', parent=s_body, leftIndent=14, firstLineIndent=-8, spaceAfter=2.2)
    s_ol = ParagraphStyle('OL', parent=s_body, leftIndent=16, firstLineIndent=-12, spaceAfter=2.2)
    s_caption = ParagraphStyle('Caption', parent=s_body, fontName='Helvetica-Oblique', fontSize=8.3, leading=10.5, textColor=MUTED_COLOR, alignment=TA_CENTER, spaceBefore=2, spaceAfter=8)
    s_quote = ParagraphStyle('Quote', parent=s_body, fontSize=8.9, leading=12.5, textColor=DARK_COLOR, spaceAfter=0)
    s_th = ParagraphStyle('TH', parent=s_body, fontName='Helvetica-Bold', fontSize=8.5, leading=11, textColor=colors.white, spaceAfter=0)
    s_td = ParagraphStyle('TD', parent=s_body, fontSize=8.3, leading=10.8, textColor=TEXT_COLOR, spaceAfter=0)

    story = [Spacer(1, 1.45 * inch)]
    if LOGO_PATH.exists():
        img = Image(str(LOGO_PATH), width=1.45 * inch, height=1.45 * inch); img.hAlign = 'CENTER'; story.append(img)
    story.append(Spacer(1, 0.32 * inch))
    story.append(Paragraph(f"GRACE SEEDS SCHOOL &nbsp;&bull;&nbsp; {edition_name.upper()} EDITION", ParagraphStyle('CB', fontName='Helvetica-Bold', fontSize=12.5, textColor=PRIMARY_COLOR, alignment=TA_CENTER, spaceAfter=6)))
    story.append(Paragraph("SmartShule School Management &amp; CBC Tracking System", ParagraphStyle('CS', fontName='Helvetica', fontSize=11, textColor=MUTED_COLOR, alignment=TA_CENTER, spaceAfter=24)))
    story.append(Paragraph("Teacher User Manual", ParagraphStyle('CT', fontName='Helvetica-Bold', fontSize=32, leading=38, textColor=PRIMARY_COLOR, alignment=TA_CENTER, spaceAfter=10)))
    story.append(Paragraph(subtitle.replace("&", "&amp;"), ParagraphStyle('CSub', fontName='Helvetica', fontSize=12.5, leading=16, textColor=TEXT_COLOR, alignment=TA_CENTER, spaceAfter=22)))
    story.append(HRFlowable(width="60%", thickness=2, color=PRIMARY_COLOR, hAlign='CENTER', spaceAfter=42))

    meta_tbl = Table([
        ["Edition", f"{edition_name} Edition"],
        ["Platform", platform_label],
        ["Role Covered", "Teacher (CBC Educator)"],
        ["Version", "1.2 (With Callout Arrows)"],
        ["Date of Preparation", "December 20, 2026"],
        ["Data Notice", "Synthetic demo records used in screenshots"],
    ], colWidths=[2.1 * inch, 3.6 * inch])
    meta_tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), SOFT_BG), ('TEXTCOLOR', (0, 0), (0, -1), PRIMARY_COLOR),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'), ('FONTSIZE', (0, 0), (-1, -1), 9.5),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER_COLOR), ('PADDING', (0, 0), (-1, -1), 8), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    meta_tbl.hAlign = 'CENTER'; story.append(meta_tbl); story.append(PageBreak())

    usable_w = A4[0] - 3.2 * cm
    started = False
    for b in blocks:
        kind = b[0]
        if kind == 'h2' and 'Table of Contents' in b[1]: started = True
        if not started: continue
        if kind == 'h2':
            t = strip_md_inline(b[1])
            if t.startswith('3.'): story.append(PageBreak())
            story.append(Paragraph(md_to_rl(b[1]), s_h2))
            story.append(HRFlowable(width="100%", thickness=1.2, color=PRIMARY_COLOR, spaceAfter=6))
        elif kind == 'h3': story.append(Paragraph(md_to_rl(b[1]), s_h3))
        elif kind == 'p': story.append(Paragraph(md_to_rl(b[1]), s_body))
        elif kind == 'ul': story.append(Paragraph(f"<font color='#791329'><b>&#8226;</b></font>  {md_to_rl(b[1])}", s_bullet))
        elif kind == 'ol': story.append(Paragraph(f"<font color='#791329'><b>{b[2]}.</b></font>  {md_to_rl(b[1])}", s_ol))
        elif kind == 'quote':
            qt = Table([[Paragraph(md_to_rl(b[1]), s_quote)]], colWidths=[usable_w])
            qt.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), SOFT_BG), ('LINEBEFORE', (0, 0), (0, -1), 3, PRIMARY_COLOR), ('PADDING', (0, 0), (-1, -1), 8)]))
            story.append(Spacer(1, 3)); story.append(qt); story.append(Spacer(1, 6))
        elif kind == 'image':
            alt, src, cap = b[1]; img_path = MANUAL_DIR / src
            if img_path.exists():
                with PILImage.open(img_path) as im: iw, ih = im.size
                if ih > iw:
                    th = 5.4 * inch; tw = th * (iw / ih)
                else:
                    tw = min(usable_w, 6.2 * inch); th = tw * (ih / iw)
                    if th > 4.6 * inch: th = 4.6 * inch; tw = th * (iw / ih)
                rl_img = Image(str(img_path), width=tw, height=th); rl_img.hAlign = 'CENTER'
                frame = Table([[rl_img]], colWidths=[tw + 4])
                frame.setStyle(TableStyle([('BOX', (0, 0), (-1, -1), 0.75, BORDER_COLOR), ('PADDING', (0, 0), (-1, -1), 2), ('BACKGROUND', (0, 0), (-1, -1), colors.white)]))
                frame.hAlign = 'CENTER'
                elems = [Spacer(1, 4), frame]
                elems.append(Paragraph(md_to_rl(cap), s_caption) if cap else Spacer(1, 6))
                story.append(KeepTogether(elems))
        elif kind == 'table':
            rows = b[1]; ncols = max(len(r) for r in rows)
            rl_rows = [[Paragraph(md_to_rl(r_data[c] if c < len(r_data) else ''), s_th if r_idx == 0 else s_td) for c in range(ncols)] for r_idx, r_data in enumerate(rows)]
            t = Table(rl_rows, colWidths=[usable_w / ncols] * ncols, repeatRows=1)
            ts = [('BACKGROUND', (0, 0), (-1, 0), PRIMARY_COLOR), ('GRID', (0, 0), (-1, -1), 0.5, BORDER_COLOR), ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('PADDING', (0, 0), (-1, -1), 6)]
            for r_idx in range(2, len(rl_rows), 2): ts.append(('BACKGROUND', (0, r_idx), (-1, r_idx), LIGHT_GRAY))
            t.setStyle(TableStyle(ts))
            story.append(Spacer(1, 4)); story.append(t); story.append(Spacer(1, 8))

    def draw_cov(c, d):
        c.saveState(); w, h = A4
        c.setFillColor(PRIMARY_COLOR); c.rect(0, h - 4.2 * cm, w, 4.2 * cm, fill=1, stroke=0)
        c.setFillColor(DARK_COLOR); c.rect(0, h - 4.55 * cm, w, 0.35 * cm, fill=1, stroke=0)
        c.setFillColor(PRIMARY_COLOR); c.rect(0, 0, w, 1.3 * cm, fill=1, stroke=0)
        c.setFillColor(colors.white); c.setFont("Helvetica", 8.5)
        c.drawCentredString(w / 2, 0.52 * cm, f"SmartShule Teacher User Manual — {edition_name} Edition (v1.2)  •  Grace Seeds School")
        c.restoreState()

    def draw_hf(c, d):
        c.saveState(); w, h = A4
        c.setStrokeColor(BORDER_COLOR); c.setLineWidth(0.75)
        c.line(1.6 * cm, h - 1.5 * cm, w - 1.6 * cm, h - 1.5 * cm)
        c.setFillColor(PRIMARY_COLOR); c.setFont("Helvetica-Bold", 8)
        c.drawString(1.6 * cm, h - 1.3 * cm, f"SMARTSHULE — TEACHER USER MANUAL ({edition_name.upper()})")
        c.setFillColor(MUTED_COLOR); c.setFont("Helvetica", 8)
        c.drawRightString(w - 1.6 * cm, h - 1.3 * cm, "Version 1.2  |  December 2026")
        c.line(1.6 * cm, 1.45 * cm, w - 1.6 * cm, 1.45 * cm)
        c.setFillColor(MUTED_COLOR); c.setFont("Helvetica", 8)
        c.drawString(1.6 * cm, 1.0 * cm, "Grace Seeds School — Official Staff Documentation")
        c.drawRightString(w - 1.6 * cm, 1.0 * cm, f"Page {d.page}")
        c.restoreState()

    SimpleDocTemplate(str(pdf_out), pagesize=A4, leftMargin=1.6 * cm, rightMargin=1.6 * cm, topMargin=1.9 * cm, bottomMargin=1.8 * cm, title=f"SmartShule Teacher User Manual — {edition_name}").build(story, onFirstPage=draw_cov, onLaterPages=draw_hf)
    pages = len(re.findall(rb'/Type\s*/Page[^s]', pdf_out.read_bytes()))
    print(f"{edition_name}: DOCX {docx_out.stat().st_size // 1024} KB | PDF {pdf_out.stat().st_size // 1024} KB ({pages} pages)")


def main():
    build_edition("Desktop", "SmartShule_Teacher_Manual_Desktop.md", "SmartShule_Teacher_Manual_Desktop", "Step-by-Step Desktop Browser Guide with Callout Arrows", "Desktop & Laptop Web Browsers")
    build_edition("Mobile", "SmartShule_Teacher_Manual_Mobile.md", "SmartShule_Teacher_Manual_Mobile", "Step-by-Step Smartphone Guide with Callout Arrows", "Android & iPhone Mobile Browsers")


if __name__ == "__main__":
    main()
