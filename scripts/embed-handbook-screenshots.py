"""
Embeds complete Urdu RTL explanations and all 23 annotated portal & writer
email screenshots into a copy of UNB_Writer_Handbook.docx without altering
any existing Urdu RTL paragraphs, tables, or styles.

Rebuilds cleanly from docs/UNB_Writer_Handbook.docx and saves to:
  docs/UNB_Writer_Handbook_Illustrated.docx
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

import docx
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DOCX = ROOT_DIR / "docs" / "UNB_Writer_Handbook.docx"
OUT_DOCX = ROOT_DIR / "docs" / "UNB_Writer_Handbook_Illustrated.docx"
SHOTS_DIR = ROOT_DIR / "docs" / "handbook-screenshots"

# Colors matching docs/UNB_Writer_Handbook.docx
HEADING1_COLOR = "6B3410"
HEADING2_COLOR = "8A5A24"
BODY_COLOR = "2B1B10"
CAPTION_COLOR = "6B4E35"

URDU_DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")

# Splits circled badge glyphs, standalone English/URL/path tokens, and Urdu text runs
TOKEN_RE = re.compile(
    r"([①②③④⑤⑥⑦⑧⑨⑩]|\u200f|(?:/[A-Za-z0-9_-]+)|(?:[A-Za-z0-9][A-Za-z0-9@./:+_-]*(?:\s+(?:&|[A-Za-z0-9][A-Za-z0-9@./:+_-]*))*))"
)


def to_urdu_numerals(n: int) -> str:
    return str(n).translate(URDU_DIGITS)


def hex_to_rgb(color_hex: str) -> RGBColor:
    return RGBColor(int(color_hex[0:2], 16), int(color_hex[2:4], 16), int(color_hex[4:6], 16))


def set_rtl_paragraph_xml(
    paragraph: docx.text.paragraph.Paragraph,
    *,
    center: bool = False,
    before_twips: int = 60,
    after_twips: int = 120,
    line_twips: int = 312,
    default_sz_hp: int | None = None,
    keep_with_next: bool = False,
) -> None:
    """Configures RTL bidi, spacing, and alignment matching UNB_Writer_Handbook.docx."""
    paragraph.paragraph_format.keep_with_next = keep_with_next
    pPr = paragraph._element.get_or_add_pPr()

    if pPr.find(qn("w:bidi")) is None:
        pPr.insert(0, OxmlElement("w:bidi"))

    spacing = pPr.find(qn("w:spacing"))
    if spacing is None:
        spacing = OxmlElement("w:spacing")
        pPr.append(spacing)
    spacing.set(qn("w:before"), str(before_twips))
    spacing.set(qn("w:after"), str(after_twips))
    spacing.set(qn("w:line"), str(line_twips))
    spacing.set(qn("w:lineRule"), "auto")

    if center:
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        jc = pPr.find(qn("w:jc"))
        if jc is None:
            jc = OxmlElement("w:jc")
            pPr.append(jc)
        jc.set(qn("w:val"), "center")

    if default_sz_hp is not None:
        p_rpr = pPr.find(qn("w:rPr"))
        if p_rpr is None:
            p_rpr = OxmlElement("w:rPr")
            pPr.append(p_rpr)
        for tag in ("w:sz", "w:szCs"):
            el = p_rpr.find(qn(tag))
            if el is None:
                el = OxmlElement(tag)
                p_rpr.append(el)
            el.set(qn("w:val"), str(default_sz_hp))


def configure_run_rpr(
    run: docx.text.run.Run,
    kind: str,
    *,
    size_pt: float,
    color_hex: str,
    bold: bool = False,
) -> None:
    """Applies exact Urdu Nastaleeq vs Latin Arial run properties matching existing document XML."""
    run.font.size = Pt(size_pt)
    run.font.color.rgb = hex_to_rgb(color_hex)
    run.font.bold = bold

    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)

    if kind == "symbol":
        rFonts.set(qn("w:ascii"), "Segoe UI Symbol")
        rFonts.set(qn("w:hAnsi"), "Segoe UI Symbol")
        rFonts.set(qn("w:eastAsia"), "Segoe UI Symbol")
        rFonts.set(qn("w:cs"), "Jameel Noori Nastaleeq")
        rtl = rPr.find(qn("w:rtl"))
        if rtl is None:
            rtl = OxmlElement("w:rtl")
            rPr.append(rtl)
    elif kind == "latin":
        rFonts.set(qn("w:ascii"), "Arial")
        rFonts.set(qn("w:hAnsi"), "Arial")
        rFonts.set(qn("w:eastAsia"), "Arial")
        rFonts.set(qn("w:cs"), "Arial")
        rtl = rPr.find(qn("w:rtl"))
        if rtl is None:
            rtl = OxmlElement("w:rtl")
            rPr.append(rtl)
        rtl.set(qn("w:val"), "0")
    else:
        rFonts.set(qn("w:ascii"), "Arial")
        rFonts.set(qn("w:hAnsi"), "Arial")
        rFonts.set(qn("w:eastAsia"), "Jameel Noori Nastaleeq")
        rFonts.set(qn("w:cs"), "Jameel Noori Nastaleeq")
        rtl = rPr.find(qn("w:rtl"))
        if rtl is None:
            rtl = OxmlElement("w:rtl")
            rPr.append(rtl)
        if qn("w:val") in rtl.attrib:
            del rtl.attrib[qn("w:val")]

    sz_hp = str(int(round(size_pt * 2)))
    for tag in ("w:sz", "w:szCs"):
        el = rPr.find(qn(tag))
        if el is None:
            el = OxmlElement(tag)
            rPr.append(el)
        el.set(qn("w:val"), sz_hp)

    color_el = rPr.find(qn("w:color"))
    if color_el is None:
        color_el = OxmlElement("w:color")
        rPr.append(color_el)
    color_el.set(qn("w:val"), color_hex)


def add_mixed_rtl_runs(
    paragraph: docx.text.paragraph.Paragraph,
    text: str,
    *,
    size_pt: float,
    color_hex: str,
    bold: bool = False,
) -> None:
    parts = TOKEN_RE.split(text)
    for part in parts:
        if not part:
            continue
        if len(part) == 1 and part in "①②③④⑤⑥⑦⑧⑨⑩":
            r = paragraph.add_run(part)
            configure_run_rpr(r, "symbol", size_pt=size_pt, color_hex=color_hex, bold=True)
        elif part == "\u200f":
            r = paragraph.add_run(part)
            configure_run_rpr(r, "urdu", size_pt=size_pt, color_hex=color_hex, bold=bold)
        elif re.fullmatch(
            r"(?:/[A-Za-z0-9_-]+)|(?:[A-Za-z0-9][A-Za-z0-9@./:+_-]*(?:\s+(?:&|[A-Za-z0-9][A-Za-z0-9@./:+_-]*))*)",
            part,
        ):
            r = paragraph.add_run(part)
            configure_run_rpr(r, "latin", size_pt=size_pt, color_hex=color_hex, bold=bold)
        else:
            r = paragraph.add_run(part)
            configure_run_rpr(r, "urdu", size_pt=size_pt, color_hex=color_hex, bold=bold)


def build_body_map(doc: docx.document.Document):
    """Maps document body elements with typed paragraph/table metadata."""
    body = doc.element.body
    items = []
    p_idx = 0
    t_idx = 0
    for child in body:
        tag = child.tag.split("}")[-1]
        if tag == "p":
            items.append(("p", p_idx, child, doc.paragraphs[p_idx]))
            p_idx += 1
        elif tag == "tbl":
            items.append(("tbl", t_idx, child, doc.tables[t_idx]))
            t_idx += 1
    return items


def find_section_heading_pos(items, heading_prefix: str) -> int:
    for pos, (kind, _idx, _el, obj) in enumerate(items):
        if kind == "p" and obj.text.strip().startswith(heading_prefix):
            return pos
    raise ValueError(f"Could not locate heading starting with: {heading_prefix!r}")


def find_table_after(items, start_pos: int, cell0_prefix: str | None = None):
    for pos in range(start_pos + 1, len(items)):
        kind, _idx, el, tbl = items[pos]
        if kind == "tbl":
            if cell0_prefix is None:
                return el
            if tbl.rows and tbl.rows[0].cells and tbl.rows[0].cells[0].text.strip().startswith(cell0_prefix):
                return el
    raise ValueError(f"Could not find table after pos {start_pos} (prefix={cell0_prefix!r})")


def find_last_nonempty_para_before(items, start_pos: int, next_heading_prefix: str):
    next_pos = find_section_heading_pos(items, next_heading_prefix)
    for pos in range(next_pos - 1, start_pos, -1):
        kind, _idx, el, obj = items[pos]
        if kind == "p" and obj.text.strip():
            return el
        if kind == "tbl":
            return el
    return items[start_pos][2]


def insert_subheading_after(
    doc: docx.document.Document,
    anchor_element,
    text: str,
    *,
    is_major_h2: bool = True,
):
    """Inserts a right-aligned RTL Urdu subheading matching UNB_Writer_Handbook.docx."""
    if is_major_h2:
        p = doc.add_paragraph(style="Heading 2")
        set_rtl_paragraph_xml(
            p,
            center=False,
            before_twips=200,
            after_twips=60,
            line_twips=312,
            default_sz_hp=44,
            keep_with_next=True,
        )
        add_mixed_rtl_runs(p, text, size_pt=22.0, color_hex=HEADING2_COLOR, bold=True)
    else:
        p = doc.add_paragraph()
        set_rtl_paragraph_xml(
            p,
            center=False,
            before_twips=160,
            after_twips=40,
            line_twips=312,
            default_sz_hp=36,
            keep_with_next=True,
        )
        add_mixed_rtl_runs(p, text, size_pt=18.0, color_hex=HEADING1_COLOR, bold=True)

    anchor_element.addnext(p._element)
    return p._element


def insert_body_para_after(
    doc: docx.document.Document,
    anchor_element,
    text: str,
    *,
    bold_prefix: str | None = None,
    keep_with_next: bool = True,
):
    """Inserts a right-aligned RTL Urdu body paragraph matching P57/P85 styling."""
    p = doc.add_paragraph()
    set_rtl_paragraph_xml(
        p,
        center=False,
        before_twips=40,
        after_twips=100,
        line_twips=312,
        default_sz_hp=36,
        keep_with_next=keep_with_next,
    )
    if bold_prefix and text.startswith(bold_prefix):
        add_mixed_rtl_runs(p, bold_prefix, size_pt=18.0, color_hex=HEADING1_COLOR, bold=True)
        add_mixed_rtl_runs(p, text[len(bold_prefix) :], size_pt=18.0, color_hex=BODY_COLOR, bold=False)
    else:
        add_mixed_rtl_runs(p, text, size_pt=18.0, color_hex=BODY_COLOR, bold=False)

    anchor_element.addnext(p._element)
    return p._element


def compute_fit_width(image_path: Path, max_width_in: float, max_height_in: float | None) -> float:
    if max_height_in is None:
        return max_width_in
    with Image.open(image_path) as im:
        px_w, px_h = im.size
    aspect = px_h / px_w
    return round(min(max_width_in, max_height_in / aspect), 3)


def insert_figure_after(
    doc: docx.document.Document,
    anchor_element,
    image_path: Path,
    caption_text: str,
    *,
    max_width_in: float = 5.8,
    max_height_in: float | None = None,
):
    """Inserts centered image (keep_with_next=True) + centered RTL Urdu caption."""
    if not image_path.exists():
        raise FileNotFoundError(f"Missing screenshot file: {image_path}")

    width_in = compute_fit_width(image_path, max_width_in, max_height_in)

    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.keep_with_next = True
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(4)
    p_img.add_run().add_picture(str(image_path), width=Inches(width_in))

    p_cap = doc.add_paragraph()
    set_rtl_paragraph_xml(
        p_cap,
        center=True,
        before_twips=40,
        after_twips=200,
        line_twips=280,
        default_sz_hp=19,
        keep_with_next=False,
    )
    add_mixed_rtl_runs(p_cap, caption_text, size_pt=9.5, color_hex=CAPTION_COLOR, bold=False)

    anchor_element.addnext(p_img._element)
    p_img._element.addnext(p_cap._element)
    return p_cap._element


def main() -> None:
    if not SRC_DOCX.exists():
        raise FileNotFoundError(f"Source handbook not found: {SRC_DOCX}")

    doc = docx.Document(str(SRC_DOCX))
    items = build_body_map(doc)

    # ── Locate structural anchors cleanly in UNB_Writer_Handbook.docx ─────────
    sec2_pos = find_section_heading_pos(items, "۲۔ پورٹل کے صفحات")
    sec2_anchor = find_table_after(items, sec2_pos, "صفحہ")

    sec4_pos = find_section_heading_pos(items, "۴۔ ناول جمع کروانے کا مرحلہ وار طریقہ")
    sec4_anchor = find_table_after(items, sec4_pos, "اپلوڈ میں مسئلہ آ جائے تو")

    sec6_pos = find_section_heading_pos(items, "۶۔ قسط وار (Ongoing) ناول")
    sec6_anchor = find_last_nonempty_para_before(items, sec6_pos, "۷۔ Submission ID")

    sec7_pos = find_section_heading_pos(items, "۷۔ Submission ID اور لائیو ٹریکنگ")
    sec7_anchor = find_table_after(items, sec7_pos, "اہم باتیں")

    sec8_pos = find_section_heading_pos(items, "۸۔ اشاعت کے 9 مراحل")
    sec8_anchor = find_table_after(items, sec8_pos, "سٹیٹس")

    sec9_pos = find_section_heading_pos(items, '۹۔ اگر سٹیٹس "Action Required" ہو جائے')
    sec9_anchor = find_table_after(items, sec9_pos, "یاد رکھیں")

    sec10_pos = find_section_heading_pos(items, "۱۰۔ ای میل اطلاعات")
    sec10_anchor = find_last_nonempty_para_before(items, sec10_pos, "۱۱۔ اشاعت کے بعد")

    sec11_pos = find_section_heading_pos(items, "۱۱۔ اشاعت کے بعد: آپ کی ڈیجیٹل پہچان")
    sec11_anchor = find_last_nonempty_para_before(items, sec11_pos, "۱۲۔ مواد کے اصول")

    sec15_pos = find_section_heading_pos(items, "۱۵۔ رابطہ اور معاونت")
    sec15_anchor = find_table_after(items, sec15_pos, "آفیشل ای میل")

    # ── Content + Figure Plan in exact Section Order (شکل ۱ .. شکل ۲۳) ───────
    # Block items:
    #   ("fig", filename, caption_body, max_w, max_h)
    #   ("h2", text)
    #   ("item_h", text)
    #   ("p", text, bold_prefix_or_None)
    plan: list[tuple[str, object, list[tuple]]] = [
        (
            "۲۔ پورٹل کے صفحات",
            sec2_anchor,
            [
                (
                    "fig",
                    "01-portal-navigation.png",
                    "پورٹل کا مرکزی صفحہ — ① \u200fاوپری مینو (Writers، Spotlights، Updates، How it Works)، ② \u200fTrack بٹن، ③ \u200fSubmit Novel بٹن، ④ \u200fنیچے بائیں کونے میں Need help? فوری مدد کا آئیکن",
                    5.8,
                    None,
                ),
            ],
        ),
        (
            "۴۔ ناول جمع کروانے کا مرحلہ وار طریقہ",
            sec4_anchor,
            [
                (
                    "fig",
                    "02-submit-writer-info.png",
                    "سبمیشن فارم (مصنف کی معلومات) — ① \u200fمکمل نام اور قلمی نام، ② \u200fای میل ایڈریس اور پرانے مصنفین کے لیے Auto-fill کی سہولت، ③ \u200fWhatsApp نمبر اور اختیاری تعارف (Bio) و سوشل میڈیا لنک",
                    5.8,
                    None,
                ),
                (
                    "fig",
                    "03-submit-novel-files.png",
                    "سبمیشن فارم (ناول، فائلیں اور تصدیق) — ① \u200fصنف (Genre) اور مکمل یا قسط وار کا انتخاب، ② \u200fمختصر تعارف (Synopsis)، ③ \u200fمسودہ اور اختیاری کور اپلوڈ، ④ \u200fپالیسی کی تصدیق اور Submit Novel بٹن",
                    5.8,
                    None,
                ),
                (
                    "fig",
                    "04-submit-success-id.png",
                    "کامیاب سبمیشن اسکرین — ① \u200fآپ کا منفرد Submission ID کوڈ، ② \u200fایک کلک میں کوڈ کاپی کرنے کا بٹن",
                    5.8,
                    None,
                ),
            ],
        ),
        (
            "۶۔ قسط وار (Ongoing) ناول",
            sec6_anchor,
            [
                (
                    "fig",
                    "07-track-ongoing-episodes.png",
                    "قسط وار (Ongoing) ناول کی ٹریکنگ — ① \u200fجمع شدہ اقساط کی تفصیل، ② \u200fنئی اقساط شامل کرنے کے لیے Add New Episodes بٹن",
                    5.8,
                    None,
                ),
            ],
        ),
        (
            "۷۔ Submission ID اور لائیو ٹریکنگ",
            sec7_anchor,
            [
                (
                    "fig",
                    "05-track-search.png",
                    "لائیو ٹریکنگ سرچ فارم (Submission ID کے ذریعے) — ① \u200fاپنا Submission ID درج کریں، ② \u200fفارم والا ای میل ایڈریس لکھیں، ③ \u200fسٹیٹس دیکھنے کے لیے Track Submission دبائیں",
                    5.8,
                    None,
                ),
                (
                    "h2",
                    "اپنی تمام سبمیشنز ایک ساتھ دیکھیں (View All My Submissions)",
                ),
                (
                    "p",
                    'اگر آپ نے ایک سے زیادہ ناول جمع کروائے ہوں یا اپنی Submission ID یاد نہ ہو، تو Track صفحے پر "View All My Submissions" ٹیب منتخب کریں اور صرف اپنا ای میل ایڈریس درج کریں۔ آپ کے تمام جمع شدہ ناولز، ان کی آئی ڈیز اور تازہ ترین سٹیٹس ایک ہی فہرست میں سامنے آ جائیں گے۔',
                    None,
                ),
                (
                    "fig",
                    "06b-track-view-all-submissions.png",
                    "اپنے تمام ناولز ایک ساتھ دیکھیں (View All My Submissions) — ① \u200fای میل سرچ ٹیب اور خانہ، ② \u200fآپ کے تمام جمع شدہ ناولز، Submission ID، تاریخیں اور سٹیٹس بیجز، ③ \u200fکسی بھی ناول کی مکمل تفصیل کھولنے کا فوری لنک (Track Status)",
                    5.8,
                    None,
                ),
            ],
        ),
        (
            "۸۔ اشاعت کے 9 مراحل",
            sec8_anchor,
            [
                (
                    "fig",
                    "06-track-progress-timeline.png",
                    "اشاعت کے ۹ مراحل کی لائیو ٹائم لائن — ① \u200fموجودہ سٹیٹس بیج (Approved)، ② \u200fسبمیشن کی تاریخیں اور آئی ڈی، ③ \u200f۹ مراحل کی مکمل پروگریس ٹائم لائن",
                    5.8,
                    None,
                ),
                (
                    "h2",
                    "اشاعت کی تاریخ طے ہونے پر (Scheduled for Publication)",
                ),
                (
                    "p",
                    'جب ادارتی ٹیم آپ کے ناول کی اشاعت کی تاریخ طے کر دیتی ہے تو ٹریکنگ صفحے پر سٹیٹس "Scheduled for Publication" ہو جاتا ہے، آٹھواں مرحلہ مکمل دکھائی دیتا ہے اور مقررہ تاریخ واضح طور پر سامنے نظر آتی ہے۔',
                    None,
                ),
                (
                    "fig",
                    "07b-track-scheduled-date.png",
                    "اشاعت کے لیے شیڈول سٹیٹس (Scheduled for Publication) — ① \u200fسٹیٹس بیج، ② \u200fایڈمن کی جانب سے مقرر کردہ اشاعت کی تاریخ اور لائیو کاؤنٹ ڈاؤن، ③ \u200fمرحلہ ۸ (Publication Scheduling) تک مکمل پروگریس ٹائم لائن",
                    5.8,
                    None,
                ),
            ],
        ),
        (
            '۹۔ اگر سٹیٹس "Action Required" ہو جائے',
            sec9_anchor,
            [
                (
                    "fig",
                    "08-track-action-required.png",
                    '"Action Required" سٹیٹس کی صورت میں ٹریکنگ صفحہ — ① \u200fسٹیٹس بیج، ② \u200fسب سے اوپر نمایاں ادارتی پیغام اور ہدایت، ③ \u200fمصنف کے جواب بھیجنے کا فارم',
                    5.8,
                    None,
                ),
            ],
        ),
        (
            "۱۰۔ ای میل اطلاعات",
            sec10_anchor,
            [
                (
                    "h2",
                    "آفیشل ای میلز کی مکمل تفصیل (کب اور کون سی ای میل آتی ہے)",
                ),
                (
                    "item_h",
                    "۱۔ سبمیشن موصول ہونے کی تصدیق (Submission Confirmation)",
                ),
                (
                    "p",
                    "کب آتی ہے: جیسے ہی آپ /submit فارم جمع کرواتے ہیں، چند لمحوں میں یہ تصدیقی ای میل موصول ہوتی ہے۔ اس میں آپ کی منفرد Submission ID اور لائیو ٹریکنگ کا براہِ راست لنک موجود ہوتا ہے۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10a-email-confirmation.png",
                    "سبمیشن موصول ہونے کی تصدیق (Submission Confirmation Email) — ① \u200fای میل عنوان مع Submission ID، ② \u200fناول کی منفرد آئی ڈی، ③ \u200fلائیو ٹریکنگ صفحے کا بٹن (Track Your Submission)",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۲۔ اصلاح یا معلومات درکار (Action Required)",
                ),
                (
                    "p",
                    "کب آتی ہے: جب ریویو کے دوران ادارتی ٹیم کو ایڈیٹیبل Word یا Text فائل، تعارف میں بہتری یا کسی وضاحت کی ضرورت ہو۔ اس میں ادارتی پیغام اور جواب دینے کا لنک شامل ہوتا ہے۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10b-email-action-required.png",
                    "اصلاح یا اضافی معلومات کی درخواست (Action Required Email) — ① \u200fای میل عنوان مع آئی ڈی، ② \u200fادارتی ٹیم کا مخصوص پیغام اور ہدایت، ③ \u200fفوراً جواب دینے کا بٹن (Respond Now)",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۳۔ ناول کی اشاعت کا شیڈول (Novel Scheduled)",
                ),
                (
                    "p",
                    "کب آتی ہے: جب آپ کا مکمل ناول منظور اور فارمیٹ ہونے کے بعد اشاعت کے کیلنڈر میں شامل ہو جائے، تو اس ای میل کے ذریعے آپ کو اشاعت کی مقررہ تاریخ سے آگاہ کیا جاتا ہے۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10c-email-scheduled.png",
                    "ناول کی اشاعت کا شیڈول (Scheduled for Publishing Email) — ① \u200fایڈمن کی جانب سے مقرر کردہ اشاعت کی تاریخ اور وقت (PKT)، ② \u200fمصنف کے لیے دعا، ③ \u200fٹریکنگ صفحے کا بٹن",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۴۔ قسط کی اشاعت کا شیڈول (Episode Scheduled)",
                ),
                (
                    "p",
                    "کب آتی ہے: قسط وار (Ongoing) ناول کی صورت میں جب اگلی قسط یا اقساط کی اشاعت کی تاریخ طے کی جاتی ہے تو یہ اطلاع موصول ہوتی ہے۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10d-email-episode-scheduled.png",
                    "قسط کی اشاعت کا شیڈول (Episode Scheduled Email) — ① \u200fاگلی قسط کی مقررہ اشاعت کی تاریخ اور وقت (PKT)، ② \u200fلائیو سٹیٹس دیکھنے کا بٹن",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۵۔ نئی اقساط موصول ہونے کی تصدیق (New Episodes Added)",
                ),
                (
                    "p",
                    "کب آتی ہے: جب آپ Track صفحے پر Add New Episodes کے ذریعے اپنے قسط وار ناول کی مزید اقساط اپلوڈ کرتے ہیں، تو ان کی محفوظ وصولی کی تصدیق کے لیے یہ ای میل آتی ہے۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10e-email-episodes-added.png",
                    "نئی اقساط موصول ہونے کی تصدیق (New Episodes Received Email) — ① \u200fنئی اور کل اقساط کی تعداد مع Submission ID، ② \u200fٹریکنگ صفحے کا بٹن",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۶۔ ناول شائع ہونے کی اطلاع (Novel Published)",
                ),
                (
                    "p",
                    "کب آتی ہے: مبارکباد کی یہ ای میل اس وقت آتی ہے جب آپ کا مکمل ناول urdunovelbanks.com پر شائع ہو جائے۔ اس میں آپ کے شائع شدہ ناول کا براہِ راست لنک شامل ہوتا ہے جسے آپ قارئین کے ساتھ شیئر کر سکتے ہیں۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10f-email-published.png",
                    "ناول شائع ہونے کی اطلاع (Novel Published Email) — ① \u200fاشاعت کی خوشخبری، ② \u200fمصنف کے لیے خصوصی اُردو دعا، ③ \u200fTrack Submission بٹن (جہاں سے urdunovelbanks.com کا شائع شدہ لنک کھلتا ہے)",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۷۔ نئی اقساط شائع ہونے کی اطلاع (Episodes Published)",
                ),
                (
                    "p",
                    "کب آتی ہے: جب آپ کے قسط وار ناول کی نئی قسط یا اقساط ویب سائٹ پر شائع ہو جائیں، تو اس ای میل میں تازہ شائع شدہ اقساط کا براہِ راست لنک فراہم کیا جاتا ہے۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10g-email-episodes-published.png",
                    "نئی اقساط شائع ہونے کی اطلاع (Episodes Published Email) — ① \u200fشائع ہونے والی قسط نمبر کی خوشخبری، ② \u200fٹریکنگ اور لائیو لنک دیکھنے کا بٹن",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۸۔ قسط وار ناول مکمل ہونے کی اطلاع (Novel Completed)",
                ),
                (
                    "p",
                    "کب آتی ہے: جب آپ کے قسط وار ناول کی آخری قسط شائع ہو جائے اور ناول مکمل قرار پا جائے، تو تکمیل کی مبارکباد اور مکمل ناول کے لنک کے ساتھ یہ ای میل موصول ہوتی ہے۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10h-email-novel-completed.png",
                    "قسط وار ناول مکمل ہونے کی اطلاع (Novel Completed Email) — ① \u200fتمام اقساط کی کامیاب تکمیل پر مبارکباد، ② \u200fخصوصی دعا اور ٹریکنگ بٹن",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۹۔ عدم منظوری کی اطلاع (Submission Rejected)",
                ),
                (
                    "p",
                    "کب آتی ہے: اگر کوئی مسودہ اشاعتی اصولوں یا معیار پر پورا نہ اترے، تو شائستہ انداز میں وجہ اور بہتری کی تجاویز کے ساتھ یہ اطلاع بھیجی جاتی ہے تاکہ آپ نظرثانی کے بعد دوبارہ کوشش کر سکیں۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10i-email-rejected.png",
                    "عدم منظوری یا نظرثانی کی اطلاع (Submission Decision Update) — ① \u200fادارتی فیصلے کی وجہ یا نوٹ، ② \u200fتفصیلات دیکھنے کا بٹن (View Details)",
                    4.8,
                    6.2,
                ),
                (
                    "item_h",
                    "۱۰۔ ادارتی اعلانات اور خصوصی پیغامات (Official Broadcast & Announcements)",
                ),
                (
                    "p",
                    "کب آتی ہے: پورٹل کی نئی سہولیات، ماہانہ رائٹر اسپاٹ لائٹ، اہم اعلانات، یا رہنما فائلز (Attachments) مصنفین تک پہنچانے کے لیے ادارتی ٹیم کی جانب سے یہ آفیشل ای میلز بھیجی جاتی ہیں۔",
                    "کب آتی ہے:",
                ),
                (
                    "fig",
                    "10j-email-broadcast.png",
                    "آفیشل ایڈمن براڈکاسٹ و اعلانیہ ای میل (Official Broadcast Announcement) — ① \u200fانگریزی اور اُردو پیغام، ② \u200fدعا اور پورٹل کا بٹن، ③ \u200fمنسلک رہنما فائل (Attachment)",
                    4.8,
                    6.2,
                ),
            ],
        ),
        (
            "۱۱۔ اشاعت کے بعد: آپ کی ڈیجیٹل پہچان",
            sec11_anchor,
            [
                (
                    "fig",
                    "09-writers-directory.png",
                    "پبلک رائٹرز ڈائریکٹری — ① \u200fمصنفین تلاش اور ترتیب دینے کا سرچ بار، ② \u200fمصنف کا پروفائل کارڈ مع تعارف، شائع شدہ ناولز اور Featured بیج",
                    5.8,
                    None,
                ),
                (
                    "fig",
                    "10-monthly-spotlights.png",
                    "Monthly Writer Spotlights کا صفحہ — جہاں نمایاں مصنفین کے خصوصی تعارف اور انٹرویوز شائع کیے جاتے ہیں",
                    5.8,
                    None,
                ),
            ],
        ),
        (
            "۱۵۔ رابطہ اور معاونت",
            sec15_anchor,
            [
                (
                    "fig",
                    "11-contact-support.png",
                    "رابطہ اور معاونت کا صفحہ — ① \u200fآفیشل ای میل کارڈ، ② \u200fانسٹاگرام، مرکزی ویب سائٹ اور رابطے کی تفصیلات، ③ \u200fنیچے بائیں کونے میں Need help? فوری رابطہ آئیکن",
                    5.8,
                    None,
                ),
            ],
        ),
    ]

    fig_num = 1
    for section_label, anchor, actions in plan:
        cur_anchor = anchor
        for action in actions:
            kind = action[0]
            if kind == "h2":
                cur_anchor = insert_subheading_after(doc, cur_anchor, action[1], is_major_h2=True)
            elif kind == "item_h":
                cur_anchor = insert_subheading_after(doc, cur_anchor, action[1], is_major_h2=False)
            elif kind == "p":
                cur_anchor = insert_body_para_after(
                    doc, cur_anchor, action[1], bold_prefix=action[2], keep_with_next=True
                )
            elif kind == "fig":
                _, filename, caption_body, max_w, max_h = action
                full_caption = f"شکل {to_urdu_numerals(fig_num)}: {caption_body}"
                cur_anchor = insert_figure_after(
                    doc,
                    cur_anchor,
                    SHOTS_DIR / filename,
                    full_caption,
                    max_width_in=max_w,
                    max_height_in=max_h,
                )
                print(f"[embed] شکل {to_urdu_numerals(fig_num)} ({filename}) -> '{section_label}'")
                fig_num += 1
            else:
                raise ValueError(f"Unknown action kind: {kind}")

    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT_DOCX
    out_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(out_path))
    print(f"[embed] Saved {out_path} ({fig_num - 1} total figures embedded sequentially).")


if __name__ == "__main__":
    main()
