"""Draws the picture at the top of the church's website: Wellington's harbour late on a Sunday afternoon, seen from a hill.
Everything is drawn here (no photo): python3 tools/harbour.py > public/img/harbour.svg
The sign of the page stands on the left, so the view opens on the right: the sun, the ferry, and the houses on their hill."""
import random, math
R = random.Random(516); W, H = 1600, 900; o = []
def P(pts, fill, extra=''): o.append('<path d="M%sZ" fill="%s"%s/>' % ('L'.join('%.0f %.0f' % p for p in pts), fill, extra))
def ridge(y, amp, seed, step=40):
    r = random.Random(seed); f = [(r.uniform(.6, 1.4) * k, r.uniform(0, 6.28), amp / (k ** .9)) for k in (1, 2, 3.7, 6.1, 11)]
    return [(x, y + sum(a * math.sin(w * x / W * 6.28 + p) for w, p, a in f)) for x in range(-20, W + step, step)]
def hill(line, fill, bottom=H): P([(line[0][0], bottom)] + line + [(line[-1][0], bottom)], fill)
def at(line, x):
    line = sorted(line)
    for (a, b), (c, d) in zip(line, line[1:]):
        if a <= x <= c: return b + (d - b) * (x - a) / (c - a)
    return line[-1][1]
o.append('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">' % (W, H, W, H))
o.append('<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fb1d6"/><stop offset=".45" stop-color="#b9dbe2"/><stop offset=".72" stop-color="#fbe3b4"/><stop offset="1" stop-color="#f7bd76"/></linearGradient>'
         '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb7bf"/><stop offset="1" stop-color="#2c7187"/></linearGradient>'
         '<radialGradient id="glow"><stop offset="0" stop-color="#fff6da" stop-opacity=".95"/><stop offset=".35" stop-color="#ffe9b0" stop-opacity=".5"/><stop offset="1" stop-color="#ffe0a0" stop-opacity="0"/></radialGradient></defs>')
o.append('<path fill="url(#sky)" d="M0 0H%dV520H0z"/>' % W)
SX, SY = 1034, 292
o.append('<circle cx="%d" cy="%d" r="250" fill="url(#glow)"/><circle cx="%d" cy="%d" r="36" fill="#fff8e2"/>' % (SX, SY, SX, SY))
# clouds: flat underneath, blown along by the wind
def cloud(x, y, s, seed):
    r = random.Random(seed); n = 5; parts = ['<path d="M%.0f %.0fh%.0f" stroke="#fff" stroke-width="%.0f" stroke-linecap="round"/>' % (x - 62 * s, y - 7 * s, 124 * s, 14 * s)]
    for i in range(n):
        t = i / (n - 1); rr = (13 + 19 * math.sin(math.pi * (.16 + .7 * t)) + r.uniform(-3, 3)) * s; parts.append('<circle cx="%.0f" cy="%.0f" r="%.0f"/>' % (x + (-50 + 98 * t) * s, y - rr * .82, rr * .82))
    parts.append('<path d="M%.0f %.0fh%.0f" stroke="#fff" stroke-width="%.0f" stroke-linecap="round"/>' % (x + 50 * s, y - 4 * s, 60 * s, 8 * s))
    o.append('<g fill="#fff" opacity=".72">' + ''.join(parts) + '</g>')
clip = len(o)
for a in ((1330, 214, 1.05, 3), (1190, 158, .55, 5), (820, 186, .8, 8), (250, 196, 1.0, 11), (560, 150, .6, 14), (1530, 150, .7, 17)): cloud(*a)
hill(ridge(362, 15, 3), '#8fb0bd', 520); hill(ridge(392, 17, 8), '#6f9aaa', 520)
o.append('<path fill="url(#sea)" d="M0 428H%dV780H0z"/>' % W)
# the sun on the water
for i in range(48):
    y = 434 + i * 6.4; s = 12 + i * 2.7; x = SX + R.uniform(-s, s) * .8; w = R.uniform(16, 60) * (0.5 + i / 32)
    o.append('<path d="M%.0f %.0fh%.0f" stroke="#ffe9b8" stroke-width="%.1f" stroke-linecap="round" stroke-opacity="%.2f"/>' % (x - w / 2, y, w, 1.6 + i * .05, R.uniform(.35, .8)))
for i in range(46):
    y = R.uniform(446, 720); w = R.uniform(20, 70); o.append('<path d="M%.0f %.0fh%.0f" stroke="#d6eef0" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".28"/>' % (R.uniform(0, W), y, w))
# the ferry, and the sails
o.append('<g transform="translate(1148 452)"><path d="M0 14h104l-9 13H11z" fill="#1d3b53"/><path d="M10 3h82v11H8z" fill="#fff"/><path d="M26 -6h50v9H24z" fill="#f3f6f6"/><path d="M58 -17h11v11H58z" fill="#c2342a"/><path d="M14 7h74" stroke="#7fa6b5" stroke-width="2.4" stroke-dasharray="4 4"/><path d="M-22 27h170" stroke="#e8f6f6" stroke-width="2" stroke-opacity=".5"/></g>')
for x, y, s in ((958, 512, .95), (1086, 548, 1.25), (926, 470, .6), (700, 500, .9)): o.append('<g transform="translate(%d %d) scale(%s)"><path d="M0 -34v30h20z" fill="#fff"/><path d="M-3 -28v24h-14z" fill="#f5f0e2"/><path d="M-18 -2h40l-6 7h-28z" fill="#7b2230"/></g>' % (x, y, s))
# the hill on the right with its houses, down to the parade along the water
TIP = 1172
far = [(x, 588 - 196 * (1 - math.exp(-(max(0, x - TIP) / 190) ** 1.25)) - 14 * math.sin((x - TIP) / 74) * min(1, (x - TIP) / 160)) for x in range(TIP, 1650, 15)]
shore = [(TIP, 590), (1206, 603), (1258, 612), (1312, 620), (1362, 638), (1420, 654), (1482, 664), (1545, 690), (1645, 730)]
P(far + [(x + 4, y + 11) for x, y in reversed(shore)], '#3c6f78', ' fill-opacity=".5"')          # its own reflection
P(far + list(reversed(shore)), '#4f8076')
o.append('<path d="M%s" stroke="#e9dfc6" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' % 'L'.join('%d %d' % p for p in shore))
def house(x, y, s, wall, roof, dark='#5b7480'):
    w, h = 15 * s, 9 * s; o.append('<path d="M%.0f %.0fh%.0fv%.0fh-%.0fz" fill="%s"/><path d="M%.0f %.0fl%.0f -%.0fl%.0f %.0fz" fill="%s"/>' % (x, y - h, w, h, w, wall, x - 1.6 * s, y - h, w / 2 + 1.6 * s, 6.5 * s, w / 2 + 1.6 * s, 6.5 * s, roof))
    for k in (.22, .62): o.append('<path d="M%.1f %.1fh%.1fv%.1fh-%.1fz" fill="%s"/>' % (x + w * k, y - h * .68, 2.6 * s, 3.4 * s, 2.6 * s, dark))
WALL = ['#fdfaf0', '#f6ecd2', '#e9f0ee', '#f4d9b4', '#dfe9ea']; ROOF = ['#a63b2e', '#7f8f94', '#4c6b62', '#b5622f', '#8b2f3a', '#5f7f8c']
size = lambda y: .84 + (y - 380) / 290
put = []
for _ in range(2400):
    x = R.uniform(TIP + 40, 1592); y0 = at(far, x); y1 = at(shore, x) - 10
    if y1 < y0 + 24: continue
    y = R.uniform(y0 + 22, y1); s = size(y)
    if any(abs(x - a) < 19.5 * s and abs(y - b) < 15.5 * s for a, b in put) or len(put) > 125: continue
    put.append((x, y))
for x, y in sorted(put, key=lambda p: p[1]):
    s = size(y)
    if R.random() < .55: o.append('<circle cx="%.0f" cy="%.0f" r="%.0f" fill="%s"/>' % (x - 6 * s, y - 2 * s, R.uniform(5, 9) * s, R.choice(['#3f6d60', '#467a69', '#35604f'])))
    house(x, y, s, R.choice(WALL), R.choice(ROOF))
# the bush on the left, behind the sign
left = [(x, 470 + 250 * (1 - math.exp(-(max(0, x + 20) / 330) ** 1.5)) + 8 * math.sin(x / 40)) for x in range(-20, 760, 20)]
hill(left, '#3b6b57', 780)
for _ in range(190):
    x = R.uniform(-10, 640); y = R.uniform(at(left, x) - 2, at(left, x) + 110); o.append('<circle cx="%.0f" cy="%.0f" r="%.0f" fill="%s"/>' % (x, y, R.uniform(9, 20), R.choice(['#33604d', '#2d5745', '#417560'])))
# the ground we stand on
G = '#1f4a39'; near = [(x, 752 - 22 * math.sin(x / W * 3.14159) - 7 * math.sin(x / 130)) for x in range(-20, W + 40, 40)]
hill([(x, y - 16) for x, y in near], '#2c5f49'); hill(near, G)
def flax(x, y, s, seed):
    r = random.Random(seed); L = []
    for i in range(17):
        a = -1.25 + 2.5 * i / 16 + r.uniform(-.06, .06); l = s * (150 - 46 * abs(a)) * r.uniform(.86, 1.1); bx = x + 17 * s * a
        tx, ty = bx + l * math.sin(a), y - l * math.cos(a) * .98; mx, my = bx + l * .52 * math.sin(a * .72), y - l * .6; q = 4.6 * s
        L.append((abs(a), '<path d="M%.1f %.1fQ%.1f %.1f %.1f %.1fQ%.1f %.1f %.1f %.1fz" fill="%s"/>' % (bx - q, y, mx - q, my, tx, ty, mx + q, my, bx + q, y, r.choice(['#2f6a4c', '#3a7a58', '#27593f', '#4b8a63']))))
    for dx, h in ((-7, 205), (15, 178)):          # the flower stalks
        o.append('<path d="M%.0f %.0fq%.0f %.0f %.0f %.0f" stroke="#5c2a2b" stroke-width="%.1f" fill="none"/>' % (x + dx * s, y, dx * .5 * s, -h * .5 * s, dx * 1.9 * s, -h * s, 3 * s))
        for k in range(7): o.append('<path d="M%.0f %.0fl%.0f %.0f" stroke="#8e3b33" stroke-width="%.1f" stroke-linecap="round"/>' % (x + dx * s * (1 + 1.6 * (.62 + k * .055)), y - h * s * (.6 + k * .062), (7 if k % 2 else -7) * s, -6 * s, 3.4 * s))
    o.extend(p for _, p in sorted(L, reverse=True))
flax(1494, 822, 1.2, 4); flax(1582, 836, .95, 9); flax(46, 812, 1.0, 6)
o.append('</svg>'); print(''.join(o))
