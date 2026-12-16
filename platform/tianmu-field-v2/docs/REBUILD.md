# 溪谷与光影室的模型、贴图重制

日常开发直接使用仓库中已审核的 GLB 和 WebP。只有核查来源或重制美术资源时才运行下面的脚本。先在 `platform/tianmu-field-v2` 下执行 `pnpm install --frozen-lockfile`，准备好输入后可以离线重制。

## 首屏预览贴图

```sh
node scripts/valley-previews.mjs
```

这一步生成 11 张 WebP，包括 6 张地表、树皮、木材与岩石贴图，以及 5 张来自 `public/story/atlas-*.webp` 的缩图。其余 9 张首屏贴图由下方林地脚本生成。

原有材质来自 [Poly Haven](https://polyhaven.com/license)，适用 CC0。木材法线源图 `scripts/inputs/wood-n.jpg` 来自项目原有的 [wood_table_001](https://polyhaven.com/a/wood_table_001) 材质，仅供重制，未放入发布目录。其他输入来自 `public/cedar-study` 和 `public/story`，树形插画及素材来源见[素材与署名](ASSETS.md)。

## 林地模型与表面贴图

按[原料清单](../public/woodland/credits.txt)准备 20 个 CC0 文件。把各组文件平铺在同一个目录中，保留清单中的版本、扩展名和分辨率。下例使用已忽略的 `test-results/woodland-input`，可替换成其他本地目录。

```sh
node scripts/pack-woodland.mjs test-results/woodland-input
```

这一步输出 2 个包含远近两档细节的 GLB、9 张表面贴图和相应的 9 张首屏缩图。法线使用 OpenGL 方向，ARM 的三个通道依次存放遮蔽、粗糙度和金属度。

## 如何核对结果

每次运行都会在 `test-results` 中新建独立目录。终端会打印位置。生成的文件按仓库相对路径存放在候选目录中，脚本不会覆盖正式资源或改动校验清单。

1. 查看该目录的 `comparison.json`。`sha256` 是新文件的摘要，`current` 来自工作区现有文件，`approved` 来自 [sites/public-assets.sha256.json](../sites/public-assets.sha256.json)。三者一致才会标记为 `match: true`。
2. 原样重制应分别得到 11/11 和 20/20，全部匹配时无需复制任何文件。数量或摘要有差异时进程会返回非零状态。先复核输入来源、分辨率、锁文件与本机图像编码库，再检查差异。
3. 如需有意替换资源，逐项评审模型、原图、缩图和署名。在单独变更中同步审核所需清单与发布基线。现有构建还会校验历史发布记录及其中的视觉资源，不能只更新一份哈希或跳过构建检查。
4. 通过 `pnpm build` 验证发布内容，再运行 `pnpm exec playwright test e2e/outdoor-studio.spec.ts`，检查模型近景、远近切换、损坏模型的降级处理与光照效果。
