# Sites 发布

## 研学账号

课程入口保留访客学习，注册账号为普通学习身份。登录凭据使用 30 天有效的 HttpOnly 会话 Cookie。数据库存加盐口令摘要和会话摘要。在静态课程模式下，学习进度保存在当前浏览器，按已验证的账户 ID 分区；FastAPI 模式的研学档案由服务端按账号归属保存。

- Sites 发布沿用现有项目。打包脚本保留原绑定并为课程配置 D1 名称 `DB`，在构建目录中包含 `drizzle/0000_course_accounts.sql`。迁移与数据库都在服务器端。
- ECS 使用 Node 22.13 或以上。将本目录中的 `ecs/server.mjs`、`ecs/accounts-sqlite.mjs` 与生成的 `dist/` 放在发布目录，使用原 Node 启动方式，设置 `ACCOUNT_DB_PATH` 为发布目录之外的持久数据盘路径，例如 `/data/geovoya/accounts.sqlite3`。数据盘须允许运行账户写入，容器更新时复用同一卷。反向代理传递真实来源并设置与访问地址一致的 HTTPS `PUBLIC_ORIGIN`。整个 `dist/server/` 和 `dist/drizzle/` 随版本更新。
- FastAPI 随应用启动使用当前 `GEOVR_DATA_DIR` 下的 SQLite。账户接口与课程同源，开发模式可通过 Vite 的 `/api` 代理访问。

在原 Site 上以 Worker 提供 `/api/v1/guide/ask`，Vue 页面和全部课程素材作为 `dist/client` 静态资源发布。浏览器使用本机学习档案，对话保存在当前浏览器的学习反馈中。托管版 AI 统一使用服务端课程配置，访客无需填写 Key。

Sites 运行时密钥：`GEOVR_AI_API_KEY`（secret）；模型：`GEOVR_AI_MODEL`，默认 `ecnu-plus`。上游地址固定为 chatECNU 官方 HTTPS 接口，密钥不会发给浏览器或写入构建产物。

发布前用 `VITE_DEMO_MODE=true VITE_SHARED_GUIDE_AI=true` 构建前端；从后端 `guide.py` 导出助学提示词、从 `catalog.py` 导出课程知识卡到服务端 `course-data.mjs`，并加入本次构建的 `indexHtml`。复制此 Worker 和课程数据到 `dist/server`，保留原 Site ID，移除静态站点配置，按照 Sites 源码同步及发布流程打包部署。

请求限制为 1200 字问题、最近 6 条历史和有长度限制的课程上下文；上游超时 25 秒。Worker 内存中按 IP 限制并发和短时连发，仅用于减少重复点击，不是持久化额度控制。公开站点的访客调用会消耗课程 Key 的额度。
