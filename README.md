# 天目寻境 · 三维分支

在 `platform/tianmu-field-v2` 维护《溪桥旧影》《十三站山行》和山林光影室。同一份静态构建提供三个入口，游戏进度保存在浏览器中。

## 本地运行

需要 Node.js 22.18 或以上版本和 pnpm 10.33.2。推荐使用 Node.js 24 和支持 WebGL 2 的浏览器。

```sh
cd platform/tianmu-field-v2
pnpm install --frozen-lockfile
pnpm build
pnpm preview
```

| 入口 | 用途 |
| --- | --- |
| [溪桥旧影](http://127.0.0.1:4173/) | 自由行走、观察植物、复拍旧照 |
| [十三站山行](http://127.0.0.1:4173/trail/index.html) | 13 站、27 个交互节点、底片和回信 |
| [山林光影室](http://127.0.0.1:4173/outdoor-studio.html) | 对比松影潭和杉林溪谷、检查模型特写、导入导出光照和截图 |

[项目说明与测试](platform/tianmu-field-v2/README.md) · [团队开发工具清单](platform/tianmu-field-v2/docs/development-tools.md) · [渲染与机位](platform/tianmu-field-v2/src/rendering/README.md) · [模型与纹理重制](platform/tianmu-field-v2/docs/REBUILD.md) · [素材与署名](platform/tianmu-field-v2/docs/ASSETS.md)

## 分支协作

- `3d` 维护上述独立工程。修改三维内容时保留两章入口、光影室、测试、离线制作脚本及署名。清理前先查看工具清单，验证替代流程。
- [platform](https://github.com/Redmoon-2333/GeoVoya/tree/platform) 维护课堂平台、账号和后端。[main](https://github.com/Redmoon-2333/GeoVoya/tree/main) 集成两个项目。两套应用各有自己的入口和存档。
- 提交三维功能时将改动集中在 `platform/tianmu-field-v2/`。集成到 main 前先检查两边增量，只合入该子目录的功能提交并复核差异。不要将本分支移除旧课堂代码的提交合入 main 或 platform。
- 团队工程应在全新检出中独立构建。不要提交本机路径、凭据、私有依赖、课堂记录、未审原图或批量导出的中间文件。发布时只交付经验证的 `dist/`。
