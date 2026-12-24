# Custom：生命周期 JS / html 直通 / 表单绑定双站验收

> 日期：2026-12-24 · 任务：`t-mxukqn2y-ca1d19` ｜ `45｜Custom 自定义组件：补齐 onMount JS 等完整能力（当前 15%）`
> 基准：Amis **6.13.0**（`../amis` 源码与文档；Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/custom`）
> Vamis：`http://127.0.0.1:5173/components/custom`
> 证据目录：`.gstack/custom-verify-2026-12-24/`（gitignore，不提交）：`shots/docs-*`、`shots/runtime-*`、`shots/mobile-docs-*`、`metrics/runtime-report.json`、`metrics/runtime-diffs.json`、`metrics/docs-report.json`、`metrics/final-asserts.json`、`compare-custom*.log`、`*-test.log`

## 1. 契约核对（Amis 6.13.0 `Custom.tsx`）

| 能力 | Amis 真实消费方式（源码） | Vamis 落点 |
|---|---|---|
| `html` | `dangerouslySetInnerHTML={{__html: html ? html : ''}}`（`Custom.tsx:200-226`） | `Custom.vue` 根节点 `:innerHTML`；`html` 更新替换内容，移除后清空并回落到 `body`（Vamis 扩展） |
| 根元素 / `inline` / `wrapperComponent` | `const Component = wrapperComponent || inline ? 'span' : 'div'`（`Custom.tsx:208`；`||` 先于三元，truthy `wrapperComponent` 也选择 `span`） | `customWrapperTag`：`(wrapperComponent || inline) ? 'span' : 'div'`；无额外包装 |
| `id` / `className` / `style` | 直接挂在根元素（`Custom.tsx:211-219`） | 直接挂根元素；支持 Vamis 表达式；不再有 `.vamis-node` / `vamis-html` 包装或皮肤 |
| `onMount(dom,value,onChange,props)` | `componentDidMount` 取 `this.dom.current, value, onChange, this.props`（`Custom.tsx:161-165`） | 挂载后（`onMounted`）调用一次；`dom` 是真实根元素；`value` 取 `name` 字段值 / `schema.value`；`onChange` 默认写入 `schema.name` 字段并立即进 store，第 3 参 `submit` 触发提交 |
| `onUpdate(dom,data,prevData,props)` | `componentDidUpdate`：`onUpdate` 身份变化或 `data` 变化时调用（`Custom.tsx:134-149`） | 公共数据深比较（过滤 `__*`）或 `onUpdate` 身份变化时调用；`prevData` 是深克隆快照；`dom` 是真实根元素 |
| `onUnmount(props)` | `componentWillUnmount` 调 `onUnmount(this.props)`（`Custom.tsx:170-174`） | `onBeforeUnmount` 调用；异常同样隔离 |
| 函数值 / 字符串函数体 | `getFunction` 对字符串无条件 `new Function(...)`（`Custom.tsx:63-67,92-131`） | 函数值直通；字符串函数体只在 `env.trusted === true` 编译，未受信任 / 语法错误跳过并写 `env.onDiagnostic` |
| `props.env` / `props.onAction` / `props.onChange` | `props` 为完整 Amis RendererProps；文档用 `env.notify` / `onAction(event, action, data)` | `props` 公开 schema 字段 + `schema` / `data` / `env` / `name` / `id` / `value` / `disabled` / `onChange` / `onAction`；`onAction` 走共享 `runAction`，`env.notify` 走宿主通知 |
| `name` / 表单 | Form `renderChild` 传 `onChange: handleChange`（`Form.tsx:2027-2102`），Custom 无 FormItem 包装（`label` 不显示） | `useFieldValue` 读写表单，无 FormItem 包装（与 Amis 可见结构一致） |
| `renderChild` / `props.render` | `Custom.tsx` 有 ReactDOM.render 子元素方法；不在 Amis 文档 API 表 | 不复制（Amis React 内部接口） |

## 2. 改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/custom.ts` | 新增 `resolveCustomHook`（参数名 / trusted / invalid 原因）、`customHookArguments`、`customWrapperTag`、`cloneCustomData` |
| `packages/vamis-core/src/index.ts` | 导出 custom 工具 |
| `packages/vamis/src/renderers/rest/Custom.vue` | 重写：单根 `div/span`、`innerHTML` 直通、生命周期、表单 `onChange`、`onAction`、`onEvent`、错误诊断 |
| `packages/vamis/src/extras/rest.ts` / `renderer-defs.ts` | `custom` 注册 `wrap: false`（去除 `.vamis-node` 外包装；`registry:gen` 同步） |
| `packages/vamis-core/__tests__/custom.test.ts` | core 8 条：参数顺序、函数值直通、trusted 门、invalid/missing、wrapper 标签、clone 循环引用 |
| `packages/vamis-sdk/__tests__/custom-ui.test.ts` | SDK 5 条：根 DOM / no wrapper / html / body、生命周期与 onChange / 提交、其他字段触发 onUpdate、trusted 诊断、onAction / env.notify / onEvent / 异常隔离 |
| `packages/vamis-core/__tests__/style.test.ts` | 旧的「Custom 必须含 vamis-html」守卫改为「Custom 不挂 vamis-html」（新契约：无额外皮肤岛） |
| `website/src/components/custom.md` | 90% banner；onMount / onUpdate / onUnmount / props 活示例；根节点、安全边界、属性表、差异表 |
| `website/src/extend/custom.md` / `docs/superpowers/specs/2026-10-21-vamis-js-sdk.md` | 更新 custom 占位描述与 trusted 边界 |
| `docs/design/component/functional/custom.md` / `README.md` / `docs/design/component/README.md` | 90% 进度、契约 / 架构 / 安全 / 差异 / 验收清单 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | custom 15→90%，全量顺序 / 复杂度行同步 |
| `playground/src/catalog/components.ts` | 组件目录摘要去掉「不执行 onMount JS」占位文案 |
| `CONTEXT.md` | 最近交付 / 后续计划各一条 |
| `docs/superpowers/specs/2026-10-24-sdk-compare-report.md` | `pnpm compare --page custom` 自动生成的报告（3/3） |

## 3. 双站浏览器实测

工具：Playwright Chromium headless（`createRequire` 从 `packages/vamis-sdk` 解析）。真实打开：

- Vamis 文档页 `http://127.0.0.1:5173/components/custom`
- Amis 文档页 `http://127.0.0.1:8888/zh-CN/components/custom`

**Amis Custom 文档页只有 `javascript` 代码块，没有站点内活预览**（实际打开实测 `Playgroud--mini` = 0），因此：

1. 两站文档页都在 4 配置下实际打开并截图（`shots/docs-{vamis,amis}-{desktop-light,desktop-dark,mobile-light,mobile-dark}.png`）；Vamis 的 5 个活示例逐个滚入视口挂载，Amis 侧核对主题切换 / 标题与章节文本。
2. 同示例 / 同数据 / 同状态的 UI 对照用两站**真实运行时 + 同 schema**动态注入（`openAmis` / `openVamis`，沿用仓库既有验收方法），不是只读源码或单测。

配置：

- `desktop-light` / `desktop-dark`：1440×1000；Amis `amis-theme=cxd|dark`，Vamis `vamis-theme=light|dark`（`html.dark`）。
- `mobile-light` / `mobile-dark`：运行时注入 375×812；文档页切两站移动视图（Amis `amis-viewMode=mobile` / Vamis `vamis-doc-viewport=mobile`，Vamis 预览 iframe 375×812）。
- 文档预览与 SDK 注入都开 `env.trusted`（对齐 Amis 无条件编译；Vamis 的文档预览默认 trusted）。

运行时对照 schema（3 个场景，4 配置 × 2 站 × 初始 / 交互后）：

- `html-root`：`html` 直通、根 `id` / `className` / `style`、`inline`、`wrapperComponent: 'section'`、空 custom，另加 Vamis `body` 扩展探针。
- `onMount-form`：表单 + `name: myName` + `onMount`（渲染当前值并创建修改按钮，调用 `onChange('new','myName')`）+ `onUpdate`（用 `data` 同步文本）+ `tpl`。两站均点击按钮后取文本 / 盒模型。
- `onUpdate`：表单 email / username + custom；`onUpdate` 把 `data` / `prevData` JSON 写入 DOM；两站均依次填 email、username 后取文本 / 盒模型。

证据：`metrics/runtime-report.json`（24 次页面加载、40 个状态快照、16 次交互）、`metrics/runtime-diffs.json`（110 条属性/盒差，全部归类在 §6）、`metrics/final-asserts.json`（**59/59** 通过）。

## 4. 实测结果

### 4.1 行为与文本

| 场景 | 结果 |
|---|---|
| `onMount` 函数值 / `onUpdate` / `onUnmount` | SDK 回归验证函数值与 props 参数顺序；浏览器 `onChange('new','myName')` 后表单字段、`props.data`、`onUpdate`、`tpl` 同步为 `new`，提交请求带 `myName: 'new'` |
| `onUpdate` 深比较 | 4 配置 × 2 站填 email / username 后 DOM 文本完全一致：`当前数据：{"email":"alice@example.com","username":"alice"}\n之前数据：{"email":"alice@example.com"}`；`__scoped` / `__env` 不泄露 |
| 字符串钩子 | `env.trusted: true` 编译执行；未开启不执行且写 `env.onDiagnostic`（`message` 含 `env.trusted`，`detail.hook`）；语法错误 `invalid`；函数值不受门控 |
| 异常隔离 | `onMount` throw 后根 `html` 仍在，页面不空白，写 `custom onMount 执行失败` 诊断 |
| `props.env.notify` / `props.onAction` | 文档活示例点击按钮：toast `执行成功` + Dialog `Hello World!`；弹框关闭触发 `onUnmount` toast `custom 已卸载`；两站均无异常 |
| `onEvent` click | 移除 `.vamis-node` 后根节点自行派发共享事件，`onEvent.click` toast 实测生效（SDK 回归覆盖） |
| Vamis 文档 5 个活示例 | 桌面浅 / 深都逐个滚入挂载 5/5、`onMount` / `onUpdate` / `onUnmount` / `props` / `inline+body` 交互全过、0 console error |
| Amis 文档页 | 4 配置加载成功、主题链接切换正确（cxd/dark）、无新增错误（仅 Amis 宿主的既有 React `findDOMNode` 警告） |
| 文档移动预览 | Vamis 移动模式 5 个示例依次在 375 预览 iframe 中渲染（浅 / 深），文案与桌面一致；Amis 同页无活预览 |

### 4.2 盒模型 / 计算样式（桌面）

以下为运行时注入的实测值（CSS px；两站同 schema、同数据 / 状态）：

| 元素 / 场景 | Amis 6.13.0 | Vamis | 结论 |
|---|---|---|---|
| `html-root` 根 `#custom-card`（浅 / 深） | 1416×63；`color rgb(36,104,242)`；border 1px；radius 4px | 同 1416×63 / 同色 / 同 border / 同 radius | **全等**（含 `className` / `style` 落根） |
| `#custom-inline` | `SPAN` 35.48×16 | `SPAN` 35.48×16 | 全等；`inline: true` |
| `#custom-wrapper`（`wrapperComponent: 'section'`） | `SPAN` 51.58×16 | `SPAN` 51.58×16 | 全等（Amis 的 `||` 语义） |
| `#custom-empty` | `DIV` 1416×0 | `DIV` 1416×0 | 全等 |
| `onMount-form` 根 `#custom-root` 初始 / 点击后 | 1390×43.09 | 1390×42 | 宽 0 差；高 −1.09 仅来自追加的原生 `<button>` 行盒（见差异表） |
| `onMount-form` 追加 `#custom-change` | 72×22.09；灰底/2px outset/内边距 6×1 | 56×21；透明/0px/内边距 0 | **可见差异**：Vamis Preflight 重置原生按钮；Amis Custom 无按钮样式（差异表 #7） |
| `onUpdate` 初始 / 填完 `#custom-update` | 1390×21 / 1390×42 | 1390×21 / 1390×42 | 两态全等 |
| `html-root` 其它节点 border 计算值 | `border-top-style: none` / UA 色 | `solid`（0px，来自 Preflight） / token 色 | 0 宽不可见；差异表 #9 |

桌面浅 / 深两套下：根节点宽高、inline/wrapper 标签与盒、`html` 内容、`id` / `class` / `style`、空 custom 均 Space 0 实质差异；`#custom-body`（Vamis `body` 扩展）仅 Vamis 有，Amis 同 schema 不渲染（差异表 #5）。

### 4.3 375px / 深色

- **375px**：两站运行时注入 375×812 下 3 个场景的结构、文本、交互全部一致（59/59 断言）。Vamis 全局移动字阶 14/21，Amis 16/24（全局差异），因此 `#custom-card` 高 63 vs 66、`onUpdate` 长 JSON 换行 63 vs 96；custom 自身不写任何 font-size / line-height，属于全局 token 层差值（差异表 #8）。
- **深色**：两站节点文字均走深色 token（`rgb(247,248,250)`），根背景透明、无白盒；`html` 里的内联样式（如蓝色卡片）两边一致；Vamis 文档 `html.dark` 生效、Vamis 手机预览 iframe 深色 5/5 示例正常。
- 原始 `<button>` 在深浅色下可见差异相同（Tailwind Preflight vs Amis 宿主默认），不随主题不同。

## 5. 自动化与对照

| 检查 | 结果 |
|---|---|
| `pnpm typecheck` | **0** 错误 |
| core `__tests__/custom.test.ts` | **8/8** 通过（新） |
| SDK `__tests__/custom-ui.test.ts` | **5/5** 通过（新） |
| core `__tests__/style.test.ts` | **46/46** 通过（含 Custom 不再挂 `vamis-html` 的守卫更新） |
| core 全量 | **1365 passed / 3 pre-existing failed**：`group.test.ts` 期待旧 75% banner、`mock-brand.test.ts` 命中 group 文档旧 lowercase amis、`spec-layout.test.ts` 根目录 `amis-upstream-3-commits-eval.md` 未入白名单（均非本任务） |
| SDK 全量 | **988 passed / 2 pre-existing failed**：`i18n.test.ts`、`input-table-highlight-ui.test.ts`（既有失败，均非本任务；`custom-ui.test.ts` 5/5 通过） |
| formula / editor | 185 / 25 全过 |
| `pnpm registry:check` | 通过（163 注册 / 145 渲染器文件同步） |
| `pnpm sdk:build` | 通过 |
| `pnpm compare --page custom` | 桌面 **3/3** 通过（P0 0） |
| `pnpm compare --page custom --mobile` | 移动 **3/3** 通过（P0 0） |
| 双站断言 | `metrics/final-asserts.json` **59/59**；Vamis 0 console error；Amis 仅既有 `findDOMNode` 警告 |

## 6. 差异表（Amis 6.13.0 源码依据）

| # | 差异 | 依据 / 影响 |
|---|---|---|
| 1 | **字符串钩子**：Amis `Custom.tsx:63-131` 无条件 `new Function`；Vamis 仅 `env.trusted === true` 编译，未开启 / 语法错误跳过并 `env.onDiagnostic` | Vamis D12 / 既有 `editorDidMount` 安全边界；函数值直通，文档预览 / 对照默认 trusted；不改变同 schema 的可视与交互 |
| 2 | **`onMount.value`**：Amis 文档说 `name` 初始值，但 `Custom.tsx:161-165` 取 `props.value`，`Form.renderChild` 未给 Custom 注入 → 实测 `undefined`；Vamis 按文档传 `name` 字段值（或 `schema.value`） | Amis `Form.tsx:2027-2102` / `Custom.tsx:161-165`；Vamis 行为更符合官方文档，属于有依据的源码差 |
| 3 | **`onUpdate.dom`**：Amis `Custom.tsx:146-148` 传 React ref `this.dom`（未 `.current`）→ 按文档调 `dom.querySelector` 会抛 `TypeError`；Vamis 传真实 `HTMLElement`（与 onMount 同一节点） | 已在 Amis 6.13.0 浏览器实测复现；Vamis 按文档签名。双站对照场景用 `document.getElementById` 避免触发 Amis 自身缺陷，保证行为对照 |
| 4 | **`props` 子集**：Vamis 不提供 Amis 内部 React RendererProps（`render` / `renderChild` / `store` 等）；提供公开 schema 字段 + `data` / `schema` / `env` / `onAction` / `onChange` | `props.render` 不是 Amis Custom 文档属性；`props.env.notify` / `props.onAction` 已按文档示例实测 |
| 5 | **`body` 扩展**：Vamis 支持 `body` 子 schema；Amis 仅 `html`。`html` 优先 | Vamis 既有扩展保留；Amis 侧无此字段，双站 schema 对照中的 `#custom-body` 差异仅此一项 |
| 6 | **`onChange` 省略 `name`**：Amis `Form.handleChange` 对非字符串 name 直接 return；Vamis 回落到 schema.name | 显式传 `(value, name)` 的 Amis 文档写法两边都生效；Vamis 更宽松 |
| 7 | **裸 HTML 原生按钮**：Vamis Preflight 把 `<button>` 重置为 56×21 / 透明底 / 0px padding & border；Amis 用浏览器默认 72×22.09 / 灰底 / 2px outset / 6px 1px padding | `Custom.tsx:200-226` 只有 `className/style/html`，Amis 无按钮规则；Vamis Custom 同样不写样式（已移除 `.vamis-html`）。可见差异来自宿主全局 CSS，不是 Custom 组件皮肤 |
| 8 | **移动全局字阶**：Vamis 14/21 vs Amis 16/24（375px）导致根高 63 vs 66，长 JSON 换行 63 vs 96 | 既有全局移动字号差（与 Tabs / Panel 等验收同源）；Custom 不设 font-size / line-height |
| 9 | **桌面 0 宽 border 计算值**：Vamis Preflight 给所有元素 `border-style: solid` + token 色；Amis `none`/UA 色 | 实际 border-width 0，截图无可见像素差；计算样式逐项记录于 `metrics/runtime-diffs.json` |
| 10 | **`onEvent`**：Vamis 在根节点把 click / mouseenter / mouseleave 交给共享事件管线，Amis Custom 未声明事件 | Vamis 补齐 `.vamis-node` 移除后的事件入口；不替代 `onMount` 的 DOM 绑定 |
| 11 | **文档 Vue 2 示例**：Amis 文档引入外部 Vue 2 UMD；Vamis 文档不加载外部脚本，用同契约的 DOM 活示例覆盖 | Amis `custom.md` Vue.js 示例；Vamis `dom` 是可挂第三方实例的标准元素 |

## 7. 证据索引

- 文档页截图：`shots/docs-vamis-{desktop,mobile}-{light,dark}.png`、`shots/docs-amis-{desktop,mobile}-{light,dark}.png`
- 运行时初始 / 交互后截图：`shots/runtime-<config>-<scenario>-<site>-{initial,after}.png`（每个 config × scenario × site）
- 移动文档预览切换：`shots/mobile-docs-{light,dark}-example-{0..4}.png`
- 指标：`metrics/runtime-report.json`（40 个状态快照）、`metrics/runtime-diffs.json`、`metrics/docs-report.json`、`metrics/final-asserts.json`（59/59）
- 日志：`compare-custom.log`、`compare-custom-mobile.log`、`core-test.log`、`sdk-test.log`、`formula-test.log`、`editor-test.log`、`asserts.log`
