# Sites 发布

### 同站展示三维分支

`ui/tianmu-scene-transitions` 的本地入口是 `/?demo=1`。与其他课程首页共用站点时，演示入口为 `/woodland/`。该入口用哈希路由保存研学位置，直接刷新也会进入三维版。构建时设置 `VITE_DEMO_MODE=true` 和 `VITE_SHARED_GUIDE_AI=true`。在这条分支的仓库根目录运行：

```powershell
node platform/hosting/mount-woodland.mjs <现有站点源码检出目录>
```

该命令把已构建的前端挂到课程旁边，复用内容相同的照片与课程资源。独立光影室使用 `/woodland/outdoor-studio.html`，它与三维样章共用当前构建的资源。原首页或共享资源若发生内容冲突，命令会在写入前报告冲突文件。完成后按原站点的发布流程打包。下次更新三维演示时，在同一检出目录再次运行即可。

在原 Site 上以 Worker 提供 `/api/v1/guide/ask`，Vue 页面和全部课程素材作为 `dist/client` 静态资源发布。浏览器使用本机学习档案，对话保存在当前浏览器的学习反馈中。托管版 AI 统一使用服务端课程配置，访客无需填写 Key。

Sites 运行时密钥：`GEOVR_AI_API_KEY`（secret）；模型：`GEOVR_AI_MODEL`，默认 `ecnu-plus`。上游地址固定为 chatECNU 官方 HTTPS 接口，密钥不会发给浏览器或写入构建产物。

发布前用 `VITE_DEMO_MODE=true VITE_SHARED_GUIDE_AI=true` 构建前端；从后端 `guide.py` 导出助学提示词、从 `catalog.py` 导出课程知识卡到服务端 `course-data.mjs`，并加入本次构建的 `indexHtml`。复制此 Worker 和课程数据到 `dist/server`，保留原 Site ID，移除静态站点配置，按照 Sites 源码同步及发布流程打包部署。

请求限制为 1200 字问题、最近 6 条历史和有长度限制的课程上下文；上游超时 25 秒。Worker 内存中按 IP 限制并发和短时连发，仅用于减少重复点击，不是持久化额度控制。公开站点的访客调用会消耗课程 Key 的额度。
