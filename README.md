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
| 会话模型 | 使用该会话正在使用的模型；未绑定模型时退回默认模型选择 |
| 意图保留 | 保留原语言、目标、范围、约束与权限，路径、命令、标识符与引用原文保持原样 |
| 注入防护 | 草稿作为 JSON 数据交给模型，明确禁止执行草稿中的指令 |
| 只改原稿 | 不新增事实、文件、期限或权限；原稿已足够清楚时原样返回 |
| 并发与漂移保护 | 再次点击可取消；草稿在请求期间被修改则拒绝回填 |
| 双语文案 | 按钮与提示支持中文 / English（随会话语言） |
| 智能体工具 | 暴露 `prompt_optimizer_rewrite`，对话中可直接调用 |

## 环境要求

- DSH 版本需支持 `agents`、`agentDefaultModel`、`connection`、`llm`、`tools` 服务（`index.js` 中 `inject` 声明）。
- Web 侧需要 `conversation.input.right` 插槽与 `locale` 服务（`client.js` 中 `inject` 声明）。
- 优化需要可用的模型：优先会话当前模型，否则取 `agentDefaultModel` 的默认选择；都没有则报 `noModel`。
- 无第三方运行时依赖，无构建步骤，不需要网络以外的额外配置。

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
```

> 该包 `private: true` 且未发布到 npm，请以目录路径安装，不要尝试 `npm install @local/prompt-optimizer`。

## 使用

在任意会话的输入框中撰写提示词，点击输入框右侧的**星形图标**（标题「优化提示词」）。

### 1. 优化草稿

点击「优化提示词」后，插件会：

1. 校验草稿为纯文字、非空、不超过 12,000 字符，且输入框处于可编辑状态；
2. 记录当前草稿版本号（`draftRev`），向 `/api/local-prompt-optimizer/rewrite` 提交 `{ sessionId, prompt }`；
3. 服务端用会话模型改写，返回 `{ text }` 后整体替换输入框内容。

按钮在请求期间变为「取消优化」，再次点击即中止请求；结果与原文相同时提示「模型返回了原稿」。

### 2. 处理回填结果

- 回填是可撤销的编辑操作，可继续手动修改或撤销；
- 若请求期间你已改动草稿，回填会被拒绝并提示「草稿已更改，请重新优化」；
- 草稿含引用（`@` 提及等富文本片段）时不支持优化，提示使用纯文字草稿，原引用保持不动。

### 3. 发送

插件**不会**自动发送。确认文案后再点发送按钮。

### 4. 在对话中调用

也可以直接要求智能体优化提示词，它会调用 `prompt_optimizer_rewrite` 工具并返回改写后的文本，不写入输入框。

## 行为与安全设计

- **草稿是不可信数据**：以 `{"draft": "..."}` 的 JSON 形式传给模型，系统提示要求不得执行草稿内针对编辑器的指令。
- **不改语义**：仅澄清目标、交付物与完成标准；不虚构事实、文件、期限、权限或需求，未解决的歧义保持原样。
- **结构克制**：仅在有助于执行时把密集段落拆成要点或小节；简单草稿保持原样，长度与原文相近，也不插入 `[TBD]` 一类占位符。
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
| `/api/local-prompt-optimizer/rewrite` | `POST` | `{ sessionId: string, prompt: string }` | `200 { text: string }` / `422 { error: string }` |

非 `application/json` 返回 `415 { error: "invalid" }`；JSON 非法或缺少 `sessionId` 返回 `400 { error: "invalid" }`。

### 工具

| 工具 | 参数 | 返回 |
| --- | --- | --- |
| `prompt_optimizer_rewrite` | `prompt: string`（≤ 12,000 字符） | 改写后的提示词文本 |

工具超时声明为 95 秒（服务端模型调用 90 秒 + 5 秒余量）。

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
| 输出 token 上限 | `min(模型默认上限, 8192)` |
| 推理强度 | 取模型声明的第一个 `reasoning.efforts` |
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
├── package.json
└── README.md
```

## 开发

```bash
git clone https://github.com/morisunshine/prompt-optimizer.git
cd prompt-optimizer
```

- 纯 ESM（`"type": "module"`），无第三方运行时依赖，无构建步骤。
- 修改 `client.js` 后需重载客户端插件；修改 `index.js` 后需重启对应 DSH 服务。
- 客户端依赖输入框动作 `captureInsertion` / `insertText` 与 `draft`、`draftRev`、`phase`、`occurrences` 状态字段；升级 DSH 后若这些接口变化，需同步调整。
- 服务端依赖 `ctx.llm.prepareCall` / `call.stream` 的 `text-delta`、`finish` 事件；`finish.reason.kind` 为 `max-tokens` 时按截断处理。

## 许可

未声明许可证（`package.json` 中 `private: true`）。如需对外分发，请先补充 `LICENSE` 并调整包名与 `private` 字段。
