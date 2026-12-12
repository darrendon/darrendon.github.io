"""Down for the Count — anime-style cast. Chibi proportions, jointed limbs, big glossy eyes, anime hair.

Poses are given in the character's own right-facing frame:
  pose = dict(x, y = world position of the hip centre, face=+1 right / -1 left, scale,
              t = torso lean in degrees (0 upright, + leans forward), hd = extra head tilt,
              arms={'n': (upper, lower), 'f': (upper, lower)}, legs={'n': (thigh, shin), 'f': (thigh, shin)},
              expr, look=(dx, dy))
Limb angles are directions in the right-facing frame: 0 points straight down, 90 points forward (the way the
character faces), 180 straight up, -90 straight back. 'n' is the near limb (drawn in front), 'f' the far one.
Two finishes from the same drawing: style='color' (cel-shaded anime colour) or style='ink' (black-and-white manga
with screentone)."""
import math

INK = '#1A1426'

CAST = {
    'rocket':  dict(skin='#F3C9A2', hair='#283166', hair_hi='#5A6BD0', eye='#E2412F', suit='#FF8A1F', trim='#2F6BFF',
                    boots='#2F6BFF', style='spiky', R=42, tw=58, tl=58, k=1.0),
    'duchess': dict(skin='#FCE3D3', hair='#B9A6FF', hair_hi='#E4DBFF', eye='#7B4BFF', suit='#8C5BFF', trim='#FFC93C',
                    boots='#FFC93C', style='ponytail', R=41, tw=50, tl=56, k=0.95),
    'hal':     dict(skin='#A86C47', hair='#2FBF5A', hair_hi='#8CF0A5', eye='#24A14A', suit='#22233A', trim='#2FBF5A',
                    boots='#22233A', style='mohawk', R=42, tw=62, tl=60, k=1.02),
    'moe':     dict(skin='#EDB98F', hair='#1E1E2A', hair_hi='#4A4A66', eye='#2F7BFF', suit='#2F7BFF', trim='#E8303F',
                    boots='#E8303F', style='buzz', R=45, tw=86, tl=66, k=1.22),
    'ref':     dict(skin='#F1C7A0', hair='#3A2A22', hair_hi='#6B5446', eye='#3A2A22', suit='#FFFFFF', trim='#1A1426',
                    boots='#1A1426', style='ref', R=42, tw=54, tl=56, k=1.0),
}

def f(v): return f'{v:.1f}'

def mix(a, b, t):
    a = a.lstrip('#'); b = b.lstrip('#')
    ca = [int(a[i:i + 2], 16) for i in (0, 2, 4)]; cb = [int(b[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join(f'{int(x * (1 - t) + y * t):02X}' for x, y in zip(ca, cb))
def shade(c, t=0.28): return mix(c, '#2A1A3A', t)
def tint(c, t=0.35): return mix(c, '#FFFFFF', t)

def vec(a, L):  # direction a (0 = down, 90 = forward) of length L
    r = math.radians(a); return (math.sin(r) * L, math.cos(r) * L)

def add(p, v): return (p[0] + v[0], p[1] + v[1])

# ---------------------------------------------------------------- shapes
def capsule(p0, p1, r0, r1):
    if math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.01: p1 = (p0[0], p0[1] + 0.01)
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    a = math.degrees(math.atan2(dy, dx))
    return (f'M{f(p0[0] + nx * r0)} {f(p0[1] + ny * r0)} L{f(p1[0] + nx * r1)} {f(p1[1] + ny * r1)} '
            f'A{f(r1)} {f(r1)} 0 0 0 {f(p1[0] - nx * r1)} {f(p1[1] - ny * r1)} L{f(p0[0] - nx * r0)} {f(p0[1] - ny * r0)} '
            f'A{f(r0)} {f(r0)} 0 0 0 {f(p0[0] + nx * r0)} {f(p0[1] + ny * r0)} Z')

def lum(c):
    if not c.startswith('#'): return 0.5
    c = c.lstrip('#'); r, g, b = (int(c[k:k + 2], 16) / 255 for k in (0, 2, 4))
    return 0.3 * r + 0.59 * g + 0.11 * b

class Pal:
    """Colour mapping. In ink style every fill becomes white, black or a screentone pattern, by role and by how light
    the colour is, so light hair stays white, dark skin gets a tone and dark trunks go solid black."""
    def __init__(self, style):
        self.ink = style == 'ink'
    def fill(self, c, role):
        if not self.ink: return c
        L = lum(c)
        if role in ('hair', 'skin'):
            return '#FFFFFF' if L > 0.62 else ('url(#tone-light)' if L > 0.42 else ('url(#tone-mid)' if role == 'skin' else INK))
        if role in ('suit', 'boots', 'trim'):
            return INK if L < 0.3 else ('url(#tone-mid)' if L < 0.75 else '#FFFFFF')
        if role == 'hair_hi': return '#FFFFFF'
        if role == 'eye': return INK
        if role == 'white': return '#FFFFFF'
        if role.endswith('_sh'): return self.shadow(c, role[:-3])
        return c
    def shadow(self, c, role):
        f = self.fill(c, role)
        return {'#FFFFFF': 'url(#tone-light)', 'url(#tone-light)': 'url(#tone-mid)', 'url(#tone-mid)': 'url(#tone-dark)'}.get(f, f)

def part(d, base, sh, pal, role, ow=4.5, shade_dx=3, shade_dy=3.5):
    """An outlined, cel-shaded shape: ink outline, a shadow fill, then the lit fill nudged toward the light."""
    b = pal.fill(base, role); s = pal.fill(sh, role + '_sh' if role in ('skin', 'suit') else role)
    return (f'<path d="{d}" fill="{s}" stroke="{INK}" stroke-width="{ow * 2}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="{s}"/>'
            f'<path d="{d}" fill="{b}" transform="translate({-shade_dx} {-shade_dy})" clip-path="url(#{{clip}})"/>')

_n = [0]
def uid(p):
    _n[0] += 1; return f'{p}{_n[0]}'

def shaded(d, base, role, pal, ow=3.0, dx=3.2, dy=3.6, sh=None):
    cid = uid('k')
    if pal.ink: s, b = pal.shadow(base, role), pal.fill(base, role)
    else: s, b = sh or shade(base), base
    return (f'<clipPath id="{cid}"><path d="{d}"/></clipPath>'
            f'<path d="{d}" fill="{s}" stroke="{INK}" stroke-width="{ow * 2}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="{s}"/>'
            f'<g clip-path="url(#{cid})"><path d="{d}" fill="{b}" transform="translate({-dx} {-dy})"/></g>')

# ---------------------------------------------------------------- the figure
def skeleton(name, pose):
    c = CAST[name]; k = c['k']; t = pose.get('t', 0)
    hip = (0, 0)
    neck = add(hip, vec(180 - t, c['tl']))                         # straight up when t = 0, leaning forward for t > 0
    perp = vec(90 - t, 1)                                           # toward the front, across the torso
    sh_base = add(neck, vec(-t, 15))                                 # just below the neck, along the torso
    J = dict(hip=hip, neck=neck)
    J['shn'] = add(sh_base, (perp[0] * c['tw'] * 0.12, perp[1] * c['tw'] * 0.12))
    J['shf'] = add(sh_base, (-perp[0] * c['tw'] * 0.18, -perp[1] * c['tw'] * 0.18))
    J['hpn'] = add(hip, (perp[0] * c['tw'] * 0.12, perp[1] * c['tw'] * 0.12))
    J['hpf'] = add(hip, (-perp[0] * c['tw'] * 0.12, -perp[1] * c['tw'] * 0.12))
    ua, fa, th, sn = 31 * k, 29 * k, 40 * k, 38 * k
    for side in ('n', 'f'):
        a1, a2 = pose.get('arms', {}).get(side, (10 if side == 'n' else -10, 30 if side == 'n' else 10))
        J['el' + side] = add(J['sh' + side], vec(a1, ua)); J['ha' + side] = add(J['el' + side], vec(a2, fa))
        l1, l2 = pose.get('legs', {}).get(side, (8 if side == 'n' else -6, 0))
        J['kn' + side] = add(J['hp' + side], vec(l1, th)); J['ft' + side] = add(J['kn' + side], vec(l2, sn))
        J['fa' + side] = (a1, a2); J['la' + side] = (l1, l2)
    J['head'] = add(neck, vec(180 - t - pose.get('hd', 0), c['R'] * 0.98))
    return J

def to_world(pose, p):
    s = pose.get('scale', 1); fc = pose.get('face', 1)
    return (pose['x'] + p[0] * s * fc, pose['y'] + p[1] * s)

def joints(name, pose):
    return {k: to_world(pose, v) for k, v in skeleton(name, pose).items() if isinstance(v, tuple) and len(v) == 2 and isinstance(v[0], float | int)}

def stand_on(name, pose, gy):
    """Move the pose up or down so its lowest boot rests on the mat line gy."""
    J = skeleton(name, pose); s = pose.get('scale', 1)
    low = max(J['ftn'][1], J['ftf'][1]) + 13 * CAST[name]['k']
    pose['y'] = gy - low * s
    return pose

def muscle(p0, p1, r0, rm, r1, front=1.0, back=1.0, at=0.38):
    """A tapered limb with a muscle swell: wide at r0, swelling to rm a little way along, narrowing to r1.
    front/back scale the swell on each side so a bicep or calf can bulge one way."""
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(dx, dy) or 0.01
    ux, uy = dx / L, dy / L; nx, ny = -uy, ux
    m = (p0[0] + dx * at, p0[1] + dy * at)
    pts = [(p0[0] + nx * r0, p0[1] + ny * r0), (m[0] + nx * rm * front, m[1] + ny * rm * front), (p1[0] + nx * r1, p1[1] + ny * r1),
           (p1[0] + ux * r1 * 0.9, p1[1] + uy * r1 * 0.9),
           (p1[0] - nx * r1, p1[1] - ny * r1), (m[0] - nx * rm * back, m[1] - ny * rm * back), (p0[0] - nx * r0, p0[1] - ny * r0),
           (p0[0] - ux * r0 * 0.9, p0[1] - uy * r0 * 0.9)]
    return smooth(pts, k=0.17)

def hand(p, ang, k, kind, skin, pal, mirror=1):
    """A hand at the end of the forearm. ang is the forearm direction; kind 'fist' or 'open' (a flat chop)."""
    o = [f'<g transform="translate({f(p[0])} {f(p[1])}) rotate({f(-ang)}) scale({f(k)})">']
    if kind == 'open':
        d = 'M-6 -2 C-7.5 8 -6 18 -2.5 22 C0 24.5 4 24 5.5 21 C7.5 15 7.5 6 6.5 -2 Z'
        th = 'M5 2 C10 4 13 8 12 11 C11 13 8 12 6 9 Z'
        o.append(shaded(th, skin, 'skin', pal, ow=2.4, dx=1, dy=1.2) + shaded(d, skin, 'skin', pal, ow=2.6, dx=1.2, dy=1.4))
        o.append(f'<path d="M-1 12 L-1 19 M2 12 L2 20" stroke="{INK}" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>')
    else:
        d = 'M-7.5 -1 C-9 6 -8 12 -4 14 C0 15.5 5 15 7.5 12 C9.5 8 9 2 7 -1 Z'
        o.append(shaded(d, skin, 'skin', pal, ow=2.6, dx=1.2, dy=1.4))
        o.append(f'<path d="M-5 11 Q1 13.5 6.5 9.5" fill="none" stroke="{INK}" stroke-width="1.6" stroke-linecap="round"/>'
                 f'<path d="M6 2 Q9 5 5.5 8" fill="{pal.fill(shade(skin, 0.1), "skin")}" stroke="{INK}" stroke-width="1.8" stroke-linecap="round"/>')
    o.append('</g>')
    return ''.join(o)

def boot(p, a2, color, pal, k, front=1):
    """A wrestling boot at the end of the shin: rounded toe, white sole, a lace line."""
    d = ('M-9 -12 L9 -12 L10 -1 C15 -2 25 0 27 6 C28.5 10 27 13 24 13 L-10 13 C-11.5 13 -12 11 -11.5 8 Z')
    sole = 'M-11.4 9 L26.5 9 C26 11.5 25 13 24 13 L-10 13 C-11.2 13 -11.6 11.5 -11.4 9 Z'
    return (f'<g transform="translate({f(p[0])} {f(p[1])}) rotate({f(-a2)}) scale({f(k)})">' + shaded(d, color, 'boots', pal, ow=2.6) +
            f'<path d="{sole}" fill="#FFFFFF" stroke="{INK}" stroke-width="2.2"/>'
            f'<path d="M2 -8 L7 -6 M2 -4 L7 -2" stroke="{pal.fill(tint(color, 0.55), "white")}" stroke-width="1.8" stroke-linecap="round"/></g>')

def head(name, J, pose, pal):
    c = CAST[name]; R = c['R']; hx, hy = J['head']; expr = pose.get('expr', 'fierce'); look = pose.get('look', (1, 0))
    tilt = pose.get('t', 0) + pose.get('hd', 0)
    out = []
    # head shape: round skull, pointed chin toward the front
    hd = (f'M{f(-R*0.98)} {f(-R*0.05)} C{f(-R*0.98)} {f(-R*1.05)} {f(R*0.98)} {f(-R*1.05)} {f(R*0.98)} {f(-R*0.05)} '
          f'C{f(R*0.98)} {f(R*0.5)} {f(R*0.55)} {f(R*0.9)} {f(R*0.28)} {f(R*1.02)} '
          f'C{f(-R*0.1)} {f(R*1.0)} {f(-R*0.75)} {f(R*0.75)} {f(-R*0.98)} {f(-R*0.05)} Z')
    g = [f'<g transform="translate({f(hx)} {f(hy)}) rotate({f(tilt)})">']
    g.append(hair_back(name, R, pal))
    g.append(shaded(hd, c['skin'], 'skin', pal, ow=3.2, dx=-4, dy=3))
    # ear
    ear = f'M{f(-R*0.3)} {f(R*0.08)} C{f(-R*0.62)} {f(R*0.02)} {f(-R*0.6)} {f(R*0.5)} {f(-R*0.3)} {f(R*0.44)}'
    g.append(f'<path d="{ear}" fill="{pal.fill(c["skin"],"skin")}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
             f'<path d="M{f(-R*0.34)} {f(R*0.17)} Q{f(-R*0.48)} {f(R*0.25)} {f(-R*0.36)} {f(R*0.34)}" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round"/>')
    g.append(face(name, R, expr, look, pal))
    g.append(hair_front(name, R, pal))
    g.append('</g>')
    return ''.join(g)

def eye(cx, cy, rx, ry, iris, look, pal, expr):
    lx, ly = look[0] * rx * 0.22, look[1] * ry * 0.18
    o = []
    if expr == 'ouch':   # squeezed >< eyes
        return (f'<path d="M{f(cx - rx)} {f(cy - ry*0.5)} L{f(cx + rx*0.7)} {f(cy)} L{f(cx - rx)} {f(cy + ry*0.5)}" fill="none" stroke="{INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
    if expr == 'dizzy':
        return (f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="#fff" stroke="{INK}" stroke-width="3"/>'
                f'<path d="M{f(cx)} {f(cy)} m0 -1 a2 2 0 1 1 -3 3 a5 5 0 1 1 6 -7 a8 8 0 1 1 -10 12" fill="none" stroke="{INK}" stroke-width="2.6" stroke-linecap="round"/>')
    squint = 0.8 if expr in ('fierce', 'focus') else 1.0
    top = cy - ry * squint; bot = cy + ry
    cid = uid('e')
    # anime eye: flat-ish top, rounder bottom
    shape = (f'M{f(cx - rx)} {f(cy - ry*0.25)} C{f(cx - rx*0.8)} {f(top - ry*0.1)} {f(cx + rx*0.7)} {f(top - ry*0.12)} {f(cx + rx)} {f(top + ry*0.15)} '
             f'C{f(cx + rx*1.1)} {f(cy + ry*0.6)} {f(cx + rx*0.5)} {f(bot)} {f(cx)} {f(bot)} C{f(cx - rx*0.7)} {f(bot)} {f(cx - rx*1.05)} {f(cy + ry*0.4)} {f(cx - rx)} {f(cy - ry*0.25)} Z')
    o.append(f'<clipPath id="{cid}"><path d="{shape}"/></clipPath><path d="{shape}" fill="#fff"/>')
    small = 0.6 if expr == 'shock' else 1.0
    irx, iry = rx * 0.78 * small, ry * 0.95 * small
    icx, icy = cx + lx, cy + ly + ry * 0.12
    gid = uid('g')
    dark, light = shade(iris, 0.45), tint(iris, 0.3)
    if pal.ink: dark, light = INK, INK
    o.append(f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{dark}"/><stop offset=".55" stop-color="{iris if not pal.ink else INK}"/><stop offset="1" stop-color="{light}"/></linearGradient>')
    o.append(f'<g clip-path="url(#{cid})">'
             f'<ellipse cx="{f(icx)}" cy="{f(icy)}" rx="{f(irx)}" ry="{f(iry)}" fill="url(#{gid})" stroke="{INK}" stroke-width="1.6"/>'
             f'<ellipse cx="{f(icx)}" cy="{f(icy - iry*0.05)}" rx="{f(irx*0.45)}" ry="{f(iry*0.52)}" fill="{INK}"/>'
             f'<path d="M{f(cx - rx*1.1)} {f(top - ry*0.2)} L{f(cx + rx*1.2)} {f(top - ry*0.2)} L{f(cx + rx*1.2)} {f(top + ry*0.32)} Q{f(cx)} {f(top + ry*0.5)} {f(cx - rx*1.1)} {f(top + ry*0.32)} Z" fill="{INK}" opacity=".28"/>'
             f'<ellipse cx="{f(icx - irx*0.38)}" cy="{f(icy - iry*0.4)}" rx="{f(irx*0.36)}" ry="{f(iry*0.3)}" fill="#fff"/>'
             f'<circle cx="{f(icx + irx*0.38)}" cy="{f(icy + iry*0.42)}" r="{f(irx*0.17)}" fill="#fff"/></g>')
    # heavy upper lash with a flick at the outer corner; a short lower lash
    o.append(f'<path d="M{f(cx - rx*1.15)} {f(cy - ry*0.1)} C{f(cx - rx*0.85)} {f(top - ry*0.2)} {f(cx + rx*0.7)} {f(top - ry*0.25)} {f(cx + rx*1.05)} {f(top + ry*0.1)} '
             f'L{f(cx + rx*1.35)} {f(top - ry*0.12)}" fill="none" stroke="{INK}" stroke-width="{f(rx*0.32)}" stroke-linecap="round" stroke-linejoin="round"/>')
    o.append(f'<path d="M{f(cx - rx*0.2)} {f(bot + ry*0.06)} Q{f(cx + rx*0.45)} {f(bot + ry*0.02)} {f(cx + rx*0.85)} {f(cy + ry*0.55)}" fill="none" stroke="{INK}" stroke-width="1.8" stroke-linecap="round"/>')
    return ''.join(o)

def face(name, R, expr, look, pal):
    c = CAST[name]; o = []
    ex1, ex2, ey = R * 0.2, R * 0.74, R * 0.26
    rx, ry = R * 0.23, R * 0.36
    o.append(eye(ex1, ey, rx, ry, c['eye'], look, pal, expr))
    o.append(eye(ex2, ey, rx * 0.62, ry * 0.96, c['eye'], look, pal, expr))
    o.append(f'<path d="M{f(R*0.6)} {f(R*0.58)} l{f(R*0.07)} {f(R*0.01)}" fill="none" stroke="{INK}" stroke-width="2" stroke-linecap="round" opacity=".7"/>')
    # brows
    if expr in ('fierce', 'focus', 'grin'):
        o.append(f'<path d="M{f(ex1 - rx*1.1)} {f(ey - ry*1.2)} Q{f(ex1)} {f(ey - ry*1.15)} {f(ex1 + rx*1.0)} {f(ey - ry*0.85)}" fill="none" stroke="{INK}" stroke-width="{f(R*0.075)}" stroke-linecap="round"/>'
                 f'<path d="M{f(ex2 - rx*0.55)} {f(ey - ry*0.85)} Q{f(ex2 + rx*0.2)} {f(ey - ry*1.1)} {f(ex2 + rx*0.75)} {f(ey - ry*1.2)}" fill="none" stroke="{INK}" stroke-width="{f(R*0.065)}" stroke-linecap="round"/>')
    elif expr in ('shock', 'ouch', 'dizzy'):
        o.append(f'<path d="M{f(ex1 - rx)} {f(ey - ry*1.25)} Q{f(ex1)} {f(ey - ry*1.6)} {f(ex1 + rx)} {f(ey - ry*1.35)}" fill="none" stroke="{INK}" stroke-width="{f(R*0.07)}" stroke-linecap="round"/>'
                 f'<path d="M{f(ex2 - rx*0.7)} {f(ey - ry*1.35)} Q{f(ex2)} {f(ey - ry*1.6)} {f(ex2 + rx*0.8)} {f(ey - ry*1.25)}" fill="none" stroke="{INK}" stroke-width="{f(R*0.06)}" stroke-linecap="round"/>')
    # blush
    if not pal.ink:
        o.append(f'<ellipse cx="{f(ex1 - R*0.02)}" cy="{f(ey + ry*1.55)}" rx="{f(R*0.12)}" ry="{f(R*0.05)}" fill="#FF6B81" opacity="0.45"/>'
                 f'<ellipse cx="{f(ex2 + R*0.05)}" cy="{f(ey + ry*1.55)}" rx="{f(R*0.09)}" ry="{f(R*0.045)}" fill="#FF6B81" opacity="0.45"/>')
    else:
        for i in range(3):
            o.append(f'<path d="M{f(ex1 - R*0.1 + i*5)} {f(ey + ry*1.7)} l4 -5" stroke="{INK}" stroke-width="1.6"/>')
    mx, my = R * 0.46, R * 0.72
    if c['style'] == 'buzz':
        P = lambda x, y: f'{f(mx + R*x)} {f(my + R*y)}'
        must = (f'M{P(-0.02,-0.2)} C{P(0.2,-0.3)} {P(0.38,-0.18)} {P(0.36,-0.04)} C{P(0.42,0.04)} {P(0.46,0.02)} {P(0.48,-0.06)} '
                f'C{P(0.5,0.1)} {P(0.36,0.14)} {P(0.26,0.04)} C{P(0.16,-0.04)} {P(0.06,-0.06)} {P(-0.02,-0.04)} '
                f'C{P(-0.12,-0.06)} {P(-0.24,-0.02)} {P(-0.34,0.06)} C{P(-0.44,0.12)} {P(-0.54,0.04)} {P(-0.5,-0.08)} '
                f'C{P(-0.46,0.0)} {P(-0.42,0.0)} {P(-0.38,-0.06)} C{P(-0.36,-0.2)} {P(-0.2,-0.3)} {P(-0.02,-0.2)} Z')
        o.append(shaded(must, c['hair'], 'hair', pal, ow=1.6, dx=-1, dy=1.5))
        my += R * 0.08
    if expr == 'fierce':
        m = f'M{f(mx - R*0.17)} {f(my - R*0.04)} L{f(mx + R*0.19)} {f(my - R*0.07)} Q{f(mx + R*0.14)} {f(my + R*0.16)} {f(mx)} {f(my + R*0.16)} Q{f(mx - R*0.13)} {f(my + R*0.14)} {f(mx - R*0.17)} {f(my - R*0.04)} Z'
        mid = uid('m')
        o.append(f'<clipPath id="{mid}"><path d="{m}"/></clipPath><path d="{m}" fill="#8A1F35"/>'
                 f'<g clip-path="url(#{mid})"><rect x="{f(mx - R*0.3)}" y="{f(my - R*0.12)}" width="{f(R*0.6)}" height="{f(R*0.1)}" fill="#fff"/>'
                 f'<ellipse cx="{f(mx)}" cy="{f(my + R*0.17)}" rx="{f(R*0.1)}" ry="{f(R*0.07)}" fill="#E8566C"/></g>'
                 f'<path d="{m}" fill="none" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round"/>')
    elif expr in ('grin', 'happy'):
        o.append(f'<path d="M{f(mx - R*0.18)} {f(my - R*0.04)} Q{f(mx)} {f(my + R*0.3)} {f(mx + R*0.2)} {f(my - R*0.06)} Z" fill="#8A1F35" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
                 f'<path d="M{f(mx - R*0.15)} {f(my - R*0.03)} L{f(mx + R*0.17)} {f(my - R*0.05)} L{f(mx + R*0.14)} {f(my + R*0.04)} L{f(mx - R*0.12)} {f(my + R*0.05)} Z" fill="#fff"/>')
    elif expr in ('shock', 'ouch'):
        o.append(f'<ellipse cx="{f(mx)}" cy="{f(my + R*0.05)}" rx="{f(R*0.09)}" ry="{f(R*0.13)}" fill="#8A1F35" stroke="{INK}" stroke-width="3"/>')
    elif expr == 'dizzy':
        o.append(f'<path d="M{f(mx - R*0.16)} {f(my)} q{f(R*0.08)} {f(-R*0.08)} {f(R*0.16)} 0 t{f(R*0.16)} 0" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>')
    else:
        o.append(f'<path d="M{f(mx - R*0.1)} {f(my)} L{f(mx + R*0.12)} {f(my - R*0.02)}" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>')
    if expr in ('shock', 'ouch'):   # a sweat drop
        o.append(f'<path transform="translate({f(-R*0.55)} {f(-R*0.45)}) rotate(-15)" d="M0 -9 Q7 2 5 6 A6 6 0 1 1 -5 6 Q-7 2 0 -9 Z" fill="{"#9EE0FF" if not pal.ink else "#fff"}" stroke="{INK}" stroke-width="2.5"/>')
    return ''.join(o)

def spikes(pts, color, hi, pal, ow=3.2):
    d = 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in pts) + ' Z'
    return shaded(d, color, 'hair', pal, ow=ow, dx=-3, dy=4, sh=shade(color, 0.3))

def hair_back(name, R, pal):
    c = CAST[name]; st = c['style']; h, hi = c['hair'], c['hair_hi']
    if st == 'spiky':
        pts = [(R*0.75, -R*0.55), (R*0.55, -R*1.35), (R*0.15, -R*0.95), (-R*0.25, -R*1.45), (-R*0.45, -R*0.9), (-R*1.25, -R*1.05),
               (-R*0.95, -R*0.45), (-R*1.5, -R*0.2), (-R*1.0, R*0.15), (-R*1.25, R*0.55), (-R*0.7, R*0.45), (-R*0.2, R*0.1)]
        return spikes(pts, h, hi, pal)
    if st == 'ponytail':
        tail = (f'M{f(-R*0.6)} {f(-R*0.7)} C{f(-R*1.6)} {f(-R*1.1)} {f(-R*2.1)} {f(-R*0.2)} {f(-R*1.9)} {f(R*0.9)} '
                f'C{f(-R*1.8)} {f(R*1.5)} {f(-R*1.4)} {f(R*1.7)} {f(-R*1.1)} {f(R*1.9)} C{f(-R*1.5)} {f(R*1.2)} {f(-R*1.3)} {f(R*0.2)} {f(-R*0.8)} {f(-R*0.2)} Z')
        cap = (f'M{f(-R*1.05)} {f(R*0.35)} C{f(-R*1.25)} {f(-R*1.25)} {f(R*1.05)} {f(-R*1.4)} {f(R*1.05)} {f(-R*0.2)} L{f(-R*0.2)} {f(R*0.2)} Z')
        return shaded(tail, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.3)) + shaded(cap, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.3))
    if st == 'ref':
        cap = f'M{f(-R*1.02)} {f(R*0.2)} C{f(-R*1.15)} {f(-R*1.2)} {f(R*1.0)} {f(-R*1.3)} {f(R*1.0)} {f(-R*0.3)} L{f(-R*0.3)} {f(R*0.05)} Z'
        return shaded(cap, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.3))
    return ''

def hair_front(name, R, pal):
    c = CAST[name]; st = c['style']; h, hi = c['hair'], c['hair_hi']; o = []
    if st == 'spiky':
        pts = [(-R*0.75, -R*0.55), (-R*0.2, -R*1.12), (R*0.6, -R*0.98), (R*1.15, -R*0.35), (R*0.85, -R*0.36), (R*0.95, -R*0.12),
               (R*0.6, -R*0.34), (R*0.42, -R*0.16), (R*0.25, -R*0.4), (R*0.0, -R*0.22), (-R*0.15, -R*0.45), (-R*0.45, -R*0.25)]
        cap = f'M{f(-R*1.02)} {f(R*0.25)} C{f(-R*1.15)} {f(-R*1.25)} {f(R*1.05)} {f(-R*1.3)} {f(R*1.0)} {f(-R*0.3)} L{f(-R*0.45)} {f(-R*0.1)} L{f(-R*0.55)} {f(R*0.25)} Z'
        o.append(shaded(cap, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.3)))
        o.append(spikes(pts, h, hi, pal))
        if True:
            o.append(f'<path d="M{f(-R*0.2)} {f(-R*0.85)} Q{f(R*0.25)} {f(-R*1.0)} {f(R*0.65)} {f(-R*0.75)}" fill="none" stroke="{pal.fill(hi,"hair_hi")}" stroke-width="{f(R*0.09)}" stroke-linecap="round"/>')
        # headband with tails
        band = f'M{f(-R*0.95)} {f(-R*0.42)} Q{f(0)} {f(-R*0.72)} {f(R*0.98)} {f(-R*0.42)} L{f(R*0.98)} {f(-R*0.22)} Q{f(0)} {f(-R*0.5)} {f(-R*0.95)} {f(-R*0.2)} Z'
        tails = f'M{f(-R*0.9)} {f(-R*0.35)} Q{f(-R*1.5)} {f(-R*0.5)} {f(-R*2.0)} {f(-R*0.1)} L{f(-R*1.85)} {f(R*0.15)} Q{f(-R*1.4)} {f(-R*0.15)} {f(-R*0.92)} {f(-R*0.2)} Z'
        o.append(shaded(tails, '#E8303F', 'trim', pal, ow=3.5) + shaded(band, '#E8303F', 'trim', pal, ow=3.5))
    elif st == 'ponytail':
        bang = (f'M{f(-R*0.6)} {f(-R*0.8)} C{f(0)} {f(-R*1.25)} {f(R*1.0)} {f(-R*1.0)} {f(R*1.08)} {f(-R*0.1)} '
                f'L{f(R*0.8)} {f(-R*0.35)} L{f(R*0.65)} {f(R*0.05)} L{f(R*0.45)} {f(-R*0.4)} L{f(R*0.1)} {f(-R*0.1)} L{f(-R*0.05)} {f(-R*0.5)} Z')
        o.append(shaded(bang, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.3)))
        o.append(f'<path d="M{f(-R*0.05)} {f(-R*0.92)} Q{f(R*0.45)} {f(-R*1.02)} {f(R*0.8)} {f(-R*0.6)}" fill="none" stroke="{pal.fill(hi,"hair_hi")}" stroke-width="{f(R*0.08)}" stroke-linecap="round"/>')
        tiara = f'M{f(-R*0.45)} {f(-R*0.88)} L{f(-R*0.35)} {f(-R*1.3)} L{f(-R*0.12)} {f(-R*1.05)} L{f(R*0.05)} {f(-R*1.45)} L{f(R*0.22)} {f(-R*1.05)} L{f(R*0.45)} {f(-R*1.28)} L{f(R*0.5)} {f(-R*0.88)} Z'
        o.append(f'<g transform="rotate(-12)">' + shaded(tiara, '#FFC93C', 'trim', pal, ow=3.2) + f'<circle cx="{f(R*0.05)}" cy="{f(-R*1.12)}" r="{f(R*0.07)}" fill="{"#E8303F" if not pal.ink else "#fff"}" stroke="{INK}" stroke-width="2"/></g>')
    elif st == 'mohawk':
        P = lambda x, y: f'{f(R*x)} {f(R*y)}'
        crest = (f'M{P(0.62,-0.72)} Q{P(0.8,-1.2)} {P(0.38,-1.52)} Q{P(0.28,-1.2)} {P(0.18,-1.04)} Q{P(0.2,-1.55)} {P(-0.18,-1.78)} '
                 f'Q{P(-0.17,-1.35)} {P(-0.28,-1.08)} Q{P(-0.38,-1.6)} {P(-0.8,-1.66)} Q{P(-0.62,-1.26)} {P(-0.66,-1.0)} '
                 f'Q{P(-0.98,-1.38)} {P(-1.36,-1.3)} Q{P(-1.02,-0.98)} {P(-0.96,-0.8)} Q{P(-1.38,-0.9)} {P(-1.66,-0.62)} '
                 f'Q{P(-1.25,-0.5)} {P(-0.97,-0.38)} C{P(-0.75,-0.9)} {P(0.15,-1.08)} {P(0.62,-0.72)} Z')
        o.append(shaded(crest, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.32)))
        o.append(f'<path d="M{P(0.25,-1.22)} Q{P(-0.3,-1.42)} {P(-0.9,-1.25)}" fill="none" stroke="{pal.fill(hi,"hair_hi")}" stroke-width="{f(R*0.07)}" stroke-linecap="round"/>')
        # shaved sides: a faint stubble tone
        o.append(f'<path d="M{P(-0.95,-0.3)} C{P(-0.8,-0.85)} {P(0.2,-1.0)} {P(0.75,-0.6)} L{P(0.7,-0.45)} C{P(0.1,-0.8)} {P(-0.7,-0.7)} {P(-0.85,-0.15)} Z" fill="{pal.fill(shade(c["skin"], 0.18), "skin")}" opacity=".55"/>')
    elif st == 'buzz':
        pts = []
        for i, th in enumerate(range(165, 352, 11)):
            r = R * (1.05 if i % 2 == 0 else 1.14)
            pts.append(f'{f(math.cos(math.radians(th)) * r)} {f(math.sin(math.radians(th)) * r)}')
        P = lambda x, y: f'{f(R*x)} {f(R*y)}'
        cap = (f'M{P(-0.98, 0.18)} L' + ' L'.join(pts) + f' L{P(0.92,-0.42)} Q{P(0.6,-0.6)} {P(0.35,-0.44)} Q{P(0.0,-0.62)} {P(-0.2,-0.42)} '
               f'L{P(-0.16,0.2)} L{P(-0.32,0.22)} L{P(-0.55,0.15)} Z')
        o.append(shaded(cap, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.3)))
        o.append(f'<path d="M{P(-0.55,-0.9)} Q{P(0.0,-1.15)} {P(0.55,-0.9)}" fill="none" stroke="{pal.fill(hi,"hair_hi")}" stroke-width="{f(R*0.07)}" stroke-linecap="round"/>')
    elif st == 'ref':
        bang = f'M{f(-R*0.4)} {f(-R*0.85)} C{f(R*0.2)} {f(-R*1.15)} {f(R*1.0)} {f(-R*0.9)} {f(R*1.0)} {f(-R*0.25)} L{f(R*0.6)} {f(-R*0.45)} L{f(R*0.2)} {f(-R*0.3)} L{f(-R*0.1)} {f(-R*0.55)} Z'
        o.append(shaded(bang, h, 'hair', pal, dx=-3, dy=4, sh=shade(h, 0.3)))
    return ''.join(o)

def smooth(pts, closed=True, k=0.18):
    """Catmull-Rom through the points, as cubic Beziers."""
    n = len(pts); d = f'M{f(pts[0][0])} {f(pts[0][1])}'
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if closed or i > 0 else pts[i]; p1 = pts[i]; p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if closed or i + 2 < n else p2
        c1 = (p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k)
        c2 = (p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k)
        d += f' C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}'
    return d + (' Z' if closed else '')

OUTFIT = {'rocket': ('bare', 'tights'), 'duchess': ('leotard', 'bare'), 'hal': ('bare', 'trunks'),
          'moe': ('singlet', 'trunks'), 'ref': ('ref', 'trousers')}

def limb_parts(name, J, side, pal, far, pose_hands={}):
    c = CAST[name]; k = c['k']; top, legs = OUTFIT[name]
    dim = (lambda col: shade(col, 0.12)) if far else (lambda col: col)
    skin = dim(c['skin'])
    legcol = {'tights': c['suit'], 'trousers': c['trim']}.get(legs, c['skin'])
    role = 'suit' if legs == 'tights' else ('trim' if legs == 'trousers' else 'skin')
    hp, kn, ft = J['hp' + side], J['kn' + side], J['ft' + side]
    th = shaded(muscle(hp, kn, 11 * k, 12.5 * k, 8.5 * k, 1.05, 0.95, 0.3), dim(legcol), role, pal)
    sn = shaded(muscle(kn, ft, 8.5 * k, 10 * k, 6.5 * k, 0.8, 1.15, 0.3), dim(legcol), role, pal)
    mid = (kn[0] * 0.36 + ft[0] * 0.64, kn[1] * 0.36 + ft[1] * 0.64)
    shaft = shaded(muscle(mid, ft, 8.8 * k, 9.2 * k, 9.4 * k, 1, 1, 0.5), dim(c['boots']), 'boots', pal)
    cuff = shaded(capsule(add(mid, ((ft[0]-mid[0])*-0.04, (ft[1]-mid[1])*-0.04)), add(mid, ((ft[0]-mid[0])*0.16, (ft[1]-mid[1])*0.16)), 10.6 * k, 10.4 * k), dim(c['trim'] if legs != 'tights' else '#FFFFFF'), 'trim', pal)
    pad = shaded(capsule(add(kn, (0, -1.5 * k)), add(kn, (0, 1.5 * k)), 9 * k, 9 * k), dim(c['trim'] if legs != 'trousers' else c['trim']), 'trim', pal) if legs != 'trousers' else ''
    bt = boot(ft, J['la' + side][1], dim(c['boots']), pal, k)
    leg = th + sn + bt + shaft + pad
    sl = top in ('ref',)
    sh, el, ha = J['sh' + side], J['el' + side], J['ha' + side]
    ua = shaded(muscle(sh, el, 8.6 * k, 9.4 * k, 6.2 * k, 1.15, 0.9, 0.3), skin, 'skin', pal)
    if sl: ua += shaded(muscle(sh, add(sh, ((el[0]-sh[0])*0.5, (el[1]-sh[1])*0.5)), 10 * k, 10 * k, 9 * k), dim('#FFFFFF'), 'white', pal)
    fa = shaded(muscle(el, ha, 6.2 * k, 7.4 * k, 5 * k, 1.0, 1.1, 0.3), skin, 'skin', pal)
    wrist = add(el, ((ha[0] - el[0]) * 0.74, (ha[1] - el[1]) * 0.74))
    tape = shaded(capsule(wrist, add(ha, ((el[0]-ha[0])*0.04, (el[1]-ha[1])*0.04)), 5.8 * k, 5.4 * k), dim('#FFFFFF'), 'white', pal) if not sl else ''
    kind = pose_hands.get(side, 'fist')
    fist = hand(ha, J['fa' + side][1], k, kind, skin, pal)
    arm = ua + fa + tape + fist
    return leg, arm

def torso(name, J, pose, pal):
    c = CAST[name]; t = pose.get('t', 0); w = c['tw']; L = c['tl']; top, legs = OUTFIT[name]
    perp = vec(90 - t, 1); up = vec(180 - t, 1)
    def P(a, b): return (J['hip'][0] + perp[0] * a + up[0] * b, J['hip'][1] + perp[1] * a + up[1] * b)
    body = [P(-w*.28, L + 2), P(-w*.46, L - 12), P(-w*.42, L*.45), P(-w*.44, 4), P(-w*.3, -12), P(w*.3, -12), P(w*.44, 4),
            P(w*.4, L*.42), P(w*.56, L - 18), P(w*.3, L + 2)]
    d = smooth(body)
    cid = uid('t'); clip = f'<clipPath id="{cid}"><path d="{d}"/></clipPath>'
    o = [shaded(d, c['skin'], 'skin', pal), clip]
    inner = []
    def band(v0, v1, col, role):
        q = [P(-w, v0), P(w, v0), P(w, v1), P(-w, v1)]
        dd = 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in q) + ' Z'
        return shaded(dd, col, role, pal)
    if top == 'leotard':
        inner.append(band(-20, L - 18, c['suit'], 'suit'))
        inner.append(band(L * 0.42, L * 0.42 + 6, c['trim'], 'trim'))
    elif top == 'singlet':
        inner.append(band(-20, L * 0.62, c['suit'], 'suit'))
        sa, sb = P(-w*.1, L * 0.6), P(-w*.05, L + 4)
        inner.append(f'<path d="M{f(sa[0])} {f(sa[1])} L{f(sb[0])} {f(sb[1])}" stroke="{INK}" stroke-width="{f(w*0.2+6)}"/><path d="M{f(sa[0])} {f(sa[1])} L{f(sb[0])} {f(sb[1])}" stroke="{pal.fill(c["suit"],"suit")}" stroke-width="{f(w*0.2)}"/>')
    elif top == 'ref':
        inner.append(band(-20, L + 10, '#FFFFFF', 'white'))
        for i in range(-3, 4):
            a0, a1 = P(i * 11, -20), P(i * 11, L + 10)
            inner.append(f'<path d="M{f(a0[0])} {f(a0[1])} L{f(a1[0])} {f(a1[1])}" stroke="{INK}" stroke-width="5.5"/>')
        n0, n1, n2 = P(-w*.25, L + 2), P(w*.05, L - 10), P(w*.32, L + 2)
        inner.append(f'<path d="M{f(n0[0])} {f(n0[1])} L{f(n1[0])} {f(n1[1])} L{f(n2[0])} {f(n2[1])}" fill="none" stroke="{INK}" stroke-width="3"/>')
    if legs in ('trunks', 'tights') and top not in ('leotard',):
        inner.append(band(-20, 10, c['suit'] if legs == 'trunks' or top == 'singlet' else c['suit'], 'suit'))
        inner.append(band(8, 14, c['trim'], 'trim'))
    if legs == 'trousers':
        inner.append(band(-20, 4, c['trim'], 'trim'))
    o.append(f'<g clip-path="url(#{cid})">' + ''.join(inner) + '</g>')
    o.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="3"/>')
    if top in ('bare', 'singlet'):  # pecs, a cel shadow under them, abs and a navel
        p0, p1, p2 = P(w*.02, L - 12), P(w*.3, L - 30), P(w*.52, L - 22)
        sh_d = (f'M{f(p0[0])} {f(p0[1])} Q{f(p1[0])} {f(p1[1])} {f(p2[0])} {f(p2[1])} '
                f'L{f(P(w*.5, L - 28)[0])} {f(P(w*.5, L - 28)[1])} Q{f(P(w*.28, L - 36)[0])} {f(P(w*.28, L - 36)[1])} {f(P(w*.02, L - 18)[0])} {f(P(w*.02, L - 18)[1])} Z')
        if top == 'bare': o.append(f'<g clip-path="url(#{cid})"><path d="{sh_d}" fill="{pal.fill(shade(c["skin"], 0.22), "skin_sh")}"/></g>')
        o.append(f'<path d="M{f(p0[0])} {f(p0[1])} Q{f(p1[0])} {f(p1[1])} {f(p2[0])} {f(p2[1])}" fill="none" stroke="{INK}" stroke-width="2.2" stroke-linecap="round"/>')
        if top == 'bare':
            for v in (L * 0.56, L * 0.4):
                q0, q1 = P(w*.2, v), P(w*.36, v - 1.5)
                o.append(f'<path d="M{f(q0[0])} {f(q0[1])} L{f(q1[0])} {f(q1[1])}" stroke="{INK}" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>')
            q0, q1 = P(w*.28, L * 0.64), P(w*.28, L * 0.32)
            o.append(f'<path d="M{f(q0[0])} {f(q0[1])} L{f(q1[0])} {f(q1[1])}" stroke="{INK}" stroke-width="1.6" stroke-linecap="round" opacity=".4"/>')
    return ''.join(o)

def hips(name, J, pose, pal):
    """Trunks/briefs over the top of both thighs, drawn after the far leg and before the near leg."""
    c = CAST[name]; top, legs = OUTFIT[name]; k = c['k']
    if legs not in ('trunks', 'tights') and top != 'leotard': return ''
    col = c['suit']; o = []
    for side in ('f', 'n'):
        hp, kn = J['hp' + side], J['kn' + side]
        e = add(hp, ((kn[0] - hp[0]) * 0.38, (kn[1] - hp[1]) * 0.38))
        o.append(shaded(capsule(hp, e, 12.5 * k, 12 * k), shade(col, 0.12) if side == 'f' else col, 'suit', pal))
    return ''.join(o)

def character(name, pose, style='color'):
    pal = Pal(style)
    J = skeleton(name, pose)
    s = pose.get('scale', 1); fc = pose.get('face', 1)
    legF, armF = limb_parts(name, J, 'f', pal, True, pose.get('hands', {}))
    legN, armN = limb_parts(name, J, 'n', pal, False, pose.get('hands', {}))
    c = CAST[name]
    neck = shaded(capsule(J['neck'], add(J['neck'], vec(180 - pose.get('t', 0), c['R'] * 0.3)), c['tw'] * 0.16, c['tw'] * 0.15), shade(c['skin'], 0.1), 'skin', pal)
    if pose.get('arm_behind_head'):   # a raised near arm that should pass behind the head, not across the face
        body = armF + legF + legN + hips(name, J, pose, pal) + torso(name, J, pose, pal) + armN + neck + head(name, J, pose, pal)
    else:
        body = armF + legF + legN + hips(name, J, pose, pal) + torso(name, J, pose, pal) + neck + head(name, J, pose, pal) + armN
    return f'<g transform="translate({f(pose["x"])} {f(pose["y"])}) scale({f(s * fc)} {f(s)})">{body}</g>'

def defs():
    """Screentone patterns for the ink style."""
    def tone(id, r, step):
        return (f'<pattern id="{id}" width="{step}" height="{step}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
                f'<rect width="{step}" height="{step}" fill="#fff"/><circle cx="{step/2}" cy="{step/2}" r="{r}" fill="{INK}"/></pattern>')
    return '<defs>' + tone('tone-light', 0.9, 4.5) + tone('tone-mid', 1.5, 4.5) + tone('tone-dark', 2.2, 4.5) + '</defs>'

# ---------------------------------------------------------------- manga effects
def speed_lines(cx, cy, r_in, r_out, n=70, color=INK, seed=3, w=(2, 7)):
    import random
    rnd = random.Random(seed); o = []
    for i in range(n):
        a = 2 * math.pi * i / n + rnd.uniform(-0.03, 0.03)
        ri = r_in * rnd.uniform(0.9, 1.35); wd = rnd.uniform(*w) / 2 * 0.012
        p1 = (cx + math.cos(a - wd) * r_out, cy + math.sin(a - wd) * r_out)
        p2 = (cx + math.cos(a + wd) * r_out, cy + math.sin(a + wd) * r_out)
        p3 = (cx + math.cos(a) * ri, cy + math.sin(a) * ri)
        o.append(f'<path d="M{f(p1[0])} {f(p1[1])} L{f(p2[0])} {f(p2[1])} L{f(p3[0])} {f(p3[1])} Z" fill="{color}"/>')
    return ''.join(o)

def action_lines(x0, y0, x1, y1, n=9, spread=60, color=INK, seed=5, w=4):
    import random
    rnd = random.Random(seed); o = []
    dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy); nx, ny = -dy / L, dx / L
    for i in range(n):
        off = (i / (n - 1) - 0.5) * spread + rnd.uniform(-4, 4); sh = rnd.uniform(0, 0.35)
        a = (x0 + dx * sh + nx * off, y0 + dy * sh + ny * off); b = (x1 + nx * off * 0.6, y1 + ny * off * 0.6)
        o.append(f'<path d="M{f(a[0])} {f(a[1])} L{f(b[0])} {f(b[1])}" stroke="{color}" stroke-width="{f(rnd.uniform(w*0.5, w))}" stroke-linecap="round"/>')
    return ''.join(o)

def impact(cx, cy, r, color='#FFFFFF', n=12, rot=0):
    pts = []
    for i in range(2 * n):
        a = math.radians(rot + i * 180 / n); rr = r if i % 2 == 0 else r * (0.45 + 0.12 * ((i // 2) % 2))
        pts.append(f'{f(cx + rr * math.cos(a))} {f(cy + rr * math.sin(a))}')
    return f'<path d="M{" L".join(pts)} Z" fill="{color}" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>'

def sfx(text, x, y, size, rot=-8, fill='#FFFFFF', stroke=INK, sw=None):
    sw = sw or size * 0.16
    return (f'<text x="{f(x)}" y="{f(y)}" transform="rotate({rot} {f(x)} {f(y)})" font-family="Noto Sans CJK JP" font-weight="900" font-size="{size}" '
            f'text-anchor="middle" fill="{fill}" stroke="{stroke}" stroke-width="{f(sw)}" stroke-linejoin="round" paint-order="stroke">{text}</text>')
