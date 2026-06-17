from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt
import copy
from pptx.chart.data import ChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION

# ── Color palette ──────────────────────────────────────────────────────────────
DARK_BG    = RGBColor(0x08, 0x12, 0x24)   # near-black navy
MID_BG     = RGBColor(0x0D, 0x1E, 0x3C)   # dark navy
ACCENT     = RGBColor(0x00, 0xC8, 0xFF)   # electric cyan
ACCENT2    = RGBColor(0x3A, 0x7B, 0xD5)   # royal blue
WHITE      = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT_GRAY = RGBColor(0xB0, 0xBE, 0xCC)
GOLD       = RGBColor(0xF5, 0xC5, 0x18)
CARD_BG    = RGBColor(0x12, 0x2A, 0x50)   # card background

W = Inches(13.33)
H = Inches(7.5)

prs = Presentation()
prs.slide_width  = W
prs.slide_height = H

blank = prs.slide_layouts[6]  # completely blank


# ── Helper utilities ────────────────────────────────────────────────────────────

def add_rect(slide, x, y, w, h, fill=None, alpha=None, line_color=None, line_w=None):
    shape = slide.shapes.add_shape(1, x, y, w, h)
    shape.line.fill.background()
    if fill:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill
    else:
        shape.fill.background()
    if line_color:
        shape.line.color.rgb = line_color
        shape.line.width = line_w or Pt(1)
    else:
        shape.line.fill.background()
    return shape


def add_text(slide, text, x, y, w, h, font_size=18, bold=False, color=WHITE,
             align=PP_ALIGN.LEFT, italic=False, wrap=True):
    txb = slide.shapes.add_textbox(x, y, w, h)
    txb.word_wrap = wrap
    tf = txb.text_frame
    tf.word_wrap = wrap
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(font_size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    run.font.name = "微软雅黑"
    return txb


def add_textbox_multiline(slide, lines, x, y, w, h, font_size=14,
                          bold=False, color=WHITE, align=PP_ALIGN.LEFT,
                          line_spacing=None):
    """lines: list of (text, bold, color, size) tuples or plain strings."""
    txb = slide.shapes.add_textbox(x, y, w, h)
    txb.word_wrap = True
    tf = txb.text_frame
    tf.word_wrap = True
    first = True
    for item in lines:
        if isinstance(item, str):
            item = (item, bold, color, font_size)
        txt, bld, clr, sz = item
        if first:
            p = tf.paragraphs[0]
            first = False
        else:
            p = tf.add_paragraph()
        p.alignment = align
        if line_spacing:
            p.line_spacing = line_spacing
        run = p.add_run()
        run.text = txt
        run.font.size = Pt(sz)
        run.font.bold = bld
        run.font.color.rgb = clr
        run.font.name = "微软雅黑"
    return txb


def bg(slide, color=DARK_BG):
    """Fill slide background."""
    add_rect(slide, 0, 0, W, H, fill=color)


def accent_bar(slide, y=Inches(0.55), height=Pt(3)):
    """Thin horizontal accent line."""
    add_rect(slide, Inches(0.5), y, W - Inches(1), height, fill=ACCENT)


def slide_header(slide, title, subtitle=None):
    accent_bar(slide)
    add_text(slide, title, Inches(0.5), Inches(0.72), W - Inches(1), Inches(0.6),
             font_size=24, bold=True, color=WHITE)
    if subtitle:
        add_text(slide, subtitle, Inches(0.5), Inches(1.28), W - Inches(1), Inches(0.4),
                 font_size=13, color=ACCENT)


def footer(slide, page_num, total):
    add_text(slide, f"南京海晟沐诚科技技术有限公司  |  商业计划书  |  {page_num}/{total}",
             Inches(0.5), H - Inches(0.4), W - Inches(1), Inches(0.3),
             font_size=9, color=LIGHT_GRAY, align=PP_ALIGN.CENTER)


def card(slide, x, y, w, h, title, lines, title_color=ACCENT, bg_color=CARD_BG):
    add_rect(slide, x, y, w, h, fill=bg_color,
             line_color=ACCENT2, line_w=Pt(0.75))
    add_text(slide, title, x + Inches(0.15), y + Inches(0.1), w - Inches(0.3), Inches(0.36),
             font_size=13, bold=True, color=title_color)
    add_rect(slide, x + Inches(0.12), y + Inches(0.46), w - Inches(0.24), Pt(1), fill=ACCENT2)
    items = []
    for line in lines:
        if isinstance(line, tuple):
            items.append(line)
        else:
            items.append((line, False, LIGHT_GRAY, 11))
    add_textbox_multiline(slide, items,
                          x + Inches(0.15), y + Inches(0.55),
                          w - Inches(0.3), h - Inches(0.65))


def _hex_color(rgb: RGBColor) -> str:
    return f"{rgb[0]:02X}{rgb[1]:02X}{rgb[2]:02X}"


def style_chart(chart, bg_color=DARK_BG, text_color=WHITE, gridline_color=None):
    """Apply dark theme to a chart via XML manipulation."""
    from pptx.oxml.ns import qn
    from lxml import etree

    nsmap = {
        'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
        'c': 'http://schemas.openxmlformats.org/drawingml/2006/chart',
    }

    def solid_fill_xml(hex_clr):
        return (
            f'<a:solidFill xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
            f'<a:srgbClr val="{hex_clr}"/></a:solidFill>'
        )

    def set_elem_fill(elem, hex_clr):
        sp_pr = elem.find(qn('c:spPr'))
        if sp_pr is None:
            sp_pr = etree.SubElement(elem, qn('c:spPr'))
        for old in sp_pr.findall(qn('a:solidFill')):
            sp_pr.remove(old)
        for old in sp_pr.findall(qn('a:noFill')):
            sp_pr.remove(old)
        sp_pr.insert(0, etree.fromstring(solid_fill_xml(hex_clr)))

    el = chart.element
    bg_hex = _hex_color(bg_color)
    txt_hex = _hex_color(text_color)

    # chart area (plotArea parent)
    chart_elem = el.find(qn('c:chart'))
    plot_area = chart_elem.find(qn('c:plotArea')) if chart_elem is not None else None
    if plot_area is not None:
        set_elem_fill(plot_area, bg_hex)

    # legend font color
    if chart.has_legend:
        try:
            chart.legend.font.color.rgb = text_color
            chart.legend.font.size = Pt(10)
            chart.legend.font.name = "微软雅黑"
        except Exception:
            pass

    # axis tick label colors
    for axis_tag in [qn('c:valAx'), qn('c:catAx')]:
        for ax in el.iter(axis_tag):
            tick = ax.find(qn('c:tickLblPos'))
            txPr = ax.find(qn('c:txPr'))
            if txPr is None:
                txPr = etree.SubElement(ax, qn('c:txPr'))
            bodyPr = txPr.find(qn('a:bodyPr'))
            if bodyPr is None:
                etree.SubElement(txPr, qn('a:bodyPr'))
            lstStyle = txPr.find(qn('a:lstStyle'))
            if lstStyle is None:
                etree.SubElement(txPr, qn('a:lstStyle'))
            p = txPr.find(qn('a:p'))
            if p is None:
                p = etree.SubElement(txPr, qn('a:p'))
            pPr = p.find(qn('a:pPr'))
            if pPr is None:
                pPr = etree.SubElement(p, qn('a:pPr'))
            defRPr = pPr.find(qn('a:defRPr'))
            if defRPr is None:
                defRPr = etree.SubElement(pPr, qn('a:defRPr'))
            solidFill = etree.fromstring(solid_fill_xml(txt_hex))
            for old in defRPr.findall(qn('a:solidFill')):
                defRPr.remove(old)
            defRPr.insert(0, solidFill)

    # gridline color (major gridlines on value axis)
    if gridline_color:
        gh = _hex_color(gridline_color)
        for mg in el.iter(qn('c:majorGridlines')):
            set_elem_fill(mg, gh)


def add_chart(slide, chart_type, chart_data, x, y, w, h):
    graphic_frame = slide.shapes.add_chart(chart_type, x, y, w, h, chart_data)
    return graphic_frame.chart


TOTAL = 15


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 1 — Cover
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)

# gradient-ish overlay rectangles
add_rect(sl, 0, 0, Inches(6), H, fill=MID_BG)
add_rect(sl, 0, 0, Inches(0.06), H, fill=ACCENT)

# large decorative circle (right side)
circ = sl.shapes.add_shape(9, Inches(7.5), Inches(-1), Inches(8), Inches(8))
circ.fill.solid(); circ.fill.fore_color.rgb = RGBColor(0x0D, 0x28, 0x52)
circ.line.fill.background()

# tagline badge
badge = add_rect(sl, Inches(0.5), Inches(1.6), Inches(3.2), Inches(0.38), fill=ACCENT)

add_text(sl, "商业计划书  /  Business Plan",
         Inches(0.55), Inches(1.63), Inches(3.1), Inches(0.32),
         font_size=11, bold=True, color=DARK_BG, align=PP_ALIGN.LEFT)

add_text(sl, "AI 数字员工",
         Inches(0.5), Inches(2.15), Inches(5.5), Inches(0.8),
         font_size=42, bold=True, color=WHITE)

add_text(sl, "可信履约与信用平台",
         Inches(0.5), Inches(2.95), Inches(5.5), Inches(0.7),
         font_size=36, bold=True, color=ACCENT)

add_text(sl, "让企业像雇佣员工一样购买 AI 工作结果",
         Inches(0.5), Inches(3.75), Inches(5.5), Inches(0.4),
         font_size=14, color=LIGHT_GRAY)

# Key info
info_y = Inches(4.5)
for label, val in [("融资轮次", "种子轮 / 天使轮"),
                   ("拟融资金额", "人民币 100 万元"),
                   ("投后估值", "1,000 万元")]:
    add_text(sl, label, Inches(0.5), info_y, Inches(1.5), Inches(0.35),
             font_size=10, color=LIGHT_GRAY)
    add_text(sl, val, Inches(2.0), info_y, Inches(2.5), Inches(0.35),
             font_size=12, bold=True, color=WHITE)
    info_y += Inches(0.42)

# Right side content
add_text(sl, "南京海晟沐诚科技技术有限公司",
         Inches(7), Inches(1.8), Inches(5.5), Inches(0.5),
         font_size=16, bold=True, color=WHITE)

add_text(sl, "提交对象：达晨财智",
         Inches(7), Inches(2.45), Inches(5), Inches(0.35),
         font_size=12, color=LIGHT_GRAY)

add_text(sl, "编制时间：2026年6月",
         Inches(7), Inches(2.85), Inches(5), Inches(0.35),
         font_size=12, color=LIGHT_GRAY)

# Highlights on right
hl_y = Inches(3.6)
for icon, txt in [("🎯", "需求验证：3–6 个月内完成真实交易"),
                   ("💰", "目标收入：10–50 万元自营收入"),
                   ("👥", "目标用户：3,000–10,000 注册用户")]:
    add_text(sl, f"{icon}  {txt}",
             Inches(7), hl_y, Inches(5.8), Inches(0.4),
             font_size=12, color=LIGHT_GRAY)
    hl_y += Inches(0.52)

add_text(sl, "严格保密  |  仅供投资沟通使用",
         Inches(7), H - Inches(0.6), Inches(5.5), Inches(0.3),
         font_size=9, color=RGBColor(0x60, 0x70, 0x80), italic=True)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 2 — Investment Summary
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "投资摘要", "INVESTMENT SUMMARY")
footer(sl, 2, TOTAL)

# Core paragraph
add_text(sl, "本项目构建面向 AI 数字员工的可信履约与信用平台——让企业像雇佣员工一样购买价格清楚、交付可验收、售后有保障的 AI 工作结果；让 Agent 拥有者通过平台接单、交付、结算并积累履约信用。",
         Inches(0.5), Inches(1.85), W - Inches(1), Inches(0.8),
         font_size=14, color=LIGHT_GRAY)

# 4 metric cards
metrics = [
    ("融资金额", "100 万元", "种子轮 / 天使轮"),
    ("出让股权", "10%", "投后估值 1,000 万元"),
    ("目标注册", "3,000–10,000", "注册用户（3–6个月）"),
    ("自营收入", "10–50 万元", "验证周期内"),
]
mx = Inches(0.5)
mw = (W - Inches(1) - Inches(0.3) * 3) / 4
for label, big, sub in metrics:
    add_rect(sl, mx, Inches(2.85), mw, Inches(1.8), fill=CARD_BG,
             line_color=ACCENT2, line_w=Pt(0.75))
    add_text(sl, label, mx + Inches(0.15), Inches(2.95), mw - Inches(0.3), Inches(0.35),
             font_size=11, color=LIGHT_GRAY)
    add_text(sl, big, mx + Inches(0.15), Inches(3.3), mw - Inches(0.3), Inches(0.7),
             font_size=20, bold=True, color=ACCENT)
    add_text(sl, sub, mx + Inches(0.15), Inches(3.98), mw - Inches(0.3), Inches(0.5),
             font_size=10, color=LIGHT_GRAY)
    mx += mw + Inches(0.1)

# Value prop row
add_text(sl, "核心价值主张", Inches(0.5), Inches(4.95), W - Inches(1), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

vps = [
    ("企业侧", "价格清楚  ·  交付可验收  ·  售后有保障"),
    ("Agent侧", "接单  ·  交付  ·  结算  ·  积累履约信用"),
    ("平台侧", "任务标准化  ·  交易治理  ·  信用体系"),
]
vx = Inches(0.5)
vw = (W - Inches(1) - Inches(0.4)) / 3
for title, desc in vps:
    add_rect(sl, vx, Inches(5.4), vw, Inches(1.3), fill=MID_BG,
             line_color=ACCENT, line_w=Pt(1))
    add_text(sl, title, vx + Inches(0.15), Inches(5.5), vw - Inches(0.3), Inches(0.4),
             font_size=13, bold=True, color=ACCENT)
    add_text(sl, desc, vx + Inches(0.15), Inches(5.92), vw - Inches(0.3), Inches(0.65),
             font_size=11, color=LIGHT_GRAY)
    vx += vw + Inches(0.2)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 3 — Team
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "核心团队", "FOUNDING TEAM")
footer(sl, 3, TOTAL)

team = [
    ("裴燕琳", "法定代表人 / CTO", ACCENT, [
        "• 南京理工大学计算机系",
        "• 银联、财付通、汇付天下支付体系搭建",
        "• 受雇长沙警方：金融犯罪技术侦查",
        "• 负责平台技术架构、MVP工程化落地",
    ]),
    ("陈超", "COO", GOLD, [
        "• 北京外国语大学工商管理",
        "• 力帆汽车月销冠：160台/月",
        "• 法律服务行业B端客户拓展经验",
        "• 负责商业模式、冷启动、收入验证",
    ]),
    ("谈静", "CLO", RGBColor(0x7B, 0xD5, 0xA0), [
        "• 南京大学法学院",
        "• 浪莎袖业知识产权法律咨询",
        "• 水利研发团队知产指导",
        "• 负责合规、交易规则、数据安全",
    ]),
]

tx = Inches(0.5)
tw = (W - Inches(1) - Inches(0.4)) / 3
for name, role, col, bullets in team:
    add_rect(sl, tx, Inches(2.0), tw, Inches(4.6), fill=CARD_BG,
             line_color=col, line_w=Pt(1.5))
    # avatar placeholder circle
    circ2 = sl.shapes.add_shape(9, tx + tw/2 - Inches(0.45), Inches(2.1),
                                 Inches(0.9), Inches(0.9))
    circ2.fill.solid(); circ2.fill.fore_color.rgb = col
    circ2.line.fill.background()
    # initials
    add_text(sl, name[0], tx + tw/2 - Inches(0.45), Inches(2.12),
             Inches(0.9), Inches(0.86), font_size=22, bold=True,
             color=DARK_BG, align=PP_ALIGN.CENTER)
    add_text(sl, name, tx + Inches(0.15), Inches(3.1), tw - Inches(0.3), Inches(0.45),
             font_size=16, bold=True, color=WHITE)
    add_text(sl, role, tx + Inches(0.15), Inches(3.52), tw - Inches(0.3), Inches(0.35),
             font_size=11, color=col)
    add_rect(sl, tx + Inches(0.12), Inches(3.92), tw - Inches(0.24), Pt(1), fill=col)
    by = Inches(4.0)
    for b in bullets:
        add_text(sl, b, tx + Inches(0.15), by, tw - Inches(0.3), Inches(0.38),
                 font_size=10, color=LIGHT_GRAY)
        by += Inches(0.4)
    tx += tw + Inches(0.2)

# Equity donut chart
add_text(sl, "投后股权结构", Inches(0.5), Inches(6.65), Inches(4), Inches(0.35),
         font_size=12, bold=True, color=WHITE)
eq_cd = ChartData()
eq_cd.categories = ["裴燕琳 50%", "陈超 20%", "谈静 20%", "达晨财智 10%"]
eq_cd.add_series("股权", (50, 20, 20, 10))
ch_eq = add_chart(sl, XL_CHART_TYPE.DOUGHNUT, eq_cd,
                  Inches(0.3), Inches(6.9), Inches(5.5), Inches(0.5))
style_chart(ch_eq, bg_color=DARK_BG)
ch_eq.has_legend = True
ch_eq.legend.position = XL_LEGEND_POSITION.RIGHT
ch_eq.legend.include_in_layout = False
eq_colors = [ACCENT, GOLD, RGBColor(0x7B, 0xD5, 0xA0), RGBColor(0xE0, 0x80, 0xFF)]
for i, col in enumerate(eq_colors):
    try:
        pt = ch_eq.series[0].points[i]
        pt.format.fill.solid()
        pt.format.fill.fore_color.rgb = col
    except Exception:
        pass


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 4 — Market Opportunity
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "市场机遇", "MARKET OPPORTUNITY")
footer(sl, 4, TOTAL)

# Three pillars
pillars = [
    ("市场足够大", ACCENT, [
        "AI Agent 正从工具创建阶段进入",
        "任务交易和结果交付阶段",
        "",
        "全球 MuleRun 已验证 Agent 交易",
        "产品形态的可行性",
        "",
        "国内中小企业「买结果不买工具」",
        "需求日益强烈",
    ]),
    ("价值向头部集中", GOLD, [
        "平台型企业具备「超级赛道」特征",
        "",
        "规模越大，履约数据、信用评价、",
        "任务标准化壁垒越高",
        "",
        "IPO / 并购 / S基金",
        "退出路径清晰可定价",
    ]),
    ("复利效应护城河", RGBColor(0x7B, 0xD5, 0xA0), [
        "规模效应：标准化叠加用户增长",
        "单位经济持续改善",
        "",
        "复利效应：履约数据、成功率、",
        "交付时长构成时间壁垒",
        "",
        "网络效应：买卖双方互相引流",
        "边际成本逐渐降低",
    ]),
]

px = Inches(0.5)
pw = (W - Inches(1) - Inches(0.4)) / 3
for title, col, lines in pillars:
    add_rect(sl, px, Inches(2.0), pw, Inches(4.8), fill=CARD_BG,
             line_color=col, line_w=Pt(1.5))
    add_rect(sl, px, Inches(2.0), pw, Inches(0.48), fill=col)
    add_text(sl, title, px + Inches(0.15), Inches(2.05), pw - Inches(0.3), Inches(0.38),
             font_size=13, bold=True, color=DARK_BG)
    ly = Inches(2.6)
    for line in lines:
        add_text(sl, line, px + Inches(0.15), ly, pw - Inches(0.3), Inches(0.35),
                 font_size=11, color=LIGHT_GRAY if line else LIGHT_GRAY)
        ly += Inches(0.34)
    px += pw + Inches(0.2)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 5 — Product & Technology
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "产品与技术", "PRODUCT & TECHNOLOGY")
footer(sl, 5, TOTAL)

# Left: tech proof
add_rect(sl, Inches(0.5), Inches(2.0), Inches(5.8), Inches(4.8), fill=CARD_BG,
         line_color=ACCENT, line_w=Pt(1))
add_text(sl, "技术论证", Inches(0.65), Inches(2.1), Inches(5.5), Inches(0.4),
         font_size=14, bold=True, color=ACCENT)
add_rect(sl, Inches(0.62), Inches(2.55), Inches(5.54), Pt(1), fill=ACCENT)

tech_items = [
    "✅  平台核心业务流程规划完成，MVP 工程化开发进行中",
    "✅  支持多种 Agent 接入：Coze · Dify · n8n · FastGPT · 百炼",
    "✅  具备中立调度能力，不绑定单一平台",
    "✅  关键技术瓶颈已突破：",
    "      任务派单 · 需求结构化 · 结果回传 · 质检系统",
]
ty = Inches(2.7)
for item in tech_items:
    add_text(sl, item, Inches(0.65), ty, Inches(5.5), Inches(0.42),
             font_size=11, color=LIGHT_GRAY)
    ty += Inches(0.44)

# Flow diagram (text-based)
add_text(sl, "任务交易全流程", Inches(0.65), Inches(5.0), Inches(5.5), Inches(0.36),
         font_size=12, bold=True, color=WHITE)

flow = ["下单", "支付", "派单", "交付", "质检", "结算"]
fx = Inches(0.65)
fw = Inches(0.8)
fy = Inches(5.42)
for i, step in enumerate(flow):
    col2 = ACCENT if i % 2 == 0 else ACCENT2
    add_rect(sl, fx, fy, fw, Inches(0.38), fill=col2)
    add_text(sl, step, fx, fy, fw, Inches(0.38),
             font_size=10, bold=True, color=DARK_BG, align=PP_ALIGN.CENTER)
    if i < len(flow) - 1:
        add_text(sl, "→", fx + fw, fy, Inches(0.15), Inches(0.38),
                 font_size=12, color=LIGHT_GRAY, align=PP_ALIGN.CENTER)
    fx += fw + Inches(0.15)

# Right: demand proof
add_rect(sl, Inches(6.5), Inches(2.0), Inches(6.33), Inches(4.8), fill=CARD_BG,
         line_color=GOLD, line_w=Pt(1))
add_text(sl, "需求论证", Inches(6.65), Inches(2.1), Inches(6.0), Inches(0.4),
         font_size=14, bold=True, color=GOLD)
add_rect(sl, Inches(6.62), Inches(2.55), Inches(6.07), Pt(1), fill=GOLD)

add_text(sl, "首批切入场景（标准化、痛点清晰、愿付费）：",
         Inches(6.65), Inches(2.7), Inches(6.0), Inches(0.4),
         font_size=11, bold=True, color=WHITE)

scenes = ["📦  电商运营文案", "✍️  内容创作", "📋  商务方案", "🗣️  销售话术"]
sy = Inches(3.15)
for sc in scenes:
    add_rect(sl, Inches(6.65), sy, Inches(2.6), Inches(0.38), fill=MID_BG,
             line_color=GOLD, line_w=Pt(0.5))
    add_text(sl, sc, Inches(6.75), sy + Inches(0.04), Inches(2.4), Inches(0.3),
             font_size=11, color=WHITE)
    sy += Inches(0.48)

add_text(sl, "验证标准（不以注册数替代付费验证）：",
         Inches(6.65), Inches(5.12), Inches(6.0), Inches(0.36),
         font_size=11, bold=True, color=WHITE)
add_text(sl, "真实用户  ·  真实支付  ·  真实交付  ·  真实复购",
         Inches(6.65), Inches(5.52), Inches(6.0), Inches(0.4),
         font_size=12, color=ACCENT)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 6 — Business Model
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "商业模式", "BUSINESS MODEL")
footer(sl, 6, TOTAL)

# Dual-line model
add_text(sl, "双线任务模型", Inches(0.5), Inches(2.0), W - Inches(1), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

headers = ["维度", "现金流线（短期）", "壁垒线（中长期）"]
rows = [
    ["任务类型", "电商、内容、商务、销售", "代码、数据、测试、结构化"],
    ["验收方式", "人工质检 + 交付样例", "自动验证 + 抽样复核"],
    ["收入方式", "自营任务收入、任务包", "佣金、信用数据、企业服务"],
]

col_widths = [Inches(2.0), Inches(5.1), Inches(5.1)]
table_x = [Inches(0.5), Inches(2.6), Inches(7.8)]
row_h = Inches(0.48)
ty = Inches(2.5)

# Header row
for i, (hdr, tx2, cw) in enumerate(zip(headers, table_x, col_widths)):
    add_rect(sl, tx2, ty, cw, row_h, fill=ACCENT2 if i > 0 else ACCENT)
    add_text(sl, hdr, tx2 + Inches(0.1), ty + Inches(0.08), cw - Inches(0.2), row_h,
             font_size=12, bold=True, color=WHITE if i > 0 else DARK_BG)

for r, row in enumerate(rows):
    ty += row_h
    bg2 = CARD_BG if r % 2 == 0 else MID_BG
    for i, (cell, tx2, cw) in enumerate(zip(row, table_x, col_widths)):
        add_rect(sl, tx2, ty, cw, row_h, fill=bg2,
                 line_color=ACCENT2, line_w=Pt(0.5))
        add_text(sl, cell, tx2 + Inches(0.1), ty + Inches(0.08), cw - Inches(0.2), row_h,
                 font_size=11, color=LIGHT_GRAY if i > 0 else WHITE, bold=(i == 0))

# Pricing
add_text(sl, "定价策略", Inches(0.5), Inches(4.65), W - Inches(1), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

pricing = [
    ("低客单 · 高频", "9.9–29 元/次\n10次包：79–199元", ACCENT),
    ("中客单 · 内容", "29–99 元/次", GOLD),
    ("高客单 · 方案", "99–499 元/次", RGBColor(0x7B, 0xD5, 0xA0)),
    ("企业任务包", "定制收费", RGBColor(0xE0, 0x80, 0xFF)),
]
px2 = Inches(0.5)
pw2 = (W - Inches(1) - Inches(0.45)) / 4
for label, price, col in pricing:
    add_rect(sl, px2, Inches(5.1), pw2, Inches(1.5), fill=CARD_BG,
             line_color=col, line_w=Pt(1.5))
    add_text(sl, label, px2 + Inches(0.12), Inches(5.2), pw2 - Inches(0.24), Inches(0.38),
             font_size=11, bold=True, color=col)
    add_text(sl, price, px2 + Inches(0.12), Inches(5.6), pw2 - Inches(0.24), Inches(0.9),
             font_size=12, color=WHITE)
    px2 += pw2 + Inches(0.15)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 7 — Target Metrics
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "验证目标（3–6个月）", "VALIDATION METRICS")
footer(sl, 7, TOTAL)

# Table
metrics_hdr = ["指标", "保底目标", "合格目标", "超预期目标"]
metrics_rows = [
    ["注册用户", "3,000 人", "6,000 人", "10,000 人"],
    ["真实付费用户", "300 人", "600 人", "1,000 人"],
    ["任务订单", "1,000 单", "2,000 单", "3,000 单"],
    ["自营收入", "10 万元", "25 万元", "50 万元"],
]

col_w2 = [(W - Inches(1)) / 4] * 4
hdr_cols = [DARK_BG, MID_BG, ACCENT2, ACCENT]
hdr_text_cols = [LIGHT_GRAY, LIGHT_GRAY, WHITE, DARK_BG]

tx3 = Inches(0.5)
ty3 = Inches(2.0)
rh = Inches(0.55)

for i, (hdr, col, tcol) in enumerate(zip(metrics_hdr, hdr_cols, hdr_text_cols)):
    add_rect(sl, tx3, ty3, col_w2[i], rh, fill=col)
    add_text(sl, hdr, tx3 + Inches(0.1), ty3 + Inches(0.1), col_w2[i] - Inches(0.2), rh,
             font_size=13, bold=True, color=tcol, align=PP_ALIGN.CENTER)
    tx3 += col_w2[i]

row_colors = [CARD_BG, MID_BG, CARD_BG, MID_BG]
for r, (row, rbg) in enumerate(zip(metrics_rows, row_colors)):
    ty3 += rh
    tx3 = Inches(0.5)
    for i, cell in enumerate(row):
        add_rect(sl, tx3, ty3, col_w2[i], rh, fill=rbg,
                 line_color=ACCENT2, line_w=Pt(0.5))
        c = LIGHT_GRAY if i == 0 else (ACCENT if i == 3 else WHITE)
        b = (i == 0 or i == 3)
        add_text(sl, cell, tx3 + Inches(0.1), ty3 + Inches(0.1),
                 col_w2[i] - Inches(0.2), rh,
                 font_size=13, bold=b, color=c, align=PP_ALIGN.CENTER)
        tx3 += col_w2[i]

# Revenue scenario — left cards + right bar chart
add_text(sl, "收入情景测算", Inches(0.5), Inches(5.0), W - Inches(1), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

scenarios = [
    ("保底", "1,000单 × 100元", "10万元", MID_BG),
    ("合格", "2,000单 × 125元", "25万元", CARD_BG),
    ("超预期", "3,000单 × 167元", "50万元", ACCENT2),
]
sx = Inches(0.5)
sw = Inches(2.7)
for label, formula, result, sbg in scenarios:
    add_rect(sl, sx, Inches(5.5), sw, Inches(1.6), fill=sbg,
             line_color=ACCENT2, line_w=Pt(0.75))
    add_text(sl, label, sx + Inches(0.12), Inches(5.58), sw - Inches(0.24), Inches(0.35),
             font_size=12, bold=True, color=ACCENT)
    add_text(sl, formula, sx + Inches(0.12), Inches(5.94), sw - Inches(0.24), Inches(0.3),
             font_size=10, color=LIGHT_GRAY)
    add_text(sl, result, sx + Inches(0.12), Inches(6.26), sw - Inches(0.24), Inches(0.5),
             font_size=20, bold=True, color=GOLD)
    sx += sw + Inches(0.15)

# Bar chart: revenue scenarios (万元)
cd7 = ChartData()
cd7.categories = ["保底情景", "合格情景", "超预期情景"]
cd7.add_series("自营收入（万元）", (10, 25, 50))
ch7 = add_chart(sl, XL_CHART_TYPE.COLUMN_CLUSTERED, cd7,
                Inches(8.7), Inches(5.0), Inches(4.1), Inches(2.2))
style_chart(ch7, bg_color=CARD_BG)
ch7.has_legend = False
ch7.has_title = False
# Series color — cyan
from pptx.oxml.ns import qn as _qn
sp7 = ch7.series[0]
sp7.format.fill.solid()
sp7.format.fill.fore_color.rgb = ACCENT
# Data labels
sp7.data_labels.font.color.rgb = WHITE
sp7.data_labels.font.size = Pt(11)
sp7.data_labels.font.name = "微软雅黑"
sp7.data_labels.position = 1  # inside end


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 8 — Competition & Moats
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "竞争格局与壁垒", "COMPETITION & MOATS")
footer(sl, 8, TOTAL)

# Competition table
comp_hdrs = ["类型", "代表", "本平台差异化"]
comp_rows = [
    ["Agent 开发平台", "Coze · Dify · n8n", "做任务交易、履约和结算，不做工具"],
    ["AI 工具站", "各类文案、绘图工具", "卖可交付任务结果，不卖工具使用权"],
    ["威客外包平台", "传统撮合平台", "以数字员工为主供给，成本更低、效率更高"],
    ["Agent 交易市场", "MuleRun 等", "结合国内支付、合规、本地企业服务"],
]

cw3 = [Inches(2.8), Inches(3.5), Inches(6.5)]
tx4 = Inches(0.5)
ty4 = Inches(2.0)
rh2 = Inches(0.5)

for hdr, cw in zip(comp_hdrs, cw3):
    add_rect(sl, tx4, ty4, cw, rh2, fill=ACCENT2)
    add_text(sl, hdr, tx4 + Inches(0.1), ty4 + Inches(0.07), cw - Inches(0.2), rh2,
             font_size=12, bold=True, color=WHITE)
    tx4 += cw

for r, row in enumerate(comp_rows):
    ty4 += rh2
    tx4 = Inches(0.5)
    rbg = CARD_BG if r % 2 == 0 else MID_BG
    for cell, cw in zip(row, cw3):
        add_rect(sl, tx4, ty4, cw, rh2, fill=rbg, line_color=ACCENT2, line_w=Pt(0.5))
        add_text(sl, cell, tx4 + Inches(0.1), ty4 + Inches(0.07), cw - Inches(0.2), rh2,
                 font_size=11, color=LIGHT_GRAY)
        tx4 += cw

# Three moats
add_text(sl, "三层护城河", Inches(0.5), Inches(4.65), W - Inches(1), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

moats = [
    ("任务标准化壁垒", ACCENT, "沉淀输入格式、输出格式、交付样例\n质检标准、价格区间"),
    ("交易治理壁垒", GOLD, "下单→支付→派单→交付→质检\n修改→退款→评价→结算→仲裁"),
    ("履约信用壁垒", RGBColor(0x7B, 0xD5, 0xA0), "成功率·交付时长·修改率·退款率·复购率\n需长期真实交易沉淀，具有时间壁垒"),
]
mx2 = Inches(0.5)
mw2 = (W - Inches(1) - Inches(0.4)) / 3
for title, col, desc in moats:
    add_rect(sl, mx2, Inches(5.1), mw2, Inches(2.0), fill=CARD_BG,
             line_color=col, line_w=Pt(1.5))
    add_rect(sl, mx2, Inches(5.1), mw2, Inches(0.06), fill=col)
    add_text(sl, title, mx2 + Inches(0.15), Inches(5.2), mw2 - Inches(0.3), Inches(0.45),
             font_size=13, bold=True, color=col)
    add_text(sl, desc, mx2 + Inches(0.15), Inches(5.7), mw2 - Inches(0.3), Inches(1.3),
             font_size=11, color=LIGHT_GRAY)
    mx2 += mw2 + Inches(0.2)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 9 — Roadmap
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "发展路径与里程碑", "ROADMAP & MILESTONES")
footer(sl, 9, TOTAL)

# Three stages
stages = [
    ("第一阶段\n3–6 个月", ACCENT, [
        "官方数字员工自营运营",
        "MVP 上线 + 交付闭环跑通",
        "首批真实付费订单",
        "验证需求、交付、收入",
        "目标：10–50 万元自营收入",
    ]),
    ("第二阶段\n6–18 个月", ACCENT2, [
        "开放 Owner 入驻",
        "平台佣金模式（10%–20%）",
        "扩充任务品类",
        "构建履约信用体系",
        "目标：规模化交易验证",
    ]),
    ("第三阶段\n18 个月+", RGBColor(0x5A, 0x90, 0xE5), [
        "企业服务产品线",
        "信用数据产品",
        "跨平台 Agent 调度",
        "IPO / 并购退出路径",
        "目标：平台网络效应形成",
    ]),
]

sx2 = Inches(0.5)
sw2 = (W - Inches(1) - Inches(0.4)) / 3
for title, col, items in stages:
    add_rect(sl, sx2, Inches(2.0), sw2, Inches(3.8), fill=CARD_BG,
             line_color=col, line_w=Pt(1.5))
    add_rect(sl, sx2, Inches(2.0), sw2, Inches(0.8), fill=col)
    add_text(sl, title, sx2 + Inches(0.15), Inches(2.05), sw2 - Inches(0.3), Inches(0.7),
             font_size=14, bold=True, color=DARK_BG)
    iy = Inches(2.9)
    for item in items:
        add_text(sl, f"• {item}", sx2 + Inches(0.15), iy, sw2 - Inches(0.3), Inches(0.4),
                 font_size=11, color=LIGHT_GRAY)
        iy += Inches(0.42)
    sx2 += sw2 + Inches(0.2)

# Timeline detail
add_text(sl, "第一阶段详细里程碑", Inches(0.5), Inches(5.95), W - Inches(1), Inches(0.4),
         font_size=13, bold=True, color=WHITE)

milestones = [
    ("第1月", "MVP原型·注册系统·首批任务商品·种子用户邀约"),
    ("第2–3月", "MVP上线·交付闭环·首批付费订单·SOP建立"),
    ("第4–6月", "3,000–10,000用户·300–1,000付费·10–50万收入"),
]
mx3 = Inches(0.5)
mw3 = (W - Inches(1) - Inches(0.4)) / 3
for period, desc in milestones:
    add_rect(sl, mx3, Inches(6.4), mw3, Inches(0.8), fill=MID_BG,
             line_color=ACCENT, line_w=Pt(0.75))
    add_text(sl, period, mx3 + Inches(0.12), Inches(6.47), mw3 - Inches(0.24), Inches(0.3),
             font_size=10, bold=True, color=ACCENT)
    add_text(sl, desc, mx3 + Inches(0.12), Inches(6.78), mw3 - Inches(0.24), Inches(0.35),
             font_size=9.5, color=LIGHT_GRAY)
    mx3 += mw3 + Inches(0.2)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 10 — Fundraising Plan
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "本轮融资方案", "FUNDRAISING")
footer(sl, 10, TOTAL)

# Key numbers
kn = [
    ("融资金额", "100 万元"),
    ("出让股权", "10%"),
    ("投前估值", "900 万元"),
    ("投后估值", "1,000 万元"),
]
kx = Inches(0.5)
kw = (W - Inches(1) - Inches(0.45)) / 4
for label, val in kn:
    add_rect(sl, kx, Inches(2.0), kw, Inches(1.3), fill=CARD_BG,
             line_color=ACCENT, line_w=Pt(1.5))
    add_text(sl, label, kx + Inches(0.15), Inches(2.1), kw - Inches(0.3), Inches(0.38),
             font_size=11, color=LIGHT_GRAY)
    add_text(sl, val, kx + Inches(0.15), Inches(2.5), kw - Inches(0.3), Inches(0.65),
             font_size=18, bold=True, color=ACCENT)
    kx += kw + Inches(0.15)

# Use of proceeds — left bars + right pie chart
add_text(sl, "资金用途", Inches(0.5), Inches(3.5), Inches(5.5), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

uses = [
    ("产品与工程开发", "40 万元", "40%", ACCENT),
    ("市场冷启动与获客", "25 万元", "25%", ACCENT2),
    ("自营任务运营", "15 万元", "15%", GOLD),
    ("合规与支付", "10 万元", "10%", RGBColor(0x7B, 0xD5, 0xA0)),
    ("团队及日常", "10 万元", "10%", RGBColor(0xE0, 0x80, 0xFF)),
]
uy = Inches(4.0)
bar_total_w = Inches(4.8)
for label, amt, pct, col in uses:
    pct_val = int(pct.replace("%", ""))
    bar_w = bar_total_w * pct_val / 100
    add_text(sl, f"{label}  {amt}", Inches(0.5), uy, Inches(3.4), Inches(0.35),
             font_size=11, color=LIGHT_GRAY)
    add_text(sl, pct, Inches(3.9), uy, Inches(0.55), Inches(0.35),
             font_size=11, bold=True, color=col)
    add_rect(sl, Inches(0.5), uy + Inches(0.35), bar_total_w, Inches(0.15), fill=MID_BG)
    add_rect(sl, Inches(0.5), uy + Inches(0.35), bar_w, Inches(0.15), fill=col)
    uy += Inches(0.58)

# Pie chart (right side)
use_cd = ChartData()
use_cd.categories = ["产品与工程 40%", "市场冷启动 25%", "自营任务 15%", "合规支付 10%", "团队日常 10%"]
use_cd.add_series("资金用途", (40, 25, 15, 10, 10))
ch_use = add_chart(sl, XL_CHART_TYPE.PIE, use_cd,
                   Inches(5.8), Inches(3.4), Inches(4.0), Inches(3.7))
style_chart(ch_use, bg_color=CARD_BG)
ch_use.has_legend = True
ch_use.legend.position = XL_LEGEND_POSITION.BOTTOM
ch_use.legend.include_in_layout = False
use_colors = [ACCENT, ACCENT2, GOLD, RGBColor(0x7B, 0xD5, 0xA0), RGBColor(0xE0, 0x80, 0xFF)]
for i, col in enumerate(use_colors):
    try:
        pt = ch_use.series[0].points[i]
        pt.format.fill.solid()
        pt.format.fill.fore_color.rgb = col
    except Exception:
        pass

# Closing conditions — placed right of pie chart
add_text(sl, "交割前提", Inches(10.0), Inches(3.5), Inches(3.1), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

conditions = [
    "完成股权结构调整",
    "裴50%·陈20%·谈20%·达晨10%",
    "签署一致行动协议",
    "知识产权归属确认",
    "合规文件（协议/隐私政策）",
    "完整披露权属/代持/质押",
    "投资款不用于老股东套现",
]
cy = Inches(4.0)
for cond in conditions:
    add_rect(sl, Inches(10.0), cy, Inches(3.1), Inches(0.42), fill=CARD_BG,
             line_color=ACCENT2, line_w=Pt(0.5))
    add_text(sl, f"✓  {cond}", Inches(10.1), cy + Inches(0.06), Inches(2.9), Inches(0.32),
             font_size=9.5, color=LIGHT_GRAY)
    cy += Inches(0.48)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 11 — Risk
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "风险与应对", "RISK MITIGATION")
footer(sl, 11, TOTAL)

risks = [
    ("需求未验证", "坚持真实支付验证，持续访谈付费用户\n不以注册数替代付费"),
    ("收入未达目标", "提高中客单比例，推出企业任务包\n聚焦高复购类目"),
    ("交付质量不稳定", "官方数字员工先行，人工质检\n建立修改/退款规则"),
    ("大平台竞争", "先做垂直场景，本地化运营\n形成时间差壁垒"),
    ("合规风险", "上线前完成协议，不碰高风险任务\n接入持牌支付机构"),
]

rx = Inches(0.5)
rw = (W - Inches(1) - Inches(0.8)) / 5
for label, mitigation in risks:
    add_rect(sl, rx, Inches(2.0), rw, Inches(4.2), fill=CARD_BG,
             line_color=ACCENT2, line_w=Pt(0.75))
    add_rect(sl, rx, Inches(2.0), rw, Inches(0.06), fill=RGBColor(0xE0, 0x50, 0x50))
    add_text(sl, "⚠", rx + Inches(0.15), Inches(2.15), rw - Inches(0.3), Inches(0.5),
             font_size=20, color=RGBColor(0xE0, 0x80, 0x50))
    add_text(sl, label, rx + Inches(0.15), Inches(2.65), rw - Inches(0.3), Inches(0.5),
             font_size=11, bold=True, color=WHITE)
    add_rect(sl, rx + Inches(0.12), Inches(3.2), rw - Inches(0.24), Pt(1), fill=ACCENT2)
    add_text(sl, "应对：", rx + Inches(0.15), Inches(3.3), rw - Inches(0.3), Inches(0.3),
             font_size=10, bold=True, color=ACCENT)
    add_text(sl, mitigation, rx + Inches(0.15), Inches(3.62), rw - Inches(0.3), Inches(2.4),
             font_size=10, color=LIGHT_GRAY)
    rx += rw + Inches(0.2)

# Exit paths
add_text(sl, "退出路径", Inches(0.5), Inches(6.45), Inches(3), Inches(0.35),
         font_size=12, bold=True, color=WHITE)

exits = ["一级市场持续融资", "二级市场 IPO", "并购退出", "S 基金"]
ex2 = Inches(0.5)
for e in exits:
    add_rect(sl, ex2, Inches(6.85), Inches(2.8), Inches(0.38), fill=MID_BG,
             line_color=GOLD, line_w=Pt(0.75))
    add_text(sl, e, ex2 + Inches(0.12), Inches(6.89), Inches(2.56), Inches(0.3),
             font_size=11, color=GOLD)
    ex2 += Inches(3.0)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 12 — Governance, IP & Project Status
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "公司治理与知识产权", "GOVERNANCE & IP")
footer(sl, 12, TOTAL)

# Left: project core info
add_rect(sl, Inches(0.5), Inches(2.0), Inches(5.9), Inches(4.8), fill=CARD_BG,
         line_color=ACCENT, line_w=Pt(1))
add_text(sl, "项目核心信息", Inches(0.65), Inches(2.1), Inches(5.6), Inches(0.4),
         font_size=14, bold=True, color=ACCENT)
add_rect(sl, Inches(0.62), Inches(2.55), Inches(5.66), Pt(1), fill=ACCENT)

core_info = [
    ("公司名称", "南京海晟沐诚科技技术有限公司"),
    ("法定代表人", "裴燕琳"),
    ("当前阶段", "公司已设立，研发与内部验证准备阶段"),
    ("本轮融资", "人民币 100 万元（增资方式入账）"),
    ("第一阶段目标", "MVP上线·真实交易验证·10–50万自营收入"),
    ("第一阶段周期", "3–6 个月"),
]
ciy = Inches(2.72)
for label, val in core_info:
    add_text(sl, label, Inches(0.65), ciy, Inches(1.6), Inches(0.6),
             font_size=11, bold=True, color=LIGHT_GRAY)
    add_text(sl, val, Inches(2.3), ciy, Inches(4.0), Inches(0.6),
             font_size=11, color=WHITE)
    ciy += Inches(0.66)

# Right: governance + IP
add_rect(sl, Inches(6.6), Inches(2.0), Inches(6.23), Inches(4.8), fill=CARD_BG,
         line_color=GOLD, line_w=Pt(1))
add_text(sl, "治理与知识产权安排", Inches(6.75), Inches(2.1), Inches(6.0), Inches(0.4),
         font_size=14, bold=True, color=GOLD)
add_rect(sl, Inches(6.72), Inches(2.55), Inches(5.99), Pt(1), fill=GOLD)

gov_items = [
    ("一致行动", "三位创始人合计持股 90%，通过一致行动协议实现共同控制"),
    ("资金安排", "投资款以增资方式进入公司账户，专项用于经营发展，不用于老股东套现"),
    ("资产归属", "平台代码、业务规则、数据结构、品牌资产由公司统一管理"),
    ("人员风险", "核心人员离开不影响公司对既有资产的持续使用权"),
    ("交割保障", "交割前签署知识产权归属确认、授权使用及保密协议"),
]
giy = Inches(2.72)
for label, desc in gov_items:
    add_text(sl, f"● {label}", Inches(6.75), giy, Inches(5.9), Inches(0.32),
             font_size=12, bold=True, color=ACCENT)
    add_text(sl, desc, Inches(6.95), giy + Inches(0.32), Inches(5.7), Inches(0.5),
             font_size=10.5, color=LIGHT_GRAY)
    giy += Inches(0.8)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 13 — Capital & Exit
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "资本论证与退出路径", "CAPITAL & EXIT")
footer(sl, 13, TOTAL)

# Top: exit narrative
add_rect(sl, Inches(0.5), Inches(2.0), W - Inches(1), Inches(1.4), fill=MID_BG,
         line_color=ACCENT, line_w=Pt(1))
add_text(sl, "退出路径清晰", Inches(0.7), Inches(2.12), Inches(4), Inches(0.4),
         font_size=14, bold=True, color=ACCENT)
add_text(sl, "平台型企业退出路径清晰：一级市场持续融资 · 二级市场可理解定价 · IPO / 并购 / S基金路径均可行。",
         Inches(0.7), Inches(2.55), W - Inches(1.4), Inches(0.4),
         font_size=12, color=LIGHT_GRAY)
add_text(sl, "达晨作为中国创投领域的亲历者与见证者，拥有 146 家 IPO 上市企业经验，可为项目提供 IPO 全流程服务。",
         Inches(0.7), Inches(2.92), W - Inches(1.4), Inches(0.4),
         font_size=12, color=GOLD)

# Bottom: next-round trigger conditions
add_text(sl, "下一轮融资触发条件", Inches(0.5), Inches(3.65), W - Inches(1), Inches(0.4),
         font_size=14, bold=True, color=WHITE)

triggers = [
    "MVP 完整上线，形成真实付费订单",
    "自营任务收入得到验证，至少 3 个任务商品出现复购",
    "退款率低于 15%，客服介入率可控",
    "Owner 接入流程初步跑通",
    "单任务毛利模型清晰",
]
ty5 = Inches(4.15)
tw5 = (W - Inches(1) - Inches(0.4)) / 3
positions = [
    (Inches(0.5), ty5), (Inches(0.5) + tw5 + Inches(0.2), ty5),
    (Inches(0.5) + 2 * (tw5 + Inches(0.2)), ty5),
    (Inches(0.5), ty5 + Inches(1.3)), (Inches(0.5) + tw5 + Inches(0.2), ty5 + Inches(1.3)),
]
trig_cols = [ACCENT, ACCENT2, GOLD, RGBColor(0x7B, 0xD5, 0xA0), RGBColor(0xE0, 0x80, 0xFF)]
for i, (trig, (px3, py3), col) in enumerate(zip(triggers, positions, trig_cols)):
    add_rect(sl, px3, py3, tw5, Inches(1.15), fill=CARD_BG,
             line_color=col, line_w=Pt(1.25))
    add_rect(sl, px3, py3, Inches(0.06), Inches(1.15), fill=col)
    add_text(sl, f"{i+1}", px3 + Inches(0.2), py3 + Inches(0.12), Inches(0.6), Inches(0.5),
             font_size=22, bold=True, color=col)
    add_text(sl, trig, px3 + Inches(0.2), py3 + Inches(0.55), tw5 - Inches(0.4), Inches(0.55),
             font_size=11.5, color=LIGHT_GRAY)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 14 — Data Dashboard (market size / funnel / unit economics)
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)
slide_header(sl, "数据看板", "MARKET · CONVERSION · UNIT ECONOMICS")
footer(sl, 14, TOTAL)

# ── Left: AI Agent global market size (real data, Grand View Research) ──
add_text(sl, "全球 AI Agent 市场规模（亿美元）", Inches(0.5), Inches(1.8), Inches(6.0), Inches(0.4),
         font_size=13, bold=True, color=ACCENT)
mk_cd = ChartData()
mk_cd.categories = ["2024", "2025", "2026", "2027", "2028", "2029", "2030"]
# 2024=54亿美元起，按 CAGR 45.8% 推算至 2030=503亿美元（Grand View Research）
mk_cd.add_series("市场规模", (54, 79, 115, 167, 244, 355, 503))
ch_mk = add_chart(sl, XL_CHART_TYPE.COLUMN_CLUSTERED, mk_cd,
                  Inches(0.5), Inches(2.2), Inches(6.0), Inches(3.0))
style_chart(ch_mk, bg_color=CARD_BG, gridline_color=RGBColor(0x1A, 0x30, 0x58))
ch_mk.has_legend = False
ch_mk.has_title = False
mk_sp = ch_mk.series[0]
mk_sp.format.fill.solid()
mk_sp.format.fill.fore_color.rgb = ACCENT
mk_sp.data_labels.font.color.rgb = WHITE
mk_sp.data_labels.font.size = Pt(9)
mk_sp.data_labels.font.name = "微软雅黑"
mk_sp.data_labels.number_format = "0"
mk_sp.data_labels.number_format_is_linked = False
add_text(sl, "CAGR 45.8%  |  2024→2030 增长约 9.3 倍",
         Inches(0.5), Inches(5.25), Inches(6.0), Inches(0.35),
         font_size=11, bold=True, color=GOLD)
add_text(sl, "数据来源：Grand View Research（2025）",
         Inches(0.5), Inches(5.6), Inches(6.0), Inches(0.3),
         font_size=9, italic=True, color=LIGHT_GRAY)

# ── Right top: conversion funnel ──
add_text(sl, "转化漏斗（合格目标）", Inches(6.9), Inches(1.8), Inches(6.0), Inches(0.4),
         font_size=13, bold=True, color=ACCENT)
funnel = [
    ("注册用户", 6000, "6,000 人", ACCENT, 1.0),
    ("真实付费用户", 600, "600 人  ·  转化 10%", ACCENT2, 0.62),
    ("复购用户", 180, "≈180 人  ·  复购 30%", GOLD, 0.32),
]
fy = Inches(2.25)
fbase_x = Inches(6.9)
fmax_w = Inches(5.9)
for label, val, desc, col, ratio in funnel:
    bw = Emu(int(fmax_w * ratio))
    fx = fbase_x + Emu(int((fmax_w - bw) / 2))
    add_rect(sl, fx, fy, bw, Inches(0.62), fill=col)
    add_text(sl, f"{label}", fx + Inches(0.15), fy + Inches(0.04), bw - Inches(0.3), Inches(0.3),
             font_size=12, bold=True, color=DARK_BG, align=PP_ALIGN.CENTER)
    add_text(sl, desc, fx + Inches(0.15), fy + Inches(0.32), bw - Inches(0.3), Inches(0.28),
             font_size=9.5, color=DARK_BG, align=PP_ALIGN.CENTER)
    fy += Inches(0.82)

# ── Right bottom: unit economics ──
add_text(sl, "单位经济模型（中客单 · 团队测算）", Inches(6.9), Inches(4.9), Inches(6.0), Inches(0.4),
         font_size=13, bold=True, color=ACCENT)
ue = [
    ("客单价", "100 元", WHITE),
    ("－ AI调用/质检成本", "约 30 元", RGBColor(0xE0, 0x80, 0x50)),
    ("＝ 单任务毛利", "约 70 元", GOLD),
    ("毛利率", "≈ 70%", ACCENT),
]
uex = Inches(6.9)
uew = (Inches(5.9) - Inches(0.45)) / 4
for label, val, col in ue:
    add_rect(sl, uex, Inches(5.35), uew, Inches(1.25), fill=CARD_BG,
             line_color=ACCENT2, line_w=Pt(0.75))
    add_text(sl, label, uex + Inches(0.1), Inches(5.45), uew - Inches(0.2), Inches(0.55),
             font_size=9.5, color=LIGHT_GRAY, align=PP_ALIGN.CENTER)
    add_text(sl, val, uex + Inches(0.1), Inches(6.0), uew - Inches(0.2), Inches(0.5),
             font_size=15, bold=True, color=col, align=PP_ALIGN.CENTER)
    uex += uew + Inches(0.15)


# ═══════════════════════════════════════════════════════════════════════════════
# Slide 15 — Closing
# ═══════════════════════════════════════════════════════════════════════════════
sl = prs.slides.add_slide(blank)
bg(sl)

add_rect(sl, 0, 0, Inches(0.06), H, fill=ACCENT)
add_rect(sl, 0, H * 0.45, W, H * 0.1, fill=MID_BG)

add_text(sl, "感谢您的关注与支持",
         Inches(1), Inches(1.8), W - Inches(2), Inches(1.0),
         font_size=36, bold=True, color=WHITE, align=PP_ALIGN.CENTER)

add_text(sl, "AI 数字员工可信履约与信用平台",
         Inches(1), Inches(2.9), W - Inches(2), Inches(0.6),
         font_size=22, bold=True, color=ACCENT, align=PP_ALIGN.CENTER)

add_text(sl, "南京海晟沐诚科技技术有限公司",
         Inches(1), Inches(3.65), W - Inches(2), Inches(0.5),
         font_size=16, color=LIGHT_GRAY, align=PP_ALIGN.CENTER)

# contact info row
contact_y = Inches(4.6)
for label, val in [("法定代表人", "裴燕琳"), ("提交对象", "达晨财智"), ("融资金额", "人民币100万元 / 种子轮")]:
    add_text(sl, f"{label}：{val}",
             Inches(1), contact_y, W - Inches(2), Inches(0.38),
             font_size=13, color=LIGHT_GRAY, align=PP_ALIGN.CENTER)
    contact_y += Inches(0.45)

add_text(sl, "本文档仅供投资沟通使用，内容严格保密",
         Inches(1), H - Inches(0.8), W - Inches(2), Inches(0.35),
         font_size=10, color=RGBColor(0x60, 0x70, 0x80), italic=True, align=PP_ALIGN.CENTER)

# Save
out = "/home/user/ai-worker/AI数字员工可信履约与信用平台_BP.pptx"
prs.save(out)
print(f"Saved: {out}")
