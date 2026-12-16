# 天目寻境 · 双章公开试玩

**[打开网页版](https://tianmu-field-vr.bubblytangerine16.chatgpt.site/)** · [十三站山行](https://tianmu-field-vr.bubblytangerine16.chatgpt.site/trail/)

沿溪过桥，在树后追踪绿枝，再回到旧照的机位。这里是 GeoVoya 的独立浏览器版，不需要登录、后端、密钥、实习照片目录或课程数据库。课堂平台的启动方式见 [platform 分支](https://github.com/Redmoon-2333/GeoVoya/blob/platform/platform/README.md)。上方链接为已发布版本，本地构建另含山林光影室。

## 运行

需要 Node.js 22.18+（建议 24 LTS）、pnpm 10.33.2 和启用 WebGL 2 的现代浏览器。从仓库根目录运行：

```sh
cd platform/tianmu-field-v2
pnpm install --frozen-lockfile
pnpm build
pnpm preview
```

打开 [溪桥旧影](http://127.0.0.1:4173/) 或 [十三站山行](http://127.0.0.1:4173/trail/index.html)。先构建再预览，不要直接双击 HTML。两个章节可在封面相互切换；保存、底片和回信只留在当前浏览器、当前站点的不同本地记录中。隐私模式、清除站点数据或更换端口会影响读档。

| 入口 | 玩法 |
| --- | --- |
| 溪桥旧影 | 键鼠或触屏沿溪自由行走，可选茶棚和汀步路线；观察绿枝连接，按旧照复拍，回入口投递。辨树手记比较柳杉、银杏、细叶青冈与毛竹。 |
| 十三站山行 · 消失的树荫 | 13 站、27 个交互节点。点取、拖拽、配对、按住快门并写回信。第 15、26 项图版未就绪时显示名称及“载图中”，失败或等待 6 秒显示“未载入”；迟到的图片仍会替换图签。 |
| [山林光影室](http://127.0.0.1:4173/outdoor-studio.html) | 在溪谷的画面设置打开。对照松影潭和杉林溪谷，近看桥梁、植物和石材，调光后导出 PNG、JSON 或带着参数回到溪谷。 |

维护光影室和资产管线前，先查[团队开发工具](docs/development-tools.md)。旧版课程内的存档不会自动迁入这两个独立章节。

这是教学建模，不是实测地图或导航。相邻枝条归属、林带位置、标本比例和人物是教学示意。WebGL 浏览器版不要求头显。

## 核验与维护

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

浏览器回归默认启动本机已安装的 Chrome，使用隔离上下文；运行前先退出占用 4173 的预览进程。可用环境变量 `GEOVOYA_TEST_PORT` 指定其他非特权端口。交互时限面向硬件图形加速，纯软件渲染可能超时。

- `sites/` 与 `src/pages/ValleyWalk.vue` 是溪谷入口；`src/course/valley*.ts`、`src/course/field*.ts` 和 `src/rendering/` 管理路线、碰撞、标本与光照。
- `public-trail/` 提供山行入口、关卡、进度和教学图；`src/course/atlas*.ts`、`src/course/trail*.ts` 负责场景、交互、快门与图版。两个章节的鸟模型保留各自的停驻动画。
- 静态托管只上传 `dist/` 的完整内容，包括 `outdoor-studio.html`、`studio-assets/`、`trail/` 及两份 `credits.txt`。构建不会发布。前一份构建移至 `test-results/`，最新构建清单见 `test-results/latest.manifest.json`。
- [已上线第 2 版清单](docs/sites-v2.manifest.json)记录最初发布包，SHA-256 为 `f8acc79006fb4b02d6303ce4a28c97490fac527c65623cf71334e524629bafa5`。本目录把此前发布包的图签逻辑还原到 TypeScript，并移除未使用的照片投影属性。重编译的脚本、样式、文件名和入口可能与在线包不同；请使用本次构建清单校验。源资源由 `sites/public-assets.sha256.json` 限定，构建还核验在线版用到的 36 个图片、环境光和模型文件。
- [素材来源与使用条件](docs/ASSETS.md)。已授权素材之外，请勿将本地课程原照、学员记录或运行凭据加入本目录。
