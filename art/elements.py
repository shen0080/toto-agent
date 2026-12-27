"""The five-element pictures that join the palace: a leaping carp (white, metal), bamboo and peonies (green, wood)
and the vermilion bird over its volcano (red, fire). All shapes are built from code, like palace.py, which supplies the tools.

Needs: pip install bpy==4.5.14 (Python 3.11)
Run:   python elements.py LAYER OUT.png WIDTH SAMPLES     LAYER = carp | bamboo | grove | peony | bird | volcano
"""
import math, sys
import bpy
import numpy as np
from mathutils import Vector
from palace import Build, PI, light


def material(name, colour, rough=.5, metal=0., glow=0., through=0., coat=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']; nt = m.node_tree
    p.inputs['Base Color'].default_value = (*colour, 1); p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    if glow: p.inputs['Emission Color'].default_value = (*colour, 1); p.inputs['Emission Strength'].default_value = glow
    if through:         # light shining through a thin leaf, petal or fin
        t = nt.nodes.new('ShaderNodeBsdfTranslucent'); t.inputs['Color'].default_value = (*[min(1, c*1.5) for c in colour], 1)
        x = nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = through
        nt.links.new(p.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


# ---------- the carp: white with red patches ----------
def carp(b):
    L = 10.
    S = np.linspace(0, 1, 200)
    turn = np.interp(S, [0, .25, .6, .85, 1], [.42, .22, -.25, -.95, -1.3])     # head up, tail curling down behind
    X = np.concatenate([[0], np.cumsum(np.cos(turn[1:]))])*L/199
    Z = np.concatenate([[0], np.cumsum(-np.sin(turn[1:]))])*L/199
    def bend(p):            # x runs from the nose (0) to the tail (L)
        p = np.asarray(p, float); s = p[..., 0]/L; q = np.clip(s, 0, 1)
        a = np.interp(q, S, turn); cx, cz = np.interp(q, S, X), np.interp(q, S, Z)
        ex = (s-q)*L
        side = .75*np.sin((s-.25)*2.6)*np.clip(s-.2, 0, 2)        # the body also swings towards the camera
        return np.stack([-(cx+ex*np.cos(a)+p[..., 2]*np.sin(a)), p[..., 1]-side, cz-ex*np.sin(a)+p[..., 2]*np.cos(a)], -1)
    high = lambda s: np.interp(s, [0, .02, .08, .18, .33, .5, .7, .86, 1], [.10, .38, .72, 1.08, 1.32, 1.24, .84, .50, .46])
    wide = lambda s: np.interp(s, [0, .02, .08, .18, .33, .5, .7, .86, 1], [.12, .42, .66, .84, .92, .82, .50, .24, .12])
    def skin(s, a, out=0.):
        h, w = high(s)+out, wide(s)+out
        z = np.sin(a); z = np.where(z < 0, z*.88, z)
        return np.stack([s*L, w*np.cos(a)*np.abs(np.cos(a))**-.12, h*z], -1)
    patch = lambda s, a: (math.sin(s*17+1.1)+.8*math.sin(s*7.3+a*1.3)+.5*math.sin(a*2.7+s*31)) > .38 and math.sin(a) > -.35
    s, a = np.meshgrid(np.linspace(0, 1, 90), np.linspace(0, 2*PI, 49), indexing='ij')
    b.grid('pearl', bend(skin(s, a+1e-4)))
    # rows of overlapping scales behind the gill
    rows, round_ = 46, 26
    for i in range(rows):
        s0 = .205+.78*i/rows
        for j in range(round_):
            a0 = 2*PI*(j+.5*(i % 2))/round_
            u, v = np.meshgrid(np.linspace(0, 1, 5), np.linspace(-1, 1, 7), indexing='ij')
            half = np.sqrt(np.clip(1-(np.clip(u-.35, 0, 1)/.65)**2, 0, 1))
            ss = s0+u*.034; aa = a0+v*half*(PI/round_)*1.12
            p = skin(ss, aa, .012+.105*u-.03*v**2)
            b.grid('vermilion' if patch(s0, a0) else 'pearl', bend(p))
    # head: gill plate, mouth, eyes, barbels
    for sg in (-1, 1):
        t = np.linspace(-1.15, 1.2, 24)
        g = skin(.185+.03*np.cos(t*1.2), np.where(sg > 0, t, PI-t), .03)
        b.tube('pearl', bend(g), .075*np.cos(t*.95)+.02, 8)
        th = np.linspace(0, PI, 9)
        c = bend(skin(np.array([.082]), np.array([.42 if sg > 0 else PI-.42]), -.02))[0]
        n = np.array([0, sg*1., .15]); n /= np.linalg.norm(n)
        e = np.linspace(-1, 1, 12)
        for m, r, o in (('gilt', .20, 0), ('jet', .145, .075)):
            b.tube(m, [c+n*(o+k*r*.8) for k in e], np.sqrt(np.clip(1-e**2, .001, 1))*r, 16)
        for k, l in ((.018, .9), (.03, .6)):
            q = np.linspace(0, 1, 12)
            p0 = skin(np.array([k]), np.array([-.6 if sg > 0 else PI+.6]))[0]
            b.tube('gilt', bend(np.stack([p0[0]+q*l*.8, p0[1]+sg*q*l*.35, p0[2]-q*l*.8+q**2*.5*l], 1)), .05*(1-q*.85), 6)
    q = np.linspace(-1.4, 1.4, 14)
    b.tube('vermilion', bend(np.stack([.05+.05*q**2, .34*np.sin(q), 0*q-.12], 1)), .06, 6)
    # fins: ribbed fans from a root line to a tip line
    def fin(root, tip, rays, curl=0., mat='fin', sw=0.):
        n = rays*4; u = np.linspace(0, 1, n+1)
        r = np.stack([np.interp(u, np.linspace(0, 1, len(root)), np.array(root)[:, k]) for k in range(3)], 1)
        t = np.stack([np.interp(u, np.linspace(0, 1, len(tip)), np.array(tip)[:, k]) for k in range(3)], 1)
        v = np.linspace(0, 1, 14)[None, :, None]
        P = r[:, None]*(1-v)+t[:, None]*v
        P[..., 1] += .05*np.cos(u*rays*2*PI)[:, None]*v[..., 0] + curl*v[..., 0]**2 + sw*np.sin(v[..., 0]*4+u[:, None]*5)*v[..., 0]
        P[..., 0] += .10*np.abs(np.sin(u*rays*PI))[:, None]*v[..., 0]**6
        b.grid(mat, bend(P))
        for i in range(rays+1): b.tube('ray', bend(P[min(n, i*4)]), .026*(1-np.linspace(0, .8, 14)), 5)
    fin([(3.0, 0, 1.18), (4.5, 0, 1.22), (6.6, 0, .82)], [(3.7, 0, 2.5), (5.6, 0, 2.15), (7.6, 0, 1.45)], 17, .1, sw=.08)
    fin([(9.75, 0, .42), (9.95, 0, 0), (9.75, 0, -.42)], [(12.9, 0, 2.35), (12.2, 0, 1.0), (11.1, 0, 0), (12.3, 0, -1.0), (13.0, 0, -2.2)], 22, .25, sw=.16)
    fin([(6.9, 0, -.70), (7.8, 0, -.52)], [(8.0, 0, -1.9), (8.9, 0, -1.2)], 8, sw=.05)
    for sg in (-1, 1):
        fin([(2.15, sg*.62, -.62), (2.5, sg*.62, -.82)], [(3.6, sg*2.0, -.65), (4.3, sg*2.0, -1.3), (3.9, sg*1.5, -2.0), (3.0, sg*1.1, -2.1)], 13, sw=.08)
        fin([(5.0, sg*.45, -1.0), (5.4, sg*.4, -1.0)], [(6.3, sg*1.0, -1.7), (6.3, sg*.8, -2.1), (5.6, sg*.7, -2.2)], 9, sw=.05)


# ---------- bamboo and peonies ----------
def leaf(b, mat, p, d, up, l, w, droop=.35):
    d = d/np.linalg.norm(d); s = np.cross(d, up); s /= np.linalg.norm(s)+1e-9; n = np.cross(s, d)
    t = np.linspace(0, 1, 7); half = w*np.sin(PI*np.clip(t*.93+.05, 0, 1))**.8*(1-t*.55)
    mid = p+d*l*t[:, None]-np.array([0, 0, 1])*l*droop*(t[:, None]**2)
    P = np.stack([mid-s*half[:, None]+n*half[:, None]*.35, mid, mid+s*half[:, None]+n*half[:, None]*.35], 1)
    b.grid(mat, P)


def bamboo(b, spots, rng, leaves=1.):
    for x, y, r, h, lean in spots:
        m = f'cane{rng.integers(3)}'
        zs = np.linspace(0, 1, 40); bow = lean*zs**2.2*h
        away = rng.uniform(-.05, .05)*h*zs**2
        line = np.stack([x+bow, y+away, zs*h-3], 1)
        z = 0.; n = 0; seg = r*7
        while z < h*.985:
            z1 = min(h*.99, z+seg*(1+.5*min(1, z/h*3))); q = np.linspace(z, z1, 7)/h
            p = np.stack([np.interp(q, zs, line[:, k]) for k in range(3)], 1)
            taper = 1-.72*q**1.7
            b.tube(m, p, r*taper*np.array([1.07, .99, .97, .965, .97, .99, 1.05]), 16)
            b.tube('node', [p[-1]-[0, 0, .05*r], p[-1], p[-1]+[0, 0, .16*r]], r*taper[-1]*np.array([1.05, 1.17, 1.04]), 16)
            if z/h > .30:
                for side in range(2):
                    a = rng.uniform(0, 2*PI); l = rng.uniform(2.2, 4.6)*(1.15-.5*z/h)*r/.4
                    q2 = np.linspace(0, 1, 9)
                    tw = p[-1]+np.stack([np.cos(a)*q2*l, np.sin(a)*q2*l*.7, q2*l*.62-q2**2.4*l*.75], 1)
                    b.tube('twig', tw, .05*r/.4*(1-.7*q2), 5)
                    for i in range(2, 9):
                        for k in range(max(1, int(round(3*leaves)))):
                            d = np.array([np.cos(a)+rng.normal(0, .7), .6*np.sin(a)+rng.normal(0, .6), rng.normal(-.35, .35)])
                            leaf(b, f'leaf{rng.integers(3)}', tw[i], d, np.array([rng.normal(0, .4), rng.normal(0, .4), 1.]), rng.uniform(1.0, 1.9)*r/.4, rng.uniform(.10, .16)*r/.4, rng.uniform(.1, .5))
            z = z1; n += 1


def peony(b, at, size, face, tint, rng):
    """Rings of cupped, ruffled petals, tight in the middle and open outside."""
    f = np.array(face, float); f /= np.linalg.norm(f)
    s = np.cross(f, [0, 0, 1.]); s /= np.linalg.norm(s); u = np.cross(s, f)
    rings = [(7, .30, 1.45, .55), (9, .46, 1.22, .75), (11, .64, .98, .92), (12, .84, .70, 1.05), (12, 1.02, .42, 1.15), (10, 1.16, .16, 1.2)]
    for k, (n, l, tilt, w) in enumerate(rings):
        for i in range(n):
            a = 2*PI*(i+.5*(k % 2))/n+rng.normal(0, .09); tl = tilt+rng.normal(0, .08); ln = l*rng.uniform(.9, 1.1)
            v, h = np.meshgrid(np.linspace(0, 1, 12), np.linspace(-1, 1, 15), indexing='ij')
            open_ = tl*(1-v*.25)-(.55*v**2 if k > 2 else -.5*v**2)
            half = w*.42*np.sin(np.clip(v*.80+.12, 0, 1)*PI*.62)**.8
            rad = ln*v*np.cos(open_)+.05*k; lift = ln*v*np.sin(open_)+.16*half*h**2*1.6
            ruffle = .045*np.sin(h*9+i*2.1)*v**4+.03*np.sin(h*17+i)*v**6
            lift = lift+ruffle; rad = rad-.07*np.abs(h)**3*v+.05*np.sin(h*7+i*1.3)*v**5
            sidew = half*h
            e = np.cos(a)[None] if np.ndim(a) else np.cos(a)
            D = np.cos(a)*s+np.sin(a)*u; T = -np.sin(a)*s+np.cos(a)*u
            P = np.array(at)+size*(rad[..., None]*D+sidew[..., None]*T+lift[..., None]*f)
            b.grid(f'{tint}{min(2, k//2)}', P)
    for i in range(46):
        a = rng.uniform(0, 2*PI); r = rng.uniform(0, .16); e = np.array(at)+size*f*(.34+rng.uniform(0, .12))+size*r*(np.cos(a)*s+np.sin(a)*u)
        b.tube('stamen', [np.array(at)+size*f*.1, e, e+size*f*.03], [.008*size, .012*size, .022*size], 6)


def peonies(b, rng):
    heads = [((-1.7, 0, 3.2), 2.5, (-.25, -1, .42), 'pink'), ((2.5, .7, 4.7), 2.1, (.25, -1, .35), 'blush'), ((4.9, -.4, 2.0), 1.75, (.5, -1, .3), 'pink'), ((-5.0, .8, 1.6), 1.6, (-.6, -1, .35), 'blush'), ((1.6, -1.2, .7), 1.45, (.05, -1, .2), 'pink')]
    for at, size, face, tint in heads:
        q = np.linspace(0, 1, 10)[:, None]; root = np.array([at[0]*.25, 1.2, -5.])
        stem = root*(1-q)+np.array(at)*q+np.array([at[0]*.35, .4, 0])*np.sin(q*PI)*.6
        b.tube('twig', stem, .11, 8)
        peony(b, at, size, face, tint, rng)
        for i in range(12):
            a = rng.uniform(0, 2*PI); p = np.array(at)+np.array([np.cos(a)*size*.55, .5, np.sin(a)*size*.45-size*.35])
            d = np.array([np.cos(a), rng.uniform(-.3, .3), np.sin(a)*.8-.15])
            for dd in (-.45, 0, .45): leaf(b, f'leaf{rng.integers(2)}', p, d+np.array([-d[2], 0, d[0]])*dd, np.array([0, -1., .5]), size*rng.uniform(.9, 1.25), size*.17, .15)
    c = np.array([-3.4, -.3, 6.6]); b.tube('twig', [(-1.0, .8, -2), (-2.6, .4, 3), c], .09, 8)     # a bud about to open
    peony(b, c, .95, (-.2, -.35, 1), 'pink', rng)


# ---------- the vermilion bird and its volcano ----------
def feather(b, root, d, n, l, w, bend=.2, heat=(0, 4), eye=False):
    """One feather from root along d, lying across n. Its colour runs from heat[0] at the root to heat[1] at the tip."""
    root, d, n = (np.asarray(v, float) for v in (root, d, n)); d = d/np.linalg.norm(d); s = np.cross(d, n); s /= np.linalg.norm(s); n = np.cross(s, d)
    k = 15; t = np.linspace(0, 1, k); h = np.linspace(-1, 1, 7)
    half = w*np.minimum(1, (t*5+.25))*np.sqrt(np.clip(1-np.clip((t-.62)/.38, 0, 1)**2.4, 0, 1))
    if eye: half = w*(.35+.25*np.sin(t*40)*(t < .8))*(t < .84)+w*1.5*np.sqrt(np.clip(1-((t-.9)/.10)**2, 0, 1))*(t >= .80)
    mid = root+d*(l*t[:, None])-n*(bend*l*t[:, None]**2)
    P = mid[:, None]+s*(half[:, None]*h)[..., None]-n*(np.abs(h)**1.6*half[:, None]*.32)[..., None]
    for q in range(7):
        c = round(heat[0]+(heat[1]-heat[0])*q/6); b.grid(f'fire{c}', P[q*2:q*2+3])
    b.tube('gilt', mid[:-1]+n*.008, w*.09*(1-.8*t[:-1]), 5)
    return mid


def bird(b, rng):
    pitch, yaw, roll = math.radians(48), math.radians(28), math.radians(-7)
    from mathutils import Matrix
    M = np.array(Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(roll, 3, 'Y') @ Matrix.Rotation(-pitch, 3, 'X') @ Matrix.Rotation(PI, 3, 'Z'))
    R = lambda p: np.asarray(p, float) @ M.T        # own frame: forward +y, right +x, up +z
    # body, neck and head along one curve
    sp = np.array([(0, -1.9, -.10), (0, -1.2, -.02), (0, -.3, 0), (0, .6, .05), (.04, 1.25, .18), (.16, 1.85, .36), (.16, 2.45, .50), (-.12, 2.92, .52), (-.52, 3.0, .46)])
    rad = np.array([.10, .42, .66, .62, .42, .29, .27, .31, .13]); q = np.linspace(0, 8, 60)
    C = np.stack([np.interp(q, range(9), np.convolve(np.pad(sp[:, k], 1, 'edge'), [.2, .6, .2], 'valid')) for k in range(3)], 1); r = np.interp(q, range(9), rad)
    b.tube('fire1', R(C), r*.93, 24)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    for i in range(3, 55):
        side = np.array([1., 0, 0]); up = np.cross(side, T[i]); m = 11 if i % 2 else 10
        for j in range(m+3):
            a = 2*PI*(j+.5*(i % 2))/(m+3); o = side*np.cos(a)+up*np.sin(a); size = .20+.42*r[i]
            feather(b, R(C[i]+o*r[i]*.90), R(-T[i]+o*.20), R(o), size, size*.30, .12, (1+(i > 38), 3 if i < 40 else 4))
    # head: beak, eyes, crest
    f = np.array([-.93, -.30, .10]); f /= np.linalg.norm(f); u0 = np.array([0, 1., .25]); u0 = u0-f*(f@u0); u0 /= np.linalg.norm(u0); w = np.cross(f, u0); c0 = np.array([-.36, 2.97, .49])
    H = lambda x, y, z: c0+f*x+u0*y+w*z         # head frame: forward, up, sideways
    b.tube('fire2', R([H(-.36, -.06, 0), H(-.1, .01, 0), H(.14, .01, 0), H(.32, -.02, 0)]), [.24, .30, .24, .12], 20)
    b.tube('gilt', R([H(.20, .0, 0), H(.44, .02, 0), H(.68, -.05, 0), H(.84, -.20, 0), H(.86, -.33, 0)]), [.19, .15, .09, .045, .005], 14)
    for sg in (-1, 1):
        c = R(H(.10, .08, sg*.235)); n = R(H(.10, .10, sg*1.2))-c; n /= np.linalg.norm(n); e = np.linspace(-1, 1, 10)
        for m, rr, o in (('gilt', .092, 0), ('jet', .062, .045)): b.tube(m, [c+n*(o+k*rr*.7) for k in e], np.sqrt(np.clip(1-e**2, .001, 1))*rr, 12)
    for k in range(6): feather(b, R(H(-.02-.07*k, .24-.02*k, 0)), R(-f*(.55+.22*k)+u0*(1.15-.17*k)+w*.12*(k-2.5)), R(w), 1.55-.09*abs(k-2), .10, .30, (1, 4), True)
    # wings
    arm = np.array([(.38, .45, .20), (1.75, .95, .95), (3.35, 1.35, 1.70), (4.75, 1.05, 2.45)])
    for sg in (-1, 1):
        A = arm*[sg, 1, 1]; at = lambda u: np.array([np.interp(u*3, range(4), A[:, k]) for k in range(3)])
        nrm = np.array([-sg*.50, 0, .87]); out = np.array([sg*.87, 0, .50]); back = np.array([0, -1., 0])
        way = lambda u, spread=1.: back*math.cos(math.radians(6+82*u**1.5)*spread)+out*math.sin(math.radians(6+82*u**1.5)*spread)
        N = 27
        for i in range(N):
            u = i/(N-1); l = np.interp(u, [0, .35, .8, 1], [2.1, 2.6, 4.7, 4.2])
            feather(b, R(at(u)+nrm*.002*i), R(way(u)-nrm*.04), R(nrm+out*.10), l, .235, np.interp(u, [0, 1], [.10, -.10]), (0, 4))
        for row, (f, m, h0) in enumerate(((.60, 30, (0, 3)), (.40, 34, (1, 3)), (.24, 38, (1, 2)), (.13, 42, (2, 3)))):
            for i in range(m):
                u = (i+.5)/m; l = f*np.interp(u, [0, .35, .8, 1], [2.0, 2.35, 3.3, 2.4])
                for face in (1, -1): feather(b, R(at(u)+nrm*face*(.035+.03*row)), R(way(u, .92)+nrm*face*.02), R(nrm*face), l, .165-.018*row, .05, h0)
        b.tube('fire2', R(np.stack([at(u) for u in np.linspace(0, 1, 24)])), np.linspace(.19, .06, 24), 10)
        for m in (0, 1):    # feet, tucked back
            b.tube('gilt', R([(sg*.22, -.7, -.5), (sg*.26, -1.35, -.62), (sg*(.20+.13*m), -1.75, -.66), (sg*(.18+.2*m), -1.95, -.80)]), [.10, .06, .04, .01], 8)
    # tail: fans and long streaming plumes with an eye at the tip
    for k in range(13):
        a = math.radians((k-6)*8.5); feather(b, R((.05*(k-6), -1.55, -.05)), R((math.sin(a), -math.cos(a), .05)), R((0, .1, 1)), 2.7-.03*(k-6)**2, .21, .12, (0, 4))
    for k in range(7):
        a = (k-3)/3; l = 7.4-1.1*abs(a); t = np.linspace(0, 1, 46)
        mid = np.stack([a*.35+a*2.3*t**1.2+.42*np.sin(t*5+k*1.3)*t, -1.6-l*t*(1-.10*t), -.05-1.0*t**2*(1-.5*abs(a))+.35*np.sin(t*4.2+k)*t], 1); mid = R(mid)
        d = np.gradient(mid, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; s = np.cross(d, R((0, .1, 1.))); s /= np.linalg.norm(s, axis=1)[:, None]
        b.tube('gilt', mid, .035*(1-.6*t), 6)
        for i in range(1, 45):        # soft barbs down both sides, wide again round the eye
            w = .50*(1-.30*t[i])+(.36 if i > 39 else 0)
            for sg in (-1, 1): feather(b, mid[i], d[i]+s[i]*sg*(.75 if i < 40 else 1.1*(45-i)/5), np.cross(s[i], d[i]), w, .085, .1, (1+int(2*t[i]), 4))
        e = mid[41]; nn = np.cross(s[41], d[41])
        for m, rr, o in (('fire4', .40, .03), ('fire0', .27, .05), ('gilt', .14, .07)):
            for f in (1, -1): b.tube(m, [e+nn*f*(o-.012), e+nn*f*o], [rr, rr*.98], 24)


def volcano():
    """A cracked cone with a glowing crater and lava running down. Its heat is stored on the mesh for the material."""
    na, nr = 900, 420; rng = np.random.default_rng(5)
    a = np.linspace(0, 2*PI, na, endpoint=False); r = np.linspace(0, 1, nr)**1.25*46
    A, Rr = np.meshgrid(a, r, indexing='ij'); X, Y = Rr*np.cos(A), Rr*np.sin(A)
    def noise(x, y, s, sd):
        g = np.random.default_rng(sd).random((64, 64)); u, v = x/s, y/s; i, j = np.floor(u), np.floor(v); f, h = u-i, v-j; i, j = i.astype(int) % 64, j.astype(int) % 64; f, h = f*f*(3-2*f), h*h*(3-2*h)
        return (g[i, j]*(1-f)+g[(i+1) % 64, j]*f)*(1-h)+(g[i, (j+1) % 64]*(1-f)+g[(i+1) % 64, (j+1) % 64]*f)*h
    ridge = sum(w*(1-np.abs(2*noise(X, Y, s, k)-1)) for k, (s, w) in enumerate(((7, .5), (3.2, .27), (1.4, .14), (.6, .08))))
    gully = np.abs(np.sin(A*9+2.2*noise(X, Y, 6, 9)+.5*np.sin(Rr*.35)))
    rim = 4.6+.8*np.sin(A*3+1)+.5*np.sin(A*7)
    slope = 27*np.exp(-np.maximum(Rr-rim, 0)/15.5); bowl = np.where(Rr < rim, -(1-(Rr/rim)**2)*4.2, 0)
    Z = slope+bowl+(ridge-.55)*(2.0+Rr*.11)*np.clip(Rr/rim-.55, 0, 1)-gully**.5*1.5*np.clip((Rr-rim)/8, 0, 1)+.8
    hot = np.where(Rr < rim*.86, 1., 0)
    for k, (a0, reach, w) in enumerate(((-1.75, 40, .95), (-1.18, 30, .62), (-2.35, 33, .7), (-.62, 26, .5), (-2.95, 24, .5), (-1.50, 19, .42))):
        path = a0+.10*np.sin(Rr*.42+k)+.07*np.sin(Rr*.9+k*2)+.05*(noise(Rr, 0*Rr+k*9, 2.2, 20+k)-.5)
        dist = np.abs((A-path+PI) % (2*PI)-PI)*np.maximum(Rr, 1)
        wide = w*(1+.5*np.sin(Rr*.7+k*3))*np.clip((reach-Rr)/reach*2.2, 0, 1)*(Rr > rim*.7)
        stream = np.clip(1-dist/np.maximum(wide, 1e-3), 0, 1)
        hot = np.maximum(hot, stream**.6); Z -= .55*np.clip(1-dist/np.maximum(wide*1.8, 1e-3), 0, 1)
    crack = np.clip((np.abs(noise(X, Y, 1.7, 40)-.5) < .018)*1.*np.clip(1-Rr/26, 0, 1), 0, 1); hot = np.maximum(hot, crack*.55)
    hot = hot*(.72+.5*noise(X, Y, .8, 50))
    v = np.stack([X, Y, Z], 2).reshape(-1, 3); idx = np.arange(na*nr).reshape(na, nr)
    f = np.stack([idx[:, :-1], idx[:, 1:], np.roll(idx, -1, 0)[:, 1:], np.roll(idx, -1, 0)[:, :-1]], 2).reshape(-1, 4)
    me = bpy.data.meshes.new('volcano'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4)); me.update(calc_edges=True)
    at = me.attributes.new('hot', 'FLOAT', 'POINT'); at.data.foreach_set('value', hot.ravel().astype(np.float32))
    m = material('rock', (.045, .030, .030), .85); nt = m.node_tree; p = nt.nodes['Principled BSDF']
    q = nt.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'hot'; cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position, e[0].color = .08, (0, 0, 0, 1); e[1].position, e[1].color = 1, (1, .42, .06, 1)
    for ps, c in ((.35, (.45, .02, .003, 1)), (.70, (1, .11, .008, 1))): x = e.new(ps); x.color = c
    nt.links.new(q.outputs['Fac'], cr.inputs[0]); nt.links.new(cr.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 1.7
    me.materials.append(m); o = bpy.data.objects.new('volcano', me); bpy.context.collection.objects.link(o)


LOOK = {
    'carp': dict(loc=(-2, -34, -1.5), at=(-5.55, 0, .95), lens=97, ratio=.80, sun=(5, (1, .97, .92)), back=(7, (.80, .90, 1)), sky=((.30, .38, .50), (.95, .97, 1)), power=.75),
    'bamboo': dict(loc=(0, -46, 9), at=(0, 0, 14.5), lens=50, ratio=1.05, sun=(3.2, (.95, 1, .78)), back=(11, (.92, 1, .55)), sky=((.05, .12, .07), (.55, .75, .42)), power=.7),
    'grove': dict(loc=(0, -90, 9), at=(0, 0, 15), lens=48, ratio=.5, sun=(2.5, (.9, 1, .8)), back=(10, (.9, 1, .6)), sky=((.08, .16, .10), (.6, .8, .5)), power=1.),
    'peony': dict(loc=(-3, -26, 4.5), at=(.1, 0, 2.2), lens=58, ratio=.86, sun=(3.6, (1, .95, .85)), back=(7, (1, .95, .70)), sky=((.10, .16, .10), (.75, .85, .65)), power=.8),
    'bird': dict(loc=(0, -34, -1), at=(-2.0, 0, -1.1), lens=74, ratio=1.05, sun=(3.4, (1, .82, .60)), back=(7, (1, .50, .18)), sky=((.40, .07, .02), (.60, .22, .12)), power=.8),
    'volcano': dict(loc=(0, -96, 9), at=(0, 0, 11.5), lens=43, ratio=.52, sun=(1.3, (1, .55, .35)), back=(4, (1, .35, .15)), sky=((.10, .02, .02), (.45, .12, .07)), power=.8)}


def main(layer, out, width, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; b = Build(); rng = np.random.default_rng(12); g = LOOK[layer]
    if layer == 'carp': carp(b)
    elif layer == 'bamboo':
        spots = [(x+rng.normal(0, .5), rng.uniform(-9, 9), rng.uniform(.34, .66), rng.uniform(27, 40), rng.uniform(-.10, .10)) for x in np.linspace(-13, 13, 17)]
        bamboo(b, spots, rng)
    elif layer == 'grove':
        spots = [(x+rng.normal(0, .8), rng.uniform(-15, 25), rng.uniform(.35, .6), rng.uniform(26, 36), rng.uniform(-.08, .08)) for x in np.linspace(-38, 38, 46)]
        bamboo(b, spots, rng, .67)
    elif layer == 'peony': peonies(b, rng)
    elif layer == 'bird': bird(b, rng)
    elif layer == 'volcano': volcano()
    m = dict(pearl=material('pearl', (.86, .88, .90), .20, .38, coat=.8), vermilion=material('vermilion', (.74, .045, .008), .22, .2, coat=.8), fin=material('fin', (.94, .84, .78), .3, through=.5), ray=material('ray', (.95, .82, .74), .4),
             gilt=material('gilt', (1, .62, .18), .24, 1), jet=material('jet', (.005, .005, .008), .05, coat=1), node=material('node', (.40, .47, .24), .55), twig=material('twig', (.13, .22, .05), .6),
             cane0=material('cane0', (.07, .19, .035), .28, coat=.3), cane1=material('cane1', (.13, .25, .045), .28, coat=.3), cane2=material('cane2', (.04, .13, .035), .28, coat=.3),
             leaf0=material('leaf0', (.07, .23, .03), .42, through=.4), leaf1=material('leaf1', (.12, .32, .04), .42, through=.4), leaf2=material('leaf2', (.24, .42, .06), .42, through=.4),
             pink0=material('pink0', (.86, .12, .26), .55, through=.3), pink1=material('pink1', (.92, .26, .40), .55, through=.3), pink2=material('pink2', (.96, .46, .56), .55, through=.35),
             blush0=material('blush0', (.95, .42, .50), .55, through=.3), blush1=material('blush1', (.97, .68, .70), .55, through=.3), blush2=material('blush2', (.98, .86, .84), .55, through=.35), stamen=material('stamen', (1, .66, .10), .5),
             **{f'fire{k}': material(f'fire{k}', c, .38, .1, glow=g, through=.25) for k, (c, g) in enumerate((((.22, .003, .006), .05), ((.42, .006, .005), .10), ((.70, .018, .004), .16), ((.95, .085, .005), .28), ((1, .33, .015), .55)))})
    b.finish(m)
    for o in bpy.data.objects: o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons))
    light((-.75, -.62, .62), *g['sun']); light((.45, .75, .55), *g['back'])
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); cr = nt.nodes.new('ShaderNodeValToRGB')
    mr.inputs['From Min'].default_value = -1; cr.color_ramp.elements[0].color = (*g['sky'][0], 1); cr.color_ramp.elements[1].color = (*g['sky'][1], 1)
    nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], mr.inputs[0]); nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], nt.nodes['Background'].inputs[0])
    nt.nodes['Background'].inputs[1].default_value = g['power']
    c = bpy.data.cameras.new('c'); c.lens = g['lens']; c.clip_end = 5000; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); sc.camera = o
    o.location = g['loc']; o.rotation_euler = (Vector(g['at'])-Vector(g['loc'])).to_track_quat('-Z', 'Y').to_euler()
    r = sc.render; r.engine = 'CYCLES'; r.film_transparent = True; r.resolution_x, r.resolution_y, r.resolution_percentage = width, int(width*g['ratio']), 100
    sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    r.image_settings.color_mode = 'RGBA'; r.filepath = out; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))
