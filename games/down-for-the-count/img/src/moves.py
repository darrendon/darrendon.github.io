"""The ten move illustrations in the flat, minimal style. Each returns SVG content for a 600 x 600 box; the mat is at
y = GY. The wrestlers are drawn by flat.py on the skeleton and pose system in anime.py."""
import math
from anime import *
from flat import character, NAVY

GY = 540
S = 1.6
NAMES = {1: 'CHOP', 2: 'DROPKICK', 3: 'CLOTHESLINE', 4: 'SUPLEX', 5: 'BODY SLAM', 6: 'SPEAR',
         7: 'SUPERKICK', 8: 'MOONSAULT', 9: 'FLYING ELBOW', 10: 'FROG SPLASH'}
SFX = {1: 'SMACK!', 2: 'WHAM!', 3: 'WHUMP!', 4: 'WHOOSH!', 5: 'THUD!', 6: 'BAM!', 7: 'KRAK!', 8: 'SWOOSH!',
       9: 'CRACK!', 10: 'SPLAT!'}
RANK = {1: '#13C2B0', 2: '#FF7A1A', 3: '#FFCE1A', 4: '#3CC75A', 5: '#2F7BFF', 6: '#8C4BFF', 7: '#F0303A', 8: '#FF3D9A',
        9: '#1EC8F0', 10: '#FFB800'}

def ring():
    """Three pale ropes behind the action and the mat line."""
    return (''.join(f'<path d="M-60 {y} L660 {y}" stroke="#FFFFFF" stroke-opacity=".55" stroke-width="6" stroke-linecap="round"/>' for y in (250, 320, 390))
            + f'<path d="M-60 {GY + 2} L660 {GY + 2}" stroke="{NAVY}" stroke-width="5" stroke-linecap="round"/>')

def shadow(cx, w, op=0.12):
    return f'<ellipse cx="{f(cx)}" cy="{GY + 3}" rx="{f(w)}" ry="{f(w * 0.08)}" fill="{NAVY}" opacity="{op}"/>'

def world(name, pose, key):
    return to_world(pose, skeleton(name, pose)[key])

def body_point(name, pose, across, along):
    """A point on the torso: 'across' toward the chest (in torso widths), 'along' up from the hip (in torso lengths)."""
    c = CAST[name]; J = skeleton(name, pose); t = pose.get('t', 0)
    p = add(J['hip'], vec(90 - t, c['tw'] * across)); p = add(p, vec(180 - t, c['tl'] * along))
    return to_world(pose, p)

def move_to(name, pose, key_or_point, target):
    """Shift a pose so a joint (or a body point given as (across, along)) lands on target."""
    p = world(name, pose, key_or_point) if isinstance(key_or_point, str) else body_point(name, pose, *key_or_point)
    pose['x'] += target[0] - p[0]; pose['y'] += target[1] - p[1]
    return pose

def lying(name, cx, head='left', expr='dizzy', lift=0, arms=None, legs=None, hd=28):
    """Flat on the back on the mat. head='left' puts the head toward the left of the picture."""
    c = CAST[name]
    p = dict(x=cx, y=0, face=1 if head == 'left' else -1, scale=S, t=-90, hd=hd, expr=expr, look=(1, -0.6),
             arms=arms or {'n': (120, 150), 'f': (70, 95)}, legs=legs or {'n': (86, 92), 'f': (96, 100)})
    p['y'] = GY - (c['tw'] * 0.44 + 4) * S - lift
    return p

def stars_ring(cx, cy, r=34, n=3):
    """Three little dots circling a dazed head."""
    return ''.join(f'<circle cx="{f(cx + math.cos(math.radians(i * 120 + 20)) * r)}" cy="{f(cy + math.sin(math.radians(i * 120 + 20)) * r * 0.3)}" r="5" fill="{NAVY}"/>' for i in range(3))

def arc_trail(cx, cy, r, a0, a1, w=10, color=None):
    """A dotted path behind a swing or a flip, angles in degrees (0 = right, 90 = down)."""
    p0 = (cx + math.cos(math.radians(a0)) * r, cy + math.sin(math.radians(a0)) * r)
    p1 = (cx + math.cos(math.radians(a1)) * r, cy + math.sin(math.radians(a1)) * r)
    return (f'<path d="M{f(p0[0])} {f(p0[1])} A{r} {r} 0 {1 if abs(a1 - a0) > 180 else 0} {1 if a1 > a0 else 0} {f(p1[0])} {f(p1[1])}" '
            f'fill="none" stroke="{NAVY}" stroke-width="3.5" stroke-dasharray="2 11" stroke-linecap="round" opacity=".55"/>')

def impact(cx, cy, r, color=None, n=10, rot=0):
    """A small ring of short strokes where the hit lands."""
    return ''.join(f'<path d="M{f(cx + math.cos(math.radians(rot + i * 45)) * r * 0.45)} {f(cy + math.sin(math.radians(rot + i * 45)) * r * 0.45)} '
                   f'L{f(cx + math.cos(math.radians(rot + i * 45)) * r)} {f(cy + math.sin(math.radians(rot + i * 45)) * r)}" '
                   f'stroke="{NAVY}" stroke-width="4" stroke-linecap="round"/>' for i in range(8))

_lines = action_lines
def action_lines(x0, y0, x1, y1, n=9, spread=60, color=None, seed=5, w=4):
    """A few thin speed strokes."""
    return _lines(x0, y0, x1, y1, n=min(n, 4), spread=spread * 0.6, color=NAVY, seed=seed, w=3)

def mat_lines(cx, w=170): return ''
def sound(n, *a, **k): return ''     # the flat style has no lettered sound effects
def focus(cx, cy, n=0, seed=0): return ''

def move(n):
    out = []
    if n == 1:  # CHOP: Big Moe lays an open-hand chop across Rocket's chest
        A = dict(x=200, y=0, face=1, scale=S, t=12, expr='fierce', look=(1, 0), hands={'n': 'open'},
                 arms={'n': (64, 96), 'f': (-70, -20)}, legs={'n': (26, -2), 'f': (-22, -6)})
        stand_on('moe', A, GY)
        hx, hy = world('moe', A, 'han')
        V = dict(x=0, y=0, face=-1, scale=S, t=-18, hd=8, expr='ouch', look=(-1, 0),
                 arms={'n': (-120, -150), 'f': (-160, -130)}, legs={'n': (24, 4), 'f': (-24, -4)})
        stand_on('rocket', V, GY); V['x'] = 0
        cx, cy = body_point('rocket', V, 0.5, 0.62); V['x'] = hx + 26 - cx
        out += [focus(hx + 22, hy), ring(), shadow(A['x'] + 10, 80), shadow(V['x'], 64),
                character('rocket', V), character('moe', A),
                arc_trail(hx - 40, hy - 50, 70, -80, 20, w=7),
                impact(hx + 22, hy + 4, 40, '#FFF2A8', n=11, rot=8), sound(1)]
    elif n == 2:  # DROPKICK: the Duchess flies in feet first at Hal
        V = dict(x=425, y=0, face=-1, scale=S, t=-22, hd=10, expr='ouch', look=(-1, 0),
                 arms={'n': (-95, -70), 'f': (-165, -140)}, legs={'n': (28, 5), 'f': (-22, -5)})
        stand_on('hal', V, GY)
        cx, cy = body_point('hal', V, 0.5, 0.7)
        A = dict(x=0, y=0, face=1, scale=S, t=-78, hd=48, expr='fierce', look=(1, 0.3),
                 arms={'n': (-25, 15), 'f': (165, 195)}, legs={'n': (88, 92), 'f': (100, 96)})
        fx, fy = world('duchess', A, 'ftn')
        A['x'] = cx - fx - 12 * S; A['y'] = cy - fy - 4
        hx, hy = world('duchess', A, 'hip')
        out += [focus(cx, cy), ring(), shadow(hx, 70, 0.12), shadow(V['x'], 64),
                action_lines(hx - 260, hy + 6, hx - 90, hy + 4, n=6, spread=110, color='#FFFFFF', w=6),
                character('hal', V), character('duchess', A),
                impact(cx - 2, cy - 2, 40, '#FFF2A8', n=11, rot=8), sound(2)]
    elif n == 3:  # CLOTHESLINE: Hal runs an arm through the Duchess, who flips over it
        A = dict(x=175, y=0, face=1, scale=S, t=22, expr='fierce', look=(1, 0),
                 arms={'n': (82, 86), 'f': (-55, -15)}, legs={'n': (40, -10), 'f': (-40, -75)})
        stand_on('hal', A, GY)
        ex, ey = world('hal', A, 'han')
        V = dict(x=0, y=0, face=1, scale=S, t=-74, hd=34, expr='shock', look=(-1, -1),
                 arms={'n': (170, 205), 'f': (-150, -125)}, legs={'n': (128, 136), 'f': (112, 120)})
        move_to('duchess', V, 'neck', (ex + 24, ey + 8))
        out += [focus(ex, ey), ring(), shadow(A['x'], 80), shadow(V['x'], 90, 0.14),
                action_lines(A['x'] - 230, ey - 40, A['x'] - 80, ey - 30, n=5, spread=120, color='#FFFFFF', w=6),
                character('duchess', V), character('hal', A),
                impact(ex + 16, ey - 6, 26, '#FFF2A8', n=10), sound(3)]
    elif n == 4:  # SUPLEX: Big Moe holds Rocket upside down straight above his head
        s4 = S * 0.72
        A = dict(x=360, y=0, face=1, scale=s4 * 1.15, t=-38, hd=24, expr='fierce', look=(-0.5, -1), arm_behind_head=True,
                 arms={'n': (-128, -140), 'f': (-120, -134)}, legs={'n': (26, 0), 'f': (-6, -4)})
        stand_on('moe', A, GY)
        hx, hy = world('moe', A, 'han')
        V = dict(x=0, y=0, face=1, scale=s4 * 1.15, t=225, hd=-50, expr='shock', look=(0, 1),
                 arms={'n': (-40, -20), 'f': (-65, -45)}, legs={'n': (150, 150), 'f': (136, 140)})
        move_to('rocket', V, 'hip', (hx - 6, hy - 6))
        out += [focus(330, 300), ring(), shadow(A['x'], 70),
                arc_trail(A['x'] - 10, 300, 210, 200, 250, w=8), arc_trail(A['x'] + 10, 300, 210, -70, -20, w=8),
                character('moe', A), character('rocket', V), sound(4, y=96)]
    elif n == 5:  # BODY SLAM: Hal drives the Duchess flat onto the mat
        V = lying('duchess', 250, head='left', expr='ouch', lift=6, arms={'n': (150, 170), 'f': (120, 150)}, legs={'n': (80, 76), 'f': (100, 104)})
        A = dict(x=375, y=0, face=-1, scale=S, t=50, hd=-14, expr='fierce', look=(-1, 1),
                 arms={'n': (25, 5), 'f': (50, 20)}, legs={'n': (32, -6), 'f': (-20, -4)})
        stand_on('hal', A, GY)
        out += [focus(260, GY - 40), ring(), shadow(A['x'], 70), mat_lines(250, 260),
                character('duchess', V), character('hal', A),
                sound(5)]
    elif n == 6:  # SPEAR: Rocket drives a shoulder through Big Moe's middle
        V = dict(x=430, y=0, face=-1, scale=S, t=22, hd=-30, expr='ouch', look=(-1, 0),
                 arms={'n': (-75, -105), 'f': (-160, -130)}, legs={'n': (40, 18), 'f': (-14, 8)})
        stand_on('moe', V, GY); V['y'] -= 14
        cx, cy = body_point('moe', V, 0.45, 0.08)
        A = dict(x=0, y=0, face=1, scale=S, t=72, hd=-12, expr='fierce', look=(1, 0),
                 arms={'n': (110, 150), 'f': (70, 120)}, legs={'n': (-55, -80), 'f': (25, -30)})
        stand_on('rocket', A, GY)
        sx, sy = world('rocket', A, 'shn'); A['x'] += cx - sx - 18; A['y'] += cy - sy
        stand_on('rocket', A, GY); A['y'] = min(A['y'], GY)  # keep the back foot planted
        out += [focus(cx, cy), ring(), shadow(A['x'], 90), shadow(V['x'], 80),
                action_lines(A['x'] - 260, cy, A['x'] - 100, cy, n=6, spread=110, color='#FFFFFF', w=6),
                character('moe', V), character('rocket', A),
                impact(cx - 4, cy - 10, 30, '#FFF2A8', n=10), sound(6, size=104)]
    elif n == 7:  # SUPERKICK: the Duchess snaps a boot up under Hal's chin
        A = dict(x=205, y=0, face=1, scale=S, t=-34, hd=20, expr='fierce', look=(1, -0.5),
                 arms={'n': (-70, -110), 'f': (-130, -160)}, legs={'n': (128, 122), 'f': (-12, 0)})
        stand_on('duchess', A, GY)
        A['y'] = GY - (skeleton('duchess', A)['ftf'][1] + 13 * CAST['duchess']['k']) * S
        fx, fy = world('duchess', A, 'ftn')
        V = dict(x=0, y=0, face=-1, scale=S, t=-30, hd=-26, expr='dizzy', look=(0, -1),
                 arms={'n': (-50, -20), 'f': (-150, -120)}, legs={'n': (26, 6), 'f': (-28, -4)})
        stand_on('hal', V, GY); V['x'] = 0
        hx, hy = world('hal', V, 'head'); V['x'] = fx + 40 * S - hx
        out += [focus(fx + 22, fy - 16), ring(), shadow(A['x'], 70), shadow(V['x'], 70),
                arc_trail(A['x'], A['y'] - 10, 150, 60, -40, w=8),
                character('hal', V), character('duchess', A),
                impact(fx + 24, fy - 18, 36, '#FFF2A8', n=10, rot=12), sound(7, y=112)]
        hhx, hhy = world('hal', V, 'head')
        out.append(stars_ring(hhx + 10, hhy - CAST['hal']['R'] * S * 1.6))
    elif n == 8:  # MOONSAULT: Rocket backflips through the air onto Big Moe
        V = lying('moe', 395, head='left', expr='dizzy')
        A = dict(x=0, y=0, face=-1, scale=S * 0.9, t=262, hd=40, expr='fierce', look=(0, 1),
                 arms={'n': (-60, -72), 'f': (-78, -92)}, legs={'n': (112, 96), 'f': (122, 110)})
        move_to('rocket', A, 'hip', (215, 205))
        arc = (f'<path d="M40 330 C80 70 330 40 392 372" fill="none" stroke="{NAVY}" stroke-width="3.5" stroke-dasharray="2 11" stroke-linecap="round" opacity=".55"/>'
               f'<path d="M380 350 L392 374 L404 350" fill="none" stroke="{NAVY}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>')
        hx, hy = world('moe', V, 'head')
        out += [ring(), shadow(395, 120), arc, character('moe', V), character('rocket', A), stars_ring(hx, hy - 46, 28)]
    elif n == 9:  # FLYING ELBOW: Hal drops an elbow from above onto the Duchess
        V = lying('duchess', 320, head='right', expr='shock', arms={'n': (130, 160), 'f': (100, 130)})
        A = dict(x=0, y=0, face=1, scale=S, t=95, hd=-70, expr='fierce', look=(1, 1),
                 arms={'n': (4, 175), 'f': (60, 120)}, legs={'n': (-100, -92), 'f': (-85, -70)})
        cx, cy = body_point('duchess', V, 0.5, 0.65)
        move_to('hal', A, 'eln', (cx, cy - 46))
        ex, ey = world('hal', A, 'eln')
        out += [focus(ex, ey + 20), ring(), shadow(cx, 140),
                action_lines(ex - 40, ey - 230, ex - 10, ey - 70, n=5, spread=150, color='#FFFFFF', w=6),
                character('duchess', V), character('hal', A),
                impact(ex, ey + 22, 30, '#FFF2A8', n=10), sound(9, y=108)]
    elif n == 10:  # FROG SPLASH: Big Moe spreads out in mid-air over Hal
        V = lying('hal', 300, head='left', expr='shock', arms={'n': (130, 160), 'f': (100, 130)})
        A = dict(x=300, y=255, face=1, scale=S * 0.92, t=92, hd=-62, expr='grin', look=(0, 1),
                 arms={'n': (45, 80), 'f': (20, 60)}, legs={'n': (-55, -110), 'f': (-118, -72)})
        out += [focus(300, 330), ring(), shadow(300, 150, 0.28),
                action_lines(220, 120, 240, 200, n=5, spread=220, color='#FFFFFF', w=6),
                character('hal', V), character('moe', A), sound(10, y=104)]
    return ''.join(out)

def svg(n, bg=None):
    rect = f'<rect width="600" height="600" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="1200" height="1200">{rect}'
            f'<clipPath id="stage"><rect x="-200" y="-200" width="1000" height="{GY + 214}"/></clipPath><g clip-path="url(#stage)">{move(n)}</g></svg>')
