"""Down for the Count — the flat, minimal cast (redesign).
No outlines, no shading: flat colour blocks, dot eyes, simple rounded limbs, and one strong prop per wrestler so each
reads at a glance:
  Big Moe      barrel-chested strongman, bald, huge mustache, blue singlet
  Rocket Ruiz  small and quick, spiky hair, aviator goggles, orange suit with a star
  The Duchess  tall, crown, long ponytail and a purple cape
  Hacksaw Hal  lanky, green mohawk, black shades
  the ref      striped shirt and a bow tie
Uses the same skeleton and pose dictionaries as anime.py, so the move scenes work unchanged."""
import math
import anime as A
from anime import skeleton, vec, add, f, smooth, uid

NAVY = '#23264A'
PINK = '#FF8FA3'

# proportions: head radius R, torso width tw and length tl, limb scale k, and limb thickness
BUILD = {
    'moe':     dict(R=37, tw=104, tl=66, k=1.18, arm=19, leg=23),
    'rocket':  dict(R=37, tw=58, tl=52, k=0.96, arm=12, leg=15),
    'duchess': dict(R=35, tw=50, tl=58, k=1.04, arm=11, leg=14),
    'hal':     dict(R=36, tw=56, tl=62, k=1.12, arm=12, leg=15),
    'ref':     dict(R=37, tw=56, tl=54, k=1.0, arm=12, leg=15),
}
for _n, _b in BUILD.items():
    A.CAST[_n].update(R=_b['R'], tw=_b['tw'], tl=_b['tl'], k=_b['k'])
CAST = A.CAST

PAL = {
    'moe':     dict(skin='#E9B48A', hair=NAVY, suit='#2F6BFF', trim='#E8303F', boots='#E8303F'),
    'rocket':  dict(skin='#F2C6A0', hair=NAVY, suit='#FF8A1F', trim='#FFC93C', boots='#2F6BFF'),
    'duchess': dict(skin='#F9DCCB', hair='#B7A4FF', suit='#7E57F2', trim='#FFC23C', boots='#FFC23C', cape='#4B2FA8'),
    'hal':     dict(skin='#9A6242', hair='#2FB45A', suit=NAVY, trim='#2FB45A', boots='#2FB45A'),
    'ref':     dict(skin='#EFC39C', hair='#4A3428', suit='#FFFFFF', trim=NAVY, boots=NAVY),
}
OUTFIT = {'moe': ('singlet', 'trunks'), 'rocket': ('suit', 'tights'), 'duchess': ('leotard', 'bare'),
          'hal': ('bare', 'trunks'), 'ref': ('ref', 'trousers')}

def line(pts, w, col):
    d = 'M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in pts)
    return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{f(w)}" stroke-linecap="round" stroke-linejoin="round"/>'

def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)

def limbs(name, J, side):
    b = BUILD[name]; p = PAL[name]; k = b['k']; top, legs = OUTFIT[name]
    dim = (lambda col: A.shade(col, 0.16)) if side == 'f' else (lambda col: col)
    hp, kn, ft = J['hp' + side], J['kn' + side], J['ft' + side]
    legcol = {'tights': p['suit'], 'trousers': p['trim']}.get(legs, p['skin'])
    toe = add(ft, vec(J['la' + side][1] + 90, 13 * k))
    boot_top = lerp(kn, ft, 0.45)
    leg = (line([hp, kn, ft], b['leg'], dim(legcol)) + line([boot_top, ft], b['leg'] + 2, dim(p['boots'])) +
           line([ft, toe], b['leg'] + 1, dim(p['boots'])))
    sh, el, ha = J['sh' + side], J['el' + side], J['ha' + side]
    sleeve = top in ('ref', 'suit')
    arm = line([sh, el, ha], b['arm'], dim(p['skin'])) + f'<circle cx="{f(ha[0])}" cy="{f(ha[1])}" r="{f(b["arm"] * 0.68)}" fill="{dim(p["skin"])}"/>'
    if sleeve: arm += line([sh, lerp(sh, el, 0.55)], b['arm'] + 3, dim(p['suit']))
    return leg, arm

def frame(name, J, pose):
    c = CAST[name]; t = pose.get('t', 0)
    perp = vec(90 - t, 1); up = vec(180 - t, 1)
    def P(a, v): return (J['hip'][0] + perp[0] * a + up[0] * v, J['hip'][1] + perp[1] * a + up[1] * v)
    return P

def cape(name, J, pose):
    if name != 'duchess': return ''
    c = CAST[name]; w, L = c['tw'], c['tl']; P = frame(name, J, pose)
    pts = [P(w * 0.2, L + 2), P(-w * 0.45, L + 2), P(-w * 1.05, L * 0.15), P(-w * 0.85, -L * 0.25), P(-w * 0.5, -L * 0.05), P(-w * 0.1, L * 0.55)]
    return f'<path d="{smooth(pts, k=0.18)}" fill="{PAL[name]["cape"]}"/>'

def torso(name, J, pose):
    c = CAST[name]; p = PAL[name]; w, L = c['tw'], c['tl']; top, legs = OUTFIT[name]
    P = frame(name, J, pose)
    if name == 'moe':   # barrel chest and a round belly out front
        pts = [P(-w*.3, L + 2), P(-w*.48, L - 16), P(-w*.42, 4), P(-w*.26, -12), P(w*.3, -12), P(w*.56, 8), P(w*.56, L * .5), P(w*.46, L - 12), P(w*.3, L + 2)]
    elif name == 'duchess':   # narrow waist
        pts = [P(-w*.3, L + 2), P(-w*.44, L - 14), P(-w*.32, L * .45), P(-w*.42, 4), P(-w*.3, -12), P(w*.3, -12), P(w*.42, 4), P(w*.34, L * .45), P(w*.46, L - 14), P(w*.3, L + 2)]
    else:   # a V from the shoulders
        pts = [P(-w*.32, L + 2), P(-w*.48, L - 14), P(-w*.36, 6), P(-w*.28, -12), P(w*.28, -12), P(w*.38, 6), P(w*.52, L - 16), P(w*.32, L + 2)]
    d = smooth(pts, k=0.2)
    cid = uid('ft')
    o = [f'<clipPath id="{cid}"><path d="{d}"/></clipPath><path d="{d}" fill="{p["skin"]}"/>']
    def band(v0, v1, col):
        q = [P(-w * 1.2, v0), P(w * 1.2, v0), P(w * 1.2, v1), P(-w * 1.2, v1)]
        return '<path d="M' + ' L'.join(f'{f(x)} {f(y)}' for x, y in q) + f' Z" fill="{col}"/>'
    inner = []
    if top == 'leotard': inner += [band(-30, L - 14, p['suit']), band(L * 0.44, L * 0.44 + 7, p['trim'])]
    elif top == 'singlet':
        inner.append(band(-30, L * 0.66, p['suit']))
        a0, a1 = P(-w * .05, L * 0.6), P(w * .02, L + 6)
        inner.append(f'<path d="M{f(a0[0])} {f(a0[1])} L{f(a1[0])} {f(a1[1])}" stroke="{p["suit"]}" stroke-width="{f(w * 0.2)}"/>')
    elif top == 'suit':
        inner.append(band(-30, L + 10, p['suit']))
        sx, sy = P(w * .2, L * .55)
        r = w * 0.16
        star = ' '.join(f'{f(sx + math.cos(math.radians(-90 + i * 36)) * (r if i % 2 == 0 else r * 0.45))},{f(sy + math.sin(math.radians(-90 + i * 36)) * (r if i % 2 == 0 else r * 0.45))}' for i in range(10))
        inner.append(f'<polygon points="{star}" fill="{p["trim"]}"/>')
    elif top == 'ref':
        inner.append(band(-30, L + 10, '#FFFFFF'))
        for i in range(-4, 5):
            a0, a1 = P(i * 12, -30), P(i * 12, L + 10)
            inner.append(f'<path d="M{f(a0[0])} {f(a0[1])} L{f(a1[0])} {f(a1[1])}" stroke="{NAVY}" stroke-width="5.5"/>')
    if legs == 'trunks': inner += [band(-30, 12, p['suit']), band(12, 17, p['trim'])]
    if legs == 'tights' and top != 'suit': inner += [band(-30, 12, p['suit'])]
    if legs == 'trousers': inner.append(band(-30, 4, p['trim']))
    o.append(f'<g clip-path="url(#{cid})">{"".join(inner)}</g>')
    if top == 'ref':   # bow tie at the collar
        bx, by = P(w * .22, L - 2)
        o.append(f'<g transform="translate({f(bx)} {f(by)})"><path d="M-9 -6 L0 0 L-9 6 Z M9 -6 L0 0 L9 6 Z" fill="{NAVY}"/><circle r="3" fill="{NAVY}"/></g>')
    return ''.join(o)

def hips(name, J):
    b = BUILD[name]; p = PAL[name]; top, legs = OUTFIT[name]
    if legs not in ('trunks', 'tights') and top != 'leotard': return ''
    col = p['suit']
    return ''.join(line([J['hp' + s], lerp(J['hp' + s], J['kn' + s], 0.4)], b['leg'] + 8, A.shade(col, 0.16) if s == 'f' else col) for s in ('f', 'n'))

def head(name, J, pose):
    c = CAST[name]; p = PAL[name]; R = c['R']; hx, hy = J['head']
    expr = pose.get('expr', 'fierce'); tilt = pose.get('t', 0) + pose.get('hd', 0)
    P = lambda x, y: f'{f(R*x)} {f(R*y)}'
    hair, skin = p['hair'], p['skin']
    g = [f'<g transform="translate({f(hx)} {f(hy)}) rotate({f(tilt)})">']
    # behind the head
    if name == 'duchess':
        g.append(f'<path d="M{P(-0.5,-0.8)} C{P(-1.6,-1.2)} {P(-2.3,0.1)} {P(-1.8,1.7)} C{P(-1.6,0.9)} {P(-1.35,0.1)} {P(-0.75,-0.2)} Z" fill="{hair}"/>'
                 f'<circle cx="{f(-R*0.72)}" cy="{f(-R*0.62)}" r="{f(R*0.22)}" fill="{p["trim"]}"/>')
    if name == 'rocket':
        g.append(f'<path d="M{P(0.55,-0.75)} L{P(0.35,-1.45)} L{P(0.0,-1.0)} L{P(-0.4,-1.55)} L{P(-0.6,-0.95)} L{P(-1.4,-1.15)} '
                 f'L{P(-1.05,-0.45)} L{P(-1.55,-0.15)} L{P(-0.95,0.2)} L{P(-0.4,0.0)} Z" fill="{hair}"/>')
    g.append(f'<circle r="{f(R)}" fill="{skin}"/>')
    g.append(f'<ellipse cx="{f(-R*0.62)}" cy="{f(R*0.12)}" rx="{f(R*0.15)}" ry="{f(R*0.2)}" fill="{A.shade(skin, 0.08)}"/>')   # ear
    # hair and hats
    if name == 'rocket':
        g.append(f'<path d="M{P(-1.0,0.1)} C{P(-1.08,-1.15)} {P(1.08,-1.2)} {P(1.0,-0.2)} L{P(0.75,-0.38)} L{P(0.55,-0.12)} L{P(0.35,-0.42)} L{P(0.1,-0.15)} L{P(-0.15,-0.45)} L{P(-0.45,-0.1)} Z" fill="{hair}"/>')
        # aviator goggles pushed up on the forehead
        g.append(f'<path d="M{P(-1.0,-0.5)} Q{P(0,-0.9)} {P(1.0,-0.52)}" fill="none" stroke="{A.shade("#8A5A3A", 0)}" stroke-width="{f(R*0.13)}"/>')
        for gx in (0.12, 0.6):
            g.append(f'<circle cx="{f(R*gx)}" cy="{f(-R*0.62)}" r="{f(R*0.21)}" fill="#8A5A3A"/><circle cx="{f(R*gx)}" cy="{f(-R*0.62)}" r="{f(R*0.13)}" fill="#9FE3FF"/>'
                     f'<circle cx="{f(R*(gx-0.05))}" cy="{f(-R*0.67)}" r="{f(R*0.04)}" fill="#FFFFFF"/>')
    elif name == 'duchess':
        g.append(f'<path d="M{P(-1.0,0.2)} C{P(-1.1,-1.15)} {P(1.08,-1.22)} {P(1.02,-0.1)} C{P(0.7,-0.5)} {P(0.25,-0.55)} {P(-0.1,-0.35)} C{P(-0.35,-0.2)} {P(-0.5,0.05)} {P(-0.55,0.3)} Z" fill="{hair}"/>')
        g.append(f'<path d="M{P(-0.42,-0.86)} L{P(-0.36,-1.38)} L{P(-0.14,-1.08)} L{P(0.04,-1.5)} L{P(0.22,-1.08)} L{P(0.44,-1.36)} L{P(0.48,-0.86)} Z" fill="{p["trim"]}"/>'
                 f'<circle cx="{f(R*0.04)}" cy="{f(-R*1.02)}" r="{f(R*0.07)}" fill="#E8303F"/>')
    elif name == 'hal':
        g.append(f'<path d="M{P(0.55,-0.8)} L{P(0.42,-1.5)} L{P(0.15,-1.05)} L{P(-0.15,-1.75)} L{P(-0.4,-1.05)} L{P(-0.8,-1.6)} L{P(-0.85,-0.95)} '
                 f'L{P(-1.3,-1.15)} L{P(-0.95,-0.55)} C{P(-0.6,-1.0)} {P(0.1,-1.05)} {P(0.55,-0.8)} Z" fill="{hair}"/>')
    elif name == 'ref':
        g.append(f'<path d="M{P(-1.0,0.15)} C{P(-1.1,-1.15)} {P(1.06,-1.2)} {P(1.0,-0.25)} C{P(0.5,-0.6)} {P(-0.1,-0.5)} {P(-0.45,-0.2)} L{P(-0.55,0.2)} Z" fill="{hair}"/>')
    elif name == 'moe':
        g.append(f'<ellipse cx="{f(-R*0.1)}" cy="{f(-R*0.62)}" rx="{f(R*0.5)}" ry="{f(R*0.16)}" fill="#FFFFFF" opacity=".35"/>')   # a shine on the bald head
    # face
    e1, e2, ey = 0.12, 0.62, 0.12
    er = R * 0.09
    if name == 'hal' and expr not in ('dizzy',):
        g.append(f'<path d="M{P(-0.12,ey-0.16)} L{P(0.92,ey-0.16)} Q{P(0.9,ey+0.2)} {P(0.66,ey+0.2)} Q{P(0.45,ey+0.18)} {P(0.38,ey+0.02)} '
                 f'Q{P(0.3,ey+0.2)} {P(0.08,ey+0.2)} Q{P(-0.14,ey+0.18)} {P(-0.12,ey-0.16)} Z" fill="{NAVY}"/>'
                 f'<path d="M{P(0.02,ey-0.06)} L{P(0.14,ey-0.06)}" stroke="#FFFFFF" stroke-width="{f(R*0.06)}" stroke-linecap="round"/>')
    elif expr == 'ouch':
        for ex in (e1, e2):
            g.append(f'<path d="M{P(ex-0.1,ey-0.11)} L{P(ex+0.07,ey)} L{P(ex-0.1,ey+0.11)}" fill="none" stroke="{NAVY}" stroke-width="{f(R*0.075)}" stroke-linecap="round" stroke-linejoin="round"/>')
    elif expr == 'dizzy':
        for ex in (e1, e2):
            cx, cy = R * ex, R * ey
            g.append(f'<path d="M{f(cx)} {f(cy)} m0 -1 a2 2 0 1 1 -2.5 2.5 a5 5 0 1 1 5 -6" fill="none" stroke="{NAVY}" stroke-width="{f(R*0.055)}" stroke-linecap="round"/>')
    else:
        for ex in (e1, e2):
            g.append(f'<ellipse cx="{f(R*ex)}" cy="{f(R*ey)}" rx="{f(er)}" ry="{f(er*1.3)}" fill="{NAVY}"/>')
    if name == 'moe' or expr in ('fierce', 'focus'):
        bw = R * (0.11 if name == 'moe' else 0.065)
        g.append(f'<path d="M{P(e1-0.16,ey-0.3)} L{P(e1+0.14,ey-0.18)} M{P(e2-0.12,ey-0.18)} L{P(e2+0.14,ey-0.3)}" stroke="{NAVY}" stroke-width="{f(bw)}" stroke-linecap="round"/>')
    g.append(f'<circle cx="{f(R*0.0)}" cy="{f(R*0.42)}" r="{f(R*0.11)}" fill="{PINK}" opacity=".55"/>')
    mx, my = 0.4, 0.5
    if name == 'moe':   # the handlebar mustache
        g.append(f'<path d="M{P(mx,my-0.12)} C{P(mx-0.15,my-0.24)} {P(mx-0.45,my-0.2)} {P(mx-0.5,my-0.02)} C{P(mx-0.55,my+0.1)} {P(mx-0.68,my+0.06)} {P(mx-0.66,my-0.08)} '
                 f'C{P(mx-0.62,my+0.16)} {P(mx-0.4,my+0.14)} {P(mx-0.25,my+0.02)} C{P(mx-0.15,my-0.04)} {P(mx-0.05,my-0.02)} {P(mx,my-0.02)} '
                 f'C{P(mx+0.05,my-0.02)} {P(mx+0.15,my-0.04)} {P(mx+0.25,my+0.02)} C{P(mx+0.4,my+0.14)} {P(mx+0.62,my+0.16)} {P(mx+0.66,my-0.08)} '
                 f'C{P(mx+0.68,my+0.06)} {P(mx+0.55,my+0.1)} {P(mx+0.5,my-0.02)} C{P(mx+0.45,my-0.2)} {P(mx+0.15,my-0.24)} {P(mx,my-0.12)} Z" fill="{NAVY}"/>')
        my += 0.1
    if expr in ('shock', 'ouch'):
        g.append(f'<ellipse cx="{f(R*mx)}" cy="{f(R*(my+0.04))}" rx="{f(R*0.07)}" ry="{f(R*0.1)}" fill="{NAVY}"/>')
    elif expr in ('grin', 'fierce'):
        g.append(f'<path d="M{P(mx-0.14,my-0.02)} Q{P(mx,my+0.16)} {P(mx+0.14,my-0.02)} Z" fill="{NAVY}"/>')
    elif expr == 'dizzy':
        g.append(f'<path d="M{P(mx-0.12,my+0.02)} q{f(R*0.06)} {f(-R*0.06)} {f(R*0.12)} 0 t{f(R*0.12)} 0" fill="none" stroke="{NAVY}" stroke-width="{f(R*0.05)}" stroke-linecap="round"/>')
    else:
        g.append(f'<path d="M{P(mx-0.09,my)} L{P(mx+0.09,my)}" stroke="{NAVY}" stroke-width="{f(R*0.055)}" stroke-linecap="round"/>')
    g.append('</g>')
    return ''.join(g)

def character(name, pose, style=None):
    J = skeleton(name, pose)
    s = pose.get('scale', 1); fc = pose.get('face', 1)
    legF, armF = limbs(name, J, 'f')
    legN, armN = limbs(name, J, 'n')
    c = CAST[name]
    neck = line([J['neck'], add(J['neck'], vec(180 - pose.get('t', 0), c['R'] * 0.4))], c['tw'] * 0.3, PAL[name]['skin'])
    core = legF + legN + hips(name, J) + torso(name, J, pose)
    if pose.get('arm_behind_head'):
        body = cape(name, J, pose) + armF + core + armN + neck + head(name, J, pose)
    else:
        body = cape(name, J, pose) + armF + core + neck + head(name, J, pose) + armN
    return f'<g transform="translate({f(pose["x"])} {f(pose["y"])}) scale({f(s * fc)} {f(s)})">{body}</g>'
