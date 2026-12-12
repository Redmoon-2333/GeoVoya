# 天目山室外场景渲染

在 `platform/frontend` 运行 `npm run dev` 后打开 [山林光影室](http://127.0.0.1:5173/outdoor-studio.html)。先用松影潭找色调，再切到杉林溪谷检查树下、溪边和茶棚。两个场景共享当前参数。点击水面可以试涟漪。拖动鼠标转动镜头，滚轮缩放，左右方向键切换机位，H 隐藏或显示面板。

[模型近看](http://127.0.0.1:5173/outdoor-studio.html?scene=valley&shot=3) 直接进入木桥。点右上角的「返回全景」可以在两组机位之间往返，各组各自记住上一次选择。链接中的 `scene` 和 `shot` 指定地图与初始机位，手动旋转角度不会写入链接。

| 地图 | 全景编号 | 近景编号 |
| --- | --- | --- |
| 杉林溪谷 `valley` | 0–2 | 3 桥面、4 木栏、5 杜鹃、6 树根、7 枝梢、8 溪石、9 桥墩 |
| 松影潭 `pond` | 0–2 | 3 栈桥木作、4 苔石、5 秋叶、6 睡莲 |

“用当前光照走进溪谷”会把光照配置写入预览链接，沿用当前浏览器里的任务进度。自定义参数随链接传递，无需上传或登录。相机图标导出无界面的 PNG，导出的 JSON 可用作新场景的初始光照。

## 三组可移植的光照预设

在光影室点「导入」，选择下列任意 JSON。切换松影潭和杉林溪谷即可比较同一套参数在不同地形、材质与水面上的效果。点「导出光照参数」可保存修改结果。只选取需要的预设文件即可，它们不会随默认地图打包。

| 文件 | 画面 | 换地图时建议检查 |
| --- | --- | --- |
| [暮色灯影](./presets/dusk.json) | 蓝紫色天空、低角度冷光和暖灯 | 阴影里的道路是否清晰，檐下补光能否映入水中 |
| [薄雾凝翠](./presets/mist.json) | 青绿色低雾、接近饱和的湿度 | 近处轮廓和远山层次，树荫与露天地面的干湿差异 |
| [金色斜阳](./presets/honey.json) | 斜射日光、较强的林间光束 | 逆光叶片的透光效果、水面高光和木桥上的树影 |

在项目中复用一组参数，可以在场景文件中引入 JSON 并交给舞台。以下路径以 `src/course` 下的文件为例。

```ts
import dusk from '../rendering/presets/dusk.json'
import { readLook } from '../rendering/outdoor'

stage.setLook(readLook(dusk), 1.2)
```

预设只调整光线、空气和表面响应。灯笼等发光物件仍由地图创建。若场地有遮阳的大型屋顶或深谷，建议重新检查太阳方向、曝光和基准地面高度。

## 如何换地图

| 模块 | 可直接复用的内容 | 由地图提供的内容 |
| --- | --- | --- |
| [outdoor](./outdoor/index.ts) | 日光、天空、云影、低雾、光束、环境遮挡、湿度、倒影、动态投影及画质降级 | 世界坐标包围盒、地面参考高度、相机、可选 HDR 环境图和角色 |
| [woodland](./woodland/forest.ts) | 乔木、林下植物、岩石、实例批次、共享贴图及材质 | 地形采样函数、物种分布、避让区、建筑造型 |
| [光影室](../outdoor-studio/controller.ts) | 机位检查、参数调整、导出与导入 | 每张地图的观察点和视角 |
| [溪谷](../course/valleyLandscape.ts) 和 [松影潭](../outdoor-studio/pond.ts) | 两种接法，分别使用倾斜溪面和平水面 | 地形、模型和布局各自独立 |

渲染核心只依赖 Three.js。坐标约定为 Y 向上，1 单位为 1 米，使用透视相机、标准深度和 WebGL 2。包围盒包含希望获得精细阴影的活动区、树冠和建筑。很远的山峰可以放在盒外，避免浪费阴影贴图分辨率。

## 最小接入

以下示例假定已有 `renderer`、`scene`、`camera` 和自己的动画循环。相机与渲染器的尺寸由宿主管理。

```ts
import * as T from 'three'
import { createOutdoorStage, looks } from './rendering/outdoor'

const stage = createOutdoorStage(renderer, scene, camera, {
  bounds: new T.Box3(new T.Vector3(-20, 8, -25), new T.Vector3(24, 27, 21)),
  groundLevel: 10,
  look: looks.dawn,
  // 可选。省略时仍有天空、太阳和地面补光。
  environmentUrl: '/cedar-study/light.hdr',
})

function resize(w: number, h: number, school: boolean) {
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  stage.resize(school)
}

// 在第一帧前和尺寸变化时调用 resize。
// 每帧先更新角色和相机，再让 stage 完成整帧绘制。
function draw(deltaSeconds: number) {
  stage.render(Math.min(.08, deltaSeconds))
}

stage.setLook(looks.sunset, .85) // 可中途切换到另一组参数
```

光照 JSON 用 `readLook(JSON.parse(text))` 校验后传给 `stage.setLook` 或初始 `look`。颜色用六位 sRGB 十六进制，`sun` 为从地面指向太阳的方向向量，`distanceFog` 单位为每米。可使用 `stage.getLook()` 获取当前配置的独立副本。将当前设置应用于不同地图时不需要修改坐标。

### 材质

对单个材质调用 `stage.surfaces.apply(material, 'rock')`。如果从 glTF 导入模型，可遍历网格，根据美术资源的材质标签选择类型。角色的布料、皮肤和金属应分开标注。一个材质对象只绑定一种表面类型，遇到跨类型的共享材质先克隆。材质绑定在已有的 `onBeforeCompile` 之后执行，未更改全局着色器片段。

| 表面类型 | 材质 | 主要行为 |
| --- | --- | --- |
| `rock` | MeshStandardMaterial | 世界坐标三平面取样、苔斑、临水湿痕、水下抑制镜面高光 |
| `boulder` | MeshStandardMaterial | 使用模型原有的 UV、底色、法线、粗糙度和环境遮蔽，叠加潮线与苔面吸水 |
| `bark` | MeshStandardMaterial | 保留树皮 UV，叠加地衣和潮湿响应 |
| `timber` | MeshStandardMaterial | 按构件的变换轴长排列木纹，最适合单位盒和沿局部 Y 轴的梁柱实例 |
| `tile` | MeshStandardMaterial | 瓦釉的粗糙度差异、朝上瓦面雨后反光 |
| `soil` | MeshStandardMaterial | 坡面岩层、积水和遮雨 |
| `leaves`、`grass` | MeshLambertMaterial 或 MeshStandardMaterial | 叶片透光、露珠、细小三角形的颜色采样 |
| `fabric` | MeshLambertMaterial 或 MeshStandardMaterial | 逆光边缘与潮湿压暗 |

贴图按用途设置颜色空间。底色用 sRGB，法线和数据纹理用线性数据。岩石、木材等平铺纹理使用 RepeatWrapping。林地美术包的 [forestMaps](./woodland/palette.ts) 按文件共享纹理，先提供小图，再切换原图。它和内置树种依赖项目的贴图，单用 outdoor 无此依赖。

### 将林地模型放到新地图

所有模型按地图根节点的局部坐标摆放。坐标轴约定与上文相同。先创建 [Props](./woodland/batches.ts) 和 [forestMaps](./woodland/palette.ts)，在同一批中添加对象，最后调用一次 `props.finish(stage)`。不要把场景内的地图坐标、交互编号写入生成器。

| 模型 | 传入参数和接法 |
| --- | --- |
| [树木](./woodland/forest.ts) | `forestKit(stage,props,maps,ground)` 接收地面高度函数。用 `realTree(x,z,高度,非负整数编号)` 放置，偶数为杉木，奇数为阔叶木。可追加冠色、是否为林缘远树。种完后调用 `finishRoots()` 一次，把贴坡根系合并到场景。特殊老树可以直接使用 [carveBole 和 buttresses](./woodland/trunks.ts)。 |
| [岩石和蕨类](./woodland/specimens.ts) | `specimens(group,props,maps,stage)` 返回六形岩石及四种蕨丛。岩石以包围盒中心定位，尺寸为模型在三个轴上的跨度。蕨丛原点在根部。用 [bedRotation](./woodland/stone.ts) 调整坡度，用 `washGravel` 沿从水中指向岸上的线段生成片砾。 |
| [杜鹃](./woodland/blossoms.ts) 和 [林下草本](./woodland/habitat.ts) | `floweringShoot(seed)` 与 `floweringShoot(seed,true)` 共用种子并交给 `props.detail`。使用 `botanicalLeaves(stage)` 材质。`herbBeds` 读取地面、密度场和局部范围，在避让区将密度设为零。 |
| [木桥](./woodland/bridge.ts) | `footbridge` 接受两端 XZ、宽度、跨数、板数、桥面和河床高度函数。溪谷用 `ravine`，松影潭用 `pavilion`。桥面函数也应供行走和碰撞系统使用。构件颜色与木作、金属、石材分开传入。 |

下面示例放在地图的构建函数里。假定已有加入场景的 `group`、舞台 `stage`、局部高度函数 `ground`，以及木材、金属和石材三种材质。实际应用中的地形与水面可参考 [松影潭](../outdoor-studio/pond.ts)。

```ts
const props = new Props(group)
const maps = forestMaps()
const forest = forestKit(stage, props, maps, ground)
const detail = specimens(group, props, maps, stage)
forest.realTree(2, -3, 8.4, 4)
forest.finishRoots()
const anchor = new T.Vector3(2.9, ground(2.9, -2.4) - .09, -2.4)
props.add(detail.stones[0]!, detail.stone, anchor, [1.4, .86, 1.06], '#cad3ca',
  bedRotation(ground, anchor.x, anchor.z, 1.4, new T.Euler(0, .56, 0)))
footbridge(props, {
  from: [-3, 0], to: [3, 0], width: 2.2, bays: 4, boards: 24, style: 'ravine',
  deck: (x, z) => .88 + .11 * (1 - (x/3)**2), bed: ground,
}, wood, metal, granite)
props.finish(stage)
return {
  ready: Promise.all([maps.ready, detail.ready]),
  dispose() {
    detail.dispose()
    disposeWoodland(group, maps)
  },
}
```

- 上例中的木作材质可用 `joinery(maps).wood` 创建，再调用 `stage.surfaces.apply(wood,'timber')`。若使用同组的水面或额外纹理，按 [溪谷](../course/valleyLandscape.ts) 的接法传给 `disposeWoodland`。最后由宿主释放舞台。
- 每一组岩石和蕨丛只加载一份 GLB。前 2.2 秒内优先等待精细资源，超时先使用程序几何，加载成功后替换同一批实例。失败时仍保留替代形体。更换地图后，晚到的旧资源不会加回新场景。
- [远近分级](./woodland/detail.ts) 依相机位置、视角、实例大小及画质分配网格。分界处有回差，避免细小移动导致反复切换。只对不投影且不出现在倒影里的装饰物做逐实例视锥剔除。
- [素材来源和离线打包说明](../../public/woodland/credits.txt) 列出了原始文件。常规构建直接读取仓库里的 GLB 和 WebP。需要重制资源时，在前端目录运行 `node scripts/pack-woodland.mjs <原始文件目录>`。此操作将重新写入模型、贴图及加载时使用的小图。

- [睡莲](./woodland/wetland.ts) 通过 `lilyBeds(props, stage, centres, water, depth, seed)` 放置。中心点取水平面的 X、Z 坐标，后两个回调分别给出水面高度和水下深度，单位为米。用相同种子可以重现分布。

### 复用独立模型

在 `platform/frontend` 安装锁定依赖并准备 Playwright 的 Chromium 后，运行 `node scripts/export-woodland.mjs <输出目录>`。使用本机 Chrome 时，PowerShell 可先设置 `$env:PLAYWRIGHT_CHANNEL='chrome'`。命令会在本地启动临时服务，导出六个 GLB，并重新载入核对三角形数量及包围盒。目录中的同名文件会被覆盖。

- 树木、林下植物、溪谷木桥、临水栈桥、岩石和蕨类各一份。查看 `models.json` 中的分组、三角形数和尺寸。模型以米为单位，Y 轴朝上。植被与岩石按样本分组，桥按构件类别分组。
- 导出时写入木纹方向、顶点色和法线贴图所需的切线。贴图随文件保存。保留两个来源说明文件。静态模型不包含风动、水面起伏、潮湿程度、地形贴合、实时光照和远近分级。网页仍使用上述生成器和运行时小体积资源。

### 水面、跌水和人物

```ts
const geometry = new T.PlaneGeometry(12, 8).rotateX(-Math.PI / 2)
const water = stage.addWater(geometry, {
  plane: new T.Plane(new T.Vector3(0, 1, 0), -10),
  flow: [.02, .03],
  ripples: .4,
  tint: '#17534b',
})
water.position.y = 10
scene.add(water)
stage.ripple(new T.Vector3(1, 10, -2), 1)
```

- 一个舞台支持一个连续反射平面。平面按**世界坐标**描述，法向朝上，可带坡度。可使用形状不规则的网格。可选顶点属性 `shore` 为两个数，分别为水深（米）和局部水流扰动（0 到 1）。无该属性时按深水处理。
- `stage.waterMesh` 可用于拾取。`stage.ripple` 接受命中点的世界坐标和强度，最近四次扰动会沿水流漂移。低于水位但位于水面网格以外的地块仍为干地。
- 跌水用 `createCascade(stage, [{ path, width, impacts }])`。路径点从上游排到下游，`impacts` 指向落水石阶或潭面的点序号。返回的组可自由平移和旋转。调用者负责组内几何与材质的释放。
- 角色通过舞台初始化选项 `actor: { root, height, radius }` 接入，原点放在脚底，默认借用图层 30。启动前应装好角色网格。角色不参与静态投影烘存。移动装饰物可标注 `userData.outdoorDynamic = true`，精细倒影中不需要的小物件可标注 `userData.omitFromMirror = true`。

### 生命周期和性能

- 调整建筑位置、替换静态网格、改变同一平面内的水域形状后调用 `stage.invalidate()`。静态阴影、遮雨和水域遮罩将在下一帧更新。普通相机运动不需要刷新这些缓存。
- 大改活动范围、改变水面坡度或切换地图时，释放旧地图和舞台，再按新范围创建。宿主释放模型、基础材质、加载的贴图、控件和渲染器。舞台通过 `stage.dispose()` 释放自己的目标缓冲、光照、天空与水面着色器，并恢复原场景状态。
- 精细模式对半浮点画面进行深度感知的低雾、遮挡、光束和柔光合成。倒影在水面进入视野时更新，移动时通常约 30 次/秒，静止时约 7 次/秒。动态反射使用镜像相机和斜裁剪，遮雨及间接光由俯视缓存近似。多层室内、洞穴和多水位湖泊需要额外处理。
- `stage.resize(true)` 省略镜像相机、体积光、柔光和人物独立投影。支持半浮点的设备使用单采样颜色缓冲和一次轻量输出，以便切换画质时复用已有着色程序。没有浮点颜色附件的设备直接绘制到屏幕。学校设备的分辨率上限和节帧由宿主设置，示例见 [valleyWorld](../course/valleyWorld.ts)。
- [桌面测试](../../e2e/outdoor-studio.spec.ts) 覆盖双场景切换、近景机位、模型缺失回退、远近网格切换、桥面衔接、参数带入游戏、导图、无浮点扩展、无贴图的独立场地、潮湿区域及资源恢复。[步行测试](../../e2e/valley-walk.spec.ts) 覆盖两条任务路线和首帧拍照。
