"""
Blender 3.6 LTS headless builder & Cycles lightmap baker for van-phong-3d (M1 Full Vibrant Office).
Builds ALL 9 canonical zones (D3 §4) + ALL §3b life zones (pantry, ping-pong, sofa/game/chess,
fitness yoga/bike/dumbbells, nap daybed, teak balcony w/ flower boxes) inside 12.4m x 8.8m slab.

Outputs (post-processed into Meshopt GLB + WebP by optimize-m1.mjs):
  - room_baked.glb   (single merged static primitive = 1 draw call!)
  - bake_day.png     (Cycles warm golden sunlit day + OIDN, Filmic Medium High Contrast)
  - bake_night.png   (Cycles cozy warm fairy lights + 5 colorful pendant pools + cyan bounce + OIDN)

CLI: blender --background --python bake_m1_office.py -- <OUT_DIR> <TEX_DIR> [RES=1536] [SAMPLES=30]
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler

argv = sys.argv
OUT_DIR = argv[argv.index('--') + 1] if '--' in argv else os.path.abspath('tmp/m1_out')
TEX_DIR = argv[argv.index('--') + 2] if ('--' in argv and len(argv) > argv.index('--') + 2) else ''
BAKE_RES = int(argv[argv.index('--') + 3]) if ('--' in argv and len(argv) > argv.index('--') + 3) else 1536
SAMPLES = int(argv[argv.index('--') + 4]) if ('--' in argv and len(argv) > argv.index('--') + 4) else 30
os.makedirs(OUT_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.04
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 1
scene.cycles.transmission_bounces = 1
scene.cycles.transparent_max_bounces = 2
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.cycles.sample_clamp_direct = 10.0
scene.cycles.sample_clamp_indirect = 4.5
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

def hex_rgb(h):
    h = h.lstrip('#')
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)

def hex_lin(h):
    r, g, b = hex_rgb(h)
    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), 1.0)

mats = {}
def make_mat(name, color_hex, roughness=0.70, metallic=0.0, ao_dist=0.52, ao_fac=0.36,
             wood_tex=None, wood_scale=(1.0, 1.0), wood_sat=0.82, wood_val=1.42,
             emit_day=0.0, emit_night=0.0, emit_col=None):
    if name in mats:
        return mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = max(0.30, roughness) if metallic > 0.6 else roughness
    bsdf.inputs['Metallic'].default_value = min(0.32, metallic) if metallic > 0.6 else metallic
    base_col = hex_lin(color_hex)

    if wood_tex and os.path.exists(wood_tex):
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (wood_scale[0], wood_scale[1], 1.0)
        ti = nt.nodes.new('ShaderNodeTexImage')
        ti.image = bpy.data.images.load(wood_tex, check_existing=True)
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        hsv.inputs['Saturation'].default_value = wood_sat
        hsv.inputs['Value'].default_value = wood_val
        tint = nt.nodes.new('ShaderNodeMix')
        tint.data_type = 'RGBA'
        tint.blend_type = 'MULTIPLY'
        tint.inputs['Factor'].default_value = 0.84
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

    if ao_fac > 0:
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
        ao.samples = 6
        ao.inputs['Distance'].default_value = ao_dist
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.08
        ramp.color_ramp.elements[0].color = (1.0 - ao_fac, 1.0 - ao_fac * 1.04, 1.0 - ao_fac * 1.00, 1.0)
        ramp.color_ramp.elements[1].position = 0.90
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
        bsdf.inputs['Emission'].default_value = hex_lin(emit_col or color_hex)
        bsdf.inputs['Emission Strength'].default_value = emit_day
        m['emit_day'] = float(emit_day)
        m['emit_night'] = float(emit_night)

    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    mats[name] = m
    return m

def make_uv_img_mat(name, w, h, fn, roughness=0.78, ao_fac=0.30):
    """Creates a crisp procedural UVArt-mapped material (posters, patterned rugs, chessboard, ping-pong!)."""
    full = name if name.endswith('_art') else name + '_art'
    img = bpy.data.images.new(full, width=w, height=h, alpha=False)
    px = [0.0] * (w * h * 4)
    for y in range(h):
        v = y / max(1, h - 1)
        row = y * w * 4
        for x in range(w):
            u = x / max(1, w - 1)
            r, g, b = fn(u, v)
            i = row + x * 4
            px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 1.0
    img.pixels.foreach_set(px)
    img.pack()
    m = bpy.data.materials.new(full)
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = roughness
    ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = img
    if ao_fac > 0:
        ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples = 6; ao.inputs['Distance'].default_value = 0.45
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.08
        ramp.color_ramp.elements[0].color = (1.0 - ao_fac, 1.0 - ao_fac * 1.04, 1.0 - ao_fac, 1.0)
        ramp.color_ramp.elements[1].position = 0.90
        ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        nt.links.new(ao.outputs['AO'], ramp.inputs['Fac'])
        nt.links.new(ti.outputs['Color'], mix.inputs[6])
        nt.links.new(ramp.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    else:
        nt.links.new(ti.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    mats[full] = m
    return m

# ==================== PROCEDURAL ART, PATTERNED RUGS, CHESS & PING-PONG ====================
def rug_fn(bg_hex, pat_hex, rim_hex, kind='chevron'):
    bg, pt, rm = hex_rgb(bg_hex), hex_rgb(pat_hex), hex_rgb(rim_hex)
    def f(u, v):
        d = min(u, 1 - u, v, 1 - v)
        if d < 0.045: return rm
        if 0.062 < d < 0.080: return pt
        if kind == 'diamond':
            gx = abs(((u * 6.0) % 1.0) - 0.5)
            gy = abs(((v * 4.0) % 1.0) - 0.5)
            return pt if abs(gx + gy - 0.36) < 0.065 else bg
        if kind == 'chevron':
            z = abs(((u * 8.0) % 1.0) - 0.5)
            return pt if ((v * 6.0 + z * 1.1) % 1.0) < 0.24 else bg
        if kind == 'check':
            return pt if (int(u * 8) + int(v * 6)) % 2 == 0 else bg
        if kind == 'stripe':
            return pt if ((u * 10.0) % 1.0) < 0.28 else bg
        if kind == 'grid':
            return pt if ((u * 8.0) % 1.0) < 0.09 or ((v * 8.0) % 1.0) < 0.09 else bg
        if kind == 'geo':
            if (u - 0.32)**2 + (v - 0.52)**2 < 0.055: return pt
            if abs(u - 0.68) < 0.14 and abs(v - 0.48) < 0.22: return rm
            return pt if ((v * 7.0) % 1.0) < 0.14 else bg
        return bg
    return f

def art_fn(kind):
    if kind == 'bauhaus':
        c_bg, c_r, c_y, c_t, c_d = hex_rgb('#fff3e0'), hex_rgb('#e76f51'), hex_rgb('#f4b942'), hex_rgb('#2a9d8f'), hex_rgb('#264653')
        def f(u, v):
            if v < 0.55 and (u - 0.5)**2 + (v - 0.18)**2 < 0.14: return c_r
            if (u - 0.68)**2 + (v - 0.72)**2 < 0.045: return c_y
            if 0.15 < u < 0.48 and 0.45 < v < 0.85: return c_t
            if 0.18 < u < 0.82 and 0.12 < v < 0.19: return c_d
            return c_bg
        return f
    if kind == 'botanical':
        c_bg, c_g, c_l, c_p = hex_rgb('#fefae0'), hex_rgb('#2d6a4f'), hex_rgb('#52b788'), hex_rgb('#f4a261')
        def f(u, v):
            if (u - 0.52)**2 * 1.4 + (v - 0.54)**2 < 0.11:
                if abs(u - 0.52) < 0.018: return c_bg
                return c_g if math.sin((v * 18) - abs(u - 0.52) * 16) > -0.2 else c_bg
            if (u - 0.30)**2 + (v - 0.28)**2 < 0.04: return c_p
            if (u - 0.72)**2 + (v - 0.32)**2 < 0.025: return c_l
            return c_bg
        return f
    if kind == 'sunset':
        def f(u, v):
            if v < 0.34: return hex_rgb('#1d6f8a') if int(v * 28) % 2 == 0 else hex_rgb('#2a9d8f')
            if (u - 0.5)**2 + (v - 0.48)**2 < 0.052: return hex_rgb('#ffd166')
            if v < 0.56: return hex_rgb('#f4845f')
            if v < 0.78: return hex_rgb('#f7b267')
            return hex_rgb('#ff6b8b')
        return f
    if kind == 'pop':
        def f(u, v):
            if (u - 0.35)**2 + (v - 0.62)**2 < 0.06: return hex_rgb('#ff595e')
            if (u - 0.66)**2 + (v - 0.40)**2 < 0.07: return hex_rgb('#1982c4')
            if (u - 0.50)**2 + (v - 0.24)**2 < 0.03: return hex_rgb('#ffca3a')
            return hex_rgb('#e8f8f5')
        return f
    if kind == 'moon':
        def f(u, v):
            if (u - 0.52)**2 + (v - 0.66)**2 < 0.055 and (u - 0.60)**2 + (v - 0.70)**2 > 0.042:
                return hex_rgb('#ffe066')
            if v < 0.30 + 0.08 * math.sin(u * 8): return hex_rgb('#6d597a')
            if v < 0.42 + 0.06 * math.cos(u * 6): return hex_rgb('#b56576')
            return hex_rgb('#355070')
        return f
    # coffee poster
    def f(u, v):
        if 0.25 < u < 0.75 and 0.20 < v < 0.52: return hex_rgb('#e63946')
        if 0.22 < u < 0.78 and 0.14 < v < 0.21: return hex_rgb('#f1faee')
        if 0.36 < u < 0.64 and 0.58 < v < 0.80 and abs(math.sin(u * 35 + v * 12)) > 0.72: return hex_rgb('#a8dadc')
        return hex_rgb('#fdf0d5')
    return f

def chess_fn(u, v):
    if min(u, 1 - u, v, 1 - v) < 0.08: return hex_rgb('#5c3d28')
    cu = int(((u - 0.08) / 0.84) * 8)
    cv = int(((v - 0.08) / 0.84) * 8)
    return hex_rgb('#fff3dc') if (cu + cv) % 2 == 0 else hex_rgb('#4a3222')

def pingpong_fn(u, v):
    if min(u, 1 - u) < 0.035 or min(v, 1 - v) < 0.024: return hex_rgb('#ffffff')
    if abs(u - 0.5) < 0.014: return hex_rgb('#f8fafc')
    if abs(v - 0.5) < 0.012: return hex_rgb('#bae6fd')
    return hex_rgb('#1d6fe2')

# ==================== GEOMETRY HELPERS ====================
static_objs = []

def add_box(name, x, y, z, w, h, d, mat, ry=0.0, rx=0.0, rz=0.0, bevel=0.014, seg=1, blocker=False, top_uv_art=False, front_uv_art=False):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    if bevel > 0 and not blocker and min(w, h, d) > bevel * 2.5:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, affect='EDGES', clamp_overlap=True)
    if top_uv_art or front_uv_art:
        uv_layer = bm.loops.layers.uv.new('UVArt')
        for f in bm.faces:
            for l in f.loops:
                co = l.vert.co
                if top_uv_art:
                    l[uv_layer].uv = (max(0.0, min(1.0, co.x / max(w, 1e-4) + 0.5)), max(0.0, min(1.0, co.y / max(d, 1e-4) + 0.5)))
                else:
                    l[uv_layer].uv = (max(0.0, min(1.0, co.x / max(w, 1e-4) + 0.5)), max(0.0, min(1.0, co.z / max(h, 1e-4) + 0.5)))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = to_b(x, y, z)
    o.rotation_euler = Euler((rx, -rz, ry), 'XYZ')
    if mat: o.data.materials.append(mat)
    (col_blockers if blocker else col_static).objects.link(o)
    if blocker:
        o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False
    else:
        static_objs.append(o)
    return o

def add_cyl(name, x, y, z, r1, r2, h, mat, segs=12, ry=0.0, rx=0.0, rz=0.0, blocker=False):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = to_b(x, y, z)
    o.rotation_euler = Euler((rx, -rz, ry), 'XYZ')
    if mat: o.data.materials.append(mat)
    (col_blockers if blocker else col_static).objects.link(o)
    if blocker:
        o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False
    else:
        static_objs.append(o)
    return o

def add_ico(name, x, y, z, r, mat, sx=1.0, sy=1.0, sz=1.0, subdiv=1, blocker=False):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = to_b(x, y, z)
    if mat: o.data.materials.append(mat)
    (col_blockers if blocker else col_static).objects.link(o)
    if blocker:
        o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False
    else:
        static_objs.append(o)
    return o

# ==================== VIBRANT WARM MATERIAL PALETTE ====================
tex_parq = os.path.join(TEX_DIR, 'herringbone_parquet_Diffuse.jpg') if TEX_DIR else ''
tex_oak  = os.path.join(TEX_DIR, 'oak_veneer_01_diff_1k.jpg') if TEX_DIR else ''

m_floor   = make_mat('floor',   '#f0d3a2', roughness=0.58, wood_tex=tex_parq, wood_scale=(0.55, 0.55), wood_sat=0.88, wood_val=1.52, ao_dist=0.72, ao_fac=0.40)
m_teak    = make_mat('teak',    '#c98c54', roughness=0.64, wood_tex=tex_oak, wood_scale=(1.1, 0.7), wood_sat=0.95, wood_val=1.18, ao_dist=0.45, ao_fac=0.38)
m_plinth  = make_mat('plinth',  '#3f2e22', roughness=0.72, ao_fac=0.30)
m_wall    = make_mat('wall',    '#fff6e7', roughness=0.84, ao_dist=0.85, ao_fac=0.36)
m_wall_tr = make_mat('wall_tr', '#e6cdb0', roughness=0.68, ao_fac=0.32)
m_oak     = make_mat('oak',     '#dfb47f', roughness=0.56, wood_tex=tex_oak, wood_scale=(0.8, 0.8), wood_sat=0.90, wood_val=1.32, ao_dist=0.45, ao_fac=0.34)
m_oak_dk  = make_mat('oak_dk',  '#9e6b3f', roughness=0.60, ao_fac=0.36)
m_walnut  = make_mat('walnut',  '#5b3d28', roughness=0.56, ao_fac=0.36)
m_slat    = make_mat('slat',    '#e4bc88', roughness=0.58, ao_fac=0.38)
m_cream   = make_mat('cream',   '#fffaf0', roughness=0.68, ao_fac=0.28)
m_brass   = make_mat('brass',   '#e8b954', roughness=0.32, metallic=0.8, ao_fac=0.24)
m_metal   = make_mat('metal',   '#323b4c', roughness=0.38, metallic=0.65, ao_fac=0.30)
m_silver  = make_mat('silver',  '#dce3ec', roughness=0.34, metallic=0.7, ao_fac=0.24)
m_white   = make_mat('white',   '#ffffff', roughness=0.52, ao_fac=0.20)
m_mat_dk  = make_mat('deskmat', '#293548', roughness=0.82, ao_fac=0.28)
m_mon_bk  = make_mat('mon_bk',  '#1f2937', roughness=0.42, ao_fac=0.28)
m_bep_fl  = make_mat('bep_fl',  '#f06595', roughness=0.58, ao_fac=0.36)
m_bep_tp  = make_mat('bep_tp',  '#fff4f7', roughness=0.42, ao_fac=0.22)
m_curt_a  = make_mat('curt_a',  '#e76f51', roughness=0.86, ao_fac=0.36)
m_curt_b  = make_mat('curt_b',  '#f4a261', roughness=0.84, ao_fac=0.32)
m_espresso= make_mat('espr',    '#e63946', roughness=0.34, metallic=0.25, ao_fac=0.30)
m_jug     = make_mat('jug',     '#5ce1e6', roughness=0.24, ao_fac=0.18, emit_day=0.05, emit_night=0.35, emit_col='#67e8f9')
m_terra   = make_mat('terra',   '#d96b43', roughness=0.76, ao_fac=0.36)
m_pot_tl  = make_mat('pot_tl',  '#2a9d8f', roughness=0.55, ao_fac=0.32)
m_pot_yl  = make_mat('pot_yl',  '#f4c430', roughness=0.55, ao_fac=0.32)
m_pot_pk  = make_mat('pot_pk',  '#f48fb1', roughness=0.55, ao_fac=0.32)
m_soil    = make_mat('soil',    '#4b3626', roughness=0.92, ao_fac=0.40)
m_leaf    = make_mat('leaf',    '#2d9a5b', roughness=0.68, ao_fac=0.32)
m_wicker  = make_mat('wicker',  '#d4a259', roughness=0.85, ao_fac=0.38)
m_sofa    = make_mat('sofa',    '#e06d53', roughness=0.84, ao_fac=0.40)
m_bed     = make_mat('bed',     '#a78bfa', roughness=0.86, ao_fac=0.38)
m_blanket = make_mat('blanket', '#f6c445', roughness=0.88, ao_fac=0.34)
m_srv     = make_mat('srv',     '#1e2438', roughness=0.42, ao_fac=0.38)
m_yoga_c  = make_mat('yoga_c',  '#ff6b8b', roughness=0.82, ao_fac=0.28)
m_yoga_m  = make_mat('yoga_m',  '#2ec4b6', roughness=0.82, ao_fac=0.28)
m_bulb    = make_mat('bulb',    '#fff3cf', roughness=0.25, ao_fac=0.0, emit_day=1.4, emit_night=14.0, emit_col='#ffcf70')
m_fairy   = make_mat('fairy',   '#ffe599', roughness=0.20, ao_fac=0.0, emit_day=2.2, emit_night=16.0, emit_col='#ffd166')
m_cork    = make_mat('cork',    '#d49a62', roughness=0.88, ao_fac=0.30)
m_pp_net  = make_mat('pp_net',  '#f1f5f9', roughness=0.72, ao_fac=0.20)
m_pad_r   = make_mat('pad_r',   '#ef4444', roughness=0.55, ao_fac=0.20)
m_pad_b   = make_mat('pad_b',   '#1e3a8a', roughness=0.55, ao_fac=0.20)
m_cushion = make_mat('cushion', '#ffc8a2', roughness=0.86, ao_fac=0.34)

# Unique vibrant chair & accent materials per Agent!
AGENT_COLS = {
    'Bep': '#ec4899', 'U': '#3b82f6', 'Vit': '#f59e0b', 'Bup': '#8b5cf6', 'Lumi': '#10b981',
    'Aria': '#f97316', 'QA': '#06b6d4', 'AntiHome': '#6366f1', 'AntiWork': '#0ea5e9', 'Mate20X': '#14b8a6',
}
m_agent = {k: make_mat(f'ag_{k}', c, roughness=0.66, ao_fac=0.34) for k, c in AGENT_COLS.items()}

BOOK_HEX = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#8338ec', '#fb5607', '#ff7aa2', '#3a86ff', '#2ec4b6', '#f4a261']
m_books = [make_mat(f'bk_{i}', c, roughness=0.72, ao_fac=0.30) for i, c in enumerate(BOOK_HEX)]
FLOW_HEX = ['#ff5c8a', '#ffd166', '#ff7b54', '#c77dff', '#ff99c8', '#ffffff']
m_flowers = [make_mat(f'fl_{i}', c, roughness=0.62, ao_fac=0.22) for i, c in enumerate(FLOW_HEX)]

# Patterned procedural rugs (UVArt)
m_rug_coord  = make_uv_img_mat('rug_coord',  192, 144, rug_fn('#ffd6e4', '#f472b6', '#fff5f8', 'diamond'), 0.90)
m_rug_makers = make_uv_img_mat('rug_makers', 224, 160, rug_fn('#d2f4ee', '#38b2ac', '#fffdf8', 'chevron'), 0.90)
m_rug_pantry = make_uv_img_mat('rug_pantry', 160, 144, rug_fn('#fde6d2', '#f4a261', '#fff8f0', 'check'),   0.82)
m_rug_qa     = make_uv_img_mat('rug_qa',     160, 160, rug_fn('#cffafe', '#22d3ee', '#f0fdfa', 'stripe'),  0.88)
m_rug_eng    = make_uv_img_mat('rug_eng',    144, 144, rug_fn('#e0e7ff', '#818cf8', '#f5f7ff', 'grid'),    0.88)
m_rug_server = make_uv_img_mat('rug_server', 144, 160, rug_fn('#ccfbf1', '#14b8a6', '#f0fdfa', 'stripe'),  0.86)
m_rug_sofa   = make_uv_img_mat('rug_sofa',   192, 160, rug_fn('#fef0c7', '#f59e0b', '#e76f51', 'geo'),     0.90)
m_chess      = make_uv_img_mat('chess',      128, 128, chess_fn, 0.45, ao_fac=0.18)
m_pingpong   = make_uv_img_mat('pingpong',   192, 256, pingpong_fn, 0.42, ao_fac=0.22)

# ==================== 1. ARCHITECTURAL SHELL (12.4m x 8.8m) ====================
W, D, H = 12.4, 8.8, 3.26
# Dark walnut plinth + warm honey-oak herringbone parquet floor
add_box('plinth', 0, -0.18, 0, W + 0.36, 0.30, D + 0.36, m_plinth, bevel=0.03)
add_box('floor',  0, -0.025, 0, W, 0.05, D, m_floor, bevel=0.015)

# Back wall (z = -4.4)
WT = 0.22
add_box('wall_back', 0, H * 0.5, -D * 0.5 - WT * 0.5, W + WT * 2, H, WT, m_wall, bevel=0.016)
add_box('base_back', 0, 0.06, -D * 0.5 + 0.018, W, 0.12, 0.036, m_wall_tr, bevel=0.006)
add_box('cap_back',  0, H + 0.025, -D * 0.5 - WT * 0.5, W + WT * 2 + 0.04, 0.05, WT + 0.05, m_walnut, bevel=0.008)

# Left wall (x = -6.2) with HUGE sunlit 6x2 panoramic window hole (z: -2.4 .. +1.6, y: 0.56 .. 2.74)
wz0, wz1, wy0, wy1 = -2.40, 1.60, 0.56, 2.74
lx = -W * 0.5 - WT * 0.5
add_box('wl_back', lx, H * 0.5, (-D * 0.5 + wz0) * 0.5, WT, H, wz0 - (-D * 0.5), m_wall, bevel=0.014)
add_box('wl_frnt', lx, 0.50, (wz1 + D * 0.5) * 0.5, WT, 1.00, D * 0.5 - wz1, m_wall, bevel=0.014)  # low cutaway near balcony!
add_box('wl_low',  lx, wy0 * 0.5, (wz0 + wz1) * 0.5, WT, wy0, wz1 - wz0, m_wall, bevel=0.012)
add_box('wl_top',  lx, (wy1 + H) * 0.5, (wz0 + wz1) * 0.5, WT, H - wy1, wz1 - wz0, m_wall, bevel=0.012)
add_box('wl_pil',  lx, H * 0.5, wz1 + 0.14, WT, H, 0.28, m_wall, bevel=0.012)
add_box('cap_left', lx, H + 0.025, (-D * 0.5 + wz1 + 0.28) * 0.5, WT + 0.05, 0.05, (wz1 + 0.28) - (-D * 0.5) + 0.08, m_walnut, bevel=0.008)
add_box('base_left', -W * 0.5 + 0.018, 0.06, -1.30, 0.036, 0.12, 6.20, m_wall_tr, bevel=0.006)

# Window frame, 6x2 mullions & wide sunny oak sill
wcx = -W * 0.5 - 0.06
add_box('win_sill', -W * 0.5 + 0.04, wy0 + 0.015, (wz0 + wz1) * 0.5, 0.30, 0.045, wz1 - wz0 + 0.16, m_oak, bevel=0.008)
add_box('win_top',  wcx, wy1 - 0.02, (wz0 + wz1) * 0.5, 0.10, 0.06, wz1 - wz0, m_metal, bevel=0.006)
add_box('win_midh', wcx, (wy0 + wy1) * 0.5 + 0.06, (wz0 + wz1) * 0.5, 0.06, 0.04, wz1 - wz0, m_metal, bevel=0.004)
for i in range(7):
    mz = wz0 + (wz1 - wz0) * i / 6.0
    add_box(f'win_m_{i}', wcx, (wy0 + wy1) * 0.5, mz, 0.07, wy1 - wy0, 0.042 if 0 < i < 6 else 0.065, m_metal, bevel=0.004)

# Colorful pleated terracotta-coral curtains flanking the big window!
add_cyl('curt_rod', -W * 0.5 + 0.10, wy1 + 0.15, (wz0 + wz1) * 0.5, 0.016, 0.016, wz1 - wz0 + 1.05, m_brass, segs=8, rx=math.pi * 0.5)
for side, zstart in [('L', wz0 - 0.38), ('R', wz1 + 0.04)]:
    for p in range(4):
        pz = zstart + p * 0.095
        add_cyl(f'curt_{side}_{p}', -W * 0.5 + 0.09 + (p % 2) * 0.028, 1.56, pz, 0.052, 0.044, 2.66, m_curt_a if p % 2 == 0 else m_curt_b, segs=8)
    add_box(f'curt_tie_{side}', -W * 0.5 + 0.11, 1.15, zstart + 0.14, 0.11, 0.06, 0.36, m_brass, bevel=0.01)

# Mini blooming flower pots along the sunny windowsill!
for i in range(5):
    fz = wz0 + 0.42 + i * 0.78
    pm = [m_terra, m_pot_tl, m_pot_yl, m_pot_pk, m_terra][i]
    add_cyl(f'wpot_{i}', -W * 0.5 + 0.08, wy0 + 0.09, fz, 0.045, 0.058, 0.11, pm, segs=8)
    add_ico(f'wfl_{i}',  -W * 0.5 + 0.08, wy0 + 0.17, fz, 0.062, m_leaf, sy=0.75, subdiv=1)
    add_ico(f'wbl_{i}',  -W * 0.5 + 0.09, wy0 + 0.21, fz, 0.036, m_flowers[i], sy=0.7, subdiv=1)

# Honey-oak vertical slat wall behind Makers (x: -2.65 .. +2.95)
for i in range(29):
    sx = -2.62 + i * 0.196
    add_box(f'slat_{i}', sx, 1.58, -D * 0.5 + 0.025, 0.078, 2.86, 0.044, m_slat if i % 2 == 0 else m_oak, bevel=0.005)

# Overhead warm oak timber rafters + draped fairy string lights!
add_box('beam_back', 0.0, 3.12, -D * 0.5 + 0.65, W - 0.25, 0.11, 0.12, m_oak_dk, bevel=0.008)
add_box('beam_left', -W * 0.5 + 0.65, 3.12, -1.25, 0.12, 0.11, 6.2, m_oak_dk, bevel=0.008)
for bx in [-4.5, -1.65, 0.95, 3.35]:
    add_box(f'beam_c_{bx}', bx, 3.12, -D * 0.5 + 0.34, 0.09, 0.09, 0.72, m_oak_dk, bevel=0.006)
# Warm glowing fairy bulbs draped in gentle festoon curves along back beam!
for i in range(17):
    u = i / 16.0
    fx = -5.6 + u * 11.2
    sag = abs(math.sin(u * math.pi * 4.0)) * 0.22
    add_ico(f'fairy_b_{i}', fx, 3.04 - sag, -D * 0.5 + 0.66, 0.036, m_fairy, subdiv=1)
for i in range(9):
    u = i / 8.0
    fz = -3.8 + u * 5.2
    sag = abs(math.sin(u * math.pi * 2.0)) * 0.18
    add_ico(f'fairy_l_{i}', -W * 0.5 + 0.66, 3.04 - sag, fz, 0.036, m_fairy, subdiv=1)

# Floating colorful top shelf above Makers (left of brand sign)
add_box('top_sh_l', -1.85, 2.46, -D * 0.5 + 0.16, 1.48, 0.045, 0.26, m_oak_dk, bevel=0.006)
for i in range(6):
    add_box(f'tsb_{i}', -2.42 + i * 0.068, 2.58, -D * 0.5 + 0.16, 0.048, 0.18 + (i % 3) * 0.03, 0.17, m_books[i], bevel=0.004)
add_cyl('tsp_1', -1.35, 2.55, -D * 0.5 + 0.16, 0.055, 0.072, 0.13, m_pot_tl, segs=8)
add_ico('tsl_1', -1.35, 2.66, -D * 0.5 + 0.16, 0.095, m_leaf, sy=0.8)
add_ico('tsf_1', -1.35, 2.71, -D * 0.5 + 0.19, 0.042, m_flowers[1])

# Flush-mounted WALL WHITEBOARD (Kế hoạch Chị Bẹp — moved off center floor per critique #3!)
add_box('wb_frame', -0.95, 1.66, -D * 0.5 + 0.065, 2.14, 1.14, 0.045, m_walnut, bevel=0.008)
add_box('wb_tray',  -0.95, 1.08, -D * 0.5 + 0.11, 1.35, 0.035, 0.09, m_brass, bevel=0.005)

# Flush-mounted SYSTEM NOTICE BOARD (Zone 7: Bảng thông báo cửa)
add_box('nb_frame', 1.68, 1.64, -D * 0.5 + 0.065, 1.28, 1.00, 0.045, m_oak_dk, bevel=0.008)
add_box('nb_cork',  1.68, 1.64, -D * 0.5 + 0.082, 1.18, 0.90, 0.018, m_cork, bevel=0.003)

# 6 Vibrant procedural gallery art posters (UVArt!)
def add_poster(name, x, y, z, w, h, kind, ry=0.0):
    pm = make_uv_img_mat(f'art_{name}', 144, 192, art_fn(kind), roughness=0.62, ao_fac=0.14)
    add_box(f'fr_{name}', x, y, z, w + 0.08, h + 0.08, 0.036, m_walnut, ry=ry, bevel=0.006)
    ox, oz = rot2(x, z, ry, 0, 0.018)
    add_box(f'cv_{name}', ox, y, oz, w, h, 0.012, pm, ry=ry, bevel=0.0, front_uv_art=True)

add_poster('bauhaus',   -W * 0.5 + 0.025, 1.78, -3.32, 0.72, 0.92, 'bauhaus',   ry=math.pi * 0.5)
add_poster('coffee',    -W * 0.5 + 0.025, 1.92, -2.58, 0.44, 0.56, 'coffee',    ry=math.pi * 0.5)
add_poster('botanical', -2.42,            1.68, -D * 0.5 + 0.045, 0.56, 0.76, 'botanical', ry=0.0)
add_poster('moon',       2.78,            1.72, -D * 0.5 + 0.045, 0.56, 0.76, 'moon',      ry=0.0)
add_poster('sunset',     4.45,            1.78, -D * 0.5 + 0.025, 0.86, 0.68, 'sunset',    ry=0.0)
add_poster('pop',        5.48,            1.72, -D * 0.5 + 0.025, 0.58, 0.76, 'pop',       ry=0.0)

# ==================== 2. PATTERNED VIBRANT RUGS (ALL INSIDE ROOM!) ====================
def add_rug(name, x, z, w, d, mat):
    add_box(name, x, 0.008, z, w, 0.016, d, mat, bevel=0.006, seg=1, top_uv_art=True)

add_rug('rug_pantry', -4.68, -3.05, 2.52, 2.12, m_rug_pantry)
add_rug('rug_makers', -0.15, -1.78, 5.20, 3.22, m_rug_makers)
add_rug('rug_qa',      4.70, -2.86, 2.46, 2.52, m_rug_qa)
add_rug('rug_eng',     2.85, -0.35, 1.82, 1.80, m_rug_eng)
add_rug('rug_server',  5.05,  0.05, 1.72, 2.05, m_rug_server)
add_rug('rug_coord',  -1.65,  1.88, 3.00, 2.08, m_rug_coord)
add_rug('rug_sofa',    2.20,  2.98, 2.44, 2.04, m_rug_sofa)

# ==================== 3. SCULPTED ERGONOMIC CHAIR & DESK BUILDERS ====================
def add_chair(name, x, z, ry, seat_mat):
    # Seat top EXACTLY at y = 0.44m to match avatar-rig.js seatY = 0.44!
    add_cyl(f'{name}_hub', x, 0.22, z, 0.028, 0.028, 0.36, m_metal, segs=8)
    for k in range(5):
        a = ry + k * math.pi * 0.4
        lx, lz = x + math.sin(a) * 0.14, z + math.cos(a) * 0.14
        add_box(f'{name}_l{k}', lx, 0.045, lz, 0.032, 0.032, 0.26, m_metal, ry=a, bevel=0.005)
    add_box(f'{name}_seat', x, 0.415, z, 0.46, 0.056, 0.44, seat_mat, ry=ry, bevel=0.022, seg=2)
    bx, bz = rot2(x, z, ry, 0, -0.215)
    add_box(f'{name}_back', bx, 0.74, bz, 0.43, 0.46, 0.058, seat_mat, ry=ry, bevel=0.024, seg=2)
    # Trim rim strip on chair backrest for crisp silhouette pop!
    add_box(f'{name}_stem', bx, 0.50, bz, 0.075, 0.20, 0.035, m_metal, ry=ry, bevel=0.005)
    for s in (-1, 1):
        ax, az = rot2(x, z, ry, s * 0.24, -0.02)
        add_box(f'{name}_arm{s}', ax, 0.57, az, 0.038, 0.032, 0.26, m_metal, ry=ry, bevel=0.006)

def add_task_lamp(name, x, y, z, shade_mat, ry=0.0):
    add_cyl(f'{name}_b', x, y + 0.015, z, 0.068, 0.062, 0.03, m_brass, segs=10)
    add_cyl(f'{name}_p', x, y + 0.15, z, 0.012, 0.012, 0.26, m_brass, segs=8)
    add_cyl(f'{name}_s', x, y + 0.29, z, 0.095, 0.045, 0.11, shade_mat, segs=10)

def add_monitor(name, dx, dz, dry, lx, ly, lz, lry, mw, mh):
    wx, wz = rot2(dx, dz, dry, lx, lz)
    ry = dry + lry
    add_box(f'{name}_bd', wx, ly, wz, mw + 0.03, mh + 0.03, 0.026, m_mon_bk, ry=ry, bevel=0.005)
    add_box(f'{name}_st', wx, 0.74 + (ly - 0.74) * 0.5, wz, 0.045, ly - 0.74, 0.032, m_silver, ry=ry, bevel=0.004)
    add_box(f'{name}_bs', wx, 0.752, wz, 0.16, 0.016, 0.11, m_silver, ry=ry, bevel=0.004)

def add_maker_desk(agent_id, x, z, ry=0.0, accent_mat=None):
    am = accent_mat or m_agent[agent_id]
    add_box(f'dk_{agent_id}', x, 0.73, z, 1.38, 0.048, 0.68, m_oak, ry=ry, bevel=0.014, seg=2)
    # Colored edge accent modesty rail
    rx, rz = rot2(x, z, ry, 0, 0.28)
    add_box(f'dkm_{agent_id}', rx, 0.56, rz, 1.24, 0.22, 0.028, am, ry=ry, bevel=0.006)
    for sx in (-0.61, 0.61):
        for sz in (-0.27, 0.27):
            px, pz = rot2(x, z, ry, sx, sz)
            add_cyl(f'dkl_{agent_id}_{sx}_{sz}', px, 0.355, pz, 0.022, 0.024, 0.71, m_metal, segs=8)
    # Desk mat, white keyboard, mouse, monitor offset (+0.40 so face stays open!)
    mx, mz = rot2(x, z, ry, -0.04, -0.10)
    add_box(f'mat_{agent_id}', mx, 0.758, mz, 0.62, 0.008, 0.30, m_mat_dk, ry=ry, bevel=0.003)
    add_box(f'kb_{agent_id}',  mx, 0.768, mz, 0.34, 0.014, 0.12, m_white, ry=ry, bevel=0.004)
    msx, msz = rot2(x, z, ry, 0.19, -0.10)
    add_box(f'ms_{agent_id}', msx, 0.768, msz, 0.055, 0.016, 0.085, am, ry=ry, bevel=0.006)
    add_monitor(f'mon_{agent_id}', x, z, ry, 0.39, 0.94, 0.17, 0.34, 0.52, 0.28)
    # Signature colored mug + task lamp + mini notebook!
    cx, cz = rot2(x, z, ry, -0.45, -0.06)
    add_cyl(f'mug_{agent_id}', cx, 0.798, cz, 0.036, 0.038, 0.086, am, segs=10)
    lx, lz = rot2(x, z, ry, -0.53, 0.16)
    add_task_lamp(f'lamp_{agent_id}', lx, 0.755, lz, am, ry)
    nbx, nbz = rot2(x, z, ry, -0.26, 0.14)
    add_box(f'nb_{agent_id}', nbx, 0.766, nbz, 0.18, 0.018, 0.22, m_books[abs(hash(agent_id)) % len(m_books)], ry=ry + 0.12, bevel=0.004)
    chx, chz = rot2(x, z, ry, 0, -0.60)
    add_chair(f'ch_{agent_id}', chx, chz, ry, am)

# 5 Maker Desks (Row 1 + Row 2)
add_maker_desk('U',    -1.95, -2.55, 0.0)
add_maker_desk('Vit',  -0.05, -2.55, 0.0)
add_maker_desk('Bup',   1.85, -2.55, 0.0)
add_maker_desk('Lumi', -1.45, -0.45, 0.0)
add_maker_desk('Aria',  0.55, -0.45, 0.0)

# ==================== 4. COORDINATOR DESK — CHỊ BẸP (HERO CORAL-ROSE FLUTED) ====================
bx, bz, bry = -1.65, 2.05, 0.10
add_box('bep_top', bx, 0.735, bz, 1.92, 0.052, 0.80, m_bep_tp, ry=bry, bevel=0.024, seg=2)
add_box('bep_rim', bx, 0.715, bz, 1.94, 0.022, 0.82, m_brass,  ry=bry, bevel=0.010)
add_box('bep_core', bx, 0.36, bz, 1.62, 0.68, 0.44, m_bep_fl, ry=bry, bevel=0.02)
for i in range(13):
    flx, flz = rot2(bx, bz, bry, -0.72 + i * 0.12, 0.23)
    add_cyl(f'bep_rib_{i}', flx, 0.36, flz, 0.044, 0.044, 0.66, m_bep_fl, segs=8)
mx, mz = rot2(bx, bz, bry, 0.0, -0.14)
add_box('bep_mat', mx, 0.765, mz, 0.68, 0.008, 0.30, m_mat_dk, ry=bry, bevel=0.003)
add_box('bep_kb',  mx, 0.775, mz, 0.38, 0.014, 0.13, m_white, ry=bry, bevel=0.004)
msx, msz = rot2(bx, bz, bry, 0.24, -0.14)
add_box('bep_ms', msx, 0.775, msz, 0.058, 0.016, 0.088, m_agent['Bep'], ry=bry, bevel=0.006)
add_monitor('bep_m1', bx, bz, bry, -0.64, 0.93, 0.16, -0.36, 0.48, 0.25)
add_monitor('bep_m2', bx, bz, bry,  0.64, 0.93, 0.16,  0.36, 0.48, 0.25)
cx, cz = rot2(bx, bz, bry, -0.42, -0.10)
add_cyl('bep_mug', cx, 0.805, cz, 0.038, 0.042, 0.09, m_agent['Bep'], segs=10)
vx, vz = rot2(bx, bz, bry, 0.32, 0.18)
add_cyl('bep_vase', vx, 0.83, vz, 0.042, 0.032, 0.14, m_pot_yl, segs=10)
add_ico('bep_fl1', vx, 0.93, vz, 0.052, m_flowers[0])
add_ico('bep_fl2', vx + 0.04, 0.91, vz - 0.02, 0.042, m_flowers[1])
add_ico('bep_fl3', vx - 0.03, 0.91, vz + 0.03, 0.040, m_flowers[5])
tlx, tlz = rot2(bx, bz, bry, -0.82, 0.04)
add_task_lamp('bep_lamp', tlx, 0.76, tlz, m_agent['Bep'], bry)
cpx, cpz = rot2(bx, bz, bry, 0, -0.62)
add_chair('ch_Bep', cpx, cpz, bry, m_agent['Bep'])

# ==================== 5. QA GLASS ROOM (SLIM ALUMINUM FRAME — NO UGLY GREEN BAR!) ====================
qx0, qz0, qx1, qz1 = 3.36, -4.35, 6.08, -1.48
qh = 2.34
# Slim brushed-charcoal bottom/top tracks & corner posts ONLY (glass panes live in Three.js!)
add_box('qa_p1', qx0, qh * 0.5, qz1, 0.055, qh, 0.055, m_metal, bevel=0.006)
add_box('qa_p2', qx0, qh * 0.5, -2.75, 0.045, qh, 0.045, m_metal, bevel=0.005)
add_box('qa_p3', qx0, qh * 0.5, qz0 + 0.06, 0.05, qh, 0.05, m_metal, bevel=0.005)
add_box('qa_p4', qx1, qh * 0.5, qz1, 0.055, qh, 0.055, m_metal, bevel=0.006)
add_box('qa_t_l', qx0, qh, (qz0 + qz1) * 0.5, 0.048, 0.045, qz1 - qz0, m_metal, bevel=0.005)
add_box('qa_b_l', qx0, 0.022, -3.55, 0.048, 0.044, 1.56, m_metal, bevel=0.004)  # doorway gap at z=-2.7..-1.5!
add_box('qa_t_f', (qx0 + qx1) * 0.5, qh, qz1, qx1 - qx0, 0.045, 0.048, m_metal, bevel=0.005)
add_box('qa_b_f', (qx0 + qx1) * 0.5, 0.022, qz1, qx1 - qx0, 0.044, 0.048, m_metal, bevel=0.004)
# Compact brass pedestal base on corner post for the Three.js glowing spherical status beacon!
add_cyl('qa_bcn_base', qx0, qh + 0.04, qz1, 0.055, 0.045, 0.04, m_brass, segs=12)

add_maker_desk('QA', 4.82, -2.72, -0.68)
add_box('qa_cab', 5.56, 0.44, -3.96, 0.90, 0.88, 0.44, m_cream, bevel=0.012)
add_box('qa_cab_t', 5.56, 0.89, -3.96, 0.94, 0.036, 0.48, m_oak, bevel=0.006)
for i in range(5):
    add_box(f'qa_bk_{i}', 5.28 + i * 0.075, 1.01, -3.96, 0.052, 0.21, 0.18, m_books[(i + 2) % len(m_books)], bevel=0.004)

# ==================== 6. R4 ENGINEER DESK — ANTI HOME (TRIPLE MONITOR!) ====================
ex, ez, ery = 2.85, -0.25, -0.14
add_box('eng_top', ex, 0.73, ez, 1.58, 0.048, 0.72, m_walnut, ry=ery, bevel=0.014, seg=2)
add_box('eng_acc', *rot2(ex, ez, ery, 0, 0.30)[:1], 0.56, rot2(ex, ez, ery, 0, 0.30)[1], 1.44, 0.22, 0.028, m_agent['AntiHome'], ry=ery, bevel=0.006)
for sx in (-0.70, 0.70):
    for sz in (-0.28, 0.28):
        px, pz = rot2(ex, ez, ery, sx, sz)
        add_cyl(f'engl_{sx}_{sz}', px, 0.355, pz, 0.024, 0.024, 0.71, m_metal, segs=8)
emx, emz = rot2(ex, ez, ery, 0, -0.12)
add_box('eng_mat', emx, 0.758, emz, 0.64, 0.008, 0.28, m_mat_dk, ry=ery)
add_box('eng_kb',  emx, 0.768, emz, 0.36, 0.014, 0.12, m_white, ry=ery)
add_monitor('eng_m1', ex, ez, ery, -0.54, 0.94, 0.17, -0.34, 0.45, 0.26)
add_monitor('eng_m2', ex, ez, ery,  0.00, 0.89, 0.24,  0.00, 0.44, 0.20)  # low center so face shines over!
add_monitor('eng_m3', ex, ez, ery,  0.54, 0.94, 0.17,  0.34, 0.45, 0.26)
add_task_lamp('eng_lmp', *rot2(ex, ez, ery, -0.66, -0.10)[:1], 0.755, rot2(ex, ez, ery, -0.66, -0.10)[1], m_agent['AntiHome'], ery)
add_chair('ch_AntiHome', *rot2(ex, ez, ery, 0, -0.62), ery, m_agent['AntiHome'])

# ==================== 7. SERVER ROOM 24/7 — MATE 20X + PC NHÀ ====================
for idx, sz in enumerate([-0.55, 0.35]):
    add_box(f'srv_{idx}', 5.72, 0.92, sz, 0.62, 1.84, 0.72, m_srv, bevel=0.016)
    add_box(f'srv_top_{idx}', 5.72, 1.86, sz, 0.66, 0.04, 0.76, m_agent['Mate20X'], bevel=0.006)
    for u in range(5):
        add_box(f'srv_sl_{idx}_{u}', 5.40, 0.38 + u * 0.28, sz, 0.025, 0.18, 0.56, m_metal, bevel=0.004)
# Monitoring console w/ PC nhà tower + Huawei Mate 20X phone on angled dock!
sx, sz, sry = 4.78, 0.38, -1.28
add_box('m2_top', sx, 0.73, sz, 1.12, 0.046, 0.58, m_oak, ry=sry, bevel=0.012)
for lx_ in (-0.48, 0.48):
    for lz_ in (-0.22, 0.22):
        px, pz = rot2(sx, sz, sry, lx_, lz_)
        add_cyl(f'm2l_{lx_}_{lz_}', px, 0.355, pz, 0.02, 0.02, 0.71, m_metal, segs=8)
add_monitor('m2_mon', sx, sz, sry, 0.28, 0.93, 0.14, 0.24, 0.44, 0.24)
# PC nhà mini-tower + Mate 20X phone dock
tx, tz = rot2(sx, sz, sry, -0.38, 0.10)
add_box('pc_tower', tx, 0.93, tz, 0.18, 0.35, 0.32, m_srv, ry=sry, bevel=0.008)
dx_, dz_ = rot2(sx, sz, sry, -0.10, 0.08)
add_box('m2_dock', dx_, 0.78, dz_, 0.14, 0.06, 0.11, m_silver, ry=sry, bevel=0.006)
add_box('m2_phone', dx_, 0.87, dz_, 0.095, 0.175, 0.014, m_agent['Mate20X'], ry=sry, rx=-0.26, bevel=0.004)
add_box('m2_kb', *rot2(sx, sz, sry, 0.02, -0.12)[:1], 0.766, rot2(sx, sz, sry, 0.02, -0.12)[1], 0.30, 0.014, 0.11, m_white, ry=sry)
add_chair('ch_Mate20X', *rot2(sx, sz, sry, 0, -0.58), sry, m_agent['Mate20X'])

# ==================== 8. REMOTE DESK — ANTI WORK (BESIDE HUGE SUNNY WINDOW!) ====================
rx_, rz_, rry = -4.90, -0.35, 0.18
add_box('rem_top', rx_, 0.73, rz_, 1.24, 0.046, 0.62, m_cream, ry=rry, bevel=0.014)
add_box('rem_acc', *rot2(rx_, rz_, rry, 0, 0.26)[:1], 0.56, rot2(rx_, rz_, rry, 0, 0.26)[1], 1.12, 0.20, 0.026, m_agent['AntiWork'], ry=rry, bevel=0.005)
for lx_ in (-0.54, 0.54):
    for lz_ in (-0.24, 0.24):
        px, pz = rot2(rx_, rz_, rry, lx_, lz_)
        add_cyl(f'reml_{lx_}_{lz_}', px, 0.355, pz, 0.02, 0.022, 0.71, m_oak_dk, segs=8)
# Sculpted open silver laptop
lpx, lpz = rot2(rx_, rz_, rry, 0.02, -0.02)
add_box('lap_base', lpx, 0.762, lpz, 0.38, 0.016, 0.26, m_silver, ry=rry, bevel=0.004)
lscx, lscz = rot2(rx_, rz_, rry, 0.02, 0.11)
add_box('lap_lid', lscx, 0.885, lscz, 0.38, 0.24, 0.014, m_silver, ry=rry, rx=-0.18, bevel=0.004)
add_cyl('rem_mug', *rot2(rx_, rz_, rry, -0.38, -0.05)[:1], 0.798, rot2(rx_, rz_, rry, -0.38, -0.05)[1], 0.036, 0.038, 0.086, m_agent['AntiWork'], segs=10)
add_task_lamp('rem_lmp', *rot2(rx_, rz_, rry, 0.44, 0.14)[:1], 0.755, rot2(rx_, rz_, rry, 0.44, 0.14)[1], m_agent['AntiWork'], rry)
add_chair('ch_AntiWork', *rot2(rx_, rz_, rry, 0, -0.60), rry, m_agent['AntiWork'])

# ==================== 9. PANTRY & COLORFUL BOOKSHELF ====================
add_box('pan_cab', -4.55, 0.45, -3.96, 1.92, 0.90, 0.58, m_oak, bevel=0.014)
for i in range(11):
    add_box(f'pan_r_{i}', -5.36 + i * 0.162, 0.45, -3.66, 0.065, 0.78, 0.03, m_oak_dk, bevel=0.004)
add_box('pan_top', -4.55, 0.92, -3.95, 1.98, 0.048, 0.64, m_cream, bevel=0.010)
# Ruby espresso machine + croissant plate + floating rainbow mug shelf
add_box('espr_bd', -5.05, 1.12, -3.98, 0.42, 0.36, 0.30, m_espresso, bevel=0.016)
add_box('espr_hd', -5.05, 1.00, -3.86, 0.32, 0.08, 0.14, m_silver, bevel=0.006)
add_cyl('plate', -4.35, 0.955, -3.90, 0.13, 0.11, 0.022, m_white, segs=12)
add_ico('crois1', -4.39, 0.985, -3.91, 0.048, m_curt_b, sx=1.35, sy=0.65)
add_ico('crois2', -4.30, 0.985, -3.88, 0.044, m_blanket, sx=1.3, sy=0.65)
for i in range(3):
    add_cyl(f'pmug_{i}', -3.98 + i * 0.14, 0.99, -3.92, 0.032, 0.035, 0.08, m_books[i * 2], segs=8)
add_box('pan_sh', -4.58, 1.78, -4.18, 1.95, 0.045, 0.28, m_oak_dk, bevel=0.006)
for i in range(7):
    add_cyl(f'psh_{i}', -5.32 + i * 0.24, 1.87, -4.18, 0.045, 0.048, 0.13, m_books[i % len(m_books)], segs=8)
# Water dispenser w/ glowing aqua jug
add_box('wd_bd', -5.78, 0.50, -3.92, 0.38, 1.00, 0.38, m_white, bevel=0.014)
add_box('wd_rec', -5.78, 0.72, -3.72, 0.24, 0.24, 0.05, m_metal, bevel=0.005)
add_cyl('wd_jug', -5.78, 1.22, -3.92, 0.145, 0.145, 0.42, m_jug, segs=12)
# Cute small round cafe snack table + 2 colorful stools in Pantry!
add_cyl('bis_top', -4.55, 0.72, -2.55, 0.36, 0.36, 0.038, m_cream, segs=16)
add_cyl('bis_leg', -4.55, 0.36, -2.55, 0.032, 0.032, 0.70, m_brass, segs=8)
add_cyl('bis_bs',  -4.55, 0.02, -2.55, 0.20, 0.20, 0.03, m_brass, segs=12)
for sx_, sm in [(-5.10, m_yoga_m), (-4.00, m_blanket)]:
    add_cyl(f'st_{sx_}', sx_, 0.44, -2.55, 0.15, 0.14, 0.05, sm, segs=12)
    add_cyl(f'stl_{sx_}', sx_, 0.22, -2.55, 0.024, 0.024, 0.42, m_oak_dk, segs=8)

# Tall colorful rainbow Bookshelf between Pantry & Makers (x = -3.12, z = -4.02)
add_box('bs_bk', -3.12, 1.02, -4.24, 0.88, 2.04, 0.04, m_oak_dk, bevel=0.006)
for sx_ in (-3.54, -2.70):
    add_box(f'bs_s_{sx_}', sx_, 1.02, -4.04, 0.045, 2.04, 0.42, m_oak_dk, bevel=0.006)
for r in range(5):
    sy = 0.06 + r * 0.48
    add_box(f'bs_r_{r}', -3.12, sy, -4.04, 0.84, 0.038, 0.40, m_oak, bevel=0.005)
    if r == 0:
        add_box('bs_w1', -3.32, sy + 0.18, -4.02, 0.34, 0.30, 0.32, m_wicker, bevel=0.014)
        add_box('bs_w2', -2.92, sy + 0.18, -4.02, 0.34, 0.30, 0.32, m_wicker, bevel=0.014)
    elif r < 4:
        for b in range(9):
            bh = 0.22 + ((r * 3 + b) % 4) * 0.045
            tilt = 0.16 if (b == 8 and r == 2) else 0.0
            add_box(f'bs_b_{r}_{b}', -3.44 + b * 0.078, sy + 0.02 + bh * 0.5, -4.02, 0.055, bh, 0.24, m_books[(r * 4 + b) % len(m_books)], rz=tilt, bevel=0.004)
add_cyl('bs_pot', -3.12, 2.12, -4.02, 0.08, 0.10, 0.16, m_pot_pk, segs=10)
add_ico('bs_lf',  -3.12, 2.26, -4.02, 0.15, m_leaf, sy=0.78)
add_ico('bs_fl',  -3.07, 2.34, -3.94, 0.055, m_flowers[0])

# ==================== 10. §3b BALCONY (FRONT-LEFT INSIDE SLAB, TEAK DECK + FLOWER BOXES!) ====================
add_box('bal_deck', -5.00, 0.016, 3.04, 2.16, 0.032, 2.36, m_teak, bevel=0.010)
for i in range(9):
    add_box(f'bal_sl_{i}', -5.96 + i * 0.24, 0.034, 3.04, 0.018, 0.008, 2.30, m_walnut)
# Sleek brass balustrade rails (glass infill in Three.js!)
for px, pz in [(-6.06, 1.92), (-6.06, 4.18), (-4.96, 4.18), (-3.94, 4.18)]:
    add_cyl(f'bal_p_{px}_{pz}', px, 0.44, pz, 0.024, 0.024, 0.86, m_brass, segs=8)
add_box('bal_rh_f', -5.00, 0.88, 4.18, 2.16, 0.036, 0.048, m_brass, bevel=0.006)
add_box('bal_rh_l', -6.06, 0.88, 3.05, 0.048, 0.036, 2.30, m_brass, bevel=0.006)
# 2 Overflowing terracotta blooming flower boxes along balcony railing!
for bx_, bz_, bw, bd in [(-5.02, 3.96, 1.56, 0.28), (-5.84, 2.98, 0.28, 1.56)]:
    add_box(f'fbox_{bx_}', bx_, 0.17, bz_, bw, 0.28, bd, m_terra, bevel=0.014)
    add_box(f'fsol_{bx_}', bx_, 0.30, bz_, bw - 0.06, 0.04, bd - 0.06, m_soil)
    n = 6
    for i in range(n):
        u = (i + 0.5) / n - 0.5
        fx = bx_ + (u * (bw - 0.2) if bw > bd else 0)
        fz = bz_ + (u * (bd - 0.2) if bd > bw else 0)
        add_ico(f'flf_{bx_}_{i}', fx, 0.41, fz, 0.125, m_leaf, sy=0.78)
        add_ico(f'fbl_{bx_}_{i}', fx + 0.03, 0.50, fz + 0.02, 0.064, m_flowers[i % len(m_flowers)], sy=0.75)
        add_ico(f'fbl2_{bx_}_{i}', fx - 0.04, 0.48, fz - 0.03, 0.052, m_flowers[(i + 2) % len(m_flowers)], sy=0.75)
# Cute balcony cafe bistro stool
add_cyl('bal_tbl', -4.55, 0.56, 2.65, 0.24, 0.24, 0.032, m_white, segs=12)
add_cyl('bal_tl',  -4.55, 0.29, 2.65, 0.024, 0.024, 0.52, m_metal, segs=8)

# ==================== 11. §3b FITNESS CORNER (YOGA MATS, EXERCISE BIKE, DUMBBELLS!) ====================
add_box('yoga_open', -2.18, 0.014, 3.68, 0.66, 0.022, 1.24, m_yoga_c, ry=0.08, bevel=0.008)
add_cyl('yoga_roll', -1.52, 0.075, 3.44, 0.072, 0.072, 0.62, m_yoga_m, segs=10, rx=math.pi * 0.5, rz=0.18)
# Compact stationary exercise bike (-3.12, 3.66)
bkx, bkz = -3.12, 3.66
add_box('bk_base', bkx, 0.04, bkz, 0.38, 0.05, 0.86, m_metal, bevel=0.008)
add_cyl('bk_whl',  bkx, 0.30, bkz + 0.24, 0.21, 0.21, 0.075, m_yoga_m, segs=14, rz=math.pi * 0.5)
add_box('bk_frm',  bkx, 0.38, bkz, 0.07, 0.42, 0.48, m_white, rx=-0.35, bevel=0.01)
add_cyl('bk_sp',   bkx, 0.64, bkz - 0.18, 0.024, 0.024, 0.32, m_silver, segs=8)
add_box('bk_sad',  bkx, 0.80, bkz - 0.18, 0.17, 0.06, 0.24, m_agent['Aria'], bevel=0.02)
add_cyl('bk_hp',   bkx, 0.72, bkz + 0.22, 0.024, 0.024, 0.46, m_silver, segs=8)
add_cyl('bk_hb',   bkx, 0.94, bkz + 0.22, 0.022, 0.022, 0.42, m_metal, segs=8, rz=math.pi * 0.5)
# Pastel dumbbell rack
add_box('db_rk', -1.52, 0.14, 3.98, 0.48, 0.24, 0.22, m_oak_dk, bevel=0.008)
for i, dm in enumerate([m_agent['Bep'], m_agent['Vit'], m_agent['U']]):
    dx_ = -1.66 + i * 0.14
    add_cyl(f'db_b_{i}', dx_, 0.29, 3.98, 0.015, 0.015, 0.18, m_silver, segs=6, rx=math.pi * 0.5)
    add_cyl(f'db_l_{i}', dx_, 0.29, 3.90, 0.042, 0.042, 0.04, dm, segs=8, rx=math.pi * 0.5)
    add_cyl(f'db_r_{i}', dx_, 0.29, 4.06, 0.042, 0.042, 0.04, dm, segs=8, rx=math.pi * 0.5)

# ==================== 12. §3b NAP DAYBED / RECLINER (QUOTA_LOCKED "Zzz") ====================
nx, nz = -0.05, 3.64
add_box('nap_frm', nx, 0.16, nz, 1.38, 0.16, 0.78, m_oak, bevel=0.014)
add_box('nap_mat', nx, 0.30, nz, 1.32, 0.15, 0.74, m_bed, bevel=0.036, seg=2)
add_box('nap_hd',  nx - 0.56, 0.48, nz, 0.22, 0.34, 0.74, m_bed, rz=-0.28, bevel=0.036, seg=2)
add_box('nap_pil', nx - 0.42, 0.44, nz, 0.26, 0.12, 0.46, m_cream, rz=-0.16, bevel=0.036, seg=2)
add_box('nap_blk', nx + 0.24, 0.385, nz, 0.64, 0.065, 0.76, m_blanket, bevel=0.024, seg=2)
add_box('nap_tbl', nx - 0.84, 0.24, nz + 0.16, 0.30, 0.44, 0.30, m_oak_dk, bevel=0.01)
add_ico('nap_lmp', nx - 0.84, 0.52, nz + 0.16, 0.075, m_bulb, sy=1.1)

# ==================== 13. §3b SOFA · GAME · CHESSBOARD LOUNGE ====================
sfx, sfz = 2.20, 2.46
add_box('sf_base', sfx, 0.24, sfz, 1.72, 0.32, 0.76, m_sofa, bevel=0.04, seg=2)
add_box('sf_back', sfx, 0.58, sfz - 0.28, 1.72, 0.48, 0.22, m_sofa, bevel=0.045, seg=2)
for s in (-1, 1):
    add_box(f'sf_a_{s}', sfx + s * 0.78, 0.44, sfz + 0.02, 0.18, 0.34, 0.74, m_sofa, bevel=0.035, seg=2)
# Vibrant throw pillows!
add_box('pil_1', sfx - 0.52, 0.50, sfz - 0.08, 0.26, 0.24, 0.10, m_blanket, ry=0.22, rx=-0.18, bevel=0.03)
add_box('pil_2', sfx + 0.50, 0.50, sfz - 0.08, 0.26, 0.24, 0.10, m_yoga_m,  ry=-0.24, rx=-0.18, bevel=0.03)
add_box('pil_3', sfx + 0.02, 0.48, sfz - 0.10, 0.24, 0.22, 0.10, m_pot_pk,  ry=0.08, rx=-0.20, bevel=0.03)
# Oak coffee table w/ crisp 8x8 Chessboard (UVArt!) + mini chess pieces + 2 gamepads
add_box('ct_top', sfx, 0.38, 3.32, 1.02, 0.042, 0.58, m_oak, bevel=0.016, seg=2)
for lx_ in (-0.42, 0.42):
    for lz_ in (-0.21, 0.21):
        add_cyl(f'ctl_{lx_}_{lz_}', sfx + lx_, 0.19, 3.32 + lz_, 0.022, 0.028, 0.36, m_walnut, segs=8)
add_box('chess_bd', sfx - 0.18, 0.412, 3.32, 0.38, 0.022, 0.38, m_chess, bevel=0.004, top_uv_art=True)
for i, (cx_, cz_, cm) in enumerate([(-0.28, 3.22, m_white), (-0.18, 3.28, m_white), (-0.08, 3.38, m_walnut), (-0.24, 3.42, m_walnut)]):
    add_cyl(f'chp_{i}', sfx + cx_, 0.445, cz_, 0.014, 0.009, 0.05, cm, segs=6)
# Colorful gamepads + retro beanbag pouf + low console monitor
add_box('gp1', sfx + 0.24, 0.418, 3.24, 0.14, 0.026, 0.085, m_agent['U'], ry=0.35, bevel=0.008)
add_box('gp2', sfx + 0.28, 0.418, 3.41, 0.14, 0.026, 0.085, m_agent['Bep'], ry=-0.28, bevel=0.008)
add_ico('beanbag', 1.24, 0.22, 3.44, 0.34, m_yoga_m, sy=0.68, subdiv=2)
add_box('tv_cab', sfx, 0.16, 4.02, 0.96, 0.28, 0.26, m_walnut, bevel=0.01)
add_box('tv_scr', sfx, 0.46, 4.04, 0.80, 0.36, 0.032, m_mon_bk, bevel=0.006)

# ==================== 14. §3b TOURNAMENT PING-PONG TABLE (ORIENTED ALONG Z!) ====================
ppx, ppz = 4.88, 2.98
add_box('pp_top', ppx, 0.74, ppz, 0.98, 0.044, 1.62, m_pingpong, bevel=0.008, top_uv_art=True)
add_box('pp_rim', ppx, 0.71, ppz, 0.92, 0.048, 1.54, m_metal, bevel=0.005)
for lx_ in (-0.38, 0.38):
    for lz_ in (-0.60, 0.60):
        add_cyl(f'ppl_{lx_}_{lz_}', ppx + lx_, 0.36, ppz + lz_, 0.024, 0.024, 0.70, m_metal, segs=8)
add_box('pp_net', ppx, 0.82, ppz, 1.06, 0.125, 0.014, m_pp_net, bevel=0.002)
for s in (-1, 1):
    add_cyl(f'pp_np_{s}', ppx + s * 0.53, 0.82, ppz, 0.016, 0.016, 0.15, m_metal, segs=8)
# Red & blue paddles sitting at opposite ends
add_cyl('pad_1', ppx - 0.18, 0.77, ppz - 0.62, 0.078, 0.078, 0.014, m_pad_r, segs=10)
add_box('pad_1h', ppx - 0.22, 0.77, ppz - 0.73, 0.028, 0.016, 0.10, m_oak, ry=0.35)
add_cyl('pad_2', ppx + 0.16, 0.77, ppz + 0.62, 0.078, 0.078, 0.014, m_pad_b, segs=10)
add_box('pad_2h', ppx + 0.20, 0.77, ppz + 0.73, 0.028, 0.016, 0.10, m_oak, ry=0.35)

# ==================== 15. SUNLIT CAT CUSHION + 7 COLORFUL PLANTER POTS ====================
add_cyl('cat_pad', -4.88, 0.048, 0.92, 0.35, 0.38, 0.088, m_cushion, segs=16)

POTS = [
    (-5.58,  1.25, m_terra,  0.22, 0.32, 0),
    (-3.78, -3.55, m_pot_tl, 0.17, 0.26, 1),
    ( 3.00, -3.72, m_pot_yl, 0.18, 0.28, 2),
    ( 5.65, -1.92, m_pot_pk, 0.19, 0.28, 3),
    ( 3.68,  1.52, m_terra,  0.20, 0.30, 4),
    ( 0.82,  3.75, m_pot_yl, 0.19, 0.28, 0),
    (-4.22,  3.62, m_pot_tl, 0.21, 0.32, 2),
]
for i, (px, pz, pm, r, h, fi) in enumerate(POTS):
    add_cyl(f'pot_{i}', px, h * 0.5, pz, r * 0.78, r, h, pm, segs=12)
    add_cyl(f'soil_{i}', px, h - 0.02, pz, r * 0.88, r * 0.88, 0.03, m_soil, segs=10)
    # Colorful flower blossoms nestled in pot base (+ swaying Poly Haven leaves overlaid in Three.js!)
    for k in range(3):
        a = k * 2.1 + i
        add_ico(f'pfl_{i}_{k}', px + math.cos(a) * r * 0.48, h + 0.14 + (k % 2) * 0.06, pz + math.sin(a) * r * 0.48, 0.062, m_flowers[(fi + k) % len(m_flowers)], sy=0.72)
    # Invisible Cycles shadow blocker so lush dappled leaf shadows bake onto floor & rugs!
    add_ico(f'shb_{i}', px, h + 0.50, pz, r * 2.0, None, sy=1.15, blocker=True)

# ==================== 16. 5 VIBRANT COLORED PENDANT DOME LAMPS ====================
def add_pendant(name, x, y, z, shade_hex):
    sm = make_mat(f'sh_{name}', shade_hex, roughness=0.38, metallic=0.25, ao_fac=0.22)
    add_cyl(f'{name}_cd', x, (y + 3.12) * 0.5, z, 0.009, 0.009, max(0.08, 3.12 - y), m_metal, segs=6)
    add_cyl(f'{name}_cp', x, y + 0.10, z, 0.045, 0.035, 0.06, m_brass, segs=8)
    add_cyl(f'{name}_dm', x, y, z, 0.22, 0.06, 0.15, sm, segs=14)
    add_ico(f'{name}_bl', x, y - 0.06, z, 0.055, m_bulb, subdiv=1)

add_pendant('pan',  -4.55, 2.74, -3.05, '#f4b942')  # sunshine mustard
add_pendant('mk1',  -1.15, 2.76, -2.05, '#2ec4b6')  # vibrant mint-teal
add_pendant('mk2',   1.35, 2.76, -1.85, '#ff7aa2')  # soft coral-pink
add_pendant('bep',  -1.65, 2.74,  1.88, '#f07167')  # warm terracotta-coral
add_pendant('sofa',  2.75, 2.74,  2.75, '#5fa8d3')  # cheerful sky-blue

# ==================== 17. JOIN STATIC MESH + UVMap_Bake ====================
bpy.ops.object.select_all(action='DESELECT')
for o in static_objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = static_objs[0]
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bpy.ops.object.join()
room = bpy.context.active_object
room.name = 'room_baked'

uv_bake = room.data.uv_layers.new(name='UVMap_Bake')
uv_bake.active = True
uv_bake.active_render = True
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0038, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
bpy.ops.object.mode_set(mode='OBJECT')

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

print(f'Joined room_baked: {len(room.data.vertices)} verts, {len(room.data.polygons)} polys, {len(room.data.materials)} mats', flush=True)

# ==================== 18. DAY & NIGHT CYCLES LIGHTING RIGS ====================
def add_light(name, ltype, energy, color, loc, target=None, size=1.0, size_y=None, angle=0.08, spot_size=1.2, spot_blend=0.5, col=col_lights_day):
    ld = bpy.data.lights.new(name=name, type=ltype)
    ld.energy = energy
    ld.color = hex_lin(color)[:3]
    if ltype == 'SUN':
        ld.angle = angle
    elif ltype == 'AREA':
        ld.shape = 'RECTANGLE' if size_y else 'DISK'
        ld.size = size
        if size_y: ld.size_y = size_y
    elif ltype == 'SPOT':
        ld.spot_size = spot_size; ld.spot_blend = spot_blend; ld.shadow_soft_size = size
    elif ltype == 'POINT':
        ld.shadow_soft_size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = to_b(*loc)
    if target:
        lo.rotation_euler = (Vector(to_b(*target)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
    col.objects.link(lo)
    return lo

# --- DAY: Rich warm golden diagonal sunbeams pouring through the 6x2 window! ---
add_light('day_sun',        'SUN',  7.8,   '#ffd996', (-12.0, 6.2, -1.2), (1.4, 0.0, 0.8), angle=math.radians(3.6), col=col_lights_day)
add_light('day_win_portal', 'AREA', 240.0, '#ffefd0', (-5.78, 1.65, -0.40), (1.5, 0.8, 0.3), size=3.9, size_y=2.1, col=col_lights_day)
add_light('day_sky_fill',   'AREA', 250.0, '#fff4e2', (2.0, 7.6, 2.2), (0.0, 0.4, 0.0), size=11.0, size_y=8.2, col=col_lights_day)
add_light('day_cool_rim',   'AREA', 110.0, '#d6ebff', (6.5, 5.2, 6.0), (-0.5, 0.6, -0.5), size=7.5, col=col_lights_day)

# --- NIGHT: Cozy amber pendant pools + fairy light strip glow + soft cyan/rose screen bounce! ---
add_light('night_moon',     'SUN',  0.48,  '#6d94e8', (-11.0, 7.0, -1.5), (0.8, 0.0, 0.5), angle=math.radians(10.0), col=col_lights_night)
add_light('night_win',      'AREA', 34.0,  '#5a82e0', (-5.78, 1.65, -0.40), (1.5, 0.7, 0.3), size=3.8, size_y=2.0, col=col_lights_night)
for nm, e, x_, z_ in [
    ('pan',  180.0, -4.55, -3.05),
    ('mk1',  235.0, -1.15, -2.05),
    ('mk2',  225.0,  1.35, -1.85),
    ('bep',  215.0, -1.65,  1.88),
    ('sofa', 210.0,  2.75,  2.75),
    ('pp',   155.0,  4.88,  2.98),
]:
    add_light(f'np_{nm}', 'SPOT', e, '#ffba62', (x_, 2.66, z_), (x_, 0.0, z_), size=0.24, spot_size=math.radians(118), spot_blend=0.72, col=col_lights_night)
# Fairy string light warm wall wash along back beam
add_light('night_fairy', 'AREA', 88.0, '#ffcb6b', (0.0, 2.90, -3.72), (0.0, 1.2, -4.38), size=10.8, size_y=0.35, col=col_lights_night)
add_light('night_qa',    'AREA', 34.0, '#5ef2c8', (4.70, 2.20, -2.75), (4.70, 0.4, -2.75), size=1.4, size_y=2.0, col=col_lights_night)
add_light('night_srv',   'POINT', 28.0, '#2dd4bf', (5.05, 1.25, 0.05), size=0.25, col=col_lights_night)
add_light('night_eng',   'POINT', 26.0, '#818cf8', (2.85, 1.18, -0.25), size=0.22, col=col_lights_night)
add_light('night_nap',   'POINT', 18.0, '#ffbe6e', (-0.84, 0.64, 3.80), size=0.14, col=col_lights_night)
add_light('night_bal',   'POINT', 26.0, '#ffc478', (-5.00, 1.55, 3.04), size=0.30, col=col_lights_night)

world = bpy.data.worlds.new('VP3DWorld')
scene.world = world
world.use_nodes = True
w_bg = world.node_tree.nodes['Background']

def bake_pass(tag, is_night):
    col_lights_day.hide_render = is_night
    col_lights_night.hide_render = not is_night
    w_bg.inputs['Color'].default_value = hex_lin('#0e1532' if is_night else '#fff0d6')
    w_bg.inputs['Strength'].default_value = 0.24 if is_night else 0.56
    scene.view_settings.exposure = 0.16 if is_night else -0.02

    for mat in room.data.materials:
        if mat and mat.use_nodes and 'emit_day' in mat:
            bsdf = mat.node_tree.nodes.get('Principled BSDF')
            if bsdf:
                bsdf.inputs['Emission Strength'].default_value = mat['emit_night'] if is_night else mat['emit_day']

    img = bpy.data.images.new(f'bake_{tag}', width=BAKE_RES, height=BAKE_RES, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Linear'
    temp_nodes = []
    for mat in room.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
        for n in nt.nodes: n.select = False
        tn.select = True; nt.nodes.active = tn
        temp_nodes.append((nt, tn))

    bpy.ops.object.select_all(action='DESELECT')
    room.select_set(True)
    bpy.context.view_layer.objects.active = room
    print(f'Baking {tag} ({BAKE_RES}x{BAKE_RES}, {SAMPLES} adaptive samples + OIDN)...', flush=True)
    bpy.ops.object.bake(
        type='COMBINED',
        pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY', 'EMIT'},
        margin=10,
        margin_type='EXTEND',
        use_clear=True,
        save_mode='INTERNAL',
    )
    out_png = os.path.join(OUT_DIR, f'bake_{tag}.png')
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    img.save_render(out_png, scene=scene)
    print(f'Saved {out_png} ({os.path.getsize(out_png) // 1024} KB)', flush=True)
    for nt, tn in temp_nodes: nt.nodes.remove(tn)
    bpy.data.images.remove(img)

bake_pass('day', False)
bake_pass('night', True)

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
