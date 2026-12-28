"""Vehículos de tráfico. +X adelante. La ranura 3 marca la pintura (color por instancia)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from buildings import text
V = {}
def veh(f): V[f.__name__] = f; return f
def wheel(g, x, y, r=.33, w=.22):
    with g.at(x, y, r, rx=math.pi/2): g.set(color='#1b1c22', rough=.9, slot=0); g.cyl(r,-w/2,w/2,16,r); g.set(color='#cfd4dc', rough=.3); g.cyl(r*.58,-w/2-.012,w/2+.012,12); g.set(color='#6f7580'); g.cyl(r*.2,-w/2-.02,w/2+.02,8)
def car(g, L, W, hb, hc, cab, paint=True, col=(1,1,1), rf=None):
    """hb: alto de carrocería, hc: alto total, cab=(x0,x1,x2,x3) base y techo de cabina."""
    w = W/2; z0 = .28; g.set(color=col, slot=3 if paint else 0, rough=.22); n = 20
    P = [(-L/2,.42),(-L/2-.0,.62),(-L/2+.06,hb-.08),(-L/2+.25,hb),(L/2-.75,hb-.03),(L/2-.25,hb-.12),(L/2-.02,.66),(L/2,.42)]
    bm = bmesh.new(); prof = P+[(L/2-.08,z0),(-L/2+.08,z0)]
    a = [bm.verts.new((x,-w,z)) for x,z in prof]; b = [bm.verts.new((x,w,z)) for x,z in prof]; m = len(prof); bm.faces.new(a[::-1]); bm.faces.new(b); [bm.faces.new((a[i],a[(i+1)%m],b[(i+1)%m],b[i])) for i in range(m)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=[e for e in bm.edges], offset=.07, segments=2, profile=.6, affect='EDGES', clamp_overlap=True); g.addbm(bm, True)
    x0,x1,x2,x3 = cab; wi = w-.06; wt = w-.24; zt = hc
    g.set(color=col if rf is None else rf); g.box(x1-.02,x2+.02,-wt,wt,zt-.07,zt,.03)
    pil = lambda p, q, r: g.tube([p,q], r, 6)
    for s in (-1,1): g.set(color=col); pil((x0,s*wi,hb-.02),(x1,s*wt,zt-.04),.045); pil((x3,s*wi,hb-.02),(x2,s*wt,zt-.04),.045); pil(((x1+x2)/2-.1,s*wi,hb-.02),((x1+x2)/2-.1,s*wt,zt-.04),.05)
    g.set(color='#2d3d4e', slot=0, rough=.05, pat=2)
    B_ = [(x0,wi,hb-.02),(x3,wi,hb-.02),(x2,wt,zt-.05),(x1,wt,zt-.05)]
    g.quad(*B_[::-1]); g.quad(*[(x,-y,z) for x,y,z in B_]); g.quad((x3,-wi,hb-.02),(x3,wi,hb-.02),(x2,wt,zt-.05),(x2,-wt,zt-.05)); g.quad((x0,wi,hb-.02),(x0,-wi,hb-.02),(x1,-wt,zt-.05),(x1,wt,zt-.05)); g.set(pat=0)
    for s in (-1,1):
        g.set(color='#fffbe6', emit=1, rough=.1); g.ball((L/2-.06,s*(w-.28),.66),(.06,.15,.085),12,6); g.set(color='#ff2f2f'); g.box(-L/2-.012,-L/2+.05,s*(w-.36),s*(w-.10),.70,.84,.015); g.set(emit=0, color=col, slot=3 if paint else 0, rough=.3); g.ball((x3-.25,s*(w+.07),hb+.07),(.06,.09,.06),8,6); g.set(slot=0)
        for x in (-L/2+.72, L/2-.75): wheel(g, x, s*(w-.09)); g.set(color='#17181d', rough=.95); g.tube([(x+math.cos(math.pi*k/10)*.39, s*(w+.004), .33+math.sin(math.pi*k/10)*.39) for k in range(11)], .035, 5)
    g.set(color='#23252e', rough=.6); g.box(L/2-.05,L/2+.015,-w+.45,w-.45,.42,.56,.015); g.set(color='#f2d21f'); g.box(L/2+.005,L/2+.022,-.2,.2,.44,.54); g.box(-L/2-.022,-L/2-.005,-.2,.2,.50,.60)
@veh
def v_sedan(g): car(g, 4.3, 1.75, .92, 1.46, (-1.65,-1.05,.35,1.15))
@veh
def v_hatch(g): car(g, 3.6, 1.66, .95, 1.52, (-1.68,-1.35,.30,1.0))
@veh
def v_suv(g): car(g, 4.5, 1.86, 1.08, 1.74, (-2.0,-1.75,.45,1.15)); g.set(color='#23252e', rough=.5); [g.tube([(-1.6,s*.62,1.78),(.35,s*.62,1.78)], .025, 6) for s in (-1,1)]
@veh
def v_taxi(g):
    car(g, 3.7, 1.66, .95, 1.52, (-1.70,-1.35,.32,1.05), False, hexc('#ffc400')); g.set(color='#ffffff', emit=1, rough=.4); g.box(-.35,-.10,-.38,.38,1.52,1.70,.03); g.set(emit=0, color='#1b1c22')
    for i in range(10): [g.box(-1.5+i*.28,-1.36+i*.28,s*.832,s*.838,.74+(.07 if i%2 else 0),.81+(.07 if i%2 else 0)) for s in (-1,1)]
@veh
def v_van(g): 
    g.set(color=(1,1,1), slot=3, rough=.35); g.box(-2.5,1.2,-.95,.95,.35,2.35,.09); g.box(1.0,2.4,-.92,.92,.35,1.25,.12); g.set(color='#2d3d4e', slot=0, rough=.05, pat=2); g.quad((1.95,-.82,1.22),(1.95,.82,1.22),(1.22,.80,2.2),(1.22,-.80,2.2)); g.set(pat=0)
    for s in (-1,1): g.set(color='#2d3d4e', rough=.05, pat=2); q = [(.35,s*.955,1.3),(1.18,s*.955,1.3),(1.18,s*.955,2.1),(.35,s*.955,2.1)]; g.quad(*(q if s<0 else q[::-1])); g.set(pat=0, color='#fffbe6', emit=1); g.ball((2.38,s*.62,.85),(.06,.15,.1),10,6); g.set(emit=0); [wheel(g,x,s*.86,.36,.24) for x in (-1.6,1.6)]
    g.set(color='#d81f33', rough=.5)
    for s in (-1,1): 
        with g.at(-.9, s*.96, 1.45, rz=0 if s<0 else math.pi): text(g, 'ACARREOS', 0,0,0,.42,.02)
@veh
def v_bus_azul(g):
    """Bus zonal azul, genérico."""
    L, w, h = 8.6, 1.15, 2.95; g.set(color='#2b7fd4', slot=0, rough=.3); g.box(-L/2,L/2,-w,w,.38,1.45,.08); g.box(-L/2,L/2,-w,w,2.42,h,.12); g.set(color='#eef3f7'); g.box(-L/2+.4,L/2-.6,-w+.15,w-.15,h-.02,h+.12,.05); g.set(color='#24303c', rough=.05, pat=2); g.box(-L/2+.05,L/2-.05,-w+.03,w-.03,1.4,2.46); g.set(pat=0, color='#2b7fd4', rough=.3)
    for i in range(7): [g.box(-L/2+.02+i*1.42-.05,-L/2+.02+i*1.42+.07,s*(w-.02),s*(w+.005),1.4,2.46) for s in (-1,1)]
    g.set(color='#ffffff'); [g.box(-L/2+.1,L/2-.1,s*w,s*(w+.012),1.02,1.16) for s in (-1,1)]
    for s in (-1,1): g.set(color='#fffbe6', emit=1); g.ball((L/2-.02,s*.8,.8),(.05,.17,.11),10,6); g.set(color='#ff2f2f'); g.box(-L/2-.012,-L/2+.03,s*.75,s*1.0,.8,1.05); g.set(emit=0); [wheel(g,x,s*(w-.12),.46,.28) for x in (-2.6,2.7)]
    g.set(color='#ffa92a', emit=1); g.box(L/2-.01,L/2+.012,-.75,.75,2.55,2.8); g.set(emit=0)
def rider(g, x, z, shirt, helmet, lean=.35, pants='#2f3b57', skin='#c98a5e'):
    """Conductor sencillo y suave."""
    g.set(slot=3, color=(1,1,1), rough=.85); g.tube([(x,0,z),(x+.06+lean*.2,0,z+.28),(x+.10+lean*.45,0,z+.52)], [.15,.17,.13], 12)
    hx, hz = x+.13+lean*.6, z+.80; g.set(slot=0, color=skin, rough=.6); g.ball((hx,0,hz),(.155,.15,.17),14,10); g.set(color=helmet, rough=.25); g.ball((hx-.015,0,hz+.05),(.185,.18,.165),16,10,lambda p: Vector((p.x,p.y,max(p.z,-.15))))
    for s in (-1,1): g.set(slot=3, color=(1,1,1), rough=.85); g.tube([(x+.10+lean*.42,s*.15,z+.46),(x+.30+lean*.4,s*.24,z+.28)], [.062,.05], 8); g.set(slot=0, color=skin); g.tube([(x+.30+lean*.4,s*.24,z+.28),(x+.56+lean*.3,s*.24,z+.26)], [.045,.038], 8); g.set(color=pants, rough=.9); g.tube([(x,s*.08,z),(x+.34,s*.12,z-.03),(x+.22,s*.12,z-.40)], [.09,.075,.055], 8); g.set(color='#f2f2f2'); g.ball((x+.27,s*.12,z-.44),(.11,.055,.05),8,6)
@veh
def v_moto(g):
    for x in (-.62,.66): wheel(g, x, 0, .31, .12)
    g.set(color=(1,1,1), slot=3, rough=.25); g.ball((.12,0,.80),(.30,.15,.15),14,8); g.ball((-.5,0,.78),(.28,.10,.09),12,8); g.set(slot=0, color='#23252e', rough=.7); g.ball((-.28,0,.83),(.36,.13,.06),12,8); g.box(-.2,.25,-.12,.12,.32,.62,.05); g.set(color='#b9bec8', rough=.25); [g.tube([(.66,s*.09,.31),(.48,s*.09,.98)], .025, 6) for s in (-1,1)]; g.tube([(-.62,.1,.32),(-.1,.13,.35),(.1,.13,.42)], .04, 8); g.tube([(.42,-.33,1.05),(.46,0,1.02),(.42,.33,1.05)], .02, 6); g.set(color='#fffbe6', emit=1); g.ball((.62,0,.92),(.07,.09,.09),10,6); g.set(emit=0); rider(g, -.22, .92, None, '#d81f33', .2)
    g.set(color='#ff7a1f', rough=.6); g.box(-.86,-.45,-.24,.24,.86,1.32,.04); g.set(color='#ffffff'); 
    with g.at(-.655,-.245,1.1): text(g, 'YA VOY', 0,0,0,.11,.01)
@veh
def v_bici(g):
    for x in (-.52,.52):
        with g.at(x,0,.34,rx=math.pi/2): g.set(color='#1b1c22', slot=0, rough=.9); g.tube([(math.cos(a)*.32,math.sin(a)*.32,0) for a in [2*math.pi*k/20 for k in range(20)]], .022, 6, closed=True); g.set(color='#cfd4dc', rough=.3); [g.tube([(0,0,0),(math.cos(a)*.31,math.sin(a)*.31,0)], .004, 3, cap=False) for a in [2*math.pi*k/10 for k in range(10)]]
    g.set(color=YELB, rough=.3); f = [(-.52,0,.34),(-.12,0,.34),(-.2,0,.80),(.36,0,.82),(-.12,0,.34)]; g.tube(f[:2],.018,6); g.tube([f[0],f[2]],.016,6); g.tube([f[1],f[2]],.02,6); g.tube([f[2],f[3]],.02,6); g.tube([f[1],f[3]],.02,6); g.tube([(.52,0,.34),(.36,0,.82),(.33,0,1.0)],.02,6); g.set(color='#23252e'); g.tube([(.36,-.24,1.0),(.33,0,1.0),(.36,.24,1.0)],.017,6); g.ball((-.22,0,.88),(.14,.07,.035),10,6); rider(g, -.2, .93, None, '#3b6fd6', .55)
YELB = '#ffc21a'
if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    reset(); x = 0
    for n, f in V.items(): g = Geo(); f(g); ob = g.to_object(n, ao=True, ao_dist=.7, ao_min=.5); print(n, len(g.f)); ob['L'] = ob.dimensions.x
    if 'preview' in argv:
        y = 0
        for n in V: o = bpy.data.objects[n]; o.location.y = y; o.rotation_euler.z = -.5; y += 3.2 if n != 'v_bus_azul' else 4.2; o.data.materials.append(material()); 
        g = Geo(); g.set(color='#8a8f98'); g.box(-60,60,-60,60,-.1,0); fl = g.to_object('floor', ao=False); fl.data.materials.append(material()); preview(os.path.join(OUT,'veh.png'), (24,y*.42,6.5), (0,y*.42,.7), res=(1700,600), lens=36)
    else: export(os.path.join(OUT, 'vehicles_raw.glb'))
