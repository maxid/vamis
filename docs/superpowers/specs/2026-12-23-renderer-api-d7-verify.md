# D7 RendererApi 注入与组件动作验证

> 日期：2026-12-23 · 任务：`16｜D7：注入 RendererApi 的 dispatch / reload / doAction 并补组件动作`（`t-mxuknwld-frzs87`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/...`）
> Vamis：`http://127.0.0.1:5173/components/...`
> 入口：`packages/vamis-core/src/renderer-api.ts`、`packages/vamis-core/src/SchemaRenderer.vue`、`packages/vamis/src/renderers/form/formItemActions.ts`、`Editor.vue` / `DiffEditor.vue` / `Collapse.vue` / `CollapseGroup.vue`

## 1. D7 RendererApi 契约

| 成员 | 行为 | 实现 |
|---|---|---|
| `dispatch(event, payload?, native?)` | `data = {...当前数据, ...payload}` 构造 `VamisEvent`，执行 `schema.onEvent[event]`（`runOnEvent`），返回事件供 `prevented` / `stopped` 判断；`payload` 非对象时按 `value` 包一层 | `createRendererApi`；`SchemaRenderer` 的宿主 DOM click / mouseenter / mouseleave 也改走同一 `dispatch`，不重复执行 |
| `reload(extra?)` | 按当前 schema `id` → `name` 查 scoped 组件并调用 `reload(extra)`；无匹配时按 `id` / `name` 走 `scoped.reload(target, extra)`，都没有则 no-op | `createRendererApi`；host 可覆盖 `reload` |
| `setData(values)` | 写当前渲染器数据域；host 可覆盖，默认 `currentScope.merge(values)` | `createRendererApi` |
| `doAction(action)` | 经统一动作入口 `runAction(action, ctx)`，内置动作与 `ScopedComponent.doAction` / `setData` 路由不另起分支 | `createRendererApi` |
| `component(name)` | `scoped.getComponentByName(name) ?? scoped.getComponentById(name)` | `createRendererApi` |

- `provideRendererApi` 在 `SchemaRenderer` setup 中对每个渲染器节点 provide；组件用 `useRendererApi()` inject。嵌套节点各自拿到自己的 API（后 provide 覆盖祖先）。
- `RendererApi` / `createRendererApi` / `RendererApiKey` / `provideRendererApi` / `useRendererApi` 均由 `@vamis/core` 导出（`renderer-api.ts`，`index.ts` 再导出）。
- 与 Amis 对应：`dispatchEvent` / `doAction` / `reload` 的 Vamis 统一注入面（Amis `SchemaRenderer.tsx` 只注入 `dispatchEvent`，组件动作靠 `Scoped` 实例；Vamis 按 D7 契约收成一份 `RendererApi`）。

## 2. 组件动作（共享机制）

| 组件 | 动作 | 共享路径 |
|---|---|---|
| `editor` | `clear` / `reset` / `focus` / `setValue` | `useFormItemComponentApi` 注册 scoped 组件（id 与 name 别名）；`clear` / `reset` / `focus` 由内置动作 `runComponentAction` 调 `doAction`，`setValue` 由内置 `setValue` 调 `setData({value})`；`reset` 取表单 `pristine` → 挂载时初始值 → `resetValue` → `schema.value` → `''`；`focus` 聚焦 Monaco 并保留光标位置 |
| `diff-editor` | `clear` / `reset` / `focus` / `setValue` | 同上；只更新右侧 modified 模型与表单值，左侧 `diffValue` 不变；`focus` 落在右侧编辑器 |
| `Collapse` | `expand` / `collapse` | scoped 组件 `doAction` 由 `runComponentAction` 调用；与点击标题共用 `setCollapsed` → `emitChange`；已处于目标态、`disabled`、`collapsable: false` 时 no-op（对齐 Amis `changeCollapsedState`）；组内面板经 `CollapseGroup.setCollapsed` 改 `activeKeys` 并派发 group `change` |

事件对齐（Amis 源码依据）：

- Editor / DiffEditor：`change` / `focus` / `blur` 经 `RendererApi.dispatch` 走 `onEvent`；`change` 先派发，`preventDefault()` 后不写表单（对齐 Amis `Editor.handleChange` / `DiffEditor.handleChange`）；程序化 `setValue` / `clear` / `reset` 不派发 `change`（对齐 Amis `preventTriggerChangeEvent`）。
- Collapse：一次状态变更依次派发 `change`、`expand`（展开）或 `collapse`（折叠），各一次；任一 `prevented` 不改状态（对齐 Amis `Collapse.tsx` `handleCollapseChange`，Amis 文档事件表只列 `change`，源码还派发 expand/collapse）。

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿 **2055**：formula **185** + core **1185** + editor **8** + sdk **677**。
  - 新增 core `renderer-api.test.ts` **13** 条：`dispatch` 合并数据 + `onEvent` + prevented / stopPropagation + native context + 非对象 payload + 无 schema；`doAction` 内置动作 / 组件 `doAction` / 目标 `setData`；`reload` 按 id / name 定位、host 覆盖、无目标 no-op；`setData` 默认 scope / host 覆盖；`component` 按 name / id。
  - 新增 SDK `renderer-api-actions-ui.test.ts` **6** 条：自定义 renderer 注入 `dispatch` / `reload` / `setData` / `doAction` / `component`；宿主 DOM click 单次；`preventDefault`；Collapse 点击 / `expand` / `collapse` / disabled / 已折叠 no-op / 组与独立面板事件各一次 / change 阻止状态变更。
  - 新增 SDK `editor-diff-actions-ui.test.ts` **5** 条（mock `code-highlight` 驱动假 Monaco session）：Editor 与 DiffEditor 的 `setValue` / `clear` / `reset` / `focus`、按 `target: name` 写值、用户输入 `change` 只派发一次、`preventDefault` 不写值、程序化写值不触发 `change`、DiffEditor 左侧不变。
  - 更新 core `style.test.ts` 静态守卫：Editor / DiffEditor 从 `createDefaultEnv` / `EnvKey` 断言改为 `useRendererApi` / `useFormItemComponentApi`。
- `code-highlight.ts` 的 `mountDiffEditor` 增加 `useInlineViewWhenSpaceIsLimited: false`：Amis 用 monaco-editor **0.30.1**（无窄容器自动 inline），Vamis 0.57 默认 <900px 自动 inline；关掉后桌面 / 375 都保持左右并排，对齐 Amis（详见差异表 #3）。
- `pnpm sdk:build` 通过（compare 目录 2301）；`pnpm compare --page collapse` 桌面 / 移动 **12/12（P0 0）**；`--page diff-editor` 桌面 / 移动 **1/5（P0 0）**、`--page editor` 桌面 / 移动 **0/4（P0 0）**（Monaco 0.30 vs 0.57 DOM / 高度探针差异，既有探针噪声；行为与盒模型以本文 §4 / §5 的真实双站注入为准）。`2026-10-24-sdk-compare-report.md` 为自动生成且每次只保留最后一页，未纳入本任务提交。

## 4. 真实双站浏览器证据

**工具**：Playwright Chromium；实际打开两站文档页（不是仅单测 / SDK）：

- `http://127.0.0.1:5173/components/form/editor` vs `http://localhost:8888/zh-CN/components/form/editor`
- `http://127.0.0.1:5173/components/form/diff-editor` vs `http://localhost:8888/zh-CN/components/form/diff-editor`
- `http://127.0.0.1:5173/components/collapse` vs `http://localhost:8888/zh-CN/components/collapse`

**矩阵**：4 配置 × 3 组件 × 2 站 = **24 次运行**；配置 = `desktop-light` / `desktop-dark`（1350×1000）/ `mobile-light` / `mobile-dark`（文档移动预览 iframe 375px 宽）。同 schema、同数据、同状态：通过两站文档「编辑 Schema / 编辑」入口注入同一份 JSON（`type: form` / `type: container`，不带外层 page，避免 Amis 双层 Page 使 FormItem 不注册），逐项操作。

**产物**（不入库，`.gstack/` 已 ignore）：

- `.gstack/d7-verify-2026-12-23/report.json`：24 次行为结果，`failures: []`
- `.gstack/d7-verify-2026-12-23/metrics/*.json`：24 份盒模型 / 计算样式原始数据
- `.gstack/d7-verify-2026-12-23/shots/*.png`：96 张双站截图（initial / setvalue / cleared / typed / group-toggled / collapsed / expanded）
- `.gstack/d7-verify-2026-12-23/live-examples.out`：Vamis 文档新增活示例逐项点击结果

**行为结果（两站一致，全部 4 配置）**：

| 场景 | 两站结果 |
|---|---|
| Editor 初始 / `setValue` / `clear` / `reset` | Monaco 文本 `hello` → `changed` → `''` → `hello`；程序化动作期间 `change` 请求数 0 |
| Editor `focus` | `document.activeElement` 落在 `.monaco-editor` 内 |
| Editor 用户输入 | 一次输入触发 `change` ajax 1 次（桌面 toast 1 条；mobile Amis 预览 toast 不渲染，用 ajax 计数） |
| DiffEditor 同上 | 右侧 `hello` → `changed` → `''` → `hello`；左侧始终 `hello world`；用户输入 `change` 1 次 |
| Collapse 组面板 1 `collapse` 动作 | 状态 `[true,false,true]` → `[false,false,true]`；`/api/d7-g1` 1 次、`/api/d7-group` 1 次 |
| Collapse 组面板 2 `expand` 动作 | → `[false,true,true]`；`/api/d7-g2` 1 次、`/api/d7-group` 2 次 |
| Collapse 独立面板 `collapse` / `expand` / 再次 `collapse` | `true→false→true→false`；`/api/d7-s1` 3 次、`/api/d7-s1-collapse` 2 次、`/api/d7-s1-expand` 1 次 |
| Collapse 已折叠再次 `collapse` | 状态不变，`/api/d7-s1` 不增加（no-op） |
| 新增 Vamis 活示例 | editor 清空 / 重置 / 聚焦 / 赋值、diff-editor 清空 / 重置 / 聚焦 / 赋值、collapse 展开 / 收起全部通过 |

> mobile Amis 的文档移动 iframe 不渲染 toast DOM（预览宿主差异），因此事件单次性以同一 schema 内的 ajax 动作请求计数为准；两站 `change` 请求均为 1，未双派。

## 5. 计算样式实测（同数据 / 同状态）

原始值见 `metrics/`。桌面 1350×1000；mobile 为 375px 宽移动预览 iframe。

### 5.1 Editor / DiffEditor

| 项 | 桌面浅 Amis | 桌面浅 Vamis | 桌面深 Amis | 桌面深 Vamis |
|---|---|---|---|---|
| 外盒（Amis `.cxd-EditorControl` / Vamis `.vamis-monaco`） | 762×202 | 736×250 | 762×202 | 736×250 |
| Monaco 内盒 | 760×200 | 734×248 | 760×200 | 734×248 |
| 外盒边框 | 1px `rgb(232,233,235)` | 1px `rgb(232,233,235)` | 1px `rgb(92,96,102)` | 1px `rgb(70,83,106)` |
| 外盒圆角 | 0px | 6px | 0px | 6px |
| 外盒背景 | transparent | `oklch(0.97 0.008 250)` | transparent | `rgb(15,21,30)` |
| Monaco 字体 / 行高 | 14px / 21px | 12px / 18px | 14px / 21px | 12px / 18px |
| Monaco 背景 | `rgb(255,255,254)` | `rgb(255,255,254)` | `rgb(30,30,30)` | `rgb(30,30,30)` |
| label 字号 / 行高 | 14px / 21px | 14px / 21px | 14px / 21px | 14px / 21px |
| 375px 外盒 | 262.8×202 | 223.91×250（文档壳左右各 16px 内边距） | 同左 | 同左 |

- DiffEditor 在本次修复后桌面 / 375 均为左右并排（Amis `.original-in-monaco-diff-editor` / `.modified-in-monaco-diff-editor` 与 Vamis 同名类都存在，右侧宽度按容器自适应）。
- Vamis mobile iframe 宽 375 但内容区左右各 16px，外盒宽 311；Amis mobile iframe 无该内边距，宽 365 —— 文档壳差异，不计组件样式。

### 5.2 Collapse

| 项 | 桌面浅 Amis | 桌面浅 Vamis | 桌面深 Amis | 桌面深 Vamis |
|---|---|---|---|---|
| group 外盒 | 788×159 | 762×123 | 788×159 | 762×123 |
| header 高 / padding / 背景 | 53 / 16px 16px / `rgb(247,248,250)` | 37 / 8px 12px / transparent | 53 / 16px 16px / `rgb(21,28,38)` | 37 / 8px 12px / transparent |
| header 字号 / 行高 / 圆角 | 14px / 21px / 4px 顶角 | 14px / 21px / 0px | 同左 | 同左 |
| body 高 / padding / 顶边 / 行高 | 50 / 0 / 0 / 20px | 46 / 12px / 1px / 21px | 50 / 0 / 0 / 20px | 45 / 12px / 0 / 21px |
| arrow 盒 | 21×10（展开）/ 10×21（折叠） | 16×16 | 同左 | 16×16 |
| 375px group 宽 | 365 | 311（文档壳左右 16px 内边距） | 同左 | 同左 |

## 6. 与 Amis 的差异表

| # | 项 | Amis 6.13.0 | Vamis | 源码 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | Editor / DiffEditor 默认高度 | `Editor.tsx` 只在显式 `size` 时加 `EditorControl--{size}`；`_editor.scss` 基础 `min-height:200px; max-height:400px; height:auto`（`--md` 才是 250）。文档属性表写 `size` 默认 `md`，与源码默认不同 | `editorHeight()` 未写 size 时按 `md` 固定 250px | `amis/src/renderers/Form/Editor.tsx` render 的 `EditorControl--${size}`；`amis-ui/scss/components/form/_editor.scss` 1–65 行；`packages/vamis/src/renderers/display/code-highlight.ts` `EDITOR_HEIGHT` | 既有 Vamis 选择（跟文档默认 md）；本切片不改视觉，已记录。`size` 显式档位两站一致 |
| 2 | Editor 外盒皮肤 / 字体 | 无圆角 / 背景，边框 1px；Monaco 14/21 | `rounded-md` 6px、`bg` token、Monaco 12/18（Monaco host typo token） | `_editor.scss` `.cxd-EditorControl`；`monaco-host.css` | 既有 Vamis shadcn 皮肤近似；不影响动作 / 事件，记录 |
| 3 | DiffEditor 窄宽布局 | monaco-editor 0.30.1 始终左右并排 | 0.57 默认 `useInlineViewWhenSpaceIsLimited:true`，<900px 自动 inline；本次在 `mountDiffEditor` 显式 `false` | `../amis/packages/amis-ui/package.json` monaco-editor 0.30.1；`packages/vamis/package.json` 0.57.0；`code-highlight.ts` `mountDiffEditor` | **已修复**：关掉自动 inline，桌面 / 375 双站并排；行为仍一致 |
| 4 | Collapse header / body / arrow 盒模型 | `_collapse.scss` + theme token：header 53px、背景 `rgb(247,248,250)`（深色 `rgb(21,28,38)`）、padding 16/16、圆角 4px、箭头 21×10；body 行高 20、padding 0、无顶边 | header 37px、透明底、padding 8/12、圆角 0、箭头 16×16（`VamisCaret`）；body 行高 21、padding 12、顶边 1px | `amis-ui/scss/components/_collapse.scss` 1–140 行（`--Collapse-header-*` token）；Vamis `packages/vamis-ui/src/styles.css` `.vamis-collapse*`；`Collapse.vue` | 既有近似（文档差异节已写「不搬 cxd-Collapse 前缀；标题行高和箭头用 token / 工具类近似」）；Collapse 仍 70%，不因本切片标 80%+；动作 / 事件行为已对齐 |
| 5 | 文档预览宿主宽 / 移动框 | 桌面 preview 762；移动 iframe 无左右内边距，宽 365，高 500 | 桌面 preview 736（Form 面板内边距不同）；移动 iframe 375 含左右各 16px，高 812 | 两站文档壳（`Playgroud--mini` / `.doc-play__mobile-frame`） | 记录；盒模型按同角色比较，宿主宽差不计组件 |
| 6 | Amis 移动预览 toast | Amis mobile iframe 内 `onEvent` toast 动作不渲染 toast DOM | Vamis 移动 iframe 有 `.vamis-toast` | Amis 移动预览宿主（`examples/mobile.jsx`） | 行为计数用同 schema 的 ajax 动作请求（两站均 1 次），不依赖 toast |
| 7 | Collapse 文档动作 / 事件表 | Amis 文档 Collapse 页无动作表 / 动作示例，事件表只列 `change`；源码 `Collapse.doAction` 支持 `expand`/`collapse`，`handleCollapseChange` 还派发 `expand`/`collapse` | Vamis 文档补了动作表、`expand`/`collapse` 事件行与活示例，并注明源码依据 | `amis/src/renderers/Collapse.tsx` 143–190 行 | Vamis 文档增强，行为按 Amis 源码对齐 |
| 8 | `setValue` 目标 | Amis 文档主路径用 `componentId`；源码 `CmptAction` 还认 `componentName` | Vamis 同时支持 `componentId`、`target`、`componentName`（id / name 双注册） | `amis-core/src/actions/CmptAction.ts`；`formItemActions.ts` | 兼容扩展，已写进 editor / diff-editor 文档 |
| 9 | `editorDidMount` | 支持函数 / 字符串 `new Function` | 本切片时未接；已由 [editorDidMount 验证规格](./component/form/2026-12-24-editor-did-mount-verify.md) 补齐：函数值直通，字符串函数体仅 `env.trusted` 编译，返回清理函数随 session dispose | Amis `Editor.tsx` 255–275 行；Vamis 文档差异节 | 已实现（不在本切片；安全边界有意收紧） |
| 10 | 深色 / 375 主题 | 深色 Amis 切 `dark-` 类前缀；Vamis 走 `.dark` token | 两站浅 / 深、桌面 / 375 都实测动作与布局；Vamis 深色 border `rgb(70,83,106)` vs Amis `rgb(92,96,102)`（全局 token 策略） | 既有全局主题，见 Panel / Formula verify | 记录；本切片不重调全局 token |

## 7. 复跑

```bash
pnpm typecheck
pnpm test
# 双站行为 + 截图 + 计算样式（Playwright；先确保 5173 / 8888 已启动）
node .gstack/d7-verify-2026-12-23/verify.mjs
node .gstack/d7-verify-2026-12-23/verify-live-examples.mjs
```

（`verify.mjs` / 截图 / metrics 在 `.gstack/` 下，不入库。）
