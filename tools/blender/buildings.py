"""Edificios bogotanos. Fachada en y=0 mirando a -Y (glTF +Z); cuerpo hacia +Y; ancho centrado en X."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
BRICK, BRICK2, BRICK3 = '#c4623f', '#b0502f', '#d17d55'; WIN = '#4f7fa3'; WHITE = '#f3efe6'; DARK = '#2b2d36'; TILE = '#b9502f'
FONT = None
def text(g, s, x, y, z, size, depth=.05, align='CENTER'):
    """Texto con volumen mirando a -Y."""
    global FONT
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth/2; cu.resolution_u = 2; cu.align_x = align; cu.align_y = 'CENTER'
    if FONT is None:
        f = os.path.join(ROOT, 'node_modules/@fontsource/bungee/files/bungee-latin-400-normal.woff2')
        try: FONT = bpy.data.fonts.load(f)
        except Exception as e: print('FONT', e); FONT = False
    if FONT: cu.font = FONT
    ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    w = max(v.co.x for v in me.vertices)-min(v.co.x for v in me.vertices)
    with g.at(x, y, z, rx=math.pi/2): g.add([v.co[:] for v in me.vertices], [tuple(p.vertices) for p in me.polygons], False)
    bpy.data.objects.remove(ob); return w

def win(g, x, z, w, h, frame=WHITE, y=0, sill=True, div=1, dep=.10, curtain=None):
    """Ventana embebida: marco, vidrio con luz nocturna, alféizar."""
    g.set(color=frame, rough=.6, pat=0, emit=0); t = .07
    g.box(x-w/2-t, x+w/2+t, y-.05, y+.02, z+h, z+h+t); g.box(x-w/2-t, x-w/2, y-.05, y+.02, z, z+h); g.box(x+w/2, x+w/2+t, y-.05, y+.02, z, z+h)
    g.box(x-w/2-t-(.06 if sill else 0), x+w/2+t+(.06 if sill else 0), y-(.14 if sill else .05), y+.02, z-t, z)
    for i in range(1, div+1): xx = x-w/2+w*i/(div+1); g.box(xx-.025, xx+.025, y-.03, y, z, z+h)
    g.set(color=WIN, rough=.08, pat=2, emit=.1+.9*((abs(x)*12.9898+z*78.233)*43.7 % 1)); g.quad((x-w/2, y-.012, z), (x+w/2, y-.012, z), (x+w/2, y-.012, z+h), (x-w/2, y-.012, z+h)); g.set(pat=0, emit=0)
    if curtain:
        g.set(color=curtain, rough=.95)
        for s in (-1,1): g.quad(*( [(x+s*w/2, y-.016, z), (x+s*w/2*.55, y-.016, z), (x+s*w/2*.7, y-.016, z+h), (x+s*w/2, y-.016, z+h)][::(1 if s < 0 else -1)] ))
def door(g, x, w=1.0, h=2.15, col='#5a3420', y=0, frame=WHITE):
    g.set(color=frame, rough=.6); g.box(x-w/2-.1, x-w/2, y-.07, y, 0, h+.1); g.box(x+w/2, x+w/2+.1, y-.07, y, 0, h+.1); g.box(x-w/2, x+w/2, y-.07, y, h, h+.1)
    g.set(color=col, rough=.5); g.box(x-w/2, x+w/2, y-.035, y, 0, h); g.set(color=[c*.75 for c in hexc(col)])
    for z0, z1 in ((.2,.95),(1.1,h-.2)): g.box(x-w/2+.14, x+w/2-.14, y-.05, y-.03, z0, z1, .012)
    g.set(color='#e4bf55', rough=.25); g.ball((x+w/2-.12, y-.075, 1.02), .035, 8, 6)
def awning(g, x0, x1, z, dep, c1, c2=WHITE, drop=.55, y=0):
    n = max(4, round((x1-x0)/.42)); st = (x1-x0)/n
    for i in range(n):
        a, b = x0+i*st, x0+(i+1)*st; g.set(color=c1 if i % 2 == 0 else c2, rough=.8); k = 5
        P = [(y-dep*j/k, z-drop*(j/k)**1.6) for j in range(k+1)]
        for (ya,za),(yb,zb) in zip(P, P[1:]): g.quad((a,yb,zb),(b,yb,zb),(b,ya,za),(a,ya,za)); g.quad((b,yb,zb-.01),(a,yb,zb-.01),(a,ya,za-.01),(b,ya,za-.01))
        v = [(a,y-dep,z-drop),(b,y-dep,z-drop),(b,y-dep,z-drop-.16),((a+b)/2,y-dep,z-drop-.25),(a,y-dep,z-drop-.16)]; g.add(v+[(p[0],p[1]+.008,p[2]) for p in v], [(4,3,2,1,0),(5,6,7,8,9)], False)
def shutter(g, x, w, h, col, y=0, open_=1.0):
    """Local comercial: cortina metálica recogida y vitrina iluminada."""
    g.set(color=DARK, rough=.6); g.box(x-w/2-.08, x+w/2+.08, y-.10, y, h-.05, h+.28, .03)
    if open_:
        g.set(color='#ffd99a', rough=.7, emit=1); g.quad((x-w/2,y-.01,0),(x+w/2,y-.01,0),(x+w/2,y-.01,h),(x-w/2,y-.01,h)); g.set(emit=0)
        g.set(color='#7a4a2c', rough=.6); g.box(x-w/2+.1, x+w/2-1.1, y-.32, y-.02, 0, .95, .03); rnd = __import__('random').Random(int(x*10)+7)
        for r in range(3):
            g.set(color='#9a6236'); g.box(x-w/2+.1, x+w/2-.1, y-.05, y-.012, 1.35+r*.42, 1.39+r*.42)
            n = int(w/.24)
            for i in range(n): g.set(color=rnd.choice(['#e8344e','#f7b733','#3aa35c','#3b6fd6','#f3efe6','#e87c2a']), rough=.5); xx = x-w/2+.22+i*.23; g.box(xx-.075, xx+.075, y-.055, y-.013, 1.39+r*.42, 1.39+r*.42+rnd.uniform(.16,.32), .0)
    else:
        for i in range(int(h/.16)): g.set(color=col if i % 2 else [c*.86 for c in hexc(col)], rough=.45); g.box(x-w/2, x+w/2, y-.05-(i%2)*.015, y, i*.16, (i+1)*.16)
def body(g, w, d, h, col, pat=1, base='#8a8378', x0=0, z0=0, sides=True):
    g.set(color=col, rough=.9, pat=pat); g.box(x0-w/2, x0+w/2, 0, d, z0, h, 0, 'zZ'); g.set(pat=0)
    if base and z0 == 0: g.set(color=base, rough=.95); g.box(x0-w/2-.03, x0+w/2+.03, -.04, d+.03, 0, .45, 0, 'z')
def flatroof(g, w, d, h, par=.7, col='#a7a199', cap='#d8d2c6', x0=0, pat=1, wall=BRICK):
    g.set(color=col, rough=.95); g.quad((x0-w/2,0,h),(x0+w/2,0,h),(x0+w/2,d,h),(x0-w/2,d,h)); g.set(color=wall, pat=pat)
    for a in ((x0-w/2,x0+w/2,0,.16),(x0-w/2,x0+w/2,d-.16,d),(x0-w/2,x0-w/2+.16,.16,d-.16),(x0+w/2-.16,x0+w/2,.16,d-.16)): g.box(*a, h, h+par, 0, 'z')
    g.set(color=cap, pat=0)
    for a in ((x0-w/2-.05,x0+w/2+.05,-.06,.20),(x0-w/2-.05,x0+w/2+.05,d-.2,d+.05),(x0-w/2-.05,x0-w/2+.2,.2,d-.2),(x0+w/2-.2,x0+w/2+.05,.2,d-.2)): g.box(*a, h+par, h+par+.09)
def tank(g, x, y, z, s=1):
    g.set(color='#23262e', rough=.5); g.cyl(.55*s, z+.35, z+1.25*s+.35, 16, .60*s); 
    with g.at(x*0,0,0): pass
def rooftank(g, x, y, z, s=1):
    with g.at(x, y, z):
        g.set(color='#8c8f97', rough=.8); g.box(-.6*s,.6*s,-.6*s,.6*s,0,.3); g.set(color='#1f2b44', rough=.45); g.cyl(.52*s,.3,.3+1.0*s,16,.58*s,cap=False); g.cyl(.58*s,.3+1.0*s,.3+1.16*s,16,.2*s); g.set(color='#e9e9e9'); g.cyl(.2*s,.3+1.16*s,.3+1.24*s,10)
def dish(g, x, y, z):
    with g.at(x,y,z,rx=-.9,rz=.5): g.set(color='#e6e8ec', rough=.4); g.cyl(.06,.0,.12,12,.38,cap=False); g.cyl(.38,.12,.1,12,.06,cap=False); g.set(color='#777'); g.cyl(.015,.05,.42,6)
def pot(g, x, y, z, c='#e8344e'):
    g.set(color='#b5532f', rough=.9, slot=0)
    with g.at(x,y,z): g.cyl(.10,0,.2,8,.13); g.set(color='#3d8b47'); g.ball((0,0,.29),(.17,.17,.13),8,6); g.set(color=c); [g.ball((math.cos(a)*.12,math.sin(a)*.12,.36),.045,6,4) for a in (0,1.6,3.1,4.7)]
def balcony(g, x, z, w, dep=.9, col=WHITE, rail='bars', y=0, pots=True):
    g.set(color=col, rough=.8); g.box(x-w/2, x+w/2, y-dep, y, z-.14, z, .02)
    if rail == 'glass': g.set(color='#9ec9dc', rough=.08, pat=0); g.box(x-w/2+.03, x+w/2-.03, y-dep+.03, y-dep+.06, z, z+.95)
    elif rail == 'brick': g.set(color=BRICK2, pat=1); g.box(x-w/2, x+w/2, y-dep, y-dep+.14, z, z+.85); g.box(x-w/2, x-w/2+.14, y-dep, y, z, z+.85); g.box(x+w/2-.14, x+w/2, y-dep, y, z, z+.85); g.set(pat=0)
    else:
        g.set(color='#2f323c' if rail == 'bars' else rail, rough=.4); n = int(w/.17)
        for i in range(n+1): xx = x-w/2+.03+(w-.06)*i/n; g.box(xx-.012, xx+.012, y-dep+.02, y-dep+.045, z, z+.92)
        g.box(x-w/2, x+w/2, y-dep+.005, y-dep+.06, z+.92, z+.97)
        for s in (-1,1): g.box(x+s*(w/2-.03)-.02, x+s*(w/2-.03)+.02, y-dep, y, z+.92, z+.97); [g.box(x+s*(w/2-.03)-.01, x+s*(w/2-.03)+.01, y-dep*k/5-.01, y-dep*k/5+.01, z, z+.92) for k in range(1,5)]
    if pots: pot(g, x-w/2+.25, y-dep+.25, z, '#e8344e'); pot(g, x+w/2-.28, y-dep+.25, z, '#f7b733')
def tiles(g, x0, x1, y0, y1, z0, z1, col=TILE):
    """Faldón de teja: ondas de barro. (y0,z0) alero -> (y1,z1) cumbrera."""
    n = max(4, round((x1-x0)/.34)); st = (x1-x0)/n; c = hexc(col)
    for i in range(n):
        a = x0+i*st; k = 1+.12*math.sin(i*2.3); g.set(color=[min(1,v*k) for v in c], rough=.85); P = [(a+st*t/4, .09*math.sin(math.pi*t/4)) for t in range(5)]
        s = 1 if y1 > y0 else -1
        for (xa,ha),(xb,hb) in zip(P, P[1:]):
            q = [(xa,y0,z0+ha),(xb,y0,z0+hb),(xb,y1,z1+hb),(xa,y1,z1+ha)]; g.add(q if s > 0 else q[::-1], [(0,1,2,3)], True)
        g.set(color=[v*.6 for v in c]); q = [(a+st*t/4, y0, z0+.09*math.sin(math.pi*t/4)) for t in range(5)]; g.add(q, [tuple(range(5))[::(1 if s < 0 else -1)]], False)
def clothes(g, x0, x1, y, z):
    g.set(color='#dcdcdc'); g.tube([(x0,y,z),((x0+x1)/2,y,z-.12),(x1,y,z)], .012, 5); cs = ['#e8344e','#3b6fd6','#f7b733','#f3efe6','#3aa35c']
    for i in range(5): x = x0+.35+(x1-x0-.7)*i/4; g.set(color=cs[i], rough=.95); g.box(x-.17,x+.17,y-.012,y+.012,z-.65-(i%2)*.12,z-.08)

B = {}
def bld(f): B[f.__name__] = f; return f

@bld
def bld_casa(g):
    w, d, h = 10, 9, 5.6; body(g, w, d, h, BRICK); g.set(color=BRICK, pat=1); g.prism([(-w/2,h),(w/2,h),(0,h+2.4)], .0, d); g.set(pat=0)
    for s in (1,-1):
        with g.at(0,0,0, rz=math.pi/2*s): tiles(g, (0 if s>0 else -d)-.35, (d if s>0 else 0)+.35, -w/2-.45, 0, h-.2, h+2.45)
    door(g, -1.0, 1.1, 2.2, '#2f6b4f'); g.set(color='#e9e2d2', rough=.6); g.box(1.0,4.2,-.05,0,0,2.4,.02); [ (g.set(color='#cfc7b4'), g.box(1.1,4.1,-.07,-.04,.15+i*.45,.5+i*.45,.02)) for i in range(5)]
    win(g, -3.4, .95, 1.5, 1.3, curtain='#e9b7a8'); win(g, -3.0, 3.5, 1.5, 1.35, curtain='#a8cbe0'); win(g, 0, 3.4, 1.1, 1.5); win(g, 3.0, 3.5, 1.5, 1.35, curtain='#f0dca0'); win(g, 0, 6.05, .9, .8, sill=False)
    balcony(g, 0, 3.15, 2.0, .7)
    g.set(color='#4d5a4a', rough=.9); [g.ball((-4.4+i*.62,-.75,.36),(.42,.36,.42),10,7) for i in range(4)]
    g.set(color='#3a3d47', rough=.4); [g.box(x-.015,x+.015,-1.3,-1.27,.1,1.15) for x in [-4.9+.2*i for i in range(16)]]; g.box(-4.95,-1.85,-1.31,-1.26,1.05,1.1); dish(g, 3.8, .3, 5.6)
@bld
def bld_popular(g):
    w, d = 8, 9; cols = ['#3fb5a5','#f2a93b','#e86a6a']
    for i, c in enumerate(cols):
        z0, z1 = i*2.9, (i+1)*2.9; o = -.55 if i else 0; g.set(color=c, rough=.9); g.box(-w/2, w/2, o, d, z0, z1, 0, 'z' if i == 0 else ''); g.set(color=WHITE); g.box(-w/2-.04, w/2+.04, o-.05, o+.05, z1-.16, z1)
    shutter(g, 1.5, 3.6, 2.35, '#7f8794'); door(g, -2.6, 1.0, 2.15, '#8a3b2a')
    g.set(color='#d81f33', rough=.5); g.box(-.6,3.7,-.70,-.55,2.55,3.05,.03); g.set(color='#ffffff', emit=.3); text(g, 'TIENDA', 1.55, -.72, 2.80, .56); g.set(emit=0)
    for i, z in enumerate((3.9, 6.8)): win(g, -2.3, z, 1.3, 1.25, '#dfe3ea', -.55, curtain='#f7d9a0'); win(g, 1.6, z-.7 if i == 0 else z, 1.9, 1.95 if i == 0 else 1.25, '#dfe3ea', -.55, div=2)
    balcony(g, 1.6, 3.1, 3.0, .75, WHITE, '#2f6bd1', -.55)
    g.set(color='#a7a199'); g.quad((-w/2,-.55,8.7),(w/2,-.55,8.7),(w/2,d,8.7),(-w/2,d,8.7)); g.set(color=BRICK, pat=1); g.box(-w/2,w/2,-.55,-.40,8.7,9.5); g.box(-w/2,-w/2+.15,-.4,d,8.7,9.5); g.box(w/2-.15,w/2,-.4,d,8.7,9.5); g.box(-w/2,-.4,3.5,d,8.7,11.0); g.set(pat=0)
    for x in (-3.6,-1.4,.9,3.6): g.set(color='#8c5a3c', rough=.8); [g.tube([(x+dx,-.45,9.5),(x+dx*1.2,-.45,10.4)], .014, 4) for dx in (-.08,.08)]
    rooftank(g, 2.4, 6.2, 8.7); clothes(g, .2, 3.7, 1.8, 10.5); dish(g, -3.2, .2, 9.5)
def apto(g, w, d, fl, wall, bal, cols, rail='brick', acc=WHITE, lobby=True, setback=0):
    H = 3.2+fl*2.85; body(g, w, d, H, wall); g.set(color=acc, rough=.8)
    for i in range(fl+1): g.box(-w/2-.03, w/2+.03, -.06, .02, 3.1+i*2.85-.10, 3.1+i*2.85+.10)
    n = len(cols)
    for i in range(fl):
        z = 3.2+i*2.85
        for j, k in enumerate(cols):
            x = -w/2+w*(j+.5)/n
            if k == 'b': balcony(g, x, z+.02, w/n*.82, 1.0, acc, rail); win(g, x, z+.12, w/n*.62, 2.1, '#e8e4da', div=2, sill=False, curtain=['#f0dca0','#a8cbe0','#e9b7a8'][(i+j)%3])
            elif k == 'w': win(g, x, z+.85, w/n*.5, 1.35, '#e8e4da', div=1, curtain=['#a8cbe0','#f3efe6','#c7dba8'][(i*2+j)%3])
            elif k == 's': win(g, x, z+1.2, w/n*.24, .8, '#e8e4da', sill=False)
    if lobby:
        g.set(color='#3b2e2a', rough=.5); g.box(-1.5,1.5,-.03,0,0,2.6); g.set(color='#bfe0ea', rough=.06, pat=2, emit=1); g.quad((-1.4,-.035,.05),(1.4,-.035,.05),(1.4,-.035,2.5),(-1.4,-.035,2.5)); g.set(pat=0, emit=0, color=acc); g.box(-2.0,2.0,-1.5,0,2.7,2.9,.03); g.set(color='#3a3d47'); [g.cyl(0,0,0,3) if 0 else g.box(x-.05,x+.05,-1.4,-1.3,0,2.7) for x in (-1.85,1.85)]
        for x in (-w/2+1.7, w/2-1.7): win(g, x, .9, 1.9, 1.5, '#e8e4da', div=2)
        for x in (-w/2+1.7, w/2-1.7): g.set(color='#3d8b47', rough=.95); [g.ball((x-1+i*.66,-.55,.38),(.44,.38,.40),10,7) for i in range(4)]
    flatroof(g, w, d, H, .8, wall=wall); g.set(color=wall, pat=1); g.box(-1.6,1.6,d*.4,d*.8,H,H+2.4); g.set(pat=0, color='#d8d2c6'); g.box(-1.7,1.7,d*.4-.1,d*.8+.1,H+2.4,H+2.55); rooftank(g, w/2-1.6, d*.6, H, 1.1); rooftank(g, w/2-3.1, d*.6, H, 1.1)
@bld
def bld_apto(g): apto(g, 13, 11, 5, BRICK, True, ['w','b','s','b','w'])
@bld
def bld_apto_alto(g): apto(g, 14, 12, 9, BRICK3, True, ['b','w','w','b'], 'glass')
@bld
def bld_apto_osc(g): apto(g, 11, 11, 6, BRICK2, True, ['b','s','b'], 'bars', '#e6d8bd')
def comercio(g, name, wall, sign, tcol, aw, floors=2, w=9, pat=1, emo=None, open_=True):
    d = 9; H = 3.3+floors*2.8; body(g, w, d, H, wall, pat); g.set(color=WHITE, rough=.8); g.box(-w/2-.05,w/2+.05,-.09,.02,3.22,3.38)
    n = 2; [shutter(g, -w/2+w*(i+.5)/n+(-.35 if i else -.1), w/n-1.1, 2.4, '#8a92a0', open_=open_ or i == 0) for i in range(n)]
    g.set(color=sign, rough=.5); g.box(-w/2+.25,w/2-.25,-.24,-.02,2.72,3.72,.05); g.set(color=tcol, emit=.8, rough=.4)
    size = min(.98, (w-1.0)/len(name)/.78); text(g, name, 0, -.27, 3.22, size); g.set(emit=0)
    awning(g, -w/2+.35, w/2-.35, 2.70, 1.25, aw)
    for i in range(floors):
        z = 3.4+i*2.8
        for j in range(3): x = -w/2+w*(j+.5)/3; win(g, x, z+.85, 1.35, 1.35, WHITE, curtain=['#f0dca0','#a8cbe0','#e9b7a8','#c7dba8'][(i+j)%4]); 
        if i == 0: balcony(g, 0, z+.72, 2.1, .55, WHITE, 'bars')
    flatroof(g, w, d, H, .7, pat=pat, wall=wall); rooftank(g, w/2-1.4, 5.5, H); dish(g, -w/2+.8, .3, H+.7)
@bld
def bld_panaderia(g): comercio(g, 'PANADERÍA', '#f3d9a4', '#8a3b1e', '#ffe9b8', '#d2691e', 2, 10, 0)
@bld
def bld_drogueria(g): comercio(g, 'DROGUERÍA', BRICK3, '#1f8a5b', '#ffffff', '#1f8a5b', 2, 10)
@bld
def bld_corrientazo(g): comercio(g, 'CORRIENTAZO', '#6fb7d6', '#ffc21a', '#a8122a', '#d81f33', 1, 10.5, 0)
@bld
def bld_miscelanea(g): comercio(g, 'MISCELÁNEA', '#e98fa6', '#5a3da0', '#ffffff', '#5a3da0', 2, 10, 0, open_=False)
@bld
def bld_cafe(g): comercio(g, 'CAFÉ', BRICK, '#3a241a', '#ffd9a0', '#7a4526', 3, 8.5)
@bld
def bld_colonial(g):
    w, d, h = 12, 9, 6.0; g.set(color='#fbf6ea', rough=.95); g.box(-w/2,w/2,0,d,0,h,0,'z'); g.set(color='#2f6b57'); g.box(-w/2-.02,w/2+.02,-.03,d,0,.8,0,'z')
    tiles(g, -w/2-.4, w/2+.4, -.9, d/2, h-.25, h+2.1); tiles(g, -w/2-.4, w/2+.4, d+.5, d/2, h-.15, h+2.1); g.set(color='#fbf6ea')
    for s in (-1,1): g.add([(s*w/2,0,h),(s*w/2,d,h),(s*w/2,d/2,h+2.1)], [(0,1,2) if s>0 else (2,1,0)], False)
    door(g, 0, 1.7, 2.6, '#2f6b57', frame='#e6d3a8')
    for x in (-3.9, 3.9): win(g, x, .95, 1.3, 1.7, '#2f6b57', div=1)
    GR = '#2f6b57'                                                          # balcón de madera corrido
    g.set(color=GR, rough=.7); g.box(-4.9,4.9,-1.05,0,3.05,3.2,.02); g.box(-4.95,4.95,-1.1,-.98,4.05,4.14); [g.cyl(0,0,0,3) if 0 else g.box(x-.05,x+.05,-1.08,-.98,3.2,5.75) for x in [-4.85+9.7*i/6 for i in range(7)]]
    for i in range(56): x = -4.8+9.6*i/55; g.box(x-.018,x+.018,-1.055,-1.015,3.2,4.05)
    g.box(-4.95,4.95,-1.1,0,5.65,5.78)
    for x in (-3.4,0,3.4): win(g, x, 3.25, 1.2, 2.0, GR, div=1, sill=False)
    for x in (-4.4,-1.7,1.7,4.4): pot(g, x, -.8, 3.2, '#ff5a7a')
    g.set(color='#23252c', rough=.4); g.tube([(1.5,-.05,2.7),(1.5,-.4,2.95),(1.5,-.45,2.8)], .02, 6); g.set(color='#ffd98a', emit=1); g.box(1.38,1.62,-.57,-.33,2.45,2.8,.03); g.set(emit=0)
def tower(g, w, d, fl, glass, frame, fh=3.0, base=4.2, fins=False, crown=True, name=None):
    H = base+fl*fh; g.set(color='#33404f', rough=.5); g.box(-w/2+.1,w/2-.1,.1,d-.1,0,H,0,'z')
    for i in range(fl):
        z = base+i*fh; n = round(w/1.6); m = round(d/1.8)
        g.set(color=glass, rough=.06, pat=7, emit=.8); g.box(-w/2+.05,w/2-.05,.05,d-.05,z+.45,z+fh-.05,0,'zZ'); g.set(pat=0, emit=0, color=frame, rough=.5); g.box(-w/2,w/2,0,d,z-.05,z+.45,0)
        for k in range(n+1): x = -w/2+w*k/n; g.box(x-.05,x+.05,-.04 if not fins else -.35,.06,z+.45,z+fh-.05,0,'zZ')
        for k in range(m+1): y = d*k/m; [g.box(s*(w/2)-.05,s*(w/2)+.05,y-.05,y+.05,z+.45,z+fh-.05,0,'zZ') for s in (-1,1)]
    g.set(color=frame); g.box(-w/2,w/2,0,d,H-.05,H+.9,0); g.set(color='#bfe0ea', rough=.05, pat=2, emit=1); g.box(-w/2+.3,w/2-.3,.25,d-.3,.1,base-.6,0,'zZ'); g.set(pat=0, emit=0, color=frame)
    for x in [-w/2+.2+(w-.4)*i/4 for i in range(5)]: g.box(x-.18,x+.18,0,.3,0,base)
    g.set(color=frame); g.box(-2.6,2.6,-1.9,.1,2.9,3.15,.04); g.set(color='#2b2d36'); g.box(-1.1,1.1,.2,.28,0,2.6)
    if crown: g.set(color='#8f99a6'); g.box(-w/4,w/4,d*.3,d*.7,H+.9,H+3.2); g.set(color='#d8dde4', rough=.4); g.cyl(.06,H+3.2,H+8,6) if 0 else g.box(-.06,.06,d*.5-.06,d*.5+.06,H+3.2,H+8)
    if name: g.set(color='#ffffff', emit=1); text(g, name, 0, -.06, H+.42, 1.5); g.set(emit=0)
@bld
def bld_oficina(g): tower(g, 14, 12, 11, '#4f9cc4', '#e8edf2')
@bld
def bld_oficina_verde(g): tower(g, 12, 12, 8, '#3f9c8f', '#d9dfe0', fins=True)
@bld
def bld_oficina_cobre(g): tower(g, 13, 12, 14, '#c98a4e', '#5b3a2a')
@bld
def bld_taller(g):
    w, d, h = 9, 8, 3.8; g.set(color='#f2c14e', rough=.9); g.box(-w/2,w/2,0,d,0,h,0,'z'); shutter(g, -1.9, 3.6, 2.7, '#8a92a0'); shutter(g, 2.3, 3.2, 2.7, '#5b86c4', open_=False)
    g.set(color='#1d3f8f', rough=.5); g.box(-4.2,4.2,-.16,-.02,3.05,3.75,.04); g.set(color='#ffffff', emit=.5); text(g, 'MONTALLANTAS', 0, -.19, 3.4, .74); g.set(emit=0)
    for i in range(3):
        with g.at(-3.9+i*.0, -.7, .16+i*.23): g.set(color='#1c1d23', rough=.95); g.tube([(math.cos(a)*.3,math.sin(a)*.3,0) for a in [2*math.pi*k/16 for k in range(16)]], .115, 8, closed=True)
    n = 12
    for i in range(n): g.set(color='#aab0ba' if i%2 else '#98a0ab', rough=.4); a = -w/2-.2+(w+.4)*i/n; g.quad((a,-.4,h+.05),(a+(w+.4)/n,-.4,h+.05),(a+(w+.4)/n,d,h+.9),(a,d,h+.9))
    g.set(color='#f2c14e'); [g.add([(s*w/2,0,h),(s*w/2,d,h),(s*w/2,d,h+.85)], [(0,1,2) if s>0 else (2,1,0)], False) for s in (-1,1)]; g.quad((w/2,d,h),(-w/2,d,h),(-w/2,d,h+.85),(w/2,d,h+.85))
# segunda y tercera fila: volumen simple con ventanas por textura de patrón 6
def blk(g, w, d, h, wall, pat, roof='#9a958c', win_=6):
    g.set(color=wall, rough=.85, pat=win_, emit=.8); g.box(-w/2,w/2,0,d,0,h,0,'zZ'); g.set(pat=0, emit=0, color=roof, rough=.95); g.quad((-w/2,0,h),(w/2,0,h),(w/2,d,h),(-w/2,d,h)); g.set(color=wall); [g.box(*a,h,h+.6) for a in ((-w/2,w/2,-.02,.2),(-w/2,w/2,d-.2,d+.02),(-w/2-.02,-w/2+.2,0,d),(w/2-.2,w/2+.02,0,d))]; g.box(-w/5,w/5,d*.35,d*.75,h,h+2.2)
@bld
def blk_ladrillo(g): blk(g, 16, 14, 26, BRICK, 1); rooftank(g, 5, 5, 26, 1.3)
@bld
def blk_claro(g): blk(g, 14, 14, 34, '#e3d8c4', 0)
@bld
def blk_gris(g): blk(g, 18, 14, 20, '#a9b4bf', 0)
@bld
def blk_rojo(g): blk(g, 12, 12, 44, BRICK2, 1)
@bld
def blk_vidrio(g): blk(g, 15, 15, 58, '#5f9fc0', 0, win_=8)
@bld
def blk_casas(g):
    rnd = __import__('random').Random(5)
    for i in range(3):
        for j in range(2):
            x, y, h, c = -6.5+i*6.5, j*8, rnd.choice((5.8,8.7,6.4)), rnd.choice((BRICK,BRICK3,'#e8c07a','#7fb6a8','#d98c7a','#e9e2d2'))
            g.set(color=c, rough=.9, pat=6, emit=.8); g.box(x-3.1,x+3.1,y,y+7,0,h,0,'zZ'); g.set(pat=0, emit=0, color='#b0a89c'); g.quad((x-3.1,y,h),(x+3.1,y,h),(x+3.1,y+7,h),(x-3.1,y+7,h)); rooftank(g, x+1.5, y+4, h, .9)
            if (i+j)%2: tiles(g, x-3.3, x+3.3, y-.4, y+3.5, h, h+1.5); tiles(g, x-3.3, x+3.3, y+7.3, y+3.5, h, h+1.5)
# lugares de destino
@bld
def poi_universidad(g):
    w, d, h = 24, 12, 9; body(g, w, d, h, '#efe6d2', 0, '#b9a888'); g.set(color='#efe6d2'); g.prism([(-5,h+.2),(5,h+.2),(0,h+2.6)], -2.4, 2); g.box(-5.3,5.3,-2.6,.2,h-.7,h+.25,.05)
    for x in (-4.5,-2.7,-.9,.9,2.7,4.5):
        with g.at(x,-2.0,0): g.set(color='#fffaf0', rough=.7); g.cyl(.34,.5,h-.9,14,.28); g.box(-.45,.45,-.45,.45,0,.5,.04); g.box(-.42,.42,-.42,.42,h-.95,h-.7,.04)
    for i in range(4): g.set(color='#d6cbb2'); g.box(-6+i*.0,6,-4.2+i*.5,-2.6,0,.13*(i+1)) 
    for x in (-10,-7.4,7.4,10): win(g, x, 1.0, 1.4, 2.2, '#8a3b2a', div=1); win(g, x, 5.0, 1.4, 2.4, '#8a3b2a', div=1)
    for x in (-3,0,3): door(g, x, 1.7, 2.9, '#6b2f22'); win(g, x, 5.0, 1.5, 2.4, '#8a3b2a')
    g.set(color='#8a1f2b', emit=.4); text(g, 'UNIVERSIDAD', 0, -2.66, h-.22, 1.05); g.set(emit=0); flatroof(g, w, d, h, .6, pat=0, wall='#efe6d2')
    g.set(color='#f7c948', rough=.3); g.ball((0,-2.45,h+1.15),(.5,.12,.5),16,10)
@bld
def poi_hospital(g):
    w, d = 22, 12; tower(g, w, d, 5, '#7cc0d8', '#ffffff', 3.1, 4.4, crown=False); H = 4.4+15.5
    g.set(color='#ffffff'); g.box(-3.2,3.2,-.5,2,H-1,H+4.6,.1); g.set(color='#e5243a', emit=1); g.box(-.6,.6,-.62,-.48,H+.2,H+4.0,.05); g.box(-1.9,1.9,-.62,-.48,H+1.5,H+2.7,.05)
    g.set(color='#e5243a', rough=.5, emit=.6); g.box(-6.5,6.5,-3.4,.1,3.3,4.4,.06); g.set(color='#ffffff', emit=1); text(g, 'HOSPITAL', 0, -3.45, 3.86, 1.1); g.set(emit=0, color='#cfd6de'); [g.box(x-.15,x+.15,-3.1,-2.8,0,3.3) for x in (-6,6)]
@bld
def poi_mall(g):
    w, d, h = 28, 14, 11; g.set(color='#f4efe6', rough=.6); g.box(-w/2,w/2,0,d,0,h,.0,'z'); cs = ['#e8344e','#ffc21a','#18a5a0','#3b6fd6','#f07a2a']
    for i in range(14): g.set(color=cs[i%5], rough=.5); x = -w/2+1+i*2; g.box(x-.8,x+.8,-.25,.05,5.2+(i%3)*.5,h-.6-(i%2)*.7,.04)
    g.set(color='#a7dbe8', rough=.05, pat=2, emit=1); g.quad((-7,-.03,0),(7,-.03,0),(7,-.03,4.6),(-7,-.03,4.6)); g.set(pat=0, emit=0, color='#e8344e', rough=.4); g.box(-8,8,-2.6,.1,4.4,5.0,.08); g.set(color='#33363f'); [g.box(x-.05,x+.05,-.08,0,0,4.6) for x in (-7,-3.5,0,3.5,7)]
    g.set(color='#ffffff', emit=1); text(g, 'CENTRO COMERCIAL', 0, -2.66, 4.70, .72); g.set(color='#23252e', emit=0); g.box(-7.6,7.6,-.55,-.2,6.6,9.6,.1); g.set(color='#ffc21a', emit=1); text(g, 'LA PLAZA', 0, -.58, 8.1, 2.3); g.set(emit=0); flatroof(g, w, d, h, .7, pat=0, wall='#f4efe6')
    for x in (-10.5, 10.5): shutter(g, x, 4.6, 3.0, '#888'); awning(g, x-2.4, x+2.4, 3.4, 1.2, '#18a5a0')
@bld
def poi_oficinas(g): tower(g, 18, 14, 17, '#3f86b8', '#f2f5f8', name='TORRE ANDINA')
@bld
def poi_estadio(g):
    n = 40
    for i in range(n):
        a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n
        def P(a, r, z): return (math.cos(a)*r*1.35, 16+math.sin(a)*r, z)
        c = ['#1f7a4d','#ffffff','#d81f33','#ffc21a'][(i//2)%4]
        g.set(color='#d9d4c8', rough=.8); g.quad(P(a1,12.4,0),P(a0,12.4,0),P(a0,12.9,8),P(a1,12.9,8)) if 0 else g.quad(P(a0,12.4,0),P(a1,12.4,0),P(a1,12.9,8),P(a0,12.9,8))
        g.set(color=c, rough=.6); g.quad(P(a0,13.0,4.6),P(a1,13.0,4.6),P(a1,13.1,7.4),P(a0,13.1,7.4)); g.set(color='#f6f8fa', rough=.4); g.quad(P(a0,13.6,8.6),P(a1,13.6,8.6),P(a1,8.6,11),P(a0,8.6,11)); g.set(color='#aab4be'); g.quad(P(a1,13.6,8.55),P(a0,13.6,8.55),P(a0,8.6,10.9),P(a1,8.6,10.9)); g.set(color='#3b6fd6'); g.quad(P(a0,8.6,2),P(a0,12.4,8),P(a1,12.4,8),P(a1,8.6,2))
        if i % 2 == 0: p = P(a0,13.2,0); g.set(color='#eef1f4'); g.tube([p, P(a0,13.7,8.6)], .16, 6)
    g.set(color='#3c9a4a', rough=.95); g.add([(math.cos(2*math.pi*i/n)*11.6, 16+math.sin(2*math.pi*i/n)*8.6, 1.9) for i in range(n)], [tuple(range(n))], False)
    g.set(color='#14532f', rough=.5); g.box(-5.5,5.5,1.6,3.2,0,4.8,.08); g.set(color='#101418'); g.box(-2.6,2.6,1.5,1.7,0,3.1); g.set(color='#ffffff', emit=1); text(g, 'ESTADIO', 0, 1.5, 3.95, 1.6); g.set(emit=0)
    for s in (-1,1): g.set(color='#cfd6de', rough=.4); g.tube([(s*15,6,0),(s*15,6,17)], .2, 8); g.box(s*15-1.6,s*15+1.6,5.7,6,16,18.4); g.set(color='#fffbe6', emit=1); [g.box(s*15-1.4+i*.75,s*15-.9+i*.75,5.62,5.7,16.2+j*.75,16.75+j*.75) for i in range(4) for j in range(3)]; g.set(emit=0)
@bld
def poi_restaurante(g):
    bld_colonial(g); g.set(color='#8a1f2b', rough=.5); g.box(-2.9,2.9,-1.32,-1.12,4.35,5.25,.05); g.set(color='#ffe9b8', emit=1); text(g, 'EL AJIACO', 0, -1.35, 4.8, .86); g.set(emit=0)
    for x in (-3.8, 3.8):
        with g.at(x,-2.3,0): g.set(color='#f4f1e8', rough=.6); g.cyl(.5,.70,.75,14); g.set(color='#4a4e5b'); g.cyl(.04,0,2.3,6); g.set(color='#d81f33' if x<0 else '#ffc21a', rough=.8); g.cyl(1.25,1.95,2.45,10,.04); [ (g.set(color='#7a4526'), g.box(sx-.2,sx+.2,-.2,.2,.42,.48,.02), g.box(sx-.2,sx+.2,.16*1,.2,.48,.9)) for sx in (-.95,.95)]
@bld
def poi_museo(g):
    w, d, h = 20, 12, 10; g.set(color='#d9b98a', rough=.8, pat=0); g.box(-w/2,w/2,0,d,2.6,h,.12); g.set(color='#2b2d36', rough=.3); g.box(-w/2+1,w/2-1,.8,d-1,0,2.6); g.set(color='#ffe2a8', emit=1); g.quad((-7,.78,.1),(7,.78,.1),(7,.78,2.5),(-7,.78,2.5)); g.set(emit=0)
    rnd = __import__('random').Random(3); g.set(color='#caa777')
    for i in range(16):
        for j in range(5): z = 3.1+j*1.35; x = -w/2+.7+i*1.24; dd = .04+.16*rnd.random(); g.box(x-.55,x+.55,-dd,.02,z-.58,z+.58,.0)
    g.set(color='#1d1f26', emit=0); g.box(-6,6,-.4,-.15,4.9,7.3,.05); g.set(color='#f7c948', emit=1); text(g, 'MUSEO', 0, -.43, 6.1, 2.4); g.set(emit=0)
@bld
def poi_casa(g):
    bld_casa(g); cs = ['#e8344e','#ffc21a','#3b6fd6','#3aa35c']; g.set(color='#f1f1f1'); g.tube([(-4.8,-.35,5.2),(0,-.5,4.75),(4.8,-.35,5.2)], .015, 5)
    for i in range(19): t = i/18; x = -4.7+9.4*t; z = 5.18-.42*(1-(2*t-1)**2); g.set(color=cs[i%4], rough=.8); g.add([(x-.17,-.42,z),(x+.17,-.42,z),(x,-.42,z-.36)], [(0,2,1),(0,1,2)], False)
@bld
def poi_concierto(g):
    g.set(color='#33363f', rough=.7); g.box(-9,9,0,8,0,1.3,.05); n = 18
    for i in range(n):
        a0, a1 = math.pi*i/n, math.pi*(i+1)/n
        for k, (r, y, c) in enumerate(((9.2,0,'#e8344e'),(8.4,1.4,'#ffc21a'),(7.6,2.8,'#18a5a0'),(6.8,4.2,'#5a3da0'))):
            P = lambda a, r, y: (math.cos(a)*r, y, 1.3+math.sin(a)*r*.85); g.set(color=c, rough=.5, emit=.4); g.quad(P(a1,r,y),P(a0,r,y),P(a0,r+.45,y),P(a1,r+.45,y)); g.set(emit=0, color='#f4efe6'); q = [P(a0,r,y),P(a1,r,y),P(a1,r-.8,y+1.4),P(a0,r-.8,y+1.4)]; g.quad(*q); g.quad(*q[::-1])
    g.set(color='#1b1d24'); g.quad((-7,5.6,1.3),(7,5.6,1.3),(7,5.6,7.4),(-7,5.6,7.4)); g.set(color='#ff5fb0', emit=1); text(g, 'ROCK AL BARRIO', 0, 5.5, 4.6, 1.35); g.set(emit=0)
    for s in (-1,1): g.set(color='#15161b', rough=.6); [g.box(s*7.7-.7,s*7.7+.7,.3,1.4,1.3+k*1.25,2.5+k*1.25,.05) for k in range(3)]; [ (g.set(color='#4a4e5b'), g.ball((s*7.7,.28,1.9+k*1.25),(.42,.08,.42),14,8)) for k in range(3)]
@bld
def poi_aeropuerto(g):
    w, d = 34, 14; g.set(color='#eef2f5', rough=.4); n = 24
    P = [(-w/2+w*i/n, 7+2.6*math.sin(math.pi*2*i/n+.6)) for i in range(n+1)]
    for (x0,z0),(x1,z1) in zip(P,P[1:]): g.set(color='#f6f9fb'); g.add([(x0,-3,z0+1),(x1,-3,z1+1),(x1,d,z1+1),(x0,d,z0+1)], [(0,1,2,3)], True); g.set(color='#c9d3db'); g.add([(x0,-3,z0+.6),(x1,-3,z1+.6),(x1,d,z1+.6),(x0,d,z0+.6)], [(3,2,1,0)], True); g.quad((x0,-3,z0+.6),(x1,-3,z1+.6),(x1,-3,z1+1),(x0,-3,z0+1)); g.set(color='#69aacb', rough=.05, pat=2, emit=1); g.quad((x0,0,0),(x1,0,0),(x1,0,z1+.6),(x0,0,z0+.6)); g.set(pat=0, emit=0, rough=.4); g.set(color='#ffffff'); g.box(x0-.06,x0+.06,-.08,0,0,z0+.6)
    for x in (-14,-7,0,7,14): g.set(color='#dfe6ec'); g.tube([(x,-2.4,0),(x*.98,-2.4,6)], .22, 10)
    g.set(color='#12355b', rough=.5); g.box(-7,7,-.6,-.2,3.2,4.9,.08); g.set(color='#ffc21a', emit=1); text(g, 'AEROPUERTO', 0, -.64, 4.05, 1.6); g.set(emit=0)
@bld
def iglesia_cerro(g):
    g.set(color='#fdfaf2', rough=.9); g.box(-6,6,0,14,0,8,0,'z'); g.box(-2.4,2.4,-2,2.5,0,14,0,'z'); g.set(color=TILE, rough=.85); g.add([(-6.4,-.2,8),(6.4,-.2,8),(6.4,14.2,8),(-6.4,14.2,8),(0,-.2,11.4),(0,14.2,11.4)], [(0,4,5,3),(1,2,5,4),(0,1,4),(3,5,2)], False)
    g.add([(-2.7,-2.3,14),(2.7,-2.3,14),(2.7,2.8,14),(-2.7,2.8,14),(0,.2,18)], [(0,1,4),(1,2,4),(2,3,4),(3,0,4)], False); g.set(color='#f0e6cc'); g.tube([(0,.2,18),(0,.2,20)], .1, 5); g.box(-.6,.6,.12,.28,19.1,19.3); g.set(color='#3a2a20'); g.box(-.9,.9,-2.04,-1.9,0,3.2); g.set(color='#ffd98a', emit=1); g.box(-.7,.7,-2.04,-1.9,9.4,12.2); g.set(emit=0)
    [win(g, s*4.2, 3, 1.1, 2.6, '#caa777') for s in (-1,1)]

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    reset()
    for n, f in B.items(): g = Geo(); f(g); ob = g.to_object(n, ao=True, ao_dist=2.2 if not n.startswith('blk') else 4, ao_min=.5, grad=.12); park(ob); print(n, len(g.f))
    if 'preview' in argv:
        rows = [[n for n in B if n.startswith('bld_')], [n for n in B if n.startswith('blk_')], [n for n in B if n.startswith('poi_')]]
        for i, r in enumerate(rows):
            x = 0; obs = []
            for n in r: o = [k for k in bpy.data.objects if k.name == n][0]; unpark(o); wd = o.dimensions.x+1.0; o.location.x = x+wd/2; x += wd; obs.append(o); o.data.materials.append(material())
            g = Geo(); g.set(color='#9aa0a8'); g.box(-30,x+30,-60,60,-.1,0); fl = g.to_object('floor', ao=False); fl.data.materials.append(material())
            if i == 0:
                preview(os.path.join(OUT,'bld_a.png'), (x*.25,-46,9), (x*.25,0,7), res=(1700,620), lens=22); preview(os.path.join(OUT,'bld_b.png'), (x*.76,-46,9), (x*.76,0,9), res=(1700,700), lens=22); preview(os.path.join(OUT,'bld_c.png'), (28,-13,2.2), (47,0,4), res=(1400,800), lens=26)
            else: preview(os.path.join(OUT,f'bld_{"xyz"[i]}.png'), (x*.5,-x*.75,18), (x*.5,0,9), res=(1700,640), lens=34)
            for o in obs: park(o)
            bpy.data.objects.remove(fl)
    else:
        for o in bpy.data.objects: unpark(o)
        export(os.path.join(OUT, 'city_raw.glb'))
