"""Personajes: cuerpo + piezas de ropa intercambiables + esqueleto + animaciones -> characters.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *

SKIN, HAIR, TOP, TOP2, BOT, SHOE, ACC = 1, 2, 3, 4, 5, 6, 7
A = math.radians(52)                       # caída del brazo en pose de reposo
UA, FA = .205, .20
def armpt(s, d):  # punto a distancia d del hombro sobre el eje del brazo
    return Vector((s*(.158 + math.cos(A)*d), 0, 1.15 - math.sin(A)*d))
J = {'root': (0,0,0), 'hips': (0,0,.80), 'spine': (0,0,.90), 'chest': (0,0,1.03), 'neck': (0,.005,1.21), 'head': (0,.0,1.285),
     'lids': (0,-.105,1.475), 'browL': (.072,-.18,1.565), 'browR': (-.072,-.18,1.565), 'smile': (0,-.17,1.372), 'mouthO': (0,-.17,1.368)}
PAR = {'hips':'root','spine':'hips','chest':'spine','neck':'chest','head':'neck','lids':'head','browL':'head','browR':'head','smile':'head','mouthO':'head'}
for s, n in ((1,'L'), (-1,'R')):
    J['uarm'+n] = armpt(s,0); J['farm'+n] = armpt(s,UA); J['hand'+n] = armpt(s,UA+FA)
    J['thigh'+n] = (s*.082,0,.77); J['shin'+n] = (s*.088,-.004,.43); J['foot'+n] = (s*.09,.012,.095); J['toe'+n] = (s*.09,-.085,.03)
    PAR.update({'uarm'+n:'chest','farm'+n:'uarm'+n,'hand'+n:'farm'+n,'thigh'+n:'hips','shin'+n:'thigh'+n,'foot'+n:'shin'+n,'toe'+n:'foot'+n})
ORDER = ['root','hips','spine','chest','neck','head','lids','browL','browR','smile','mouthO'] + [b+n for n in 'LR' for b in ('uarm','farm','hand','thigh','shin','foot','toe')]
TAIL = {'hips':(0,0,.9),'spine':(0,0,1.03),'chest':(0,0,1.18),'neck':(0,0,1.28),'head':(0,0,1.7)}
for s, n in ((1,'L'),(-1,'R')):
    TAIL.update({'uarm'+n:J['farm'+n],'farm'+n:J['hand'+n],'hand'+n:armpt(s,UA+FA+.1),'thigh'+n:J['shin'+n],'shin'+n:J['foot'+n],'foot'+n:(s*.09,-.085,.03),'toe'+n:(s*.09,-.14,.03)})

# ---------- arcilla: unión de primitivas remallada ----------
def clay(g, fn, voxel=.011, smooth=6, ratio=.4):
    t = Geo(); fn(t)
    me = bpy.data.meshes.new('t'); me.from_pydata([tuple(p) for p in t.v], [], t.f)
    ob = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(ob)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    apply_mods(ob); me = ob.data
    g.add([v.co[:] for v in me.vertices], [tuple(p.vertices) for p in me.polygons], True)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)

def limb(t, a, b, ra, rb, n=14, k=7, bulge=0):
    a, b = Vector(a), Vector(b)
    t.tube([a.lerp(b, i/(k-1)) for i in range(k)], [ra+(rb-ra)*i/(k-1)+bulge*math.sin(math.pi*i/(k-1)) for i in range(k)], n)

def seg_dist(p, a, b):
    ab = b - a; l = ab.length_squared
    t = 0 if l == 0 else max(0, min(1, (p-a).dot(ab)/l)); return (p - (a + ab*t)).length

PARTS = {}
HB = {'head','lids','browL','browR','smile','mouthO'}
HDROP, HSC = -.052, 1.09
def hd_xf(p): return Vector((p[0]*HSC, p[1]*HSC, 1.285+HDROP+(p[2]-1.285)*HSC))
for _b in HB: J[_b] = tuple(hd_xf(J[_b]))
TAIL['head'] = tuple(hd_xf(TAIL['head'])); TAIL['neck'] = J['head']; J['neck'] = (0,.005,1.175)
def part(name, g, bones, blend=.055, rigid=None, ao_dist=.35, lod=.3):
    if rigid in HB or name.endswith('_head'): g.v = [hd_xf(p) for p in g.v]
    ob = g.to_object(name, ao=False)
    bake_ao(ob, ao_dist, .42, ground=False, extra=PROXY)
    for v in ob.data.vertices:
        if rigid: ob_w(ob, v.index, {rigid: 1}); continue
        d = {b: seg_dist(v.co, Vector(J[b]), Vector(TAIL.get(b, J[b]))) for b in bones}
        lo = min(d.values()); w = {b: max(0, 1-(x-lo)/blend)**1.5 for b, x in d.items()}
        w = dict(sorted(w.items(), key=lambda k: -k[1])[:4]); t = sum(w.values())
        ob_w(ob, v.index, {b: x/t for b, x in w.items() if x > .01})
    PARTS[name] = ob; park(ob)
    if lod: unpark(ob); PARTS[name+'_L1'] = decimate(ob, lod, name+'_L1'); park(ob)
    return ob
def ob_w(ob, i, w):
    for b, x in w.items():
        vg = ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b); vg.add([i], x, 'REPLACE')

# ---------- cabeza ----------
def head_shape(fem, old=False):
    def f(t):
        t.ball((0,.012,1.505), (.182,.186,.182), 28, 18)                      # cráneo
        t.ball((0,-.028,1.405), (.142 if fem else .152,.142,.118 if fem else .125), 24, 14)  # mandíbula
        for s in (1,-1):
            t.ball((s*.083,-.095,1.415), (.070,.066,.062), 16, 10)            # cachetes
            t.ball((s*.186,.018,1.462), (.026,.042,.054), 12, 8)              # orejas
        t.ball((0,-.176,1.428), ((.021 if fem else .028),(.032 if not old else .04),.024), 14, 10)  # nariz
        t.ball((0,-.14,1.325), (.045,.04,.03), 12, 8)                         # mentón
        limb(t, (0,.012,1.17), (0,.008,1.36), .062 if fem else .07, .058 if fem else .066, 14, 4)
    return f

def eye(g, s, iris, fem, old):
    """Ojo con polo hacia el frente: anillos de color nítidos."""
    c = Vector((s*.074,-.1385,1.478)); rx, ry, rz = .054, .043, .066 if not old else .056
    yaw = s*math.radians(13)
    rings = [0,.10,.20,.235,.44,.59,.645,1.0,1.4,1.75]; cols = ['#0b0b12','#0b0b12','#0b0b12',iris[0],iris[1],'#1b1510','#ffffff','#ffffff','#e9eef5']
    n = 22; v = []; f = []; fc = []
    for a in rings:
        for k in range(n):
            b = 2*math.pi*k/n; p = Vector((math.sin(a)*math.cos(b), -math.cos(a), math.sin(a)*math.sin(b)))
            p = Matrix.Rotation(yaw*.35, 3, 'Z') @ p
            v.append((c.x+p.x*rx, c.y+p.y*ry, c.z+p.z*rz))
    for i in range(len(rings)-1):
        for k in range(n): f.append(((i+1)*n+k, (i+1)*n+(k+1)%n, i*n+(k+1)%n, i*n+k)); fc.append(hexc(cols[i]))
    g.set(rough=.12, slot=0, smooth=True); g.add(v, f, True, fc)
    g.set(color='#ffffff'); g.ball((c.x+.014, c.y-ry*.985, c.z+.021), (.0105,.004,.013), 10, 6); g.ball((c.x-.014, c.y-ry*.975, c.z-.018), (.005,.003,.006), 8, 5)

def lids(g, fem):
    for s in (1,-1):
        c = (s*.074,-.1385,1.478); n = 16; v = []; f = []
        for i in range(7):
            t = math.radians(33 + 57*i/6)           # casquete superior: abierto en reposo
            for k in range(n+1):
                a = math.pi*(k/n)*1.2 - math.pi*.1 + math.pi
                v.append((c[0]+math.cos(a)*math.cos(t)*.0585, c[1]+math.sin(a)*math.cos(t)*.049, c[2]+math.sin(t)*.0715))
        for i in range(6):
            for k in range(n): f.append((i*(n+1)+k, i*(n+1)+k+1, (i+1)*(n+1)+k+1, (i+1)*(n+1)+k))
        g.set(color=(1,1,1), slot=SKIN, rough=.62); g.add(v, f, True)
        if fem:                                      # pestañas
            g.set(color='#16110f', slot=0, rough=.6)
            ct, st = math.cos(math.radians(33)), math.sin(math.radians(33))
            pts = [(c[0]+math.cos(a)*.0605*ct, c[1]+math.sin(a)*.051*ct-.002, c[2]+.0715*st) for a in [math.pi+math.pi*k/12 for k in range(13)]]
            g.tube(pts, .0052, 6); o = (c[0]+s*.0605*ct*.92, c[1]-.014, c[2]+.0715*st); g.tube([o, (o[0]+s*.02, o[1]+.002, o[2]+.016)], [.0055,.0012], 6)

def face(pre, fem, old=False):
    g = Geo(); g.set(color=(1,1,1), slot=SKIN, rough=.62); clay(g, head_shape(fem, old), .0105, 16, .42)
    part(pre+'head', g, ['chest','neck','head'], .05)
    g = Geo()
    for s in (1,-1): eye(g, s, ('#5b3010','#a8662a') if not fem else ('#2f5a2c','#6fae4e'), fem, old)
    part(pre+'eyes', g, [], rigid='head', lod=.55)
    g = Geo(); lids(g, fem); part(pre+'lids', g, [], rigid='lids', lod=.5)
    for s, n in ((1,'L'),(-1,'R')):
        g = Geo(); g.set(color='#ffffff', slot=HAIR, rough=.8)
        th = .0075 if fem else .0125
        g.tube([(s*.030,-.186,1.556),(s*.055,-.189,1.568),(s*.085,-.176,1.570),(s*.112,-.153,1.554)], [th*.75,th,th*.95,th*.4], 8)
        part(pre+'brow'+n, g, [], rigid='brow'+n, lod=None)
    g = Geo(); g.set(color='#7a2b2b' if not fem else '#b8323e', slot=0, rough=.5)
    pts = [(x, -.166+x*x*7.5-.004, 1.372+x*x*6.5) for x in [(-.046+.092*i/10) for i in range(11)]]
    g.tube(pts, [.0025+.0036*math.sin(math.pi*i/10) for i in range(11)], 6); part(pre+'smile', g, [], rigid='smile', lod=None)
    g = Geo(); g.set(color='#5a1220', slot=0, rough=.6); g.ball((0,-.158,1.368), (.046,.022,.034), 18, 10)
    g.set(color='#ffffff', rough=.3); g.ball((0,-.166,1.387), (.036,.016,.011), 14, 6); g.set(color='#e5606e'); g.ball((0,-.166,1.349), (.028,.016,.012), 12, 6)
    part(pre+'mouthO', g, [], rigid='mouthO', lod=None)

def hands(pre, fem):
    g = Geo(); g.set(color=(1,1,1), slot=SKIN, rough=.62); r = .9 if fem else 1
    for s in (1,-1):
        u = (armpt(s,1)-armpt(s,0)).normalized(); o = armpt(s, UA+FA); f = Vector((0,-1,0)); h = u.cross(f)
        def hd(t, u=u, o=o, f=f, h=h):
            limb(t, o-u*.03, o+u*.02, .026*r, .030*r, 12, 3)
            t.ball(o+u*.045, (.036*r,.040*r,.040*r), 14, 10)
            for k in (-1.05,0,1.05):
                b = o+u*.062+f*(k*.025); t.tube([b, b+u*.034, b+u*.058+h*.006*s, b+u*.066+h*.008*s], [.0165*r,.016*r,.0145*r,.007], 8)
            b = o+u*.03+f*.03; t.tube([b, b+f*.022+u*.018, b+f*.034+u*.036, b+f*.036+u*.043], [.017*r,.0165*r,.0145*r,.007], 8)
        clay(g, hd, .0075, 3, .5)
    part(pre+'hands', g, ['farmL','handL','farmR','handR'], .03)

def forearms(pre, fem):
    g = Geo(); g.set(color=(1,1,1), slot=SKIN, rough=.62); r = .86 if fem else 1
    for s in (1,-1): limb(g, armpt(s,.05), armpt(s,UA+FA-.005), .041*r, .027*r, 14, 9, .004)
    part(pre+'arms', g, ['uarmL','farmL','uarmR','farmR'], .05)

def legs_skin(pre, fem):
    g = Geo(); g.set(color=(1,1,1), slot=SKIN, rough=.62); r = .92 if fem else 1
    for s, n in ((1,'L'),(-1,'R')):
        limb(g, Vector(J['thigh'+n])-Vector((0,0,.1)), J['shin'+n], .062*r, .047*r, 14, 5); limb(g, J['shin'+n], J['foot'+n], .047*r, .032*r, 14, 6, .006)
    part(pre+'legs', g, ['thighL','shinL','thighR','shinR'], .05)

# ---------- ropa ----------
def torso(t, w, d, hem=.80, top=1.185, waist=1.0, bust=0):
    ws = w*waist
    t.loft([(0,.004,hem,w*.98,d*1.02,2.5),(0,.004,hem+.05,w*.97,d*1.0,2.5),(0,.004,.93,ws,d*.95,2.5),(0,.002,1.03,w*1.02,d*1.02+bust*.4,2.6),
            (0,.004,1.10,w*1.06,d*1.0,2.6),(0,.008,1.15,w*1.0,d*.88,2.3),(0,.010,1.185,w*.70,d*.76,2.1),(0,.010,top+.015,w*.48,d*.66,2)], 26)
    if bust:
        for s in (1,-1): t.ball((s*.058,-d*.72,1.065), (.058,.055,.056), 14, 10)
def sleeve(t, s, end, ra, rb, bulge=.004):
    a0 = armpt(s,.0)+Vector((-s*.012,0,-.012)); t.ball(a0, (ra*.93,ra*.95,ra*.86), 16, 10); limb(t, a0, armpt(s,end), ra*.93, rb, 16, 8, bulge)
ARMB = ['spine','chest','hips','uarmL','farmL','uarmR','farmR','neck']

def tops(pre, fem):
    w, d = (.132,.098) if fem else (.156,.108); wa = .86 if fem else .97; bu = .02 if fem else 0; r = .9 if fem else 1
    # buzo con capota
    g = Geo(); g.set(color=(1,1,1), slot=TOP, rough=.88)
    def f(t):
        torso(t, w*1.08, d*1.12, .79, 1.19, (wa+1)/2, bu)
        for s in (1,-1): sleeve(t, s, UA+FA-.025, .062*r, .044*r, .008)
        t.tube([(-.085,-.055,1.175),(-.105,.02,1.20),(-.075,.095,1.20),(0,.125,1.195),(.075,.095,1.20),(.105,.02,1.20),(.085,-.055,1.175)], [.026,.036,.045,.05,.045,.036,.026], 12)
        t.ball((0,.112,1.14), (.085,.045,.075), 16, 10)
    clay(g, f, .0115, 5, .4)
    g.set(slot=TOP2)
    for s in (1,-1):
        g.tube([armpt(s,UA+FA-.045), armpt(s,UA+FA-.035), armpt(s,UA+FA-.008), armpt(s,UA+FA)], [.034*r,.041*r,.040*r,.033*r], 16)
        g.tube([(s*.032,-d*1.16-.012,1.155),(s*.034,-d*1.2-.014,1.10),(s*.036,-d*1.2-.012,1.045)], .0048, 6)
    g.loft([(0,.004,.782,w*1.07,d*1.13,2.5),(0,.004,.782,w*1.16,d*1.22,2.5),(0,.004,.826,w*1.16,d*1.22,2.5),(0,.004,.83,w*1.07,d*1.13,2.5)], 26)
    g.set(slot=TOP, color=(.86,.86,.86)); g.loft([(0,-d*.62,.85,w*.62,d*.66,3),(0,-d*.64,.862,w*.66,d*.68,3),(0,-d*.66,.93,w*.5,d*.62,3),(0,-d*.62,.94,w*.44,d*.58,3)], 18)
    part(pre+'top_hoodie', g, ARMB)
    # camiseta con franja
    g = Geo(); g.set(color=(1,1,1), slot=TOP, rough=.9)
    def f(t):
        torso(t, w*1.03, d*1.06, .785, 1.188, wa, bu)
        for s in (1,-1): sleeve(t, s, .135, .058*r, .056*r, .004)
    clay(g, f, .011, 5, .4); g.set(slot=TOP2)
    for s in (1,-1): g.tube([armpt(s,.115), armpt(s,.118), armpt(s,.138), armpt(s,.141)], [.050*r,.0595*r,.0595*r,.05*r], 16)
    g.tube([(math.cos(a)*.068, .008+math.sin(a)*.066, 1.192-.012*math.sin(-a)*(1 if math.sin(a)<0 else 0)) for a in [2*math.pi*k/20 for k in range(20)]], .009, 8, closed=True)
    k = 1.035*(.5+wa/2 if fem else 1); g.loft([(0,.003,.905,w*.98*k,d*1.02*k,2.5),(0,.003,.909,w*1.03*k,d*1.07*k,2.5),(0,.003,.951,w*1.035*k,d*1.07*k,2.5),(0,.003,.955,w*.99*k,d*1.03*k,2.5)], 26)
    part(pre+'top_tee', g, ARMB)
    # saco / blazer con camisa y corbata
    g = Geo(); g.set(color=(1,1,1), slot=TOP, rough=.75)
    def f(t):
        torso(t, w*1.07, d*1.1, .74, 1.19, wa, bu)
        for s in (1,-1): sleeve(t, s, UA+FA-.02, .058*r, .040*r, .003)
    clay(g, f, .011, 5, .42); yF = -d*1.1-.004-bu*.9
    g.set(color='#f4f5f7', slot=0, rough=.8)
    g.add([(-.048,yF+.028,1.185),(.048,yF+.028,1.185),(.034,yF-.006,1.10),(0,yF-.008,.985),(-.034,yF-.006,1.10)], [(0,4,3,2,1)], True)
    for s in (1,-1): g.tube([armpt(s,UA+FA-.03), armpt(s,UA+FA-.004)], .036*r, 14); g.tube([(s*.066,-.005,1.20),(s*.05,-.052,1.2),(s*.012,-.078,1.175)], [.014,.014,.008], 8)
    g.set(color=(1,1,1), slot=TOP2, rough=.55)
    if not fem: g.add([(-.012,yF-.002,1.172),(.012,yF-.002,1.172),(.010,yF-.012,1.155),(.021,yF-.016,1.02),(0,yF-.016,.99),(-.021,yF-.016,1.02),(-.010,yF-.012,1.155)], [(0,6,2,1),(6,5,4,3,2)], False)
    g.set(slot=TOP, color=(.78,.78,.78))
    for s in (1,-1):
        P = [(s*.052,yF+.024,1.19),(s*.078,yF+.012,1.13),(s*.064,yF-.004,1.115),(s*.074,yF-.004,1.10),(s*.004,yF-.013,.965),(s*.036,yF-.010,1.10)]
        g.add(P+[(x,y-.007,z) for x,y,z in P], [tuple(range(6)) if s<0 else tuple(range(6))[::-1], tuple(range(6,12))[::-1] if s<0 else tuple(range(6,12))]+[(i,(i+1)%6,6+(i+1)%6,6+i) for i in range(6)], False)
    g.set(color='#2a2a33', slot=0); g.ball((.004,yF-.004,.935), (.009,.006,.009), 8, 6); g.ball((.004,yF-.004,.875), (.009,.006,.009), 8, 6)
    part(pre+'top_blazer', g, ARMB)
    # chaqueta deportiva: cierre y mangas de otro color
    g = Geo(); g.set(color=(1,1,1), slot=TOP, rough=.6)
    clay(g, lambda t: torso(t, w*1.1, d*1.14, .79, 1.215, (wa+1)/2, bu), .011, 5, .42); g.set(slot=TOP2)
    def f(t):
        for s in (1,-1): sleeve(t, s, UA+FA-.03, .062*r, .043*r, .008)
    clay(g, f, .0105, 4, .42)
    g.set(slot=TOP); [g.tube([armpt(s,UA+FA-.05), armpt(s,UA+FA-.04), armpt(s,UA+FA-.012), armpt(s,UA+FA-.006)], [.034*r,.041*r,.039*r,.03*r], 16) for s in (1,-1)]
    g.loft([(0,.006,1.17,.082,.082,2.2),(0,.006,1.225,.079,.079,2.2),(0,.006,1.232,.07,.07,2.2)], 20, cap=False)
    g.set(color='#e8ecf2', slot=0, rough=.3); g.tube([(0,-d*1.16-.004,.80),(0,-d*1.1-.004,.93),(0,-d*1.18-bu*1.0,1.05),(0,-d*1.04,1.15),(0,-.078,1.215)], .006, 6)
    part(pre+'top_jacket', g, ARMB)
    # saco de lana con cuello (adulto mayor)
    g = Geo(); g.set(color=(1,1,1), slot=TOP, rough=.95)
    def f(t):
        torso(t, w*1.08, d*1.16, .775, 1.19, 1.02, bu)
        for s in (1,-1): sleeve(t, s, UA+FA-.02, .058*r, .042*r, .006)
    clay(g, f, .0115, 6, .4); g.set(slot=TOP2)
    for z in (.84,.90,.96): g.tube([(math.cos(a)*(w*1.085+.003), .004+math.sin(a)*(d*1.17+.003), z+.012*math.sin(a*8)) for a in [2*math.pi*k/40 for k in range(40)]], .0062, 6, closed=True)
    g.set(color='#f4f1e8', slot=0); [g.tube([(s*.062,.03,1.20),(s*.062,-.03,1.202),(s*.026,-.088,1.172)], [.015,.017,.009], 8) for s in (1,-1)]
    part(pre+'top_sweater', g, ARMB)
    # ruana
    g = Geo(); n = 36
    def ring(z, rx, ry, wob=0, dz=0): return [(rx*math.copysign(abs(math.cos(a))**.9, math.cos(a)), .006+ry*math.copysign(abs(math.sin(a))**.9, math.sin(a)), z+dz*abs(math.cos(a))**2+wob*math.sin(a*7)) for a in [2*math.pi*k/n for k in range(n)]]
    R = [ring(1.215,.075,.075), ring(1.19,.108,.092), ring(1.165,.185,.12,0,-.02), ring(1.09,.262,.142,0,-.03), ring(.99,.315,.16,.003,-.03), ring(.90,.335,.172,.005,-.02), ring(.83,.345,.18,.007,-.01), ring(.80,.348,.183,.008,-.01), ring(.775,.348,.183,.008,-.01), ring(.775,.335,.172,.008,-.01)]
    for i in range(len(R)-1):
        g.set(color=(1,1,1), slot=TOP2 if i in (0,5,7) else TOP, rough=.95); g.add(R[i]+R[i+1], [((k+1)%n, k, n+k, n+(k+1)%n) for k in range(n)], True)
    part(pre+'top_ruana', g, ['chest','spine','uarmL','uarmR'], .16)

def bottoms(pre, fem):
    w, d = (.136,.102) if fem else (.146,.106); r = .9 if fem else 1
    def pants(end, k0, k1, k2):
        def f(t):
            t.loft([(0,.004,.70,w*.98,d*.98,2.6),(0,.004,.76,w*1.04,d*1.06,2.6),(0,.004,.83,w*.98,d*.98,2.5),(0,.004,.87,w*.94,d*.94,2.4)], 26)
            for s, n in ((1,'L'),(-1,'R')):
                h = Vector(J['thigh'+n]); kn = Vector(J['shin'+n]); an = Vector(J['foot'+n])
                e = kn.lerp(an, end) if end > 0 else h.lerp(kn, 1+end)
                pts = [h+Vector((0,.004,-.02)), h.lerp(kn,.45), kn, kn.lerp(an,.5), e] if end > 0 else [h+Vector((0,.004,-.02)), h.lerp(kn,.45), e]
                rs = [.076*r,.069*r,.056*r*k0,.052*k1,.050*k2] if end > 0 else [.076*r,.073*r,.072*r]
                P = []; Q = []
                for i in range(len(pts)-1):
                    for q in range(5): P.append(pts[i].lerp(pts[i+1], q/5)); Q.append(rs[i]+(rs[i+1]-rs[i])*q/5)
                t.tube(P+[pts[-1]], Q+[rs[-1]], 16)
        return f
    LB = ['hips','thighL','shinL','footL','thighR','shinR','footR']
    g = Geo(); g.set(color=(1,1,1), slot=BOT, rough=.9); clay(g, pants(.93,1,1,1), .0115, 5, .4)
    g.set(color=(.72,.76,.86))
    for s, n in ((1,'L'),(-1,'R')):
        e = Vector(J['shin'+n]).lerp(Vector(J['foot'+n]), .93); g.tube([e+Vector((0,0,-.004)), e+Vector((0,0,0)), e+Vector((0,0,.032)), e+Vector((0,0,.036))], [.044,.0555,.0555,.047], 16)
    part(pre+'bot_jeans', g, LB)
    g = Geo(); g.set(color=(1,1,1), slot=BOT, rough=.8); clay(g, pants(1.02,1.02,1.08,1.12), .0115, 5, .4); part(pre+'bot_formal', g, LB)
    g = Geo(); g.set(color=(1,1,1), slot=BOT, rough=.9); clay(g, pants(-.12,1,1,1), .011, 4, .42)
    g.set(slot=TOP2)
    for s, n in ((1,'L'),(-1,'R')):
        e = Vector(J['thigh'+n]).lerp(Vector(J['shin'+n]), .88); g.tube([e, e+Vector((0,0,.004)), e+Vector((0,0,.022)), e+Vector((0,0,.026))], [.066*r,.0765*r,.0765*r,.068*r], 16)
    part(pre+'bot_shorts', g, LB)
    if fem:
        g = Geo(); n = 40
        def ring(z, rx, ry, am): return [((rx+am*math.cos(k*2*math.pi/n*10))*math.cos(2*math.pi*k/n), .004+(ry+am*math.cos(k*2*math.pi/n*10))*math.sin(2*math.pi*k/n), z) for k in range(n)]
        R = [ring(.875,.128,.096,0), ring(.80,.146,.112,.002), ring(.70,.172,.136,.006), ring(.58,.20,.162,.010), ring(.53,.21,.17,.011), ring(.53,.198,.158,.011)]
        for i in range(len(R)-1): g.set(color=(1,1,1), slot=BOT, rough=.9); g.add(R[i]+R[i+1], [((k+1)%n, k, n+k, n+(k+1)%n) for k in range(n)], True)
        part(pre+'bot_skirt', g, ['hips','thighL','thighR'], .09)

def shoes(pre, fem):
    r = .9 if fem else 1; LB = ['shinL','footL','toeL','shinR','footR','toeR']
    def sole(g, s, z1, grow=1, col='#f7f7f5'):
        P = [(-.036,.072),(0,.082),(.036,.072),(.045,.02),(.047,-.05),(.052,-.10),(.040,-.150),(.008,-.168),(-.026,-.158),(-.044,-.115),(-.041,-.05),(-.039,.02)]
        g.set(color=col, slot=0, rough=.7); n = len(P); V = []
        for z, k in ((0,.94),(.008,1),(z1-.006,1.02),(z1,.97)): V += [(s*.09+s*x*k*grow*r, y*k*r, z) for x, y in P]
        F = [tuple(range(n))[::-1], tuple(range(3*n,4*n))]+[(i*n+k, i*n+(k+1)%n, (i+1)*n+(k+1)%n, (i+1)*n+k) for i in range(3) for k in range(n)]
        if s < 0: F = [f[::-1] for f in F]
        F = [f[::-1] for f in F]
        g.add(V, F, True)
    # tenis
    g = Geo()
    for s in (1,-1):
        sole(g, s, .034); g.set(color=(1,1,1), slot=SHOE, rough=.7)
        def f(t, s=s):
            t.ball((s*.092,-.085,.056), (.047*r,.075*r,.040), 16, 10); t.ball((s*.09,.022,.062), (.043*r,.058*r,.050), 16, 10)
            t.tube([(s*.09,.018,.07),(s*.09,.02,.135)], [.046*r,.044*r], 14); t.ball((s*.09,-.035,.075), (.040*r,.06*r,.040), 14, 8)
        clay(g, f, .0085, 4, .42)
        g.set(color='#ffffff', slot=0)
        for k in range(3): g.tube([(s*.09-.024,-.045-k*.024,.108-k*.011),(s*.09,-.048-k*.024,.117-k*.011),(s*.09+.024,-.045-k*.024,.108-k*.011)], .0048, 6)
        g.set(slot=TOP2, color=(1,1,1)); g.tube([(s*.09+s*.043*r,.03,.075),(s*.09+s*.048*r,-.01,.06),(s*.09+s*.049*r,-.05,.05)], [.004,.008,.004], 6)
    part(pre+'shoe_sneaker', g, LB, .03)
    # zapato formal
    g = Geo()
    for s in (1,-1):
        sole(g, s, .022, .94, '#2b1d17'); g.set(color=(1,1,1), slot=SHOE, rough=.28)
        def f(t, s=s):
            t.ball((s*.091,-.085,.044), (.043*r,.078*r,.032), 16, 10); t.ball((s*.09,.022,.052), (.041*r,.055*r,.042), 16, 10); t.ball((s*.09,-.03,.06), (.037*r,.06*r,.032), 14, 8)
        clay(g, f, .0085, 4, .42); g.set(color='#26262c', slot=0, rough=.9); g.tube([(s*.09,.016,.07),(s*.09,.016,.13)], .034*r, 12)
    part(pre+'shoe_formal', g, LB, .03)

def hairM(pre):
    def base(t, k=1.0): t.ball((0,.03,1.528), (.192*k,.188*k,.18*k), 26, 16, lambda p: p if (p.z > -.05 or p.y > .25) and p.y > -.86 else Vector((p.x*.9, max(p.y,-.35)*.8, max(p.z,-.25)*.7)))
    # corto con copete
    g = Geo(); g.set(color=(1,1,1), slot=HAIR, rough=.7)
    def f(t):
        base(t)
        for i, (x, y, z, a, b, c) in enumerate([(-.09,-.12,1.66,.07,.075,.05),(-.02,-.145,1.685,.075,.075,.055),(.06,-.135,1.675,.075,.07,.052),(.12,-.08,1.645,.06,.075,.05),(0,-.03,1.70,.13,.12,.045),(.02,.08,1.69,.13,.1,.04),(-.13,-.05,1.63,.05,.08,.055)]): t.ball((x,y,z), (a,b,c), 14, 10)
        for s in (1,-1): t.ball((s*.18,-.03,1.525), (.018,.03,.05), 10, 8)
    clay(g, f, .0115, 5, .4); part(pre+'hair_quiff', g, [], rigid='head')
    # crespo
    g = Geo(); g.set(color=(1,1,1), slot=HAIR, rough=.95); rnd = __import__('random').Random(4)
    def f(t):
        base(t)
        for i in range(95):
            z = rnd.uniform(-.1,1); a = rnd.uniform(0, 2*math.pi); q = math.sqrt(max(0,1-z*z)); p = Vector((q*math.cos(a), q*math.sin(a), z))
            if p.y < -.55 and p.z < .5: continue
            t.ball((p.x*.187, .025+p.y*.182, 1.54+p.z*.168), rnd.uniform(.03,.043), 8, 6)
    clay(g, f, .011, 2, .4); part(pre+'hair_curly', g, [], rigid='head')
    # canoso con entradas + bigote
    g = Geo(); g.set(color=(1,1,1), slot=HAIR, rough=.85)
    def f(t):
        for s in (1,-1):
            t.ball((s*.158,.045,1.50), (.045,.11,.075), 14, 10); t.ball((s*.172,-.03,1.50), (.022,.045,.05), 12, 8)
        t.ball((0,.155,1.49), (.15,.055,.09), 18, 10); t.ball((0,.08,1.655), (.125,.09,.035), 16, 8)
    clay(g, f, .0115, 5, .4)
    for s in (1,-1): g.tube([(s*.004,-.196,1.402),(s*.03,-.193,1.398),(s*.056,-.176,1.386)], [.0135,.0135,.004], 8)
    part(pre+'hair_old', g, [], rigid='head')

def hairF(pre):
    def cap(t, fr=-.80):
        t.ball((0,.028,1.53), (.196,.194,.184), 26, 16, lambda p: p if (p.z > -.02 or p.y > .15) and p.y > fr else Vector((p.x*.92, max(p.y,-.3)*.8, max(p.z,-.2)*.7)))
        for s in (1,-1): t.ball((s*.09,-.115,1.632), (.092,.07,.052), 16, 10); t.ball((s*.165,-.065,1.56), (.035,.062,.09), 14, 10)
    # cola de caballo
    g = Geo(); g.set(color=(1,1,1), slot=HAIR, rough=.6)
    def f(t):
        cap(t); t.tube([(0,.19,1.60),(0,.27,1.63),(0,.335,1.56),(0,.345,1.44),(.01,.32,1.31),(.0,.335,1.22),(0,.36,1.17)], [.04,.055,.07,.075,.06,.036,.008], 14)
        for s in (1,-1): t.tube([(s*.165,-.09,1.55),(s*.186,-.085,1.47),(s*.178,-.09,1.39)], [.026,.022,.006], 8)
    clay(g, f, .0115, 4, .4); g.set(color='#ffffff', slot=TOP2); g.tube([(math.cos(a)*.052, .222+math.sin(a)*.016, 1.612+math.sin(a)*.052) for a in [2*math.pi*k/14 for k in range(14)]], .013, 8, closed=True)
    part(pre+'hair_ponytail', g, [], rigid='head')
    # largo
    g = Geo(); g.set(color=(1,1,1), slot=HAIR, rough=.6)
    def f(t):
        cap(t); t.loft([(0,.12,1.12,.13,.035,2),(0,.115,1.20,.175,.055,2),(0,.10,1.32,.195,.08,2),(0,.07,1.45,.205,.115,2),(0,.04,1.58,.19,.15,2)], 22)
        for s in (1,-1): t.tube([(s*.175,-.07,1.57),(s*.198,-.055,1.46),(s*.192,-.05,1.33),(s*.178,-.06,1.22),(s*.165,-.085,1.14)], [.034,.042,.044,.036,.008], 12)
    clay(g, f, .0115, 4, .4); part(pre+'hair_long', g, [], rigid='head')
    # crespo voluminoso
    g = Geo(); g.set(color=(1,1,1), slot=HAIR, rough=.95); rnd = __import__('random').Random(9)
    def f(t):
        cap(t)
        for i in range(150):
            z = rnd.uniform(-.85,1); a = rnd.uniform(0,2*math.pi); q = math.sqrt(max(0,1-z*z)); p = Vector((q*math.cos(a), q*math.sin(a), z))
            if p.y < -.35 and p.z < .55: continue
            t.ball((p.x*.225, .045+p.y*.205, 1.525+p.z*.20), rnd.uniform(.038,.054), 8, 6)
    clay(g, f, .012, 2, .36); part(pre+'hair_afro', g, [], rigid='head')
    # moño (adulta mayor)
    g = Geo(); g.set(color=(1,1,1), slot=HAIR, rough=.7)
    clay(g, lambda t: (cap(t), t.ball((0,.12,1.725), (.075,.075,.062), 16, 10)), .0115, 4, .4)
    g.set(slot=TOP2, color='#ffffff'); g.tube([(math.cos(a)*.062, .112+math.sin(a)*.062, 1.688) for a in [2*math.pi*k/16 for k in range(16)]], .011, 8, closed=True)
    part(pre+'hair_bun', g, [], rigid='head')

def accessories():
    H = 'head'
    g = Geo(); g.set(color=(1,1,1), slot=ACC, rough=.8); n = 28     # cachucha
    g.ball((0,.022,1.575), (.207,.207,.172), 28, 14, lambda p: Vector((p.x,p.y,max(p.z,-.08))))
    P = [(math.cos(a)*.15, -.155-abs(math.sin(a))*.15, 1.578-.018*math.cos(a)**2+.012) for a in [math.pi*k/16 for k in range(17)]]; Q = [(x*1.0, -.12, z+.006) for x, _, z in P]
    for dz, fl in ((0,1),(.014,0)):
        g.add([(x,y,z+dz) for x,y,z in Q]+[(x,y,z+dz) for x,y,z in P], [((k,k+1,18+k,17+k) if fl else (17+k,18+k,k+1,k)) for k in range(16)], True)
    g.tube([(x,y,z+.007) for x,y,z in P], .0085, 6); g.set(slot=TOP2); g.ball((0,.022,1.748), (.018,.018,.01), 10, 6); g.loft([(0,-.18,1.60,.045,.012,2),(0,-.176,1.655,.036,.012,2)], 14)
    part('acc_cap', g, [], rigid=H)
    g = Geo(); g.set(color=(1,1,1), slot=ACC, rough=.95)             # gorro de lana
    g.loft([(0,.02,1.54,.205,.205,2),(0,.02,1.545,.215,.215,2),(0,.02,1.60,.215,.215,2),(0,.02,1.605,.205,.205,2)], 28, cap=False)
    g.ball((0,.02,1.60), (.204,.204,.165), 28, 14, lambda p: Vector((p.x,p.y,max(p.z,0)))); g.set(slot=TOP2); g.ball((0,.02,1.785), .046, 14, 10); part('acc_beanie', g, [], rigid=H)
    g = Geo(); n = 40                                                # sombrero vueltiao
    prof = [(.335,1.602),(.342,1.612),(.30,1.606),(.25,1.598),(.205,1.600),(.198,1.64),(.192,1.68),(.18,1.72),(.15,1.745),(.09,1.738),(0.001,1.728)]
    for i in range(len(prof)-1):
        a, b = prof[i], prof[i+1]; A1 = [(a[0]*math.cos(2*math.pi*k/n), .02+a[0]*math.sin(2*math.pi*k/n), a[1]+(.03*math.cos(4*math.pi*k/n) if a[0] > .22 else 0)) for k in range(n)]
        B1 = [(b[0]*math.cos(2*math.pi*k/n), .02+b[0]*math.sin(2*math.pi*k/n), b[1]+(.03*math.cos(4*math.pi*k/n) if b[0] > .22 else 0)) for k in range(n)]
        blk = i in (1,3,5,7); cols = [hexc('#1d1813') if blk and (i != 5 or k % 4 < 2) else hexc('#efe0b8') for k in range(n)]
        g.set(rough=.85, slot=0); g.add(A1+B1, [(k,(k+1)%n,n+(k+1)%n,n+k) for k in range(n)], True, cols)
        if i <= 3: g.add([(x,y,z-.006) for x,y,z in A1+B1], [((k+1)%n,k,n+k,n+(k+1)%n) for k in range(n)], True, [hexc('#cdbb8d')]*n)
    part('acc_vueltiao', g, [], rigid=H)
    g = Geo(); g.set(color='#1b1b22', slot=0, rough=.25)              # gafas
    for s in (1,-1):
        g.tube([(s*.074+math.cos(a)*.057, -.192+abs(math.cos(a))*.006+ (.012 if math.cos(a)*s > .6 else 0), 1.476+math.sin(a)*.05) for a in [2*math.pi*k/24 for k in range(24)]], .0062, 6, closed=True)
        g.tube([(s*.13,-.178,1.486),(s*.182,-.08,1.49),(s*.192,.02,1.482)], .0055, 6)
    g.tube([(-.018,-.196,1.482),(0,-.2,1.488),(.018,-.196,1.482)], .0058, 6); part('acc_glasses', g, [], rigid=H)
    g = Geo(); g.set(color=(1,1,1), slot=ACC, rough=.35)              # audífonos
    g.tube([(math.cos(a)*.215, .02, 1.50+math.sin(a)*.235) for a in [math.pi*k/20 for k in range(21)]], .0145, 10)
    for s in (1,-1):
        g.set(color='#22242c', slot=0, rough=.8)
        with g.at(s*.200,.018,1.468, ry=s*math.pi/2): g.cyl(.058, -.012, .012, 20)
        g.set(color=(1,1,1), slot=ACC, rough=.35)
        with g.at(s*.220,.018,1.468, ry=s*math.pi/2): g.cyl(.052, -.012, .016, 20, .044)
    part('acc_headphones', g, [], rigid=H)
    g = Geo(); g.set(color=(1,1,1), slot=ACC, rough=.95)              # bufanda
    g.tube([(math.cos(a)*.092, .006+math.sin(a)*.09, 1.208+.012*math.sin(a)) for a in [2*math.pi*k/24 for k in range(24)]], .036, 12, closed=True)
    g.tube([(.05,-.095,1.19),(.062,-.135,1.12),(.064,-.142,1.03),(.066,-.14,.97)], [.028,.032,.032,.03], 10); part('acc_scarf', g, ['chest','neck'], .08)
    # morral
    CH = ['chest','spine']; g = Geo(); g.set(color=(1,1,1), slot=ACC, rough=.8)
    clay(g, lambda t: (t.loft([(0,.205,.86,.118,.066,3.5),(0,.208,.88,.128,.074,3.5),(0,.208,1.05,.126,.072,3.2),(0,.20,1.15,.105,.06,2.8),(0,.19,1.19,.06,.04,2.4)], 26), t.ball((0,.278,.935), (.092,.03,.058), 16, 10)), .0105, 4, .4)
    g.set(slot=TOP2, color=(1,1,1)); g.tube([(-.075,.297,.968),(0,.312,.975),(.075,.297,.968)], .006, 6); g.tube([(-.03,.19,1.195),(0,.19,1.225),(.03,.19,1.195)], .0085, 8)
    g.set(slot=ACC, color=(.7,.7,.7))
    for s in (1,-1): g.tube([(s*.075,.15,1.17),(s*.09,.06,1.222),(s*.095,-.04,1.205),(s*.098,-.112,1.13),(s*.105,-.118,1.03),(s*.135,-.05,.93),(s*.12,.13,.90)], .0155, 8)
    part('acc_backpack', g, CH, .08)
    # maletín cruzado
    g = Geo(); g.set(color=(1,1,1), slot=ACC, rough=.55)
    with g.at(-.225,.03,.74, rz=.12): g.box(-.03,.03,-.12,.12,-.085,.085,.018); g.set(color=(.75,.75,.75)); g.box(-.038,-.028,-.122,.122,-.02,.088,.006); g.set(color='#d9b45b',slot=0,rough=.3); g.box(-.043,-.036,-.018,.018,-.03,-.005,.003)
    g.set(color=(.7,.7,.7), slot=ACC); g.tube([(-.2,-.08,.82),(-.10,-.135,.97),(.05,-.14,1.12),(.10,-.06,1.215),(.095,.05,1.21),(.02,.135,1.12),(-.12,.13,.95),(-.2,.13,.82)], .012, 8); part('acc_messenger', g, ['hips','spine','chest'], .1)
    # sombrilla en mano derecha (se dibuja aparte, origen en la mano)
    g = Geo(); n = 16; g.set(color='#3a3a44', slot=0, rough=.4); g.cyl(.009,-.05,.92,8); g.set(color='#7a4a28'); g.tube([(0,0,-.05),(0,0,-.10),(0,-.03,-.125),(0,-.055,-.10)], .013, 8)
    for i in range(5):
        a0, a1 = i/5*1.25, (i+1)/5*1.25
        def rg(a, dz=0): return [(math.sin(a)*.62*math.cos(2*math.pi*k/n)*(1 if k%2 else 1.03), math.sin(a)*.62*math.sin(2*math.pi*k/n)*(1 if k%2 else 1.03), .62+math.cos(a)*.31+dz) for k in range(n)]
        for dz, fl in ((0,0),(-.006,1)):
            F = [(k,n+k,n+(k+1)%n,(k+1)%n) for k in range(n)]; g.set(slot=ACC, rough=.5)
            g.add(rg(a0+1e-3,dz)+rg(a1,dz), [f[::-1] for f in F] if fl else F, False, [(1,1,1) if (k//2)%2 else (.82,.82,.82) for k in range(n)])
    ob = g.to_object('prop_umbrella', ao=False); PARTS['prop_umbrella'] = ob; park(ob)
    g = Geo(); g.set(color='#15171f', slot=0, rough=.2); g.box(-.036,.036,-.006,.006,-.07,.07,.005); g.set(color='#6fd0ff', emit=1); g.box(-.031,.031,-.0075,-.0062,-.062,.062); PARTS['prop_phone'] = g.to_object('prop_phone', ao=False); park(PARTS['prop_phone'])

# ---------- esqueleto y animación ----------
def build_rig():
    ar = bpy.data.armatures.new('rig'); ob = bpy.data.objects.new('Rig', ar); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.mode_set(mode='EDIT')
    for b in ORDER:
        e = ar.edit_bones.new(b); e.head = Vector(J[b]); e.tail = Vector(J[b]) + Vector((0,0,.08)); e.roll = 0
        if b in PAR: e.parent = ar.edit_bones[PAR[b]]
    bpy.ops.object.mode_set(mode='OBJECT')
    for p in ob.pose.bones: p.rotation_mode = 'QUATERNION'
    return ob

X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
def q(ax, a): return Quaternion(ax, a)
S, C, PI = math.sin, math.cos, math.pi
class Pose:
    def __init__(s): s.r = {}; s.off = Vector((0,0,0)); s.sc = {'mouthO': 0.02, 'smile': 1}
    def rot(s, b, rx=0, ry=0, rz=0): s.r[b] = q(Z, rz) @ q(X, rx) @ q(Y, ry); return s
    def arm(s, n, swing=0, out=.12, flex=.25, twist=0, hand=0):
        """swing + = adelante; out = separación del cuerpo; flex = codo."""
        k = 1 if n == 'L' else -1; low = (PI/2 - A) - out
        s.r['uarm'+n] = q(X, -swing) @ q(Z, k*twist) @ q(Y, k*low)
        s.r['farm'+n] = q(Vector((-S(A),0,-k*C(A))), flex); s.r['hand'+n] = q(Vector((-S(A),0,-k*C(A))), hand); return s
    def leg(s, n, fwd=0, knee=0, foot=0, out=0, toe=0):
        k = 1 if n == 'L' else -1
        s.r['thigh'+n] = q(Y, -k*out) @ q(X, -fwd); s.r['shin'+n] = q(X, knee); s.r['foot'+n] = q(X, foot); s.r['toe'+n] = q(X, -toe); return s
    def face(s, brow=0, tilt=0, lid=0, openm=.02, smile=1):
        """brow + = arriba; tilt + = triste, - = bravo; lid 0..1."""
        s.r['browL'] = q(Y, -tilt); s.r['browR'] = q(Y, tilt); s.browz = brow; s.r['lids'] = q(X, lid*1.28); s.sc = {'mouthO': max(openm,.02), 'smile': smile}; return s

def blink(t, T, at=.7): return max(0, 1-abs((t/T)-at)*T/.09)
def gait(u, st):
    """Ciclo de marcha. u en 0..1; st = parámetros de estilo."""
    p = Pose(); a = 2*PI*u; amp, kn, bob, arm, flex, lean, sway = st['amp'], st['knee'], st['bob'], st['arm'], st['flex'], st['lean'], st['sway']
    for n, f in (('L',a),('R',a+PI)):
        fw = S(f)*amp + st.get('bias',0); lift = max(0, C(f))**1.3
        p.leg(n, fw, st['k0'] + kn*lift + .18*max(0,-S(f+.5))*st.get('push',1), -fw*.35 + .25*lift - .1, .03, .5*max(0,-S(f)))
        p.arm(n, -S(f)*arm + st.get('armb',0), st.get('out',.14), flex + .25*max(0,-S(f))*arm, 0, .1)
    p.off = Vector((S(a)*sway, 0, -st['drop'] + bob*abs(C(a)) if not st.get('run') else -st['drop'] + bob*abs(S(a+.35))))
    p.rot('hips', lean*.4, S(a)*.06, S(a)*st['twist']); p.rot('spine', lean*.4, -S(a)*.04, -S(a)*st['twist']*.7); p.rot('chest', lean*.4, 0, -S(a)*st['twist'])
    p.rot('neck', -lean*.4); p.rot('head', -lean*.55 + st.get('headn',0) + .02*C(2*a), 0, S(a)*st['twist']*.6)
    p.face(st.get('brow',0), st.get('tilt',0), 0, st.get('mouth',.02), 1); return p

STD = dict(amp=.52,knee=.95,k0=.08,bob=.035,arm=.55,flex=.25,lean=.05,sway=.012,twist=.13,drop=.022)
YNG = dict(STD, amp=.58, bob=.05, arm=.75, flex=.4, twist=.2, sway=.02, lean=.02, headn=-.04)
OLD = dict(STD, amp=.32, knee=.55, k0=.22, bob=.018, arm=.28, flex=.45, lean=.30, sway=.025, twist=.08, drop=.05, headn=.06)
RUN = dict(amp=.95,knee=1.7,k0=.25,bob=.085,arm=1.05,flex=1.35,lean=.22,sway=.0,twist=.2,drop=.06,run=1,bias=.15,out=.2,mouth=.35,brow=.008)
RYN = dict(RUN, amp=1.08, bob=.11, arm=1.25, lean=.28); ROL = dict(RUN, amp=.62, knee=1.15, bob=.045, arm=.6, lean=.38, flex=1.1, mouth=.5, tilt=.2)

def idle(t, T, old=0, yng=0):
    p = Pose(); b = S(2*PI*t/T); p.off = Vector((S(2*PI*t/T)*.006*(1+yng*2),0,-.004+b*.003-old*.03))
    p.rot('spine', .01+b*.012+old*.16); p.rot('chest', b*.018+old*.16, 0, 0); p.rot('neck', -old*.1); p.rot('head', -b*.01-old*.16, S(2*PI*t/T)*.03*yng, .16*S(2*PI*t/T*1)*(.5+yng))
    for n, k in (('L',1),('R',-1)): p.arm(n, .04+b*.02+old*.1, .10+b*.012, .22+old*.3); p.leg(n, .02+old*.16, .05+old*.3, -.03-old*.14, .05)
    return p.face(0, 0, blink(t,T), .02, 1)
def sit(t, T, kind=0):
    p = Pose(); b = S(2*PI*t/T); p.off = Vector((0,.02,-.335))
    for n in 'LR': p.leg(n, 1.5, 1.45, .02, .07); p.arm(n, .52, .06, .75, -.1)
    p.rot('spine', .02+b*.012); p.rot('chest', b*.015); p.rot('head', -.02, 0, .25*S(2*PI*t/T)); p.face(0,0,blink(t,T),.02,1)
    if kind == 1: p.rot('head', .38+b*.03, .14, 0); p.rot('spine', .12); p.face(0,.05,.95,.12,.6)         # dormido
    if kind == 2: p.arm('R', .95, .05, 1.35, -.2); p.rot('head', .30, 0, -.08)                              # celular
    if kind == 3: p.rot('spine', .22+b*.02); p.rot('head', -.25); p.face(-.004,.1,.6 if t%T>T*.3 else .1,.25,.3)    # descanso
    return p
def ease(x): x = max(0,min(1,x)); return x*x*(3-2*x)

def clips():
    c = {}
    c['walk'] = (.96, lambda t,T: gait(t/T, STD)); c['walk_young'] = (.88, lambda t,T: gait(t/T, YNG)); c['walk_old'] = (1.2, lambda t,T: gait(t/T, OLD))
    c['run'] = (.62, lambda t,T: gait(t/T, RUN)); c['run_young'] = (.56, lambda t,T: gait(t/T, RYN)); c['run_old'] = (.74, lambda t,T: gait(t/T, ROL))
    c['idle'] = (3.2, idle); c['idle_young'] = (2.4, lambda t,T: idle(t,T,0,1)); c['idle_old'] = (3.8, lambda t,T: idle(t,T,1))
    def wait(t,T):
        p = idle(t,T); k = ease(t/.5)*ease((T-t)/.5)*(1 if t < T*.55 else ease((T*.68-t)/.3+1)); p.arm('L', .04+.75*k, .10, .22+1.35*k, .5*k); p.rot('head', .02+.32*k, 0, .18*k+(.35*S((t-T*.62)*3) if t > T*.62 else 0))
        p.leg('R', .06, .05, -.03-.22*abs(S(t*7))*(1-k*.3), .08); return p.face(-.004*k, -.25*k, blink(t,T,.8), .02, 1-.4*k)
    c['wait'] = (4.0, wait)
    def phone(t,T): p = idle(t,T); p.arm('R', .62, .08, 1.5, .35, -.1); p.arm('L', .55, .06, 1.35, .3); p.rot('head', .30, 0, -.06+.05*S(t*2)); return p.face(.004,0,.25+blink(t,T)*.7,.02,1)
    c['phone'] = (3.0, phone)
    def jump(t,T):
        p = Pose(); u = t/T; cr = S(min(u/.2,1)*PI)*.5 if u < .2 else 0; air = ease((u-.12)/.2)*ease((1-u)/.18)
        for n, k in (('L',1),('R',-1)): p.leg(n, .6*air*(1 if k>0 else .1)+cr, 1.2*air*(.9 if k>0 else .7)+cr*2, .3*air-cr, .05); p.arm(n, 1.5*air*(1 if k<0 else .5)-cr, .3+.4*air, .5+.6*air)
        p.off = Vector((0,0,-cr*.22)); p.rot('spine', .15*cr+.08*air); p.rot('head', -.12*air); return p.face(.012*air,0,0,.02+.7*air,1-air*.8)
    c['jump'] = (.8, jump)
    def fall(t,T):
        p = Pose(); 
        for n, k in (('L',1),('R',-1)): p.leg(n, .35+.15*S(t*12+k), .8, .3, .12); p.arm(n, .5+.25*S(t*14+k), .95+.15*S(t*14), .5)
        p.rot('spine', -.05); return p.face(.014,.1,0,.8,.1)
    c['air'] = (.52, lambda t,T: fall(t,T))
    def board(t,T):
        p = gait(t/T*.9, dict(STD, amp=.6)); k = S(PI*t/T); p.arm('R', 1.25*k, .18, .5+.4*k); p.leg('R', .9*k, 1.1*k, 0, .03) if t < T*.6 else None; return p
    c['board'] = (.9, board)
    def alight(t,T): p = gait(t/T, dict(STD, amp=.62, bob=.05)); k = S(PI*t/T); p.rot('head', .22*k, 0, .5*S(2*PI*t/T)); p.arm('L', .3*k, .35*k+.1, .4); return p
    c['alight'] = (.9, alight)
    def celebrate(t,T):
        p = Pose(); u = 2*PI*t/T; h = abs(S(u)); 
        for n, k in (('L',1),('R',-1)): p.arm(n, 2.5+.2*S(u*2), .30+.15*S(u*2+k), .55+.35*S(u*2+k*.6)); p.leg(n, .3*max(0,k*S(u))+.1*(1-h), .3+.9*max(0,k*S(u))+.25*(1-h), -.1, .08)
        p.off = Vector((0,0,.16*h-.05*(1-h))); p.rot('hips',0,.08*S(u)); p.rot('chest',-.08,.06*S(u),.15*S(u)); p.rot('head',-.18,-.1*S(u)); return p.face(.014,.12,0,.95,.05)
    c['celebrate'] = (1.0, celebrate)
    def frus(t,T):
        p = Pose(); u = 2*PI*t/T; 
        for n, k in (('L',1),('R',-1)): p.arm(n, 2.15, .52, 2.05+.06*S(u*2), .3); p.leg(n, .05, .1, -.05, .07)
        p.rot('spine', .14+.05*S(u)); p.rot('chest', .12); p.rot('head', .28+.05*S(u), 0, .32*S(u*2)); p.off = Vector((0,0,-.012)); return p.face(-.006,.45,.35,.5,.05)
    c['frustrated'] = (2.0, frus)
    def argue(t,T):
        p = idle(t,T); u = 2*PI*t/T; p.arm('R', 1.15+.35*S(u*2), .25, .7-.4*S(u*2), .2, -.3); p.arm('L', .5+.4*S(u+1), .45, 1.2); p.rot('chest', .12, 0, .16*S(u)); p.rot('head', .04, .08*S(u*2), .1*S(u)); return p.face(-.01,-.5,0,.35+.5*abs(S(u*2)),.05)
    c['argue'] = (1.4, argue)
    def talk(t,T):
        p = idle(t,T); u = 2*PI*t/T; p.arm('R', .55+.25*S(u), .22, 1.2+.3*S(u*2), .1); p.arm('L', .35+.2*S(u+2), .2, .9+.3*C(u)); p.rot('head', .02, .06*S(u), .12*S(u)); return p.face(.006*S(u),0,blink(t,T),.12+.35*abs(S(u*3)),.4)
    c['talk'] = (2.4, talk)
    def protest(t,T):
        p = idle(t,T); u = 2*PI*t/T; p.arm('R', 2.7+.25*S(u), .12, .35-.3*S(u)); p.arm('L', .4, .3, 1.5+.2*S(u)); p.off = Vector((0,0,.02*abs(S(u)))); p.rot('head',-.12,0,.1*S(u)); return p.face(-.006,-.35,0,.5+.45*S(u),.05)
    c['protest'] = (.9, protest)
    def sell(t,T):
        p = idle(t,T); u = 2*PI*t/T; p.arm('R', 1.0+.12*S(u), .28, .95+.3*S(u*2), .2, .2); p.arm('L', .75, .12, 1.45); p.rot('head',-.03,.05*S(u),.3*S(u)); return p.face(.006,0,blink(t,T),.15+.6*max(0,S(u*2)),.5)
    c['sell'] = (2.2, sell)
    def hold(t,T): p = idle(t,T); b = S(2*PI*t/T); p.arm('R', 2.55+b*.03, .10, .45); p.off = Vector((b*.014,0,-.006)); p.rot('hips',0,b*.03,.05*b); p.rot('chest',0,-b*.04,0); [p.leg(n,.03,.10,-.06,.13) for n in 'LR']; return p.face(0,0,blink(t,T),.02,1)
    c['hold'] = (2.8, hold)
    c['sit'] = (3.6, sit); c['sit_sleep'] = (4.0, lambda t,T: sit(t,T,1)); c['sit_phone'] = (3.4, lambda t,T: sit(t,T,2)); c['rest'] = (2.6, lambda t,T: sit(t,T,3))
    def push(t,T):
        p = gait(t/T, dict(STD, amp=.35, lean=.3)); 
        for n in 'LR': p.arm(n, 1.35+.12*S(4*PI*t/T), .10, .55-.3*S(4*PI*t/T), .1, -.6)
        return p.face(-.008,-.3,0,.2,.2)
    c['push'] = (.8, push)
    def ko(t,T):
        p = Pose(); u = ease(t/.45); w = ease((t-.45)/.2); z = S(t*3)*.03*w
        for n, k in (('L',1),('R',-1)): p.arm(n, 1.0*(1-u)+.1, .3+1.15*u, .3+.25*u); p.leg(n, .75*(1-w)*u+.08*w, .6*(1-w)*u+.25*w, .1, .22*u)
        p.r['hips'] = q(X, -1.52*u); p.off = Vector((0,.30*u, .35*S(PI*min(t/.45,1))*(1-w)-.68*u)); p.rot('head', .12*u, z*3, z*4); return p.face(.012,.2,.3+.4*w,.8,.05)
    c['knocked'] = (2.6, ko)
    def stumble(t,T):
        p = gait((t/T*1.0)%1, dict(RUN, amp=.7, lean=.5)); k = S(PI*t/T)
        for n, s in (('L',1),('R',-1)): p.arm(n, .9*k+.3*S(t*18+s), .7*k+.15, .5)
        p.rot('spine', .45*k); return p.face(.014,.1,0,.8,.1)
    c['stumble'] = (.9, stumble)
    def thief(t,T): p = gait(t/T, dict(RUN, lean=.42, amp=.9)); p.arm('R', .7, .05, 1.8, .4); return p.face(-.006,-.4,.2,.02,1)
    c['run_thief'] = (.54, thief)
    return c

def animate(rig):
    R = {b: rig.data.bones[b].matrix_local.to_quaternion() for b in ORDER}; fps = 24; bpy.context.scene.render.fps = fps
    rig.animation_data_create()
    for name, (T, fn) in clips().items():
        act = bpy.data.actions.new(name); rig.animation_data.action = act; n = max(6, round(T*fps)); prev = {}
        for f in range(n+1):
            p = fn(T*f/n if f < n or name in ('jump','board','alight','knocked','stumble') else 0, T)
            for b in ORDER:
                pb = rig.pose.bones[b]; rq = R[b].conjugated() @ p.r.get(b, Quaternion()) @ R[b]
                if b in prev and prev[b].dot(rq) < 0: rq.negate()
                prev[b] = rq.copy(); pb.rotation_quaternion = rq; pb.keyframe_insert('rotation_quaternion', frame=f)
            pb = rig.pose.bones['hips']; pb.location = R['hips'].conjugated() @ p.off; pb.keyframe_insert('location', frame=f)
            bz = getattr(p, 'browz', 0)
            for b in ('browL','browR'): pb = rig.pose.bones[b]; pb.location = R[b].conjugated() @ Vector((0,0,bz)); pb.keyframe_insert('location', frame=f)
            for b in ('mouthO','smile'): pb = rig.pose.bones[b]; k = p.sc[b]; pb.scale = (k,k,k); pb.keyframe_insert('scale', frame=f)
        tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 0, act); tr.mute = True
        rig.animation_data.action = None
    for pb in rig.pose.bones: pb.matrix_basis = Matrix.Identity(4)

LOOKS = {
 'estM': dict(sx='M_', hair='hair_quiff', top='top_hoodie', bot='bot_jeans', shoe='shoe_sneaker', acc=['acc_backpack'], col={1:'#d99a6c',2:'#2b1a12',3:'#f2b01e',4:'#ffffff',5:'#2f4f8f',6:'#d7263d',7:'#1f7a6b'}),
 'traM': dict(sx='M_', hair='hair_quiff', top='top_blazer', bot='bot_formal', shoe='shoe_formal', acc=['acc_messenger'], col={1:'#c98a5e',2:'#1c1412',3:'#25345c',4:'#d7263d',5:'#2b3350',6:'#4a2a1a',7:'#7a4526'}),
 'jovF': dict(sx='F_', hair='hair_afro', top='top_tee', bot='bot_shorts', shoe='shoe_sneaker', acc=['acc_headphones'], col={1:'#8a5534',2:'#2a1710',3:'#18a5a0',4:'#ffd23f',5:'#2d2f45',6:'#ffffff',7:'#f0418a'}),
 'estF': dict(sx='F_', hair='hair_ponytail', top='top_jacket', bot='bot_jeans', shoe='shoe_sneaker', acc=['acc_backpack'], col={1:'#e6ae84',2:'#4a2412',3:'#e8344e',4:'#ffffff',5:'#334a7d',6:'#f2f2f2',7:'#6b3fa0'}),
 'mayM': dict(sx='O_', hair='hair_old', top='top_sweater', bot='bot_formal', shoe='shoe_formal', acc=['acc_vueltiao','acc_glasses'], col={1:'#d9a27a',2:'#dcdcdc',3:'#2f6b4f',4:'#e8c25a',5:'#5a4a3a',6:'#3a241a',7:'#7a4526'}),
 'mayF': dict(sx='P_', hair='hair_bun', top='top_ruana', bot='bot_skirt', shoe='shoe_formal', acc=['acc_glasses'], col={1:'#e0b08a',2:'#e6e6ea',3:'#a8324a',4:'#f3e3c0',5:'#3b3f5c',6:'#3a241a',7:'#7a4526'}),
}
def body(sx): return {'M_':'M_','F_':'F_','O_':'M_','P_':'F_'}[sx]
def skin_parts(l):
    b = body(l['sx']); p = [l['sx']+k for k in ('head','eyes','lids','browL','browR','smile')]+[b+'hands']
    if l['top'] in ('top_tee','top_ruana'): p.append(b+'arms')
    if l['bot'] in ('bot_shorts','bot_skirt'): p.append(b+'legs')
    return p + [b+l['hair'], b+l['top'], b+l['bot'], b+l['shoe']] + l['acc']

def pose_rig(rig, p):
    for b in ORDER:
        R = rig.data.bones[b].matrix_local.to_quaternion(); pb = rig.pose.bones[b]
        pb.rotation_quaternion = R.conjugated() @ p.r.get(b, Quaternion()) @ R
        if b == 'hips': pb.location = R.conjugated() @ p.off
        if b in ('browL','browR'): pb.location = R.conjugated() @ Vector((0,0,getattr(p,'browz',0)))
        if b in ('mouthO','smile'): pb.scale = (p.sc[b],)*3

def show(rig, items, path, cam=None, target=None, res=(1500,760), lens=50, dx=.72, lod=False, turn=0):
    """items: (look, clip, fracción). Hornea cada pose y la coloca en fila."""
    made = []; cl = clips()
    for i, (k, clip, fr) in enumerate(items):
        l = LOOKS[k]; tmp = []
        for n in skin_parts(l) + (['mouth'] if 0 else [l['sx']+'mouthO']):
            src = PARTS.get(n+'_L1' if lod else n) or PARTS[n]; o = src.copy(); o.data = src.data.copy(); bpy.context.scene.collection.objects.link(o)
            uv = o.data.uv_layers['Code'].data; col = o.data.color_attributes['Color'].data
            for li in range(len(col)):
                s = round((1-uv[li].uv[1])*10); c = col[li].color
                if s: h = hexc(l['col'][s]); col[li].color = (c[0]*h[0], c[1]*h[1], c[2]*h[2], 1)
            m = o.modifiers.new('a','ARMATURE'); m.object = rig; tmp.append(o)
        T, fn = cl[clip]; pose_rig(rig, fn(T*fr, T)); dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        for o in tmp:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me
            o.data.materials.clear(); o.data.materials.append(material()); o.location.x = (i-(len(items)-1)/2)*dx; o.rotation_euler.z = turn; made.append(o)
    mt = material(); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .75
    g = Geo(); g.set(color='#8fb87a'); g.box(-9,9,-9,9,-.1,0); fl = g.to_object('floor', ao=False); fl.data.materials.append(mt)
    preview(path, cam or (0,-6.2,1.35), target or (0,0,.88), res=res, lens=lens)
    for o in made+[fl]: bpy.data.objects.remove(o)

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    reset(); PROXY = None
    face('M_', False); face('F_', True); face('O_', False, True); face('P_', True, True)
    for pre, fem in (('M_',False),('F_',True)): hands(pre, fem); forearms(pre, fem); legs_skin(pre, fem); tops(pre, fem); bottoms(pre, fem); shoes(pre, fem)
    hairM('M_'); hairF('F_'); accessories()
    rig = build_rig()
    if 'preview' in argv:
        L = list(LOOKS); o = lambda n: os.path.join(OUT, n)
        show(rig, [(k, c, .25) for k, c in zip(L, ('idle','idle','idle_young','idle','idle_old','idle_old'))], o('char_idle.png'))
        show(rig, [(k, c, f) for k, c, f in (('estM','idle',.2),('estF','idle',.2),('jovF','celebrate',.2),('mayM','idle_old',.2))], o('char_face.png'), (0,-2.6,1.5), (0,0,1.36), dx=.62, lens=46)
        show(rig, [('estM','walk',.0),('estM','walk',.25),('estM','run',.1),('jovF','run_young',.35),('traM','jump',.45),('mayM','walk_old',.2),('estF','celebrate',.25),('traM','frustrated',.3),('mayF','hold',.3)], o('char_act.png'), (0,-8.4,1.6), (0,0,.9), res=(1800,760), dx=.95, turn=.6)
        show(rig, [('estM','sit',.3),('mayF','sit_sleep',.3),('jovF','sit_phone',.3),('traM','argue',.4),('estF','phone',.4),('mayM','protest',.2),('estM','push',.3),('estF','knocked',.7),('traM','air',.3)], o('char_act2.png'), (0,-8.4,1.6), (0,0,.9), res=(1800,760), dx=.95, turn=.6)
    else:
        for n, ob in PARTS.items():
            unpark(ob)
            if n.startswith('prop_'): continue
            m = ob.modifiers.new('a','ARMATURE'); m.object = rig; ob.parent = rig
        animate(rig)
        export(os.path.join(OUT, 'characters_raw.glb'), anim=True)
