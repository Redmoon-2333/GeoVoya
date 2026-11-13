# 小目：形象、规则反馈与学习上下文

本版在 `ui/single-page-fieldwork` 上实现。小目是一位 Q 版天目山科考员：叶芽帽、苔绿斗篷、观察本与登山靴。人物动作对应待机、庆祝、提示、思考、挥手、点头六种状态。

## 已实现

- 望闻问切首次答对跳跃并显示 `Excellent！`，重复答对只点头；错误使用题库现有两级提示。答案判定和任务完成条件继续由程序控制。
- 观察、课程笔记、证据分析、成果与反思保存成功后给出对应反馈；请求失败时不播放保存成功反馈。
- 每次提交保存题号、实际答案、程序判题结果和时间；本机保留最近 300 次，问答附带最近 30 次。旧档案只有计数的数据不补造历史。
- 统一读取当前活动、题目/场景/课程页、五个任务的状态、课程笔记、研究计划/想法、实际记录与当前草稿。支持首页嵌入活动，不把首页地址误认为当前任务。
- 问答携带最近 6 条对话；服务模式下，服务端根据当前会话重新读取观察、收藏、证据分析、成果和反思，不信任客户端传来的服务端记录。演示模式主动连接 AI 后，则使用明确标记为“本机演示档案”的浏览器记录，不与服务档案混用。
- 无模型时，进度/当前题目/提示由规则回答，课程问题沿用审核知识包；模型不可用时自动回退，并在回答上标明来源。
- 语音默认关闭，用户可主动开启；使用浏览器语音合成，音色与可用性取决于系统。系统偏好减少动画时取消跳跃。
- 小目回复支持 Markdown 的加粗、段落、列表、引用、表格和代码块；关闭原始 HTML 与自动图片加载，链接仅允许 HTTP(S)、mailto 和页内锚点。
- 助学提示词先定位学生本轮所指题目，再讲知识点和判断依据。上下文附带界面题序、题干和知识卡；第 5 题明确对应 H1，不用内部编号猜测题序，不直接报选项字母。

## 对话记录

每次提问与回复自动保存到当前浏览器。小目面板显示最近 30 次提问，“学习反馈 → 与小目的对话”按时间倒序分页回看全部记录，并可导出完整 Markdown。保存字段包括提问、回答、任务名称、当时的题号、时间、回答来源和失败状态，不保存 API Key。刷新会保留记录，未收到回复的提问会标注状态，不冒充成功回答。

演示档案和服务档案的对话记录分开保存。本版不做跨设备同步；浏览器清理站点数据会删除这些记录，导出文件可单独保留。旧版本仅在组件内存中保留的对话没有历史副本，无法从服务端自动补回。

## 配置生成式模型

### 网页连接 chatECNU

1. 打开小目，点击 **AI 设置**。
2. 粘贴学校的 API Key；默认模型为 `ecnu-plus`。可以点击“获取可用模型”获取令牌支持的模型，或直接填写模型 ID。
3. 点击 **测试并启用**。系统先发送一条不含学习档案的简短测试请求，通过后才替换当前配置。
4. 返回对话提问。回答标为“AI 导学”时表示来自模型；接口不可用时仍保留规则与资料回答。

Key 仅在当前匿名会话对应的后端内存中保留，不写入 SQLite、日志、localStorage 或 sessionStorage，也不通过设置查询接口回传。刷新网页可继续使用；后端重启后需重新输入。浏览器只保留一个不含密钥的启用标记。更换模型可以留空 Key 复用；“移除 Key”删除个人配置；如服务端有环境预设，则恢复预设，否则回到本地规则回答。连接失败不会覆盖已有有效配置。

个人 Key 固定发送到学校官方地址 `https://chat.ecnu.edu.cn/open/api/v1`；对话使用 Bearer 认证、`POST /chat/completions`、`stream: false` 和关闭思考模式，模型列表使用 `GET /models`。依据学校[通用对话文档](https://developer.ecnu.edu.cn/vitepress/llm/api/completions.html)、[模型列表文档](https://developer.ecnu.edu.cn/vitepress/llm/api/models.html)和[令牌说明](https://developer.ecnu.edu.cn/vitepress/llm/authorization.html)实现，不向 chatECNU 发送未在该文档中确认的 `max_completion_tokens`。

`?demo=1` 页面默认仍完全离线；只有主动打开设置并连接 AI 后，才使用本地后端转发模型请求。提问时会附带本机学习记录和当前草稿，学习档案继续保存在浏览器。部署为纯静态站点时需要配置同源 `/api` 后端；Vite 开发和预览均已配置代理。

### 服务端环境预设

后端仍可读取三个环境变量作为网页个人配置之外的默认值：

| 变量 | 用途 |
| --- | --- |
| `GEOVR_AI_API_KEY` | 模型服务密钥 |
| `GEOVR_AI_BASE_URL` | 包含版本路径的兼容接口地址，如 `https://服务域名/v1`；不包含 `/chat/completions` |
| `GEOVR_AI_MODEL` | 对应服务实际支持的模型 ID |

设置后重启后端。远程地址必须是 HTTPS，本机模型允许回环地址 HTTP。通用兼容服务发送 `messages`、`stream: false` 和 `max_completion_tokens`；ChatECNU 地址使用上述学校参数。返回读取 `choices[0].message.content`。参考：[官方接口格式](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)。第三方兼容服务需实际验证其参数兼容性。网页填写的个人配置优先，且不会复用或暴露环境变量中的密钥。

调用只发生在主动提问时，不在每次点击时发生。请求超时 25 秒，网络错误、无效响应和空回答均回退。模型只能输出文字，不具备修改档案、判题或解锁任务的接口。启用后，当前学习数据和未保存草稿会随提问交给配置的模型服务。

未使用用户真实 Key 进行认证测试。学校接口协议、Key 隔离、列表获取、连接失败恢复、浏览器配置和演示档案转发通过模拟响应测试，网页内的“测试并启用”会实际验证用户提供的 Key。

## 数据边界

望闻问切进度、逐次作答、课程笔记与研究草记仍保存在当前浏览器；跨设备同步和教师班级档案未在本版引入。服务记录仍属于原有匿名会话。服务端附带最近 20 条观察、15 条分析、8 份成果、30 条收藏，完整计数与任务完成判断仍依据全部档案。模型文本上下文限量 40000 字，单个长字段最多 3000 字，并明确标注片段；不能把未附带内容视作不存在。课程笔记与研究草记也按数量和长度截取。保存状态只说明内容已保存，不代表科学解释正确。

## 角色素材

- 交付文件：`frontend/src/assets/xiaomu-poses.png`，1536 × 1024 RGBA，3 列 × 2 行，每格 512 × 512。
- 由内置 imagegen 生成，原始 PNG 保留透明度，未对图像作额外编辑。CSS 选择格子并驱动位移/点头；不是三维骨骼动画。
- 生成提示词如下（完整记录）：

```text
Use case: game-assets. Create one original production-ready mascot sprite sheet for Xiaomu (小目), a friendly chibi fieldwork companion for a Chinese university geography learning website about Tianmu Mountain. A tiny gender-neutral human forest field researcher, enormous expressive dark brown eyes, warm cream face, chestnut bob hair, moss-green rounded hood with a small two-leaf sprout, leaf-shaped short green field cape, ivory shirt, ochre shorts, sturdy small brown hiking boots, tiny tan field notebook on a cross-body strap. Charming polished hand-painted 2D game illustration with clean dark green contours and subtle watercolor texture, readable at 90px, not a robot, not an animal. Exactly SIX full-body poses of the EXACT same character in a uniform 3 columns by 2 rows sheet: top-left neutral friendly standing; top-middle jumping with BOTH arms raised celebrating, joyful closed eyes; top-right reassuring with hand pointing toward a notebook, kind open eyes; bottom-left thoughtful looking at the open notebook; bottom-middle waving hello; bottom-right nodding proudly holding notebook to chest. Equal square cells, every character centered in its own cell at same baseline and same head/body scale, generous padding, limbs never cross cell boundaries. True transparent background in all cells, no floor, no cast shadow, no scenery, no captions, no typography, no watermarks. All six poses visible in full including leaf sprout and boots. Arrange precisely on regular grid for use as CSS background sprite.
```
