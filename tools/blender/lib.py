"""Utilidades de modelado por script. Blender 5.x. Z arriba; frente = -Y (glTF +Z)."""
import bpy, bmesh, math, json, os, sys
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIMS = json.load(open(os.path.join(ROOT, 'shared', 'dims.json')))
OUT = os.path.join(ROOT, 'tools', 'out')
os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

from functools import lru_cache
@lru_cache(maxsize=4096)
def hexc(h):
    """#rrggbb sRGB -> lineal"""
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(x*2 for x in h)
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

class Geo:
    """Acumulador de malla: posiciones, caras con color, código de material y suavizado.
    code = (rugosidad, patrón, emisión nocturna, ranura de color). Patrón y ranura se exportan /10."""
    def __init__(s):
        s.v = []; s.f = []; s.fc = []; s.fm = []; s.fs = []
        s.color = (1, 1, 1); s.mat = (.8, 0, 0, 0); s.smooth = False
        s.stack = [Matrix.Identity(4)]
    def set(s, color=None, rough=None, pat=None, emit=None, slot=None, smooth=None):
        if color is not None: s.color = hexc(color) if isinstance(color, str) else color
        m = list(s.mat)
        if rough is not None: m[0] = rough
        if pat is not None: m[1] = pat
        if emit is not None: m[2] = emit
        if slot is not None: m[3] = slot
        s.mat = tuple(m)
        if smooth is not None: s.smooth = smooth
        return s
    def push(s, m): s.stack.append(s.stack[-1] @ m)
    def pop(s): s.stack.pop()
    def at(s, x=0, y=0, z=0, rz=0, rx=0, ry=0, sc=1):
        m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
        if sc != 1: m = m @ Matrix.Scale(sc, 4)
        return _Ctx(s, m)
    def add(s, verts, faces, smooth=None, colors=None):
        b = len(s.v); M = s.stack[-1]
        s.v += [M @ Vector(p) for p in verts]
        flip = M.to_3x3().determinant() < 0
        for i, f in enumerate(faces):
            f = [b + k for k in f]
            s.f.append(f[::-1] if flip else f)
            s.fc.append(colors[i] if colors else s.color)
            s.fm.append(s.mat); s.fs.append(s.smooth if smooth is None else smooth)
    # --- primitivas ---
    def box(s, x0, x1, y0, y1, z0, z1, bev=0, skip=''):
        """Caja con bisel opcional. skip: caras omitidas entre 'xXyYzZ' (minúscula = lado mínimo)."""
        if x0 > x1: x0, x1 = x1, x0
        if y0 > y1: y0, y1 = y1, y0
        if z0 > z1: z0, z1 = z1, z0
        if bev <= 0:
            v = [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
            fs = {'z':(0,3,2,1),'Z':(4,5,6,7),'y':(0,1,5,4),'Y':(2,3,7,6),'x':(3,0,4,7),'X':(1,2,6,5)}
            s.add(v, [f for k, f in fs.items() if k not in skip], smooth=False); return
        b = min(bev, (x1-x0)*.49, (y1-y0)*.49, (z1-z0)*.49)
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for w in bm.verts:
            w.co = Vector((x0 if w.co.x < 0 else x1, y0 if w.co.y < 0 else y1, z0 if w.co.z < 0 else z1))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=2, profile=.5, affect='EDGES', clamp_overlap=True)
        s.addbm(bm, smooth=True)
    def addbm(s, bm, smooth=None):
        bm.verts.ensure_lookup_table(); bm.verts.index_update()
        s.add([w.co[:] for w in bm.verts], [[w.index for w in f.verts] for f in bm.faces], smooth)
        bm.free()
    def cyl(s, r, z0, z1, n=12, r2=None, cap=True, smooth=True):
        r2 = r if r2 is None else r2
        v = []
        for k in range(n):
            a = 2*math.pi*k/n; v += [(r*math.cos(a), r*math.sin(a), z0), (r2*math.cos(a), r2*math.sin(a), z1)]
        f = [(2*k, 2*((k+1)%n), 2*((k+1)%n)+1, 2*k+1) for k in range(n)]
        s.add(v, f, smooth)
        if cap:
            if r2 > 1e-4: s.add([v[2*k+1] for k in range(n)], [tuple(range(n))], False)
            if r > 1e-4: s.add([v[2*k] for k in range(n)], [tuple(range(n))[::-1]], False)
    def tube(s, pts, r, n=8, cap=True, closed=False):
        """Tubo a lo largo de puntos; r número o lista."""
        P = [Vector(p) for p in pts]; m = len(P); v = []; ref = None
        for i, p in enumerate(P):
            if closed: t = P[(i+1)%m] - P[i-1]
            else: t = P[min(i+1, m-1)] - P[max(i-1, 0)]
            t.normalize()
            if ref is None: ref = Vector((0,0,1)) if abs(t.z) < .9 else Vector((1,0,0))
            a = t.cross(ref).normalized(); b = a.cross(t).normalized(); ref = b
            rr = r[i] if isinstance(r, (list, tuple)) else r
            for k in range(n):
                g = 2*math.pi*k/n; v.append(p + a*math.cos(g)*rr + b*math.sin(g)*rr)
        f = []
        for i in range(m if closed else m-1):
            j = (i+1) % m
            for k in range(n): f.append((i*n+k, i*n+(k+1)%n, j*n+(k+1)%n, j*n+k))
        s.add(v, f, True)
        if cap and not closed:
            s.add(v[:n], [tuple(range(n))[::-1]], False); s.add(v[-n:], [tuple(range(n))], False)
    def loft(s, rings, n=16, cap=True, smooth=True):
        """rings: (cx,cy,cz, rx,ry, exp) secciones horizontales superelípticas de abajo hacia arriba."""
        v = []
        for (cx, cy, cz, rx, ry, e) in rings:
            for k in range(n):
                a = 2*math.pi*k/n; c, q = math.cos(a), math.sin(a)
                v.append((cx + rx*math.copysign(abs(c)**(2/e), c), cy + ry*math.copysign(abs(q)**(2/e), q), cz))
        f = []
        for i in range(len(rings)-1):
            for k in range(n): f.append((i*n+k, i*n+(k+1)%n, (i+1)*n+(k+1)%n, (i+1)*n+k))
        s.add(v, f, smooth)
        if cap:
            s.add(v[:n], [tuple(range(n))[::-1]], False); s.add(v[-n:], [tuple(range(n))], False)
    def ball(s, c, r, seg=16, rings=10, deform=None):
        rx, ry, rz = r if isinstance(r, (tuple, list)) else (r, r, r)
        v = [Vector((0,0,-1))]
        for i in range(1, rings):
            t = math.pi*i/rings - math.pi/2
            for k in range(seg):
                a = 2*math.pi*k/seg; v.append(Vector((math.cos(t)*math.cos(a), math.cos(t)*math.sin(a), math.sin(t))))
        v.append(Vector((0,0,1)))
        f = [(0, 1+(k+1)%seg, 1+k) for k in range(seg)]
        for i in range(rings-2):
            for k in range(seg):
                a, b = 1+i*seg+k, 1+i*seg+(k+1)%seg; f.append((a, b, b+seg, a+seg))
        top = len(v)-1; o = 1+(rings-2)*seg
        f += [(top, o+k, o+(k+1)%seg) for k in range(seg)]
        out = []
        for p in v:
            q = deform(p.copy()) if deform else p
            out.append((c[0]+q.x*rx, c[1]+q.y*ry, c[2]+q.z*rz))
        s.add(out, f, True)
    def prism(s, poly, y0, y1, smooth=False):
        """Polígono en XZ extruido en Y."""
        n = len(poly); v = [(x, y0, z) for x, z in poly] + [(x, y1, z) for x, z in poly]
        s.add(v, [tuple(range(n)), tuple(range(n, 2*n))[::-1]], False)
        s.add(v, [((k+1)%n, k, n+k, n+(k+1)%n) for k in range(n)], smooth)
    def quad(s, a, b, c, d): s.add([a, b, c, d], [(0,1,2,3)], False)

    def orient(s, name=''):
        """Voltea las piezas cerradas cuyo volumen con signo es negativo: el motor descarta las caras traseras."""
        ids = {}; vid = [ids.setdefault((round(p[0], 5), round(p[1], 5), round(p[2], 5)), len(ids)) for p in s.v]
        par = list(range(len(ids)))
        def find(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for f in s.f:
            for k in f[1:]: par[find(vid[k])] = find(vid[f[0]])
        isl = {}
        for i, f in enumerate(s.f): isl.setdefault(find(vid[f[0]]), []).append(i)
        n = 0
        for fs in isl.values():
            ed = {}
            for i in fs:
                w = [vid[k] for k in s.f[i]]
                for a, b in zip(w, w[1:]+w[:1]):
                    if a != b: k = (min(a, b), max(a, b)); ed[k] = ed.get(k, 0) + 1
            if len(fs) < 4 or any(q != 2 for q in ed.values()): continue
            o = Vector(s.v[s.f[fs[0]][0]]); vol = 0
            for i in fs:
                q = [Vector(s.v[k]) - o for k in s.f[i]]
                for a, b in zip(q[1:], q[2:]): vol += q[0].dot(a.cross(b))
            if vol < -1e-9:
                n += 1
                for i in fs: s.f[i] = tuple(s.f[i])[::-1]
        if n: print('ORIENT', name, n, 'de', len(isl))

    def to_object(s, name, ao=True, ao_dist=1.2, ao_min=.45, ground=True, recalc=False, merge=1e-4, grad=0):
        s.orient(name); me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in s.v], [], s.f)
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        me.polygons.foreach_set('use_smooth', s.fs)
        col = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        uv0 = me.uv_layers.new(name='UVMap'); uv1 = me.uv_layers.new(name='Code')
        C = []; U0 = []; U1 = []
        for f, c, m in zip(s.f, s.fc, s.fm):
            n = len(f); C += [c[0], c[1], c[2], 1]*n; U0 += [m[0], 1 - m[1]/10]*n; U1 += [m[2], 1 - m[3]/10]*n
        col.data.foreach_set('color', C); uv0.data.foreach_set('uv', U0); uv1.data.foreach_set('uv', U1)
        me.validate(clean_customdata=False); me.update()
        if ao: bake_ao(ob, ao_dist, ao_min, ground, grad)
        return ob

class _Ctx:
    def __init__(s, g, m): s.g, s.m = g, m
    def __enter__(s): s.g.push(s.m); return s.g
    def __exit__(s, *a): s.g.pop()

_DIRS = []
def _dirs(n=28):
    if not _DIRS:
        for i in range(n):
            z = (i + .5) / n; r = math.sqrt(1 - z*z); a = i * 2.399963
            _DIRS.append(Vector((r*math.cos(a), r*math.sin(a), z)))
    return _DIRS

def bake_ao(ob, dist, lo, ground=True, grad=0, attr='Color', extra=None):
    """AO por esquina con rayos. Se multiplica sobre el color por vértice."""
    me = ob.data; me.calc_loop_triangles()
    vs = [v.co.copy() for v in me.vertices]; fs = [tuple(p.vertices) for p in me.polygons]
    if extra: 
        b = len(vs); vs += extra[0]; fs += [tuple(b+i for i in f) for f in extra[1]]
    if ground:
        b = len(vs); vs += [Vector((-99,-99,-.002)), Vector((99,-99,-.002)), Vector((99,99,-.002)), Vector((-99,99,-.002))]; fs.append((b,b+1,b+2,b+3))
    tree = BVHTree.FromPolygons(vs, fs, epsilon=0)
    # Leer todo una vez: escribir color invalida las normales y las recalcularía por esquina.
    nl = len(me.loops); N = [0.0]*(nl*3); me.corner_normals.foreach_get('vector', N)
    LV = [0]*nl; me.loops.foreach_get('vertex_index', LV)
    layer = me.color_attributes[attr].data; col = [0.0]*(nl*4); layer.foreach_get('color', col)
    co = vs[:len(me.vertices)]; cache = {}; D = _dirs(); nd = len(D); up = Vector((0,0,1)); cast = tree.ray_cast
    zs = [v.z for v in co]; z0, z1 = min(zs), max(zs)
    for p in me.polygons:
        cen = p.center.copy()
        for li in range(p.loop_start, p.loop_start + p.loop_total):
            vi = LV[li]; n = Vector(N[li*3:li*3+3]); key = (vi, round(n.x, 2), round(n.y, 2), round(n.z, 2))
            a = cache.get(key)
            if a is None:
                o = co[vi].lerp(cen, .06) + n*.012; R = up.rotation_difference(n).to_matrix(); occ = 0
                for d in D:
                    h = cast(o, R @ d, dist)
                    if h[0] is not None: occ += 1 - h[3]/dist
                a = max(lo, 1 - 1.15*occ/nd); cache[key] = a
            if grad: a *= 1 - grad*(1 - (co[vi].z - z0)/max(z1 - z0, 1e-3))
            k = li*4; col[k] *= a; col[k+1] *= a; col[k+2] *= a
    layer.foreach_set('color', col)

def decimate(ob, ratio, name=None):
    d = ob.copy(); d.data = ob.data.copy(); d.name = name or ob.name + '_L1'; bpy.context.collection.objects.link(d)
    m = d.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    apply_mods(d); park(d); return d

def park(ob):
    """Saca el objeto de la escena para que no se reevalúe en cada paso."""
    for c in list(ob.users_collection): c.objects.unlink(ob)
def unpark(ob):
    if not ob.users_collection: bpy.context.scene.collection.objects.link(ob)

def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data; ob.modifiers.clear(); ob.data = me; bpy.data.meshes.remove(old)

def material(name='M'):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name); m.use_nodes = True
        nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
        nt.links.new(a.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m

def export(path, objs=None, anim=False):
    for o in (objs or bpy.data.objects):
        if o.type == 'MESH' and not o.data.materials: o.data.materials.append(material())
    kw = dict(filepath=path, export_format='GLB', export_yup=True, export_apply=False,
              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=True, export_normals=True,
              export_animations=anim, export_extras=True, export_skins=True)
    if anim: kw.update(export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                       export_optimize_animation_size=True, export_anim_slide_to_zero=True)
    bpy.ops.export_scene.gltf(**kw)
    tris = sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print(f'EXPORT {os.path.basename(path)} objs={len(bpy.data.objects)} tris={tris} kb={os.path.getsize(path)//1024}')

def preview(path, cam, target, objs=None, res=(1100, 800), lens=45, bg='#9fd3ee'):
    """Render rápido con Workbench-like Eevee para revisar el modelado."""
    sc = bpy.context.scene
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c)
    c.location = cam; c.data.lens = lens
    c.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = c
    l = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(l)
    l.data.energy = 3.2; l.data.angle = .1; l.rotation_euler = (math.radians(48), math.radians(12), math.radians(-28))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*hexc(bg), 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = res
    sc.eevee.taa_render_samples = 16
    sc.view_settings.view_transform = 'Standard'; sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(c); bpy.data.objects.remove(l)
