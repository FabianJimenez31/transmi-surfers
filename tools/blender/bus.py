"""Bus articulado / biarticulado por secciones. Marco local glTF: +X adelante, +Y arriba, +Z derecha.
En Blender: X adelante, Z arriba, Y izquierda (glTF z = -Y). Puertas al lado izquierdo (+Y)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
B = DIMS['bus']; W, FL, CE, RF = B['halfW'], B['floorY'], B['ceilY'], B['roofY']; DW, DH = B['doorW'], B['doorH']
RED, RED2, CREAM, DARK, GREY = '#d81f33', '#a81226', '#fff4e0', '#23252e', '#c9ced6'
YEL = '#ffc21a'

def profile(k=0):
    """Contorno (y,z) de media carrocería, de abajo al techo."""
    return [(W-.05-k, .42), (W-k, .55), (W-k, 1.0), (W-k, 1.72), (W-.02-k, 2.72), (W-.07-k, 3.08), (W-.22-k, 3.26), (W-.52-k, RF), (0, RF+.03)]

def side_panel(g, x0, x1, y, z0, z1, out=1):
    g.quad(*([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)] if (out > 0) == (y < 0) else [(x1,y,z0),(x0,y,z0),(x0,y,z1),(x1,y,z1)]))

def wheel(g, x, side):
    r = .47
    with g.at(x, side*(W-.105), r, rx=math.pi/2):
        g.set(color='#1b1c22', rough=.9); g.tube([(math.cos(a)*.33, math.sin(a)*.33, 0) for a in [2*math.pi*k/22 for k in range(22)]], .14, 10, closed=True)
        g.set(color='#b9bec8', rough=.35); g.cyl(.24, -.10, .10, 18); g.set(color='#7d828e'); g.cyl(.09, -.135, .135, 10)
        for k in range(8): a = 2*math.pi*k/8; g.set(color='#4b4f5a'); g.ball((math.cos(a)*.165, math.sin(a)*.165, -side*-.10), .022, 6, 4); g.ball((math.cos(a)*.165, math.sin(a)*.165, -.10), .022, 6, 4)

def arch(g, x, side):
    """Guardabarro oscuro."""
    g.set(color='#191a20', rough=.9); n = 14; y = side*(W+.004)
    P = [(x+math.cos(math.pi*k/n)*.62, .40+math.sin(math.pi*k/n)*.62) for k in range(n+1)]
    for k in range(n):
        a, b = P[k], P[k+1]; f = [(a[0],y,a[1]),(b[0],y,b[1]),(b[0],y,.40),(a[0],y,.40)]
        g.quad(*(f[::-1] if side > 0 else f))
    g.set(color=RED2, rough=.4); g.tube([(p[0], y, p[1]) for p in P], .03, 6)

def section(kind, L, doors, wheels, x_start):
    """Devuelve (exterior, interior, vidrio). x local: 0 = frente de la sección, negativo hacia atrás."""
    ex, it, gl = Geo(), Geo(), Geo()
    first, last = kind == 'A', kind in ('B_end', 'C')
    f0 = -.35 if first else 0; e0 = -L
    dz0, dz1 = FL, FL+DH; w0, w1 = 1.72, 2.62                     # ventanas
    ds = sorted([-(d - x_start) for d in doors], reverse=True)
    def spans(side):
        """Tramos macizos y vanos en X."""
        cuts = [(d-DW/2, d+DW/2) for d in ds] if side > 0 else []
        return cuts
    for side in (1, -1):
        cuts = spans(side); xs = [e0] + [c for a in sorted(cuts) for c in a] + [f0]; solid = [(xs[i], xs[i+1]) for i in range(0, len(xs), 2)]
        pr = profile()
        for (a, b) in solid:
            if b-a < .05: continue
            for (y0,z0),(y1,z1) in zip(pr, pr[1:]):
                if z0 >= 1.70 and z1 <= 2.75: continue           # franja de ventanas
                if z0 >= 2.70: continue
                col = RED if z0 >= .5 else '#8e1022'; ex.set(color=col, rough=.28)
                q = [(a,side*y0,z0),(b,side*y0,z0),(b,side*y1,z1),(a,side*y1,z1)]; ex.quad(*(q if side < 0 else q[::-1]))
            # filete crema y línea amarilla
            for z0, z1, c in ((1.10,1.30,CREAM),(1.33,1.38,YEL)): ex.set(color=c, rough=.3); y = side*(W+.006); q = [(a,y,z0),(b,y,z0),(b,y,z1),(a,y,z1)]; ex.quad(*(q if side < 0 else q[::-1]))
            # parales y vidrios
            n = max(1, round((b-a)/1.45)); st = (b-a)/n
            for i in range(n+1):
                x = a+st*i; ex.set(color=DARK, rough=.3); x0, x1 = max(a, x-.055), min(b, x+.055); y = side*(W-.006)
                q = [(x0,y,1.70),(x1,y,1.70),(x1,side*(W-.022),2.74),(x0,side*(W-.022),2.74)]; ex.quad(*(q if side < 0 else q[::-1]))
                it.set(color='#5b606d', rough=.6); y = side*(W-.075); q = [(x0-.01,y,1.70),(x1+.01,y,1.70),(x1+.01,y,2.74),(x0-.01,y,2.74)]; it.quad(*(q[::-1] if side < 0 else q))
            for i in range(n):
                gl.set(color='#9fc4d8', rough=.06, pat=2); x0, x1 = a+st*i+.05, a+st*(i+1)-.05; y = side*(W-.012); q = [(x0,y,1.72),(x1,y,1.72),(x1,side*(W-.026),2.72),(x0,side*(W-.026),2.72)]; gl.quad(*(q if side < 0 else q[::-1])); gl.set(pat=0)
                ex.set(color=DARK, rough=.3)
                for z in (1.70, 2.70): ex.box(a+st*i, a+st*(i+1), side*(W-.03), side*(W+.002), z, z+.045)
            # interior: friso bajo ventana y banda superior
            for z0, z1, c in ((FL,1.18,'#8f95a3'),(1.18,1.72,'#e7e3da'),(2.72,CE-.10,'#efece4')): it.set(color=c, rough=.7); y = side*(W-.08); q = [(a,y,z0),(b,y,z0),(b,y,z1),(a,y,z1)]; it.quad(*(q[::-1] if side < 0 else q))
        for (a, b) in cuts:                                      # marco de puerta
            ex.set(color=DARK, rough=.35); y = side*W
            ex.box(a-.05, a, side*(W-.08), side*(W+.012), .5, dz1+.05); ex.box(b, b+.05, side*(W-.08), side*(W+.012), .5, dz1+.05); ex.box(a-.05, b+.05, side*(W-.08), side*(W+.012), dz1, dz1+.10)
            ex.set(color=RED, rough=.28); q = [(a,y,.5),(b,y,.5),(b,y,FL),(a,y,FL)]; ex.quad(*(q if side < 0 else q[::-1]))
            ex.set(color=YEL, rough=.5); ex.box(a, b, side*(W-.02), side*(W+.03), FL-.05, FL)
            it.set(color=YEL, rough=.6, emit=.0); it.box(a, b, side*(W-.32), side*(W-.0), FL, FL+.012); it.set(color='#e7e3da'); y2 = side*(W-.08); q = [(a,y2,dz1+.05),(b,y2,dz1+.05),(b,y2,CE-.10),(a,y2,CE-.10)]; it.quad(*(q[::-1] if side < 0 else q))
            it.set(color='#ff5a2a', emit=1); it.box((a+b)/2-.12, (a+b)/2+.12, side*(W-.10), side*(W-.075), dz1+.12, dz1+.19); it.set(emit=0)
        # hombro y techo
        for (y0,z0),(y1,z1) in list(zip(pr, pr[1:]))[4:]:
            ex.set(color=RED if z0 < 3.0 else (CREAM if z0 < 3.2 else '#f3ead8'), rough=.3, smooth=True); q = [(e0,side*y0,z0),(f0,side*y0,z0),(f0,side*y1,z1),(e0,side*y1,z1)]; ex.quad(*(q if side < 0 else q[::-1])); ex.set(smooth=False)
    # equipos de techo
    ex.set(color='#e4e7ec', rough=.5); mid = (f0+e0)/2
    ex.box(mid-1.1, mid+1.1, -.62, .62, RF, RF+.26, .08); ex.set(color='#8a90a0')
    for i in range(5): ex.box(mid-.8+i*.36, mid-.62+i*.36, -.45, .45, RF+.26, RF+.275)
    for w in wheels:
        for s in (1,-1): arch(ex, w, s); wheel(ex, w, s)
    ex.set(color='#26272f', rough=.9); ex.box(e0+.1, f0-.2, -W+.12, W-.12, .30, .55)
    # piso, techo, luces
    it.set(color='#6c7280', rough=.75, pat=3); it.quad((e0,-W+.08,FL),(f0,-W+.08,FL),(f0,W-.08,FL),(e0,W-.08,FL)); it.set(pat=0)
    it.set(color='#4c515e'); it.quad((e0,-.24,FL+.004),(f0,-.24,FL+.004),(f0,.62,FL+.004),(e0,.62,FL+.004))
    it.set(color='#f4f1ea', rough=.8); yc = W-.30
    it.quad((e0,yc,CE),(f0,yc,CE),(f0,-yc,CE),(e0,-yc,CE))
    for s in (1,-1): q = [(e0,s*(W-.08),CE-.10),(f0,s*(W-.08),CE-.10),(f0,s*yc,CE),(e0,s*yc,CE)]; it.quad(*(q[::-1] if s < 0 else q))
    it.set(color='#fffbe8', emit=1, rough=.4)
    for i in range(int(L/1.6)): x = e0+.7+i*1.6; it.box(x, x+1.1, -.12, .12, CE-.03, CE-.008)
    it.set(emit=0)
    # pasamanos: tubos amarillos y colgantes
    it.set(color=YEL, rough=.3); a, b = e0+.25, f0-(2.2 if first else .25)
    for y in (.42,-.38): it.tube([(a,y,CE-.24),(b,y,CE-.24)], .017, 8)
    for i in range(int((b-a)/.62)):
        x = a+.3+i*.62
        for y in (.42,-.38): it.set(color='#2b2d36'); it.box(x-.012,x+.012,y-.004,y+.004,CE-.42,CE-.24); it.set(color='#f1f1f1' if i % 3 else '#ff7a3d'); it.tube([(x+math.cos(t)*.052,y,CE-.47+math.sin(t)*.052) for t in [2*math.pi*k/10 for k in range(10)]], .011, 5, closed=True); it.set(color=YEL)
    for d in ds:
        for dx in (-DW/2-.10, DW/2+.10): it.set(color=YEL, rough=.3); it.cyl(.0, 0, 0, 3) if 0 else None; it.tube([(d+dx,W-.42,FL),(d+dx,W-.42,CE)], .019, 8)
    # sillas
    def seat(x, y, col):
        it.set(color=col, rough=.6); it.box(x-.20, x+.22, y-.20, y+.20, FL+.40, FL+.46, .025); it.box(x-.25, x-.18, y-.20, y+.20, FL+.42, FL+.98, .03)
        it.set(color='#ffffff', rough=.5); it.box(x-.262, x-.24, y-.15, y+.15, FL+.78, FL+.93, .01); it.set(color='#4a4e5b'); it.box(x-.04, x+.04, y-.04, y+.04, FL, FL+.40)
        it.set(color=YEL, rough=.3); it.tube([(x-.24,y-.17,FL+.96),(x-.25,y-.15,FL+1.05),(x-.25,y+.15,FL+1.05),(x-.24,y+.17,FL+.96)], .014, 6)
    seats = []; x = e0+.62; top = f0-(2.75 if first else .55)
    while x <= top:
        near = any(abs(x-w) < .62 for w in wheels)
        for y in (-(W-.32), -(W-.74)): seats.append((x, y)); seat(x, y, '#e5243a' if len(seats) % 7 else '#2b62c9')
        if all(abs(x-d) > DW/2+.42 for d in ds): seats.append((x, W-.32)); seat(x, W-.32, '#e5243a')
        x += .86
    if first:                                                     # frente, cabina
        P = [(f0,W),(f0+.16,W-.03),(f0+.27,W-.16),(f0+.33,W-.42),(f0+.35,0)]; P = P + [(x,-y) for x, y in P[-2::-1]]
        rows = [(.42,-.05,'#8e1022'),(.55,0,RED),(1.0,0,RED),(1.32,0,RED),(1.40,0,DARK)]
        def rg(z, dx, sc=1): return [(f0+(x-f0)*sc+dx, y, z) for x, y in P]
        R = [rg(.42,-.06), rg(.55,0), rg(1.30,.02), rg(1.36,.02)]; cols = ['#8e1022', RED, CREAM]
        for i in range(3): ex.set(color=cols[i], rough=.28); ex.add(R[i]+R[i+1], [(k+1,k,len(P)+k,len(P)+k+1) for k in range(len(P)-1)], True)
        T0, T1 = rg(1.36,.02), rg(2.62,-.16,.75); gl.set(color='#8fb6cc', rough=.04, pat=2); gl.add(T0+T1, [(k+1,k,len(P)+k,len(P)+k+1) for k in range(len(P)-1)], True); gl.set(pat=0)
        D0, D1 = rg(2.60,-.155,.75), rg(3.08,-.20,.7); ex.set(color='#14151b', rough=.25); ex.add(D0+D1, [(k+1,k,len(P)+k,len(P)+k+1) for k in range(len(P)-1)], True)
        D2 = [(x-.06,y*.93,z) for x,y,z in rg(3.26,-.22,.6)]; D3 = [(f0-.12,y*.62,RF+.015) for x,y in P]; ex.set(color=RED, rough=.28); n = len(P); ex.add(D1+D2, [(k+1,k,n+k,n+k+1) for k in range(n-1)], True); ex.set(color='#f3ead8'); ex.add(D2+D3+[(f0-.4,0,RF+.03)], [(k+1,k,n+k,n+k+1) for k in range(n-1)]+[(n+k+1,n+k,2*n) for k in range(n-1)], True)
        for s in (1,-1):
            ex.set(color='#fffbe6', emit=1, rough=.1); ex.ball((f0+.235, s*(W-.30), .92), (.085,.19,.125), 18, 10); ex.set(emit=0, color='#d5d9e2', rough=.2); ex.tube([(f0+.262-.05*abs(math.cos(a))*1, s*(W-.30)+math.cos(a)*.205*s*-1, .92+math.sin(a)*.14) for a in [2*math.pi*k/18 for k in range(18)]], .018, 6, closed=True)
            ex.set(color='#ff9d1f', emit=.6); ex.ball((f0+.19, s*(W-.10), .74), (.05,.055,.04), 10, 6); ex.set(emit=0)
            ex.set(color='#15161c', rough=.4); ex.tube([(f0+.02,s*(W-.02),2.70),(f0+.30,s*(W+.14),2.66),(f0+.34,s*(W+.17),2.45)], .025, 6); ex.box(f0+.28, f0+.40, s*(W+.10), s*(W+.25), 2.02, 2.46, .04)
        ex.set(color='#26272f', rough=.6); ex.box(f0+.24, f0+.37, -.55, .55, .60, .74, .03); ex.set(color=YEL, rough=.4); ex.box(f0+.352, f0+.372, -.26, .26, .60, .73, .006)
        for y0 in (.55,-.35): ex.set(color='#17181e'); ex.tube([(f0+.36,y0,1.40),(f0+.27,y0-.25,1.95)], .012, 5)
        # tablero y conductor (cabina cerrada)
        it.set(color='#2c2f3a', rough=.6); it.box(f0-.45, f0+.16, -W+.12, W-.12, FL, 1.42, .05); it.set(color='#454a59'); it.box(f0-1.95, f0-1.88, -W+.09, .30, FL, 2.05, .015); it.box(f0-1.95, f0-.4, .26, .32, FL, 1.75, .015)
        it.set(color='#1c1e26'); it.box(f0-1.55, f0-1.05, -.95, -.40, FL+.35, FL+.48, .04); it.box(f0-1.62, f0-1.50, -.95, -.40, FL+.4, FL+1.15, .05)
        with it.at(f0-.62, -.67, 1.55, ry=-.6): it.set(color='#14151b'); it.tube([(math.cos(a)*.21, math.sin(a)*.21, 0) for a in [2*math.pi*k/18 for k in range(18)]], .018, 6, closed=True)
    else:
        pass
    def endcap(x, d):
        """Tapa de sección con vano de pasillo hacia el fuelle."""
        s = 1 if d > 0 else -1
        for g, c, off, fl in ((ex, RED, 0, 1), (it, '#d9d6cd', -.05*s, -1)):
            g.set(color=c, rough=.5); X = x+off
            for y0, y1 in ((-W+.02,-.78),(.78,W-.02)): q = [(X,y0,.5 if g is ex else FL),(X,y1,.5 if g is ex else FL),(X,y1,3.06),(X,y0,3.06)]; g.quad(*(q if s*fl > 0 else q[::-1]))
            q = [(X,-.78,2.86),(X,.78,2.86),(X,.78,3.06),(X,-.78,3.06)]; g.quad(*(q if s*fl > 0 else q[::-1]))
    if not first: endcap(0, 1)
    if not last: endcap(e0, -1)
    else:                                                         # cola
        ex.set(color=RED, rough=.28); ex.quad((e0,W,.45),(e0,-W,.45),(e0,-W,1.62),(e0,W,1.62)); ex.quad((e0,W-.02,2.60),(e0,-W+.02,2.60),(e0,-W+.1,3.10),(e0,W-.1,3.10)); ex.quad((e0,W-.1,3.10),(e0,-W+.1,3.10),(e0,-W+.52,RF),(e0,W-.52,RF))
        ex.set(color=DARK, rough=.3)
        for s in (1,-1): ex.box(e0-.01,e0+.04,s*(W-.30),s*(W-.01),1.6,2.64)
        gl.set(color='#8fb6cc', rough=.05, pat=2); gl.quad((e0-.004,W-.28,1.62),(e0-.004,-W+.28,1.62),(e0-.004,-W+.28,2.60),(e0-.004,W-.28,2.60)); gl.set(pat=0)
        ex.set(color=CREAM); ex.quad((e0-.006,W,1.10),(e0-.006,-W,1.10),(e0-.006,-W,1.30),(e0-.006,W,1.30))
        for s in (1,-1): ex.set(color='#ff2a2a', emit=1, rough=.2); ex.box(e0-.05,e0,s*(W-.30),s*(W-.12),.78,1.05,.02); ex.set(color='#ffa01f', emit=.6); ex.box(e0-.05,e0,s*(W-.30),s*(W-.12),.62,.75,.02); ex.set(emit=0)
        ex.set(color='#2b2d36', rough=.7); [ex.box(e0-.012,e0,-.6,.6,.62+i*.07,.655+i*.07) for i in range(5)]
        it.set(color='#e7e3da', rough=.7); it.quad((e0+.06,-W+.08,FL),(e0+.06,W-.08,FL),(e0+.06,W-.08,1.62),(e0+.06,-W+.08,1.62)); it.quad((e0+.06,-W+.08,2.6),(e0+.06,W-.08,2.6),(e0+.06,W-.2,CE),(e0+.06,-W+.2,CE))
    return ex, it, gl, seats

def bellows():
    """Fuelle: centrado en 0, largo J, eje X."""
    g, i = Geo(), Geo(); J = B['joint']; n = 9
    for k in range(n):
        x0, x1 = -J/2+J*k/n, -J/2+J*(k+1)/n; o0, o1 = (0,.05) if k % 2 else (.05,0)
        def ring(x, o, inn=0): y, z0, z1 = W-.13-o-inn, .62+o+inn, 3.10-o-inn; return [(x,-y,z0),(x,y,z0),(x,y,z1-.2),(x,y-.2,z1),(x,-y+.2,z1),(x,-y,z1-.2)]
        a, b = ring(x0,o0), ring(x1,o1); g.set(color='#33363f' if k % 2 else '#3d414c', rough=.9); g.add(a+b, [(m,(m+1)%6,6+(m+1)%6,6+m) for m in range(6)], False)
        a, b = ring(x0,o0,.10), ring(x1,o1,.10); i.set(color='#565b68' if k % 2 else '#636978', rough=.9); i.add(a+b, [((m+1)%6,m,6+m,6+(m+1)%6) for m in range(1,6)], False)
    i.set(color='#4a4e5a', rough=.5, pat=3); i.cyl(1.0, FL-.03, FL+.006, 28); i.set(pat=0, color=YEL); [i.tube([(0,s*(W-.42),FL),(0,s*(W-.42),2.75)], .02, 8) for s in (1,-1)]
    return g, i

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    reset(); info = {}
    a, b, c = B['secA'], B['secB'], B['secC']; D = B['doors']
    defs = {'A': (a, D[0:2], [-2.05, -6.0]), 'Bm': (b, D[2:4], [-4.0]), 'Be': (b, D[2:4], [-4.0]), 'C': (c, D[4:6], [-4.0])}
    for n, (rg, ds, wh) in defs.items():
        ex, it, gl, st = section({'A':'A','Bm':'B_mid','Be':'B_end','C':'C'}[n], rg[1]-rg[0], ds, wh, rg[0])
        for k, g in (('ext', ex), ('int', it), ('glass', gl)): g.to_object(f'bus_{n}_{k}', ao=k != 'glass', ao_dist=.9, ao_min=.55, ground=(k == 'ext'))
        info[n] = [[round(x-rg[0], 3), round(-y, 3)] for x, y in st]
    ex, it = bellows(); ex.to_object('bus_joint_ext', ao=False); it.to_object('bus_joint_int', ao=False)
    # hoja de puerta: origen en el centro inferior, 0.75 de ancho
    g, gg = Geo(), Geo(); h = DW/4
    g.set(color=DARK, rough=.35)
    for x0, x1, z0, z1 in ((-h,-h+.07,0,DH),(h-.07,h,0,DH),(-h,h,0,.32),(-h,h,DH-.10,DH),(-h,h,.92,.98)): g.box(x0,x1,-.022,.022,z0,z1,.008)
    g.set(color=YEL); g.box(h-.075,h-.045,-.05,.05,.75,1.35,.01); gg.set(color='#9fc4d8', rough=.06, pat=2); gg.quad((-h+.07,0,.32),(h-.07,0,.32),(h-.07,0,DH-.1),(-h+.07,0,DH-.1))
    g.to_object('bus_door_ext', ao=False); gg.to_object('bus_door_glass', ao=False)
    json.dump(info, open(os.path.join(ROOT,'shared','busSeats.json'),'w'))
    if 'preview' in argv:
        off = {'A':0,'Be':-b[0]}
        for o in list(bpy.data.objects):
            if o.name.startswith(('bus_Bm','bus_C','bus_door')): o.hide_render = True
            if o.name.startswith('bus_Be'): o.location.x = -b[0]
            if o.name.startswith('bus_joint'): o.location.x = -(a[1]+b[0])/2
            o.data.materials.append(material('gl' if 'glass' in o.name else 'M'))
        mg = bpy.data.materials['gl']; mg.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .3; mg.surface_render_method = 'BLENDED'
        mg.use_backface_culling = True; bpy.data.materials['M'].use_backface_culling = True
        g = Geo(); g.set(color='#7b7f88'); g.box(-60,60,-40,40,-.1,0); fl = g.to_object('floor', ao=False); fl.data.materials.append(material())
        o = lambda n: os.path.join(OUT, n)
        preview(o('bus_a.png'), (9,12,5.5), (-7,0,1.4), lens=38); preview(o('bus_b.png'), (8,-9,3), (-5,0,1.5), lens=34)
        for ob in bpy.data.objects:
            if ob.name.endswith('_ext'): ob.hide_render = True
        preview(o('bus_c.png'), (-9.8,.15,2.5), (0,.05,1.9), lens=20)
    else: export(os.path.join(OUT, 'bus_raw.glb'))
