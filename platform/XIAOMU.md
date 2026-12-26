# 小目：形象、规则反馈与学习上下文

小目是一位 Q 版天目山科考员，形象包括叶芽帽、苔绿斗篷、观察本与登山靴。人物动作对应待机、庆祝、提示、思考、挥手、点头六种状态。

## 已实现

- 望闻问切首次答对跳跃并显示 `Excellent！`，重复答对只点头；答错时依次给出观察方向、材料对照和示范解析。答案判定和任务完成条件继续由程序控制。
- 观察、课程笔记、证据分析、成果与反思保存成功后给出对应反馈；请求失败时不播放保存成功反馈。
- 每次提交保存题号、实际答案、程序判题结果和时间；本机保留最近 300 次，问答附带最近 30 次。旧档案只有计数的数据不补造历史。
- 统一读取当前活动、题目/场景/课程页、五个任务的状态、课程笔记、研究计划/想法、实际记录与当前草稿。支持首页嵌入活动，不把首页地址误认为当前任务。
- 问答携带最近 6 条对话；服务模式下，服务端根据当前登录账号重新读取观察、收藏、证据分析、成果和反思，不信任客户端传来的服务端记录。演示模式使用明确标记为“本机演示档案”的浏览器记录，不与服务档案混用。
- 学生发出的每条消息都向模型发起一次请求，包括问候、课程提问和学习进度查询。课程知识卡和学情记录作为讲解依据。课程 AI 未配置时提示联系老师，连接失败时显示错误，学生可重试。
- 语音默认关闭，用户可主动开启；使用浏览器语音合成，音色与可用性取决于系统。系统偏好减少动画时取消跳跃。
- 小目回复支持 Markdown 的加粗、段落、列表、引用、表格和代码块；关闭原始 HTML 与自动图片加载，链接仅允许 HTTP(S)、mailto 和页内锚点。
- 助学提示词先定位学生本轮所指题目，再讲知识点和判断依据。上下文附带界面题序、题干和知识卡；第 5 题明确对应 H1，不用内部编号猜测题序，不直接报选项字母。

## 对话记录

每次提问与回复自动保存到当前浏览器。小目面板显示最近 30 次提问，“学习反馈 → 与小目的对话”按时间倒序分页回看全部记录，并可导出完整 Markdown。保存字段包括提问、回答、任务名称、当时的题号、时间、回答来源和失败状态，不保存 API Key。刷新会保留记录，未收到回复的提问会标注状态，不冒充成功回答。

演示档案和服务档案的对话记录分开保存。本版不做跨设备同步；浏览器清理站点数据会删除这些记录，导出文件可单独保留。旧版本仅在组件内存中保留的对话没有历史副本，无法从服务端自动补回。

## 配置生成式模型

### 全班共用课程配置

登录后，小目通过本站的 `POST /api/v1/guide/ask` 与模型对话。Sites 和 ECS 都由服务器使用课程共享密钥。老师在 Sites 运行时 secret 或 ECS 服务环境设置 `GEOVR_AI_API_KEY`，学生即可使用同一课程额度。密钥只在服务端读取，浏览器通过 `GET /api/v1/guide/config` 查看配置状态。该接口显示服务端是否配置了密钥，密钥是否仍有可用额度则由实际调用结果确定。

| 服务端配置 | 用途 |
| --- | --- |
| `GEOVR_AI_API_KEY` | 全班共享的模型服务密钥。仅设置此项即可使用 chatECNU 的默认模型。 |
| `GEOVR_AI_MODEL` | 可选。默认 `ecnu-plus`。 |
| `GEOVR_AI_BASE_URL` | 可选，仅 FastAPI 支持。默认 `https://chat.ecnu.edu.cn/open/api/v1`。Sites 和 ECS 固定使用该官方地址。 |

更新服务进程的环境变量后需重启对应服务。FastAPI 也支持用 `GEOVR_AI_API_KEY_FILE` 指向仓库外的 UTF-8 纯文本令牌文件。使用 Windows 的 `start.cmd` 时，可把该文件的绝对路径写入本机忽略的 `platform/.runtime/guide-key.path`。文件方式会在下一次提问时读取更新后的令牌。

问题、最近对话、当前学习记录和草稿片段会发往模型。服务收到完整回答后返回文字，单次上游请求超时为 25 秒。登录状态有效、输入合法但没有课程配置时，服务返回 HTTP 503。上游拒绝请求、超时或返回空回答时，服务返回 HTTP 502。学生可以保留原问题重试。

演示模式使用浏览器本机的学习记录，对话仍需要同源课程 API。Vite 开发和预览使用 API 代理。Sites 与 ECS 使用同一个研学服务模块处理提问。

### FastAPI 的个人连接

使用允许个人配置的 FastAPI 版本时，可以在小目的 **AI 设置** 中填写个人 chatECNU 密钥和模型 ID，点击 **测试并启用**。测试会先发送一条简短的连接请求。通过后，当前账号优先使用个人配置，密钥仅保存在服务端内存，服务重启后失效。移除个人配置即可恢复服务端预设。部署共享版前端时，学生使用课程统一配置。

chatECNU 使用 Bearer 认证，请求路径为 `/chat/completions`，发送 `stream: false` 并关闭思考模式。FastAPI 在配置通用兼容服务时使用 `max_completion_tokens`，远程端点须支持 HTTPS，本机回环地址支持 HTTP。[学校通用对话文档](https://developer.ecnu.edu.cn/vitepress/llm/api/completions.html)、[模型列表文档](https://developer.ecnu.edu.cn/vitepress/llm/api/models.html)、[令牌说明](https://developer.ecnu.edu.cn/vitepress/llm/authorization.html)。

## 数据边界

望闻问切的续做进度、课程笔记与研究草记保存在当前浏览器。课堂模式另向服务端保存分步答题记录，演示模式保留本机记录。FastAPI 的服务端记录归当前登录账号。服务端附带最近 20 条观察、15 条分析、8 份成果、30 条收藏，完整计数与任务完成判断仍依据全部档案。模型文本上下文限量 40000 字，单个长字段最多 3000 字，并明确标注片段；不能把未附带内容视作不存在。课程笔记与研究草记也按数量和长度截取。保存状态只说明内容已保存，不代表科学解释正确。

## 角色素材

- 交付文件：`frontend/src/assets/xiaomu-poses.png`，1536 × 1024 RGBA，3 列 × 2 行，每格 512 × 512。
- 由内置 imagegen 生成，原始 PNG 保留透明度，未对图像作额外编辑。CSS 选择格子并驱动位移/点头；不是三维骨骼动画。
- 生成提示词如下（完整记录）：

```text
Use case: game-assets. Create one original production-ready mascot sprite sheet for Xiaomu (小目), a friendly chibi fieldwork companion for a Chinese university geography learning website about Tianmu Mountain. A tiny gender-neutral human forest field researcher, enormous expressive dark brown eyes, warm cream face, chestnut bob hair, moss-green rounded hood with a small two-leaf sprout, leaf-shaped short green field cape, ivory shirt, ochre shorts, sturdy small brown hiking boots, tiny tan field notebook on a cross-body strap. Charming polished hand-painted 2D game illustration with clean dark green contours and subtle watercolor texture, readable at 90px, not a robot, not an animal. Exactly SIX full-body poses of the EXACT same character in a uniform 3 columns by 2 rows sheet: top-left neutral friendly standing; top-middle jumping with BOTH arms raised celebrating, joyful closed eyes; top-right reassuring with hand pointing toward a notebook, kind open eyes; bottom-left thoughtful looking at the open notebook; bottom-middle waving hello; bottom-right nodding proudly holding notebook to chest. Equal square cells, every character centered in its own cell at same baseline and same head/body scale, generous padding, limbs never cross cell boundaries. True transparent background in all cells, no floor, no cast shadow, no scenery, no captions, no typography, no watermarks. All six poses visible in full including leaf sprout and boots. Arrange precisely on regular grid for use as CSS background sprite.
```
