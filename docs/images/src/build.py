"""Build the SVG illustrations used in docs/skills/.

Run from the repository root:  python3 docs/images/src/build.py
Output goes to docs/images/. Edit the data in this file, then re-run.
"""
from pathlib import Path
from html import escape

OUT = Path(__file__).resolve().parent.parent
SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"

# Palette matches the Mermaid classDefs in README.md
T = {
    "morning": dict(bg="#fff1d6", fg="#78350f", ac="#d97706", soft="#fde7b8"),
    "night":   dict(bg="#e9e7ff", fg="#3730a3", ac="#6366f1", soft="#d6d3ff"),
    "handover": dict(bg="#d9f5ef", fg="#134e4a", ac="#0d9488", soft="#b6ebe0"),
    "work":    dict(bg="#e7efff", fg="#1e3a8a", ac="#2563eb", soft="#cddcff"),
    "neutral": dict(bg="#f1f5f9", fg="#334155", ac="#64748b", soft="#e2e8f0"),
    "security": dict(bg="#fde8e8", fg="#7f1d1d", ac="#dc2626", soft="#fbd0d0"),
    "router":  dict(bg="#f3e8ff", fg="#581c87", ac="#9333ea", soft="#e4ccff"),
}


def e(s):
    return escape(str(s), quote=True)


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}" role="img" aria-label="{e(title)}">\n'
            f'<title>{e(title)}</title>\n{body}\n</svg>\n')


def text(x, y, s, size=16, fill="#0f172a", weight=400, anchor="start", font=SANS, extra=""):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {extra}>{e(s)}</text>')


def rect(x, y, w, h, fill, stroke="none", r=12, sw=2, extra=""):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" '
            f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>')


# ---------- glyphs (drawn centred on cx, cy, about 120px) ----------

def glyph(kind, cx, cy, c):
    a, s = c["ac"], c["soft"]
    if kind == "sun":
        rays = "".join(
            f'<rect x="{cx-5}" y="{cy-70}" width="10" height="24" rx="5" fill="{a}" '
            f'transform="rotate({i*45} {cx} {cy})"/>' for i in range(8))
        return rays + f'<circle cx="{cx}" cy="{cy}" r="36" fill="{a}"/><circle cx="{cx-10}" cy="{cy-10}" r="12" fill="{s}" opacity=".7"/>'
    if kind == "moon":
        return (f'<circle cx="{cx}" cy="{cy}" r="50" fill="{a}"/>'
                f'<circle cx="{cx+24}" cy="{cy-18}" r="44" fill="{c["bg"]}"/>'
                f'<circle cx="{cx+40}" cy="{cy+30}" r="4" fill="{a}"/><circle cx="{cx+56}" cy="{cy-50}" r="3" fill="{a}"/>'
                f'<circle cx="{cx-50}" cy="{cy-48}" r="3" fill="{a}"/>')
    if kind == "handover":
        return (f'<rect x="{cx-62}" y="{cy-44}" width="54" height="70" rx="6" fill="#fff" stroke="{a}" stroke-width="4"/>'
                f'<rect x="{cx+8}" y="{cy-26}" width="54" height="70" rx="6" fill="{s}" stroke="{a}" stroke-width="4"/>'
                + "".join(f'<rect x="{cx-52}" y="{cy-32+i*12}" width="34" height="5" rx="2" fill="{a}" opacity=".6"/>' for i in range(4))
                + f'<path d="M{cx-30} {cy+44} q30 26 62 0" fill="none" stroke="{a}" stroke-width="5" stroke-linecap="round"/>'
                f'<path d="M{cx+24} {cy+34} l10 10 -12 6" fill="none" stroke="{a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
                f'<path d="M{cx+30} {cy-48} q-30 -26 -62 0" fill="none" stroke="{a}" stroke-width="5" stroke-linecap="round"/>'
                f'<path d="M{cx-24} {cy-38} l-10 -10 12 -6" fill="none" stroke="{a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
    if kind == "sprint":
        return (f'<rect x="{cx-58}" y="{cy-50}" width="116" height="104" rx="10" fill="#fff" stroke="{a}" stroke-width="4"/>'
                f'<rect x="{cx-58}" y="{cy-50}" width="116" height="26" rx="10" fill="{a}"/>'
                f'<rect x="{cx-58}" y="{cy-34}" width="116" height="10" fill="{a}"/>'
                + "".join(f'<rect x="{cx-46+(i%4)*26}" y="{cy-14+(i//4)*22}" width="18" height="14" rx="3" fill="{a if i in (5,6) else s}"/>' for i in range(12))
                + f'<path d="M{cx+30} {cy+60} l18 -22 l14 10" fill="none" stroke="{a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
    if kind == "shield":
        return (f'<path d="M{cx} {cy-60} L{cx+50} {cy-40} V{cy+2} C{cx+50} {cy+34} {cx+26} {cy+54} {cx} {cy+64} '
                f'C{cx-26} {cy+54} {cx-50} {cy+34} {cx-50} {cy+2} V{cy-40} Z" fill="{a}"/>'
                f'<path d="M{cx} {cy-44} L{cx+36} {cy-30} V{cy+2} C{cx+36} {cy+26} {cx+18} {cy+40} {cx} {cy+48} Z" fill="{s}" opacity=".55"/>'
                f'<path d="M{cx-20} {cy+2} l14 14 l28 -30" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>')
    if kind == "router":
        out = f'<circle cx="{cx-50}" cy="{cy}" r="18" fill="{a}"/>'
        for i, dy in enumerate((-50, 0, 50)):
            out += (f'<path d="M{cx-32} {cy} C{cx} {cy} {cx} {cy+dy} {cx+30} {cy+dy}" fill="none" stroke="{a}" stroke-width="5"/>'
                    f'<circle cx="{cx+46}" cy="{cy+dy}" r="{12+i*3}" fill="{s}" stroke="{a}" stroke-width="4"/>')
        return out
    raise ValueError(kind)


# ---------- banners ----------

def tw(s, size=16):
    """Rough text width for the sans stack at the given size."""
    w = 0
    for ch in s:
        if ch.isupper(): w += 0.68
        elif ch in " .,:;·/|-": w += 0.30
        elif ch in "ilj": w += 0.25
        elif ch in "mw": w += 0.82
        else: w += 0.54
    return w * size


def banner(slug, theme, kind, title, tagline, chips):
    c = T[theme]
    w, h = 1200, 300
    b = [rect(0, 0, w, h, c["bg"], r=20)]
    # decorative circles
    b.append(f'<circle cx="1120" cy="40" r="140" fill="{c["soft"]}" opacity=".6"/>')
    b.append(f'<circle cx="1180" cy="280" r="80" fill="{c["soft"]}" opacity=".5"/>')
    b.append(f'<circle cx="160" cy="150" r="96" fill="#fff" opacity=".75"/>')
    b.append(glyph(kind, 160, 150, c))
    b.append(text(300, 110, title, 52, c["fg"], 800))
    b.append(text(300, 152, tagline, 22, c["fg"], 400))
    x = 300
    for label, val in chips:
        wd = 36 + tw(label) * 1.06 + tw(" " + val)
        b.append(rect(x, 190, wd, 40, "#fff", c["ac"], r=20, sw=2))
        b.append(f'<text x="{x+16}" y="216" font-family="{SANS}" font-size="16" fill="{c["fg"]}">'
                 f'<tspan font-weight="700">{e(label)}</tspan> {e(val)}</text>')
        x += wd + 12
    (OUT / f"banner-{slug}.svg").write_text(svg(w, h, "\n".join(b), f"{title}: {tagline}"))


# ---------- terminal mockups ----------
COL = {"d": "#e2e8f0", "m": "#94a3b8", "g": "#4ade80", "y": "#fbbf24", "r": "#f87171",
       "b": "#60a5fa", "c": "#2dd4bf", "p": "#c084fc", "h": "#ffffff"}


def terminal(slug, title, lines, width=1000):
    lh = 26
    h = 70 + lh * len(lines) + 24
    b = [rect(0, 0, width, h, "#0f172a", r=14)]
    b.append(f'<path d="M0 14 a14 14 0 0 1 14 -14 h{width-28} a14 14 0 0 1 14 14 v26 h-{width} z" fill="#1e293b"/>')
    for i, col in enumerate(("#f87171", "#fbbf24", "#4ade80")):
        b.append(f'<circle cx="{24+i*22}" cy="20" r="7" fill="{col}"/>')
    b.append(text(width / 2, 26, title, 14, "#94a3b8", 500, "middle"))
    y = 72
    for ln in lines:
        if isinstance(ln, str):
            ln = [("d", ln)]
        spans = "".join(
            f'<tspan fill="{COL[k]}"{" font-weight=\"700\"" if k == "h" else ""}>{e(s)}</tspan>' for k, s in ln)
        b.append(f'<text x="28" y="{y}" font-family="{MONO}" font-size="16" xml:space="preserve">{spans}</text>')
        y += lh
    (OUT / f"terminal-{slug}.svg").write_text(svg(width, h, "\n".join(b), title))


# ---------- custom illustrations ----------

def day_map():
    w, h = 1200, 430
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    # sky gradient band
    b.append('<defs><linearGradient id="sky" x1="0" x2="1"><stop offset="0" stop-color="#fff1d6"/>'
             '<stop offset=".5" stop-color="#e7efff"/><stop offset="1" stop-color="#e9e7ff"/></linearGradient></defs>')
    b.append(rect(30, 30, w - 60, 160, "url(#sky)", r=16))
    b.append(text(60, 70, "A day with HumbleClaudeSkills", 26, "#0f172a", 800))
    b.append(text(60, 98, "Where each skill sits between opening the laptop and closing it", 16, "#475569"))
    b.append(f'<g transform="translate(1000 130) scale(.55)">{glyph("sun", 0, 0, dict(T["morning"], ac="#f59e0b"))}</g>')
    b.append(f'<g transform="translate(1100 120) scale(.6)">{glyph("moon", 0, 0, dict(T["night"], bg="#e6e6ff"))}</g>')
    # timeline
    y = 250
    b.append(f'<line x1="70" y1="{y}" x2="1130" y2="{y}" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round"/>')
    stops = [
        (140, "morning", "/goodmorning", "Read the context", "Brief + blockers"),
        (390, "handover", "/handover", "Send or pick up", "Written asks"),
        (620, "security", "/security-architect-review", "On demand", "Evidence-led audit"),
        (850, "router", "model-router", "Every subagent", "Pick haiku/sonnet/opus"),
        (1070, "night", "/goodnight", "Close the day", "Verify, commit, log"),
    ]
    for x, th, name, l1, l2 in stops:
        c = T[th]
        b.append(f'<circle cx="{x}" cy="{y}" r="16" fill="{c["ac"]}" stroke="#fff" stroke-width="5"/>')
        bw = 200
        b.append(rect(x - bw / 2, y + 34, bw, 110, c["bg"], c["ac"], r=12))
        b.append(text(x, y + 64, name, 11.5 if len(name) > 16 else 18, c["fg"], 800, "middle", MONO))
        b.append(text(x, y + 92, l1, 15, c["fg"], 600, "middle"))
        b.append(text(x, y + 116, l2, 14, c["fg"], 400, "middle"))
    # weekend sprint bracket
    c = T["work"]
    b.append(rect(500, 150, 460, 28, "#ffffff", c["ac"], r=14, sw=1.5))
    b.append(text(730, 170, "/weekend-sprint: unattended blocks (overnight, weekends)", 14, c["fg"], 700, "middle"))
    (OUT / "day-map.svg").write_text(svg(w, h, "\n".join(b), "Where each skill sits in a working day"))


def side_effects():
    rows = [("GoodMorning", "morning"), ("GoodNight", "night"), ("Handover", "handover"),
            ("Weekend Sprint", "work"), ("Security Architect Review", "security"), ("Model router", "router")]
    cols = ["Reads repo", "Runs tests", "Writes files", "Commits", "Pushes", "Opens PRs", "Sends notes"]
    # Y = yes, C = conditional, N = no, A = only with approval
    data = [
        "YCNNNNN",
        "YYYYYNN",
        "YNYNNNC",
        "YYYYYYN",
        "YNANNNN",
        "NNNNNNN",
    ]
    cw, rh, lx, top = 118, 58, 300, 120
    w = lx + cw * len(cols) + 40
    h = top + rh * len(rows) + 110
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 56, "What each skill is allowed to change", 26, "#0f172a", 800))
    b.append(text(40, 84, "Check this before you run a skill unattended", 16, "#475569"))
    for j, cname in enumerate(cols):
        b.append(text(lx + cw * j + cw / 2, top - 8, cname, 14, "#334155", 700, "middle"))
    style = {"Y": ("#16a34a", "#dcfce7", "yes"), "C": ("#d97706", "#fef3c7", "if needed"),
             "A": ("#9333ea", "#f3e8ff", "if approved"), "N": ("#94a3b8", "#f8fafc", "no")}
    for i, (name, th) in enumerate(rows):
        y = top + rh * i
        c = T[th]
        b.append(rect(30, y + 6, w - 60, rh - 12, c["bg"] if i % 2 == 0 else "#ffffff", r=10))
        b.append(f'<circle cx="54" cy="{y + rh/2}" r="9" fill="{c["ac"]}"/>')
        b.append(text(74, y + rh / 2 + 6, name, 17, c["fg"], 700))
        for j, v in enumerate(data[i]):
            stroke, fill, label = style[v]
            cx = lx + cw * j + cw / 2
            b.append(rect(cx - 48, y + 15, 96, 28, fill, stroke, r=14, sw=1.5))
            b.append(text(cx, y + 34, label, 13, stroke, 700, "middle"))
    ly = top + rh * len(rows) + 50
    b.append(text(40, ly, "Model router changes nothing itself: it only sets the model field on subagent launches.", 14, "#475569"))
    b.append(text(40, ly + 24, "Security review writes report files only when you approve a folder. GoodMorning runs tests only if git shows a surprise.", 14, "#475569"))
    (OUT / "side-effects.svg").write_text(svg(w, h, "\n".join(b), "Side effects of each skill"))


def brief_anatomy():
    c = T["morning"]
    secs = [("TL;DR", "1 to 2 sentences: what shipped, the one thing to know"),
            ("Last session", "Headline items from the worklog or git log"),
            ("Current state", "Running system · repo branch and sync · replies overnight"),
            ("Blockers (ranked)", "1 time-gated  →  2 needs you  →  3 standing"),
            ("Today's priorities", "A suggestion, not a plan. Light day? It says so."),
            ("Your turn", "“Anything you want to add to today's priorities?”")]
    w, h = 1000, 110 + 70 * len(secs)
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 56, "Anatomy of a GoodMorning brief", 26, "#0f172a", 800))
    b.append(text(40, 84, "Always the same six blocks, in this order. Reads in under a minute.", 16, "#475569"))
    for i, (t, d) in enumerate(secs):
        y = 105 + i * 70
        last = i == len(secs) - 1
        b.append(rect(40, y, w - 80, 56, c["ac"] if last else c["bg"], c["ac"], r=12, sw=1.5))
        b.append(f'<circle cx="74" cy="{y+28}" r="16" fill="{"#fff" if last else c["ac"]}"/>')
        b.append(text(74, y + 34, str(i + 1), 16, c["ac"] if last else "#fff", 800, "middle"))
        b.append(text(104, y + 34, t, 18, "#fff" if last else c["fg"], 800))
        b.append(text(330, y + 34, d, 16, "#fff" if last else c["fg"]))
    (OUT / "goodmorning-brief.svg").write_text(svg(w, h, "\n".join(b), "Sections of the GoodMorning brief"))


def rails():
    c = T["night"]
    items = [("Branch", "Not main or a protected branch", "Offer a new branch"),
             ("Secrets", "No keys, tokens or tracked .env", "Unstage and warn"),
             ("Forbidden", "No project-named live flags", "Stop and ask"),
             ("Look first", "Explicit paths, no git add -A", "Surface odd changes")]
    w, h = 1100, 360
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 56, "GoodNight safety rails", 26, "#0f172a", 800))
    b.append(text(40, 84, "All four must pass before anything is committed. Any trip = stop and ask you.", 16, "#475569"))
    for i, (t, d, a) in enumerate(items):
        x = 40 + i * 260
        b.append(rect(x, 115, 240, 200, c["bg"], c["ac"], r=16))
        cx, cy = x + 120, 165
        b.append(f'<path d="M{cx} {cy-30} L{cx+26} {cy-20} V{cy+2} C{cx+26} {cy+18} {cx+14} {cy+28} {cx} {cy+34} '
                 f'C{cx-14} {cy+28} {cx-26} {cy+18} {cx-26} {cy+2} V{cy-20} Z" fill="{c["ac"]}"/>')
        b.append(text(cx, cy + 8, str(i + 1), 20, "#fff", 800, "middle"))
        b.append(text(cx, 236, t, 20, c["fg"], 800, "middle"))
        b.append(text(cx, 262, d, 14, c["fg"], 400, "middle"))
        b.append(rect(x + 20, 276, 200, 26, "#fff", c["ac"], r=13, sw=1))
        b.append(text(cx, 294, "Trip: " + a, 13, c["fg"], 700, "middle"))
    (OUT / "goodnight-rails.svg").write_text(svg(w, h, "\n".join(b), "GoodNight safety rails"))


def handover_file():
    c = T["handover"]
    w, h = 1100, 560
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 56, "Anatomy of a handover file", 26, "#0f172a", 800))
    b.append(text(40, 84, "handoffs/2026-12-16-auth-refactor.md: one file, both sides write in it", 16, "#475569", font=MONO))
    # paper
    px, py, pw, ph = 40, 110, 560, 420
    b.append(rect(px + 8, py + 8, pw, ph, "#cbd5e1", r=12))
    b.append(rect(px, py, pw, ph, "#ffffff", "#94a3b8", r=12, sw=1.5))
    blocks = [("# Handover → Reviewer: auth refactor", 34, "h"),
              ("Status: AWAITING REVIEWER · branch, PR links", 30, "s"),
              ("## TL;DR", 46, "a"), ("## Context / what's done + evidence", 70, "b"),
              ("## Asks (numbered)", 60, "c"), ("## Resume path", 40, "d"),
              ("## Reviewer's response", 70, "e")]
    y = py + 20
    pos = {}
    for t, hh, k in blocks:
        fill = {"h": "#f8fafc", "s": c["soft"], "e": "#fef3c7"}.get(k, "#f8fafc")
        b.append(rect(px + 20, y, pw - 40, hh, fill, "#e2e8f0", r=6, sw=1))
        b.append(text(px + 34, y + 22, t, 14, "#0f172a", 700, font=MONO))
        if hh > 40:
            for li in range(int((hh - 30) / 14)):
                b.append(rect(px + 34, y + 34 + li * 14, (pw - 120) * (0.9 - 0.2 * (li % 2)), 6, "#cbd5e1", r=3))
        pos[k] = y + hh / 2
        y += hh + 8
    notes = [("s", "Status flips: AWAITING → REPLIED → picked up"),
             ("a", "One or two lines: what and what you need"),
             ("b", "Raw output beside every claim"),
             ("c", "The point of the handover: decide / review / answer"),
             ("d", "Who acts after the reply, and how"),
             ("e", "Partner writes here. Empty = still awaiting")]
    for k, n in notes:
        yy = pos[k]
        b.append(f'<path d="M{px+pw-14} {yy} H{px+pw+40}" stroke="{c["ac"]}" stroke-width="2" stroke-dasharray="4 4"/>')
        b.append(f'<circle cx="{px+pw-14}" cy="{yy}" r="5" fill="{c["ac"]}"/>')
        b.append(rect(px + pw + 40, yy - 20, 440, 40, c["bg"], c["ac"], r=10, sw=1.5))
        b.append(text(px + pw + 56, yy + 6, n, 15, c["fg"], 600))
    (OUT / "handover-file.svg").write_text(svg(w, h, "\n".join(b), "Sections of a handover file"))


def sprint_timeline():
    c = T["work"]
    w, h = 1200, 400
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 56, "A weekend sprint, end to end", 26, "#0f172a", 800))
    b.append(text(40, 84, "Example window: Friday 18:00 to Monday 08:00. Times come from the project, not the skill.", 16, "#475569"))
    x0, x1, y = 80, 1120, 200
    b.append(rect(x0, y - 14, x1 - x0, 28, c["soft"], r=14))
    days = ["Fri 18:00", "Sat", "Sun", "Mon 08:00"]
    for i, d in enumerate(days):
        x = x0 + (x1 - x0) * i / 3
        b.append(f'<line x1="{x}" y1="{y-30}" x2="{x}" y2="{y+30}" stroke="#94a3b8" stroke-width="2"/>')
        b.append(text(x, y - 40, d, 15, "#334155", 700, "middle"))
    segs = [(80, 150, "#64748b", "Plan"),
            (150, 420, c["ac"], "Goal 1"), (420, 470, "#ef4444", ""), (470, 720, c["ac"], "Goal 2"),
            (720, 960, c["ac"], "Goal 3"), (960, 1060, "#0d9488", "Goal 4 parked"), (1060, 1120, "#6366f1", "Close")]
    for a, bb, col, lab in segs:
        b.append(rect(a, y - 14, bb - a, 28, col, r=6))
        if lab:
            b.append(text((a + bb) / 2, y + 5, lab, 13, "#fff", 700, "middle"))
    callouts = [(115, "Hard stops read, 2 to 4 goals, baseline green", "#334155"),
                (445, "Usage limit: recover, log the gap", "#b91c1c"),
                (1010, "Touches a hard stop: spec only", "#0f766e"),
                (1090, "Retro + your action list", "#3730a3")]
    for i, (x, t, col) in enumerate(callouts):
        yy = 270 + (i % 2) * 50
        b.append(f'<line x1="{x}" y1="{y+16}" x2="{x}" y2="{yy-14}" stroke="{col}" stroke-width="1.5" stroke-dasharray="3 3"/>')
        anchor = "end" if x > 900 else "start"
        tx = x + 8 if anchor == "start" else x - 8
        b.append(text(tx, yy, t, 14, col, 700, anchor))
    (OUT / "sprint-timeline.svg").write_text(svg(w, h, "\n".join(b), "Weekend sprint timeline"))


def router_tiers():
    w, h = 1100, 500
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 56, "Model router: grade by the hardest step", 26, "#0f172a", 800))
    b.append(text(40, 84, "Each subagent gets a tier. Two failures on the same task moves it one step up.", 16, "#475569"))
    tiers = [("haiku", "Low", "Search, grep, formatting,\nboilerplate, simple docs", "#0d9488", "#d9f5ef"),
             ("sonnet", "Mid", "Features, unit tests,\nAPI wiring, single-module fixes", "#2563eb", "#e7efff"),
             ("opus", "High", "Architecture, auth/security,\nroot cause, audits", "#9333ea", "#f3e8ff")]
    base = 440
    for i, (m, lv, d, ac, bg) in enumerate(tiers):
        x = 50 + i * 345
        top = 290 - i * 70
        b.append(rect(x, top, 300, base - top, bg, ac, r=16))
        b.append(text(x + 24, top + 36, lv + " complexity", 16, ac, 700))
        b.append(text(x + 24, top + 72, f'model: "{m}"', 24, ac, 800, font=MONO))
        for k, ln in enumerate(d.split("\n")):
            b.append(text(x + 24, top + 104 + k * 22, ln, 15, "#334155"))
        if i < 2:
            ax, ay = x + 300, top + 20
            b.append(f'<path d="M{ax+6} {ay+40} C{ax+24} {ay+40} {ax+24} {ay-30} {ax+42} {ay-30}" fill="none" stroke="#ef4444" stroke-width="3"/>')
            b.append(f'<path d="M{ax+34} {ay-38} l9 8 -9 8" fill="none" stroke="#ef4444" stroke-width="3" stroke-linejoin="round"/>')
            b.append(text(ax + 22, ay + 64, "2 fails", 12, "#b91c1c", 700, "middle"))
    b.append(text(40, 478, "Routing OFF in ~/.claude/control-dash.json? The orchestrator still sets model itself from this table.", 14, "#475569"))
    (OUT / "router-tiers.svg").write_text(svg(w, h, "\n".join(b), "Model router tiers"))


def sar_status():
    w, h = 1100, 420
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 56, "How a candidate becomes a finding", 26, "#0f172a", 800))
    b.append(text(40, 84, "Confidence (status) and severity are scored separately. Scanner hits are leads, not findings.", 16, "#475569"))
    st = [("Unverified", "A hypothesis", "#94a3b8"), ("Probable", "Credible, evidence missing", "#f59e0b"),
          ("Confirmed", "Evidence proves it", "#dc2626"), ("Resolved", "Fix evidence reviewed", "#16a34a"),
          ("Rejected", "Kept on record, not reported", "#64748b")]
    for i, (n, d, col) in enumerate(st[:4]):
        x = 40 + i * 260
        b.append(rect(x, 120, 230, 90, "#fff", col, r=14, sw=3))
        b.append(text(x + 115, 158, n, 20, col, 800, "middle"))
        b.append(text(x + 115, 186, d, 14, "#334155", 400, "middle"))
        if i < 3:
            b.append(f'<path d="M{x+234} 165 h22" stroke="#334155" stroke-width="3"/><path d="M{x+250} 158 l8 7 -8 7" fill="none" stroke="#334155" stroke-width="3"/>')
    n, d, col = st[4]
    b.append(f'<path d="M155 212 v40 h80" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5 4"/>')
    b.append(rect(240, 232, 260, 44, "#f1f5f9", col, r=12, sw=2))
    b.append(text(370, 260, "Rejected: kept in evidence index", 14, col, 700, "middle"))
    # severity bar
    sev = [("Critical", "#7f1d1d"), ("High", "#dc2626"), ("Medium", "#f59e0b"), ("Low", "#2563eb"), ("Info", "#64748b")]
    b.append(text(40, 320, "Severity (business risk, with rationale)", 16, "#0f172a", 700))
    for i, (s, col) in enumerate(sev):
        x = 40 + i * 206
        b.append(rect(x, 336, 196, 44, col, r=10))
        b.append(text(x + 98, 364, s, 16, "#fff", 800, "middle"))
    (OUT / "sar-status.svg").write_text(svg(w, h, "\n".join(b), "Security review finding states and severities"))


def gallery():
    cards = [("GoodMorning", "morning", "sun", "/goodmorning", "Daily brief"),
             ("GoodNight", "night", "moon", "/goodnight", "Wind-down"),
             ("Handover", "handover", "handover", "/handover", "Written hand-offs"),
             ("Weekend Sprint", "work", "sprint", "/weekend-sprint", "Unattended builds"),
             ("Security Review", "security", "shield", "/security-architect-review", "Assurance"),
             ("Model Router", "router", "router", "model-router", "Subagent tiers")]
    w, h = 1200, 560
    b = [rect(0, 0, w, h, "#ffffff", "#e2e8f0", r=20)]
    b.append(text(40, 58, "Six skills, one toolkit", 28, "#0f172a", 800))
    b.append(text(40, 88, "Five standalone skills plus the model router that ships with the ControlDash plugin", 16, "#475569"))
    for i, (t, th, g, cmd, sub) in enumerate(cards):
        c = T[th]
        x = 40 + (i % 3) * 380
        y = 120 + (i // 3) * 215
        b.append(rect(x, y, 360, 195, c["bg"], c["ac"], r=18))
        b.append(f'<g transform="translate({x+70} {y+97}) scale(.62) translate({-x-70} {-y-97})">{glyph(g, x+70, y+97, c)}</g>')
        b.append(text(x + 140, y + 78, t, 22, c["fg"], 800))
        b.append(text(x + 140, y + 104, sub, 16, c["fg"]))
        b.append(rect(x + 140, y + 122, 200, 30, "#fff", c["ac"], r=8, sw=1))
        b.append(text(x + 150, y + 142, cmd, 12 if len(cmd) > 20 else 14, c["fg"], 700, font=MONO))
    (OUT / "skills-gallery.svg").write_text(svg(w, h, "\n".join(b), "The six skills"))


# ---------- data ----------

def main():
    banner("goodmorning", "morning", "sun", "GoodMorning", "Start-of-day brief. Read-only: it reports, you decide.",
           [("Run", "/goodmorning"), ("Changes", "nothing"), ("Pairs with", "GoodNight")])
    banner("goodnight", "night", "moon", "GoodNight", "End-of-session wind-down. Verify, commit, push, log.",
           [("Run", "/goodnight"), ("Changes", "git + worklog"), ("Pairs with", "GoodMorning")])
    banner("handover", "handover", "handover", "Handover", "Two-way written hand-offs for people who never share a session.",
           [("Run", "/handover"), ("Modes", "SEND · RECEIVE"), ("Writes", "one file per topic")])
    banner("weekend-sprint", "work", "sprint", "Weekend Sprint", "Bounded autonomous building while you are away.",
           [("Run", "/weekend-sprint"), ("Merge", "PRs only by default"), ("Output", "judgement log")])
    banner("security-architect-review", "security", "shield", "Security Architect Review",
           "Evidence-led architecture and vulnerability assessment.",
           [("Run", "/security-architect-review"), ("Trigger", "manual only"), ("Mode", "local, static")])
    banner("model-router", "router", "router", "Model Router", "Picks haiku, sonnet or opus for every subagent.",
           [("Ships in", "ControlDash"), ("Trigger", "subagent launch"), ("Toggle", "/route")])

    terminal("goodmorning", "claude · /goodmorning · example output", [
        [("m", "> "), ("h", "/goodmorning")],
        [("m", "I'm using the goodmorning skill to pull together today's brief.")],
        "",
        [("y", "TL;DR "), ("d", "Shipped the export API last session. CI on main is red since 02:10.")],
        "",
        [("h", "Current state")],
        [("g", "  ✓ "), ("d", "api  "), ("m", "healthy (GET /health 200, 41 ms)")],
        [("y", "  ! "), ("d", "repo "), ("m", "feature/export · 2 uncommitted files · 1 behind origin")],
        [("c", "  ↩ "), ("d", "reviewer replied: approve schema, rename field to created_at")],
        "",
        [("h", "Blockers, ranked")],
        [("r", "  1 "), ("d", "Release window closes 16:00 today: needs green CI first")],
        [("y", "  2 "), ("d", "Your call: keep v1 endpoint or remove it")],
        [("m", "  3 Standing: rate-limit hardening (parked)")],
        "",
        [("b", "Anything you want to add to today's priorities before we start?")],
    ])
    terminal("goodnight", "claude · /goodnight · example output", [
        [("m", "> "), ("h", "/goodnight")],
        [("m", "I'm using the goodnight skill to wind down the session.")],
        [("g", "  ✓ "), ("d", "branch feature/export (not protected)")],
        [("g", "  ✓ "), ("d", "secret scan clean · no forbidden flags")],
        [("g", "  ✓ "), ("d", "npm test  "), ("m", "212 passed, exit 0")],
        "",
        [("h", "Committed")],
        [("p", "  a41c9e2 "), ("d", "feat: add CSV export endpoint")],
        [("p", "  7be0d13 "), ("d", "docs: export API usage")],
        [("g", "  pushed "), ("m", "origin/feature/export")],
        "",
        [("h", "Still open      "), ("m", "TODO in exporter.ts:88 (pagination)")],
        [("h", "Loose ends      "), ("m", "scratch/query.sql left untracked")],
        [("h", "Waiting on      "), ("m", "reviewer: field naming")],
        [("c", "Worklog         "), ("d", "worklog/2026-12-16.md written")],
    ])
    terminal("handover", "claude · /handover · RECEIVE example", [
        [("m", "> "), ("h", "did the reviewer reply?")],
        [("m", "I'm using the handover skill to pick up a handover.")],
        [("d", "Channel: 1 new message · Folder: handoffs/ (3 files)")],
        "",
        [("g", "Answered yours  "), ("d", "2026-12-15-schema-review.md")],
        [("m", "  · Q1 approve schema        → "), ("g", "approved")],
        [("m", "  · Q2 nullable created_at?  → "), ("y", "no, default now()")],
        "",
        [("y", "Asked you       "), ("d", "2026-12-16-load-test.md  "), ("y", "AWAITING CLAUDE")],
        [("m", "  · run the k6 script against staging and paste p95")],
        "",
        [("c", "Status updated  "), ("d", "schema-review → picked up 2026-12-16")],
        [("b", "Want me to start the load test? It needs your OK for staging.")],
    ])
    terminal("weekend-sprint", "tasks/2026-12-19-sprint-log.md · example", [
        [("h", "Mode: ON since Fri 18:04")],
        [("m", "baseline  "), ("g", "green  "), ("m", "branch main  tests 212  lint 0  tsc 0")],
        "",
        [("g", "done        "), ("d", "G1 CSV export pagination      "), ("b", "PR #41")],
        [("g", "done        "), ("d", "G2 retry on 429               "), ("b", "PR #42")],
        [("y", "in_progress "), ("d", "G3 audit-log viewer           "), ("m", "branch sprint/g3")],
        [("r", "blocked     "), ("d", "G4 prod DB index              "), ("m", "hard stop: specced only")],
        "",
        [("h", "Judgement log")],
        [("m", "  Sat 02:40 "), ("d", "Picked cursor pagination over offset (stable under inserts)")],
        [("m", "  Sat 11:15 "), ("d", "Usage limit hit; resumed 13:20, no work lost")],
        "",
        [("h", "Your actions (by Mon 09:00)")],
        [("c", "  [ ] "), ("d", "Merge PR #41 and #42 · [ ] approve G4 index plan")],
    ])
    terminal("security-architect-review", "claude · /security-architect-review · executive summary", [
        [("m", "> "), ("h", "/security-architect-review focus API and tenant isolation")],
        [("m", "Scope: repo @ 3f2a91c (clean) · static only · no live services")],
        "",
        [("h", "Top risks")],
        [("r", "  SAR-001 High    "), ("g", "confirmed  "), ("d", "Tenant ID taken from request body")],
        [("y", "  SAR-002 Medium  "), ("y", "probable   "), ("d", "No rate limit on /auth/token")],
        [("b", "  SAR-003 Low     "), ("g", "confirmed  "), ("d", "Verbose stack traces in prod config")],
        "",
        [("h", "Coverage       "), ("d", "ASVS V4 access control 14/19 assessed · 5 not assessed")],
        [("h", "Independence   "), ("d", "separate reviewer lanes used")],
        [("h", "Limits         "), ("m", "no runtime evidence · IaC not in repo")],
        "",
        [("c", "Next "), ("d", "Fix SAR-001 first; retest with /security-architect-review retest SAR-001")],
    ])
    terminal("model-router", "ControlDash band + subagent launch", [
        [("p", "[▱■] ROUTE: ON   "), ("m", "7D "), ("g", "■■■▱▱▱▱▱ 34%  "), ("m", "5H "), ("y", "■■■■■▱▱▱ 61%  "), ("d", "SUBS 4 [1O·2S·1H]")],
        "",
        [("m", "Agent(prompt: \"find every call to legacyAuth()\")")],
        [("c", "  → model: haiku   "), ("m", "low: search")],
        [("m", "Agent(prompt: \"add unit tests for the exporter\")")],
        [("b", "  → model: sonnet  "), ("m", "mid: tests")],
        [("m", "Agent(prompt: \"trace why sessions leak across tenants\")")],
        [("p", "  → model: opus    "), ("m", "high: root cause, security")],
        "",
        [("r", "  haiku failed twice on \"rename symbols\" → relaunched as sonnet")],
    ])

    day_map(); side_effects(); brief_anatomy(); rails(); handover_file()
    sprint_timeline(); router_tiers(); sar_status(); gallery()


if __name__ == "__main__":
    main()
