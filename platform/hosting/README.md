# Sites 发布

在原 Site 上以 Worker 提供 `/api/v1/guide/ask`，Vue 页面和全部课程素材作为 `dist/client` 静态资源发布。浏览器使用本机学习档案，对话保存在当前浏览器的学习反馈中。托管版 AI 统一使用服务端课程配置，访客无需填写 Key。

Sites 运行时密钥：`GEOVR_AI_API_KEY`（secret）；模型：`GEOVR_AI_MODEL`，默认 `ecnu-plus`。上游地址固定为 chatECNU 官方 HTTPS 接口，密钥不会发给浏览器或写入构建产物。

发布前用 `VITE_DEMO_MODE=true VITE_SHARED_GUIDE_AI=true` 构建前端；从后端 `guide.py` 导出助学提示词、从 `catalog.py` 导出课程知识卡到服务端 `course-data.mjs`，并加入本次构建的 `indexHtml`。复制此 Worker 和课程数据到 `dist/server`，保留原 Site ID，移除静态站点配置，按照 Sites 源码同步及发布流程打包部署。

请求限制为 1200 字问题、最近 6 条历史和有长度限制的课程上下文；上游超时 25 秒。Worker 内存中按 IP 限制并发和短时连发，仅用于减少重复点击，不是持久化额度控制。公开站点的访客调用会消耗课程 Key 的额度。
