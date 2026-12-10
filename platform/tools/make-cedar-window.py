"""Build the playable cedar window set. Run with Blender in background mode."""
import bpy
from array import array
from collections import defaultdict
from math import cos, pi, sin
from pathlib import Path
from random import Random
import sys

from mathutils import Vector


bpy.ops.wm.read_factory_settings(use_empty=True)
random = Random(74291)
groups = defaultdict(list)


def linear(value):
    return ((value + .055) / 1.055) ** 2.4 if value > .04045 else value / 12.92


def rgb(hex_color):
    return tuple(linear(int(hex_color[i:i + 2], 16) / 255) for i in (0, 2, 4))


def material(name, color, roughness=.85, metal=0, emission=0):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*rgb(color), 1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = result.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metal
    if emission:
        shader.inputs['Emission Color'].default_value = result.diffuse_color
        shader.inputs['Emission Strength'].default_value = emission
    return result


def grain_texture(target, bark=False):
    size = 256
    primary = tuple(target.diffuse_color[:3])
    image = bpy.data.images.new(target.name + ' hand-painted grain', width=size, height=size, alpha=False)
    pixels = array('f')
    for iy in range(size):
        v = iy / size * 2 * pi
        for ix in range(size):
            u = ix / size * 2 * pi
            noise = random.random()
            streak = sin((23 if bark else 9) * u + .61 * sin(v * 2) + .8 * cos(u * 5 - v * 3))
            layers = .68 + .18 * sin(u * 4 + cos(v * 4)) + .12 * cos(v * 7 - u * 3) + .14 * noise
            shade = layers + .17 * streak - (.14 if streak < -.65 else 0)
            green = max(0, sin(u * 3 + cos(v * 2)) * cos(v * 3 - sin(u))) * .09
            pixels.extend([primary[0] * shade + green * .22, primary[1] * shade + green * .28, primary[2] * shade + green * .1, 1])
    image.pixels.foreach_set(pixels)
    image.pack()
    node = target.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    target.node_tree.links.new(node.outputs['Color'], target.node_tree.nodes['Principled BSDF'].inputs['Base Color'])


earth = material('Forest earth · rain darkened', '535c51', .92)
rock = material('Stone · wet slate', '838f89', .52)
rock_light = material('Stone · walked edge', '818b83', .69)
rock_dark = material('Stone · cleft', '434f4a', .57)
rock_moss = material('Stone · velvet moss', '586747', .94)
bark = material('Cedar · bark wrinkles', '6a523f', .82)
bark_dark = material('Cedar · fissures', '42392e')
bark_gold = material('Cedar · split fibers', '8c674d')
root_moss = material('Cedar · foot moss', '485944')
timber = material('Window · cypress grain', '67483a', .58)
timber_dark = material('Window · end grain', '3c302c', .72)
timber_edge = material('Window · hand worn edge', '8b6246', .55)
tile = material('Awning · slate tiles', '465452', .79)
tile_edge = material('Awning · wet tile margins', '56645f', .72)
metal = material('Hardware · aged copper', 'b0834f', .48, .63)
lamp = material('Lantern · oiled paper', 'ffbd76', .9, 0, 1.35)
fern = [material('Fern · ' + c, c, .77) for c in ['526b4b', '76915f', '91a877', '5c7856']]
crowns = [material('Canopy · ' + c, c) for c in ['394c44', '4e6252', '5e7055', '607969', '435a51']]
for textured in (earth, rock, timber, bark):
    grain_texture(textured, textured == bark or textured == timber)


def blender(point):
    x, y, z = point
    return (x, -z, y)


def mesh(name, vertices, polygons, mats, indexes=None, smooth=False, uv=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata([blender(point) for point in vertices], [], polygons)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    for mat in mats:
        data.materials.append(mat)
    for i, polygon in enumerate(data.polygons):
        polygon.use_smooth = smooth
        if indexes:
            polygon.material_index = indexes[i]
    if uv:
        layer = data.uv_layers.new(name='UVMap').data
        for loop in data.loops:
            layer[loop.index].uv = uv[loop.vertex_index]
    groups[tuple(mat.name for mat in mats)].append(obj)
    return obj


def box(name, center, size, mat, bevel=.018):
    x, y, z = center
    w, h, d = (n * .5 for n in size)
    points = [(x + sx * w, y + sy * h, z + sz * d) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    planes = [(2, 3, 1, 0), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    obj = mesh(name, points, planes, [mat], uv=[(pz / 2 + px / 1.7, py / 2 + pz / 1.3) for px, py, pz in points])
    if bevel:
        mod = obj.modifiers.new('Catch lights on eased edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
    return obj


def tube(name, centers, sizes, mats, seed, sides=10):
    rng = Random(seed)
    verts, uv, faces, indexes = [], [], [], []
    strip_gain = [rng.uniform(.82, 1.18) for _ in range(sides)]
    centers = [Vector(center) for center in centers]
    for i, (center, size) in enumerate(zip(centers, sizes)):
        axis = (centers[min(i + 1, len(centers) - 1)] - centers[max(i - 1, 0)]).normalized()
        radial = axis.cross(Vector((0, 0, 1))).normalized()
        if radial.length < .2:
            radial = axis.cross(Vector((1, 0, 0))).normalized()
        tangent = axis.cross(radial).normalized()
        for j in range(sides):
            angle = (j / sides) * 2 * pi + .065 * i + .035 * sin(i * .86 + j)
            size_at = size * strip_gain[j] * (1 + .11 * sin(j * 2.24 + i * .41))
            verts.append(center + size_at * (cos(angle) * radial + sin(angle) * tangent))
            uv.append((j * 2 / sides, center.y * .63 + .048 * i))
            if i:
                k, nxt = (i - 1) * sides + j, (i - 1) * sides + (j + 1) % sides
                faces.append((k, nxt, nxt + sides, k + sides))
                indexes.append((1 if j % 7 == 0 else 2 if j % 11 == 0 else 0) % len(mats))
    faces.extend([tuple(reversed(range(sides))), tuple((len(centers) - 1) * sides + i for i in range(sides))])
    indexes.extend([0, min(2, len(mats) - 1)])
    return mesh(name, verts, faces, mats, indexes, True, uv)


def path_center(z):
    return 1.12 + 1.2 * sin((-z + .8) * .32) + .36 * sin(z * .19)


def height(x, z):
    distance = abs(x - path_center(z))
    side = max(0, distance - 1.35)
    fringe = min(1, side / 4.2)
    slope = max(0, -z - .45) * .115
    return -.025 + slope + fringe * (side * .36 + sin(x * .84 + z * .69) * .25 + cos(x * 1.9 - z * .65) * .24)


def ground_mesh():
    verts, faces, s = [], [], 54
    for j in range(s + 1):
        z = 9 - j * 45 / s
        for i in range(s + 1):
            x = -15 + i * 32 / s
            verts.append((x, height(x, z), z))
            if i and j:
                n = j * (s + 1) + i
                faces.append((n - s - 1, n, n - 1, n - s - 2))
    mesh('Undulating forest floor', verts, faces, [earth], smooth=True, uv=[(x * .49, z * .49) for x, _, z in verts])


def stone(name, x, z, width, depth, thickness, y, seed, slab=True):
    rng = Random(seed)
    sides = 11 if slab else 8
    outline = [(.91 + rng.random() * .2, rng.uniform(-.12, .12)) for _ in range(sides)]
    turn = rng.uniform(-.17, .17) if slab else rng.uniform(0, pi)
    scale = (.79, .97, .99, .83)
    nodes, quads, indexes = [], [], []
    for ring, factor in enumerate(scale):
        for i, (noise, offset) in enumerate(outline):
            angle = i * 2 * pi / sides + offset
            shape = lambda n: (abs(n) ** .46) * (1 if n >= 0 else -1) if slab else n
            px = shape(cos(angle)) * width * factor * noise
            pz = shape(sin(angle)) * depth * factor * noise
            nodes.append((x + px * cos(turn) + pz * sin(turn), y + thickness * (-.62, -.25, .21, .4)[ring] + rng.uniform(-.047, .04), z + pz * cos(turn) - px * sin(turn)))
            if ring:
                k, nxt = (ring - 1) * sides + i, (ring - 1) * sides + (i + 1) % sides
                quads.append((k + sides, nxt + sides, nxt, k))
                indexes.append(2 if ring < 2 else 3 if not slab and i % 2 else 1 if ring == 3 and i % 4 else 0)
    nodes.append((x - .09, y + thickness * .42, z))
    for i in range(sides):
        quads.append((len(nodes) - 1, (i + 1) % sides + 3 * sides, i + 3 * sides))
        indexes.append(0 if slab else 3)
    mesh(name, nodes, quads, [rock, rock_light, rock_dark, rock_moss], indexes, True, [(p[0] * .51, p[2] * .61 + p[1] * .39) for p in nodes])


def plume(x, y, z, w, h, d, seed, mat):
    rng = Random(seed)
    sides = 9
    verts, faces = [], []
    for row, (radius, level) in enumerate(((.49, -.85), (.96, -.31), (1, .24), (.55, .72), (.06, .98))):
        for i in range(sides):
            a = i * 2 * pi / sides + row * .19
            gain = radius * rng.uniform(.82, 1.19)
            verts.append((x + w * cos(a) * gain, y + h * level * rng.uniform(.85, 1.1), z + d * sin(a) * gain))
            if row:
                j, k = (row - 1) * sides + i, (row - 1) * sides + (i + 1) % sides
                faces.append((j + sides, k + sides, k, j))
    faces.append(tuple(range(sides)))
    faces.append(tuple(range(5 * sides - 1, 4 * sides - 1, -1)))
    mesh('Loose cedar bough', verts, faces, [mat], smooth=True)


def cedar(x, z, h, radius, seed, roots=True):
    rng = Random(seed)
    y = height(x, z) - .13
    bend_x, bend_z = rng.uniform(-.65, .65), rng.uniform(-.91, .63)
    t = [0, .023, .06, .12, .2, .32, .44, .57, .70, .84, .94, 1]
    profile = [1.48, 1.28, 1.07, .91, .86, .78, .66, .52, .38, .27, .17, .06]
    trunk = [(x + bend_x * k * k, y + h * k, z + bend_z * k * k) for k in t]
    tube('Rain-touched cedar trunk', trunk, [radius * k for k in profile], [bark, bark_dark, bark_gold], seed, 25 if roots else 12)
    if roots:
        for i in range(6):
            a = i * 2.4 + rng.random()
            reach = radius * rng.uniform(2, 3.65)
            ex, ez = x + cos(a) * reach, z + sin(a) * reach
            mx, mz = .45 * x + .55 * ex, .45 * z + .55 * ez
            tube('Cedar root on a slope', [(x, y + .55, z), (mx, height(mx, mz) + .04, mz), (ex, height(ex, ez) - .08, ez)], [radius * .5, radius * .28, .016], [bark, root_moss, bark_gold], seed + i, 10)
    for i in range(8 if roots else 5):
        a = i * 2.399 + seed
        k = .51 + i * .055
        bx, bz = x + bend_x * k * k, z + bend_z * k * k
        by = y + h * k
        reach = rng.uniform(.77, 1.16) * h * (.28 - i * .021)
        ex, ez = bx + reach * cos(a), bz + reach * sin(a)
        ey = by + rng.uniform(.14, .54)
        tube('Cedar branch', [(bx, by, bz), ((bx + ex) / 2, by + .21, (bz + ez) / 2), (ex, ey, ez)], [radius * .32, radius * .19, .025], [bark, bark_dark], seed + i, 7)
        for j in range(3 if roots else 1):
            f = .42 + .28 * j
            plume(bx + (ex - bx) * f, (by + ey) / 2 + .09 * j, bz + (ez - bz) * f,
                  rng.uniform(.39, .64) * reach, reach * .26, rng.uniform(.31, .55) * reach, seed + i * 59 + j, rng.choice(crowns))


def plant(x, z, size, n):
    y = height(x, z) + .04
    rng = Random(n)
    verts, faces, indexes = [], [], []
    for frond in range(6):
        angle = frond * 1.06 + rng.random()
        length = size * rng.uniform(.62, 1)
        for i in range(2, 11):
            t = i / 11
            span = length * .19 * sin(pi * t)
            center = Vector((x + length * .85 * t * cos(angle), y + length * sin(t * 2.58) * .57, z + length * .85 * t * sin(angle)))
            for side in (-1, 1):
                tip = center + Vector((sin(angle) * span * side, span * .29, -cos(angle) * span * side))
                middle = tip.lerp(center, .43) + Vector((.04 * cos(angle), .035 * length, .04 * sin(angle)))
                verts.extend([center, middle, tip, center + Vector((.05 * cos(angle), .018, .05 * sin(angle)))])
                v = len(verts) - 4
                faces.extend([(v, v + 1, v + 2), (v, v + 2, v + 3)])
                indexes.extend([frond % 4, (frond + 1) % 4])
    mesh('Cut silhouettes of fern leaflets', verts, faces, fern, indexes)


def build_window():
    for x in (-2.85, .47):
        box('Peg-timber window uprights', (x, 1.58, -.18), (.17, 3.15, .23), timber, .029)
        box('Stacked stone post foot', (x, .14, -.15), (.37, .28, .41), rock_dark, .063)
    box('Lower rail and drip edge', (-1.19, .62, .02), (3.59, .15, .46), timber_edge, .026)
    box('Top rail', (-1.19, 2.72, -.20), (3.52, .16, .31), timber_edge, .025)
    for i in range(9):
        box('Recessed backboard slats', (-2.65 + i * .368, 1.70, -.115), (.353, 2, .066), timber if i % 3 else timber_dark, .014)
    for x in (-2.65, .29):
        for y in (.83, 2.53):
            box('Copper corner plate', (x, y, .01), (.154, .18, .035), metal, .014)
    for index in range(27):
        x = -3.13 + .15 * index
        mat = tile_edge if index % 6 == 0 else tile
        tube('Overlapping slate awning', [(x, 3.27, -.86), (x, 3.18, -.31), (x, 3.03, .12), (x, 2.99, .78)], [.075, .083, .081, .077], [mat], index, 9)
    box('Awning sill', (-1.18, 2.97, .72), (4.13, .076, .096), timber_edge, .02)
    box('Shadowed under-eave beam', (-1.19, 2.87, .04), (3.49, .14, .27), timber_dark, .02)
    box('Lantern support', (.48, 2.63, .38), (.135, .09, .73), timber_edge, .02)
    tube('Lantern wire', [(.48, 2.59, .65), (.48, 2.46, .65)], [.016, .013], [metal], 15, 8)
    for y in (2.43, 2.025):
        box('Lantern cap', (.48, y, .65), (.32, .056, .32), timber_dark, .03)
    box('Glowing lantern paper', (.48, 2.225, .65), (.27, .37, .27), lamp, .056)
    for dx in (-.136, .136):
        for dz in (-.136, .136):
            box('Lantern ribs', (.48 + dx, 2.225, .65 + dz), (.025, .38, .025), timber_dark, .009)


def merge_groups(parent=None):
    bpy.ops.object.select_all(action='DESELECT')
    for objects in groups.values():
        for obj in objects:
            obj.select_set(True)
            if obj.modifiers:
                bpy.context.view_layer.objects.active = obj
                for modifier in list(obj.modifiers):
                    bpy.ops.object.modifier_apply(modifier=modifier.name)
        bpy.context.view_layer.objects.active = objects[0]
        if len(objects) > 1:
            bpy.ops.object.join()
        combined = bpy.context.object
        combined.name = combined.data.materials[0].name
        combined.parent = parent
        combined.select_set(False)
    groups.clear()


def export():
    output = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_image_format='AUTO', export_yup=True)


def build_cedar_window():
    ground_mesh()
    for i in range(31):
        z = 6.8 - i * .76
        x = path_center(z)
        for half in range(2 if i % 4 == 1 else 1):
            split = i % 4 == 1
            stone('Uneven stone stair', x + ((half - .5) * 1.07 if split else 0), z,
                  .54 if split else 1.08 + random.uniform(-.10, .1), .39 + random.uniform(-.055, .065),
                  .20, height(x, z) + .075, 300 + i * 3 + half)
    for i in range(91):
        z = random.uniform(-28, 6.6)
        x = path_center(z) + (-1 if i % 2 else 1) * random.uniform(1.28, 7.5)
        if -.3 < z < 2 and x < .4:
            continue
        w = random.uniform(.13, .79) ** 1.1
        stone('Split mossy rock', x, z, w, w * random.uniform(.55, 1.2),
              w * random.uniform(.55, 1.14), height(x, z) + w * .24, 700 + i, False)
    for i in range(140):
        z = random.uniform(-27, 7)
        x = path_center(z) + (1 if i % 2 else -1) * random.uniform(1.18, 7)
        plant(x, z, random.uniform(.20, .68), i + 3000)
    for i, (x, z, size) in enumerate([(-1.95, 4.5, .86), (-.71, 4.7, .56), (-2.28, 3.6, .69),
                                     (-.85, 3.12, .46), (2.25, 3.38, .71)]):
        plant(x, z, size, 881 + i)
    near = [(-4.10, 3.4, 10.5, .62), (3.75, 1.7, 12, .57), (-3.72, -1.4, 11.3, .55),
            (4.46, -2.9, 10.6, .49), (-3.02, -5.3, 9.4, .45), (3.61, -7, 12.3, .52),
            (-3, -10.1, 11.3, .46), (3.0, -12.2, 12.3, .46), (-4.7, -7.6, 10.1, .53)]
    for i, spec in enumerate(near):
        cedar(*spec, 200 + i)
    for i in range(44):
        z = random.uniform(-34, -5)
        x = path_center(z) + (-1 if i % 2 else 1) * random.uniform(2.6, 13.4)
        cedar(x, z, random.uniform(6.9, 13.6), random.uniform(.21, .49), 544 + i, False)
    build_window()
    merge_groups()


if __name__ == '__main__':
    build_cedar_window()
    export()
