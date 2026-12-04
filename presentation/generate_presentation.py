"""Generate the SNH'26 Web Development submission deck for StateSync Web.

Run:
    python presentation/generate_presentation.py
"""

import os
from PIL import Image
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS_DIR = os.path.join(HERE, "assets", "screenshots")
OUT_PPTX = os.path.join(HERE, "StateSync_Web_SNH26_Presentation.pptx")

# Restrained Editorial Enterprise Palette
CHARCOAL = RGBColor(23, 28, 36)         # #171C24
CHARCOAL_SUB = RGBColor(31, 38, 49)     # #1F2631
CHARCOAL_RULE = RGBColor(49, 59, 74)    # #313B4A

IVORY = RGBColor(242, 240, 233)         # #F2F0E9
IVORY_SUB = RGBColor(250, 248, 243)     # #FAF8F3
IVORY_RULE = RGBColor(212, 207, 195)    # #D4CFC3

STEEL = RGBColor(82, 118, 154)          # #52769A
SLATE = RGBColor(137, 147, 158)         # #89939E
BRASS = RGBColor(189, 152, 102)         # #BD9866
SLATE_DARK = RGBColor(74, 85, 100)      # #4A5564 (readable muted text on ivory)

FONT_HEAD = "Segoe UI"
FONT_BODY = "Segoe UI"
FONT_MONO = "Consolas"

TOTAL_SLIDES = 13


def new_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    return prs


def set_theme_bg(slide, dark=True):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = CHARCOAL if dark else IVORY


def add_rect(slide, x, y, w, h, fill_rgb=None, line_rgb=None, line_pt=0.75):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.shadow.inherit = False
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


def add_rule(slide, x, y, w, h=0.015, color=CHARCOAL_RULE):
    return add_rect(slide, x, y, w, h, fill_rgb=color, line_rgb=None)


def add_text(
    slide,
    x,
    y,
    w,
    h,
    text,
    size=12,
    color=IVORY,
    bold=False,
    font=FONT_BODY,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.TOP,
    line_spacing=1.18,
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
    p.font.name = font
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.color.rgb = color
    p.line_spacing = line_spacing
    return tb


def add_bullets(
    slide,
    x,
    y,
    w,
    h,
    items,
    size=12,
    color=IVORY,
    bullet_prefix="—  ",
    space_after=6,
    line_spacing=1.18,
):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    for idx, item in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = f"{bullet_prefix}{item}" if bullet_prefix else item
        p.font.name = FONT_BODY
        p.font.size = Pt(size)
        p.font.color.rgb = color
        p.space_after = Pt(space_after)
        p.line_spacing = line_spacing
    return tb


def add_slide_chrome(slide, section_label, title, subtitle, slide_num, dark=True):
    set_theme_bg(slide, dark=dark)
    fg = CHARCOAL if not dark else IVORY
    muted = SLATE_DARK if not dark else SLATE
    rule_col = IVORY_RULE if not dark else CHARCOAL_RULE
    accent = STEEL

    # Top thin rule
    add_rule(slide, 0.7, 0.56, 11.933, 0.014, rule_col)
    # Section eyebrow
    add_text(slide, 0.7, 0.28, 7.5, 0.25, section_label.upper(), size=9.5, color=accent, bold=True)
    # Right metadata
    add_text(
        slide,
        8.6,
        0.28,
        4.033,
        0.25,
        f"STATESYNC WEB  ·  SNH'26  ·  {slide_num:02d} / {TOTAL_SLIDES:02d}",
        size=9,
        color=muted,
        bold=True,
        align=PP_ALIGN.RIGHT,
    )
    # Slide Title
    add_text(slide, 0.7, 0.68, 11.933, 0.52, title, size=25, color=fg, bold=True, font=FONT_HEAD)
    # Subtitle
    if subtitle:
        add_text(slide, 0.7, 1.18, 11.933, 0.34, subtitle, size=12.5, color=muted)

    # Bottom footer rule + number
    add_rule(slide, 0.7, 7.12, 11.933, 0.012, rule_col)
    add_text(
        slide,
        0.7,
        7.17,
        7.0,
        0.22,
        "StateSync Web – Websites That Resume Themselves  |  Web Development Track",
        size=8.5,
        color=muted,
    )
    add_text(
        slide,
        10.5,
        7.17,
        2.133,
        0.22,
        f"Slide {slide_num} of {TOTAL_SLIDES}",
        size=8.5,
        color=muted,
        align=PP_ALIGN.RIGHT,
    )


def add_image_contained(slide, img_path, x, y, w, h, frame_color=None):
    with Image.open(img_path) as im:
        iw, ih = im.size
    ratio = iw / ih
    box_ratio = w / h
    if ratio > box_ratio:
        pw = w
        ph = w / ratio
        px = x
        py = y + (h - ph) / 2
    else:
        ph = h
        pw = h * ratio
        py = y
        px = x + (w - pw) / 2
    if frame_color is not None:
        add_rect(slide, px - 0.02, py - 0.02, pw + 0.04, ph + 0.04, fill_rgb=None, line_rgb=frame_color, line_pt=0.75)
    slide.shapes.add_picture(img_path, Inches(px), Inches(py), width=Inches(pw), height=Inches(ph))
    return px, py, pw, ph


def add_connector_arrow(slide, x1, y1, x2, y2, color=STEEL, head="right"):
    """Draw a clean thin line + crisp small triangle arrowhead."""
    if abs(y2 - y1) < 0.01:
        lx = min(x1, x2)
        lw = abs(x2 - x1)
        add_rect(slide, lx, y1 - 0.01, lw, 0.02, fill_rgb=color)
        tri_x = (x2 - 0.08) if head == "right" else lx
        tri = slide.shapes.add_shape(
            MSO_SHAPE.ISOSCELES_TRIANGLE,
            Inches(tri_x),
            Inches(y1 - 0.055),
            Inches(0.10),
            Inches(0.11),
        )
        tri.shadow.inherit = False
        tri.rotation = 90 if head == "right" else 270
        tri.fill.solid()
        tri.fill.fore_color.rgb = color
        tri.line.fill.background()
    else:
        ly = min(y1, y2)
        lh = abs(y2 - y1)
        add_rect(slide, x1 - 0.01, ly, 0.02, lh, fill_rgb=color)
        tri_y = (y2 - 0.08) if head == "down" else ly
        tri = slide.shapes.add_shape(
            MSO_SHAPE.ISOSCELES_TRIANGLE,
            Inches(x1 - 0.055),
            Inches(tri_y),
            Inches(0.11),
            Inches(0.10),
        )
        tri.shadow.inherit = False
        tri.rotation = 180 if head == "down" else 0
        tri.fill.solid()
        tri.fill.fore_color.rgb = color
        tri.line.fill.background()


def add_diagram_node(slide, x, y, w, h, title, sub=None, dark=True, accent=STEEL):
    bg = CHARCOAL_SUB if dark else IVORY_SUB
    rule = CHARCOAL_RULE if dark else IVORY_RULE
    fg = IVORY if dark else CHARCOAL
    muted = SLATE if dark else SLATE_DARK

    add_rect(slide, x, y, w, h, fill_rgb=bg, line_rgb=rule, line_pt=0.75)
    add_rect(slide, x, y, 0.045, h, fill_rgb=accent)
    add_text(slide, x + 0.14, y + 0.08, w - 0.22, 0.28, title, size=10.5, color=fg, bold=True)
    if sub:
        add_text(slide, x + 0.14, y + 0.34, w - 0.22, h - 0.40, sub, size=9, color=muted, line_spacing=1.12)


# ==============================================================================
# SLIDE 1 — SECTION 01: BASIC INFORMATION (Editorial Cover, Midnight Charcoal)
# ==============================================================================
def build_slide_01(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_theme_bg(slide, dark=True)

    # Top thin header strip
    add_text(
        slide,
        0.75,
        0.45,
        6.0,
        0.26,
        "SECTION 01  ·  BASIC INFORMATION  ·  SNH'26",
        size=10,
        color=BRASS,
        bold=True,
    )
    add_rule(slide, 0.75, 0.78, 5.5, 0.015, CHARCOAL_RULE)

    # Hero Title + Tagline
    add_text(slide, 0.75, 1.05, 5.6, 0.9, "StateSync Web", size=44, color=IVORY, bold=True, font=FONT_HEAD)
    add_text(
        slide,
        0.75,
        1.85,
        5.5,
        0.48,
        "Websites That Resume Themselves.",
        size=20,
        color=STEEL,
        bold=True,
    )
    add_text(
        slide,
        0.75,
        2.36,
        5.3,
        0.65,
        "A local-first session persistence, synchronization, and recovery architecture demonstrated through a five-step Dashboard Builder.",
        size=12,
        color=SLATE,
        line_spacing=1.25,
    )

    # Editorial Key-Value Table (Basic Information)
    meta = [
        ("FULL NAME", "N. Saketh Ram"),
        ("TRACK NAME", "Web Development"),
        ("PROJECT ID", "SNH-WD-01  [Editable Portal ID]"),
        ("PROJECT TITLE", "StateSync Web – Websites That Resume Themselves"),
        ("EVENT", "SpectoV National Hackathon (SNH'26)"),
    ]
    y0 = 3.25
    for idx, (k, v) in enumerate(meta):
        ry = y0 + idx * 0.68
        add_rule(slide, 0.75, ry, 5.55, 0.012, CHARCOAL_RULE)
        add_text(slide, 0.75, ry + 0.12, 1.55, 0.36, k, size=9.5, color=SLATE, bold=True)
        add_text(
            slide,
            2.38,
            ry + 0.10,
            3.92,
            0.44,
            v,
            size=12,
            color=BRASS if k == "PROJECT ID" else IVORY,
            bold=(k in ("FULL NAME", "PROJECT ID")),
        )
    add_rule(slide, 0.75, y0 + len(meta) * 0.68, 5.55, 0.012, CHARCOAL_RULE)

    # Right Side Authentic Product Screenshot
    add_rect(slide, 6.72, 0.78, 5.88, 5.85, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE, line_pt=0.75)
    add_rect(slide, 6.72, 0.78, 5.88, 0.035, fill_rgb=STEEL)
    add_image_contained(
        slide,
        os.path.join(SHOTS_DIR, "builder.png"),
        6.92,
        1.02,
        5.48,
        4.95,
        frame_color=CHARCOAL_RULE,
    )
    add_text(
        slide,
        6.92,
        6.12,
        5.48,
        0.35,
        "Authenticated Workspace — 5-Step Resumable Dashboard Builder (Live App)",
        size=10,
        color=SLATE,
        align=PP_ALIGN.CENTER,
    )


# ==============================================================================
# SLIDE 2 — SECTION 02: PROBLEM STATEMENT & COMPARISON (Midnight Charcoal)
# ==============================================================================
def build_slide_02(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 02  ·  Problem & Context",
        "Why Web Applications Lose User Context",
        "Traditional web apps persist final submitted records — not the ephemeral working state created along the way.",
        slide_num=2,
        dark=True,
    )

    # Top concise problem statement strip
    add_rect(slide, 0.7, 1.65, 11.933, 0.88, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_rect(slide, 0.7, 1.65, 0.05, 0.88, fill_rgb=BRASS)
    add_text(slide, 0.92, 1.75, 2.2, 0.24, "PROBLEM STATEMENT", size=9.5, color=BRASS, bold=True)
    add_text(
        slide,
        0.92,
        1.99,
        11.5,
        0.48,
        "Multi-step web workflows break when browsers close unexpectedly, networks drop offline, sessions sit idle, or users switch devices—forcing repeated manual rework and risking lost calculations or duplicate actions.",
        size=11.5,
        color=IVORY,
    )

    # 5-Row Problem -> StateSync Comparison Table
    headers = [
        ("FAILURE MODE", 2.8),
        ("WHAT USERS LOSE TODAY", 4.4),
        ("HOW STATESYNC WEB SOLVES IT", 4.733),
    ]
    tx = 0.7
    hy = 2.74
    for htxt, hw in headers:
        add_rect(slide, tx, hy, hw, 0.38, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
        add_text(slide, tx + 0.14, hy + 0.08, hw - 0.25, 0.24, htxt, size=9.5, color=STEEL, bold=True)
        tx += hw

    rows = [
        (
            "Unexpected Browser Closures",
            "Tab crashes or accidental closes discard unsaved drafts and UI state.",
            "Continuous 350ms debounced Dexie capture + synchronous localStorage crash mirror on beforeunload.",
        ),
        (
            "Interrupted User Sessions",
            "Returning hours or days later resets wizard step, scroll, and open panels.",
            "Versioned SessionState restores exact step, scrollY, panel/tab, selection & prompts if stale.",
        ),
        (
            "Offline Connectivity Drops",
            "Unstable Wi-Fi blocks edits or drops pending mutations without retry safety.",
            "Service Worker offline shell + IndexedDB opQueue + automatic ordered sinceSeq replay.",
        ),
        (
            "Multi-Device Discontinuity",
            "Switching from Laptop A to Tablet B loses local drafts and scratch math.",
            "Server snapshot & append-only op log power one-click cross-device Resume Modal.",
        ),
        (
            "Progress & Action Integrity",
            "Concurrent edits overwrite silently; interrupted publishes create duplicates.",
            "Field-level conflict Merge UI + idempotencyKey publish pipeline + RBAC restore.",
        ),
    ]

    ry = 3.12
    rh = 0.74
    for idx, (mode, today, solve) in enumerate(rows):
        y = ry + idx * rh
        bg = CHARCOAL if idx % 2 == 0 else CHARCOAL_SUB
        add_rect(slide, 0.7, y, 2.8, rh, fill_rgb=bg, line_rgb=CHARCOAL_RULE)
        add_rect(slide, 3.5, y, 4.4, rh, fill_rgb=bg, line_rgb=CHARCOAL_RULE)
        add_rect(slide, 7.9, y, 4.733, rh, fill_rgb=bg, line_rgb=CHARCOAL_RULE)

        add_text(slide, 0.84, y + 0.16, 2.55, 0.46, mode, size=11, color=IVORY, bold=True)
        add_text(slide, 3.64, y + 0.14, 4.12, 0.50, today, size=10.5, color=SLATE)
        add_text(slide, 8.04, y + 0.14, 4.45, 0.50, solve, size=10.5, color=IVORY)


# ==============================================================================
# SLIDE 3 — SECTION 02: TARGET USERS, RELEVANCE & CHALLENGE MAPPING (Warm Ivory)
# ==============================================================================
def build_slide_03(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 02  ·  Context & Relevance",
        "Stakeholders, Operational Value & Challenge Mapping",
        "Why session-level resilience matters operationally and how StateSync maps to SNH-WD-01.",
        slide_num=3,
        dark=False,
    )

    # 3 Asymmetric Columns on Warm Ivory
    # Col 1: Target Users (3.6")
    add_rect(slide, 0.7, 1.72, 3.6, 5.12, fill_rgb=IVORY_SUB, line_rgb=IVORY_RULE)
    add_rect(slide, 0.7, 1.72, 3.6, 0.04, fill_rgb=STEEL)
    add_text(slide, 0.92, 1.92, 3.2, 0.28, "TARGET USERS & STAKEHOLDERS", size=10.5, color=STEEL, bold=True)
    add_bullets(
        slide,
        0.92,
        2.32,
        3.16,
        4.3,
        [
            "Analytics Authors (Editors): Build multi-step KPI, chart, table, and forecasting dashboards across sessions.",
            "Field & Hybrid Teams: Move between desktop laptops and mobile tablets under intermittent connectivity.",
            "Read-Only Reviewers (Viewers): Inspect shared metrics safely without mutation access.",
            "Workspace Admins: Govern user roles and enforce access boundaries across devices.",
        ],
        size=11.5,
        color=CHARCOAL,
        space_after=10,
    )

    # Col 2: Business & Operational Relevance (3.9")
    add_rect(slide, 4.55, 1.72, 3.9, 5.12, fill_rgb=IVORY_SUB, line_rgb=IVORY_RULE)
    add_rect(slide, 4.55, 1.72, 3.9, 0.04, fill_rgb=BRASS)
    add_text(slide, 4.77, 1.92, 3.5, 0.28, "OPERATIONAL & BUSINESS RELEVANCE", size=10.5, color=BRASS, bold=True)
    add_bullets(
        slide,
        4.77,
        2.32,
        3.46,
        4.3,
        [
            "Eliminates Productivity Loss: Analysts resume at exact step and calculation without re-entering data.",
            "Prevents Silent Data Corruption: Overlapping edits trigger explicit user resolution instead of blind overwrites.",
            "Idempotent Operations: Retried syncs and interrupted publishes never duplicate server records or versions.",
            "Governance Integrity: Role downgrades take effect immediately on restore, preventing unauthorized edits.",
        ],
        size=11.5,
        color=CHARCOAL,
        space_after=10,
    )

    # Col 3: Challenge Mapping SNH-WD-01 (3.933")
    add_rect(slide, 8.70, 1.72, 3.933, 5.12, fill_rgb=CHARCOAL, line_rgb=CHARCOAL_RULE)
    add_rect(slide, 8.70, 1.72, 3.933, 0.04, fill_rgb=STEEL)
    add_text(slide, 8.92, 1.92, 3.5, 0.28, "CHALLENGE MAPPING  ·  SNH-WD-01", size=10.5, color=BRASS, bold=True)

    mappings = [
        ("State Capture", "SessionState schema + debounce / visibilitychange / beforeunload"),
        ("Synchronization", "Lamport clocks + WS /ws + HTTP fallback + sinceSeq replay"),
        ("Conflict Resolution", "Auto-merge non-overlapping fields + ConflictModal UI"),
        ("Cross-Device Recovery", "Remote snapshot compare + one-click ResumeModal"),
        ("Offline / Online", "Service Worker shell + Dexie opQueue + status badge"),
        ("Unfinished Workflows", "5-step wizard restore + stale threshold + idempotent publish"),
    ]
    my = 2.34
    for title, impl in mappings:
        add_text(slide, 8.92, my, 3.5, 0.22, title, size=10.5, color=IVORY, bold=True)
        add_text(slide, 8.92, my + 0.21, 3.5, 0.34, impl, size=9.5, color=SLATE)
        add_rule(slide, 8.92, my + 0.62, 3.5, 0.01, CHARCOAL_RULE)
        my += 0.72


# ==============================================================================
# SLIDE 4 — SECTION 03: SOLUTION OVERVIEW & OVERALL ARCHITECTURE (Midnight Charcoal)
# ==============================================================================
def build_slide_04(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 03  ·  Solution Overview",
        "System Architecture & Component Relationships",
        "Diagram 1 — Local-first browser persistence coupled with an operation-logged Node.js & SQLite backend.",
        slide_num=4,
        dark=True,
    )

    # Outer Tier Containers (Client vs Shared vs Server)
    add_rect(slide, 0.7, 1.68, 7.25, 5.18, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_text(slide, 0.9, 1.80, 5.0, 0.26, "CLIENT RUNTIME  (client/  +  @statesync/shared)", size=9.5, color=STEEL, bold=True)

    add_rect(slide, 8.25, 1.68, 4.383, 5.18, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_text(slide, 8.45, 1.80, 4.0, 0.26, "BACKEND & STORAGE  (server/)", size=9.5, color=BRASS, bold=True)

    # Client Nodes
    add_diagram_node(
        slide, 0.95, 2.18, 3.25, 1.05,
        "React 19 + Zustand Store",
        "5-Step Wizard UI, 4 Widgets, Dev Panel, Two-Device Demo, Resume & Conflict Modals",
        dark=True, accent=STEEL,
    )
    add_diagram_node(
        slide, 4.50, 2.18, 3.20, 1.05,
        "useSessionCapture Hook",
        "350ms Debounce, 300ms Scroll, visibilitychange & beforeunload flushes",
        dark=True, accent=STEEL,
    )
    add_diagram_node(
        slide, 0.95, 3.65, 3.25, 1.15,
        "Dexie (IndexedDB) + Mirror",
        "snapshots (rawJson), opQueue (pending/acked), localStorage crash mirror",
        dark=True, accent=BRASS,
    )
    add_diagram_node(
        slide, 4.50, 3.65, 3.20, 1.15,
        "SyncEngine (client/src/sync)",
        "Lamport clock, WebSocket /ws client, HTTP fallback, sendBeacon & replay",
        dark=True, accent=STEEL,
    )
    add_diagram_node(
        slide, 0.95, 5.28, 3.25, 1.15,
        "BroadcastChannel Multi-Tab",
        "Channel 'statesync-tabs' syncs same-device tabs without false conflicts",
        dark=True, accent=SLATE,
    )
    add_diagram_node(
        slide, 4.50, 5.28, 3.20, 1.15,
        "Service Worker (public/sw.js)",
        "Network-first shell & stale-while-revalidate assets; bypasses /api & /ws",
        dark=True, accent=SLATE,
    )

    # Internal Client Connectors
    add_connector_arrow(slide, 4.20, 2.70, 4.50, 2.70, color=STEEL, head="right")
    add_connector_arrow(slide, 2.57, 3.23, 2.57, 3.65, color=BRASS, head="down")
    add_connector_arrow(slide, 6.10, 3.23, 6.10, 3.65, color=STEEL, head="down")
    add_connector_arrow(slide, 4.20, 4.22, 4.50, 4.22, color=STEEL, head="right")
    add_connector_arrow(slide, 2.57, 4.80, 2.57, 5.28, color=SLATE, head="down")

    # Server Nodes
    add_diagram_node(
        slide, 8.50, 2.18, 3.88, 1.05,
        "Express REST + Auth Middleware",
        "/api/auth/*, /api/dashboards/*, /api/sync/*, /api/users/*, RBAC check",
        dark=True, accent=BRASS,
    )
    add_diagram_node(
        slide, 8.50, 3.65, 3.88, 1.15,
        "WebSocket Server (ws at /ws)",
        "Token auth on connect, op ingestion, sync:ack, op_broadcast, replay_response",
        dark=True, accent=STEEL,
    )
    add_diagram_node(
        slide, 8.50, 5.28, 3.88, 1.15,
        "SQLite (better-sqlite3 WAL)",
        "users, sessions, dashboards, operations (append-only), session_snapshots, publish_runs",
        dark=True, accent=BRASS,
    )

    # Client <-> Server Connectors
    add_connector_arrow(slide, 7.70, 4.02, 8.50, 4.02, color=STEEL, head="right")
    add_connector_arrow(slide, 8.50, 4.38, 7.70, 4.38, color=BRASS, head="left")
    add_connector_arrow(slide, 10.44, 3.23, 10.44, 3.65, color=SLATE, head="down")
    add_connector_arrow(slide, 10.44, 4.80, 10.44, 5.28, color=BRASS, head="down")


# ==============================================================================
# SLIDE 5 — SECTION 03: KEY TECHNOLOGIES & WHAT WAS BUILT (Midnight Charcoal)
# ==============================================================================
def build_slide_05(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 03  ·  Technologies & Deliverables",
        "Verified Tech Stack & Hackathon Implementation",
        "Every framework and feature listed below is directly verified in the repository codebase.",
        slide_num=5,
        dark=True,
    )

    # Left: Verified Tech Stack
    add_text(slide, 0.7, 1.66, 5.7, 0.28, "KEY TECHNOLOGIES & PURPOSE (VERIFIED FROM PACKAGE.JSON)", size=9.5, color=STEEL, bold=True)
    stack = [
        ("Frontend UI & State", "React 19, TypeScript 5.8, Vite 6, Zustand 5, Lucide icons — strict typed builder & synchronous store access."),
        ("Client Persistence", "Dexie 4 (IndexedDB) + localStorage crash mirror + sw.js Service Worker for offline shell & op queueing."),
        ("Backend & Realtime", "Node.js 24, Express 4.21, ws 8.18 WebSocket server — REST fallback, beacon flush & live multi-device push."),
        ("Storage & Security", "better-sqlite3 12.11 (WAL) — ACID op log & publish runs; Node crypto scrypt + SHA-256 session tokens."),
        ("Verification", "Vitest 3 (10 unit & server API tests) + Playwright 1.51 (5 dual-context E2E tests)."),
    ]
    sy = 2.02
    for title, desc in stack:
        add_rect(slide, 0.7, sy, 5.75, 0.92, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
        add_text(slide, 0.86, sy + 0.08, 5.4, 0.24, title, size=10.5, color=BRASS, bold=True)
        add_text(slide, 0.86, sy + 0.34, 5.4, 0.52, desc, size=9.8, color=IVORY, line_spacing=1.14)
        sy += 0.98

    # Right Top: What Was Built
    add_text(slide, 6.72, 1.66, 5.9, 0.28, "IMPLEMENTED FEATURES VERIFIED IN CODE", size=9.5, color=STEEL, bold=True)
    add_rect(slide, 6.72, 2.02, 5.91, 2.38, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_bullets(
        slide,
        6.90,
        2.14,
        5.55,
        2.16,
        [
            "Role-based login (Editor, Viewer, Admin) with seeded demo users & server RBAC.",
            "Dashboard overview + creation + 5-step builder (Source, Widgets, Configure, Review, Publish).",
            "Offline editing with IndexedDB opQueue, automatic reconnect replay & ResumeModal.",
            "Two-device WebSocket sync, ConflictModal Merge UI & BroadcastChannel tab sync.",
            "Developer Panel (live SessionState JSON, Op Queue, Conflict Log, simulators) & versioned Publish.",
        ],
        size=10.2,
        color=IVORY,
        space_after=4,
    )

    # Right Bottom: 2 Authentic Screenshots (login.png & dashboard.png)
    add_rect(slide, 6.72, 4.56, 2.86, 2.36, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_image_contained(slide, os.path.join(SHOTS_DIR, "login.png"), 6.82, 4.64, 2.66, 1.92, frame_color=CHARCOAL_RULE)
    add_text(slide, 6.82, 6.62, 2.66, 0.24, "Role-Based Login Screen", size=9.5, color=SLATE, align=PP_ALIGN.CENTER)

    add_rect(slide, 9.77, 4.56, 2.86, 2.36, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_image_contained(slide, os.path.join(SHOTS_DIR, "dashboard.png"), 9.87, 4.64, 2.66, 1.92, frame_color=CHARCOAL_RULE)
    add_text(slide, 9.87, 6.62, 2.66, 0.24, "Main Dashboard Overview", size=9.5, color=SLATE, align=PP_ALIGN.CENTER)


# ==============================================================================
# SLIDE 6 — SECTION 03: FIVE-STEP DASHBOARD BUILDER (Warm Ivory)
# ==============================================================================
def build_slide_06(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 03  ·  Host Application",
        "Five-Step Resumable Dashboard Builder",
        "Diagram 5 — Complete multi-step workflow capturing widgets, selection, and temporary calculations.",
        slide_num=6,
        dark=False,
    )

    # Diagram 5: 5-Step Horizontal Workflow
    steps = [
        ("STEP 01", "Data Source", "sales-q4, telemetry, ops-support"),
        ("STEP 02", "Add Widgets", "Chart, KPI, Table & Calculator"),
        ("STEP 03", "Configure", "Metrics + temp scratchpad math"),
        ("STEP 04", "Review", "Description, counts & layout check"),
        ("STEP 05", "Publish", "Idempotent multi-stage vN release"),
    ]
    sx = 0.7
    sw = 2.18
    gap = 0.258
    for idx, (snum, sname, ssub) in enumerate(steps):
        x = sx + idx * (sw + gap)
        add_diagram_node(
            slide,
            x,
            1.68,
            sw,
            0.98,
            f"{snum} · {sname}",
            ssub,
            dark=False,
            accent=BRASS if idx in (2, 4) else STEEL,
        )
        if idx < 4:
            add_connector_arrow(slide, x + sw, 2.17, x + sw + gap, 2.17, color=STEEL, head="right")

    # Left: Large Authentic Screenshot (widget_config.png)
    add_rect(slide, 0.7, 2.88, 7.65, 4.02, fill_rgb=IVORY_SUB, line_rgb=IVORY_RULE)
    add_image_contained(slide, os.path.join(SHOTS_DIR, "widget_config.png"), 0.84, 3.00, 7.37, 3.55, frame_color=IVORY_RULE)
    add_text(
        slide,
        0.84,
        6.62,
        7.37,
        0.24,
        "Step 3 Live View: KPI, Chart, Widget Inspector & Aggregation Calculator Intermediate State",
        size=9.5,
        color=SLATE_DARK,
        align=PP_ALIGN.CENTER,
    )

    # Right: Technical Sidebar
    add_rect(slide, 8.58, 2.88, 4.053, 4.02, fill_rgb=CHARCOAL, line_rgb=CHARCOAL_RULE)
    add_rect(slide, 8.58, 2.88, 4.053, 0.04, fill_rgb=BRASS)
    add_text(slide, 8.80, 3.06, 3.6, 0.26, "WHAT GETS CAPTURED PER STEP", size=10, color=BRASS, bold=True)
    add_bullets(
        slide,
        8.80,
        3.42,
        3.62,
        3.35,
        [
            "Workflow Stage: currentStep (1–5) & per-step completion booleans.",
            "Temporary Calculations: Calculator scratchInputs, expressionPreview & intermediateResult saved in SessionState.temp.",
            "UI & Selection: scrollX/scrollY, openPanels, activeTab & selectedWidgetIds.",
            "Idempotent Publish: Step 5 tracks pendingActions with a stable idempotencyKey in SQLite publish_runs so interrupted publishes resume without duplicate version increments.",
        ],
        size=10.5,
        color=IVORY,
        space_after=8,
    )


# ==============================================================================
# SLIDE 7 — SECTION 04: WEB DEVELOPMENT TRACK — ARCHITECTURE & DATA FLOW (Midnight Charcoal)
# ==============================================================================
def build_slide_07(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 04  ·  Track Guidance: Web Development",
        "Web Application Architecture & Request Data Flow",
        "Diagram 2 — End-to-end Frontend → Backend → Database / API workflow verified in source code.",
        slide_num=7,
        dark=True,
    )

    # Diagram 2: 6-Stage Horizontal Pipeline
    pipe = [
        ("1. USER INTERACTION", "Edits title, widgets, step, or calculator"),
        ("2. FRONTEND STATE", "Zustand store + Dexie snapshot & opQueue"),
        ("3. SYNC TRANSPORT", "WebSocket /ws (or HTTP /api/sync/ops)"),
        ("4. BACKEND & RBAC", "Express auth + capability validation"),
        ("5. SQLITE STORAGE", "Append-only operations + session_snapshots"),
        ("6. RESPONSE & PUSH", "sync:ack + broadcast to peer devices -> UI"),
    ]
    px = 0.7
    pw = 1.82
    pgap = 0.202
    for idx, (pt, ps) in enumerate(pipe):
        x = px + idx * (pw + pgap)
        add_diagram_node(
            slide,
            x,
            1.72,
            pw,
            1.15,
            pt,
            ps,
            dark=True,
            accent=BRASS if idx in (3, 4) else STEEL,
        )
        if idx < 5:
            add_connector_arrow(slide, x + pw, 2.30, x + pw + pgap, 2.30, color=STEEL, head="right")

    # Two Technical Columns Below
    # Left Column: Web Architecture & Implementation
    add_rect(slide, 0.7, 3.18, 5.85, 3.68, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_rect(slide, 0.7, 3.18, 5.85, 0.035, fill_rgb=STEEL)
    add_text(slide, 0.92, 3.34, 5.4, 0.26, "1. WEBSITE ARCHITECTURE & IMPLEMENTATION", size=10.5, color=STEEL, bold=True)
    add_bullets(
        slide,
        0.92,
        3.68,
        5.42,
        3.0,
        [
            "Monorepo Workspaces: @statesync/shared, @statesync/server, @statesync/client share exact SessionState & mergeRemoteOperation types.",
            "Granular Field Operations: Edits emit targeted fieldPath ops (draft.title, draft.widget.<id>, temp.calculator.<id>) instead of full-blob overwrites.",
            "Schema Migration & Defense: migrateSessionState() upgrades v1 snapshots to v2 and falls back safely if local JSON is corrupted.",
            "Multi-Tab Safety: BroadcastChannel('statesync-tabs') synchronizes tabs on the same browser without triggering conflicts.",
        ],
        size=10.8,
        color=IVORY,
        space_after=7,
    )

    # Right Column: Key Web Functionalities
    add_rect(slide, 6.78, 3.18, 5.853, 3.68, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_rect(slide, 6.78, 3.18, 5.853, 0.035, fill_rgb=BRASS)
    add_text(slide, 7.0, 3.34, 5.4, 0.26, "2. KEY WEB FUNCTIONALITIES", size=10.5, color=BRASS, bold=True)
    add_bullets(
        slide,
        7.0,
        3.68,
        5.42,
        3.0,
        [
            "Dashboard Builder: 5-step interactive editor with live SVG charts, KPI progress, sortable tables, and stateful calculators.",
            "Role-Based Access: scrypt + Bearer token auth; viewer mutations rejected with HTTP 403 / WS PERMISSION_DENIED.",
            "Offline Editing & Recovery: Service Worker shell + Dexie queue + ResumeModal restoring scroll, step & temp math.",
            "Cross-Device Sync & Publishing: WebSocket op_broadcast, interactive ConflictModal, Developer Panel & idempotent publish.",
        ],
        size=10.8,
        color=IVORY,
        space_after=7,
    )


# ==============================================================================
# SLIDE 8 — SECTION 04: OFFLINE EDITING & SESSION RECOVERY (Midnight Charcoal)
# ==============================================================================
def build_slide_08(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 04  ·  Web Capabilities Deep-Dive",
        "Offline Editing Queue & Session Recovery",
        "Diagram 3 — Continuity through network drops, browser closures, and stale-session thresholds.",
        slide_num=8,
        dark=True,
    )

    # Diagram 3: Offline & Recovery Flow
    off_steps = [
        ("1. DETECT OFFLINE", "navigator.onLine / WS close / toggle"),
        ("2. LOCAL QUEUE", "Ops saved in Dexie opQueue (pending)"),
        ("3. RECONNECT", "WS reopens -> flushQueue() in Lamport order"),
        ("4. REPLAY MISSED", "sinceSeq query pulls server ops in seq order"),
        ("5. RESUME MODAL", "Restores step, scroll, selection & temp math"),
    ]
    ox = 0.7
    ow = 2.22
    ogap = 0.208
    for idx, (ot, osb) in enumerate(off_steps):
        x = ox + idx * (ow + ogap)
        add_diagram_node(
            slide, x, 1.66, ow, 0.92, ot, osb, dark=True, accent=BRASS if idx in (1, 4) else STEEL
        )
        if idx < 4:
            add_connector_arrow(slide, x + ow, 2.12, x + ow + ogap, 2.12, color=STEEL, head="right")

    # Left Screenshot: offline.png
    add_rect(slide, 0.7, 2.78, 5.82, 4.10, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_image_contained(slide, os.path.join(SHOTS_DIR, "offline.png"), 0.84, 2.90, 5.54, 3.22, frame_color=CHARCOAL_RULE)
    add_text(slide, 0.84, 6.20, 5.54, 0.24, "OFFLINE EDITING & INDEXEDDB QUEUE", size=10, color=BRASS, bold=True)
    add_text(
        slide,
        0.84,
        6.44,
        5.54,
        0.38,
        "Topbar displays OFFLINE (1 queued) while Developer Panel Op Queue shows pending Lamport operations persisted locally.",
        size=9.5,
        color=SLATE,
    )

    # Right Screenshot: recovery.png
    add_rect(slide, 6.81, 2.78, 5.823, 4.10, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_image_contained(slide, os.path.join(SHOTS_DIR, "recovery.png"), 6.95, 2.90, 5.54, 3.22, frame_color=CHARCOAL_RULE)
    add_text(slide, 6.95, 6.20, 5.54, 0.24, "ONE-CLICK CROSS-DEVICE RESUME MODAL", size=10, color=STEEL, bold=True)
    add_text(
        slide,
        6.95,
        6.44,
        5.54,
        0.38,
        "States dashboard name, Step 3, unsaved changes, Laptop A device ID & timestamp; prompts confirmation if stale (>24h).",
        size=9.5,
        color=SLATE,
    )


# ==============================================================================
# SLIDE 9 — SECTION 04: CROSS-DEVICE SYNC, CONFLICT MERGE & DEV/RBAC (Warm Ivory)
# ==============================================================================
def build_slide_09(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 04  ·  Synchronization & Controls",
        "Cross-Device Synchronization, Conflict Merge & Dev Tools",
        "Diagram 4 — Deterministic field-level merging with explicit user resolution and live diagnostics.",
        slide_num=9,
        dark=False,
    )

    # Diagram 4: Cross-Device Sync Workflow
    add_diagram_node(slide, 0.7, 1.66, 2.75, 0.92, "LAPTOP A (Device 1)", "Emits Lamport op with baseLamport", dark=False, accent=STEEL)
    add_diagram_node(slide, 3.85, 1.66, 3.15, 0.92, "SERVER OP LOG & SNAPSHOTS", "Deduplicates by idempotency_key, broadcasts", dark=False, accent=BRASS)
    add_diagram_node(slide, 7.40, 1.66, 2.65, 0.92, "TABLET B (Device 2)", "Runs mergeRemoteOperation(local, op)", dark=False, accent=STEEL)
    add_diagram_node(slide, 10.45, 1.66, 2.18, 0.92, "OUTCOME", "Disjoint -> Auto-merge\nSame field -> Merge UI", dark=False, accent=BRASS)

    add_connector_arrow(slide, 3.45, 2.12, 3.85, 2.12, color=STEEL, head="right")
    add_connector_arrow(slide, 7.00, 2.12, 7.40, 2.12, color=STEEL, head="right")
    add_connector_arrow(slide, 10.05, 2.12, 10.45, 2.12, color=BRASS, head="right")

    # Left Screenshot: twodevice.png
    add_rect(slide, 0.7, 2.78, 5.82, 4.10, fill_rgb=IVORY_SUB, line_rgb=IVORY_RULE)
    add_image_contained(slide, os.path.join(SHOTS_DIR, "twodevice.png"), 0.84, 2.90, 5.54, 3.22, frame_color=IVORY_RULE)
    add_text(slide, 0.84, 6.20, 5.54, 0.24, "TWO-DEVICE LIVE SYNC & CONFLICT DETECTION", size=10, color=STEEL, bold=True)
    add_text(
        slide,
        0.84,
        6.44,
        5.54,
        0.38,
        "Laptop A replays queued edit on reconnect; Tablet B detects concurrent draft.title edit and offers Keep Mine / Use Theirs.",
        size=9.5,
        color=SLATE_DARK,
    )

    # Right Screenshot: devpanel.png
    add_rect(slide, 6.81, 2.78, 5.823, 4.10, fill_rgb=IVORY_SUB, line_rgb=IVORY_RULE)
    add_image_contained(slide, os.path.join(SHOTS_DIR, "devpanel.png"), 6.95, 2.90, 5.54, 3.22, frame_color=IVORY_RULE)
    add_text(slide, 6.95, 6.20, 5.54, 0.24, "DEVELOPER PANEL, SNAPSHOTS & RBAC", size=10, color=BRASS, bold=True)
    add_text(
        slide,
        6.95,
        6.44,
        5.54,
        0.38,
        "Inspect live SessionState JSON, Op Queue, Conflict Log, and simulate stale age, corrupt snapshot fallback, or role downgrade.",
        size=9.5,
        color=SLATE_DARK,
    )


# ==============================================================================
# SLIDE 10 — SECTION 05: IMPACT & KEY DIFFERENTIATORS (Midnight Charcoal)
# ==============================================================================
def build_slide_10(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 05  ·  Impact & Innovation",
        "Expected Impact & Technical Differentiators",
        "Resilient state reconstruction grounded strictly in implemented, tested capabilities.",
        slide_num=10,
        dark=True,
    )

    # Left Column: Expected Impact
    add_rect(slide, 0.7, 1.72, 5.82, 4.35, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_rect(slide, 0.7, 1.72, 5.82, 0.04, fill_rgb=STEEL)
    add_text(slide, 0.94, 1.92, 5.3, 0.28, "EXPECTED IMPACT", size=11, color=STEEL, bold=True)
    add_bullets(
        slide,
        0.94,
        2.32,
        5.35,
        3.6,
        [
            "Improved Work Continuity: Users resume multi-step workflows without losing UI scroll, selections, or open tabs.",
            "Reduced Loss of Unfinished Work: Continuous local persistence protects drafts across crashes and accidental closes.",
            "Better User Experience: Transparent status indicators (ONLINE / OFFLINE / SYNCING / CONFLICT) remove ambiguity.",
            "Improved Productivity: Intermediate Calculator scratchpad results persist across devices without recalculation.",
            "Reliable Cross-Device Workflows: One-click handoff across devices with permission-aware read-only safety.",
        ],
        size=11.2,
        color=IVORY,
        space_after=8,
    )

    # Right Column: Key Differentiators
    add_rect(slide, 6.81, 1.72, 5.823, 4.35, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
    add_rect(slide, 6.81, 1.72, 5.823, 0.04, fill_rgb=BRASS)
    add_text(slide, 7.05, 1.92, 5.3, 0.28, "KEY DIFFERENTIATORS / INNOVATION", size=11, color=BRASS, bold=True)
    add_bullets(
        slide,
        7.05,
        2.32,
        5.35,
        3.6,
        [
            "Websites That Resume Exact Execution Context: Captures SessionState v2 rather than only final database rows.",
            "Offline Editing & Ordered Recovery: Local-first IndexedDB queue with Lamport clocks and idempotent server deduplication.",
            "Non-Destructive Cross-Device Sync: Field-level auto-merge plus an explicit Merge UI for concurrent overlaps.",
            "Schema-Versioned Resilience: v1-to-v2 migration, corrupted payload fallback, and configurable stale confirmation.",
            "Idempotent Multi-Stage Publish: Resumes interrupted publishes safely using persisted idempotencyKey.",
        ],
        size=11.2,
        color=IVORY,
        space_after=8,
    )

    # Bottom Measured Verification Strip
    add_rect(slide, 0.7, 6.26, 11.933, 0.62, fill_rgb=CHARCOAL_SUB, line_rgb=STEEL)
    add_text(
        slide,
        0.9,
        6.41,
        11.533,
        0.34,
        "OBSERVED VERIFICATION:   Vitest Unit & API Suite 10/10 Passed   ·   Playwright Dual-Context E2E Suite 5/5 Passed   ·   Strict TypeScript & ESLint Clean",
        size=11,
        color=IVORY,
        bold=True,
        align=PP_ALIGN.CENTER,
    )


# ==============================================================================
# SLIDE 11 — SECTION 05: THREE-MINUTE DEMO FLOW OVERVIEW (Midnight Charcoal)
# ==============================================================================
def build_slide_11(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Section 05  ·  Demo Flow Overview",
        "Three-Minute Jury Demonstration Walkthrough",
        "Aligned step-for-step with the 3-minute demonstration video (video-project/output/statesync-3min-demo.mp4).",
        slide_num=11,
        dark=True,
    )

    timeline = [
        ("01  ·  0:30", "Login & Overview", "Masked credential login, Editor/Viewer/Admin roles, Dashboard overview & New Dashboard creation.", "Notice: RBAC role options & zero exposed credentials."),
        ("02  ·  0:55", "5-Step Builder", "Select Data Source -> Add KPI/Chart/Calculator -> Configure +15,000 scratch math -> Review -> Publish.", "Notice: Temporary Calculator result persisted live."),
        ("03  ·  1:25", "Offline Editing", "Click Simulate Offline -> edit dashboard title & scratchpad notes while badge shows OFFLINE (queued).", "Notice: Local IndexedDB opQueue persistence."),
        ("04  ·  1:40", "Reconnect & Recover", "Toggle Go Online to replay queued ops -> open Tablet B -> Resume Modal restores exact step & math.", "Notice: Source device, step & unsaved count shown."),
        ("05  ·  1:55", "Two-Device Sync", "Laptop A & Tablet B side by side: live WS sync, offline concurrent edit, reconnect triggers Merge UI.", "Notice: Keep Mine / Use Theirs conflict control."),
        ("06  ·  2:25", "Dev Panel & RBAC", "Inspect SessionState JSON & Op Queue -> Versioned Publish -> Simulate Viewer role downgrade.", "Notice: Read-only mode locks edits immediately."),
    ]

    for idx, (ts, title, desc, notice) in enumerate(timeline):
        col = idx % 3
        row = idx // 3
        x = 0.7 + col * 4.08
        y = 1.72 + row * 2.62
        add_rect(slide, x, y, 3.78, 2.38, fill_rgb=CHARCOAL_SUB, line_rgb=CHARCOAL_RULE)
        add_rect(slide, x, y, 3.78, 0.04, fill_rgb=BRASS if idx in (2, 4) else STEEL)

        add_text(slide, x + 0.18, y + 0.14, 3.4, 0.24, ts, size=10, color=BRASS if idx in (2, 4) else STEEL, bold=True)
        add_text(slide, x + 0.18, y + 0.40, 3.4, 0.30, title, size=14, color=IVORY, bold=True)
        add_text(slide, x + 0.18, y + 0.76, 3.42, 0.92, desc, size=10.5, color=SLATE, line_spacing=1.18)
        add_rule(slide, x + 0.18, y + 1.74, 3.42, 0.01, CHARCOAL_RULE)
        add_text(slide, x + 0.18, y + 1.82, 3.42, 0.46, notice, size=9.5, color=IVORY, bold=True)

        if col < 2:
            add_connector_arrow(slide, x + 3.78, y + 1.19, x + 4.08, y + 1.19, color=STEEL, head="right")


# ==============================================================================
# SLIDE 12 — FINAL SECTION: WEB DEVELOPMENT TRACK CHECKLIST (Warm Ivory)
# ==============================================================================
def build_slide_12(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_slide_chrome(
        slide,
        "Final Section  ·  Track Checklist: Web Development",
        "Web Development Technical Verification Checklist",
        "All nine required SNH'26 Web Development checklist points verified directly against the codebase.",
        slide_num=12,
        dark=False,
    )

    items = [
        ("Frontend Technologies / Frameworks", "React 19.0, TypeScript 5.8 (strict), Vite 6.2, Zustand 5.0, Lucide React", "Typed 5-step builder UI with synchronous store reads for visibilitychange & beforeunload."),
        ("Backend Technologies / Frameworks", "Node.js 24, Express 4.21, ws 8.18, tsx 4.19", "Serves REST APIs, static/dev proxy & stateful WebSocket sync at /ws."),
        ("Database", "SQLite (better-sqlite3 12.11 WAL) + Client Dexie 4.0 (IndexedDB)", "Server stores users, sessions, dashboards, operations, snapshots & publish_runs."),
        ("APIs / Third-Party Integrations", "REST (/api/auth, /api/dashboards, /api/sync), WS /ws, BroadcastChannel, sendBeacon", "Zero paid/external third-party APIs; self-contained local architecture."),
        ("Authentication & Authorization", "crypto.scryptSync (16B salt, timingSafeEqual) + SHA-256 Bearer tokens + RBAC", "Viewer/Editor/Admin capabilities enforced on HTTP, WS ops & snapshot restore."),
        ("Hosting / Deployment", "Local setup: npm run setup & npm run dev / run-statesync.bat (.env.example)", "Cloud hosting URL: Not confirmed [Editable deployment placeholder]."),
        ("Architecture", "Three-workspace monorepo (@statesync/shared, server, client) + sw.js", "Local-first capture, append-only op log, Lamport merge & ResumeModal recovery."),
        ("Performance Considerations", "350ms state debounce, 300ms scroll debounce, granular fieldPath ops, SQLite WAL", "Avoids full-document broadcasts per keystroke; transactional op deduplication."),
        ("Key Libraries / Frameworks", "react, zustand, dexie, express, ws, better-sqlite3, vitest, @playwright/test", "Full unit (10/10) and dual-context E2E (5/5) verification in repository."),
    ]

    # Header bar
    hy = 1.62
    cols = [("CHECKLIST ITEM", 2.85), ("ACTUAL TECHNOLOGY / DETAIL", 4.55), ("IMPLEMENTATION EXPLANATION", 4.533)]
    cx = 0.7
    for ctitle, cw in cols:
        add_rect(slide, cx, hy, cw, 0.36, fill_rgb=CHARCOAL, line_rgb=CHARCOAL)
        add_text(slide, cx + 0.12, hy + 0.08, cw - 0.24, 0.22, ctitle, size=9, color=BRASS, bold=True)
        cx += cw

    ry = 1.98
    rh = 0.555
    for idx, (label, tech, exp) in enumerate(items):
        y = ry + idx * rh
        bg = IVORY_SUB if idx % 2 == 0 else IVORY
        add_rect(slide, 0.7, y, 2.85, rh, fill_rgb=bg, line_rgb=IVORY_RULE)
        add_rect(slide, 3.55, y, 4.55, rh, fill_rgb=bg, line_rgb=IVORY_RULE)
        add_rect(slide, 8.10, y, 4.533, rh, fill_rgb=bg, line_rgb=IVORY_RULE)

        add_text(slide, 0.80, y + 0.10, 2.66, 0.40, label, size=9.5, color=CHARCOAL, bold=True)
        add_text(
            slide,
            3.65,
            y + 0.08,
            4.35,
            0.42,
            tech,
            size=9.2,
            color=STEEL if "Not confirmed" not in exp else CHARCOAL,
            bold=True,
        )
        add_text(
            slide,
            8.20,
            y + 0.08,
            4.34,
            0.42,
            exp,
            size=9.2,
            color=BRASS if "Not confirmed" in exp else SLATE_DARK,
            bold=("Not confirmed" in exp),
        )


# ==============================================================================
# SLIDE 13 — CLOSING SLIDE (Midnight Charcoal)
# ==============================================================================
def build_slide_13(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_theme_bg(slide, dark=True)

    add_text(
        slide,
        1.1,
        1.45,
        11.1,
        0.28,
        "SPECTOV NATIONAL HACKATHON (SNH'26)  ·  WEB DEVELOPMENT TRACK",
        size=10.5,
        color=BRASS,
        bold=True,
    )
    add_rule(slide, 1.1, 1.85, 11.1, 0.015, CHARCOAL_RULE)

    add_text(slide, 1.1, 2.20, 11.1, 0.90, "StateSync Web", size=48, color=IVORY, bold=True, font=FONT_HEAD)
    add_text(slide, 1.1, 3.05, 11.1, 0.50, "Websites That Resume Themselves.", size=24, color=STEEL, bold=True)

    add_text(
        slide,
        1.1,
        3.82,
        9.5,
        0.75,
        "Preserving live execution state, enabling offline continuity, resolving concurrent conflicts, and restoring workflows across devices.",
        size=14,
        color=SLATE,
        line_spacing=1.3,
    )

    add_rule(slide, 1.1, 4.88, 11.1, 0.015, CHARCOAL_RULE)

    # Bottom 3-column summary metadata
    cols = [
        ("PARTICIPANT", "N. Saketh Ram\nWeb Development Track · SNH-WD-01"),
        ("REPOSITORY & ARTIFACTS", "github.com/sakethramn/StateSync\n3-Min Demo: video-project/output/statesync-3min-demo.mp4"),
        ("VERIFICATION", "10/10 Vitest Unit & API Tests\n5/5 Playwright Dual-Context E2E Tests"),
    ]
    for idx, (ct, cb) in enumerate(cols):
        cx = 1.1 + idx * 3.85
        add_text(slide, cx, 5.15, 3.5, 0.24, ct, size=9.5, color=BRASS, bold=True)
        add_text(slide, cx, 5.42, 3.6, 0.65, cb, size=10.5, color=IVORY, line_spacing=1.25)

    add_text(slide, 1.1, 6.55, 5.0, 0.38, "Thank You.", size=18, color=IVORY, bold=True)
    add_text(
        slide,
        9.8,
        6.62,
        2.4,
        0.25,
        f"Slide 13 of {TOTAL_SLIDES}",
        size=9,
        color=SLATE,
        align=PP_ALIGN.RIGHT,
    )


def main():
    prs = new_deck()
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
    print(f"Generated 13-slide editable presentation: {OUT_PPTX}")


if __name__ == "__main__":
    main()
