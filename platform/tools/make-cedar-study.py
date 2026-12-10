"""Model the continuous Cedar Study set. Run with Blender 4.5 in background mode."""

import importlib.util
from math import atan2, cos, exp, pi, sin
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Vector


spec = importlib.util.spec_from_file_location('set_tools', Path(__file__).with_name('make-cedar-window.py'))
art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(art)
rng = Random(70316)


def open_for_tree(x, z):
    return True


def palette(prefix, colors, roughness=.8):
    return [art.material(f'{prefix} {i}', color, roughness) for i, color in enumerate(colors.split())]


earth = art.material('Study soil', '91a187', .95)
slate = palette('Study slate', 'adb4af 858f89 687772 c2c4b9', .52)
moss = palette('Moss', '627b48 76834e 54653b 747a44')
bark = palette('Study bark', 'aa9889 77675b c9b09a 4c4138')
wood = palette('Cypress', '594535 776048 382c26 8a694a', .58)
tiles = palette('Fired slate', '4f5a56 646d66 353f3d 747870', .43)
leaf = palette('Fern', '536c39 678648 425c36 829449 75844e')
needles = palette('Cedar sprays', '284633 365440 44634a 536d4e 63795a')
duff = palette('Fallen leaves', '695034 88653d 4c3f2b 927443 584c36')
brass = art.material('Tarnished brass', '9c783e', .35, .75)
iron = art.material('Wrought iron', '2e342d', .49, .55)
paper = art.material('Field notebook', 'd2ba89', .89)
ruling = art.material('Pencil marks', '675948', .86)
light = art.material('Oiled lamp paper', 'ffbb70', .55, 0, 1.8)
cloth = art.material('Oilcloth', '595c45', .94)


def center(z):
    return .45 + 1.02 * cos((z + 1.05) * .365) + .18 * sin(z * .77)


def height(x, z):
    distance = abs(x - center(z))
    banks = min(3.5, max(0, distance - 1.03))
    waves = .27 + .10 * sin(z * .61 + x * .94) + .083 * cos(x * 1.05 - z * .21)
    level = max(0, 3.0 - z) * .145
    ground = level - .20 + banks * waves + .09 * sin(x * 2.25 + z) * sin(z * 1.4)
    bench = min(1, ((x + 2.76) / 2.25) ** 4 + ((z + 1.80) / 2.25) ** 4)
    return (.27 * (1 - bench) + ground * bench) if x < -.55 and abs(z + 1.8) < 2.27 else ground


def terrain():
    count_x, count_z = 150, 251
    points = []
    faces = []
    for j in range(count_z):
        z = 38 - j * .32
        for i in range(count_x):
            x = -24 + i * .33
            points.append((x, height(x, z), z))
            if i and j:
                n = j * count_x + i
                faces.append((n - count_x - 1, n - count_x, n, n - 1))
    art.mesh('Continuous hillside', points, faces, [earth], smooth=True,
             uv=[(x * .47, z * .47) for x, y, z in points])


def stone(name, x, y, z, w, h, d, seed, slab=False, green=False):
    local = Random(seed)
    sides = 13 if slab else 10
    angle = local.uniform(-.27, .27) if slab else local.uniform(0, pi)
    corners = [(i * 2 * pi / sides + local.uniform(-.08, .08), local.uniform(.84, 1.12))
               for i in range(sides)]
    rings = [(0, .82), (.25, .95), (.75, 1), (.94, .95), (1, .79 if slab else .63)]
    verts, faces, indices = [], [], []
    for r, (high, scale) in enumerate(rings):
        for i, (a, variation) in enumerate(corners):
            power = .46 if slab else 1
            sx = (1 if cos(a) > 0 else -1) * abs(cos(a)) ** power * w * scale * variation
            sz = (1 if sin(a) > 0 else -1) * abs(sin(a)) ** power * d * scale * variation
            verts.append((x + cos(angle) * sx - sin(angle) * sz,
                          y + h * high + local.uniform(-h * .10, h * .08),
                          z + sin(angle) * sx + cos(angle) * sz))
            if r:
                start = (r - 1) * sides
                k, nxt = start + i, start + (i + 1) % sides
                faces.append((k, k + sides, nxt + sides, nxt))
                indices.append(local.choice((1, 2)) if r <= 2 else (local.choice((0, 1, 3, 4, 4, 5)) if green else local.choice((0, 0, 0, 3))))
    faces.append(tuple(range(len(verts) - 1, len(verts) - sides - 1, -1)))
    indices.append(4 if green and local.random() > .4 else 0)
    obj = art.mesh(name, verts, faces, slate + moss[:2], indices, True, [(0, 0)] * len(verts))
    layer = obj.data.uv_layers.active.data
    for face in obj.data.polygons:
        # Project onto the tread and riser separately so the cliff texture keeps its scale.
        nx, nz, ny = (abs(axis) for axis in face.normal)
        for loop in face.loop_indices:
            px, py, pz = verts[obj.data.loops[loop].vertex_index]
            u, v = (px, pz) if ny >= max(nx, nz) else (px if nz > nx else pz, py)
            layer[loop].uv = (u * .71, v * .71)


def path_and_banks():
    for j in range(41):
        z = 13.52 - j * .535
        x = center(z)
        w = rng.uniform(.72, .99)
        offset = rng.uniform(-.12, .12)
        if j in (1, 3, 6, 8, 11, 12, 15, 19, 21, 24, 26):
            cut = rng.uniform(-.22, .21)
            pieces = [(-w, cut - .025), (cut + .023, w)]
        else:
            pieces = [(-w, w)]
        for left, right in pieces:
            px = x + (left + right) * .5 + offset
            stone('Hand-set split tread', px, height(px, z) - .206, z,
                  (right - left) * .5, rng.uniform(.33, .39), rng.uniform(.275, .35),
                  rng.randrange(800000), slab=True)
        for side in (-1, 1):
            if rng.random() < .86:
                px = x + side * rng.uniform(1.13, 1.46)
                stone('Mossed path shoulder', px, height(px, z) - .156, z, rng.uniform(.22, .44),
                      rng.uniform(.22, .39), rng.uniform(.25, .54), rng.randrange(800000), green=True)
    for _ in range(165):
        z = rng.uniform(-19, 18)
        x = center(z) + rng.choice((-1, 1)) * rng.uniform(1.27, 8)
        if -4.8 < x < -.86 and -3.9 < z < -.20:
            continue
        w = rng.uniform(.07, .61)
        stone('Weather-fractured rock', x, height(x, z) - w * .39 - .067, z, w, w * rng.uniform(.47, 1.7),
              w * rng.uniform(.63, 1.67), rng.randrange(800000), green=True)
    for i in range(4):
        x, z = -1.12 - i * .30, .48 - i * .20
        stone('Short approach to the shelter', x, height(x, z) - .089, z, .38, .20, .24, 6637 + i, slab=True)


def cedar(x, z, tall, radius, seed, foreground=False):
    local = Random(seed)
    foot = height(x, z) - .06
    sides, rows = (104, 85) if foreground else (28, 27)
    grooves = [local.uniform(.016, .096) for _ in range(sides)]
    root_phase = local.uniform(0, 6.28)
    drift = local.uniform(-.9, .9)
    verts, faces, indices, uv = [], [], [], []
    for j in range(rows):
        t = j / (rows - 1)
        shift = tall * t ** 1.58 * .11
        radial = radius * (1.01 - .89 * t) ** .93
        y = foot + tall * t
        for i in range(sides + 1):
            a = (i % sides) / sides * 2 * pi
            crests = (.13 * sin(a * 13 + t * 9 + .4 * sin(t * 37)) +
                      .055 * cos(a * 31 - t * 24) + grooves[i % sides] * sin(a * 65 + t * 55))
            flare = (.24 + .32 * cos(a * 6 + root_phase) ** 4) * exp(-t * 41)
            r = radial * (1 + flare + crests + .13 * sin(a * 4 + t * 13))
            verts.append((x + cos(a) * r + drift * shift, y + .02 * cos(a * 17 + t * 69), z + sin(a) * r + .38 * shift))
            uv.append((2 * pi * radius * i / sides * .72, y * .76))
            if j and i:
                k = j * (sides + 1) + i
                faces.append((k - sides - 2, k - 1, k, k - sides - 1))
                tint = (1 if crests < -.10 else 2 if crests > .12 else 0) if foreground else int(i % 6 == 0)
                if t < .065 and sin(a * 5 + t * 41) + .34 * cos(a * 17 + t * 69) > t * 22 - .28:
                    tint = 4 + (i % 3 == 0)
                indices.append(tint)
    art.mesh('Furrowed mature cedar', verts, faces, bark + moss[:2], indices, True, uv)
    if foreground:
        for i in range(9):
            a = root_phase + i / 9 * 2 * pi + local.uniform(-.23, .23)
            length = radius * local.uniform(1.52, 2.88)
            curve = []
            widths = []
            for j in range(16):
                t = j / 15
                # Start the root inside the trunk so its cross-section never shows.
                distance = radius * .39 + t * length
                px = x + distance * cos(a + .22 * sin(t * 4 + i))
                pz = z + distance * sin(a + .22 * sin(t * 4 + i))
                ground = height(px, pz)
                root_y = foot + (ground - foot) * min(1, t * 2.8)
                curve.append((px, root_y + radius * (.77 * (1 - t) ** 2.55 -.055), pz))
                widths.append(radius * (.31 * (1 - t) ** 1.24 + .012))
            art.tube('Exposed twisted buttress root', curve, widths, bark[:3], seed + i, 16)
    for i in range(7 if foreground else 5):
        t = .48 + i * .062
        a = local.uniform(0, 6.28)
        y = foot + tall * t
        length = tall * local.uniform(.18, .32) * (1 - (t - .45) * 1.25)
        dx, dz = cos(a) * length, sin(a) * length
        points = [(x + drift * tall * t ** 1.58 * .11 + dx * j / 6,
                   y + (.6 * (j / 6) ** 2 - .18 * j / 6) * length,
                   z + .38 * tall * t ** 1.58 * .11 + dz * j / 6) for j in range(7)]
        art.tube('Sweeping cedar branch', points, [radius * (.37 * (1 - j / 6) ** 1.3 + .017)
                 for j in range(7)], bark[:3], seed + i, 10 if foreground else 7)
        for j in range(3 if foreground else 4, 7):
            px, py, pz = points[j]
            spray(px, py, pz, length * local.uniform(.29, .43), local, a + j * 1.7, 3 if foreground else 1)


def spray(x, y, z, width, local, angle, branches=4):
    origin = Vector((x, y, z))
    verts, faces, colors = [], [], []
    for j in range(branches * 2 + 1):
        direction = angle + (j - branches) * .47 + local.uniform(-.18, .18)
        axis = Vector((cos(direction), local.uniform(-.36, .20), sin(direction)))
        side = Vector((-sin(direction), 0, cos(direction)))
        length = width * local.uniform(.56, 1.66)
        for k in range(1, 11):
            t = k / 11
            point = origin + axis * length * t + Vector((0, length * .19 * sin(t * pi), 0))
            for sign in (-1, 1):
                aim = point + side * sign * length * (.07 + .32 * sin(t * pi)) * local.uniform(.65, 1.2) + axis * length * .14
                middle = (point + aim) / 2
                n = len(verts)
                verts.extend((point, middle - axis * length * .10, aim,
                              middle + axis * length * .07 + Vector((0, .029 * length, 0))))
                faces.extend(((n, n + 1, n + 2), (n, n + 2, n + 3)))
                shade = local.choice((0, 1, 1, 2, 2, 3, 4))
                colors.extend((shade, shade))
    art.mesh('Feathered cedar foliage', verts, faces, needles, colors)


def fern(x, z, size, cluster):
    base = Vector((x, height(x, z) - .015, z))
    verts, faces, colors = [], [], []
    for i in range(rng.randint(5, 8)):
        a = i * 2 * pi / 7 + rng.uniform(-.25, .25) + cluster
        axis = Vector((cos(a), 0, sin(a)))
        side = Vector((-sin(a), 0, cos(a)))
        length = size * rng.uniform(.67, 1.13)
        rise = rng.uniform(.48, .87)
        points = [base + axis * (length * t ** 1.75) + Vector((0, length * (rise * sin(t * pi * .78) + .18 * t), 0))
                  for t in (j / 14 for j in range(15))]
        for j in range(1, len(points)):
            point = points[j]
            previous = points[j - 1]
            t = j / len(points)
            n = len(verts)
            verts.extend((previous - side * size * .009, previous + side * size * .009,
                          point + side * size * .006, point - side * size * .006))
            faces.append((n, n + 1, n + 2, n + 3))
            colors.append(3)
            for sign in (-1, 1):
                span = length * sin(pi * t) ** .85 * rng.uniform(.16, .26)
                direction = side * sign
                tip = point + direction * span + axis * length * (.065 + .085 * t)
                tip.y -= span * .28
                n = len(verts)
                verts.extend((point, point + direction * span * .41 - axis * span * .19,
                              tip, point + direction * span * .64 + axis * span * .33,
                              point + direction * span * .58 + Vector((0, span * .12, 0))))
                faces.extend(((n, n + 1, n + 4), (n + 1, n + 2, n + 4), (n + 2, n + 3, n + 4), (n + 3, n, n + 4)))
                shade = rng.choice((0, 1, 2, 3, 4))
                colors.extend((shade, shade, shade, (shade + 1) % 5))
    art.mesh('Hand-shaped fern fronds', verts, faces, leaf, colors)


def forest():
    landmarks = [(2.86, -.18, 13.6, .84), (-3.48, 4.45, 15, .61), (4.67, 5.70, 14, .52),
                 (-4.9, -5.5, 16, .57), (3.52, -5.65, 14, .57), (-2.8, -10.5, 16, .51)]
    for i, (x, z, tall, radius) in enumerate(landmarks):
        cedar(x, z, tall, radius, 317 + i * 971, True)
    for j in range(112):
        x = rng.uniform(-21, 19)
        z = rng.uniform(8.2, 31) if j % 3 == 0 else rng.uniform(-32, -5.9) if j % 3 == 1 else rng.uniform(-8, 14)
        if (open_for_tree(x, z) and abs(x - center(z)) > (4.5 if -6 < z < 8 else 1.62)
                and all((x - px) ** 2 + (z - pz) ** 2 > 2.5 for px, pz, _, _ in landmarks)):
            cedar(x, z, rng.uniform(9.5, 18.7), rng.uniform(.16, .43), 4628 + j * 39)
    for j in range(142):
        z = rng.uniform(-17, 17)
        x = center(z) + rng.choice((-1, 1)) * rng.uniform(1.16, 7.2)
        if not (-4.55 < x < -.90 and -3.9 < z < -.42):
            fern(x, z, rng.uniform(.19, .84), j)
    for x, z, size in ((-1.36, 5.9, .85), (1.41, 5.62, 1.02), (2.42, 4.6, 1.22),
                       (3.55, 1.11, .68), (-.96, -1.03, .54), (.25, -3.4, .56), (2.22, -2.28, .81)):
        fern(x, z, size, .65)
    for j in range(96):
        z = rng.uniform(-23, 26)
        x = center(z) + rng.choice((-1, 1)) * rng.uniform(1.9, 12)
        if -4.85 < x < -.85 and -4.15 < z < .45:
            continue
        y = height(x, z)
        width = rng.uniform(.28, .81)
        spray(x, y + width * .33, z, width, rng, rng.uniform(0, 6.28), 2)
        spray(x, y + width * .53, z, width * .82, rng, rng.uniform(0, 6.28), 2)
    for x, z in ((-2.0, 4.3), (3.85, -2.52), (1.83, -6.05)):
        points = [(x + j * .24, height(x + j * .24, z + j * .125) + .12, z + j * .125) for j in range(10)]
        art.tube('Fallen cedar limb', points, [.16 - .009 * j for j in range(10)], bark[:3], 3147, 18)
    points, faces, colors = [], [], []
    for i in range(2700):
        z = rng.uniform(-14, 8)
        x = center(z) + rng.choice((-1, 1)) * rng.uniform(.93, 5)
        if -4.55 < x < -.9 and -3.6 < z < -.55:
            continue
        y = height(x, z) + .018
        length, a = rng.uniform(.032, .118), rng.uniform(0, 2 * pi)
        dx, dz = cos(a) * length, sin(a) * length
        n = len(points)
        points.extend(((x - dx, y, z - dz), (x - dz * .34, y + length * .13, z + dx * .34),
                       (x + dx, y + length * .18, z + dz), (x + dz * .36, y + length * .08, z - dx * .36)))
        faces.append((n, n + 1, n + 2, n + 3))
        colors.append(rng.randrange(5))
    art.mesh('Wet cedar needles and leaf litter', points, faces, duff, colors)


def grass_tufts():
    local = Random(40931)
    vertices, faces, colors = [], [], []
    for _ in range(880):
        z = local.uniform(-9.5, 13)
        edge = center(z)
        x = edge + local.choice((-1, 1)) * local.uniform(.94, 5.7)
        if -4.72 < x < -.90 and -3.76 < z < .89:
            continue
        if sin(x * 2.23 + z * .60) + .56 * cos(z * 2.38) < -.26:
            continue
        for _ in range(local.randint(6, 12)):
            px, pz = x + local.uniform(-.105, .105), z + local.uniform(-.105, .105)
            y = height(px, pz) -.022
            size, a = local.uniform(.055, .28), local.uniform(0, 2 * pi)
            base = Vector((px, y, pz))
            outward = Vector((cos(a), 0, sin(a)))
            side = Vector((-sin(a), 0, cos(a))) * size * local.uniform(.026, .054)
            mid = base + outward * size * .23 + Vector((0, size * .65, 0))
            tip = base + outward * size * .51 + Vector((0, size, 0))
            i = len(vertices)
            vertices.extend((base - side, base + side, mid + side * .52, mid - side * .52, tip))
            faces.extend(((i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)))
            shade = local.choice((0, 1, 2, 4))
            colors.extend((shade, shade))
    art.mesh('Fine sedge along the wet woodland floor', vertices, faces, leaf, colors)


def beam(name, start, end, width, material, bevel=.015):
    a, b = Vector(art.blender(start)), Vector(art.blender(end))
    obj = art.box(name, (0, 0, 0), (width, (b - a).length, width), material, bevel)
    obj.location = (a + b) * .5
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = (b - a).to_track_quat('Z', 'Y')


def shelter():
    cx, cz, deck = -2.76, -1.79, .40
    for dx in (-1.32, 1.32):
        for dz in (-.95, .95):
            x, z = cx + dx, cz + dz
            stone('Granite post footing', x, .236, z, .245, .28, .237, int(124 * (x + 8) + 51 * z))
            art.box('Squared cypress post', (x, 1.62, z), (.17, 2.37, .17), wood[0], .017)
            for y in (.54, 2.54):
                art.box('Post shoulder collar', (x, y, z), (.228, .097, .223), wood[2], .009)
            for sign in (-1, 1):
                beam('Diagonal mortised knee', (x, 2.21, z), (x + sign * .41, 2.82, z), .091, wood[1])
    for i in range(18):
        x = cx - 1.48 + i * .174
        art.box('Gapped floorboards', (x, deck, cz), (.162, .104, 2.24), wood[i % 3], .013)
    for dz in (-.96, .96):
        art.box('Lapped roof plate', (cx, 2.79, cz + dz), (3.44, .20, .20), wood[2], .029)
        art.box('Floor sill', (cx, .35, cz + dz), (3.04, .19, .20), wood[2], .021)
    for i in range(13):
        x = cx - 1.68 + i * .28
        for direction in (-1, 1):
            beam('Visible roof rafters', (x, 2.70, cz + direction * 1.35), (x, 3.51, cz), .089, wood[1])

    def ridge(t):
        return 3.67 - .94 * t + .16 * t ** 4

    for direction in (-1, 1):
        for column in range(23):
            x = cx + (column - 11) * .158
            tip_raise = .16 * abs((column - 11) / 11) ** 5
            for row in range(8):
                t = row / 8
                vertices, faces = [], []
                for delta in (-.022, .039, .117, .163):
                    k = t + delta
                    for j in range(7):
                        across = j / 6 * 2 - 1
                        mx = x + across * .089
                        vertices.append((mx, ridge(k) + (.051 if column % 2 else .026) * (1 - across ** 2)
                                         + tip_raise + (0.022 if delta == .163 else 0), cz + direction * k * 1.40))
                        if j and len(vertices) > 7:
                            n = len(vertices) - 1
                            face = (n - 8, n - 7, n, n - 1)
                            faces.append(face if direction < 0 else tuple(reversed(face)))
                art.mesh('Overlapped rain-rounded roof tile', vertices, faces, [tiles[rng.choice((0, 0, 1, 2, 3))]], smooth=True)
    for i in range(21):
        x = cx - 1.73 + i * .173
        art.box('Ridge cap', (x, 3.70 + .12 * abs(i / 10 - 1) ** 5, cz), (.185, .132, .17), tiles[i % 3], .041)

    for dx in (-1.0, .60):
        for dz in (-.55, .13):
            art.box('Writing table legs', (cx + dx, .88, cz + dz), (.068, .90, .068), wood[2], .008)
    for i in range(6):
        art.box('Writing table oiled planks', (cx - .19, 1.34, cz - .60 + i * .177), (1.92, .084, .167), wood[i % 2], .009)
    art.box('Specimen notebook binding', (cx - .01, 1.405, cz + .13), (.64, .037, .41), wood[2], .009)
    for x in (cx - .167, cx + .147):
        art.box('Open field notebook', (x, 1.429, cz + .129), (.299, .027, .386), paper, .009)
        for i in range(10):
            art.box('Handwritten notes', (x - .036, 1.446, cz -.015 + i * .029),
                    (rng.uniform(.09, .209), .0015, .0025), ruling, 0)
    art.box('Specimen tray', (cx - .69, 1.422, cz - .07), (.33, .077, .43), cloth)
    art.box('Survey bench', (cx + .03, .924, cz + .69), (1.48, .11, .32), wood[0])
    for x in (cx - .56, cx + .61):
        art.box('Survey bench supports', (x, .65, cz + .65), (.092, .43, .22), wood[2])

    for lamp_x, lamp_z in ((cx + 1.08, cz + .97), (cx - 1.15, cz - .73)):
        y = 2.325
        art.box('Lantern suspension', (lamp_x, 2.65, lamp_z), (.019, .34, .019), iron, .008)
        art.box('Glowing oiled paper panes', (lamp_x, y, lamp_z), (.218, .29, .212), light, .032)
        for sy in (-1, 1):
            art.box('Blackened lantern caps', (lamp_x, y + sy * .169, lamp_z), (.279, .062, .279), iron, .018)
        for sx in (-1, 1):
            for sz in (-1, 1):
                art.box('Lacquered lantern frame', (lamp_x + sx * .107, y, lamp_z + sz * .107), (.021, .34, .021), iron, .007)
        for iz in (-1, 1):
            art.box('Brass lantern bands', (lamp_x, y + iz * .059, lamp_z), (.228, .014, .229), brass, .004)


def main():
    terrain()
    path_and_banks()
    forest()
    grass_tufts()
    shelter()
    art.merge_groups()
    bpy.ops.export_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()), export_format='GLB',
                             export_yup=True, export_apply=True, export_materials='EXPORT',
                             export_draco_mesh_compression_enable=True,
                             export_draco_position_quantization=16, export_draco_texcoord_quantization=14)


if __name__ == '__main__':
    main()
