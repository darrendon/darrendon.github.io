"""Down for the Count box in the flat, minimal style of the cards: white box, the cast on a big blue disc
(Big Moe wins, Hal is down, the ref counts three, the Duchess and Rocket cheer from behind the ropes), plain navy type.
   python3 box_flat.py           preview into out/box_flat.png
   python3 box_flat.py install   writes img/box-front.webp (+ -240/-480) and the 3D box textures tex/box-top.jpg,
                                 box-side.jpg, box-end.jpg; then re-shoot the stills"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cards as C, moves as M
from anime import skeleton, to_world, stand_on, CAST
from flat import character, NAVY
from PIL import Image
OUT = HERE + '/out'; os.makedirs(OUT, exist_ok=True)
SITE = os.path.abspath(os.path.join(HERE, '..', '..'))
BW, BH = 1200, 1500
BLUE = '#2F6BFF'
FONT = 'font-family="Inter Display" font-weight="900"'

def scene():
    gy = 1040
    # the Duchess cheering, Big Moe with both fists up, Hal flat out, the ref counting, Rocket flying in off the top
    duch = dict(x=225, y=0, face=1, scale=1.6, t=4, expr='grin', look=(1, -0.5),
                arms={'n': (115, 150), 'f': (-130, -158)}, legs={'n': (8, 0), 'f': (-8, 0)})
    moe = dict(x=400, y=0, face=1, scale=1.85, t=-4, expr='grin', look=(1, -0.6), arm_behind_head=True,
               arms={'n': (128, 152), 'f': (-128, -152)}, legs={'n': (14, 0), 'f': (-14, 0)})
    ref = dict(x=965, y=0, face=-1, scale=1.7, t=30, hd=-12, expr='shock', look=(-1, 1), hands={'n': 'open'},
               arms={'n': (52, 30), 'f': (-30, -10)}, legs={'n': (36, -8), 'f': (-28, 0)})
    for nm, p in (('duchess', duch), ('moe', moe), ('ref', ref)): stand_on(nm, p, gy)
    hal = dict(x=790, y=gy - (CAST['hal']['tw'] * 0.44 + 4) * 1.85, face=1, scale=1.85, t=-90, hd=28, expr='dizzy', look=(1, -0.6),
               arms={'n': (120, 150), 'f': (70, 95)}, legs={'n': (86, 92), 'f': (96, 100)})
    rock = dict(x=830, y=470, face=-1, scale=1.45, t=96, hd=-62, expr='fierce', look=(-1, 1),
                arms={'n': (60, 85), 'f': (30, 70)}, legs={'n': (-60, -110), 'f': (-115, -75)})
    hx, hy = to_world(hal, skeleton('hal', hal)['head'])
    dots = ''.join(f'<circle cx="{hx + dx}" cy="{hy - 84 + dy}" r="8" fill="{NAVY}"/>' for dx, dy in ((-42, 6), (0, -8), (42, 6)))
    ropes = ''.join(f'<path d="M80 {y} L1120 {y}" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="12" stroke-linecap="round"/>' for y in (600, 720, 840))
    speed = ''.join(f'<path d="M{x0} {y0} L{x0 + 70} {y0 - 40}" stroke="{NAVY}" stroke-width="5" stroke-linecap="round" opacity=".6"/>' for x0, y0 in ((1010, 420), (1030, 470), (1000, 520)))
    return (ropes + f'<path d="M80 {gy + 3} L1120 {gy + 3}" stroke="{NAVY}" stroke-width="8" stroke-linecap="round"/>'
            f'<ellipse cx="770" cy="{gy + 5}" rx="300" ry="18" fill="{NAVY}" opacity=".15"/>'
            + character('duchess', duch) + character('hal', hal) + character('moe', moe) + character('ref', ref)
            + speed + character('rocket', rock) + dots)

def box_front():
    cx, cy, r = BW / 2, 790, 470
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {BW} {BH}" width="{BW}" height="{BH}">
<rect width="{BW}" height="{BH}" fill="#FFFFFF"/>
<rect x="26" y="26" width="{BW-52}" height="{BH-52}" rx="30" fill="none" stroke="{BLUE}" stroke-width="12"/>
<text x="{BW/2}" y="186" {FONT} font-size="132" fill="{NAVY}" text-anchor="middle" letter-spacing="2">DOWN FOR</text>
<text x="{BW/2}" y="318" {FONT} font-size="132" fill="{NAVY}" text-anchor="middle" letter-spacing="2">THE COUNT</text>
<clipPath id="disc"><rect x="0" y="0" width="{BW}" height="{cy + 250}"/></clipPath>
<circle cx="{cx}" cy="{cy}" r="{r}" fill="{BLUE}"/>
<g clip-path="url(#disc)">{scene()}</g>
<text x="{BW/2}" y="1356" {FONT} font-size="52" fill="{NAVY}" text-anchor="middle" letter-spacing="6">A WRESTLING CARD GAME</text>
<text x="{BW/2}" y="1416" font-family="Inter Display" font-weight="700" font-size="34" fill="{NAVY}" opacity=".7" text-anchor="middle" letter-spacing="4">2–5 PLAYERS  ·  15 MINUTES  ·  BY DARREN DON</text>
</svg>'''
    return C.svg_png(svg, 'boxflat', BW)

def box_side(w, h, byline):
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">
<rect width="{w}" height="{h}" fill="#FFFFFF"/><rect y="{h - 30}" width="{w}" height="30" fill="{BLUE}"/>
<text x="{w/2}" y="{h/2 + (8 if byline else 22)}" {FONT} font-size="{64 if byline else 60}" fill="{NAVY}" text-anchor="middle" letter-spacing="3">DOWN FOR THE COUNT</text>
{f'<text x="{w/2}" y="{h/2 + 56}" font-family="Inter Display" font-weight="700" font-size="26" fill="{NAVY}" opacity=".7" text-anchor="middle" letter-spacing="4">BY DARREN DON</text>' if byline else ''}
</svg>'''
    return C.svg_png(svg, f'side{w}', w).convert('RGB')

def install():
    bx = box_front()
    for w in (600, 480, 240):
        bx.convert('RGB').resize((w, int(w * 1.25)), Image.LANCZOS).save(f'{SITE}/img/box-front{"" if w == 600 else f"-{w}"}.webp', quality=90)
    bx.convert('RGB').resize((1000, 1250), Image.LANCZOS).save(f'{HERE}/tex/box-top.jpg', quality=92)
    box_side(1000, 250, True).save(f'{HERE}/tex/box-side.jpg', quality=92)
    box_side(800, 250, False).save(f'{HERE}/tex/box-end.jpg', quality=92)

if __name__ == '__main__':
    if 'install' in sys.argv: install(); print('installed')
    else: box_front().save(f'{OUT}/box_flat.png'); box_side(1000, 250, True).save(f'{OUT}/box_side.png')
