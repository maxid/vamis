---
title: 调试
---

# 调试

::: tip 实现进度 100% · 已完成
调试开关、动作 / API / 表达式 / 渲染器诊断、错误边界、控制台日志、可视化 Debug 面板与数据链检查器均已接入并实测；默认关闭，生产不输出日志、不挂面板。
:::

Vamis 的调试分为**控制台日志**、**结构化诊断**与**右侧可视化 Debug 面板**。默认不输出日志、不挂载面板；宿主始终可以通过 `env.onDiagnostic` 接收诊断对象。

## 开启方法

可以用下面三种方式开启调试：

1. 在 env 中设置 `enableVamisDebug: true`。
2. 设置 `window.enableVamisDebug = true`。
3. 在页面 URL 参数中加 `vamisDebug=1`，例如 `http://localhost:5173/?vamisDebug=1`；文档页示例可用 `http://localhost:5173/docs/extend/debug?vamisDebug=1`。

Vamis 也支持 `env.debug: true` 作为简写。三种 Vamis 开关是**任一开启即生效**，不是 env 覆盖 window 的优先级机制。SDK 用 `vamis.embed('#root', schema, {}, { enableVamisDebug: true })` 即可。表单上的 `schema.debug: true` 只显示表单数据域，不开启动作日志，也不显示右侧调试面板。

开关关闭时不会创建面板 DOM、不会监听全局鼠标事件，也不会给组件写入 `data-debug-id`。

## 运行日志

日志按诊断类别分组，包含：

- 动作：开始时的 `actionType`、求值后的参数、公开数据，以及结束事件标记
- API：请求方法、URL、响应状态与数据；失败时保留异常摘要
- 表达式：解析 / 运行时错误、表达式文字、schema 路径与原因
- 渲染器：未知 type、错误的 `$ref`、组件执行异常与组件路径

控制台日志默认关闭；开启后在 DevTools 中按 `[vamis diagnostic]` / `[vamis] run action …` 分组输出。

## 结构化诊断

```javascript
const scoped = vamis.embed('#root', schema, {}, {
  onDiagnostic(diagnostic) {
    // type: api | expression | renderer | action
    // message / path / detail / error
    console.log(diagnostic)
  }
})
```

诊断对象字段：

| 字段 | 含义 |
|------|------|
| `type` | `api` / `expression` / `renderer` / `action` |
| `message` | 可读的阶段或错误摘要（默认经 `sanitizeDebugText` 处理） |
| `path` | 可用的 schema 路径、组件路径或 `$ref` 名（默认经 `sanitizeDebugText` 处理） |
| `detail` | 请求阶段、表达式、actionType 等结构化上下文（默认是脱敏副本） |
| `error` | 异常信息（默认是 `sanitizeDebugValue` 后的 `{ name, message }` 摘要；开启 `rawDiagnosticDetail` 时为原始 `Error` 对象），可能为空 |

**默认脱敏与原文开关**：`env.onDiagnostic` 与调试开启时的诊断 `console.debug` **默认输出脱敏副本**（`message` 走 `sanitizeDebugText`，`detail`/`error` 走 `sanitizeDebugValue`，不修改运行时原始数据对象），可以直接安全地接入监控或日志平台。只有在受控内网审计等确需原文的场景，才显式传入 `rawDiagnosticDetail: true` 恢复原始 `message`、`detail`/`error` 引用（注意此时回调拿到的是未脱敏原文，须由宿主自行保密）。 调试开启时动作执行器直接输出的 `[type] action args, data` 与 `[type] action end event` 控制台日志也默认走 `sanitizeDebugValue` 脱敏（敏感键显示 `[已脱敏]`、不含循环引用可直接序列化），同一 `rawDiagnosticDetail` 开关控制。

```javascript
vamis.embed('#root', schema, {}, {
  rawDiagnosticDetail: true, // 仅在受控内网审计开启；生产普通场景请勿开启
  onDiagnostic(diagnostic) { /* 收到原始 detail / error 引用 */ }
})
```

渲染器异常会显示带组件路径的错误块，不再让子树错误扩散成整页白屏。生产环境请通过 `onDiagnostic` 接入自己的监控，不要默认开启控制台调试。

日志和诊断可能包含 URL、表单公开数据、接口响应或异常信息。即使默认已脱敏，仍不要把密钥写进 schema；若显式开启了 `rawDiagnosticDetail: true` 则回调会收到完整原文，生产环境不要向所有用户暴露完整数据链。

## 可视化 Debug 面板

开启任一调试开关后，页面右侧中部会出现虫子按钮（`24×48`）。点击后展开固定在右侧的 `420px` 深色面板；可拖左边缘改宽（最小 `200px`）、点右上角箭头切换到左侧、点 `×` 关闭。

- **Log(n)**：展示本次调试会话的运行日志，最新 200 条。每条显示 `[类别] 消息`，可展开查看脱敏后的结构化数据；`Clear Log` 清空。
- **Inspect**：点击面板上的取色/选择图标进入拾取态（首次展开面板默认已进入），再点击页面任意 Vamis 组件即可选中。面板显示 `Component: <渲染器 name 或 type>` 与 `Data Level-0…N` 数据链。
- **底部表达式输入**：选中组件后出现。输入 `${表达式}` 或公式表达式（如 `profile.name`、`name + '!'`）回车求值，结果记入 Log；只使用 Vamis 公式引擎，不对脱敏数据以外的原始数据求值，也不执行任意 JS。求值失败记为 `[error]`。

### 数据来源与数据链

数据链不是 MobX / MST 内部状态，而是每个 `SchemaRenderer` 实际使用的公开数据层：

1. 当前节点自己的数据域（`scope: 'self'` 的 page / form / service / crud / card）或宿主传入的 `extraData`（如表单 store、表格行记录）；
2. 沿组件树逐级向上的父数据域；
3. 根 `VamisRoot` 的数据域。

每层只列出自己的公开字段，不展开 `__super`、`__prev`、`__changeReason`、`__env`、`__scoped` 等 `__*` 内部字段。因此同一个 schema 在 Vamis 与 Amis 中的 `Data Level` 层数可能不同：Vamis 是显式 Scope + `extraData` 链，Amis 是每个渲染器 `props.data` 的原型链。

### 脱敏边界

可视化面板与日志缓冲在写入 / 渲染前统一脱敏，敏感值不会进入面板 DOM 或日志条目：

- 键名按驼峰 / 分隔符边界识别 `password`、`passwd`、`pwd`、`secret`、`token`、`accessToken`、`refreshToken`、`authorization`、`auth`、`cookie`、`session`、`sessionId`、`credential`、`signature`、`apiKey`、`accessKey`、`privateKey`、`clientSecret` 以及「密码 / 口令 / 令牌 / 密钥 / 签名 / 凭证」等，值统一显示为 `[已脱敏]`。
- 内置通用个人敏感信息（PII）键默认一并保护：`mobile`、`phone`、`phoneNumber`、`idCard`、`idNumber`、`bankCard`（含 `phone_number` / `phone-number` 等分隔变体及全小写写法）以及「手机号 / 身份证 / 证件号 / 银行卡」中文字段名。
- **动态注册业务敏感键**：宿主可从 `@maxid-open/vamis-core` 导入 `registerSensitiveDebugKeys` 把自己的字段名加入脱敏集合，返回的函数用于注销（幂等；同名键多次注册时互不误删）：

```ts
import { registerSensitiveDebugKeys } from '@maxid-open/vamis-core'

// 组件挂载 / 实例初始化时注册
const unregister = registerSensitiveDebugKeys(['tenantPrivateCode', 'customIdentityNo'])
// 组件卸载 / 清理时调用注销函数，恢复默认键集合
unregister()
```

- URL query 的敏感参数（含上述内置 PII 键与动态注册键，参数值替换为 `***`）、URL userinfo 密码、`Authorization` / `Cookie` / `Set-Cookie` 头值、`Bearer` 令牌与文本中的 `token=…` / `password=…` 同样打码。
- 函数、Symbol、DOM / Vue 宿主对象、Promise、循环引用与非普通对象只显示 `[Function]` / `[DOM …]` / `[循环引用]` / `[对象 …]` 等摘要；数组、对象条目、嵌套深度与字符串长度有上限。
- 检查器与表达式输入只消费脱敏副本；`env.onDiagnostic` 回调与诊断 `console.debug` 同样**默认输出上述脱敏副本**（`message` 文本走 `sanitizeDebugText`），仅显式设置 `env.rawDiagnosticDetail === true` 时恢复原文。

不要为了方便调试在 schema 中执行任意 JS；自定义脚本仍受 `env.trusted` 限制。生产环境默认保持关闭，也不要把带 `?vamisDebug=1` 的页面直接开放给所有用户。

## 与 Amis 的差异

| 项 | Amis 6.13.0 | Vamis | 源码依据 / 处理 |
|---|---|---|---|
| 品牌与开关 | `enableAMISDebug` / `window.enableAMISDebug` / `?amisDebug=1` | `enableVamisDebug` / `window.enableVamisDebug` / `?vamisDebug=1`，兼容 `env.debug` 简写 | Vamis 宿主 API 品牌规则；schema 字段不改名 |
| 日志来源 | `debug()` 记录 event / action / api / debug / error，含事件 dispatch 日志 | 接 Vamis `reportDiagnostic`（api / action / expression / renderer）与动作开始 / 结束日志；不伪造 Amis 的事件 dispatch 日志 | 两套运行时事件模型不同；字段、URL、请求阶段与 schema path 按 Vamis 诊断契约 |
| 数据链模型 | 读取组件 `props.data` 的原型链直到 `Object.prototype` | 读取 `SchemaRenderer` 自身子域 / `extraData` 与父级、根域组成的显式 Scope 链 | Amis `utils/debug.tsx` 的原型链遍历；Vamis 对应 `scope.ts` + `extraData`，同 schema 层数可能不同 |
| 脱敏 | 检查器 JSON 直接展示组件原始 `data`，不脱敏（`debug.tsx` 仅 `JSON.stringify` 日志） | 所有面板日志、数据链与表达式求值统一脱敏；`__*` 内部字段不展示；`onDiagnostic` 与诊断 `console.debug` 默认也输出脱敏副本（`env.rawDiagnosticDetail: true` 可显式开原文） | Vamis 安全要求；差异是有意增强，不改变可见面板布局与交互 |
| 表达式输入 | `${...}` 走模板过滤，其他输入用 `new Function('data', 'with(data){…}')` 执行任意 JS | 仅使用 Vamis 公式引擎（`${...}` 模板或公式表达式），不执行任意 JS，也不传原始数据；结果写 Log | Vamis D12 / `env.trusted` 安全边界；不可信输入不执行 |
| 浮层主题 | 面板固定深色；开关按钮用 Amis `--body-bg` / `--text-color` / `--primary` / `--borderRadius` | 面板同样固定深色；开关按钮用 Vamis `--card` / `--text-color` / `--primary` / `--radius` | 两套主题 token 语义相同、深色/主题包具体色值可能不同；沿用各自全局主题策略 |
| 内部状态检查 | 可看 MobX / MST 内部 store 的原型链 | 不提供 MobX 检查；Vue 响应式与 Pinia hub 不是 MST 树 | Vamis 无 MST 运行时，不模拟第二套内部状态 |
| JSON 树 | `react-json-view` monokai | 轻量递归 JSON 树，按 monokai 配色 / 字号转写；不提供复制、编辑、搜索 | 公开日志与检查器只读；内容来自 Vamis 脱敏数据，样式按双站实测记录 |

## 活示例

在地址后加 `?vamisDebug=1` 打开本页，右侧会出现调试按钮；展开后可看运行日志，切到 Inspect 再点击表单组件可查看数据链。示例里的 `token` 只用于验证脱敏，真实项目不要把密钥写进 schema。

```schema
type: page
title: 调试面板示例
subTitle: 展开右侧 Debug，再点击表单与按钮
data:
  profile:
    name: Vamis
    role: 管理员
  token: demo-token-value
body:
  - type: form
    name: debugPanelForm
    title: 用户资料
    mode: normal
    initApi: /api/mock2/form/initData?tpl=tpl1
    api: /api/mock2/form/saveForm
    body:
      - type: input-text
        name: name
        label: 姓名
      - type: input-password
        name: password
        label: 密码
```
