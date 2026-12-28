"""Estación, portal, puente, mobiliario, vegetación y objetos. X = avance del corredor, Y = izquierda."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from buildings import text, awning
R, ST, PT, B = DIMS['road'], DIMS['station'], DIMS['portal'], DIMS['bus']
HW, FL, RY = ST['halfW'], ST['floorY'], ST['roofY']; EDGE = 3.2
RED, YEL, CREAM, DARK, STEEL, WHITE = '#d81f33','#ffc21a','#fff4e0','#23252e','#aab2be','#f3f1ea'
DOORS = [14 - d for d in B['doors']]; DW = 1.7
P = {}; rnd = __import__('random').Random(11)
def prop(name=None, **kw):
    def dec(f): P[name or f.__name__] = (f, kw); return f
    return dec
def slab(g, x0, x1, yh=EDGE):
    g.set(color='#c9c4ba', rough=.55, pat=3); g.quad((x0,-yh,FL),(x1,-yh,FL),(x1,yh,FL),(x0,yh,FL)); g.set(pat=0, color='#8d8a86', rough=.9)
    for s in (-1,1): q = [(x0,s*yh,0),(x1,s*yh,0),(x1,s*yh,FL),(x0,s*yh,FL)]; g.quad(*(q if s < 0 else q[::-1])); g.set(color=YEL); g.box(x0,x1,s*(yh-.16),s*(yh+.01),FL-.10,FL+.006); g.set(color='#8d8a86')
def wallpiece(g, gl, x0, x1, s, top=3.35):
    """Tramo de cerramiento: zócalo rojo, vidrio y parales."""
    if x1-x0 < .06: return
    y = s*HW; g.set(color=RED, rough=.4); g.box(x0,x1,y-.05,y+.05,FL,FL+.55,.0); g.set(color=CREAM); g.box(x0,x1,y-.055,y+.055,FL+.55,FL+.62)
    n = max(1, round((x1-x0)/1.6)); st = (x1-x0)/n; g.set(color='#4b505c', rough=.35)
    for i in range(n+1): x = min(max(x0+i*st, x0+.03), x1-.03); g.box(x-.035,x+.035,y-.045,y+.045,FL+.62,top)
    gl.set(color='#a9d3e2', rough=.05, pat=2); q = [(x0,y,FL+.62),(x1,y,FL+.62),(x1,y,top),(x0,y,top)]; gl.quad(*q); gl.quad(*q[::-1]); gl.set(pat=0)
def roof(g, x0, x1, w=4.0, ribs=5):
    n = 10; pts = [(w*math.cos(math.pi*k/n), RY-.28+.95*math.sin(math.pi*k/n)**.8) for k in range(n+1)]
    for k in range(n):
        (ya,za),(yb,zb) = pts[k], pts[k+1]; sky = 3 <= k <= 6
        g.set(color='#f2f0ea' if not sky else '#dff1f5', rough=.35, emit=0); g.add([(x0,ya,za),(x1,ya,za),(x1,yb,zb),(x0,yb,zb)], [(0,1,2,3)], True)
        g.set(color='#e4e0d6' if not sky else '#fffbe9', emit=0 if not sky else .8); g.add([(x0,ya,za-.06),(x1,ya,za-.06),(x1,yb,zb-.06),(x0,yb,zb-.06)], [(3,2,1,0)], True); g.set(emit=0)
    for s in (-1,1): g.set(color=RED, rough=.4); g.box(x0,x1,s*(w-.06),s*(w+.05),RY-.62,RY-.22,.03); g.set(color=YEL); g.box(x0,x1,s*(w+.0),s*(w+.06),RY-.36,RY-.30)
    m = round((x1-x0)/ribs)
    for i in range(m+1):
        x = min(max(x0+(x1-x0)*i/m, x0+.09), x1-.09); g.set(color='#e9edf2', rough=.4); g.tube([(x,y*.985,z-.10) for y,z in pts], .06, 6)
        for s in (-1,1): g.box(x-.08,x+.08,s*(HW-.08)-.07,s*(HW-.08)+.07,FL,RY-.2); g.tube([(x,s*(HW-.05),RY-.75),(x,s*(w-.15),RY-.35)], .04, 6)
@prop(ao_dist=1.6)
def st_bay(g, gl):
    slab(g, -15, 15)
    for s in (-1, 1):
        # lado derecho del corredor (Y negativo): frentes hacia +X; lado izquierdo, espejo a 180°
        ds = sorted([d*(1 if s < 0 else -1) for d in DOORS]); xs = [-15.0]+[v for d in ds for v in (d-DW/2, d+DW/2)]+[15.0]
        for i in range(0, len(xs), 2): wallpiece(g, gl, xs[i], xs[i+1], s)
        for d in ds:
            for e in (-1,1): g.set(color=YEL, rough=.4); g.box(d+e*DW/2-.045, d+e*DW/2+.045, s*HW-.08, s*HW+.08, FL, 3.35)
            g.set(color='#efe9dc', rough=.8); g.box(d-DW/2+.05, d+DW/2-.05, s*(HW-1.0), s*(HW-.55), FL+.002, FL+.010)
            g.set(color='#d9d4c8'); g.box(d-DW/2, d+DW/2, s*HW, s*(EDGE+.10), FL-.05, FL+.004)
        g.set(color='#3a3e49', rough=.4); g.box(-15,15,s*HW-.10,s*HW+.10,3.35,3.60,.02)
    roof(g, -15, 15)
    for x in (-7.5, 7.5):                                       # bancas centrales
        g.set(color='#8a5a34', rough=.6); [g.box(x-1.1,x+1.1,-.34+k*.24,-.14+k*.24,FL+.42,FL+.47,.015) for k in range(3)]; g.set(color=DARK); [g.box(x+e*.85-.04,x+e*.85+.04,-.3,.3,FL,FL+.42) for e in (-1,1)]
    for x in (-13.6, 13.6): g.set(color='#2f7d5b', rough=.5); [g.box(x-.2+e*.24,x+.0+e*.24,-.2,.2,FL,FL+.8,.03) or g.set(color=c) for e, c in ((0,'#3b6fd6'),(1,'#555'))]
@prop(ao_dist=1.6)
def st_hall(g, gl):
    slab(g, -6, 6)
    for s in (-1,1): wallpiece(g, gl, -6, 6, s); g.set(color='#3a3e49', rough=.4); g.box(-6,6,s*HW-.10,s*HW+.10,3.35,3.60,.02)
    roof(g, -6, 6.4, ribs=4)
    gates(g, 1.0, [-2.36,-1.18,0,1.18,2.36])
    # taquilla
    g.set(color=RED, rough=.4); g.box(3.0,5.4,1.75,2.9,FL,FL+1.05,.03); g.set(color=CREAM); g.box(2.95,5.45,1.62,2.9,FL+1.05,FL+1.12,.02); g.set(color=RED); g.box(3.0,5.4,1.75,2.9,FL+2.15,FL+2.55,.03); g.set(color='#4b505c'); [g.box(x-.03,x+.03,1.76,1.82,FL+1.1,FL+2.2) for x in (3.03,4.2,5.37)]
    g.set(color=YEL, emit=.8); 
    with g.at(4.2,1.74,FL+2.35): text(g, 'TAQUILLA', 0,0,0,.38,.03)
    g.set(emit=0)
def gates(g, x, ys):
    for y in ys:
        g.set(color='#c4cad3', rough=.25); g.box(x-.62,x+.62,y-.11,y+.11,FL,FL+.98,.05); g.set(color=RED); g.box(x-.60,x+.60,y-.115,y+.115,FL+.60,FL+.72); g.set(color='#1b1d24', rough=.2); g.box(x+.18,x+.50,y-.09,y+.09,FL+.98,FL+1.02,.01); g.set(color='#38e08a', emit=1); g.box(x+.26,x+.42,y-.05,y+.05,FL+1.02,FL+1.028); g.set(emit=0)
@prop(ao=False)
def st_gatearm(g, gl):
    """Brazo giratorio: eje X en el origen."""
    for k in range(3):
        a = 2*math.pi*k/3+math.pi/2; g.set(color='#dfe4ea', rough=.2); g.tube([(0,0,0),(0,math.cos(a)*.40,math.sin(a)*.40)], .024, 8)
    g.set(color=RED); g.ball((0,0,0), (.07,.09,.09), 10, 8)
@prop(ao=False)
def st_door(g, gl):
    h, t = DW/4, 2.38; g.set(color='#4b505c', rough=.35)
    for a in ((-h,-h+.06,0,t),(h-.06,h,0,t),(-h,h,0,.14),(-h,h,t-.08,t)): g.box(a[0],a[1],-.025,.025,a[2],a[3])
    g.set(color=YEL); g.box(-h+.06,h-.06,-.012,.012,.95,1.05); gl.set(color='#a9d3e2', rough=.05, pat=2); q = [(-h+.05,0,.14),(h-.05,0,.14),(h-.05,0,t-.08),(-h+.05,0,t-.08)]; gl.quad(*q); gl.quad(*q[::-1])
def rail(g, pts, h=1.0, col=YEL, posts=True, off=0):
    g.set(color=col, rough=.35); up = lambda p, k: (p[0],p[1],p[2]+k); g.tube([up(p,h) for p in pts], .035, 8); g.tube([up(p,h*.5) for p in pts], .022, 6)
    if posts:
        for a, b in zip(pts, pts[1:]):
            L = (Vector(b)-Vector(a)).length; n = max(1, round(L/1.5))
            for i in range(n+1): p = Vector(a).lerp(Vector(b), i/n); g.tube([p, p+Vector((0,0,h))], .026, 6)
@prop()
def st_ramp(g, gl):
    L, z1 = ST['rampLen'], R['walkY']; w = 2.4; g.set(color='#b9b4aa', rough=.8, pat=3); g.quad((0,-w,FL),(L,-w,z1),(L,w,z1),(0,w,FL)); g.set(pat=0, color='#8d8a86')
    for s in (-1,1): q = [(0,s*w,0),(L,s*w,0),(L,s*w,z1),(0,s*w,FL)]; g.quad(*(q if s < 0 else q[::-1])); rail(g, [(0,s*(w-.08),FL),(L,s*(w-.08),z1)])
    for i in range(6): x = .8+i*1.05; z = FL+(z1-FL)*x/L; g.set(color=YEL); g.box(x-.04,x+.04,-w+.3,w-.3,z,z+.012)
def stairs(g, L, z0, z1, w, col='#b9b4aa', railc=YEL):
    """Escalera: x=0 abajo (z0) -> x=L arriba (z1)."""
    n = round((z1-z0)/.17); dx, dz = L/n, (z1-z0)/n
    for i in range(n):
        z = z0+dz*(i+1); g.set(color=col, rough=.8); g.quad((i*dx,-w,z),((i+1)*dx,-w,z),((i+1)*dx,w,z),(i*dx,w,z)); g.set(color='#8d8a86'); g.quad((i*dx,w,z-dz),(i*dx,-w,z-dz),(i*dx,-w,z),(i*dx,w,z)); g.set(color=YEL); g.box(i*dx,i*dx+.05,-w,w,z-.002,z+.006)
        for s in (-1,1): q = [(i*dx,s*w,max(0,z-.55)),((i+1)*dx,s*w,max(0,z-.55)),((i+1)*dx,s*w,z),(i*dx,s*w,z)]; g.set(color='#9a958c'); g.quad(*(q if s < 0 else q[::-1]))
    g.set(color='#7d7a75'); g.quad((0,w,max(0,z0-.45)),(L,w,z1-.55),(L,-w,z1-.55),(0,-w,max(0,z0-.45)))
    for s in (-1,1): rail(g, [(0,s*(w-.06),z0),(L,s*(w-.06),z1)], 1.0, railc)
@prop()
def br_stairs_in(g, gl):
    stairs(g, ST['stairLen'], FL, ST['deckY'], 1.5)
@prop()
def br_stairs_out(g, gl):
    stairs(g, 8.6, R['walkY'], ST['deckY'], 1.1); g.set(color='#4b505c'); g.box(8.2,8.5,-.15,.15,0,ST['deckY']-.5)
@prop(ao_dist=2)
def br_deck(g, gl):
    """Tablero transversal: corre en Y de -24.2 a 24.2, ancho en X."""
    H, D, w = 24.2, ST['deckY'], ST['deckW']/2; g.set(color='#b9b4aa', rough=.8, pat=3); g.quad((-w,-H,D),(w,-H,D),(w,H,D),(-w,H,D)); g.set(pat=0, color='#2f6bd1', rough=.45); g.box(-w,w,-H,H,D-.32,D-.01,0,'Z')
    # barandas con celosía; huecos para escaleras: x=-w en y=+-1.5 (centro) y extremos
    for sx in (-1,1):
        gaps = [(-H,-21.6+1.15+1.0 if 0 else -20.5),(-1.5,1.5),(20.5,H)] if sx < 0 else []
        ys = [-H]+[v for a in gaps for v in a]+[H]; segs = [(ys[i],ys[i+1]) for i in range(0,len(ys),2)] if gaps else [(-H,H)]
        for a, b in segs:
            if b-a < .2: continue
            n = max(1, round((b-a)/1.5)); st = (b-a)/n; g.set(color='#2f6bd1', rough=.4); g.tube([(sx*w,a,D+1.25),(sx*w,b,D+1.25)], .05, 6); g.tube([(sx*w,a,D+.12),(sx*w,b,D+.12)], .04, 6)
            for i in range(n+1): g.box(sx*w-.04,sx*w+.04,a+i*st-.04,a+i*st+.04,D,D+1.25)
            g.set(color=YEL, rough=.4)
            for i in range(n): g.tube([(sx*w,a+i*st,D+.12),(sx*w,a+(i+1)*st,D+1.25)], .022, 5); g.tube([(sx*w,a+(i+1)*st,D+.12),(sx*w,a+i*st,D+1.25)], .022, 5)
    for s in (-1,1):
        rail(g, [(-w,s*H,D),(w,s*H,D)], 1.25, '#2f6bd1')
        for y in (10.3, 24.0): g.set(color='#d9d4c8', rough=.8); g.box(-.28,.28,s*y-.28,s*y+.28,0,D-.3,.05); g.box(-1.3,1.3,s*y-.3,s*y+.3,D-.62,D-.3,.05)
    g.set(color=YEL, rough=.4); g.box(w,w+.06,-9,9,D-.02,D+.02)
@prop(ao_dist=2.5)
def pt_hall(g, gl):
    L, W, H = PT['hallLen'], PT['hallHalfW'], 7.2; g.set(color='#cfc9bd', rough=.45, pat=3); g.quad((-L,-W,FL),(0,-W,FL),(0,W,FL),(-L,W,FL)); g.set(pat=0)
    for i in range(5): z = R['walkY']+(FL-R['walkY'])*(i+1)/5; g.set(color='#bdb6a8', rough=.8); g.box(-L-2.0+i*.4,-L+.02,-W+2,W-2,0,z,0,'z'); g.set(color=YEL); g.box(-L-2.0+i*.4,-L-1.94+i*.4,-W+2,W-2,z,z+.006)
    for s in (-1,1):                                             # muros laterales
        g.set(color='#c4623f', rough=.9, pat=1); g.box(-L,0,s*W-.15,s*W+.15,0,2.6); g.set(pat=0, color=CREAM); g.box(-L,0,s*W-.18,s*W+.18,2.6,2.75); gl.set(color='#a9d3e2', rough=.05, pat=2); q = [(-L,s*W,2.75),(0,s*W,2.75),(0,s*W,6.2),(-L,s*W,6.2)]; gl.quad(*q); gl.quad(*q[::-1]); g.set(color='#4b505c', rough=.4); [g.box(x-.06,x+.06,s*W-.08,s*W+.08,2.7,6.2) for x in [-L+.1+(L-.2)*i/8 for i in range(9)]]
        g.set(color='#c4623f', rough=.9, pat=1); g.box(-.3,0,s*3.2,s*W,0,6.2); g.set(pat=0)
        g.set(color='#c4623f', pat=1); g.box(-L,-L+.4,s*(W-1.8),s*W,0,6.2); g.set(pat=0)
    g.set(color=RED, rough=.4); g.box(-.35,.05,-3.2,3.2,3.9,6.2,.04); g.box(-L-.5,-L+.4,-W-.6,W+.6,6.1,7.3,.12); g.set(color=YEL); g.box(-L-.56,-L-.5,-W-.6,W+.6,6.25,6.35)
    n = 12                                                      # cubierta ondulada
    pts = [(-L-3+(L+4)*i/n, 7.3+.55*math.sin(i/n*math.pi*2.2)) for i in range(n+1)]
    for (xa,za),(xb,zb) in zip(pts,pts[1:]): g.set(color='#f2f0ea', rough=.4); g.add([(xa,-W-1,za),(xb,-W-1,zb),(xb,W+1,zb),(xa,W+1,za)], [(0,1,2,3)], True); g.set(color='#ece7dc'); g.add([(xa,-W-1,za-.25),(xb,-W-1,zb-.25),(xb,W+1,zb-.25),(xa,W+1,za-.25)], [(3,2,1,0)], True); [g.quad(*([(xa,s*(W+1),za-.25),(xb,s*(W+1),zb-.25),(xb,s*(W+1),zb),(xa,s*(W+1),za)][::(1 if s<0 else -1)])) for s in (-1,1)]
    g.quad((-L-3,W+1,pts[0][1]-.25),(-L-3,-W-1,pts[0][1]-.25),(-L-3,-W-1,pts[0][1]),(-L-3,W+1,pts[0][1]))
    g.set(color='#fffbe9', emit=1)
    for x in (-18,-12,-6): [g.box(x-.12,x+.12,y-2.2,y+2.2,6.55,6.62) for y in (-7,-2.4,2.4,7)]
    g.set(emit=0)
    for x in (-L+2.5, -11): [ (g.set(color='#f6f3ea', rough=.6), _col(g, x, y)) for y in (-8.7,8.7)]
    gates(g, -4.0, [-6.49+1.18*i for i in range(12)]); g.set(color='#4b505c', rough=.35)
    for s in (-1,1): g.box(-4.05,-3.95,s*6.6,s*(W-.1),FL,FL+1.1); g.set(color=RED); g.box(-4.06,-3.94,s*6.6,s*(W-.1),FL+.85,FL+1.0); g.set(color='#4b505c')
    for y in (6.0, 8.4):                                        # taquillas
        g.set(color=RED, rough=.4); g.box(-15,-12.4,y-1.1,y+1.1,FL,FL+1.05,.03); g.box(-15,-12.4,y-1.1,y+1.1,FL+2.2,FL+2.75,.05); g.set(color=CREAM); g.box(-15.12,-12.3,y-1.12,y+1.12,FL+1.05,FL+1.13,.02); g.set(color='#4b505c'); [g.box(-15.0,-14.94,y+e,y+e+.05,FL+1.1,FL+2.25) for e in (-1.08,-.02,1.03)]
        with g.at(-15.02,y,FL+2.47, rz=-math.pi/2): g.set(color=YEL, emit=.9); text(g, 'TAQUILLA', 0,0,0,.42,.03); g.set(emit=0)
    for y in (-8.7,): g.set(color='#1f7a6b', rough=.5); g.box(-16,-11,y-1.0,y+1.0,FL,FL+1.0,.04); g.set(color='#8a5a34'); g.box(-16.1,-10.9,y-.2,y+1.15,FL+1.0,FL+1.08,.02)
def _col(g, x, y):
    with g.at(x,y,0): g.cyl(.32,FL,6.9,16,.26); g.set(color=RED, rough=.4); g.cyl(.345,FL,FL+1.1,16,cap=False)
@prop(ao_dist=2)
def pt_gallery(g, gl):
    L = PT['galleryLen']; g.push(Matrix.Translation((L/2,0,0))); slab(g, -L/2, L/2); roof(g, -L/2, L/2, 3.6, 6)
    for s in (-1,1):
        g.set(color='#e9dfcb', rough=.85); g.box(-L/2,L/2,s*HW-.12,s*HW+.12,FL,3.7); cs = ['#d81f33','#f2a93b','#18a5a0','#3b6fd6','#f07a2a','#6b3fa0','#1f7a4d']
        for i in range(17): x = -L/2+1+i*2; h = .7+.75*abs(math.sin(i*1.3+s)); g.set(color=cs[(i*3+(s>0))%7], rough=.7); y = s*(HW-.125); q = [(x-1,y,FL+.35),(x+1,y,FL+.35),(x+1,y,FL+.35+.7*(.7+.75*abs(math.sin((i+1)*1.3+s)))+.5),(x-1,y,FL+.35+.7*h+.5)]; g.quad(*(q[::-1] if s < 0 else q))
    g.pop()
@prop(ao_dist=2)
def pt_garage(g, gl):
    """Túnel del patio, lado derecho del corredor (Y negativo)."""
    L = PT['galleryLen']; y0, y1 = -3.35, -10.2; H = 4.7
    g.set(color='#17181e', rough=1); g.quad((.1,y1,0),(.1,y0,0),(.1,y0,H),(.1,y1,H)); g.quad((0,y0,H-.02),(0,y1,H-.02),(L,y1,H-.02),(L,y0,H-.02))
    g.set(color='#5c5f69', rough=.95); g.quad((0,y1,0),(L,y1,0),(L,y1,H),(0,y1,H)[:3]) if 0 else g.quad((L,y1,0),(0,y1,0),(0,y1,H),(L,y1,H))
    g.set(color='#c4623f', rough=.9, pat=1); g.box(0,L,y1-.35,y1,0,H+.5); g.set(pat=0, color='#cfc9bd'); g.box(0,L,y1-.4,y0,H,H+.35); g.set(color=RED, rough=.4); g.box(L-.05,L+.3,y1-.4,y0,H-.55,H+.75,.06); g.set(color=YEL); [g.box(L+.3,L+.33,y1+i*1.0,y1+.5+i*1.0,H-.5,H-.2) for i in range(7)]
    g.set(color='#ffe9b0', emit=1); [g.box(x-1,x+1,y1+3.2,y1+3.5,H-.1,H-.03) for x in (6,14,22,30)]; g.set(emit=0)
@prop(ao_dist=2)
def pt_garage_l(g, gl):
    g.push(Matrix.Scale(-1, 4, Vector((0,1,0)))); pt_garage(g, gl); g.pop()
@prop(ao_dist=3)
def pt_canopy(g, gl):
    """Cubierta monumental de 30 m sobre las calzadas de buses."""
    n = 14; W = 10.3
    def arc(k, r=1): a = math.pi*k/n; return (W*math.cos(a), 5.2+4.4*math.sin(a)**.75*r)
    for x0 in (-15,-5,5):
        x1 = x0+10
        for k in range(n):
            (ya,za),(yb,zb) = arc(k), arc(k+1); lat = k in (3,4,9,10); g.set(color='#f7f4ec' if not lat else '#ffd257', rough=.4)
            if k in (6,7): g.set(color='#cfeaf2', emit=.0)
            g.add([(x0+.4,ya,za),(x1-.4,ya,za),(x1-.4,yb,zb),(x0+.4,yb,zb)], [(0,1,2,3)], True); g.set(color='#efe9dc' if not lat else '#f3c23f', emit=0); g.add([(x0+.4,ya,za-.1),(x1-.4,ya,za-.1),(x1-.4,yb,zb-.1),(x0+.4,yb,zb-.1)], [(3,2,1,0)], True)
    for x in (-15,-5,5,15):
        g.set(color=RED, rough=.4); g.tube([(x,*arc(k)) for k in range(n+1)], .2, 8)
        for s in (-1,1): g.tube([(x,s*W,0),(x,s*W,5.2)], .2, 10); g.tube([(x,s*W,3.0),(x,s*(W-2.0),6.7)], .1, 6)
# ---------- mobiliario ----------
@prop(ao=False)
def recharge(g, gl):
    """Máquina de recarga; frente a -Y."""
    g.set(color=YEL, rough=.35); g.box(-.42,.42,-.28,.28,0,1.85,.07); g.set(color='#1b1d24', rough=.3); g.box(-.34,.34,-.30,-.26,.55,1.72,.03); g.set(color='#3fc8ff', emit=1, rough=.2); g.box(-.27,.27,-.315,-.30,1.15,1.6); g.set(emit=0, color='#dfe4ea'); [g.box(-.24+i*.13,-.15+i*.13,-.33,-.30,.95-j*.10,1.02-j*.10) for i in range(3) for j in range(3)]; g.set(color='#38e08a', emit=1); g.box(.18,.28,-.32,-.30,.85,.97); g.set(emit=0, color=RED); g.box(-.44,.44,-.30,.30,1.72,2.0,.05); g.set(color=WHITE, emit=.8); text(g, 'RECARGA', 0, -.32, 1.86, .20, .02); g.set(emit=0)
@prop(ao=False)
def mapboard(g, gl):
    g.set(color='#4b505c', rough=.4); [g.box(x-.05,x+.05,-.05,.05,0,2.4) for x in (-1.0,1.0)]; g.set(color=RED); g.box(-1.12,1.12,-.07,.07,.75,2.45,.04); g.set(color=CREAM, emit=.35); g.box(-1.02,1.02,-.085,-.07,.85,2.35); g.set(emit=0)
@prop(ao=False)
def screen(g, gl):
    """Pantalla LED colgante, doble cara, eje X."""
    g.set(color='#15161c', rough=.4); g.box(-1.5,1.5,-.10,.10,-.38,.38,.04); g.set(color='#4b505c'); [g.box(x-.02,x+.02,-.02,.02,.38,1.1) for x in (-1.2,1.2)]
@prop(ao=False)
def totem(g, gl):
    g.set(color=RED, rough=.35); g.box(-.9,.9,-.16,.16,.0,4.3,.08); g.set(color=DARK); g.box(-.92,.92,-.18,.18,0,.4,.03); g.set(color=YEL); g.box(-.92,.92,-.175,.175,.5,.58)
@prop()
def lamp(g, gl):
    g.set(color='#4a505c', rough=.45); g.cyl(.14,0,.9,10,.10); g.cyl(.075,.9,7.4,8,.055); g.tube([(0,0,7.3),(0,-.35,7.75),(0,-1.6,7.95)], .05, 8); g.set(color='#2c2f38'); g.box(-.17,.17,-2.35,-1.5,7.88,8.02,.04); g.set(color='#fff0c4', emit=1); g.box(-.12,.12,-2.25,-1.6,7.86,7.885); g.set(emit=0)
@prop()
def lamp_plaza(g, gl):
    g.set(color='#23352f', rough=.5); g.cyl(.18,0,.35,10,.12); g.cyl(.06,.35,3.2,8,.045); [g.tube([(0,0,3.0),(s*.35,0,3.25),(s*.5,0,3.1)], .028, 6) for s in (-1,1)]; g.set(color='#ffe6a8', emit=1, rough=.4); [g.ball((s*.5,0,2.92),(.17,.17,.2),12,8) for s in (-1,1)]; g.ball((0,0,3.42),(.2,.2,.24),12,8); g.set(emit=0)
@prop()
def tlight(g, gl):
    """Semáforo con brazo hacia -Y; las luces las pinta el juego."""
    g.set(color=YEL, rough=.4); g.cyl(.12,0,5.6,10,.09); g.tube([(0,0,5.4),(0,-1.5,5.7),(0,-4.6,5.75)], .06, 8); g.set(color='#1b1d24', rough=.6)
    for y, z in ((0,3.6),(-4.4,5.6)): g.box(-.17,.17,y-.19,y+.19,z-.62,z+.55,.04); [g.tube([(-.17,y-.13,z+.33-k*.36),(-.34,y-.11,z+.42-k*.36),(-.34,y+.11,z+.42-k*.36),(-.17,y+.13,z+.33-k*.36)], .012, 4) for k in range(3)]
@prop()
def bench(g, gl):
    g.set(color='#8a5a34', rough=.7); [g.box(-.9,.9,-.25+k*.17,-.11+k*.17,.42,.47,.015) for k in range(3)]; [g.box(-.9,.9,.26,.30,.60+k*.17,.73+k*.17,.012) for k in range(2)]; g.set(color=DARK); [ (g.box(x-.04,x+.04,-.25,.28,.0,.42), g.box(x-.04,x+.04,.26,.32,.3,.95)) for x in (-.7,.7)]
@prop()
def trash(g, gl): g.set(color='#1f7a4d', rough=.5); g.cyl(.24,.08,.88,14,.29); g.set(color=DARK); g.cyl(.31,.86,.96,14,.2); g.cyl(.2,0,.1,10)
@prop()
def bollard(g, gl): g.set(color='#e9e4d8', rough=.8); g.cyl(.13,0,.62,12,.11); g.ball((0,0,.66),(.14,.14,.12),12,8); g.set(color=RED); g.cyl(.125,.42,.52,12,.122,cap=False)
@prop(ao=False)
def cone(g, gl):
    g.set(color='#ff6a1f', rough=.5); g.box(-.24,.24,-.24,.24,0,.05,.012); g.cyl(.17,.05,.70,14,.035); g.set(color='#ffffff'); g.cyl(.127,.27,.42,14,.096,cap=False)
@prop(ao=False)
def barricade(g, gl):
    for z in (.55,.95):
        for i in range(8): g.set(color='#ff6a1f' if i%2 else '#ffffff', rough=.5); x = -1.2+i*.3; g.box(x,x+.3,-.03,.03,z,z+.24)
    g.set(color=DARK); [g.tube([(s*1.0,-.35,0),(s*1.0,0,1.2),(s*1.0,.35,0)], .035, 6) for s in (-1,1)]
@prop()
def cart_tinto(g, gl):
    """Carrito de tintos: termos, vasos y sombrilla."""
    g.set(color='#1f7a6b', rough=.5); g.box(-.6,.6,-.35,.35,.35,.92,.05); g.set(color=YEL); g.box(-.64,.64,-.39,.39,.92,.97,.02); cs = ['#d81f33','#3b6fd6','#d9dde4']
    for i in range(3): 
        with g.at(-.36+i*.32,.1,.97): g.set(color=cs[i], rough=.3); g.cyl(.10,0,.36,12); g.set(color='#23252e'); g.cyl(.075,.36,.46,12,.05)
    g.set(color=WHITE); [ (g.push(Matrix.Translation((.38+.09*(k%2),-.2+.1*(k//2),.97))), g.cyl(.03,0,.09,8,.038), g.pop()) for k in range(6)]
    for s in (-1,1):
        with g.at(s*.42,-.38,.22,rx=math.pi/2): g.set(color='#1b1c22'); g.cyl(.22,-.03,.03,16); g.set(color=STEEL); g.cyl(.1,-.04,.04,10)
    umbrella(g, -.5, .28, 2.35, 1.15, ['#d81f33','#ffc21a']); g.set(color=WHITE, emit=.4); text(g, 'TINTO', 0, -.37, .64, .30, .02); g.set(emit=0)
def umbrella(g, x, y, h, r, cs, n=12):
    with g.at(x,y,0):
        g.set(color='#dcdcdc', rough=.4); g.cyl(.025,0,h,6)
        for k in range(n):
            a0, a1 = 2*math.pi*k/n, 2*math.pi*(k+1)/n; p = [(0,0,h+.05),(math.cos(a0)*r,math.sin(a0)*r,h-.42),(math.cos(a1)*r,math.sin(a1)*r,h-.42)]; m = [(math.cos(a)*r*.6,math.sin(a)*r*.6,h-.13) for a in (a0,a1)]
            g.set(color=cs[k%len(cs)], rough=.8); g.add([p[0],m[0],m[1],p[1],p[2]], [(0,1,2),(1,3,4,2)], False); g.add([p[0],m[0],m[1],p[1],p[2]], [(2,1,0),(2,4,3,1)], False)
@prop()
def cart_empanada(g, gl):
    g.set(color=RED, rough=.45); g.box(-.95,.95,-.42,.42,.35,.95,.06); g.set(color=CREAM); g.box(-1.0,1.0,-.47,.47,.95,1.01,.02); g.set(color=YEL); g.box(-.9,.9,-.44,-.41,.72,.86)
    g.set(color='#8b919c', rough=.3); [g.box(x-.02,x+.02,y-.02,y+.02,1.0,2.15) for x in (-.93,.93) for y in (-.38,.38)]; g.set(color='#b9bec8'); g.box(-.8,.1,-.3,.3,1.01,1.10,.02)
    for i in range(10): 
        with g.at(-.68+(i%5)*.17, -.14+(i//5)*.26, 1.13, rz=i): g.set(color='#e9a13b', rough=.7); g.ball((0,0,0),(.085,.055,.032),10,6,lambda p: Vector((p.x,max(p.y,-.25),p.z)))
    g.set(color='#d23c2a', rough=.3); [ (g.push(Matrix.Translation((x,.15,1.01))), g.set(color=c), g.cyl(.045,0,.2,8,.03), g.pop()) for x, c in ((.35,'#d23c2a'),(.5,'#e8c23a'),(.65,'#5a9a3c'))]
    with g.at(0,0,2.05): awning(g, -1.15, 1.15, .32, .85, RED, CREAM, .30, 0); 
    with g.at(0,0,2.05,rz=math.pi): awning(g, -1.15, 1.15, .32, .85, RED, CREAM, .30, 0)
    for s in (-1,1):
        with g.at(s*.62,-.46,.26,rx=math.pi/2): g.set(color='#1b1c22'); g.cyl(.26,-.035,.035,16); g.set(color=STEEL); g.cyl(.12,-.045,.045,10)
    g.set(color=YEL, emit=.7); text(g, 'EMPANADAS', 0, -.45, .54, .25, .02); g.set(emit=0)
@prop()
def cart_fruta(g, gl):
    g.set(color='#8a5a34', rough=.8); g.box(-1.0,1.0,-.5,.5,.55,.72,.03); [g.box(x-.04,x+.04,y-.04,y+.04,0,.55) for x in (-.9,.9) for y in (-.42,.42)]
    cs = [('#ff8a1f',.075),('#f2d21f',.08),('#d8304a',.07),('#63a83a',.10)]
    for i,(c,r) in enumerate(cs):
        x0 = -.78+i*.52; g.set(color='#a87444'); g.box(x0-.23,x0+.23,-.45,.45,.72,.80); g.set(color=c, rough=.5); [g.ball((x0-.14+(k%3)*.14,-.34+(k//3)*.17,.84+(.05 if k%2 else 0)),r,8,6) for k in range(15)]
    umbrella(g, 0, .3, 2.4, 1.35, ['#18a5a0','#fff4e0'])
@prop(ao_dist=1.5)
def kiosk(g, gl):
    g.set(color='#1f7a6b', rough=.5); g.box(-1.6,1.6,-.9,.9,0,1.0,.04); g.box(-1.6,1.6,.1,.9,1.0,2.5,.03); g.set(color='#ffd99a', emit=.8); g.quad((-1.5,.08,1.05),(1.5,.08,1.05),(1.5,.08,2.4),(-1.5,.08,2.4)); g.set(emit=0, color=CREAM); g.box(-1.68,1.68,-1.0,.1,1.0,1.07,.02); g.set(color='#1f7a6b'); [g.box(s*1.55-.05,s*1.55+.05,-.88,-.78,1.0,2.5) for s in (-1,1)]; g.box(-1.75,1.75,-1.05,.98,2.5,2.95,.06)
    cs = [RED,YEL,'#3b6fd6','#f07a2a','#6b3fa0','#3aa35c']; [ (g.set(color=cs[(i+j)%6], rough=.5), g.box(-1.38+i*.28,-1.18+i*.28,.0,.07,1.25+j*.4,1.5+j*.4)) for i in range(10) for j in range(3)]
    awning(g, -1.7, 1.7, 2.55, 1.1, YEL, CREAM, .4, -.9); g.set(color=CREAM, emit=.8); text(g, 'CHUZO & CO', 0, -1.07, 2.73, .36, .03); g.set(emit=0)
@prop()
def bikerack(g, gl):
    g.set(color='#3aa35c', rough=.4); [g.tube([(x,-.35,0),(x,-.35,.6),(x,0,.85),(x,.35,.6),(x,.35,0)], .03, 6) for x in (-.9,-.3,.3,.9)]
@prop()
def planter(g, gl):
    g.set(color='#c9c0ae', rough=.9); g.box(-1.1,1.1,-.4,.4,0,.5,.04); g.set(color='#3d8b47', rough=.95); [g.ball((-.8+i*.4,0,.62),(.3,.32,.24),8,6) for i in range(5)]; cs = ['#ff5a7a',YEL,'#b06be0']; [ (g.set(color=cs[i%3]), g.ball((-.95+i*.15,.2*math.sin(i*2.1),.80+.05*math.cos(i*3)),.055,6,4)) for i in range(13)]
@prop(ao_dist=2)
def billboard(g, gl):
    g.set(color='#4a505c', rough=.5); [g.cyl(0,0,0,3) if 0 else g.box(x-.12,x+.12,-.12,.12,0,5.0) for x in (-1.8,1.8)]; g.box(-3.1,3.1,-.12,.16,4.4,7.7,.05); g.set(color='#ffffff', emit=.3); g.box(-2.95,2.95,-.14,-.12,4.55,7.55); g.set(emit=0)
@prop()
def pole(g, gl):
    """Poste de luz con transformador."""
    g.set(color='#9c948a', rough=.95); g.cyl(.17,0,9.2,8,.11); g.set(color='#6d655c'); [g.box(-.06,.06,-1.1,1.1,z,z+.12) for z in (8.4,7.7)]; g.set(color='#d8d8d8', rough=.3); [ (g.push(Matrix.Translation((0,y,8.52))), g.cyl(.05,0,.16,6,.03), g.pop()) for y in (-1,-.4,.4,1)]; g.set(color='#7f868f', rough=.5); g.push(Matrix.Translation((.3,0,6.2))); g.cyl(.24,0,.9,12); g.pop()
@prop(ao=False)
def wires(g, gl):
    """Cables de 40 m entre postes (x de 0 a 40)."""
    g.set(color='#22242b', rough=.9)
    for y, z, s in ((-1,8.7,.8),(-.4,8.7,.9),(.4,8.7,.75),(1,8.7,.85),(-.9,7.9,1.1),(.7,7.85,1.0)): g.tube([(40*i/10, y, z-s*4*(i/10)*(1-i/10)) for i in range(11)], .018, 4, cap=False)
# ---------- vegetación ----------
def leafball(g, c, r, col, k=1):
    c0 = hexc(col); s = (r, r, r*.86) if not isinstance(r, tuple) else r; b = Geo(); b.ball(c, s, 12, 8, lambda p: p*(1+.10*math.sin(p.x*7+c[0]*9)*math.cos(p.y*6+c[1]*5+p.z*5)))
    cols = []
    for f in b.f: z = sum(b.v[i].z for i in f)/len(f); t = max(0,min(1,(z-(c[2]-s[2]))/(2*s[2]))); m = .58+.62*t; cols.append((c0[0]*m*(1+.35*t), c0[1]*m, c0[2]*m*(1-.2*t)))
    g.add([v[:] for v in b.v], b.f, True, cols)
@prop(ao_dist=2, ao_min=.6)
def tree_a(g, gl):
    g.set(color='#7a5334', rough=.95); g.tube([(0,0,0),(.05,0,1.2),(-.04,.05,2.4),(.05,0,3.4)], [.24,.17,.15,.10], 9); [g.tube([(0,0,2.2),(math.cos(a)*.6,math.sin(a)*.6,3.1)], [.09,.05], 6) for a in (0.4,2.5,4.4)]
    g.set(rough=.95, pat=4)
    for x,y,z,r,c in ((0,0,4.3,1.5,'#3f9a42'),(1.0,.4,3.7,1.1,'#4aa845'),(-1.0,.3,3.8,1.15,'#388c40'),(.1,-1.0,3.7,1.1,'#52b04a'),(-.2,.9,4.0,1.05,'#3f9a42'),(.5,-.2,5.2,1.0,'#66be4f')): leafball(g,(x,y,z),r,c)
    g.set(pat=0)
@prop(ao_dist=2, ao_min=.6)
def tree_b(g, gl):
    g.set(color='#b7a48c', rough=.9); g.tube([(0,0,0),(.08,0,2.5),(-.05,.05,5.5),(.05,0,8)], [.20,.15,.11,.05], 8); g.set(rough=.95, pat=4)
    for x,y,z,r,c in ((0,0,8.2,(1.0,1.0,1.4),'#5f9f63'),(.6,.2,6.4,(.95,.9,.9),'#4f9058'),(-.6,-.1,6.0,(.9,.9,.9),'#6aa96a'),(.1,-.6,5.1,(.8,.8,.7),'#4f9058'),(-.2,.5,7.2,(.9,.9,1.0),'#5f9f63')): leafball(g,(x,y,z),r,c)
    g.set(pat=0)
@prop(ao_dist=2, ao_min=.6)
def tree_flor(g, gl):
    g.set(color='#6b4a33', rough=.95); g.tube([(0,0,0),(.1,0,1.1),(0,.1,2.2)], [.16,.12,.08], 8); [g.tube([(.05,0,1.4),(math.cos(a)*.7,math.sin(a)*.7,2.3)], [.07,.04], 6) for a in (0,2,4)]; g.set(rough=.95, pat=4)
    for x,y,z,r,c in ((0,0,3.0,1.15,'#a44fc4'),(.8,.2,2.6,.8,'#c05fd0'),(-.75,.2,2.65,.85,'#8d45b8'),(0,-.8,2.6,.8,'#cf74dc'),(.1,.7,2.8,.8,'#5a9a48')): leafball(g,(x,y,z),r,c)
    g.set(pat=0)
@prop(ao_dist=2, ao_min=.6)
def tree_palma(g, gl):
    g.set(color='#cfc6b4', rough=.8); g.tube([(0,0,0),(.03,0,3.5),(0,0,7.6)], [.19,.15,.13], 10); g.set(color='#8d8472'); [g.cyl(.17,z,z+.06,10,cap=False) for z in [1+.8*i for i in range(8)]]
    for k in range(11):
        a = 2*math.pi*k/11; n = 6; L = []; Rr = []
        for i in range(n+1): t = i/n; r = t*2.4; z = 7.6+1.0*math.sin(t*2.2)-1.2*t*t; w = .30*math.sin(math.pi*min(1,t*.9+.08)); c, s = math.cos(a), math.sin(a); L.append((c*r-s*w,s*r+c*w,z-.14)); Rr.append((c*r+s*w,s*r-c*w,z-.14)); 
        M = [(math.cos(a)*(i/n)*2.4, math.sin(a)*(i/n)*2.4, 7.6+1.0*math.sin(i/n*2.2)-1.2*(i/n)**2) for i in range(n+1)]
        g.set(color='#4d9a45' if k%2 else '#5fb04d', rough=.8)
        for A_, B_ in ((L,M),(M,Rr)): f = [(i,i+1,n+2+i,n+1+i) for i in range(n)]; g.add(A_+B_, f, True); g.add([(x,y,z-.01) for x,y,z in A_+B_], [q[::-1] for q in f], True)
@prop()
def bush(g, gl):
    g.set(rough=.95, pat=4); [leafball(g,(x,y,z),r,c) for x,y,z,r,c in ((0,0,.4,.5,'#3f9a42'),(.45,.1,.32,.38,'#52b04a'),(-.42,.05,.34,.4,'#388c40'))]; g.set(pat=0); [ (g.set(color='#ffd23f'), g.ball((math.cos(i*2.4)*.5,math.sin(i*2.4)*.35,.62+.1*math.sin(i*5)),.045,6,4)) for i in range(8)]
@prop()
def hedge(g, gl): g.set(color='#3d8b47', rough=.95, pat=4); g.box(-2,2,-.25,.25,0,.62,.12); g.set(pat=0)
@prop()
def flowerbed(g, gl):
    cs = ['#ff5a7a',YEL,'#ffffff','#b06be0','#ff8a1f']; g.set(rough=.95, color='#4a9a45'); [g.ball((-1.5+i*.5,0,.05),(.35,.5,.16),8,6) for i in range(7)]; [ (g.set(color=cs[i%5]), g.ball((-1.7+(i*.618%1)*3.4,-.42+(i*.37%1)*.84,.22+.06*math.sin(i)),.065,6,4)) for i in range(34)]
@prop(ao=False)
def grass(g, gl):
    r2 = __import__('random').Random(2); g.set(rough=.95)
    for i in range(22): x, y, a, h = r2.uniform(-.5,.5), r2.uniform(-.4,.4), r2.uniform(0,3.1), r2.uniform(.12,.28); g.set(color=r2.choice(['#5fae4a','#4a9a3f','#78c255'])); d = (math.cos(a)*.03, math.sin(a)*.03); f = [(x-d[0],y-d[1],0),(x+d[0],y+d[1],0),(x+d[1]*2,y+d[0]*2,h)]; g.add(f,[(0,1,2),(2,1,0)],False)
@prop(ao_dist=2)
def playground(g, gl):
    g.set(color=YEL, rough=.4); [g.tube([(x,-1.2,0),(x,0,2.6),(x,1.2,0)], .06, 8) for x in (-1.6,1.6)]; g.tube([(-1.6,0,2.6),(1.6,0,2.6)], .06, 8); g.set(color=DARK); [g.tube([(x+d,0,2.6),(x+d,.1,.55)], .012, 4) for x in (-.7,.7) for d in (-.22,.22)]; g.set(color=RED); [g.box(x-.25,x+.25,-.02,.22,.5,.55,.02) for x in (-.7,.7)]
    with g.at(4.5,0,0): g.set(color='#3b6fd6'); [g.box(x-.06,x+.06,y-.06,y+.06,0,2.6) for x in (-.6,.6) for y in (-.6,.6)]; g.set(color=YEL); g.box(-.7,.7,-.7,.7,1.5,1.6,.03); g.set(color=RED, rough=.3); g.add([(.7,-.4,1.6),(3.2,-.4,.25),(3.2,.4,.25),(.7,.4,1.6)],[(0,1,2,3)],True); [g.box(0,0,0,0,0,0) if 0 else g.tube([(.7,s*.42,1.75),(3.2,s*.42,.40)], .05, 6) for s in (-1,1)]; g.add([(-.9,-.9,2.6),(.9,-.9,2.6),(.9,.9,2.6),(-.9,.9,2.6),(0,0,3.5)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],False)
@prop(ao=False)
def banner(g, gl):
    g.set(color='#8a5a34', rough=.8); g.cyl(.025,-.9,1.1,6); g.set(color=WHITE, rough=.9); g.box(-.55,.55,-.03,-.01,.45,1.15); g.set(color=RED); text(g, 'NO MÁS', 0, -.035, .95, .22, .01); text(g, 'TRANCÓN', 0, -.035, .68, .19, .01)
@prop(ao=False)
def puddle(g, gl):
    n = 26; g.set(color='#6d8498', rough=.02, pat=5); P_ = [((1+.22*math.sin(a*3+1)+.12*math.sin(a*5))*math.cos(a)*1.0,(1+.22*math.sin(a*3+1)+.12*math.sin(a*5))*math.sin(a)*.7,0) for a in [2*math.pi*k/n for k in range(n)]]; g.add(P_, [tuple(range(n))], False)
@prop(ao=False)
def manhole(g, gl): g.set(color='#4a4d55', rough=.6); g.cyl(.38,0,.012,18); g.set(color='#5d616b'); [g.box(-.3,.3,-.27+i*.12,-.22+i*.12,.012,.018) for i in range(5)]
@prop()
def bag(g, gl): g.set(color='#3b6fd6', rough=.8); g.box(-.35,.35,-.22,.22,0,.55,.1); g.set(color=YEL); g.box(-.36,.36,-.23,.23,.2,.27,.02)
@prop()
def guitar(g, gl): g.set(color='#c9812f', rough=.3); g.ball((0,0,0),(.19,.06,.16),14,8); g.ball((0,0,.22),(.14,.055,.12),14,8); g.set(color='#1b1510'); g.ball((0,-.045,.10),(.05,.02,.05),10,6); g.set(color='#4a2a1a'); g.box(-.025,.025,-.05,-.01,.25,.80); g.box(-.045,.045,-.05,-.005,.80,.94)
# ---------- objetos ----------
@prop(ao=False)
def it_tinto(g, gl): g.set(color=WHITE, rough=.4); g.cyl(.11,0,.26,18,.15,cap=False); g.cyl(.105,.0,.26,18,.145,cap=False); g.set(color='#3a1f12', rough=.15); g.cyl(.0,.0,.0,3) if 0 else g.add([(math.cos(2*math.pi*k/18)*.14,math.sin(2*math.pi*k/18)*.14,.23) for k in range(18)],[tuple(range(18))],False); g.set(color='#b0693a', rough=.8); g.cyl(.122,.07,.18,18,.138,cap=False); g.set(color=RED); g.ball((0,-.138,.125),(.035,.01,.035),10,6)
@prop(ao=False)
def it_empanada(g, gl):
    g.set(color='#eba63c', rough=.6); g.ball((0,0,.16),(.24,.09,.17),20,12,lambda p: Vector((p.x,p.y,max(p.z,-.45)))); g.set(color='#d98a28'); g.tube([(math.cos(a)*.235,0,.16+math.sin(a)*.168) for a in [math.pi*k/16-.35+.7*k/16*0 for k in range(17)]], [.016+.012*(k%2) for k in range(17)], 6)
@prop(ao=False)
def it_sombrilla(g, gl): umbrella(g, 0,0,.62,.34,['#3b6fd6','#ffffff'],10); g.set(color='#7a4a28'); g.tube([(0,0,.04),(0,0,-.02),(.05,0,-.05),(.09,0,-.01)], .02, 6)
@prop(ao=False)
def it_bateria(g, gl): g.set(color='#23252e', rough=.3); g.box(-.13,.13,-.05,.05,0,.38,.03); g.set(color='#38e08a', emit=1); [g.box(-.07,.07,-.055,-.05,.07+i*.07,.12+i*.07) for i in range(4)]; g.set(emit=0, color='#dfe4ea'); g.box(-.05,.05,-.03,.03,.38,.42)
@prop(ao=False)
def it_audifonos(g, gl): g.set(color='#f0418a', rough=.3); g.tube([(math.cos(a)*.17,0,.2+math.sin(a)*.2) for a in [math.pi*k/16 for k in range(17)]], .024, 8); [ (g.set(color='#23252e'), g.push(Matrix.Translation((s*.16,0,.17)) @ Matrix.Rotation(math.pi/2,4,'Y')), g.cyl(.085,-.04,.04,16), g.pop()) for s in (-1,1)]
@prop(ao=False)
def it_tenis(g, gl):
    for s in (-1,1): 
        with g.at(s*.11,0,0): g.set(color='#ffffff', rough=.6); g.box(-.075,.075,-.2,.16,0,.05,.02); g.set(color='#18a5a0'); g.ball((0,-.09,.08),(.07,.11,.06),12,8); g.ball((0,.07,.10),(.065,.09,.09),12,8); g.set(color=YEL); g.box(-.078,.078,-.05,-.01,.05,.11,.01)
@prop(ao=False)
def it_tarjeta(g, gl): g.set(color='#f7c531', rough=.18); g.box(-.22,.22,-.012,.012,0,.28,.012); g.set(color='#fff3b8', rough=.1); g.box(-.17,-.07,-.018,-.012,.14,.21,.004); g.set(color='#c98f12'); g.box(-.18,.18,-.018,-.012,.05,.075)
@prop(ao=False)
def it_gps(g, gl): g.set(color='#e8344e', rough=.3); g.ball((0,0,.30),(.15,.10,.15),16,12); g.cyl(.12,.03,.24,14,.12) if 0 else None; g.add([(math.cos(2*math.pi*k/14)*.125,math.sin(2*math.pi*k/14)*.085,.215) for k in range(14)]+[(0,0,0)], [(k,14,(k+1)%14) for k in range(14)], True); g.set(color='#ffffff'); g.ball((0,-.085,.31),(.065,.03,.065),12,8)
@prop(ao=False)
def it_moneda(g, gl):
    with g.at(0,0,.2,rx=math.pi/2): g.set(color='#f7c531', rough=.2); g.cyl(.17,-.022,.022,22); g.set(color='#ffe48a'); g.cyl(.125,-.03,.03,22); 
    g.set(color='#c98f12'); [g.box(-.02,.02,y-.004,y+.004,.10,.30) for y in (-.032,.032)]; [g.box(-.06,.06,y-.004,y+.004,z,z+.03) for y in (-.032,.032) for z in (.12,.185,.25)]

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    reset(); obs = {}
    for n, (f, kw) in P.items():
        g, gl = Geo(), Geo(); f(g, gl); k = dict(ao=True, ao_dist=.8, ao_min=.5, ground=not n.startswith('it_')); k.update(kw); obs[n] = g.to_object(n, **k); park(obs[n])
        if gl.f: obs[n+'_glass'] = gl.to_object(n+'_glass', ao=False); park(obs[n+'_glass'])
        print(n, len(g.f)+len(gl.f))
    if 'preview' in argv:
        mg = material('gl'); mg.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .25; mg.surface_render_method = 'BLENDED'; material().use_backface_culling = True
        g = Geo(); g.set(color='#8a8f98'); g.box(-90,90,-60,60,-.1,0); fl = g.to_object('floor', ao=False); fl.data.materials.append(material()); made = []
        def put(n, x=0, y=0, z=0, rz=0):
            for k in (n, n+'_glass'):
                if k in obs: o = obs[k].copy(); bpy.context.scene.collection.objects.link(o); o.location = (x,y,z); o.rotation_euler.z = rz; made.append(o); (not o.data.materials) and o.data.materials.append(mg if k.endswith('_glass') else material())
        def clear(): [bpy.data.objects.remove(o) for o in made]; made.clear()
        o_ = lambda n: os.path.join(OUT, n)
        put('st_bay',15); put('st_hall',36); put('br_stairs_in',42); put('br_deck',51.1); put('br_stairs_out',41,22.6); put('br_stairs_out',41,-22.6)
        preview(o_('st_a.png'), (62,-34,15), (32,0,2), res=(1500,800), lens=30); preview(o_('st_b.png'), (39.5,-.6,2.6), (10,.2,1.9), res=(1300,760), lens=20); clear()
        put('pt_hall'); put('pt_gallery'); put('pt_garage'); put('pt_canopy',49); put('st_bay',49); preview(o_('pt_a.png'), (-46,-24,9), (-4,0,3), res=(1500,800), lens=28); preview(o_('pt_b.png'), (-20,3,3.2), (0,-1,2.2), res=(1300,760), lens=20); clear()
        x = 0
        for n in ['lamp','lamp_plaza','tlight','bench','trash','bollard','cone','barricade','cart_tinto','cart_empanada','cart_fruta','kiosk','planter','recharge','mapboard','tree_a','tree_b','tree_flor','tree_palma','bush','playground']: w = obs[n].dimensions.x+.5; put(n, x+w/2); x += w
        preview(o_('props_a.png'), (x*.5,-28,5), (x*.5,0,3.2), res=(1800,640), lens=26); clear(); x = 0
        for n in [k for k in P if k.startswith('it_')]+['guitar','bag']: put(n, x); x += .55
        preview(o_('props_b.png'), (x*.5-.25,-4,1.2), (x*.5-.25,0,.2), res=(1500,420), lens=32)
    else:
        [unpark(o) for o in obs.values()]; export(os.path.join(OUT, 'street_raw.glb'))
