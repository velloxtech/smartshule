from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, PageBreak

ROOT=Path(__file__).resolve().parent
SHOT=ROOT/'screenshots'
PDF=ROOT/'SmartShule_Teacher_User_Manual.pdf'
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle', parent=styles['Title'], fontName='Helvetica-Bold', fontSize=24, leading=30, textColor=colors.HexColor('#7A1C35'), alignment=TA_CENTER, spaceAfter=18))
styles.add(ParagraphStyle(name='CoverSub', parent=styles['Normal'], fontSize=12, leading=16, alignment=TA_CENTER, spaceAfter=8))
styles.add(ParagraphStyle(name='H1x', parent=styles['Heading1'], fontName='Helvetica-Bold', fontSize=16, leading=20, textColor=colors.HexColor('#7A1C35'), spaceBefore=12, spaceAfter=7))
styles.add(ParagraphStyle(name='H2x', parent=styles['Heading2'], fontName='Helvetica-Bold', fontSize=12, leading=15, textColor=colors.HexColor('#7A1C35'), spaceBefore=8, spaceAfter=4))
styles.add(ParagraphStyle(name='Bodyx', parent=styles['BodyText'], fontName='Helvetica', fontSize=9.4, leading=13, spaceAfter=5))
styles.add(ParagraphStyle(name='Smallx', parent=styles['BodyText'], fontSize=8, leading=10, textColor=colors.HexColor('#555555'), alignment=TA_CENTER))

def footer(canvas, doc):
    canvas.saveState(); canvas.setFont('Helvetica',8); canvas.setFillColor(colors.HexColor('#555555'))
    canvas.drawString(.7*inch,.45*inch,'SmartShule Teacher User Manual')
    canvas.drawRightString(7.6*inch,.45*inch,f'Page {doc.page}')
    canvas.restoreState()

def para(text, style='Bodyx'):
    safe=text.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
    return Paragraph(safe, styles[style])

story=[Spacer(1,1.0*inch), para('SMARTSHULE','CoverTitle'), para('Teacher User Manual','CoverTitle'), para('School Management and CBC Performance Tracking System','CoverSub'), Spacer(1,.25*inch), para('Version 1.0  |  Prepared 20 December 2026  |  Role scope: TEACHER','CoverSub')]
if (SHOT/'teacher-dashboard.png').exists():
    im=Image(str(SHOT/'teacher-dashboard.png')); im._restrictSize(6.4*inch,5.6*inch); story += [Spacer(1,.3*inch),im,para('Teacher dashboard from the project-held role-scoped UI review.','Smallx')]
story += [PageBreak(), para('Contents','H1x')]
contents=['Introduction and scope','System requirements','Accessing SmartShule','Teacher login, logout, and security','Understanding the teacher dashboard','Navigation and role permissions','Assigned classes and learner information','Daily attendance','CBC assessment and marks','Curriculum planning and records of work','Timetable and school calendar access','Communication and welfare records','Teacher profile, leave, and salary acknowledgement','Documents and digital signature','Errors, troubleshooting, and FAQs','Support and assistance']
for i,x in enumerate(contents,1): story.append(para(f'{i}. {x}'))

md=(ROOT/'SmartShule_Teacher_User_Manual.md').read_text(encoding='utf-8').splitlines()
image_map={'Accessing SmartShule':'teacher-login.png','Teacher login, logout, and security':'profile.png','Understanding the teacher dashboard':'teacher-dashboard.png','Daily attendance':'attendance-page.png','CBC assessment and marks':'formative.png','Curriculum planning and records of work':'curriculum.png','Timetable and school calendar access':'timetable.png','Teacher profile, leave, and salary acknowledgement':'salary.png'}
current=''
for line in md:
    if line.startswith('# '): continue
    if line.startswith('## '): current=line[3:].strip(); story.append(para(current,'H1x')); continue
    if line.startswith('### '): story.append(para(line[4:].strip(),'H2x')); continue
    if line.startswith('> '): story.append(para(line[2:].strip())); continue
    if line.startswith('- '): story.append(para('• '+line[2:].strip())); continue
    if line.strip() and not line.startswith('**Version'): story.append(para(line.strip()))
    if current in image_map and line.strip()=='' and (SHOT/image_map[current]).exists():
        im=Image(str(SHOT/image_map[current])); im._restrictSize(6.35*inch,4.5*inch); story += [im, para(f'Figure. {current} screen from the project-held teacher UI/audit capture set.','Smallx')]

doc=SimpleDocTemplate(str(PDF),pagesize=A4,rightMargin=.65*inch,leftMargin=.65*inch,topMargin=.65*inch,bottomMargin=.7*inch,title='SmartShule Teacher User Manual')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(PDF)
