"""Redesigned SNH'26 SaaS Product Presentation for StateSync Web.

Palette:
  - Background:       #F6F7F5 (warm off-white)
  - Dark Navy:        #202C3B (primary text & selective cover/feature/closing bg)
  - Secondary Text:   #687684
  - Primary Accent:   #7894A8
  - Secondary Accent: #DCE5E1
  - Soft Neutral:     #E9ECE8
  - Highlight:        #D6C7B3
  - White:            #FFFFFF

Run:
    python presentation/generate_presentation.py
"""

import os
from PIL import Image
from lxml import etree
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS_DIR = os.path.join(HERE, "assets", "screenshots")
OUT_PPTX = os.path.join(HERE, "StateSync_Web_SNH26_Presentation.pptx")

# Exact Requested Palette
BG_WARM = RGBColor(246, 247, 245)       # #F6F7F5
NAVY = RGBColor(32, 44, 59)             # #202C3B
NAVY_SOFT = RGBColor(42, 57, 76)        # subtle navy surface
TEXT_SEC = RGBColor(104, 118, 132)      # #687684
ACCENT_PRI = RGBColor(120, 148, 168)    # #7894A8
ACCENT_SEC = RGBColor(220, 229, 225)    # #DCE5E1
NEUTRAL_SOFT = RGBColor(233, 236, 232)  # #E9ECE8
HIGHLIGHT = RGBColor(214, 199, 179)     # #D6C7B3
WHITE = RGBColor(255, 255, 255)         # #FFFFFF
BORDER_LIGHT = RGBColor(218, 224, 220)  # subtle thin card border

FONT_FAMILY = "Segoe UI"
TOTAL_SLIDES = 13


def add_fade_transition(slide, speed="med"):
    """Add a subtle PowerPoint fade transition via OpenXML."""
    ns_p = "http://schemas.openxmlformats.org/presentationml/2006/main"
    trans = etree.Element(f"{{{ns_p}}}transition", spd=speed)
    etree.SubElement(trans, f"{{{ns_p}}}fade")
    slide._element.append(trans)


def set_bg(slide, color=BG_WARM):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rounded_box(
    slide,
    x,
    y,
    w,
    h,
    fill_rgb=WHITE,
    line_rgb=BORDER_LIGHT,
    line_pt=0.75,
    radius=0.06,
    shadow=False,
):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    shape.adjustments[0] = radius
    shape.shadow.inherit = shadow
    if fill_rgb is not None:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill_rgb
    else:
        shape.fill.background()
    if line_rgb is not None:
        shape.line.color.rgb = line_rgb
        shape.line.width = Pt(line_pt)
    else:
        shape.line.fill.background()
    return shape


def add_pill(slide, x, y, w, h, text, fill_rgb=ACCENT_SEC, text_rgb=NAVY, size=11, line_rgb=None):
    pill = add_rounded_box(
        slide, x, y, w, h, fill_rgb=fill_rgb, line_rgb=line_rgb, line_pt=0.75, radius=0.48
    )
    tf = pill.text_frame
    tf.word_wrap = False
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = Inches(0.12)
    tf.margin_right = Inches(0.12)
    tf.margin_top = 0
    tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    p.text = text
    p.font.name = FONT_FAMILY
    p.font.size = Pt(size)
    p.font.bold = True
    p.font.color.rgb = text_rgb
    return pill


def add_text(
    slide,
    x,
    y,
    w,
    h,
    text,
    size=15,
    color=NAVY,
    bold=False,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.TOP,
    line_spacing=1.22,
):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = align
    p.text = text
    p.font.name = FONT_FAMILY
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.color.rgb = color
    p.line_spacing = line_spacing
    return tb


def add_image_framed(slide, img_path, x, y, w, h, frame_fill=WHITE, border_rgb=BORDER_LIGHT, pad=0.14):
    """Place an authentic screenshot inside a clean rounded SaaS frame."""
    add_rounded_box(
        slide,
        x,
        y,
        w,
        h,
        fill_rgb=frame_fill,
        line_rgb=border_rgb,
        line_pt=0.75,
        radius=0.04,
        shadow=True,
    )
    inner_x = x + pad
    inner_y = y + pad
    inner_w = w - 2 * pad
    inner_h = h - 2 * pad
    with Image.open(img_path) as im:
        iw, ih = im.size
    ratio = iw / ih
    box_ratio = inner_w / inner_h
    if ratio > box_ratio:
        pw = inner_w
        ph = inner_w / ratio
        px = inner_x
        py = inner_y + (inner_h - ph) / 2
    else:
        ph = inner_h
        pw = inner_h * ratio
        py = inner_y
        px = inner_x + (inner_w - pw) / 2
    slide.shapes.add_picture(img_path, Inches(px), Inches(py), width=Inches(pw), height=Inches(ph))


def add_arrow(slide, x1, y1, x2, y2, color=ACCENT_PRI, bidirectional=False):
    if abs(y2 - y1) < 0.02:
        lx = min(x1, x2)
        lw = abs(x2 - x1)
        bar = slide.shapes.add_shape(
            MSO_SHAPE.RECTANGLE, Inches(lx), Inches(y1 - 0.012), Inches(lw), Inches(0.024)
        )
        bar.shadow.inherit = False
        bar.fill.solid()
        bar.fill.fore_color.rgb = color
        bar.line.fill.background()

        tri_r = slide.shapes.add_shape(
            MSO_SHAPE.ISOSCELES_TRIANGLE, Inches(x2 - 0.09), Inches(y1 - 0.06), Inches(0.11), Inches(0.12)
        )
        tri_r.shadow.inherit = False
        tri_r.rotation = 90
        tri_r.fill.solid()
        tri_r.fill.fore_color.rgb = color
        tri_r.line.fill.background()

        if bidirectional:
            tri_l = slide.shapes.add_shape(
                MSO_SHAPE.ISOSCELES_TRIANGLE, Inches(lx - 0.01), Inches(y1 - 0.06), Inches(0.11), Inches(0.12)
            )
            tri_l.shadow.inherit = False
            tri_l.rotation = 270
            tri_l.fill.solid()
            tri_l.fill.fore_color.rgb = color
            tri_l.line.fill.background()
    else:
        ly = min(y1, y2)
        lh = abs(y2 - y1)
        bar = slide.shapes.add_shape(
            MSO_SHAPE.RECTANGLE, Inches(x1 - 0.012), Inches(ly), Inches(0.024), Inches(lh)
        )
        bar.shadow.inherit = False
        bar.fill.solid()
        bar.fill.fore_color.rgb = color
        bar.line.fill.background()

        tri_d = slide.shapes.add_shape(
            MSO_SHAPE.ISOSCELES_TRIANGLE, Inches(x1 - 0.06), Inches(y2 - 0.09), Inches(0.12), Inches(0.11)
        )
        tri_d.shadow.inherit = False
        tri_d.rotation = 180
        tri_d.fill.solid()
        tri_d.fill.fore_color.rgb = color
        tri_d.line.fill.background()

        if bidirectional:
            tri_u = slide.shapes.add_shape(
                MSO_SHAPE.ISOSCELES_TRIANGLE, Inches(x1 - 0.06), Inches(ly - 0.01), Inches(0.12), Inches(0.11)
            )
            tri_u.shadow.inherit = False
            tri_u.fill.solid()
            tri_u.fill.fore_color.rgb = color
            tri_u.line.fill.background()


def add_header(slide, section_badge, title, subtitle, slide_num, dark=False):
    set_bg(slide, NAVY if dark else BG_WARM)
    add_fade_transition(slide)

    pill_bg = NAVY_SOFT if dark else ACCENT_SEC
    pill_fg = HIGHLIGHT if dark else NAVY
    pill_w = max(2.6, len(section_badge) * 0.095 + 0.5)
    add_pill(slide, 0.75, 0.40, pill_w, 0.34, section_badge, fill_rgb=pill_bg, text_rgb=pill_fg, size=10.5)

    fg = WHITE if dark else NAVY
    sec = ACCENT_SEC if dark else TEXT_SEC

    add_text(
        slide,
        9.4,
        0.42,
        3.18,
        0.30,
        f"StateSync Web  ·  {slide_num:02d} / {TOTAL_SLIDES:02d}",
        size=11,
        color=sec,
        bold=True,
        align=PP_ALIGN.RIGHT,
    )
    add_text(slide, 0.75, 0.86, 11.83, 0.56, title, size=30, color=fg, bold=True)
    if subtitle:
        add_text(slide, 0.75, 1.44, 11.83, 0.36, subtitle, size=15, color=sec)


def add_icon_badge(slide, x, y, symbol, fill_rgb=ACCENT_SEC, text_rgb=NAVY):
    badge = add_rounded_box(
        slide, x, y, 0.54, 0.54, fill_rgb=fill_rgb, line_rgb=None, radius=0.28
    )
    tf = badge.text_frame
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    p.text = symbol
    p.font.name = FONT_FAMILY
    p.font.size = Pt(18)
    p.font.bold = True
    p.font.color.rgb = text_rgb


# ==============================================================================
# SLIDE 1 — COVER (SECTION 01: BASIC INFORMATION) [Dark Navy #202C3B]
# ==============================================================================
def build_slide_01(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_bg(slide, NAVY)
    add_fade_transition(slide)

    add_pill(
        slide,
        0.80,
        0.68,
        3.65,
        0.38,
        "01  ·  SNH'26  ·  WEB DEVELOPMENT",
        fill_rgb=NAVY_SOFT,
        text_rgb=HIGHLIGHT,
        size=11,
        line_rgb=ACCENT_PRI,
    )

    add_text(slide, 0.80, 1.38, 5.4, 0.85, "StateSync Web", size=44, color=WHITE, bold=True)
    add_text(
        slide,
        0.80,
        2.15,
        5.4,
        0.48,
        "Websites That Resume Themselves.",
        size=22,
        color=HIGHLIGHT,
        bold=True,
    )
    add_text(
        slide,
        0.80,
        2.78,
        5.1,
        0.75,
        "Capture, synchronize, and restore your exact working context across devices and offline drops.",
        size=16,
        color=ACCENT_SEC,
        line_spacing=1.30,
    )

    # Spacious Participant Card
    add_rounded_box(
        slide, 0.80, 3.92, 5.15, 2.55, fill_rgb=NAVY_SOFT, line_rgb=ACCENT_PRI, line_pt=0.75, radius=0.08
    )
    meta = [
        ("Participant", "N. Saketh Ram"),
        ("Track", "Web Development Track"),
        ("Project ID", "SNH-WD-01  [Editable Portal ID]"),
        ("Event", "SpectoV National Hackathon"),
    ]
    for idx, (k, v) in enumerate(meta):
        ry = 4.14 + idx * 0.56
        add_text(slide, 1.08, ry, 1.45, 0.34, k, size=12, color=ACCENT_PRI, bold=True)
        add_text(slide, 2.58, ry - 0.02, 3.15, 0.36, v, size=15, color=WHITE, bold=(idx == 0))

    # Right Centerpiece Product Mockup
    add_image_framed(
        slide,
        os.path.join(SHOTS_DIR, "builder.png"),
        6.30,
        0.95,
        6.28,
        5.55,
        frame_fill=WHITE,
        border_rgb=ACCENT_PRI,
        pad=0.16,
    )
    add_text(
        slide,
        6.30,
        6.64,
        6.28,
        0.30,
        "StateSync Web — Live 5-Step Resumable Dashboard Builder",
        size=12,
        color=ACCENT_SEC,
        align=PP_ALIGN.CENTER,
    )


# ==============================================================================
# SLIDE 2 — PROBLEM STATEMENT (SECTION 02) [Warm Off-White #F6F7F5]
# ==============================================================================
def build_slide_02(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "02  ·  PROBLEM STATEMENT",
        "Web applications should remember where users left off.",
        "Modern apps save final submissions — losing everything users built along the way.",
        slide_num=2,
    )

    cards = [
        ("✕", "Lost Progress", "Unexpected browser closures wipe unsaved edits, layouts, and scratchpad work.", HIGHLIGHT),
        ("⏸", "Interrupted Sessions", "Returning hours later forces users to repeat multi-step workflows from scratch.", ACCENT_SEC),
        ("⊘", "Offline Connectivity", "Network drops interrupt editing and risk losing pending user actions.", ACCENT_SEC),
        ("⇄", "Multi-Device Disruption", "Switching from laptop to tablet leaves live context behind on the old device.", HIGHLIGHT),
    ]

    for idx, (icon, title, desc, badge_bg) in enumerate(cards):
        ci = idx % 2
        ri = idx // 2
        x = 0.75 + ci * 6.02
        y = 2.08 + ri * 2.42
        add_rounded_box(slide, x, y, 5.80, 2.18, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.08, shadow=True)
        add_icon_badge(slide, x + 0.32, y + 0.32, icon, fill_rgb=badge_bg, text_rgb=NAVY)
        add_text(slide, x + 1.06, y + 0.36, 4.4, 0.38, title, size=20, color=NAVY, bold=True)
        add_text(slide, x + 0.32, y + 1.08, 5.12, 0.85, desc, size=15.5, color=TEXT_SEC, line_spacing=1.28)


# ==============================================================================
# SLIDE 3 — TARGET USERS & RELEVANCE (SECTION 02 CONT.) [Warm Off-White]
# ==============================================================================
def build_slide_03(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "02  ·  TARGET USERS & RELEVANCE",
        "Built for Teams Working Across Sessions & Devices",
        "Eliminating rework for multi-step web users while preserving operational control.",
        slide_num=3,
    )

    users = [
        ("A", "Analytics Authors", "Preserve multi-step dashboard drafts and intermediate calculator formulas."),
        ("F", "Field Teams", "Keep editing reliably during unstable connectivity on laptops or tablets."),
        ("R", "Reviewers", "Inspect live shared work safely with clear read-only permission boundaries."),
        ("W", "Workspace Admins", "Enforce role changes immediately when sessions restore across devices."),
    ]
    for idx, (sym, role, benefit) in enumerate(users):
        ci = idx % 2
        ri = idx // 2
        x = 0.75 + ci * 6.02
        y = 2.02 + ri * 1.54
        add_rounded_box(slide, x, y, 5.80, 1.34, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.08, shadow=True)
        add_icon_badge(slide, x + 0.26, y + 0.38, sym, fill_rgb=ACCENT_SEC, text_rgb=NAVY)
        add_text(slide, x + 0.98, y + 0.22, 4.5, 0.34, role, size=18, color=NAVY, bold=True)
        add_text(slide, x + 0.98, y + 0.60, 4.55, 0.62, benefit, size=14.5, color=TEXT_SEC, line_spacing=1.2)

    # Compact Challenge Mapping Visual (Bottom Strip)
    add_rounded_box(slide, 0.75, 5.26, 11.83, 1.72, fill_rgb=NAVY, line_rgb=None, radius=0.07)
    add_text(slide, 1.05, 5.44, 5.0, 0.30, "SNH-WD-01 CHALLENGE MAPPING", size=12, color=HIGHLIGHT, bold=True)

    pillars = [
        ("Session Recovery", "Resume exact step, scroll & scratch math"),
        ("Synchronization", "Lamport operations over WebSocket & HTTP"),
        ("Conflict Resolution", "Auto-merge fields + Merge UI on overlap"),
    ]
    for idx, (pt, pd) in enumerate(pillars):
        px = 1.05 + idx * 3.85
        add_rounded_box(slide, px, 5.84, 3.55, 0.92, fill_rgb=NAVY_SOFT, line_rgb=ACCENT_PRI, radius=0.08)
        add_text(slide, px + 0.20, 5.94, 3.15, 0.30, pt, size=15, color=WHITE, bold=True)
        add_text(slide, px + 0.20, 6.26, 3.15, 0.38, pd, size=12.5, color=ACCENT_SEC)
        if idx < 2:
            add_arrow(slide, px + 3.55, 6.30, px + 3.85, 6.30, color=HIGHLIGHT)


# ==============================================================================
# SLIDE 4 — SYSTEM ARCHITECTURE (SECTION 03) [Warm Off-White]
# ==============================================================================
def build_slide_04(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "03  ·  SOLUTION ARCHITECTURE",
        "Clean, Local-First System Architecture",
        "Client persistence first, synchronized deterministically with a lightweight Node & SQLite server.",
        slide_num=4,
    )

    # Two spacious zone containers
    add_rounded_box(slide, 0.75, 2.02, 6.95, 4.92, fill_rgb=NEUTRAL_SOFT, line_rgb=BORDER_LIGHT, radius=0.05)
    add_text(slide, 1.02, 2.18, 4.0, 0.30, "CLIENT APPLICATION", size=12, color=TEXT_SEC, bold=True)

    add_rounded_box(slide, 8.05, 2.02, 4.53, 4.92, fill_rgb=ACCENT_SEC, line_rgb=BORDER_LIGHT, radius=0.05)
    add_text(slide, 8.32, 2.18, 4.0, 0.30, "BACKEND & STORAGE", size=12, color=NAVY, bold=True)

    def arch_node(x, y, w, h, label, accent_fill=WHITE, dark_node=False):
        bg = NAVY if dark_node else accent_fill
        fg = WHITE if dark_node else NAVY
        box = add_rounded_box(slide, x, y, w, h, fill_rgb=bg, line_rgb=BORDER_LIGHT if not dark_node else None, radius=0.10, shadow=True)
        tf = box.text_frame
        tf.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        p.text = label
        p.font.name = FONT_FAMILY
        p.font.size = Pt(16)
        p.font.bold = True
        p.font.color.rgb = fg

    # Client nodes (4 exact requested nodes)
    arch_node(1.10, 2.68, 2.85, 1.12, "React Frontend")
    arch_node(4.45, 2.68, 2.85, 1.12, "Zustand State Management")
    arch_node(1.10, 4.30, 2.85, 1.12, "Dexie / IndexedDB", accent_fill=HIGHLIGHT)
    arch_node(4.45, 4.30, 2.85, 1.12, "Sync Engine", dark_node=True)

    # Server nodes (3 exact requested nodes)
    arch_node(8.45, 2.68, 3.73, 1.12, "Express Backend")
    arch_node(8.45, 4.30, 3.73, 1.12, "WebSocket Server")
    arch_node(8.45, 5.72, 3.73, 1.00, "SQLite Database", dark_node=True)

    # Directional Connectors (clean orthogonal alignment)
    add_arrow(slide, 3.95, 3.24, 4.45, 3.24, color=ACCENT_PRI, bidirectional=True)
    add_arrow(slide, 2.52, 3.80, 2.52, 4.30, color=ACCENT_PRI)
    add_arrow(slide, 5.87, 3.80, 5.87, 4.30, color=ACCENT_PRI)
    add_arrow(slide, 3.95, 4.86, 4.45, 4.86, color=ACCENT_PRI, bidirectional=True)
    # Sync Engine <-> WebSocket Server (aligned!) & Express
    add_arrow(slide, 7.30, 4.86, 8.45, 4.86, color=NAVY, bidirectional=True)
    add_arrow(slide, 10.31, 3.80, 10.31, 4.30, color=NAVY, bidirectional=True)
    add_arrow(slide, 10.31, 5.42, 10.31, 5.72, color=NAVY)

    # Bottom Client Supporting Layer (Multi-Tab + Service Worker)
    add_rounded_box(slide, 1.10, 5.76, 6.20, 0.90, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.14, shadow=True)
    add_text(
        slide,
        1.30,
        5.94,
        5.80,
        0.54,
        "Browser Resilience Layer  ·  BroadcastChannel (Multi-Tab) + Service Worker (Offline Shell)",
        size=13.5,
        color=TEXT_SEC,
        bold=True,
        align=PP_ALIGN.CENTER,
        valign=MSO_ANCHOR.MIDDLE,
    )


# ==============================================================================
# SLIDE 5 — TECHNOLOGY STACK (SECTION 03 CONT.) [Warm Off-White]
# ==============================================================================
def build_slide_05(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "03  ·  TECHNOLOGY STACK",
        "Lightweight, Local-First Technology Foundation",
        "Zero external paid dependencies — runs cleanly with one command.",
        slide_num=5,
    )

    # Row 1: 3 Cards (Frontend, Persistence, Backend)
    row1 = [
        ("Frontend", ["React", "TypeScript", "Vite", "Zustand"], "Typed 5-step builder UI and reactive state capture.", WHITE),
        ("Persistence", ["Dexie", "IndexedDB", "Service Worker"], "Local snapshots, offline queue, and cached app shell.", ACCENT_SEC),
        ("Backend", ["Node.js", "Express", "WebSocket"], "Real-time /ws sync, REST API, and RBAC guards.", WHITE),
    ]
    for idx, (cat, tags, desc, bg) in enumerate(row1):
        x = 0.75 + idx * 4.02
        add_rounded_box(slide, x, 2.02, 3.78, 2.42, fill_rgb=bg, line_rgb=BORDER_LIGHT, radius=0.08, shadow=True)
        add_text(slide, x + 0.28, 2.24, 3.2, 0.34, cat, size=20, color=NAVY, bold=True)

        # Compact technology pills
        px = x + 0.28
        py = 2.72
        for tag in tags:
            tw = max(0.88, len(tag) * 0.095 + 0.32)
            if px + tw > x + 3.55:
                px = x + 0.28
                py += 0.40
            add_pill(slide, px, py, tw, 0.32, tag, fill_rgb=NAVY if bg == ACCENT_SEC else NEUTRAL_SOFT, text_rgb=WHITE if bg == ACCENT_SEC else NAVY, size=11)
            px += tw + 0.10

        add_text(slide, x + 0.28, 3.58, 3.22, 0.72, desc, size=14, color=TEXT_SEC, line_spacing=1.22)

    # Row 2: 2 Wide Cards (Database, Testing) — varies layout!
    row2 = [
        ("Database", ["SQLite", "better-sqlite3"], "Append-only operation log, latest session snapshots, and idempotent publish runs.", HIGHLIGHT),
        ("Testing", ["Vitest", "Playwright"], "10 unit & API integration tests plus 5 dual-browser-context E2E scenarios.", WHITE),
    ]
    for idx, (cat, tags, desc, bg) in enumerate(row2):
        x = 0.75 + idx * 6.02
        add_rounded_box(slide, x, 4.70, 5.80, 2.15, fill_rgb=bg, line_rgb=BORDER_LIGHT, radius=0.08, shadow=True)
        add_text(slide, x + 0.32, 4.92, 5.1, 0.34, cat, size=20, color=NAVY, bold=True)
        px = x + 0.32
        for tag in tags:
            tw = max(1.0, len(tag) * 0.105 + 0.36)
            add_pill(slide, px, 5.38, tw, 0.34, tag, fill_rgb=NAVY, text_rgb=WHITE, size=11.5)
            px += tw + 0.12
        add_text(slide, x + 0.32, 5.90, 5.16, 0.75, desc, size=15, color=NAVY if bg == HIGHLIGHT else TEXT_SEC, line_spacing=1.22)


# ==============================================================================
# SLIDE 6 — FIVE-STEP DASHBOARD BUILDER (SECTION 03 CONT.) [Warm Off-White]
# ==============================================================================
def build_slide_06(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "03  ·  HOST APPLICATION",
        "Five-Step Resumable Dashboard Builder",
        "Every wizard step, widget selection, and intermediate calculation is preserved automatically.",
        slide_num=6,
    )

    steps = [
        ("1", "Data Source"),
        ("2", "Add Widgets"),
        ("3", "Configure"),
        ("4", "Review"),
        ("5", "Publish"),
    ]
    sx = 0.75
    sw = 2.12
    gap = 0.305
    for idx, (num, label) in enumerate(steps):
        x = sx + idx * (sw + gap)
        active = idx == 2
        add_rounded_box(
            slide,
            x,
            2.00,
            sw,
            0.94,
            fill_rgb=NAVY if active else WHITE,
            line_rgb=BORDER_LIGHT if not active else None,
            radius=0.14,
            shadow=True,
        )
        add_icon_badge(
            slide,
            x + 0.14,
            2.20,
            num,
            fill_rgb=HIGHLIGHT if active else ACCENT_SEC,
            text_rgb=NAVY,
        )
        add_text(
            slide,
            x + 0.72,
            2.30,
            1.34,
            0.36,
            label,
            size=14,
            color=WHITE if active else NAVY,
            bold=True,
        )
        if idx < 4:
            add_arrow(slide, x + sw, 2.47, x + sw + gap, 2.47, color=ACCENT_PRI)

    # Large Authentic Screenshot
    add_image_framed(
        slide,
        os.path.join(SHOTS_DIR, "widget_config.png"),
        0.75,
        3.20,
        7.85,
        3.82,
        frame_fill=WHITE,
        pad=0.14,
    )

    # Concise Side Highlight Card
    add_rounded_box(slide, 8.88, 3.20, 3.70, 3.82, fill_rgb=NEUTRAL_SOFT, line_rgb=BORDER_LIGHT, radius=0.07)
    add_text(slide, 9.18, 3.46, 3.1, 0.36, "What Gets Preserved", size=20, color=NAVY, bold=True)
    points = [
        "Active wizard step and completion status.",
        "Selected widget and inspector panel tab.",
        "Live Calculator inputs and intermediate results.",
        "Idempotent publish state across retries.",
    ]
    for i, pt in enumerate(points):
        py = 4.02 + i * 0.70
        add_icon_badge(slide, 9.18, py, "•", fill_rgb=WHITE, text_rgb=NAVY)
        add_text(slide, 9.84, py + 0.04, 2.50, 0.54, pt, size=13, color=NAVY, line_spacing=1.15)


# ==============================================================================
# SLIDE 7 — WEB APPLICATION DATA FLOW (SECTION 04) [Warm Off-White]
# ==============================================================================
def build_slide_07(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "04  ·  WEB DEVELOPMENT ARCHITECTURE",
        "Frontend → Backend → Database Data Flow",
        "Granular field-level operations travel reliably from user interaction to SQLite and peer devices.",
        slide_num=7,
    )

    nodes = [
        ("USER", "Edits title, widgets, or calculator", WHITE, NAVY),
        ("FRONTEND", "Zustand + Dexie local snapshot", ACCENT_SEC, NAVY),
        ("SYNC ENGINE", "WebSocket /ws or HTTP fallback", NAVY, WHITE),
        ("BACKEND", "Express REST, Auth & RBAC", WHITE, NAVY),
        ("DATABASE", "SQLite op log & snapshots", NAVY, WHITE),
        ("RESPONSE", "sync:ack + peer broadcast", HIGHLIGHT, NAVY),
    ]

    nx = 0.75
    nw = 1.76
    ngap = 0.252
    for idx, (label, sub, bg, fg) in enumerate(nodes):
        x = nx + idx * (nw + ngap)
        add_rounded_box(
            slide,
            x,
            2.38,
            nw,
            1.45,
            fill_rgb=bg,
            line_rgb=BORDER_LIGHT if bg == WHITE else None,
            radius=0.12,
            shadow=True,
        )
        add_text(slide, x + 0.12, 2.86, nw - 0.24, 0.42, label, size=15.5, color=fg, bold=True, align=PP_ALIGN.CENTER)
        add_text(slide, x + 0.04, 4.02, nw - 0.08, 0.65, sub, size=12.5, color=TEXT_SEC, align=PP_ALIGN.CENTER, line_spacing=1.18)
        if idx < 5:
            add_arrow(slide, x + nw, 3.10, x + nw + ngap, 3.10, color=ACCENT_PRI)

    # Bottom 3 Concise Implementation Cards
    pillars = [
        ("RBAC & Security", "scrypt password hashes, Bearer tokens, and server-enforced Viewer read-only protection."),
        ("Idempotent Sync", "Every operation carries a Lamport clock and unique idempotencyKey to prevent duplicates."),
        ("Multi-Tab Safety", "BroadcastChannel coordinates tabs in the same browser without triggering conflicts."),
    ]
    for idx, (pt, pd) in enumerate(pillars):
        px = 0.75 + idx * 4.02
        add_rounded_box(slide, px, 4.98, 3.78, 1.88, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.08, shadow=True)
        add_text(slide, px + 0.28, 5.20, 3.22, 0.34, pt, size=18, color=NAVY, bold=True)
        add_text(slide, px + 0.28, 5.64, 3.22, 1.00, pd, size=14.5, color=TEXT_SEC, line_spacing=1.24)


# ==============================================================================
# SLIDE 8 — OFFLINE EDITING & RECOVERY (SECTION 04 CONT.) [Selective Dark Navy]
# ==============================================================================
def build_slide_08(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "04  ·  OFFLINE & RECOVERY",
        "Your work continues, even when the connection doesn't.",
        "Offline edits queue locally in IndexedDB and replay automatically on reconnect.",
        slide_num=8,
        dark=True,
    )

    flow = [
        ("1", "Go Offline", "Status badge switches to OFFLINE."),
        ("2", "Edit Locally", "Build widgets and scratch math locally."),
        ("3", "Queue Changes", "Operations persist safely in IndexedDB."),
        ("4", "Reconnect", "Queued changes replay in exact order."),
        ("5", "Resume Work", "Restore step, scroll, and draft anywhere."),
    ]
    for idx, (num, title, sub) in enumerate(flow):
        y = 2.02 + idx * 0.98
        add_rounded_box(
            slide, 0.75, y, 4.45, 0.82, fill_rgb=NAVY_SOFT, line_rgb=ACCENT_PRI, line_pt=0.75, radius=0.14
        )
        add_icon_badge(
            slide,
            0.94,
            y + 0.14,
            num,
            fill_rgb=HIGHLIGHT if idx in (2, 4) else ACCENT_PRI,
            text_rgb=NAVY,
        )
        add_text(slide, 1.62, y + 0.10, 3.4, 0.30, title, size=16.5, color=WHITE, bold=True)
        add_text(slide, 1.62, y + 0.42, 3.4, 0.30, sub, size=12.5, color=ACCENT_SEC)

    # Prominent Offline Screenshot
    add_image_framed(
        slide,
        os.path.join(SHOTS_DIR, "offline.png"),
        5.55,
        2.02,
        7.03,
        4.35,
        frame_fill=WHITE,
        border_rgb=ACCENT_PRI,
        pad=0.14,
    )
    add_text(
        slide,
        5.55,
        6.50,
        7.03,
        0.34,
        "Live App in Offline Mode — OFFLINE (1 queued) Badge & IndexedDB Operation Queue",
        size=12.5,
        color=ACCENT_SEC,
        align=PP_ALIGN.CENTER,
    )


# ==============================================================================
# SLIDE 9 — CROSS-DEVICE SYNCHRONIZATION (SECTION 04 CONT.) [Warm Off-White]
# ==============================================================================
def build_slide_09(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "04  ·  CROSS-DEVICE SYNCHRONIZATION",
        "Seamless Multi-Device Sync & Conflict Resolution",
        "Laptop A ↔ StateSync Server ↔ Tablet B with deterministic merging.",
        slide_num=9,
    )

    # Top Compact Sync Bar
    add_rounded_box(slide, 0.75, 1.98, 2.55, 0.68, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.16, shadow=True)
    add_text(slide, 0.75, 2.16, 2.55, 0.34, "Laptop A", size=17, color=NAVY, bold=True, align=PP_ALIGN.CENTER)

    add_arrow(slide, 3.30, 2.32, 4.30, 2.32, color=ACCENT_PRI, bidirectional=True)

    add_rounded_box(slide, 4.30, 1.98, 3.98, 0.68, fill_rgb=NAVY, line_rgb=None, radius=0.16, shadow=True)
    add_text(slide, 4.30, 2.16, 3.98, 0.34, "StateSync Server (WS + SQLite)", size=16, color=WHITE, bold=True, align=PP_ALIGN.CENTER)

    add_arrow(slide, 8.28, 2.32, 9.28, 2.32, color=ACCENT_PRI, bidirectional=True)

    add_rounded_box(slide, 9.28, 1.98, 3.30, 0.68, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.16, shadow=True)
    add_text(slide, 9.28, 2.16, 3.30, 0.34, "Tablet B", size=17, color=NAVY, bold=True, align=PP_ALIGN.CENTER)

    # Left: Large Real Two-Device Split Screenshot
    add_image_framed(
        slide,
        os.path.join(SHOTS_DIR, "twodevice.png"),
        0.75,
        2.92,
        7.55,
        3.98,
        frame_fill=WHITE,
        pad=0.14,
    )

    # Right: Conflict-Resolution Panel + Recovery Thumbnail
    add_rounded_box(slide, 8.55, 2.92, 4.03, 2.15, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.08, shadow=True)
    add_text(slide, 8.82, 3.12, 3.5, 0.32, "Conflict Resolution", size=18, color=NAVY, bold=True)
    panels = [
        ("Auto Merge", "Disjoint fields merge automatically.", ACCENT_SEC),
        ("Keep Mine", "Keep local device edits.", NEUTRAL_SOFT),
        ("Use Theirs", "Accept incoming remote edits.", HIGHLIGHT),
    ]
    for i, (pn, pd, pbg) in enumerate(panels):
        py = 3.56 + i * 0.48
        add_pill(slide, 8.82, py, 1.25, 0.34, pn, fill_rgb=pbg, text_rgb=NAVY, size=11)
        add_text(slide, 10.18, py + 0.04, 2.30, 0.32, pd, size=11.5, color=TEXT_SEC)

    add_image_framed(
        slide,
        os.path.join(SHOTS_DIR, "recovery.png"),
        8.55,
        5.22,
        4.03,
        1.68,
        frame_fill=WHITE,
        pad=0.10,
    )


# ==============================================================================
# SLIDE 10 — IMPACT & DIFFERENTIATORS (SECTION 05) [Warm Off-White]
# ==============================================================================
def build_slide_10(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "05  ·  IMPACT & DIFFERENTIATORS",
        "Built for Continuity, Recovery & Trust",
        "Verified across automated unit, API, and dual-browser end-to-end tests.",
        slide_num=10,
    )

    # Central Innovation Banner
    add_rounded_box(slide, 0.75, 1.98, 11.83, 0.96, fill_rgb=NAVY, line_rgb=None, radius=0.12, shadow=True)
    add_text(
        slide,
        1.05,
        2.22,
        11.23,
        0.48,
        "“Not just saving data. Restoring the user's working context.”",
        size=22,
        color=HIGHLIGHT,
        bold=True,
        align=PP_ALIGN.CENTER,
    )

    # 4 Large Rounded Cards
    cards = [
        ("Work Continuity", "Captures UI scroll, active wizard step, selection, and scratchpad math.", WHITE),
        ("Session Recovery", "One-click Resume Modal restores interrupted work safely across restarts.", ACCENT_SEC),
        ("Offline Resilience", "Queues local changes in IndexedDB and replays in order upon reconnection.", ACCENT_SEC),
        ("Cross-Device Sync", "Synchronizes edits across devices with conflict merge and RBAC safety.", WHITE),
    ]
    for idx, (ct, cd, cbg) in enumerate(cards):
        ci = idx % 2
        ri = idx // 2
        x = 0.75 + ci * 6.02
        y = 3.18 + ri * 1.62
        add_rounded_box(slide, x, y, 5.80, 1.42, fill_rgb=cbg, line_rgb=BORDER_LIGHT, radius=0.09, shadow=True)
        add_text(slide, x + 0.30, y + 0.22, 5.2, 0.34, ct, size=20, color=NAVY, bold=True)
        add_text(slide, x + 0.30, y + 0.64, 5.2, 0.60, cd, size=15, color=NAVY if cbg == ACCENT_SEC else TEXT_SEC, line_spacing=1.22)

    # Understated Verified Test Results
    add_rounded_box(slide, 0.75, 6.48, 11.83, 0.50, fill_rgb=NEUTRAL_SOFT, line_rgb=BORDER_LIGHT, radius=0.22)
    add_text(
        slide,
        0.85,
        6.59,
        11.63,
        0.28,
        "Verified:  Vitest Unit & API 10/10 Passed   ·   Playwright Dual-Context E2E 5/5 Passed   ·   Strict TypeScript & ESLint Clean",
        size=11.5,
        color=TEXT_SEC,
        bold=True,
        align=PP_ALIGN.CENTER,
    )


# ==============================================================================
# SLIDE 11 — THREE-MINUTE DEMO TIMELINE (SECTION 05 CONT.) [Warm Off-White]
# ==============================================================================
def build_slide_11(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "05  ·  THREE-MINUTE DEMO",
        "Live Demonstration Flow (3:00 Video)",
        "Six focused milestones aligned with video-project/output/statesync-3min-demo.mp4.",
        slide_num=11,
    )

    # Horizontal timeline backbone
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1.45), Inches(4.36), Inches(10.43), Inches(0.04))
    bar.shadow.inherit = False
    bar.fill.solid()
    bar.fill.fore_color.rgb = ACCENT_PRI
    bar.line.fill.background()

    milestones = [
        ("0:30", "Login", "Sign in with role-based accounts."),
        ("0:55", "Build Dashboard", "Complete all 5 steps & scratch math."),
        ("1:25", "Offline Editing", "Edit offline & queue in IndexedDB."),
        ("1:40", "Session Recovery", "Resume exact state on Tablet B."),
        ("1:55", "Live Synchronization", "Sync two devices & resolve conflicts."),
        ("2:25", "Developer Panel", "Inspect JSON, Publish & Viewer RBAC."),
    ]

    for idx, (ts, title, desc) in enumerate(milestones):
        cx = 1.60 + idx * 2.02
        top_row = idx % 2 == 0

        # Timestamp node on line
        add_pill(slide, cx - 0.44, 4.16, 0.88, 0.44, ts, fill_rgb=NAVY if top_row else HIGHLIGHT, text_rgb=WHITE if top_row else NAVY, size=12)

        # Vertical stem
        stem_y = 3.66 if top_row else 4.60
        stem = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(cx - 0.015), Inches(stem_y), Inches(0.03), Inches(0.50))
        stem.shadow.inherit = False
        stem.fill.solid()
        stem.fill.fore_color.rgb = ACCENT_PRI
        stem.line.fill.background()

        card_y = 2.04 if top_row else 5.10
        add_rounded_box(slide, cx - 0.88, card_y, 1.88, 1.62, fill_rgb=WHITE, line_rgb=BORDER_LIGHT, radius=0.09, shadow=True)
        add_text(slide, cx - 0.78, card_y + 0.16, 1.68, 0.50, title, size=14, color=NAVY, bold=True, align=PP_ALIGN.CENTER)
        add_text(slide, cx - 0.78, card_y + 0.80, 1.68, 0.72, desc, size=12, color=TEXT_SEC, align=PP_ALIGN.CENTER, line_spacing=1.15)


# ==============================================================================
# SLIDE 12 — TECHNICAL CHECKLIST (WEB DEVELOPMENT) [Warm Off-White]
# ==============================================================================
def build_slide_12(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_header(
        slide,
        "FINAL SECTION  ·  WEB DEVELOPMENT CHECKLIST",
        "Official Web Development Technical Checklist",
        "All nine SNH'26 checklist items verified directly against the repository.",
        slide_num=12,
    )

    rows = [
        ("Frontend technologies / frameworks", "React 19, TypeScript 5.8, Vite 6, Zustand 5", "Strict typed 5-step builder with live state capture."),
        ("Backend technologies / frameworks", "Node.js 24, Express 4, ws WebSocket", "Serves REST endpoints and /ws real-time sync server."),
        ("Database", "SQLite (better-sqlite3 WAL) & Dexie", "Server op log, snapshots & client IndexedDB queue."),
        ("APIs / third-party integrations", "REST, WebSocket /ws, BroadcastChannel", "Zero external paid APIs; self-contained architecture."),
        ("Authentication & authorization", "scrypt hashes, Bearer tokens, RBAC", "Viewer/Editor/Admin roles enforced on HTTP & WS."),
        ("Hosting / deployment", "Local setup (npm run dev / .bat)", "Cloud hosting: Not confirmed [Editable placeholder]."),
        ("Architecture", "Monorepo (shared, server, client)", "Local-first snapshots, Lamport ops & Service Worker."),
        ("Performance considerations", "350ms debounce & field-level deltas", "Avoids full-document writes; transactional WAL storage."),
        ("Key libraries / frameworks", "react, zustand, dexie, ws, vitest, playwright", "10/10 unit tests & 5/5 dual-context E2E tests verified."),
    ]

    # Table Header
    add_rounded_box(slide, 0.75, 1.92, 11.83, 0.42, fill_rgb=NAVY, line_rgb=None, radius=0.14)
    add_text(slide, 0.98, 2.01, 3.30, 0.24, "Requirement", size=12, color=HIGHLIGHT, bold=True)
    add_text(slide, 4.35, 2.01, 3.80, 0.24, "Technology", size=12, color=HIGHLIGHT, bold=True)
    add_text(slide, 8.25, 2.01, 4.20, 0.24, "Implementation", size=12, color=HIGHLIGHT, bold=True)

    ry = 2.42
    rh = 0.48
    gap = 0.045
    for idx, (req, tech, impl) in enumerate(rows):
        y = ry + idx * (rh + gap)
        bg = WHITE if idx % 2 == 0 else NEUTRAL_SOFT
        add_rounded_box(slide, 0.75, y, 11.83, rh, fill_rgb=bg, line_rgb=BORDER_LIGHT, line_pt=0.5, radius=0.16)
        add_text(slide, 0.98, y + 0.11, 3.25, 0.28, req, size=11.5, color=NAVY, bold=True)
        add_text(slide, 4.35, y + 0.11, 3.80, 0.28, tech, size=11.5, color=ACCENT_PRI if idx % 2 == 0 else NAVY, bold=True)
        add_text(slide, 8.25, y + 0.11, 4.20, 0.28, impl, size=11.5, color=TEXT_SEC)


# ==============================================================================
# SLIDE 13 — CLOSING SLIDE [Dark Navy #202C3B]
# ==============================================================================
def build_slide_13(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_bg(slide, NAVY)
    add_fade_transition(slide)

    add_pill(
        slide,
        4.85,
        1.42,
        3.63,
        0.38,
        "SPECTOV NATIONAL HACKATHON  ·  SNH'26",
        fill_rgb=NAVY_SOFT,
        text_rgb=HIGHLIGHT,
        size=11,
        line_rgb=ACCENT_PRI,
    )

    add_text(
        slide,
        1.0,
        2.12,
        11.333,
        0.90,
        "StateSync Web",
        size=46,
        color=WHITE,
        bold=True,
        align=PP_ALIGN.CENTER,
    )
    add_text(
        slide,
        1.0,
        3.05,
        11.333,
        0.50,
        "“Websites That Resume Themselves.”",
        size=24,
        color=HIGHLIGHT,
        bold=True,
        align=PP_ALIGN.CENTER,
    )

    # Three Key Capabilities
    caps = ["Offline Resilience", "Session Recovery", "Live Synchronization"]
    for idx, cap in enumerate(caps):
        cx = 2.48 + idx * 2.86
        add_pill(
            slide,
            cx,
            4.05,
            2.64,
            0.48,
            cap,
            fill_rgb=NAVY_SOFT,
            text_rgb=WHITE,
            size=13,
            line_rgb=ACCENT_PRI,
        )

    add_rounded_box(slide, 3.25, 5.05, 6.833, 1.38, fill_rgb=NAVY_SOFT, line_rgb=ACCENT_PRI, radius=0.10)
    add_text(
        slide,
        3.50,
        5.26,
        6.333,
        0.34,
        "N. Saketh Ram  ·  Web Development Track",
        size=16,
        color=WHITE,
        bold=True,
        align=PP_ALIGN.CENTER,
    )
    add_text(
        slide,
        3.50,
        5.68,
        6.333,
        0.55,
        "github.com/sakethramn/StateSync\nDemo Video: video-project/output/statesync-3min-demo.mp4",
        size=12.5,
        color=ACCENT_SEC,
        align=PP_ALIGN.CENTER,
        line_spacing=1.25,
    )


def main():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    build_slide_01(prs)
    build_slide_02(prs)
    build_slide_03(prs)
    build_slide_04(prs)
    build_slide_05(prs)
    build_slide_06(prs)
    build_slide_07(prs)
    build_slide_08(prs)
    build_slide_09(prs)
    build_slide_10(prs)
    build_slide_11(prs)
    build_slide_12(prs)
    build_slide_13(prs)

    os.makedirs(os.path.dirname(OUT_PPTX), exist_ok=True)
    prs.save(OUT_PPTX)
    print(f"Generated redesigned SaaS presentation: {OUT_PPTX}")


if __name__ == "__main__":
    main()
