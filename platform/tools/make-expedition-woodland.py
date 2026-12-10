"""Export the walkable woodland and all station furnishings as a single glTF scene."""

import json
from importlib.util import module_from_spec, spec_from_file_location
from math import atan2, cos, pi, sin
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Vector


tools = Path(__file__).resolve().parent
frontend = tools.parent / 'frontend'
layout = json.loads((frontend / 'src/course/expedition-layout.json').read_text(encoding='utf8'))
spec = spec_from_file_location('woodland', tools / 'make-cedar-study.py')
woodland = module_from_spec(spec)
spec.loader.exec_module(woodland)
art = woodland.art
height = woodland.height
random = Random(68018)
tea_colors = woodland.palette('Tea hedges', '345239 4a6540 697a47 769058', .63)
ginkgo_colors = woodland.palette('Ginkgo fans', 'a97726 b78c2d d1a339 dfb447 b49537 989243', .74)


def rounded_polyline(nodes):
    line = [Vector(node) for node in nodes]
    for _ in range(3):
        smoothed = [line[0]]
        for a, b in zip(line, line[1:]):
            smoothed.extend((a.lerp(b, .25), a.lerp(b, .75)))
        line = smoothed + [line[-1]]
    return line


return_path = rounded_polyline([[.24, -7.38], [.19, -9.36], *layout['returnTrail']])


def within_path(x, z, radius):
    point = Vector((x, z))
    for a, b in zip(return_path, return_path[1:]):
        direction = b - a
        if direction.length_squared == 0:
            continue
        s = max(0, min(1, (point - a).dot(direction) / direction.length_squared))
        if (point - a - direction * s).length_squared < radius ** 2:
            return True
    return False


def open_for_tree(x, z):
    if 7.8 < x < 14.2 and -15.6 < z < -7.7 or within_path(x, z, 1.55):
        return False
    return all((x - item[2]) ** 2 + (z - item[3]) ** 2 > (2.4 if item[1] == 'Hall' else 1.24) ** 2
               for item in layout['placements'])


def finish_trail():
    verts, quads, uvs = [], [], []
    since_last = 0
    for i, center in enumerate(return_path):
        x, z = center
        step = return_path[min(i+1, len(return_path)-1)] - return_path[max(0, i-1)]
        side = Vector((-step.y, step.x)).normalized()
        for column in (-1, -.59, 0, .59, 1):
            spread = (.69 + .08 * sin(i * .26 + column)) * column
            px, pz = x + side.x * spread, z + side.y * spread
            verts.append((px, height(px, pz) + (.031 if abs(column) < 1 else .014), pz))
            uvs.append((px * .52, pz * .52))
        if i:
            since_last += (center - return_path[i-1]).length
            for column in range(4):
                n = i * 5 + column
                quads.append((n - 5, n - 4, n + 1, n))
            if since_last > .68:
                since_last = 0
                if i < 48 or random.random() > .26:
                    scale = random.uniform(.47, .68)
                    woodland.stone('Return trail setts', x + .04 * side.x,
                                   height(x, z) - .11, z + .04 * side.y,
                                   scale, random.uniform(.17, .27), random.uniform(.17, .31),
                                   17027 + i, slab=True)
    art.mesh('Trail surface winding back to the trailhead', verts, quads, [woodland.earth], smooth=True, uv=uvs)


def make_overlook():
    for j, (ridge_x, ridge_y, ridge_z) in enumerate(((-7, 8, -29), (7, 10, -32), (-12, 11, -39))):
        material = art.material('Distant weathered ridge ' + str(j), ('#597367', '#64796c', '#728679')[j][1:])
        vertices, faces = [], []
        for n in range(37):
            x = ridge_x - 10.8 + n * .60
            span = x - ridge_x
            rise = ridge_y * max(0, 1 - abs(span) / 11.3) ** .58
            bump = (sin(n * .6) * .43 + cos(n * .25) * .63) * max(0, 1 - abs(span) / 13)
            for level in (0, .47, .81, 1):
                vertices.append((x + sin(n * .27) * .38 * level, -.4 + level * (rise + bump),
                                 ridge_z + 2.7 * (1 - level) + sin(n * .41) * .88))
            if n:
                for row in range(3):
                    k = n * 4 + row
                    faces.append((k - 4, k, k + 1, k - 3))
        obj = art.mesh('Layered mountain saddle', vertices, faces, [material], smooth=True)
        for face in obj.data.polygons:
            face.flip()


def stages():
    woodland.cedar(5.42, -2.58, 11.6, .56, 41737, True)
    for i in range(9):
        for j in range(5):
            x = 9.21 + i * .51 + .38 * sin(j * .69)
            z = -15.25 + j * .95 + i * .16
            y = height(x, z)
            for k in range(6):
                a = random.uniform(0, 2 * pi)
                px, pz = x + cos(a) * .18, z + sin(a) * .18
                art.plume(px, y + random.uniform(.12, .26), pz, .235, .21, .186, 7419 + i * 713 + j * 36 + k,
                          tea_colors[k % len(tea_colors)])
                woodland.spray(px, y + random.uniform(.33, .43), pz, .12, random, a, 1)
    for i, (x, z) in enumerate(((9.93, -.75), (10.02, -1.72), (11.03, -1.72), (11.28, -.45), (10.23, .42))):
        y = height(x, z)
        for j in range(4):
            a, h = j * 2.39, random.uniform(2.2, 4.8)
            px, pz = x + cos(a) * .2, z + sin(a) * .2
            points = [(px + cos(a) * .3 * t * t, y + h * t, pz + sin(a) * .3 * t * t)
                      for t in (0, .24, .46, .71, 1)]
            art.tube('Living culm on the woodland edge', points, [.060, .058, .045, .036, .012], woodland.leaf[:3], i * 21 + j, 8)
            for branch in (2, 3, 4):
                position = points[branch]
                woodland.spray(*position, .58, random, a + branch, 2)
    for center in ((-.94, 4.15), (-.74, 2.09), (2.27, -6.07), (5.64, -3.87), (7.65, 3.19), (.44, 10.03)):
        x, z = center
        for i in range(5):
            wx = x + random.uniform(-.54, .54)
            wz = z + random.uniform(-.56, .52)
            woodland.fern(wx, wz, random.uniform(.31, .69), i)


def ginkgo_grove(x, z):
    local = Random(1988)
    height_at_foot = height(x, z) - .13
    wood = woodland.bark[:3]
    bark = [(x + .30 * (t ** 1.3), height_at_foot + 6.9 * t, z - .20 * sin(t * 2.8))
            for t in (0, .055, .14, .24, .36, .52, .69, .84, 1)]
    art.tube('Old ginkgo trunk with a broad foot', bark,
             [.76, .65, .54, .47, .38, .31, .25, .18, .06], wood, 3254, 46)
    verts, faces, colors = [], [], []
    for i in range(13):
        a = i * 2.399
        high = 2.6 + .30 * i
        length = 3.15 - .15 * i + local.uniform(-.16, .20)
        start = Vector((x + .11, height_at_foot + high, z - .13))
        reach = Vector((cos(a) * length, .7 + .13 * (i % 3), sin(a) * length))
        branch = [start + reach * t + Vector((0, t * t * .63, 0)) for t in (0, .17, .38, .63, .84, 1)]
        art.tube('Branching ginkgo scaffold', branch, [.29, .25, .19, .12, .074, .018], wood, 5100 + i, 12)
        for j in range(2, 6):
            for side in (-1, 1):
                stem = branch[j]
                direction = a + side * 1.12
                spread = (1.0 - (j-2) * .11) * local.uniform(.60, 1.08)
                extension = Vector((cos(direction) * spread, spread * .29, sin(direction) * spread))
                art.tube('Fine ginkgo twig', [stem, stem + extension * .52, stem + extension],
                         [.062, .036, .009], wood, 6811 + i * 16 + j * 2 + side, 7)
                for k in range(76):
                    nucleus = stem + extension * local.uniform(.32, 1.26)
                    p = nucleus + Vector((local.uniform(-.44, .44), local.uniform(-.22, .23), local.uniform(-.42, .42)))
                    yaw, size = local.uniform(0, 2 * pi), local.uniform(.063, .146)
                    axis = Vector((cos(yaw), local.uniform(-.33, .29), sin(yaw)))
                    lateral = Vector((-sin(yaw), local.uniform(-.38, .22), cos(yaw)))
                    n = len(verts)
                    verts.extend((p, p + axis * size * .40 + lateral * size * .58,
                                  p + axis * size * .94 + lateral * size * .61,
                                  p + axis * size * 1.16 + lateral * size * .26,
                                  p + axis * size * .96,
                                  p + axis * size * 1.16 - lateral * size * .26,
                                  p + axis * size * .94 - lateral * size * .61,
                                  p + axis * size * .40 - lateral * size * .58))
                    shade = local.randrange(len(ginkgo_colors))
                    faces.extend((n, n + k, n + k + 1) for k in range(1, 7))
                    colors.extend([shade] * 6)
    art.mesh('Light through individual ginkgo fans', verts, faces, ginkgo_colors, colors)
    for i, a in enumerate((.55, 2.85, 3.90, 5.45)):
        reach = Vector((cos(a), .35, sin(a)))
        root = Vector((x, height_at_foot + .42, z))
        tip = root + reach * 1.29
        tip.y = height(tip.x, tip.z) -.018
        art.tube('Ginkgo root buttress', [root, root.lerp(tip, .34), root.lerp(tip,.71), tip],
                 [.20,.17,.084,.027], wood, i + 4400, 12)
    for i in range(3):
        base = Vector((x - .55, height_at_foot + .24, z + .12 * i))
        art.tube('Small upright basal shoot', [base, base + Vector((-.18, .34, .08)),
                 base + Vector((-.29 - .09 * i, .91 + .17 * i, .34))], [.10,.078,.023], wood, i + 7842, 10)


def lantern_posts():
    for x, z, slant, scale in ((-2.43, 3.83, -1, .70), (-.56, 9.92, 1, .86)):
        base_x = x + slant * .53
        footing = height(base_x, z)
        top = height(x, z) + 1.73 + scale * .63
        art.box('Lantern post base', (base_x, footing + .10, z), (.32, .20, .34), woodland.slate[1], .04)
        art.box('Dark cypress lantern post', (base_x, (top + footing) * .5, z),
                (.118, top - footing, .132), woodland.wood[2], .016)
        woodland.beam('Lantern hanger', (base_x, top, z), (x, top, z), .091, woodland.wood[1])
        woodland.beam('Mortised lantern brace', (base_x, top - .44, z), (x - .06 * slant, top, z), .061, woodland.wood[0])


def dressing_library():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(frontend / 'public/story/route-models.glb'))
    templates = set(bpy.data.objects) - before
    lookup = {obj.name: obj for obj in templates if obj.type == 'EMPTY'}

    def duplicate(source, parent):
        instance = source.copy()
        bpy.context.collection.objects.link(instance)
        instance.parent = parent
        for child in source.children:
            if child in templates:
                duplicate(child, instance)
        return instance

    for index, (label, key, x, z, turn, scale) in enumerate(layout['placements']):
        if key == 'Ginkgo':
            ginkgo_grove(x, z)
            continue
        prop = duplicate(lookup[key], None)
        prop.name = f'{label.title()} · {key} {index}'
        y = height(x, z)
        if label == 'market':
            y = 1.41
        elif key == 'Lantern':
            y += 1.73
        elif key == 'Wheel':
            y += .38
        prop.location = art.blender((x, y, z))
        prop.rotation_mode = 'XYZ'
        prop.rotation_euler = (0, 0, turn)
        prop.scale = (scale,) * 3
    for obj in templates:
        bpy.data.objects.remove(obj, do_unlink=True)


def main():
    woodland.open_for_tree = open_for_tree
    woodland.terrain()
    woodland.path_and_banks()
    woodland.forest()
    woodland.grass_tufts()
    woodland.shelter()
    finish_trail()
    make_overlook()
    stages()
    lantern_posts()
    dressing_library()
    art.merge_groups()
    output = Path(sys.argv[-1]).resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_yup=True,
                             export_apply=True, export_draco_mesh_compression_enable=True,
                             export_draco_position_quantization=16, export_draco_texcoord_quantization=14)


if __name__ == '__main__':
    main()
