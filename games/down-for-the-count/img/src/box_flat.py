"""Down for the Count box and card back, in the flat, minimal style of the cards.
Box front: royal blue, fight-poster title (tall condensed type leaning forward, a big yellow COUNT), the count as three
discs in bronze, silver and gold, and a championship belt. Card back: a small version of the box, upright.
   python3 box_flat.py           previews into out/box_flat.png, out/back_flat.png and out/box_side.png
   python3 box_flat.py install   writes img/box-front.webp (+ -240/-480), img/card-back.webp (+ -240), img/play/back.webp
                                 and the 3D textures tex/box-top.jpg, box-side.jpg, box-end.jpg, back.jpg;
                                 then re-shoot the stills"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cards as C
from PIL import Image
OUT = HERE + '/out'; os.makedirs(OUT, exist_ok=True)
SITE = os.path.abspath(os.path.join(HERE, '..', '..'))
BW, BH = 1200, 1500
BLUE, NAVY, SHADOW = '#2F6BFF', '#23264A', '#1C1A3A'
YELLOW = '#FFCE1A'
GOLD, GOLD_D, GOLD_L = '#FFC23C', '#E09A12', '#FFE08A'
ANTON = 'font-family="Anton"'
F7 = 'font-family="Inter Display" font-weight="700"'
DISCS = (('1', '#E3874A', '#FFFFFF'), ('2', '#DDE2EC', SHADOW), ('3', '#FFC23C', SHADOW))   # bronze, silver, gold: the count climbs to the belt

def star(cx, cy, r, col, ri=0.45, rot=-90):
    pts = ' '.join(f'{cx + math.cos(math.radians(rot + i * 36)) * (r if i % 2 == 0 else r * ri):.1f},'
                   f'{cy + math.sin(math.radians(rot + i * 36)) * (r if i % 2 == 0 else r * ri):.1f}' for i in range(10))
    return f'<polygon points="{pts}" fill="{col}"/>'

def shield(cx, cy, s=1.0):
    """The belt's centre plate: a gold shield with a white star, a red jewel and four small gems."""
    def path(k):
        k *= s
        return (f'M{cx} {cy - 190*k} L{cx + 150*k} {cy - 140*k} Q{cx + 230*k} {cy - 40*k} {cx + 200*k} {cy + 70*k} '
                f'Q{cx + 120*k} {cy + 175*k} {cx} {cy + 200*k} Q{cx - 120*k} {cy + 175*k} {cx - 200*k} {cy + 70*k} '
                f'Q{cx - 230*k} {cy - 40*k} {cx - 150*k} {cy - 140*k} Z')
    o = [f'<path d="{path(1)}" fill="{GOLD_D}"/><path d="{path(0.88)}" fill="{GOLD}"/><path d="{path(0.66)}" fill="{GOLD_L}"/>',
         star(cx, cy + 20 * s, 96 * s, GOLD_D) + star(cx, cy + 20 * s, 70 * s, '#FFFFFF', ri=0.42),
         f'<circle cx="{cx}" cy="{cy - 150*s}" r="{26*s}" fill="#E8303F"/><circle cx="{cx - 8*s}" cy="{cy - 158*s}" r="{8*s}" fill="#FFFFFF" opacity=".7"/>']
    for sx in (-1, 1):
        o.append(f'<circle cx="{cx + sx*160*s}" cy="{cy + 30*s}" r="{16*s}" fill="#2FB45A"/><circle cx="{cx + sx*110*s}" cy="{cy + 140*s}" r="{13*s}" fill="#FF3D9A"/>')
    return ''.join(o)

def belt(cx, cy, w=980):
    h, sag = 120, 46; x0, x1 = cx - w / 2, cx + w / 2
    o = [f'<path d="M{x0} {cy - h/2} Q{cx} {cy - h/2 + sag} {x1} {cy - h/2} L{x1} {cy + h/2} Q{cx} {cy + h/2 + sag} {x0} {cy + h/2} Z" fill="{SHADOW}"/>']
    for yy in (cy - h / 2 + 14, cy + h / 2 - 14):
        o.append(f'<path d="M{x0 + 10} {yy} Q{cx} {yy + sag} {x1 - 10} {yy}" fill="none" stroke="{GOLD}" stroke-width="4" stroke-dasharray="10 10"/>')
    for dx in (-330, -200, 200, 330):
        t = dx / (w / 2); y = cy + sag * (1 - t * t) * 0.5
        sz = 112 if abs(dx) == 200 else 84
        o.append(f'<rect x="{cx + dx - sz/2}" y="{y - sz*0.62}" width="{sz}" height="{sz*1.24}" rx="18" fill="{GOLD_D}"/>'
                 f'<rect x="{cx + dx - sz/2 + 10}" y="{y - sz*0.62 + 10}" width="{sz - 20}" height="{sz*1.24 - 20}" rx="12" fill="{GOLD}"/>'
                 + star(cx + dx, y, sz * 0.26, GOLD_D))
    o.append(shield(cx, cy + sag * 0.5))
    return ''.join(o)

def hard(text, x, y, size, fill, off=10, extra=''):
    """Flat lettering with a hard offset shadow, no outline."""
    return (f'<text x="{x + off}" y="{y + off}" {ANTON} font-size="{size}" fill="{SHADOW}" text-anchor="middle" {extra}>{text}</text>'
            f'<text x="{x}" y="{y}" {ANTON} font-size="{size}" fill="{fill}" text-anchor="middle" {extra}>{text}</text>')

def title(cy):
    """DOWN FOR THE / COUNT, leaning forward like a fight poster. cy is the baseline of COUNT."""
    return (f'<g transform="translate({600 + 0.14 * (cy - 115):.1f} 0) skewX(-8) translate(-600 0)">'
            + hard('DOWN FOR THE', 600, cy - 230, 120, '#FFFFFF', off=8, extra='letter-spacing="4"')
            + hard('COUNT', 600, cy, 260, YELLOW, off=12, extra='letter-spacing="10"') + '</g>')

def discs(y, xs=(260, 600, 940), r=150, size=230):
    return ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
                   f'<text x="{x}" y="{y + size * 0.36}" {ANTON} font-size="{size}" fill="{t}" text-anchor="middle">{n}</text>'
                   for x, (n, c, t) in zip(xs, DISCS))

def box_front():
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {BW} {BH}" width="{BW}" height="{BH}">'
           f'<rect width="{BW}" height="{BH}" fill="{BLUE}"/>' + title(400) + discs(680) + belt(600, 1120)
           + f'<text x="{BW/2}" y="1440" {F7} font-size="30" fill="#FFFFFF" opacity=".9" text-anchor="middle" letter-spacing="4">'
             f'A WRESTLING CARD GAME  ·  2–5 PLAYERS  ·  BY DARREN DON</text></svg>')
    return C.svg_png(svg, 'boxflat', BW)

def name_line(x, y, size, off):
    """DOWN FOR THE COUNT on one line: white with a yellow COUNT and a hard shadow."""
    return (f'<text x="{x + off}" y="{y + off}" {ANTON} font-size="{size}" fill="{SHADOW}" text-anchor="middle" letter-spacing="3">DOWN FOR THE COUNT</text>'
            f'<text x="{x}" y="{y}" {ANTON} font-size="{size}" fill="#FFFFFF" text-anchor="middle" letter-spacing="3">DOWN FOR THE <tspan fill="{YELLOW}">COUNT</tspan></text>')

def box_side(w, h, byline):
    size = round(w * 0.088)                            # leaves a margin at both ends on the 800 and 1000 px strips
    y = h / 2 + size * 0.36 - (14 if byline else 0)
    name = f'<g transform="translate({0.14 * y:.1f} 0) skewX(-8)">{name_line(w / 2, y, size, 5)}</g>'
    by = f'<text x="{w/2}" y="{h - 26}" {F7} font-size="22" fill="#FFFFFF" opacity=".85" text-anchor="middle" letter-spacing="4">BY DARREN DON</text>' if byline else ''
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}"><rect width="{w}" height="{h}" fill="{BLUE}"/>{name}{by}</svg>'
    return C.svg_png(svg, f'side{w}', w).convert('RGB')

def card_back():
    """A small version of the box: the poster title, the 1-2-3 discs and the belt, all upright."""
    W, H = 750, 1050
    head = (f'<g transform="translate({0.14 * 300:.1f} 0) skewX(-8)">' + hard('DOWN FOR THE', W / 2, 190, 66, '#FFFFFF', off=5, extra='letter-spacing="2"')
            + hard('COUNT', W / 2, 330, 150, YELLOW, off=8, extra='letter-spacing="6"') + '</g>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
           f'<rect width="{W}" height="{H}" rx="38" fill="{BLUE}"/>'
           f'<rect x="30" y="30" width="{W-60}" height="{H-60}" rx="24" fill="none" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="6"/>'
           + head + discs(520, xs=(170, 375, 580), r=88, size=132)
           + f'<g transform="translate({W/2} 790) scale(0.54) translate(-600 -800)">{belt(600, 800)}</g>'
           + '</svg>')
    return C.svg_png(svg, 'backflat', W)

def install():
    bx = box_front().convert('RGB')
    for w in (600, 480, 240):
        bx.resize((w, int(w * 1.25)), Image.LANCZOS).save(f'{SITE}/img/box-front{"" if w == 600 else f"-{w}"}.webp', quality=90)
    bx.resize((1000, 1250), Image.LANCZOS).save(f'{HERE}/tex/box-top.jpg', quality=92)
    box_side(1000, 250, True).save(f'{HERE}/tex/box-side.jpg', quality=92)
    box_side(800, 250, False).save(f'{HERE}/tex/box-end.jpg', quality=92)
    bk = card_back()
    bk.save(f'{OUT}/back.png')
    bk.resize((500, 700), Image.LANCZOS).save(f'{SITE}/img/card-back.webp', quality=88)
    bk.resize((240, 336), Image.LANCZOS).save(f'{SITE}/img/card-back-240.webp', quality=88)
    bk.resize((240, 336), Image.LANCZOS).save(f'{SITE}/img/play/back.webp', quality=90)
    flat = Image.new('RGB', bk.size, (47, 107, 255)); flat.paste(bk, (0, 0), bk); flat.save(f'{HERE}/tex/back.jpg', quality=92)

if __name__ == '__main__':
    if 'install' in sys.argv: install(); print('installed')
    else:
        box_front().save(f'{OUT}/box_flat.png'); card_back().save(f'{OUT}/back_flat.png'); box_side(1000, 250, True).save(f'{OUT}/box_side.png')
