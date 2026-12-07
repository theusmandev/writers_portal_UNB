"""
Embeds all annotated portal & writer email screenshots into a copy of
UNB_Writer_Handbook.docx without recreating or disturbing existing Urdu RTL
formatting, fonts, or tables, automatically numbering every figure sequentially
in Urdu numerals (شکل ۱، شکل ۲، ...).

Output: docs/UNB_Writer_Handbook_Illustrated.docx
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

ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DOCX = ROOT_DIR / "docs" / "UNB_Writer_Handbook.docx"
OUT_DOCX = ROOT_DIR / "docs" / "UNB_Writer_Handbook_Illustrated.docx"
SHOTS_DIR = ROOT_DIR / "docs" / "handbook-screenshots"

CAPTION_COLOR_HEX = "6B4E35"
CAPTION_COLOR_RGB = RGBColor(0x6B, 0x4E, 0x35)
CAPTION_SIZE_PT = 9.5

URDU_DIGITS = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")

# Token splitter separating circled badges, RLM, ASCII/English tokens, and Urdu runs
CIRCLED_RE = re.compile(r"([①②③④⑤⑥⑦⑧⑨⑩]|\u200f|[A-Za-z0-9@./:+_-]+(?:\s+[A-Za-z0-9@./:+_-]+)*)")


def to_urdu_numerals(n: int) -> str:
    return str(n).translate(URDU_DIGITS)


def set_rtl_paragraph_props(paragraph: docx.text.paragraph.Paragraph) -> None:
    """Marks paragraph bidi (RTL), centered alignment, and comfortable Nastaleeq line height."""
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pPr = paragraph._element.get_or_add_pPr()

    if pPr.find(qn("w:bidi")) is None:
        bidi = OxmlElement("w:bidi")
        pPr.insert(0, bidi)

    spacing = pPr.find(qn("w:spacing"))
    if spacing is None:
        spacing = OxmlElement("w:spacing")
        pPr.append(spacing)
    spacing.set(qn("w:before"), "40")
    spacing.set(qn("w:after"), "220")
    spacing.set(qn("w:line"), "280")
    spacing.set(qn("w:lineRule"), "auto")

    jc = pPr.find(qn("w:jc"))
    if jc is None:
        jc = OxmlElement("w:jc")
        pPr.append(jc)
    jc.set(qn("w:val"), "center")


def configure_run_rpr(
    run: docx.text.run.Run,
    kind: str,
    size_pt: float = CAPTION_SIZE_PT,
    color_hex: str = CAPTION_COLOR_HEX,
    bold: bool = False,
) -> None:
    """Applies font metadata matching UNB_Writer_Handbook.docx XML conventions."""
    run.font.size = Pt(size_pt)
    run.font.color.rgb = CAPTION_COLOR_RGB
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


def add_rtl_caption_runs(paragraph: docx.text.paragraph.Paragraph, text: str) -> None:
    parts = CIRCLED_RE.split(text)
    for part in parts:
        if not part:
            continue
        if len(part) == 1 and part in "①②③④⑤⑥⑦⑧⑨⑩":
            r = paragraph.add_run(part)
            configure_run_rpr(r, "symbol", bold=True)
        elif part == "\u200f":
            r = paragraph.add_run(part)
            configure_run_rpr(r, "urdu")
        elif re.fullmatch(r"[A-Za-z0-9@./:+_-]+(?:\s+[A-Za-z0-9@./:+_-]+)*", part):
            r = paragraph.add_run(part)
            configure_run_rpr(r, "latin")
        else:
            r = paragraph.add_run(part)
            configure_run_rpr(r, "urdu")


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


def insert_figure_after(
    doc: docx.document.Document,
    anchor_element,
    image_path: Path,
    caption_text: str,
    width_inches: float = 5.8,
):
    """Creates centered image + RTL Urdu caption paragraphs and inserts via XML addnext."""
    if not image_path.exists():
        raise FileNotFoundError(f"Missing screenshot file: {image_path}")

    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.keep_with_next = True
    p_img.paragraph_format.space_before = Pt(8)
    p_img.paragraph_format.space_after = Pt(4)
    p_img.add_run().add_picture(str(image_path), width=Inches(width_inches))

    p_cap = doc.add_paragraph()
    set_rtl_paragraph_props(p_cap)
    add_rtl_caption_runs(p_cap, caption_text)

    anchor_element.addnext(p_img._element)
    p_img._element.addnext(p_cap._element)
    return p_cap._element


def main() -> None:
    if not SRC_DOCX.exists():
        raise FileNotFoundError(f"Source handbook not found: {SRC_DOCX}")

    doc = docx.Document(str(SRC_DOCX))
    items = build_body_map(doc)

    # Locate structural anchors matching each handbook section cleanly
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

    # Entries: (section_label, anchor, [(filename, caption_body_without_prefix, width_inches), ...])
    insertions: list[tuple[str, object, list[tuple[str, str, float]]]] = [
        (
            "۲۔ پورٹل کے صفحات",
            sec2_anchor,
            [
                (
                    "01-portal-navigation.png",
                    "پورٹل کا مرکزی صفحہ — ① \u200fاوپری مینو (Writers، Spotlights، Updates، How it Works)، ② \u200fTrack بٹن، ③ \u200fSubmit Novel بٹن، ④ \u200fنیچے بائیں کونے میں Need help? فوری مدد کا آئیکن",
                    5.8,
                ),
            ],
        ),
        (
            "۴۔ ناول جمع کروانے کا مرحلہ وار طریقہ",
            sec4_anchor,
            [
                (
                    "02-submit-writer-info.png",
                    "سبمیشن فارم (مصنف کی معلومات) — ① \u200fمکمل نام اور قلمی نام، ② \u200fای میل ایڈریس اور پرانے مصنفین کے لیے Auto-fill کی سہولت، ③ \u200fWhatsApp نمبر اور اختیاری تعارف (Bio) و سوشل میڈیا لنک",
                    5.8,
                ),
                (
                    "03-submit-novel-files.png",
                    "سبمیشن فارم (ناول، فائلیں اور تصدیق) — ① \u200fصنف (Genre) اور مکمل یا قسط وار کا انتخاب، ② \u200fمختصر تعارف (Synopsis)، ③ \u200fمسودہ اور اختیاری کور اپلوڈ، ④ \u200fپالیسی کی تصدیق اور Submit Novel بٹن",
                    5.8,
                ),
                (
                    "04-submit-success-id.png",
                    "کامیاب سبمیشن اسکرین — ① \u200fآپ کا منفرد Submission ID کوڈ، ② \u200fایک کلک میں کوڈ کاپی کرنے کا بٹن",
                    5.8,
                ),
            ],
        ),
        (
            "۶۔ قسط وار (Ongoing) ناول",
            sec6_anchor,
            [
                (
                    "07-track-ongoing-episodes.png",
                    "قسط وار (Ongoing) ناول کی ٹریکنگ — ① \u200fجمع شدہ اقساط کی تفصیل، ② \u200fنئی اقساط شامل کرنے کے لیے Add New Episodes بٹن",
                    5.8,
                ),
            ],
        ),
        (
            "۷۔ Submission ID اور لائیو ٹریکنگ",
            sec7_anchor,
            [
                (
                    "05-track-search.png",
                    "لائیو ٹریکنگ سرچ فارم (Submission ID کے ذریعے) — ① \u200fاپنا Submission ID درج کریں، ② \u200fفارم والا ای میل ایڈریس لکھیں، ③ \u200fسٹیٹس دیکھنے کے لیے Track Submission دبائیں",
                    5.8,
                ),
                (
                    "06b-track-view-all-submissions.png",
                    "اپنے تمام ناولز ایک ساتھ دیکھیں (View All My Submissions) — ① \u200fای میل سرچ ٹیب اور خانہ، ② \u200fآپ کے تمام جمع شدہ ناولز، Submission ID، تاریخیں اور سٹیٹس بیجز، ③ \u200fکسی بھی ناول کی مکمل تفصیل کھولنے کا فوری لنک (Track Status)",
                    5.8,
                ),
            ],
        ),
        (
            "۸۔ اشاعت کے 9 مراحل",
            sec8_anchor,
            [
                (
                    "06-track-progress-timeline.png",
                    "اشاعت کے ۹ مراحل کی لائیو ٹائم لائن — ① \u200fموجودہ سٹیٹس بیج (Approved)، ② \u200fسبمیشن کی تاریخیں اور آئی ڈی، ③ \u200f۹ مراحل کی مکمل پروگریس ٹائم لائن",
                    5.8,
                ),
                (
                    "07b-track-scheduled-date.png",
                    "اشاعت کے لیے شیڈول سٹیٹس (Scheduled for Publication) — ① \u200fسٹیٹس بیج، ② \u200fایڈمن کی جانب سے مقرر کردہ اشاعت کی تاریخ اور لائیو کاؤنٹ ڈاؤن، ③ \u200fمرحلہ ۸ (Publication Scheduling) تک مکمل پروگریس ٹائم لائن",
                    5.8,
                ),
            ],
        ),
        (
            '۹۔ اگر سٹیٹس "Action Required" ہو جائے',
            sec9_anchor,
            [
                (
                    "08-track-action-required.png",
                    '"Action Required" سٹیٹس کی صورت میں ٹریکنگ صفحہ — ① \u200fسٹیٹس بیج، ② \u200fسب سے اوپر نمایاں ادارتی پیغام اور ہدایت، ③ \u200fمصنف کے جواب بھیجنے کا فارم',
                    5.8,
                ),
            ],
        ),
        (
            "۱۰۔ ای میل اطلاعات",
            sec10_anchor,
            [
                (
                    "10a-email-confirmation.png",
                    "ای میل نمونہ: سبمیشن موصول ہونے کی تصدیق (Submission Confirmation Email) — ① \u200fای میل کا عنوان مع Submission ID، ② \u200fناول کی منفرد آئی ڈی، ③ \u200fلائیو ٹریکنگ صفحے کا بٹن (Track Your Submission)",
                    5.0,
                ),
                (
                    "10b-email-action-required.png",
                    "ای میل نمونہ: اصلاح یا اضافی معلومات کی درخواست (Action Required Email) — ① \u200fای میل عنوان مع آئی ڈی، ② \u200fادارتی ٹیم کا مخصوص پیغام اور ہدایت، ③ \u200fفوراً جواب دینے کا بٹن (Respond Now)",
                    5.0,
                ),
                (
                    "10c-email-scheduled.png",
                    "ای میل نمونہ: ناول کی اشاعت شیڈول ہونے کی اطلاع (Scheduled for Publishing Email) — ① \u200fایڈمن کی جانب سے مقرر کردہ اشاعت کی تاریخ اور وقت (PKT)، ② \u200fمصنف کے لیے دعا، ③ \u200fٹریکنگ صفحے کا بٹن",
                    5.0,
                ),
                (
                    "10d-email-episode-scheduled.png",
                    "ای میل نمونہ: قسط وار ناول کی اگلی قسط شیڈول ہونے کی اطلاع (Episode Scheduled Email) — ① \u200fاگلی قسط کی مقررہ اشاعت کی تاریخ اور وقت (PKT)، ② \u200fلائیو سٹیٹس دیکھنے کا بٹن",
                    5.0,
                ),
                (
                    "10e-email-episodes-added.png",
                    "ای میل نمونہ: قسط وار ناول کی نئی اقساط موصول ہونے کی تصدیق (New Episodes Received Email) — ① \u200fنئی اور کل اقساط کی تعداد مع Submission ID، ② \u200fٹریکنگ صفحے کا بٹن",
                    5.0,
                ),
                (
                    "10f-email-published.png",
                    "ای میل نمونہ: ناول شائع ہونے کی مبارکباد (Novel Published Email) — ① \u200fاشاعت کی خوشخبری، ② \u200fمصنف کے لیے خصوصی اُردو دعا، ③ \u200fTrack Submission بٹن (جہاں سے urdunovelbanks.com کا براہِ راست لنک کھلتا ہے)",
                    5.0,
                ),
                (
                    "10g-email-episodes-published.png",
                    "ای میل نمونہ: نئی قسط شائع ہونے کی اطلاع (New Episode Published Email) — ① \u200fشائع ہونے والی قسط نمبر کی خوشخبری، ② \u200fٹریکنگ اور لائیو لنک دیکھنے کا بٹن",
                    5.0,
                ),
                (
                    "10h-email-novel-completed.png",
                    "ای میل نمونہ: قسط وار ناول مکمل ہونے پر تہنیتی پیغام (Novel Completed Email) — ① \u200fتمام اقساط کی کامیاب تکمیل پر مبارکباد، ② \u200fخصوصی دعا اور ٹریکنگ بٹن",
                    5.0,
                ),
                (
                    "10i-email-rejected.png",
                    "ای میل نمونہ: ادارتی نظرثانی یا نامنظوری کی اطلاع (Submission Decision Update) — ① \u200fفیصلے کی وجہ یا ادارتی نوٹ، ② \u200fتفصیلات دیکھنے کا بٹن (View Details)",
                    5.0,
                ),
                (
                    "10j-email-broadcast.png",
                    "ای میل نمونہ: آفیشل ایڈمن براڈکاسٹ و اعلانیہ ای میل (Official Broadcast Announcement) — ① \u200fانگریزی اور اُردو پیغام، ② \u200fدعا اور پورٹل کا بٹن، ③ \u200fمنسلک رہنما فائل (Attachment)",
                    5.0,
                ),
            ],
        ),
        (
            "۱۱۔ اشاعت کے بعد: آپ کی ڈیجیٹل پہچان",
            sec11_anchor,
            [
                (
                    "09-writers-directory.png",
                    "پبلک رائٹرز ڈائریکٹری — ① \u200fمصنفین تلاش اور ترتیب دینے کا سرچ بار، ② \u200fمصنف کا پروفائل کارڈ مع تعارف، شائع شدہ ناولز اور Featured بیج",
                    5.8,
                ),
                (
                    "10-monthly-spotlights.png",
                    "Monthly Writer Spotlights کا صفحہ — جہاں نمایاں مصنفین کے خصوصی تعارف اور انٹرویوز شائع کیے جاتے ہیں",
                    5.8,
                ),
            ],
        ),
        (
            "۱۵۔ رابطہ اور معاونت",
            sec15_anchor,
            [
                (
                    "11-contact-support.png",
                    "رابطہ اور معاونت کا صفحہ — ① \u200fآفیشل ای میل کارڈ، ② \u200fانسٹاگرام، مرکزی ویب سائٹ اور رابطے کی تفصیلات، ③ \u200fنیچے بائیں کونے میں Need help? فوری رابطہ آئیکن",
                    5.8,
                ),
            ],
        ),
    ]

    fig_num = 1
    for section_label, anchor, figs in insertions:
        cur_anchor = anchor
        for filename, caption_body, width_in in figs:
            full_caption = f"شکل {to_urdu_numerals(fig_num)}: {caption_body}"
            cur_anchor = insert_figure_after(
                doc,
                cur_anchor,
                SHOTS_DIR / filename,
                full_caption,
                width_inches=width_in,
            )
            print(f"[embed] شکل {to_urdu_numerals(fig_num)} ({filename}) -> '{section_label}'")
            fig_num += 1

    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT_DOCX
    out_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(out_path))
    print(f"[embed] Saved {out_path} ({fig_num - 1} total figures embedded sequentially).")


if __name__ == "__main__":
    main()
