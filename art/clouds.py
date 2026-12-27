"""Sea-of-clouds strips for the website background.

Marches light through a 3D noise volume and saves strips that repeat sideways without a seam.
Needs: pip install numba numpy pillow
Run:   python clouds.py OUT.png SEED WIDTH HEIGHT PUFF [far|mid|near]
"""
import sys
import numpy as np
from numba import njit, prange
from PIL import Image

N = 96
SUN = (.50, .72, .48)      # low golden sun behind the scene
KEY = (-.80, -.42, .42)    # softer light from the front left


def noise_volume(seed):
    """Tileable cauliflower noise: inverted Worley cells at several sizes plus smooth noise."""
    rng = np.random.default_rng(seed)

    @njit(parallel=True, fastmath=True)
    def worley(n, c, pts):
        out = np.empty((n, n, n), np.float32)
        for i in prange(n):
            for j in range(n):
                for k in range(n):
                    x, y, z = i*c/n, j*c/n, k*c/n
                    a, b, d = int(x), int(y), int(z)
                    best = 9.
                    for p in range(-1, 2):
                        for q in range(-1, 2):
                            for r in range(-1, 2):
                                g = pts[(a+p) % c, (b+q) % c, (d+r) % c]
                                e = (a+p+g[0]-x)**2+(b+q+g[1]-y)**2+(d+r+g[2]-z)**2
                                if e < best: best = e
                    out[i, j, k] = 1-min(1., best**.5)
        return out
    v = sum(w*worley(N, c, rng.random((c, c, c, 3)).astype(np.float32)) for c, w in ((4, .50), (8, .27), (16, .15), (30, .08)))
    return ((v-v.min())/(v.max()-v.min())).astype(np.float32)


@njit(fastmath=True, inline='always')
def tri(v, x, y, z):
    x, y, z = x*N, y*N, z*N
    a, b, c = np.floor(x), np.floor(y), np.floor(z)
    f, g, h = x-a, y-b, z-c
    i, j, k = int(a) % N, int(b) % N, int(c) % N
    I, J, K = (i+1) % N, (j+1) % N, (k+1) % N
    return ((v[i, j, k]*(1-f)+v[I, j, k]*f)*(1-g)+(v[i, J, k]*(1-f)+v[I, J, k]*f)*g)*(1-h) + \
           ((v[i, j, K]*(1-f)+v[I, j, K]*f)*(1-g)+(v[i, J, K]*(1-f)+v[I, J, K]*f)*g)*h


@njit(fastmath=True, inline='always')
def dens(v, x, y, z, puff, fine):
    # height of the cloud tops varies slowly; x repeats every 4 units
    top = .10 + puff*(.75*tri(v, x*.25, y*.25+.31, .5)**1.6*1.9 + .35*tri(v, x*.5+.2, y*.5, .13))
    s = top - z
    if s < -.25: return 0.
    n = tri(v, x*1., y*1., z*1.)
    d = s*2.6 + (n-.62)*1.25
    if fine and d > -.2: d += (tri(v, x*3., y*3., z*3.)-.55)*.34
    d *= min(1., (z+.42)*3.2) if z < -.1 else 1.     # soft lower edge
    return min(1., max(0., d*2.4))


@njit(parallel=True, fastmath=True)
def march(v, W, H, puff, scale, tilt):
    out = np.zeros((H, W, 4), np.float32)
    for j in prange(H):
        for i in range(W):
            x = 4.*i/W
            z0 = (H*.80-j)*4./W*scale
            T, r, g, b = 1., 0., 0., 0.
            st = .019
            jit = ((i*73856093) ^ (j*19349663)) % 1000/1000
            for k in range(160):
                y = (k+jit)*st
                z = z0 - tilt*(y-1.5)
                d = dens(v, x, y, z, puff, True)
                if d <= .004: continue
                L0 = L1 = 0.
                for s in range(6):
                    q = .03*(1.75**s)
                    L0 += dens(v, x+SUN[0]*q, y+SUN[1]*q, z+SUN[2]*q, puff, s < 2)*q*.75
                    if s < 5: L1 += dens(v, x+KEY[0]*q, y+KEY[1]*q, z+KEY[2]*q, puff, s < 2)*q*.75
                back = np.exp(-L0*22.)*1.9+.30*np.exp(-L0*5.)
                key = np.exp(-L1*18.)*.8+.2*np.exp(-L1*4.)
                amb = .35+.65*min(1., max(0., (z+.15)*1.6))
                a = 1-np.exp(-d*st*24.)
                r += T*a*(back*1.0+key*.42+amb*.070)
                g += T*a*(back*.60+key*.27+amb*.072)
                b += T*a*(back*.25+key*.15+amb*.092)
                T *= 1-a
                if T < .01: break
            out[j, i, 0], out[j, i, 1], out[j, i, 2], out[j, i, 3] = r, g, b, 1-T
    return out


def main(out, seed, W, H, puff):
    a = march(noise_volume(seed), W, H, puff, 1., .20)
    al = np.clip(a[..., 3:], 0, 1)
    c = a[..., :3]/np.maximum(al, 1e-3)
    c = c*.62
    c = np.clip(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14), 0, 1)**(1/2.2)
    y = np.linspace(0, 1, H)[:, None, None]
    al = al*np.clip((1-y)/.14, 0, 1)**1.5
    im = Image.fromarray((np.concatenate([c, al], 2)*255+.5).astype(np.uint8), 'RGBA')
    im.resize((W*2//3, H*2//3), Image.LANCZOS).save(out)      # drawn 1.5 times larger to smooth the grain


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5]))
