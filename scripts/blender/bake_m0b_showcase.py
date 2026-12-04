"""
Blender 3.6 LTS headless builder & Cycles lightmap baker for van-phong-3d (M0b Hero Showcase).
Generates:
  - assets/models/m0b/room_baked.glb   (single merged static mesh with clean UVMap_Bake)
  - assets/models/m0b/bake_day.png     (Cycles path-traced golden sunlit day + OIDN)
  - assets/models/m0b/bake_night.png   (Cycles path-traced cozy warm night + cyan screen bounce + OIDN)
  (Optimized right afterward into WebP + Meshopt GLB by optimize script.)

Coordinate helper converts Three.js (x, y_up, z_front) -> Blender (x, -z, y_up)
so glTF export (export_yup=True) aligns to sub-millimeter precision with Three.js characters.
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler

argv = sys.argv
OUT_DIR = argv[argv.index('--') + 1] if '--' in argv else os.path.abspath('tmp/m0b_out')
TEX_DIR = argv[argv.index('--') + 2] if ('--' in argv and len(argv) > argv.index('--') + 2) else ''
BAKE_RES = int(argv[argv.index('--') + 3]) if ('--' in argv and len(argv) > argv.index('--') + 3) else 1536
SAMPLES = int(argv[argv.index('--') + 4]) if ('--' in argv and len(argv) > argv.index('--') + 4) else 44
os.makedirs(OUT_DIR, exist_ok=True)

# Clean empty scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.035
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 1
scene.cycles.transmission_bounces = 2
scene.cycles.transparent_max_bounces = 4
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.cycles.sample_clamp_direct = 10.0
scene.cycles.sample_clamp_indirect = 4.0
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
except Exception as e:
    print('OIDN note:', e)

scene.view_settings.view_transform = 'Filmic'
try:
    scene.view_settings.look = 'Medium High Contrast'
except Exception:
    pass
scene.view_settings.exposure = 0.0

col_static = bpy.data.collections.new('StaticBaked')
scene.collection.children.link(col_static)
col_blockers = bpy.data.collections.new('ShadowBlockers')
scene.collection.children.link(col_blockers)
col_lights_day = bpy.data.collections.new('LightsDay')
scene.collection.children.link(col_lights_day)
col_lights_night = bpy.data.collections.new('LightsNight')
scene.collection.children.link(col_lights_night)

# Three.js (x, y_up, z_front) -> Blender (x, -z, y_up)
def to_b(x, y, z):
    return (x, -z, y)

def rot2(x, z, ry, lx, lz):
    c, s = math.cos(ry), math.sin(ry)
    return x + lx * c + lz * s, z - lx * s + lz * c

def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_lin(h):
    h = h.lstrip('#')
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), 1.0)

mats = {}
def make_mat(name, color_hex, roughness=0.72, metallic=0.0, ao_dist=0.55, ao_fac=0.38, wood_tex=None, wood_scale=(1.0, 1.0), emit_day=0.0, emit_night=0.0, emit_col=None):
    if name in mats:
        return mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    # In Cycles bake COMBINED, clamp metallic slightly on small accents so they don't bake pure black from view angle
    if metallic > 0.65:
        bsdf.inputs['Metallic'].default_value = 0.35
        bsdf.inputs['Roughness'].default_value = max(0.32, roughness)

    base_col = hex_lin(color_hex)
    if wood_tex and os.path.exists(wood_tex):
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (wood_scale[0], wood_scale[1], 1.0)
        ti = nt.nodes.new('ShaderNodeTexImage')
        img = bpy.data.images.load(wood_tex, check_existing=True)
        ti.image = img
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.inputs['Saturation'].default_value = 0.58 if 'floor' in name else 0.72
        hsv.inputs['Value'].default_value = 1.48 if 'floor' in name else 1.25
        tint = nt.nodes.new('ShaderNodeMix')
        tint.data_type = 'RGBA'
        tint.blend_type = 'MULTIPLY'
        tint.inputs['Factor'].default_value = 0.85
        tint.inputs[7].default_value = base_col
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], ti.inputs['Vector'])
        nt.links.new(ti.outputs['Color'], hsv.inputs['Color'])
        nt.links.new(hsv.outputs['Color'], tint.inputs[6])
        col_sock = tint.outputs[2]
    else:
        rgb = nt.nodes.new('ShaderNodeRGB')
        rgb.outputs[0].default_value = base_col
        col_sock = rgb.outputs[0]

    # Multiply subtle real raytraced AO right into albedo so corners & crevices feel rich & Pixar-soft!
    if ao_fac > 0:
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 8
        ao.inputs['Distance'].default_value = ao_dist
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.08
        ramp.color_ramp.elements[0].color = (1.0 - ao_fac, 1.0 - ao_fac * 1.06, 1.0 - ao_fac * 1.02, 1.0)
        ramp.color_ramp.elements[1].position = 0.92
        ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        nt.links.new(ao.outputs['AO'], ramp.inputs['Fac'])
        nt.links.new(col_sock, mix.inputs[6])
        nt.links.new(ramp.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    else:
        nt.links.new(col_sock, bsdf.inputs['Base Color'])

    if emit_col or emit_day > 0 or emit_night > 0:
        ec = hex_lin(emit_col or color_hex)
        bsdf.inputs['Emission'].default_value = ec
        bsdf.inputs['Emission Strength'].default_value = emit_day
        m['emit_day'] = float(emit_day)
        m['emit_night'] = float(emit_night)

    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    mats[name] = m
    return m

def make_art_mat(name, kind):
    """Generates a crisp procedural gallery poster material directly via bpy.data.images."""
    w, h = 192, 256
    img = bpy.data.images.new(name, width=w, height=h, alpha=False)
    px = [0.0] * (w * h * 4)
    for y in range(h):
        ny = y / (h - 1)
        for x in range(w):
            nx = x / (w - 1)
            if kind == 0:  # Warm golden sunset arch
                r = 0.98 * (1 - ny * 0.15)
                g = 0.72 + ny * 0.18
                b = 0.56 + ny * 0.25
                d = math.hypot(nx - 0.5, (ny - 0.62) * (h / w))
                if d < 0.24:
                    r, g, b = 1.0, 0.95, 0.78
                if ny < 0.34 + 0.08 * math.sin(nx * math.pi):
                    r, g, b = 0.36, 0.42, 0.62
                if ny < 0.18 + 0.05 * math.cos(nx * math.pi * 1.4):
                    r, g, b = 0.24, 0.28, 0.45
            elif kind == 1:  # Botanical sage leaf
                r, g, b = 0.95, 0.97, 0.92
                dx = (nx - 0.5) * 1.25
                dy = (ny - 0.48) * 1.1
                rx = dx * math.cos(0.25) - dy * math.sin(0.25)
                ry = dx * math.sin(0.25) + dy * math.cos(0.25)
                if (rx / 0.28) ** 2 + (ry / 0.38) ** 2 < 1.0:
                    r, g, b = 0.24, 0.60, 0.42
                    if abs(rx) < 0.015:
                        r, g, b = 0.85, 0.93, 0.85
                if math.hypot(nx - 0.74, (ny - 0.76) * (h / w)) < 0.12:
                    r, g, b = 0.96, 0.78, 0.36
            else:  # Cozy cafe pastel circles
                r, g, b = 0.99, 0.94, 0.91
                if math.hypot(nx - 0.38, (ny - 0.64) * (h / w)) < 0.25:
                    r, g, b = 0.94, 0.56, 0.68
                if math.hypot(nx - 0.64, (ny - 0.44) * (h / w)) < 0.27:
                    r, g, b = 0.42, 0.74, 0.88
                if 0.14 < ny < 0.21 and 0.20 < nx < 0.80:
                    r, g, b = 0.95, 0.78, 0.34
            # Soft white inner mat border
            if nx < 0.08 or nx > 0.92 or ny < 0.06 or ny > 0.94:
                r, g, b = 0.98, 0.97, 0.95
            idx = (y * w + x) * 4
            px[idx], px[idx + 1], px[idx + 2], px[idx + 3] = r, g, b, 1.0
    img.pixels.foreach_set(px)
    img.pack()
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.65
    ti = nt.nodes.new('ShaderNodeTexImage')
    ti.image = img
    nt.links.new(ti.outputs['Color'], bsdf.inputs['Base Color'])
    return m

# Helper mesh builders (all in Three.js coordinates!)
static_objs = []
def link_obj(mesh, name, loc, rot_xyz=(0, 0, 0), mat=None, col=col_static, smooth=False):
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = Euler(rot_xyz, 'XYZ')
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    col.objects.link(obj)
    if col is col_static:
        static_objs.append(obj)
    return obj

def add_box(name, w, h, d, x, y, z, mat, ry=0.0, rx=0.0, bevel=0.0, segs=2, col=col_static):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(w, h, d) * 0.42), segments=segs, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    # Generate basic box UV (used by art posters before UVMap_Bake is added)
    uv = me.uv_layers.new(name='UVArt')
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (v.x / max(w, 1e-4) + 0.5, v.z / max(h, 1e-4) + 0.5)
    return link_obj(me, name, to_b(x, y, z), (rx, 0.0, ry), mat, col, smooth=(bevel > 0 and segs >= 2))

def add_cyl(name, r1, r2, h, x, y, z, mat, segs=20, ry=0.0, rx=0.0, rz=0.0, bevel=0.0, col=col_static, sx=1.0, sz=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    if sx != 1.0 or sz != 1.0:
        bmesh.ops.scale(bm, vec=(sx, sz, 1.0), verts=bm.verts)
    if bevel > 0.0:
        rim_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        bmesh.ops.bevel(bm, geom=rim_edges, offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link_obj(me, name, to_b(x, y, z), (rx, rz, ry), mat, col, smooth=True)

def add_sphere(name, r, x, y, z, mat, sx=1.0, sy=1.0, sz=1.0, segs=16, rings=12, col=col_static):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link_obj(me, name, to_b(x, y, z), (0, 0, 0), mat, col, smooth=True)

def add_pill_slab(name, w, h, d, x, y, z, mat, ry=0.0, corner_r=0.22, bevel=0.012, segs=8):
    """Rounded-corner horizontal slab (perfect for pastel rugs & Bẹp's capsule desk!)."""
    cr = min(corner_r, w * 0.48, d * 0.48)
    hw, hd = w * 0.5 - cr, d * 0.5 - cr
    pts = []
    for cx, cy, a0 in [(hw, hd, 0), (-hw, hd, math.pi * 0.5), (-hw, -hd, math.pi), (hw, -hd, math.pi * 1.5)]:
        for i in range(segs + 1):
            a = a0 + (i / segs) * (math.pi * 0.5)
            pts.append((cx + math.cos(a) * cr, cy + math.sin(a) * cr))
    bm = bmesh.new()
    top_v = [bm.verts.new((px, py, h * 0.5)) for px, py in pts]
    bot_v = [bm.verts.new((px, py, -h * 0.5)) for px, py in pts]
    bm.faces.new(top_v)
    bm.faces.new(list(reversed(bot_v)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bot_v[i], bot_v[j], top_v[j], top_v[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        cap_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        bmesh.ops.bevel(bm, geom=cap_edges, offset=min(bevel, h * 0.4), segments=2, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link_obj(me, name, to_b(x, y, z), (0, 0, ry), mat, col_static, smooth=True)

def add_pendant_dome(name, x, y, z, mat_shade, mat_brass, mat_bulb):
    # Cord
    add_cyl(name + '_cord', 0.008, 0.008, 0.85, x, y + 0.55, z, make_mat('cord', '#2c3038', 0.6), segs=8)
    # Brass socket cap
    add_cyl(name + '_cap', 0.045, 0.032, 0.08, x, y + 0.14, z, mat_brass, segs=16)
    # Hollow bell dome via lathe
    bm = bmesh.new()
    profile = [(0.045, 0.12), (0.12, 0.09), (0.21, 0.02), (0.26, -0.06), (0.25, -0.065), (0.20, 0.01), (0.11, 0.08), (0.04, 0.105)]
    segs = 24
    rings = []
    for r, pz in profile:
        rings.append([bm.verts.new((math.cos(i / segs * math.tau) * r, math.sin(i / segs * math.tau) * r, pz)) for i in range(segs)])
    for k in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + '_dome')
    bm.to_mesh(me)
    bm.free()
    link_obj(me, name + '_dome', to_b(x, y, z), (0, 0, 0), mat_shade, col_static, smooth=True)
    # Glowing warm bulb inside
    add_sphere(name + '_bulb', 0.058, x, y - 0.02, z, mat_bulb, segs=12, rings=8)

# ==================== MATERIALS (Light Warm Scandinavian Studio Palette!) ====================
floor_jpg = os.path.join(TEX_DIR, 'herringbone_parquet_Diffuse.jpg') if TEX_DIR else ''
oak_jpg = os.path.join(TEX_DIR, 'oak_veneer_01_Diffuse.jpg') if TEX_DIR else ''

# Pale warm honey-birch/oak floor (NOT reddish-orange!)
m_floor = make_mat('floor_oak', '#f4e8d4', roughness=0.46, ao_dist=0.75, ao_fac=0.42, wood_tex=floor_jpg, wood_scale=(0.48, 0.48))
m_plinth = make_mat('plinth_walnut', '#4a3a2f', roughness=0.68, ao_dist=0.5, ao_fac=0.3)
m_wall = make_mat('wall_cream', '#f6f1e7', roughness=0.88, ao_dist=0.95, ao_fac=0.38)
m_wall_left = make_mat('wall_left', '#f3ede2', roughness=0.88, ao_dist=0.95, ao_fac=0.38)
m_wall_cut = make_mat('wall_cut', '#e4d8c6', roughness=0.82, ao_dist=0.4, ao_fac=0.25)
m_tile_sage = make_mat('tile_sage', '#e2ede5', roughness=0.52, ao_dist=0.45, ao_fac=0.28)
m_oak = make_mat('oak_light', '#e7cfad', roughness=0.48, ao_dist=0.48, ao_fac=0.34, wood_tex=oak_jpg, wood_scale=(0.8, 0.8))
m_slat = make_mat('oak_slat', '#d9ba8f', roughness=0.55, ao_dist=0.38, ao_fac=0.42)
m_ivory = make_mat('ivory_top', '#fffbf5', roughness=0.38, ao_dist=0.42, ao_fac=0.28)
m_terrazzo = make_mat('terrazzo', '#f4efe8', roughness=0.36, ao_dist=0.4, ao_fac=0.26)
m_brass = make_mat('brass', '#e8c46a', roughness=0.30, metallic=0.8, ao_dist=0.25, ao_fac=0.22)
m_alum = make_mat('alum', '#b8c4d0', roughness=0.32, metallic=0.75, ao_dist=0.3, ao_fac=0.25)
m_dark = make_mat('charcoal', '#343c4a', roughness=0.48, ao_dist=0.35, ao_fac=0.3)
m_win_frame = make_mat('win_frame', '#4f4238', roughness=0.52, ao_dist=0.4, ao_fac=0.35)
m_curtain = make_mat('curtain_linen', '#fbf6ee', roughness=0.92, ao_dist=0.5, ao_fac=0.32)

# Soft pastel area rugs with cream borders
m_rug_pink = make_mat('rug_pink', '#f7dce5', roughness=0.94, ao_dist=0.55, ao_fac=0.36)
m_rug_pink_trim = make_mat('rug_pink_trim', '#fdf3f6', roughness=0.94, ao_dist=0.4, ao_fac=0.3)
m_rug_blue = make_mat('rug_blue', '#d5e6f8', roughness=0.94, ao_dist=0.55, ao_fac=0.36)
m_rug_blue_trim = make_mat('rug_blue_trim', '#eef5fc', roughness=0.94, ao_dist=0.4, ao_fac=0.3)
m_rug_mint = make_mat('rug_mint', '#d2f0e9', roughness=0.94, ao_dist=0.55, ao_fac=0.36)
m_rug_cream = make_mat('rug_cream', '#f9efd6', roughness=0.94, ao_dist=0.55, ao_fac=0.36)

# Furniture & accent colors
m_bep_pink = make_mat('bep_pink', '#f4a8c5', roughness=0.62, ao_dist=0.32, ao_fac=0.38)
m_chair_rose = make_mat('chair_rose', '#ea8fb2', roughness=0.78, ao_dist=0.35, ao_fac=0.4)
m_chair_u = make_mat('chair_u', '#5c8bc2', roughness=0.78, ao_dist=0.35, ao_fac=0.4)
m_chair_vit = make_mat('chair_vit', '#6b7a8f', roughness=0.78, ao_dist=0.35, ao_fac=0.4)
m_mat_pad = make_mat('desk_mat', '#424b5c', roughness=0.88, ao_dist=0.15, ao_fac=0.25)
m_key = make_mat('key_white', '#f4f6f9', roughness=0.45, ao_dist=0.1, ao_fac=0.2)
m_espresso = make_mat('espresso_red', '#d94848', roughness=0.28, ao_dist=0.28, ao_fac=0.32)
m_water_jug = make_mat('water_jug', '#b6e8fa', roughness=0.18, ao_dist=0.25, ao_fac=0.18)
m_pot_terra = make_mat('pot_terra', '#d99573', roughness=0.74, ao_dist=0.35, ao_fac=0.35)
m_pot_cream = make_mat('pot_cream', '#f2eadf', roughness=0.66, ao_dist=0.35, ao_fac=0.35)
m_pot_sage = make_mat('pot_sage', '#9ec2ad', roughness=0.66, ao_dist=0.35, ao_fac=0.35)
m_soil = make_mat('soil', '#4f3b2c', roughness=0.95, ao_dist=0.2, ao_fac=0.4)
m_wicker = make_mat('wicker', '#d8b787', roughness=0.88, ao_dist=0.25, ao_fac=0.4)
m_shade_cream = make_mat('shade_cream', '#faf3e6', roughness=0.45, ao_dist=0.25, ao_fac=0.2, emit_day=0.05, emit_night=0.65, emit_col='#ffd99c')
m_bulb = make_mat('bulb_warm', '#fff5dc', roughness=0.1, ao_fac=0.0, emit_day=2.5, emit_night=14.0, emit_col='#ffcf78')
m_strip_led = make_mat('pantry_led', '#fff4d8', roughness=0.2, ao_fac=0.0, emit_day=0.4, emit_night=9.0, emit_col='#ffd080')
m_blocker = make_mat('blocker_leaf', '#4d8c57', roughness=0.8, ao_fac=0.0)
m_book_cols = [make_mat(f'bk_{i}', c, 0.72, ao_dist=0.18, ao_fac=0.35) for i, c in enumerate([
    '#f28b82', '#7baaf7', '#81c995', '#fdd663', '#c58af9', '#ffab76', '#6dd5ed', '#f497b6', '#e8d5b7'
])]
m_lamp_u = make_mat('lamp_u', '#7cb7f0', roughness=0.42, emit_day=0.0, emit_night=0.45, emit_col='#ffe2b0')
m_lamp_vit = make_mat('lamp_vit', '#f8d264', roughness=0.42, emit_day=0.0, emit_night=0.45, emit_col='#ffe2b0')
m_lamp_bep = make_mat('lamp_bep', '#f5a8c4', roughness=0.42, emit_day=0.0, emit_night=0.45, emit_col='#ffe2b0')
m_qa_white = make_mat('qa_shelf', '#eef5f7', roughness=0.55, ao_dist=0.35, ao_fac=0.3)

# ==================== 1. FLOOR & DOLLHOUSE PLINTH (9.4m x 7.6m) ====================
add_box('floor', 9.4, 0.16, 7.6, 0.0, -0.08, 0.0, m_floor, bevel=0.01, segs=1)
add_box('plinth', 9.76, 0.30, 7.96, 0.0, -0.29, 0.0, m_plinth, bevel=0.025, segs=2)
add_box('plinth_trim', 9.52, 0.026, 7.72, 0.0, -0.145, 0.0, m_brass)

# Soft rounded pastel area rugs (with gentle woven edge trim & beveled border)
add_pill_slab('rug_bep_trim', 4.18, 0.014, 2.58, -0.50, 0.007, 1.42, m_rug_pink_trim, corner_r=0.42, bevel=0.006)
add_pill_slab('rug_bep', 3.92, 0.017, 2.32, -0.50, 0.0085, 1.42, m_rug_pink, corner_r=0.36, bevel=0.005)

add_pill_slab('rug_mk_trim', 4.52, 0.014, 2.66, 0.70, 0.007, -1.78, m_rug_blue_trim, corner_r=0.40, bevel=0.006)
add_pill_slab('rug_mk', 4.26, 0.017, 2.40, 0.70, 0.0085, -1.78, m_rug_blue, corner_r=0.34, bevel=0.005)

add_pill_slab('rug_pantry', 2.45, 0.015, 1.85, -2.95, 0.0075, -2.05, m_rug_cream, corner_r=0.35, bevel=0.005)
add_pill_slab('rug_qa', 1.65, 0.014, 3.65, 3.85, 0.007, -1.65, m_rug_mint, corner_r=0.22, bevel=0.005)
# Cute round woven cushion right in the golden window sunbeam (for office cat!)
add_cyl('cat_cushion', 0.42, 0.46, 0.075, -3.55, 0.038, 1.45, m_rug_cream, segs=24, bevel=0.025)

# ==================== 2. CUTAWAY WALLS + REAL WINDOW HOLE FOR SUNBEAMS ====================
WH = 3.45
WT = 0.24
# Back wall (-Z at z = -3.82)
add_box('wall_back', 9.64, WH, WT, -0.02, WH * 0.5, -3.82, m_wall, bevel=0.012, segs=1)
add_box('wall_back_cap', 9.66, 0.04, WT + 0.02, -0.02, WH + 0.015, -3.82, m_wall_cut)
add_box('base_back', 9.4, 0.13, 0.035, 0.0, 0.065, -3.685, m_oak, bevel=0.006)

# Left wall (-X at x = -4.72) WITH REAL OPEN WINDOW (z: -1.35 .. +2.15, y: 0.58 .. 2.96)
# So Cycles SUN light literally beams through the window mullions onto the floor!
wx = -4.72
add_box('wl_bot', WT, 0.58, 7.64, wx, 0.29, 0.0, m_wall_left)
add_box('wl_top', WT, WH - 2.96, 7.64, wx, 2.96 + (WH - 2.96) * 0.5, 0.0, m_wall_left)
add_box('wl_back', WT, 2.38, 2.47, wx, 1.77, -2.585, m_wall_left)
add_box('wl_front', WT, 2.38, 1.67, wx, 1.77, 2.985, m_wall_left)
add_box('wl_cap', WT + 0.02, 0.04, 7.66, wx, WH + 0.015, 0.0, m_wall_cut)
add_box('base_left', 0.035, 0.13, 7.6, -4.585, 0.065, 0.0, m_oak, bevel=0.006)

# Window frame, deep oak sill & bold architectural mullions (cast crisp dreamy sun stripes!)
wz0, wz1, wy0, wy1 = -1.35, 2.15, 0.58, 2.96
wmid_z, wmid_y, ww, wh_win = (wz0 + wz1) * 0.5, (wy0 + wy1) * 0.5, wz1 - wz0, wy1 - wy0
add_box('win_sill', 0.34, 0.055, ww + 0.22, -4.64, wy0 - 0.01, wmid_z, m_oak, bevel=0.012, segs=2)
add_box('win_head', 0.28, 0.07, ww + 0.14, wx, wy1, wmid_z, m_win_frame)
for fz in [wz0, wz1]:
    add_box(f'win_jamb_{fz:.1f}', 0.28, wh_win, 0.075, wx, wmid_y, fz, m_win_frame)
# 3 vertical mullions + 1 horizontal transom bar -> classic 4x2 sunlit window shadows on floor!
for mz in [-0.47, 0.40, 1.27]:
    add_box(f'win_vm_{mz:.1f}', 0.09, wh_win, 0.055, wx, wmid_y, mz, m_win_frame)
add_box('win_hm', 0.09, 0.06, ww, wx, 2.08, wmid_z, m_win_frame)

# Soft folded linen side curtains flanking window
for side_z in [wz0 - 0.10, wz1 + 0.10]:
    for fi in range(4):
        off = (fi - 1.5) * 0.075
        add_cyl(f'curt_{side_z:.1f}_{fi}', 0.045, 0.04, 2.68, -4.48 + (fi % 2) * 0.025, 1.72, side_z + off, m_curtain, segs=12)
add_cyl('curt_rod', 0.014, 0.014, ww + 0.85, -4.48, 3.08, wmid_z, m_brass, segs=10, rx=math.pi * 0.5)

# Cute window sill decor (tiny terracotta pots + books)
for idx, sz in enumerate([-0.92, 0.82, 1.65]):
    pm = [m_pot_terra, m_pot_cream, m_pot_sage][idx]
    add_cyl(f'sill_pot_{idx}', 0.055, 0.072, 0.11, -4.56, wy0 + 0.075, sz, pm, segs=14, bevel=0.008)
    add_sphere(f'sill_pl_{idx}', 0.075, -4.56, wy0 + 0.17, sz, make_mat(f'succ_{idx}', ['#68a872', '#7ebd86', '#5c9c6b'][idx], 0.72), sy=0.85, segs=10, rings=8)

# Back wall acoustic vertical light-oak wood slats (behind maker desks: x: -0.95 .. +2.55)
for i in range(21):
    sx = -0.90 + i * 0.165
    add_box(f'slat_{i}', 0.065, 2.72, 0.048, sx, 1.50, -3.665, m_slat, bevel=0.008, segs=1)
# Floating oak display shelf above slats
add_box('wall_shelf', 2.85, 0.05, 0.24, 0.78, 2.52, -3.56, m_oak, bevel=0.008)
for bi in range(8):
    bh = 0.22 + (bi % 3) * 0.045
    add_box(f'ws_bk_{bi}', 0.042, bh, 0.16, -0.35 + bi * 0.05, 2.545 + bh * 0.5, -3.57, m_book_cols[bi % len(m_book_cols)], bevel=0.004)
add_cyl('ws_vase', 0.045, 0.065, 0.18, 0.65, 2.635, -3.56, m_pot_cream, segs=14)
add_cyl('ws_pot', 0.065, 0.08, 0.13, 1.82, 2.61, -3.56, m_pot_terra, segs=14)
add_sphere('ws_leaf', 0.11, 1.82, 2.72, -3.56, make_mat('leaf_mini', '#60a36a', 0.7), sy=0.75)

# Overhead cutaway timber accent rail along top of back wall (open roof for clean view!)
add_box('beam_back', 9.4, 0.12, 0.16, 0.0, 3.32, -3.40, m_oak, bevel=0.01)
for bx in [-2.6, 0.65, 3.15]:
    add_box(f'beam_c_{bx:.1f}', 0.12, 0.12, 1.45, bx, 3.32, -2.75, m_oak, bevel=0.01)

# 3 Framed modern gallery art prints (on back wall & left-front wall!)
def add_frame(name, w, h, x, y, z, ry, kind):
    am = make_art_mat(name + '_art', kind)
    # Frame backing + brass bezel
    add_box(name + '_fr', w + 0.07, h + 0.07, 0.036, x, y, z, m_oak, ry=ry, bevel=0.006)
    fx, fz = rot2(x, z, ry, 0.0, 0.021)
    add_box(name + '_cnv', w, h, 0.006, fx, y, fz, am, ry=ry)

add_frame('art_1', 0.56, 0.74, -4.57, 1.98, 2.95, math.pi * 0.5, 0)
add_frame('art_2', 0.52, 0.68, -4.57, 2.02, -2.25, math.pi * 0.5, 1)
add_frame('art_3', 0.54, 0.68, 3.85, 2.02, -3.66, 0.0, 2)

# ==================== 3. PANTRY CORNER (Mục 3b — Tán dóc uống nước!) ====================
# Sage tile backsplash
add_box('pantry_tile', 2.35, 1.25, 0.025, -3.32, 1.54, -3.68, m_tile_sage)
# Under-shelf warm LED strip + floating oak cup shelf
add_box('pantry_shelf', 2.1, 0.045, 0.24, -3.32, 1.98, -3.56, m_oak, bevel=0.008)
add_box('pantry_led_bar', 1.95, 0.018, 0.03, -3.32, 1.95, -3.62, m_strip_led)
for mi in range(5):
    add_cyl(f'pmug_{mi}', 0.038, 0.042, 0.085, -4.05 + mi * 0.16, 2.045, -3.55, m_book_cols[mi], segs=12, bevel=0.004)
for ji in range(3):
    add_cyl(f'pjar_{ji}', 0.055, 0.055, 0.16, -2.95 + ji * 0.17, 2.08, -3.55, m_pot_cream, segs=14, bevel=0.006)
    add_cyl(f'pjar_lid_{ji}', 0.058, 0.058, 0.025, -2.95 + ji * 0.17, 2.17, -3.55, m_oak, segs=14)

# Pantry lower oak ribbed cabinet + terrazzo countertop
add_box('pantry_cab', 2.15, 0.86, 0.66, -3.35, 0.43, -3.32, m_oak, bevel=0.015, segs=2)
for ri in range(13):
    add_box(f'pcab_rib_{ri}', 0.04, 0.72, 0.02, -4.25 + ri * 0.15, 0.45, -2.98, m_slat, bevel=0.004)
add_box('pantry_top', 2.24, 0.055, 0.74, -3.35, 0.89, -3.30, m_terrazzo, bevel=0.012, segs=2)
# Retro glossy coral-red espresso machine
add_box('esp_body', 0.46, 0.38, 0.34, -3.72, 1.11, -3.32, m_espresso, bevel=0.022, segs=2)
add_box('esp_tray', 0.42, 0.04, 0.18, -3.72, 0.94, -3.14, m_alum, bevel=0.006)
add_cyl('esp_dial', 0.042, 0.042, 0.02, -3.72, 1.21, -3.14, m_ivory, segs=14, rx=math.pi * 0.5)
add_cyl('esp_cup', 0.032, 0.036, 0.068, -3.72, 0.995, -3.14, m_ivory, segs=12)
# Pastry wooden board + croissants
add_cyl('pastry_board', 0.19, 0.19, 0.02, -2.92, 0.928, -3.26, m_oak, segs=20, bevel=0.005)
add_sphere('croissant', 0.075, -2.92, 0.98, -3.26, make_mat('pastry', '#d99038', 0.62), sx=1.4, sy=0.65, sz=0.9)
# Coffee cups waiting on counter
for ci, cx in enumerate([-2.55, -2.42]):
    add_cyl(f'ccup_{ci}', 0.035, 0.04, 0.08, cx, 0.96, -3.22, [m_bep_pink, m_lamp_vit][ci], segs=12)

# Sleek Water Dispenser (bình nước uống nóng/lạnh right next to pantry!)
add_box('wd_body', 0.38, 0.96, 0.38, -4.18, 0.48, -2.42, m_ivory, bevel=0.02, segs=2)
add_box('wd_recess', 0.06, 0.24, 0.24, -4.00, 0.72, -2.42, m_dark)
add_box('wd_tap_r', 0.04, 0.03, 0.03, -3.98, 0.79, -2.47, m_espresso)
add_box('wd_tap_b', 0.04, 0.03, 0.03, -3.98, 0.79, -2.37, m_lamp_u)
add_cyl('wd_jug', 0.145, 0.145, 0.40, -4.18, 1.18, -2.42, m_water_jug, segs=18, bevel=0.04)

# ==================== 4. TALL SCANDINAVIAN BOOKSHELF (x = -1.68, z = -3.38) ====================
bsx, bsz = -1.68, -3.38
add_box('bs_back', 0.96, 2.08, 0.03, bsx, 1.08, bsz - 0.18, m_oak)
for sx in [-0.46, 0.46]:
    add_box(f'bs_side_{sx:.1f}', 0.04, 2.12, 0.38, bsx + sx, 1.06, bsz, m_oak, bevel=0.006)
for sy in [0.12, 0.60, 1.08, 1.56, 2.08]:
    add_box(f'bs_sh_{sy:.1f}', 0.92, 0.035, 0.36, bsx, sy, bsz, m_oak, bevel=0.005)
# Wicker baskets on bottom shelf
for bx in [-0.22, 0.22]:
    add_box(f'bs_bask_{bx:.1f}', 0.36, 0.28, 0.30, bsx + bx, 0.28, bsz + 0.01, m_wicker, bevel=0.02, segs=2)
# Colorful books packed on shelves 2, 3, 4
for si, sy in enumerate([0.62, 1.10, 1.58]):
    cx = bsx - 0.38
    for bi in range(9):
        if si == 1 and bi in (5, 6):
            cx += 0.085
            continue
        bw = 0.038 + (bi % 3) * 0.012
        bh = 0.24 + ((bi * 5 + si * 3) % 5) * 0.028
        tilt = 0.22 if (si == 1 and bi == 4) else 0.0
        add_box(f'bk_{si}_{bi}', bw, bh, 0.21, cx + bw * 0.5, sy + bh * 0.5, bsz + 0.01, m_book_cols[(bi + si * 3) % len(m_book_cols)], bevel=0.004)
        if tilt:
            static_objs[-1].rotation_euler.y = tilt
        cx += bw + 0.007
# Mini gold trophy & top potted plant on bookshelf
add_cyl('bs_troph', 0.035, 0.06, 0.18, bsx + 0.12, 1.21, bsz, m_brass, segs=12)
add_cyl('bs_top_pot', 0.10, 0.12, 0.18, bsx + 0.18, 2.19, bsz, m_pot_sage, segs=16, bevel=0.01)
add_sphere('bs_top_pl', 0.18, bsx + 0.18, 2.34, bsz, make_mat('leaf_bs', '#5ca167', 0.72), sx=1.2, sy=0.75)

# ==================== 5. SCULPTED ERGONOMIC CHAIR BUILDER ====================
def add_office_chair(prefix, x, z, ry, mat_fabric):
    def p(lx, ly, lz):
        px, pz = rot2(x, z, ry, lx, lz)
        return px, ly, pz
    # Contoured rounded seat cushion (top surface at y = 0.44m!)
    cx, cy, cz = p(0, 0.405, 0)
    add_pill_slab(prefix + '_seat', 0.50, 0.072, 0.48, cx, cy, cz, mat_fabric, ry=ry, corner_r=0.14, bevel=0.022, segs=6)
    # Soft curved backrest (at local z = -0.24, leaves plenty of leg/skirt space!)
    bx, by, bz = p(0, 0.72, -0.24)
    add_box(prefix + '_back', 0.46, 0.46, 0.065, bx, by, bz, mat_fabric, ry=ry, rx=-0.10, bevel=0.026, segs=2)
    # Back support spine
    sx, sy, sz = p(0, 0.52, -0.23)
    add_box(prefix + '_spine', 0.08, 0.22, 0.035, sx, sy, sz, m_dark, ry=ry, bevel=0.008)
    # Slim rounded armrests
    for s in [-1, 1]:
        ax, ay, az = p(s * 0.27, 0.57, -0.04)
        add_box(prefix + f'_arm_{s}', 0.042, 0.028, 0.28, ax, ay, az, m_dark, ry=ry, bevel=0.01)
        px2, py2, pz2 = p(s * 0.27, 0.485, -0.06)
        add_cyl(prefix + f'_ap_{s}', 0.015, 0.015, 0.16, px2, py2, pz2, m_alum, segs=8)
    # Central chrome lift cylinder + 5-star caster base
    px, py, pz = p(0, 0.22, 0)
    add_cyl(prefix + '_stem', 0.028, 0.026, 0.34, px, py, pz, m_alum, segs=12)
    for i in range(5):
        a = ry + (i / 5.0) * math.tau
        lx, lz = x + math.sin(a) * 0.14, z + math.cos(a) * 0.14
        add_box(prefix + f'_leg_{i}', 0.034, 0.028, 0.28, lx, 0.06, lz, m_dark, ry=a, bevel=0.008)
        wx2, wz2 = x + math.sin(a) * 0.26, z + math.cos(a) * 0.26
        add_cyl(prefix + f'_wh_{i}', 0.026, 0.026, 0.024, wx2, 0.026, wz2, m_dark, segs=10, rz=math.pi * 0.5)

# ==================== 6. HERO WORKSTATIONS (2 Maker Desks + Bẹp's Coordinator Hub) ====================
def add_maker_desk(prefix, x, z, ry, mat_chair, mat_lamp, accent_hex):
    w, d, ty = 1.58, 0.78, 0.74
    m_acc = make_mat(prefix + '_acc', accent_hex, 0.42, ao_dist=0.2, ao_fac=0.25)
    # Rounded light oak tabletop (underside y = 0.714 -> generous knee room above seat y=0.44!)
    add_pill_slab(prefix + '_top', w, 0.052, d, x, ty - 0.026, z, m_oak, ry=ry, corner_r=0.08, bevel=0.012, segs=5)
    # Tapered splayed Scandinavian legs + side stretchers
    for s in [-1, 1]:
        for fz in [-0.28, 0.28]:
            lx, lz = rot2(x, z, ry, s * (w * 0.5 - 0.13), fz)
            leg = add_cyl(prefix + f'_l_{s}_{fz:.1f}', 0.019, 0.027, 0.715, lx, 0.357, lz, m_dark, segs=10)
            leg.rotation_euler.y = -s * 0.05
        sx, sz = rot2(x, z, ry, s * (w * 0.5 - 0.13), 0)
        add_box(prefix + f'_st_{s}', 0.03, 0.03, 0.56, sx, 0.18, sz, m_dark, ry=ry, bevel=0.006)
    # Modesty cable bar
    bx, bz = rot2(x, z, ry, 0, 0.24)
    add_box(prefix + '_bar', w - 0.26, 0.06, 0.03, bx, 0.62, bz, m_dark, ry=ry)
    # Desk mat + wireless keyboard + mouse (positioned so seated hands land RIGHT ON KEYBOARD!)
    def lp(lx, ly, lz):
        px, pz = rot2(x, z, ry, lx, lz)
        return px, ly, pz
    mx, my, mz = lp(-0.02, ty + 0.005, -0.14)
    add_pill_slab(prefix + '_mat', 0.68, 0.009, 0.30, mx, my, mz, m_mat_pad, ry=ry, corner_r=0.04, bevel=0.002, segs=3)
    kx, ky, kz = lp(-0.06, ty + 0.016, -0.15)
    add_box(prefix + '_kb', 0.36, 0.015, 0.125, kx, ky, kz, m_key, ry=ry, bevel=0.004)
    msx, msy, msz = lp(0.21, ty + 0.018, -0.15)
    add_sphere(prefix + '_ms', 0.032, msx, msy, msz, m_key, sx=0.95, sy=0.55, sz=1.45, segs=10, rings=8)
    # Right-offset low slim monitor bezel & stand (keeps face 100% open!)
    mon_lx, mon_lz, mon_ry = 0.40, 0.19, ry + 0.34
    mnx, mny, mnz = lp(mon_lx, ty + 0.20, mon_lz)
    add_box(prefix + '_mon', 0.58, 0.33, 0.028, mnx, mny, mnz, m_dark, ry=mon_ry, bevel=0.008)
    stx, sty, stz = lp(mon_lx, ty + 0.10, mon_lz)
    add_box(prefix + '_mst', 0.04, 0.18, 0.032, stx, sty, stz, m_alum, ry=mon_ry, bevel=0.005)
    bsx2, bsy2, bsz2 = lp(mon_lx, ty + 0.01, mon_lz)
    add_pill_slab(prefix + '_mbs', 0.19, 0.014, 0.14, bsx2, bsy2, bsz2, m_alum, ry=mon_ry, corner_r=0.03, bevel=0.003, segs=3)
    # Cute dome task lamp on left corner
    lx, ly, lz = lp(-0.58, ty, 0.18)
    add_cyl(prefix + '_lb', 0.075, 0.08, 0.022, lx, ly + 0.011, lz, m_brass, segs=16, bevel=0.004)
    add_cyl(prefix + '_ls', 0.011, 0.011, 0.30, lx, ly + 0.16, lz, m_brass, segs=8)
    add_cyl(prefix + '_ld', 0.115, 0.045, 0.11, lx, ly + 0.32, lz, mat_lamp, segs=18, bevel=0.01)
    add_sphere(prefix + '_lbulb', 0.032, lx, ly + 0.265, lz, m_bulb, segs=8, rings=6)
    # Ceramic coffee mug (Three.js spawns rising steam wisps above this exact spot!)
    cgx, cgy, cgz = lp(-0.46, ty + 0.048, -0.08)
    add_cyl(prefix + '_mug', 0.038, 0.043, 0.092, cgx, cgy, cgz, m_acc, segs=14, bevel=0.005)
    # Spiral notebook + pen cup
    nbx, nby, nbz = lp(-0.34, ty + 0.012, 0.16)
    add_box(prefix + '_nb', 0.18, 0.018, 0.23, nbx, nby, nbz, m_ivory, ry=ry - 0.14, bevel=0.003)
    pcx, pcy, pcz = lp(-0.18, ty + 0.048, 0.23)
    add_cyl(prefix + '_pc', 0.034, 0.036, 0.095, pcx, pcy, pcz, m_pot_cream, segs=12)
    # Chair placed at local (0, -0.60)
    chx, chz = rot2(x, z, ry, 0.0, -0.60)
    add_office_chair(prefix + '_ch', chx, chz, ry, mat_chair)

# Maker 1: Ú (-0.35, -1.65) | Maker 2: Vịt Búp (+1.75, -1.65)
add_maker_desk('u', -0.35, -1.65, 0.0, m_chair_u, m_lamp_u, '#60a5fa')
add_maker_desk('vit', 1.75, -1.65, 0.0, m_chair_vit, m_lamp_vit, '#facc15')

# Coordinator Desk: Chị Bẹp (-0.55, +1.45, ry = 0.06) — rounded capsule desk with fluted blush front!
bx, bz, bry, bw, bd, bty = -0.55, 1.45, 0.06, 2.28, 0.88, 0.74
add_pill_slab('bep_top', bw, 0.056, bd, bx, bty - 0.028, bz, m_ivory, ry=bry, corner_r=0.28, bevel=0.014, segs=8)
add_pill_slab('bep_rim', bw + 0.024, 0.022, bd + 0.024, bx, bty - 0.058, bz, m_brass, ry=bry, corner_r=0.29, bevel=0.005, segs=8)
# Fluted blush-rose curved front modesty panel (17 rounded ribs!)
for ri in range(17):
    rlx = (ri - 8) * 0.105
    px, pz = rot2(bx, bz, bry, rlx, bd * 0.5 - 0.07)
    add_cyl(f'bep_rib_{ri}', 0.046, 0.046, 0.61, px, 0.365, pz, m_bep_pink, segs=10)
px, pz = rot2(bx, bz, bry, 0, bd * 0.5 - 0.095)
add_box('bep_panel', 1.76, 0.61, 0.04, px, 0.365, pz, m_bep_pink, ry=bry)
for s in [-1, 1]:
    for fz in [-0.26, 0.24]:
        lx, lz = rot2(bx, bz, bry, s * 0.92, fz)
        add_cyl(f'bep_leg_{s}_{fz:.1f}', 0.022, 0.032, 0.69, lx, 0.345, lz, m_oak, segs=12)
        add_cyl(f'bep_foot_{s}_{fz:.1f}', 0.025, 0.023, 0.09, lx, 0.045, lz, m_brass, segs=12)

def bp(lx, ly, lz):
    px, pz = rot2(bx, bz, bry, lx, lz)
    return px, ly, pz

# Desk mat, keyboard, mouse, dual angled low-profile monitors (wide open center for Bẹp's face!)
add_pill_slab('bep_mat', 0.76, 0.009, 0.32, *bp(0.0, bty + 0.005, -0.16), m_mat_pad, ry=bry, corner_r=0.05, bevel=0.002, segs=4)
add_box('bep_kb', 0.38, 0.015, 0.125, *bp(-0.04, bty + 0.016, -0.17), m_key, ry=bry, bevel=0.004)
add_sphere('bep_ms', 0.032, *bp(0.24, bty + 0.018, -0.17), m_key, sx=0.95, sy=0.55, sz=1.45, segs=10, rings=8)
for s in [-1, 1]:
    mry = bry + s * 0.38
    add_box(f'bep_mon_{s}', 0.54, 0.30, 0.028, *bp(s * 0.66, bty + 0.19, 0.18), m_dark, ry=mry, bevel=0.008)
    add_box(f'bep_mst_{s}', 0.038, 0.17, 0.03, *bp(s * 0.66, bty + 0.095, 0.18), m_brass, ry=mry, bevel=0.004)
    add_pill_slab(f'bep_mbs_{s}', 0.18, 0.014, 0.13, *bp(s * 0.66, bty + 0.009, 0.18), m_brass, ry=mry, corner_r=0.03, bevel=0.003, segs=3)
# Pink dome brass lamp + coffee mug + cute ceramic flower vase on Bẹp's desk
lx, ly, lz = bp(-0.88, bty, 0.06)
add_cyl('bep_lb', 0.08, 0.085, 0.024, lx, ly + 0.012, lz, m_brass, segs=16)
add_cyl('bep_ls', 0.012, 0.012, 0.31, lx, ly + 0.165, lz, m_brass, segs=8)
add_cyl('bep_ld', 0.12, 0.048, 0.11, lx, ly + 0.33, lz, m_lamp_bep, segs=18, bevel=0.01)
add_sphere('bep_lbulb', 0.034, lx, ly + 0.275, lz, m_bulb, segs=8, rings=6)
add_cyl('bep_mug', 0.039, 0.044, 0.094, *bp(-0.48, bty + 0.048, -0.06), m_bep_pink, segs=14, bevel=0.005)
add_cyl('bep_vase', 0.042, 0.056, 0.14, *bp(0.86, bty + 0.072, -0.02), m_pot_cream, segs=14, bevel=0.008)
add_sphere('bep_flw', 0.07, *bp(0.86, bty + 0.175, -0.02), m_bep_pink, sy=0.75, segs=10, rings=8)
add_box('bep_nb', 0.19, 0.02, 0.24, *bp(0.36, bty + 0.012, -0.02), m_book_cols[3], ry=bry + 0.18, bevel=0.004)
# Bẹp's rose velvet ergonomic chair
bchx, bchz = rot2(bx, bz, bry, 0.0, -0.62)
add_office_chair('bep_ch', bchx, bchz, bry, m_chair_rose)

# Planning Whiteboard Easel right beside Bẹp (x = +1.78, z = +1.42, ry = -0.44)
wbx, wbz, wbry = 1.78, 1.42, -0.44
for s in [-1, 1]:
    px, pz = rot2(wbx, wbz, wbry, s * 0.88, 0)
    add_cyl(f'wb_p_{s}', 0.022, 0.022, 1.92, px, 0.96, pz, m_oak, segs=10)
    add_pill_slab(f'wb_f_{s}', 0.08, 0.04, 0.46, px, 0.02, pz, m_dark, ry=wbry, corner_r=0.03, bevel=0.006, segs=3)
add_box('wb_frame', 1.88, 1.12, 0.065, wbx, 1.44, wbz, m_oak, ry=wbry, bevel=0.014, segs=2)
wtx, wtz = rot2(wbx, wbz, wbry, 0, 0.06)
add_box('wb_tray', 1.2, 0.03, 0.09, wtx, 0.90, wtz, m_alum, ry=wbry, bevel=0.004)

# ==================== 7. PARTIAL GLASS QA ROOM FRAME (Right corner: x >= 3.12) ====================
# Aluminum frame baked in Blender; crisp transparent glass panes + glowing green/red LED strip live in Three.js!
add_box('qa_f_bot1', 0.075, 0.07, 2.35, 3.12, 0.035, -2.52, m_alum, bevel=0.006)
add_box('qa_f_top1', 0.075, 0.07, 3.55, 3.12, 2.42, -1.92, m_alum, bevel=0.006)
add_box('qa_post_b', 0.075, 2.45, 0.075, 3.12, 1.225, -3.66, m_alum, bevel=0.006)
add_box('qa_post_m', 0.075, 2.45, 0.075, 3.12, 1.225, -1.35, m_alum, bevel=0.006)
add_box('qa_post_f', 0.075, 2.45, 0.075, 3.12, 1.225, -0.15, m_alum, bevel=0.006)
add_box('qa_f_bot2', 1.56, 0.07, 0.075, 3.90, 0.035, -0.15, m_alum, bevel=0.006)
add_box('qa_f_top2', 1.56, 0.07, 0.075, 3.90, 2.42, -0.15, m_alum, bevel=0.006)
# QA Inspection cabinet inside glass room
add_box('qa_cab', 1.05, 0.88, 0.44, 3.95, 0.44, -3.36, m_qa_white, bevel=0.015, segs=2)
add_box('qa_cab_top', 1.10, 0.045, 0.48, 3.95, 0.90, -3.36, m_oak, bevel=0.008)
for qi in range(4):
    add_box(f'qa_bind_{qi}', 0.065, 0.28, 0.22, 3.60 + qi * 0.09, 1.06, -3.36, m_book_cols[(qi + 1) % 6], bevel=0.005)
add_cyl('qa_lamp_b', 0.07, 0.07, 0.02, 4.22, 0.93, -3.36, m_brass, segs=12)
add_cyl('qa_lamp_s', 0.012, 0.012, 0.28, 4.22, 1.08, -3.36, m_brass, segs=8)
add_cyl('qa_lamp_d', 0.11, 0.05, 0.11, 4.22, 1.24, -3.36, m_shade_cream, segs=14)

# ==================== 8. BAKED PLANTERS + LEAF SHADOW BLOCKERS (for lush dappled floor shadows!) ====================
# Foliage GLBs (Poly Haven CC0) sit directly inside these exact pot coordinates in Three.js and sway gently!
PLANTERS = [
    ('pl_fl', -4.02, 2.95, 0.24, 0.42, m_pot_terra, 0.58),
    ('pl_bl', -1.02, -3.28, 0.19, 0.34, m_pot_cream, 0.46),
    ('pl_br', 2.74, -3.26, 0.21, 0.38, m_pot_sage, 0.50),
    ('pl_fr', 3.95, 2.55, 0.23, 0.40, m_pot_terra, 0.54),
    ('pl_qa', 4.18, -0.78, 0.18, 0.32, m_pot_cream, 0.42),
]
for nm, px, pz, pr, ph, pm, canopy_r in PLANTERS:
    add_cyl(nm + '_pot', pr * 0.78, pr, ph, px, ph * 0.5, pz, pm, segs=18, bevel=0.015)
    add_cyl(nm + '_soil', pr * 0.92, pr * 0.92, 0.03, px, ph - 0.02, pz, m_soil, segs=14)
    # Invisible-to-export shadow blocker canopy so Cycles casts realistic dappled plant shadows onto floor & walls!
    for li in range(5):
        a = (li / 5.0) * math.tau
        ox, oz = math.cos(a) * canopy_r * 0.38, math.sin(a) * canopy_r * 0.38
        add_sphere(nm + f'_blk_{li}', canopy_r * 0.42, px + ox, ph + 0.42 + (li % 2) * 0.18, pz + oz, m_blocker, sy=0.55, segs=8, rings=6, col=col_blockers)

# ==================== 9. 3 SCULPTED WARM PENDANT LAMPS ====================
add_pendant_dome('pnd_bep', -0.55, 2.74, 1.45, m_shade_cream, m_brass, m_bulb)
add_pendant_dome('pnd_mk', 0.70, 2.78, -1.65, m_shade_cream, m_brass, m_bulb)
add_pendant_dome('pnd_pan', -3.25, 2.72, -2.95, m_shade_cream, m_brass, m_bulb)

# ==================== 10. JOIN STATIC MESH + GENERATE CLEAN UVMap_Bake ====================
bpy.ops.object.select_all(action='DESELECT')
for o in static_objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = static_objs[0]
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bpy.ops.object.join()
room = bpy.context.active_object
room.name = 'room_baked'

# Keep existing UVArt for procedural art posters, create dedicated non-overlapping UVMap_Bake!
uv_bake = room.data.uv_layers.new(name='UVMap_Bake')
uv_bake.active = True
uv_bake.active_render = True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0045, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')

# Make sure art poster ShaderNodeTexImage still samples 'UVArt' during bake!
for mat in room.data.materials:
    if not mat or not mat.use_nodes:
        continue
    if mat.name.endswith('_art'):
        nt = mat.node_tree
        uvn = nt.nodes.new('ShaderNodeUVMap')
        uvn.uv_map = 'UVArt'
        for n in nt.nodes:
            if n.type == 'TEX_IMAGE':
                nt.links.new(uvn.outputs['UV'], n.inputs['Vector'])

print(f'Joined room_baked: {len(room.data.vertices)} verts, {len(room.data.polygons)} polys, {len(room.data.materials)} mats')

# ==================== 11. DAY & NIGHT CYCLES LIGHTING RIGS ====================
def add_light(name, ltype, energy, color, loc, target=None, size=1.0, size_y=None, angle=0.08, spot_size=1.2, spot_blend=0.5, col=col_lights_day):
    ld = bpy.data.lights.new(name=name, type=ltype)
    ld.energy = energy
    ld.color = hex_lin(color)[:3]
    if ltype == 'SUN':
        ld.angle = angle
    elif ltype == 'AREA':
        ld.shape = 'RECTANGLE' if size_y else 'DISK'
        ld.size = size
        if size_y:
            ld.size_y = size_y
    elif ltype == 'SPOT':
        ld.spot_size = spot_size
        ld.spot_blend = spot_blend
        ld.shadow_soft_size = size
    elif ltype == 'POINT':
        ld.shadow_soft_size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = to_b(*loc)
    if target:
        direction = Vector(to_b(*target)) - lo.location
        lo.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    col.objects.link(lo)
    return lo

# --- DAY RIG: Golden diagonal sunlight streaming through the left mullioned window! ---
add_light('day_sun', 'SUN', 6.8, '#ffe2ad', (-10.0, 5.6, -0.8), (0.8, 0.0, 0.65), angle=math.radians(3.8), col=col_lights_day)
# Soft warm sky portal pushing creamy GI bounce through the window opening
add_light('day_win_portal', 'AREA', 165.0, '#fff5e0', (-4.32, 1.78, 0.40), (1.0, 0.9, 0.5), size=3.3, size_y=2.2, col=col_lights_day)
# Gentle cool-sky overhead cutaway bounce so shadows stay luminous & crisp (never muddy black!)
add_light('day_sky_fill', 'AREA', 145.0, '#d8ecff', (2.2, 6.2, 2.5), (-0.4, 0.5, -0.3), size=8.0, size_y=6.5, col=col_lights_day)
# Subtle warm front-right bounce
add_light('day_warm_fill', 'AREA', 60.0, '#ffefd8', (4.8, 3.8, 5.2), (-0.5, 0.8, 0.2), size=5.5, col=col_lights_day)

# --- NIGHT RIG: Cozy warm golden pendant cones + desk lamps + cool cyan monitor screen bounce! ---
add_light('night_moon', 'SUN', 0.42, '#6d94e8', (-9.5, 6.5, -1.2), (0.6, 0.0, 0.5), angle=math.radians(10.0), col=col_lights_night)
add_light('night_win_glow', 'AREA', 24.0, '#5a7cd4', (-4.32, 1.78, 0.40), (1.0, 0.8, 0.5), size=3.2, size_y=2.1, col=col_lights_night)
# 3 warm golden pendant spotlights creating intimate Bruno-Simon pools on the desks & pantry!
add_light('night_pnd_bep', 'SPOT', 185.0, '#ffb963', (-0.55, 2.66, 1.45), (-0.55, 0.0, 1.45), size=0.22, spot_size=math.radians(108), spot_blend=0.68, col=col_lights_night)
add_light('night_pnd_mk', 'SPOT', 210.0, '#ffc273', (0.70, 2.70, -1.65), (0.70, 0.0, -1.65), size=0.24, spot_size=math.radians(114), spot_blend=0.70, col=col_lights_night)
add_light('night_pnd_pan', 'SPOT', 145.0, '#ffb45c', (-3.25, 2.64, -2.95), (-3.25, 0.0, -2.75), size=0.20, spot_size=math.radians(105), spot_blend=0.68, col=col_lights_night)
# Warm desk task lamps (local amber glow on tabletops!)
add_light('night_dl_bep', 'POINT', 22.0, '#ffbb66', (-1.42, 0.98, 1.52), size=0.09, col=col_lights_night)
add_light('night_dl_u', 'POINT', 18.0, '#ffbe6e', (-0.93, 0.98, -1.47), size=0.09, col=col_lights_night)
add_light('night_dl_vit', 'POINT', 18.0, '#ffbe6e', (1.17, 0.98, -1.47), size=0.09, col=col_lights_night)
# Under-shelf pantry golden glow + QA subtle emerald ambient
add_light('night_pan_led', 'AREA', 26.0, '#ffc46e', (-3.32, 1.90, -3.48), (-3.32, 0.85, -3.28), size=1.8, size_y=0.18, col=col_lights_night)
add_light('night_qa_glow', 'AREA', 28.0, '#5ef2c8', (3.85, 2.25, -1.85), (3.85, 0.4, -1.85), size=1.1, size_y=2.2, col=col_lights_night)
# Cool cyan/pink monitor screen bounce onto keyboards & desk mats!
add_light('night_scr_u', 'AREA', 12.0, '#60c8ff', (0.04, 0.94, -1.49), (-0.35, 0.74, -2.1), size=0.52, size_y=0.28, col=col_lights_night)
add_light('night_scr_vit', 'AREA', 12.0, '#ffe078', (2.14, 0.94, -1.49), (1.75, 0.74, -2.1), size=0.52, size_y=0.28, col=col_lights_night)
add_light('night_scr_bep1', 'AREA', 10.0, '#ff85c0', (-1.18, 0.93, 1.56), (-0.55, 0.74, 0.95), size=0.48, size_y=0.26, col=col_lights_night)
add_light('night_scr_bep2', 'AREA', 10.0, '#70c8ff', (0.08, 0.93, 1.64), (-0.55, 0.74, 0.95), size=0.48, size_y=0.26, col=col_lights_night)

# World background shader
world = bpy.data.worlds.new('VP3DWorld')
scene.world = world
world.use_nodes = True
w_bg = world.node_tree.nodes['Background']

def bake_pass(tag, is_night):
    col_lights_day.hide_render = is_night
    col_lights_night.hide_render = not is_night
    w_bg.inputs['Color'].default_value = hex_lin('#0e152e' if is_night else '#dceeff')
    w_bg.inputs['Strength'].default_value = 0.24 if is_night else 0.55
    scene.view_settings.exposure = 0.12 if is_night else -0.08

    # Update emissive strengths on bulbs/shades/LED strip
    for mat in room.data.materials:
        if not mat or not mat.use_nodes:
            continue
        if 'emit_day' in mat:
            bsdf = mat.node_tree.nodes.get('Principled BSDF')
            if bsdf:
                bsdf.inputs['Emission Strength'].default_value = mat['emit_night'] if is_night else mat['emit_day']

    img_name = f'bake_{tag}'
    img = bpy.data.images.new(img_name, width=BAKE_RES, height=BAKE_RES, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Linear'
    # Attach an active unconnected Image Texture node pointing to `img` in every material slot!
    temp_nodes = []
    for mat in room.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = img
        for n in nt.nodes:
            n.select = False
        tn.select = True
        nt.nodes.active = tn
        temp_nodes.append((nt, tn))

    bpy.ops.object.select_all(action='DESELECT')
    room.select_set(True)
    bpy.context.view_layer.objects.active = room
    print(f'Baking {tag} ({BAKE_RES}x{BAKE_RES}, {SAMPLES} adaptive samples + OIDN)...', flush=True)
    # Also render a quick 640x400 Cycles reference check? (skipped for speed; direct Three.js verify next)
    bpy.ops.object.bake(
        type='COMBINED',
        pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY', 'EMIT'},
        margin=12,
        margin_type='EXTEND',
        use_clear=True,
        save_mode='INTERNAL',
    )
    # Apply Filmic tone-mapping & gamma via Blender save_render, with float HDR input
    out_png = os.path.join(OUT_DIR, f'bake_{tag}.png')
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    img.save_render(out_png, scene=scene)
    print(f'Saved {out_png} ({os.path.getsize(out_png) // 1024} KB)', flush=True)
    for nt, tn in temp_nodes:
        nt.nodes.remove(tn)
    bpy.data.images.remove(img)

bake_pass('day', False)
bake_pass('night', True)

# ==================== 12. EXPORT CLEAN SINGLE-MATERIAL GLB (1 DRAW CALL!) ====================
# Remove UVArt so exported GLB has ONLY UVMap_Bake as TEXCOORD_0, and 1 clean unified material slot!
uv_art = room.data.uv_layers.get('UVArt')
if uv_art:
    room.data.uv_layers.remove(uv_art)
room.data.materials.clear()
uni = bpy.data.materials.new('room_baked_mat')
uni.use_nodes = True
room.data.materials.append(uni)

bpy.ops.object.select_all(action='DESELECT')
room.select_set(True)
bpy.context.view_layer.objects.active = room
out_glb = os.path.join(OUT_DIR, 'room_baked.glb')
bpy.ops.export_scene.gltf(
    filepath=out_glb,
    export_format='GLB',
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='PLACEHOLDER',
    export_cameras=False,
    export_lights=False,
)
print(f'Exported {out_glb} ({os.path.getsize(out_glb) // 1024} KB) — DONE!', flush=True)
