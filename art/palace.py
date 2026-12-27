"""Original Heavenly Palace (天宫) model for the website background.

Builds every hall from code and renders it with Blender's Cycles.
Needs: pip install bpy==4.5.14 (Python 3.11)
Run:   python palace.py LAYER OUT.png WIDTH SAMPLES     LAYER = main | far | gate | ring
"""
import math, sys
import bpy
import numpy as np

PI = math.pi


class Build:
    """Collects geometry by material, then makes one object for each."""

    def __init__(self):
        self.v, self.f, self.n = {}, {}, {}
        self.at = (0, 0, 0, 1, 0)       # x, y, z, scale, turn

    def add(self, mat, verts, faces):
        v = np.asarray(verts, float).reshape(-1, 3)
        x, y, z, s, a = self.at
        c, q = math.cos(a), math.sin(a)
        w = np.stack([x + s*(v[:, 0]*c - v[:, 1]*q), y + s*(v[:, 0]*q + v[:, 1]*c), z + s*v[:, 2]], 1)
        k = self.n.get(mat, 0)
        self.v.setdefault(mat, []).append(w)
        self.f.setdefault(mat, []).extend(tuple(i + k for i in f) for f in faces)
        self.n[mat] = k + len(w)

    def box(self, mat, x, y, z, w, d, h, top=1.0):
        a, b = w/2, d/2
        v = [(x+i*a*s, y+j*b*s, z+k) for k, s in ((0, 1), (h, top)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.add(mat, v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])

    def tube(self, mat, pts, r, n=8):
        p = np.asarray(pts, float)
        r = np.broadcast_to(r, len(p))
        t = np.gradient(p, axis=0)
        t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
        up = np.where(np.abs(t[:, 2:3]) > .95, [[1., 0, 0]], [[0., 0, 1]])
        a = np.cross(t, up); a /= np.linalg.norm(a, axis=1)[:, None]
        b = np.cross(a, t)
        v = [p[i] + r[i]*(math.cos(2*PI*j/n)*a[i] + math.sin(2*PI*j/n)*b[i]) for i in range(len(p)) for j in range(n)]
        f = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j) for i in range(len(p)-1) for j in range(n)]
        f += [tuple(range(n))[::-1], tuple((len(p)-1)*n+j for j in range(n))]
        self.add(mat, v, f)

    def grid(self, mat, P):
        a, b = P.shape[:2]
        f = [(i*b+j, (i+1)*b+j, (i+1)*b+j+1, i*b+j+1) for i in range(a-1) for j in range(b-1)]
        self.add(mat, P, f)

    def finish(self, mats):
        for m, v in self.v.items():
            me = bpy.data.meshes.new(m)
            me.from_pydata(np.concatenate(v).tolist(), [], self.f[m])
            me.materials.append(mats[m])
            if m in ('tile', 'gold', 'red', 'rock'):
                me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
            me.validate()
            ob = bpy.data.objects.new(m, me)
            bpy.context.collection.objects.link(ob)
            if m in ('tile', 'gold', 'red'):
                mod = ob.modifiers.new('e', 'EDGE_SPLIT'); mod.split_angle = math.radians(50)


def roof(b, z, A, B, R, H, lift, pitch=.42, crest=True, cut=1.0):
    """Curved, tiled hip roof. A, B: half width and depth at the eaves; R: half ridge; cut < 1 leaves a skirt roof."""
    prof = lambda t: H*(.42*t + .58*t**2.2)
    raised = lambda u, t: lift*np.abs(u)**5*(1-t)**2.2

    def slope(L, Rl, D, turn):
        n = max(8, int(2*L/pitch))*8
        x = np.linspace(-L, L, n+1)
        tm = np.minimum(cut, np.where(np.abs(x) <= Rl, 1, (L-np.abs(x))/(L-Rl+1e-6)))
        s = np.linspace(0, 1, 22)
        t = tm[:, None]*s[None]
        half = L*(1-t) + Rl*t
        u = np.clip(x[:, None]/np.maximum(half, 1e-3), -1, 1)
        rib = np.maximum(0, np.cos(2*PI*x/pitch))**.6*.13
        out = 1 + .05*np.abs(u)**6*(1-t)**3
        steps = .035*((s*21*1.5) % 1.0)[None]
        P = np.stack([x[:, None]*out, -D*(1-t)*out, z + prof(t) + raised(u, t) + rib[:, None] - steps], 2)
        Q = np.stack([x[::8, None]*out[::8], -D*(1-t[::8]*.45)*out[::8], z - .32 + raised(u[::8], 0*t[::8])*(1-s) + .5*s*tm[::8, None]], 2)
        for M, mat in ((P, 'tile'), (Q, 'under')):
            for k in (0, 2):
                M2 = M.copy()
                a = turn + k*PI/2
                M2[..., 0], M2[..., 1] = M[..., 0]*math.cos(a)-M[..., 1]*math.sin(a), M[..., 0]*math.sin(a)+M[..., 1]*math.cos(a)
                b.grid(mat, M2)
        e = P[:, 0]
        for k in (0, 2):
            a = turn + k*PI/2
            ex = np.stack([e[:, 0]*math.cos(a)-e[:, 1]*math.sin(a), e[:, 0]*math.sin(a)+e[:, 1]*math.cos(a), z+raised(u[:, 0], 0*t[:, 0])-.12], 1)
            b.tube('gold', ex[::4], .13, 6)
            b.tube('teal', ex[::4]*[.975, .975, 1]-[0, 0, .3], .13, 4)

    slope(A, R, B, 0)
    # side slopes: ridge end sits at R, so build them in place
    n = max(8, int(2*B/pitch))*8
    y = np.linspace(-B, B, n+1)
    tm = np.minimum(cut, (B-np.abs(y))/B)
    s = np.linspace(0, 1, 22)
    t = tm[:, None]*s[None]
    u = np.clip(y[:, None]/np.maximum(B*(1-t), 1e-3), -1, 1)
    out = 1 + .05*np.abs(u)**6*(1-t)**3
    rib = np.maximum(0, np.cos(2*PI*y/pitch))**.6*.13
    for sg in (-1, 1):
        P = np.stack([sg*(A*(1-t)+R*t)*out, y[:, None]*out*sg, z+prof(t)+raised(u, t)+rib[:, None]], 2)
        b.grid('tile', P)
        Q = np.stack([sg*(A*(1-t*.45)+R*t*.45)*out, y[:, None]*out*sg, z-.32+raised(u, 0*t)*(1-s)+.5*t], 2)
        b.grid('under', Q)
        b.tube('gold', np.stack([P[::4, 0, 0], P[::4, 0, 1], z+raised(u[::4, 0], 0*t[::4, 0])-.12], 1), .13, 6)
    # hip ridges with their row of small guardian figures
    t = np.linspace(-.035, cut, 26)
    for i in (-1, 1):
        for j in (-1, 1):
            tt = np.maximum(t, 0)
            o = 1 + .05*(1-tt)**3 + np.maximum(-t, 0)*1.1
            hip = np.stack([i*(A*(1-tt)+R*tt)*o, j*B*(1-tt)*o, z+prof(tt)+raised(1, tt)+.24+np.maximum(-t, 0)*9], 1)
            b.tube('gold', hip, np.linspace(.17, .24, 26), 8)
            for k in range(2, 8):
                p = hip[k]
                b.box('gold', p[0], p[1], p[2]+.1, .2, .2, .55, .3)
    if cut >= 1:
        b.box('gold', 0, 0, z+H-.15, 2*R+.6, .5, .75)
        b.box('gold', 0, 0, z+H+.6, 2*R+.4, .7, .16)
        for i in (-1, 1):       # upturned ridge ends
            a = np.linspace(0, 1, 14)
            c = np.stack([i*(R+.1+.9*np.sin(a*2.4)), 0*a, z+H+.2+2.1*a+.0*a], 1)
            c[:, 0] -= i*a**3*1.3
            b.tube('gold', c, .42*(1-a*.8), 8)
        if crest:
            b.tube('gold', [(0, 0, z+H+.6), (0, 0, z+H+1.3), (0, 0, z+H+1.6), (0, 0, z+H+2.1), (0, 0, z+H+3.1)], [.5, .62, .25, .4, .03], 12)


def brackets(b, z, A, B, h=1.1, step=1.05):
    """Tiers of dougong brackets under the eaves."""
    for k in range(3):
        o, zz = .28*k, z+h*k/3
        for sx, L, D in ((0, A, B), (1, B, A)):
            for x in np.arange(-L, L+.01, 2*L/max(1, round(2*L/step))):
                for sg in (-1, 1):
                    m = 'teal' if (round((x+L)/step)+k) % 2 else 'blue'
                    w = .34+.17*k
                    X, Y, W, Dd = (x, sg*(D+o), w, .34) if not sx else (sg*(D+o), x, .34, w)
                    b.box(m, X, Y, zz, W, Dd, h/3*.62)
                    b.box('gold', X, Y, zz+h/3*.62, W*1.12, Dd*1.12, h/3*.16)
    b.box('teal', 0, 0, z, 2*A-.1, 2*B-.1, h)


def storey(b, z, A, B, h, bays):
    """Red columns, painted beams and glowing lattice doors."""
    b.box('dark', 0, 0, z, 2*A-1.2, 2*B-1.2, h)
    xs = np.linspace(-A, A, bays+1)
    ys = np.linspace(-B, B, max(2, round(bays*B/A))+1)
    posts = [(x, s*B) for x in xs for s in (-1, 1)] + [(s*A, y) for y in ys[1:-1] for s in (-1, 1)]
    for x, y in posts:
        b.tube('red', [(x, y, z), (x, y, z+h)], .3, 12)
        b.box('stone', x, y, z, .95, .95, .25)
        b.box('gold', x, y, z+h-1.5, .72, .72, .14)
    for s in (-1, 1):
        for zz, m, hh in ((h-.95, 'teal', .42), (h-.5, 'blue', .4), (h-.56, 'gold', .07), (h-1.02, 'gold', .07), (h-.1, 'gold', .1)):
            b.box(m, 0, s*B, z+zz, 2*A, .4, hh); b.box(m, s*A, 0, z+zz, .4, 2*B, hh)
    def doors(a0, a1, fixed, side):
        w = a1-a0-.62; c = (a0+a1)/2
        n = 4
        def put(m, u, zz, wu, wn, hh, off):
            if side: b.box(m, fixed+off*np.sign(fixed), u, zz, wn, wu, hh)
            else: b.box(m, u, fixed-off, zz, wu, wn, hh)
        put('glow', c, z+1.35, w, .05, h-2.6, -.36)
        put('red', c, z+.2, w, .16, 1.15, -.3)
        for i in range(n+1): put('red', c-w/2+i*w/n, z+.2, .15, .2, h-1.3, -.26)
        for i in range(n*4): put('red', c-w/2+(i+.5)*w/n/4, z+1.35, .035, .1, h-2.6, -.28)
        for zz in np.arange(z+1.55, z+h-1.3, .34): put('red', c, zz, w, .1, .035, -.28)
        put('gold', c, z+1.3, w, .24, .08, -.26); put('gold', c, z+h-1.28, w, .24, .1, -.26)
        for i in range(n): put('gold', c-w/2+(i+.5)*w/n, z+.5, w/n*.55, .2, .5, -.28)
    for i in range(bays): doors(xs[i], xs[i+1], -B, False)
    for i in range(len(ys)-1):
        for s in (-1, 1): doors(ys[i], ys[i+1], s*A, True)


def rail(b, z, A, B, gap=0, step=1.5, mat='stone', h=1.0):
    def run(p, q):
        p, q = np.array(p, float), np.array(q, float)
        L = np.linalg.norm(q-p); n = max(1, round(L/step)); along = abs(q-p)[0] > abs(q-p)[1]
        for i in range(n+1):
            x, y = p+(q-p)*i/n
            b.box(mat, x, y, z, .24, .24, h+.18); b.tube(mat, [(x, y, z+h+.16), (x, y, z+h+.3), (x, y, z+h+.52)], [.1, .17, .04], 8)
        c = (p+q)/2
        for zz, hh, t in ((h-.16, .16, .2), (.08, .5, .1)):
            b.box(mat, c[0], c[1], z+zz, L if along else t, t if along else L, hh)
    if gap:
        run((-A, -B), (-gap, -B)); run((gap, -B), (A, -B))
    else: run((-A, -B), (A, -B))
    run((-A, -B), (-A, B)); run((A, -B), (A, B)); run((-A, B), (A, B))


def terrace(b, z, A, B, h, stair=4.5):
    """Marble platform with rails and a grand stair; returns the top."""
    b.box('stone', 0, 0, z, 2*A, 2*B, h)
    for zz, o, hh in ((0, .5, .5), (.5, .25, .3), (h-.35, .45, .35), (h-.65, .2, .3)):
        b.box('stone', 0, 0, z+zz, 2*(A+o), 2*(B+o), hh)
    for x in np.arange(-A+1.5, A-.5, 3.0):
        if abs(x) > stair+.6: b.box('stone2', x, -B-.03, z+1, 2.2, .1, max(.2, h-1.9))
    rail(b, z+h, A+.2, B+.2, stair)
    if stair:
        n = int(h/.2)
        for i in range(n):
            b.box('stone', 0, -B-.2-(n-i)*.19, z, 2*stair-.6, .4, (i+1)*h/n)
        b.box('stone2', 0, -B-.35-n*.095, z, 1.6, n*.19, .1)
        for sg in (-1, 1):
            for i in range(0, n, 6):
                yy = -B-.2-(n-i)*.19; zz = z+(i+1)*h/n
                b.box('stone', sg*stair, yy, z, .34, .34, zz-z+1.2); b.box('stone', sg*stair, yy+.57, zz-.1+.4, .16, 1.15, .5)
    return z+h


def hall(b, w, d, bays, floors, z=0, h=5.2, plinth=(3.0, 2.2), ext=5):
    A, B = w/2, d/2
    for i, p in enumerate(plinth):
        o = ext*(len(plinth)-i)/len(plinth)+1.5
        z = terrace(b, z, A+o+1.5, B+o+1, p, min(5, A*.35))
    for k in range(floors):
        s = 1-.17*k
        a, c, hh = A*s, B*s, h*(1-.1*k)
        if k:
            b.box('red', 0, 0, z-1.6, 2*a+1.9, 2*c+1.9, 1.7); b.box('gold', 0, 0, z, 2*a+2.3, 2*c+2.3, .14)
            rail(b, z+.1, a+1, c+1, 0, 1.3, 'red', .8)
        storey(b, z, a, c, hh, max(3, bays-2*k))
        z += hh
        brackets(b, z, a+.05, c+.05)
        z += 1.05
        last = k == floors-1
        ov = 3.1-.2*k
        if last: roof(b, z+.2, a+ov, c+ov, a*.62, (c+ov)*.86, 1.7)
        else:
            roof(b, z+.2, a+ov, c+ov, max(.5, a-c*.9), (c+ov)*.72, 1.6, cut=.5)
            z += (c+ov)*.72*.42+.45
    return z


def pagoda(b, r, floors, h=3.6):
    z = terrace(b, 0, r+2.5, r+2.5, 3, 2)
    for k in range(floors):
        s = 1-.1*k
        a = r*s
        storey(b, z, a, a, h*s, 3); z += h*s
        brackets(b, z, a, a, .9, .9); z += .9
        if k < floors-1:
            roof(b, z+.15, a+2, a+2, .1, 3.6, 1.2, .36, cut=.42); z += 1.5
            rail(b, z, a*.9+.8, a*.9+.8, 0, 1.1, 'red', .7)
        else:
            roof(b, z+.15, a+2, a+2, .1, 4.6, 1.3, .36)
            z += 4.6
            q = np.linspace(0, 1, 30)
            b.tube('gold', np.stack([0*q, 0*q, z+q*6], 1), .5*(1-q)*(1+.45*np.sin(q*42))+.03, 12)


def gate(b, w=30, h=17):
    """Memorial archway: the southern gate of heaven."""
    xs = [-w/2, -w*.2, w*.2, w/2]
    tops = [h*.72, h, h, h*.72]
    for x, t in zip(xs, tops):
        b.box('stone', x, 0, -14, 2.6, 4.6, 16.5); b.box('stone', x, 0, 2.5, 3, 5, .5, .9)
        b.tube('red', [(x, 0, 3), (x, 0, t)], .75, 20)
        q = np.linspace(0, 1, 120)          # gilded cloud-dragon coil round each pillar
        b.tube('gold', np.stack([x+.86*np.cos(q*20), .86*np.sin(q*20), 3.4+q*(t-6)], 1), .2*np.sin(q*PI)**.4+.05, 8)
        b.box('gold', x, 0, t-1.4, 1.9, 1.9, .3)
    for (x0, x1, t, R) in ((xs[0], xs[1], h*.72, 0), (xs[1], xs[2], h, 1), (xs[2], xs[3], h*.72, 0)):
        c, L = (x0+x1)/2, x1-x0
        x, y, z, s, a = b.at
        old = b.at; b.at = (x+s*c*math.cos(a), y+s*c*math.sin(a), z, s, a)
        for zz, hh, m in ((t-4.2, .9, 'teal'), (t-3.25, .18, 'gold'), (t-3.0, 1.7, 'blue'), (t-1.25, .2, 'gold'), (t-1, .9, 'teal')):
            b.box(m, 0, 0, zz, L, .9, hh)
        for i in np.linspace(-L/2+1.2, L/2-1.2, 7 if R else 5): b.box('gold', i, 0, t-2.7, .9, 1.05, 1.1)
        if R: b.box('gold', 0, -.1, t-3.4, 5.4, 1.1, 2.6); b.box('ink', 0, -.7, t-3.15, 4.8, .1, 2.1)
        brackets(b, t, L/2-.4, .8, 1.2, .95)
        roof(b, t+1.3, L/2+1.9, 3.4, L/2-1, 3.3, 1.5, crest=bool(R))
        b.at = old


def ring(b):
    """Bronze bagua instrument, facing the camera, radius 10."""
    q = np.linspace(0, 2*PI, 361)
    def circle(r, t, m='gold'): b.tube(m, np.stack([r*np.cos(q), 0*q, r*np.sin(q)], 1), t, 8)
    for r, t in ((10, .16), (9.6, .06), (8.1, .1), (7.9, .05), (5.6, .1), (5.35, .05), (3.1, .1), (2.9, .04)): circle(r, t)
    def polar(m, r0, r1, a, wid, th=.12):
        c, s = math.cos(a), math.sin(a); e, n = np.array([c, 0, s]), np.array([-s, 0, c])
        v = [e*r+n*w+np.array([0, y, 0]) for y in (-th, th) for r, w in ((r0, -wid), (r1, -wid), (r1, wid), (r0, wid))]
        b.add(m, v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])
    for i in range(120): polar('gold', 9.62 if i % 5 else 9.2, 9.95, i*2*PI/120, .03 if i % 5 else .06)
    for i in range(24): polar('gold', 8.15, 9.1, i*2*PI/24+PI/24, .025)
    # later-heaven trigrams, bottom line nearest the centre: Li at the top, then clockwise
    tri = ['101', '000', '110', '111', '010', '001', '100', '011']
    for i, lines in enumerate(tri):
        a = PI/2-i*PI/4
        for k, solid in enumerate(lines):
            r = 6.05+k*.62
            for seg in ([(-1.35, 1.35)] if solid == '1' else [(-1.35, -.22), (.22, 1.35)]):
                c, s = math.cos(a), math.sin(a); e, n = np.array([c, 0, s]), np.array([-s, 0, c])
                v = [e*(r+x)+n*w+np.array([0, y, 0]) for y in (-.16, .16) for x, w in ((-.17, seg[0]), (.17, seg[0]), (.17, seg[1]), (-.17, seg[1]))]
                b.add('gold', v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])
        polar('gold', 3.15, 5.35, a+PI/8, .04)
    # Luoshu square as dots on their compass points (4 9 2 / 3 5 7 / 8 1 6)
    for i, num in enumerate([9, 2, 7, 6, 1, 8, 3, 4]):
        a = PI/2-i*PI/4
        for j in range(num):
            col, row = j % 3, j//3
            cnt = min(3, num-row*3)
            r, w = 3.75+row*.42, (col-(cnt-1)/2)*.42
            c, s = math.cos(a), math.sin(a)
            p = np.array([r*c-w*s, 0, r*s+w*c])
            b.tube('gold', [p+[0, -.2, 0], p+[0, -.1, 0], p+[0, .15, 0]], [.05, .14, .14], 10)
    k = np.linspace(-PI/2, PI/2, 40)
    s1 = np.stack([1.4*np.cos(k), 0*k, 1.4+1.4*np.sin(k)], 1)
    s2 = np.stack([-1.4*np.cos(k), 0*k, -1.4+1.4*np.sin(k)], 1)
    b.tube('gold', s1, .09); b.tube('gold', s2, .09)
    for z in (1.4, -1.4): b.tube('gold', [(0, -.2, z), (0, .1, z)], .38, 20)


def materials(haze, hz):
    out = {}
    spec = dict(tile=((.72, .33, .045), .3, .35), gold=((1, .60, .16), .24, 1), red=((.33, .022, .012), .4, 0), stone=((.80, .74, .64), .6, 0),
                stone2=((.55, .48, .40), .7, 0), teal=((.02, .20, .17), .5, 0), blue=((.02, .07, .25), .5, 0), dark=((.05, .015, .01), .8, 0),
                under=((.10, .10, .06), .7, 0), ink=((.01, .015, .04), .4, 0), glow=((1, .5, .15), .5, 0))
    for k, (c, r, m) in spec.items():
        mt = bpy.data.materials.new(k); mt.use_nodes = True
        nt = mt.node_tree; p = nt.nodes['Principled BSDF']; o = nt.nodes['Material Output']
        p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = r; p.inputs['Metallic'].default_value = m
        if k in ('tile', 'stone', 'red', 'gold', 'stone2'):     # weathering
            n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.7; n.inputs['Detail'].default_value = 9
            tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
            mx.inputs['A'].default_value = (*[v*.5 for v in c], 1); mx.inputs['B'].default_value = (*[min(1, v*1.25) for v in c], 1)
            nt.links.new(n.outputs['Fac'], mx.inputs['Factor']); nt.links.new(mx.outputs['Result'], p.inputs['Base Color'])
        if k == 'glow':
            p.inputs['Emission Color'].default_value = (1, .42, .1, 1); p.inputs['Emission Strength'].default_value = 1.5
        e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*haze, 1)
        cam = nt.nodes.new('ShaderNodeCameraData'); mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value, mr.inputs['To Max'].default_value = hz
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(cam.outputs['View Distance'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], mix.inputs[0])
        nt.links.new(p.outputs[0], mix.inputs[1]); nt.links.new(e.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], o.inputs['Surface'])
        out[k] = mt
    return out


def light(sun, energy, colour, angle=2):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = energy; l.color = colour; l.angle = math.radians(angle)
    o = bpy.data.objects.new('s', l); bpy.context.collection.objects.link(o)
    from mathutils import Vector
    o.rotation_euler = (-Vector(sun)).to_track_quat('-Z', 'Y').to_euler()


def main(layer, out, width, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    b = Build()
    from mathutils import Vector
    haze, hz = (.95, .62, .30), (90, 420, .55)
    cam = dict(loc=(-16, -120, 7), at=(0, 0, 27), lens=50, ratio=1.0)
    if layer == 'main':
        b.at = (0, 0, 0, 1.12, 0); hall(b, 34, 20, 9, 3, plinth=(4, 3, 2.4), ext=9)
        for s in (-1, 1):
            b.at = (s*43, 6, -3, .92, 0); hall(b, 15, 13, 5, 2, plinth=(4, 3), ext=4)
            b.at = (s*31, 26, 0, 1.05, 0); pagoda(b, 5.2, 5)
        cam = dict(loc=(-62, -138, -6), at=(3, 0, 25), lens=40, ratio=.66)
    elif layer == 'far':
        rng = np.random.default_rng(8)
        spots = [(-150, 90, 1.5, 3), (-95, 40, 1.1, 2), (-60, 130, 1.7, 0), (-20, 60, 1.0, 2), (40, 140, 1.9, 0), (75, 50, 1.2, 3), (125, 110, 1.7, 0), (160, 60, 1.4, 2)]
        for x, y, s, f in spots:
            b.at = (x, y, rng.uniform(-6, 4), s, rng.uniform(-.25, .25))
            pagoda(b, 5.5, 6) if not f else hall(b, 26, 15, 7, f, plinth=(4,), ext=4)
        cam = dict(loc=(0, -260, 2), at=(0, 80, 26), lens=33, ratio=.28); hz = (250, 520, .62)
    elif layer == 'gate':
        gate(b); cam = dict(loc=(-15, -50, -3), at=(0, 0, 9), lens=40, ratio=.92); hz = (60, 400, .3)
    elif layer == 'ring':
        ring(b); cam = dict(loc=(0, -60, 0), at=(0, 0, 0), lens=100, ratio=1.0); hz = (500, 900, 0)
    b.finish(materials(haze, hz))
    light((-.9, -.35, .36), 2.8, (1, .74, .46))      # warm key from the left
    light((.5, .72, .48), 9, (1, .60, .27))        # low golden sun behind
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; g = nt.nodes.new('ShaderNodeTexGradient'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0, PI/2, 0); mp.inputs['Location'].default_value = (.5, 0, 0); mp.inputs['Scale'].default_value = (.5, .5, .5)
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (.17, .24, .34, 1); cr.color_ramp.elements[1].color = (.75, .50, .27, 1)
    nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], g.inputs[0]); nt.links.new(g.outputs['Color'], cr.inputs[0])
    nt.links.new(cr.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = .5
    c = bpy.data.cameras.new('c'); c.lens = cam['lens']; c.clip_end = 5000
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); sc.camera = o
    o.location = cam['loc']; o.rotation_euler = (Vector(cam['at'])-Vector(cam['loc'])).to_track_quat('-Z', 'Y').to_euler()
    r = sc.render; r.engine = 'CYCLES'; r.film_transparent = True
    r.resolution_x, r.resolution_y, r.resolution_percentage = width, int(width*cam['ratio']), 100
    sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    r.image_settings.color_mode = 'RGBA'; r.filepath = out
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
