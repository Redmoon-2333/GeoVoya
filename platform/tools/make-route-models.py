"""Export shared architectural and botanical models for the expedition."""
import bpy
from importlib.util import module_from_spec, spec_from_file_location
from math import cos, pi, sin
from pathlib import Path
from random import Random

spec = spec_from_file_location('cedar_art', Path(__file__).with_name('make-cedar-window.py'))
art = module_from_spec(spec)
spec.loader.exec_module(art)

box, tube, plume, stone, material = art.box, art.tube, art.plume, art.stone, art.material
wood, dark, edge = art.timber, art.timber_dark, art.timber_edge
roof, roof_edge, metal, lamp = art.tile, art.tile_edge, art.metal, art.lamp
masonry = art.rock_dark
rope = material('Lashing · hemp', 'ac8a5c')
wicker = material('Basket · split bamboo', 'b08851')
silver = material('Instrument · silver bronze', '838879', .3, .53)
deep = material('Instrument · oxidized bronze', '49655d', .52, .58)
sap = material('Weathered wood · exposed orange grain', 'ab7650')
tea_colors = [material('Tea · ' + c, c, .68) for c in ('475e32', '637d3e', '758e4a', '89995c')]
gold = [material('Autumn · ' + c, c, .88) for c in ('bb8738', 'd7a847', 'e2bb5c', '91904b', 'aa6d41')]
green = [material('Bamboo · ' + c, c, .69) for c in ('647747', '8d9857', '465a3c')]


def asset(name, build):
    root = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(root)
    build()
    art.merge_groups(root)


def lantern():
    for y in (.05, .46):
        box('Stepped paper lantern cap', (0, y, 0), (.315, .06, .30), dark, .025)
    box('Waxed paper diffuser', (0, .25, 0), (.26, .39, .247), lamp, .04)
    for x in (-.136, .136):
        for z in (-.128, .128):
            box('Bent lantern corner', (x, .253, z), (.022, .39, .023), metal, .008)
    tube('Knotted lantern hanging loop', [(0, .49, 0), (.035, .57, 0), (0, .62, 0)], [.016, .016, .016], [metal], 23)


def roof_slope(half_width, z_span, base):
    for side in (-1, 1):
        for i in range(round(half_width * 15)):
            x = -half_width + (i + .5) / (round(half_width * 15)) * half_width * 2
            margin = (abs(x) / half_width) ** 5
            tube('Grey ceramic roof tiles',
                 [(x, base + .79, 0), (x, base + .40, side * z_span * .50),
                  (x, base + .09 + margin * .12, side * z_span * .89), (x, base + .08 + margin * .24, side * z_span)],
                 [.071, .079, .08, .081], [roof_edge if i % 7 == 0 else roof], i, 7)
        box('Exposed eave purlin', (0, base - .012, side * z_span * .84), (half_width * 1.85, .127, .19), edge)
    tube('Upturned ridge', [(-half_width, base + 1.03, 0), (-half_width * .84, base + .86, 0),
                            (0, base + .83, 0), (half_width * .84, base + .86, 0),
                            (half_width, base + 1.03, 0)], [.075, .09, .105, .09, .075], [roof_edge], 32)


def gateway():
    for x in (-2.06, 2.06):
        for z in (-1.05, 1.05):
            box('Stone plinth', (x, .14, z), (.45, .28, .47), masonry, .06)
            box('Dark timber column', (x, 1.56, z), (.228, 2.94, .243), wood, .03)
            box('Bracket stack', (x, 2.86, z), (.48, .14, .36), edge)
            box('Bracket stack with shoulder', (x, 2.99, z), (.33, .16, .30), dark)
    roof_slope(2.77, 1.68, 3.17)
    box('Gable screen', (0, 3.13, 0), (4.47, .19, .26), dark)


def hall():
    gateway()
    for i in range(11):
        x = (i - 5) * .37
        box('Shadowed hall wall', (x, 1.60, -1.12), (.365, 2.76, .127), dark)
        box('Carved wall moulding', (x, 1.6, -1.04), (.067, 2.58, .064), edge)
    for x in (-1.15, .15, 1.43):
        for y in (1.26, 1.50, 1.74, 1.98, 2.22):
            box('Transom lattices', (x, y, -1.03), (1.22, .037, .066), edge)
    for i in range(4):
        box('Temple step', (0, -.025 + i * .065, 1.80 - i * .27), (3.05 - i * .16, .135, .29), masonry, .037)


def rail():
    for x in (-1.01, 1.01):
        box('Fence posts', (x, .49, 0), (.14, .99, .16), wood, .022)
        box('Railing end cap', (x, 1.015, 0), (.19, .055, .195), edge)
    for y in (.46, .85):
        box('Fence rails', (0, y, 0), (1.99, .084, .09), edge, .017)
    for x in (-.65, -.322, 0, .322, .65):
        box('Lashing stile', (x, .66, .01), (.036, .425, .043), dark, .012)


def desk():
    for x in (-1.28, 1.28):
        for z in (-.47, .47):
            box('Inset cabinet leg', (x, .43, z), (.14, .86, .148), wood)
    box('Worktable upper surface', (0, .91, 0), (2.85, .12, 1.19), edge, .026)
    box('Drawer body', (0, .68, 0), (2.59, .23, .83), dark)
    for x in (-.75, .75):
        box('Drawer front', (x, .68, .486), (1.22, .178, .056), wood)
        box('Inset drawer pull', (x, .69, .542), (.22, .044, .083), metal, .02)


def wheel():
    for radius, mat in ((.57, deep), (.43, silver)):
        rings = [(radius * cos(i * pi / 12), .71 + radius * sin(i * pi / 12), .15) for i in range(25)]
        tube('Machined sight ring', rings, [.048] * len(rings), [mat], 32, 7)
    for i in range(8):
        a = i * pi / 4
        tube('Setting dial tick', [(.48 * cos(a), .71 + .48 * sin(a), .195),
                                     (.56 * cos(a), .71 + .56 * sin(a), .195)], [.015, .015], [metal], i, 6)
    box('Sight base', (0, .13, -.09), (1.23, .225, .42), dark, .035)


def basket():
    for i in range(6):
        y = .05 + i * .06
        r = .33 + i * .018
        points = [(r * cos(j * pi / 12), y + .013 * sin(j * pi / 2), r * sin(j * pi / 12)) for j in range(25)]
        tube('Woven rattan rim', points, [.019 + (i == 5) * .007] * 25, [wicker if i % 2 else rope], i, 5)
    for i in range(24):
        a = i * pi / 12
        tube('Split bamboo ribs', [(.33 * cos(a), .06, .33 * sin(a)), (.415 * cos(a), .35, .415 * sin(a))],
             [.013, .014], [wicker], i, 5)
    for i in range(15):
        r, a = (i % 5) * .067, i * 2.39
        plume(r * cos(a), .22, r * sin(a), .096, .077, .088, i + 21, tea_colors[i % len(tea_colors)])


def bamboo():
    for i, (x, z, h) in enumerate([(0, 0, 5.1), (.32, -.16, 4.63), (-.26, -.23, 5.65)]):
        centers = [(x + .27 * f ** 2, f * h, z - .23 * f ** 2) for f in (0, .2, .4, .6, .8, 1)]
        tube('Bamboo cane', centers, [.067, .058, .053, .046, .040, .024], [green[i % 3]], 10 + i, 8)
        for j in range(1, 7):
            f = j / 8
            bx, bz = x + .27 * f ** 2, z - .23 * f ** 2
            tube('Raised culm node', [(bx, f * h, bz), (bx, f * h + .035, bz)], [.062 - j * .004, .060 - j * .004],
                 [green[1]], j, 8)
            if j >= 3:
                spread = .48 if (i + j) % 2 else -.54
                tube('Bamboo side branch', [(bx, f * h, bz), (bx + spread, f * h + .21, bz + .17)], [.016, .009],
                     [green[0]], j, 6)
                for leaf in range(5):
                    lx = bx + spread * (.74 + leaf * .13)
                    ly = f * h + .20 + sin(leaf * 2.4) * .19
                    lz = bz + .10 + leaf * .064
                    art.mesh('Slim bamboo leaves', [(lx, ly, lz), (lx + spread * .11, ly + .044, lz - .11),
                              (lx + spread * .62, ly - .09, lz - .18), (lx + spread * .30, ly + .029, lz - .03)],
                             [(0, 1, 2, 3)], [green[leaf % 3]])


def relic():
    tube('Exposed cedar snag', [(0, -.12, 0), (-.12, .42, .02), (.045, 1.03, 0), (.28, 2.6, -.19),
                               (.12, 4.14, -.12), (.22, 5.52, -.21)], [.96, .82, .80, .59, .43, .28],
         [art.bark, art.bark_dark, sap], 56, 29)
    for i in range(7):
        a = i * 2.399
        tube('Gnarled cedar roots', [(0, .66, 0), (.86 * cos(a), .04, .77 * sin(a)), (1.72 * cos(a), -.12, 1.61 * sin(a))],
             [.44, .26, .035], [art.bark, art.root_moss, sap], 260 + i, 13)
    for i in range(6):
        a, y = i * 2.38, 1.98 + i * .47
        tube('Rough broken branch', [(.12, y, -.12), (.91 * cos(a), y + .35, .81 * sin(a)),
                                     (1.17 * cos(a), y + .96, 1.12 * sin(a))], [.32, .205, .081],
             [art.bark, art.bark_dark, sap], 480 + i, 10)


def ginkgo():
    for i in range(4):
        a = i * 2.49
        x, z = .47 * cos(a), .42 * sin(a)
        height = 4.26 + i * .56
        tube('Basal sprout sharing the older root', [(x * .45, 0, z * .45), (x, .63, z),
             (x * 2.6, height * .64, z * 2.6), (x * 3.4, height, z * 3.4)], [.63, .44, .31, .10],
             [art.bark, art.bark_dark, art.bark_gold], i + 84, 18)
        for j in range(6):
            direction = a + j * 2.399
            px, pz = x * 2.8 + 1.29 * cos(direction), z * 2.8 + 1.27 * sin(direction)
            py = height * (.67 + .065 * j)
            tube('Ginkgo crown branches', [(x * 2.5, py - .65, z * 2.5), (px, py, pz)],
                 [.18, .031], [art.bark, art.bark_dark], j, 8)
            plume(px, py, pz, .93, .47, .84, i * 31 + j, gold[(i + j) % len(gold)])
    for i in range(7):
        a = i * 2.38
        tube('Visible old ginkgo root', [(0, .52, 0), (cos(a), .095, sin(a)), (1.72 * cos(a), -.05, 1.67 * sin(a))],
             [.39, .23, .038], [art.bark, art.root_moss, art.bark_gold], 396 + i, 11)


def tea():
    for i in range(8):
        x = ((i % 4) - 1.5) * .36
        z = -.19 if i < 4 else .18
        plume(x, .32 + .08 * sin(i * 3), z, .32, .24, .34, 1217 + i, tea_colors[i % 4])


asset('Cedar', lambda: art.cedar(0, 0, 8.0, .44, 912, True))
asset('Snag', relic)
asset('Ginkgo', ginkgo)
asset('Bamboo', bamboo)
asset('Tea', tea)
asset('Fern', lambda: art.plant(0, 0, .87, 191))
asset('Step', lambda: stone('Unglazed slate step', 0, 0, 1.06, .42, .16, 0, 705))
asset('Stone', lambda: stone('Lichen split stone', 0, 0, .90, .76, .79, .17, 305, False))
asset('Gateway', gateway)
asset('Hall', hall)
asset('Lantern', lantern)
asset('Rail', rail)
asset('Desk', desk)
asset('Wheel', wheel)
asset('Basket', basket)
art.export()
