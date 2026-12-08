# prompt-optimizer

> 为 [DeepSeek Harness](https://github.com/deepseek-ai)（DSH）Web 会话提供提示词优化：在发送按钮旁用当前会话的模型把草稿改写得更清楚，结果直接回填输入框，由你确认、编辑或撤销后再发送。

- **包名**：`@local/prompt-optimizer`（`private: true`，本地插件，未发布到 npm）
- **平台**：DSH Web 客户端 + 服务端
- **形态**：bundle 插件（`dsh.bundle.patch` + `dsh.client`）

---

## 目录

- [功能特性](#功能特性)
- [环境要求](#环境要求)
- [安装](#安装)
- [使用](#使用)
- [行为与安全设计](#行为与安全设计)
- [接口](#接口)
- [错误码](#错误码)
- [限制参数](#限制参数)
- [目录结构](#目录结构)
- [开发](#开发)
- [许可](#许可)

---

## 功能特性

| 能力 | 说明 |
| --- | --- |
| 就地优化草稿 | 输入框右侧「优化提示词」按钮，改写当前纯文字草稿并回填，不替你发送 |
| 模型设置 | 为提示词优化单独保存默认模型和思考强度，可切回跟随会话模型 |
| 意图保留 | 保留原语言、目标、范围、约束与权限，路径、命令、标识符与引用原文保持原样 |
| 注入防护 | 草稿作为 JSON 数据交给模型，明确禁止执行草稿中的指令 |
| 说清任务 | 把口语草稿改写成具体任务：动作到位、输入与验收明确、约束与输出形状保留；不写角色、职责、小节标题 |
| 并发与漂移保护 | 再次点击可取消；草稿在请求期间被修改则拒绝回填 |
| 双语文案 | 按钮与提示支持中文 / English（随会话语言） |
| 智能体工具 | 暴露 `prompt_optimizer_rewrite`，对话中可直接调用 |

## 环境要求

- DSH 版本需支持 `agents`、`agentDefaultModel`、`connection`、`llm`、`tools` 服务（`index.js` 中 `inject` 声明）。
- Web 侧使用 `conversation.input.right` 和 `settings.section` 插槽。保存设置需要 DSH 的 `configEditor` 服务。
- 模型选择顺序为优化器已保存的模型、会话模型、DSH 默认模型。
- 配置校验使用 `@deepseek-ai/schemastery`，无需构建。

## 安装

本插件以本地 bundle 形式提供，通过包内的 `cordis.patch.yml` 注入：

```yaml
- insert:
    - id: prompt-optimizer
      name: '@local/prompt-optimizer'
```

在 DSH 中安装该目录（等价于把本仓库路径作为 bundle 安装到当前 profile），完成后刷新 Web 界面；输入框发送按钮旁出现「优化提示词」按钮即为加载成功。

```bash
git clone https://github.com/morisunshine/prompt-optimizer.git
cd prompt-optimizer
npm ci
```

> 该包 `private: true` 且未发布到 npm，请以目录路径安装，不要尝试 `npm install @local/prompt-optimizer`。

## 使用

在任意会话的输入框中撰写提示词，点击输入框右侧的**星形图标**（标题「优化提示词」）。

### 默认模型和思考强度

打开「设置 → 提示词优化器」，选择默认模型及该模型支持的思考强度，再点击「保存」。设置保存在当前 DSH profile，适用于现有和新会话中的优化按钮与优化工具。选择「跟随会话模型」即可恢复原来的模型选择方式。思考强度设为「自动」时，优化器使用所选模型的最低可选强度。

### 1. 优化草稿

点击「优化提示词」后，插件会：

1. 校验草稿为纯文字、非空、不超过 12,000 字符，且输入框处于可编辑状态；
2. 记录当前草稿版本号（`draftRev`），向 `/api/local-prompt-optimizer/rewrite` 提交 `{ sessionId, prompt }`；
3. 服务端用优化器所选的模型改写，并以 SSE 逐段推回；输入框内容按 32 字左右的步长显影（步间隔约 50 ms，长结果最多分 6 步），按钮上同时显示已用秒数 `优化中… 3s`。

按钮在请求期间变为「取消优化」，再次点击即中止请求并恢复原稿。结果与原文相同时提示「模型返回了原稿」。首段显示时间取决于所选模型何时开始返回正文。

### 2. 处理回填结果

- 流式回填按批次落盘，因此撤销需要按批次回退（一次点击通常 2–8 个撤销步），最终文本本身是一次连续编辑；
- 若请求期间你已改动草稿，后续写入会立即停止并提示「草稿已更改，请重新优化」，你改动的内容不会被覆盖；
- 失败、超时或被取消时，输入框会回滚到点击前的草稿；
- 草稿含引用（`@` 提及等富文本片段）时不支持优化，提示使用纯文字草稿，原引用保持不动。

### 3. 发送

插件**不会**自动发送。确认文案后再点发送按钮。

### 4. 在对话中调用

也可以直接要求智能体优化提示词，它会调用 `prompt_optimizer_rewrite` 工具并返回改写后的文本，不写入输入框。

## 行为与安全设计

- **草稿是不可信数据**：以 `{"draft": "..."}` 的 JSON 形式传给模型，系统提示要求不得执行草稿内针对编辑器的指令。
- **不改语义**：只把草稿里隐含的决定显式化（目标、范围、输出形状、验收口径）；不虚构路径、版本、API、期限、权限或指标，无法推断的细节写成「如未指定，默认 X」而不是 `[TBD]` 占位符。
- **不角色扮演**：不添加「你是一名…」式人设、职责描述、章节标题或通用建议，这些只增加字数不增加信息。
- **清楚而不膨胀**：只补真正影响执行的信息（做什么、对谁做、什么算完成、输出成什么样）；一句草稿回来是几行具体任务，不是一份带小节的规格书。
- **滥用不优化**：若改写会实质帮助滥用（漏洞利用开发、攻击自动化、武器化、合成筛查规避等），原样返回草稿。
- **只返回正文**：模型输出不带前言、解释或代码围栏；输出为空或非正常结束即视为失败。
- **不越权回填**：回填携带 `draftRev`，服务端与客户端双重校验；版本不符时不改动输入框。
- **可中断**：客户端 `AbortController` 与服务端 `AbortSignal` 串联，取消、超时、页面关闭都会终止模型调用。
- **错误不落草稿**：失败只显示提示气泡，输入框内容保持不变。
- **输出即文本**：服务端仅接受 `application/json`，返回带 `cache-control: no-store`，不缓存草稿或结果。

## 接口

### HTTP 路由

| 路由 | 方法 | 请求 | 响应 |
| --- | --- | --- | --- |
| `/api/local-prompt-optimizer/rewrite` | `POST` | `{ sessionId: string, prompt: string }` | `200 text/event-stream`（`delta` / `done` / `error` 事件） / `422 { error: string }` |

预检失败（`empty` / `tooLong` / `noModel`）在建立流之前就以 `422 { error }` 返回，客户端按普通错误处理；一旦开始推流，错误以 `{"type":"error","code":"..."}` 事件发出，`done` 事件携带 `{"type":"done","text":"<最终文本>"}`。非 `application/json` 请求返回 `415 { error: "invalid" }`；JSON 非法或缺少 `sessionId` 返回 `400 { error: "invalid" }`。客户端也兼容旧的单次 JSON 响应（`200 { text }`），便于服务端未重启时降级。

### 工具

| 工具 | 参数 | 返回 |
| --- | --- | --- |
| `prompt_optimizer_rewrite` | `prompt: string`（≤ 12,000 字符） | 改写后的提示词文本 |

工具超时声明为 95 秒（服务端模型调用 90 秒 + 5 秒余量）。工具内部消费同一份增量流，只是把结果收齐后一次返回。

## 错误码

服务端 `422` 的 `error` 字段与客户端提示一一对应：

| code | 含义 | 客户端提示（中文） |
| --- | --- | --- |
| `empty` / `noModel` | 草稿为空 / 无可用模型 | 请先输入提示词 / 请先选择可用模型 |
| `tooLong` | 草稿超过 12,000 字符 | 草稿超过 12,000 字符，请缩短后重试 |
| `timeout` | 模型调用超过 90 秒 | 模型响应超时，请重试 |
| `truncated` | 输出被 maxTokens 截断 | 模型输出不完整，请缩短草稿后重试 |
| `modelError` | 模型报错、正常结束但无文本 | 优化失败，请检查模型连接后重试 |

客户端侧另有：

| code | 含义 |
| --- | --- |
| `unavailable` | 路由不可用或返回非 JSON（插件未就绪、版本不匹配） |
| `rich` | 草稿含引用/富文本片段，无法优化 |
| `changed` | 草稿版本漂移，需重新优化 |
| `locked` | 输入框不可编辑（发送中、加载中等） |
| `network` | 请求本身失败 |
| `canceled` / `done` / `same` | 已取消 / 已优化 / 模型返回原稿 |

## 限制参数

| 项 | 值 |
| --- | --- |
| 草稿长度上限 | 12,000 字符 |
| 模型调用超时 | 90 秒（工具声明 95 秒） |
| 输出 token 上限 | `min(模型默认上限, clamp(1.2 × 草稿字符数 + 700, 1200, 3072))` |
| 流式显影节奏 | 每步 32 字起、按剩余量均分（≤ 6 步），步间隔 50 ms；单次最短间隔 0.6 秒或 32 字符 |
| 思考强度 | 使用已保存的强度，自动模式取模型声明的最低可选强度 |
| 状态提示时长 | 3.5 秒（成功/取消） |
| 错误提示时长 | 8 秒 |
| 按钮插槽 | `conversation.input.right`，`order: 15` |
| 窄屏阈值 | ≤ 520px 时隐藏按钮文字，仅保留图标 |

## 目录结构

```text
.
├── index.js          # 服务端入口：注册路由与工具、模型改写与校验
├── client.js         # Web 客户端：输入框按钮、请求、回填与提示
├── cordis.patch.yml  # bundle 补丁，注入 prompt-optimizer 插件
├── locale/{zh,en}.json
├── icon.svg
├── test/{server,client}.mjs  # 离线回归：SSE 协议与客户端流式回填（无依赖）
├── package.json
└── README.md
```

## 开发

```bash
git clone https://github.com/morisunshine/prompt-optimizer.git
cd prompt-optimizer
```

- 使用 ESM，运行 `npm ci` 安装配置校验依赖，再用 `npm test` 执行回归测试。
- 修改 `client.js` 后需重载客户端插件；修改 `index.js` 后需重启对应 DSH 服务。
- 客户端依赖输入框动作 `captureInsertion` / `insertText` 与 `draft`、`draftRev`、`phase`、`occurrences` 状态字段；升级 DSH 后若这些接口变化，需同步调整。
- 服务端依赖 `ctx.llm.prepareCall` / `call.stream` 的 `text-delta`、`finish` 事件；`finish.reason.kind` 为 `max-tokens` 时按截断处理。
- 客户端以 `draftRev`（内容版本号，编辑器每次提交同步自增）判断草稿是否被用户改动，而不是比对渲染快照，避免自身写入导致的误判。
- `npm test` 跑离线回归：`test/server.mjs` 用假 ctx 覆盖 SSE 帧、预检错误、取消与截断；`test/client.mjs` 用假 React/编辑器覆盖渐进回填、用户中途编辑、失败回滚与旧版 JSON 降级。

## 许可

未声明许可证（`package.json` 中 `private: true`）。如需对外分发，请先补充 `LICENSE` 并调整包名与 `private` 字段。
