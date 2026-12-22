# D8 可视化 Debug 面板与数据链检查器验证

> 日期：2026-12-23 · 任务：`t-mxuko96i-4woue9`（`17｜D8：实现可视化 Debug 面板与数据链检查器`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/docs/extend/debug`）
> Vamis：`http://127.0.0.1:5173/docs/extend/debug`
> 源码：`packages/vamis-core/src/{debug.ts,debug-sanitize.ts,debug-host.ts,DebugPanel.vue,DebugJson.vue,diagnostic.ts,VamisRoot.vue,SchemaRenderer.vue,actions/run.ts}`、`packages/vamis-ui/src/styles.css`

## 1. 入口与契约

| 项 | Vamis | Amis 6.13.0 依据 |
|---|---|---|
| 开发开关 | env `enableVamisDebug: true`、`window.enableVamisDebug = true`、URL `?vamisDebug=1` 任一开启；`env.debug: true` 兼容简写；默认关闭 | `amis-core/src/factory.tsx:428-430`、`amis-core/src/index.tsx:385-387` |
| 面板挂载 | 文档内单例（`debug-host.ts` 引用计数）；启用调试的根挂载，最后一个根卸载后移除；未开启不创建面板 / 监听 / `data-debug-id` | `amis-core/src/utils/debug.tsx` `enableDebug` / `disableDebug` + `DebugWrapper`；`SchemaRenderer.tsx:666` |
| 定位与尺寸 | 右侧固定，折叠 24px 宽、开关 24×48；展开 420×900（最小可拖到 200px）；可切左侧 | `_debug.scss` `.AMISDebug` / `.AMISDebug-toggle` / `.is-expanded` / `.is-left` |
| 面板标签 | `Log(n)` / `Inspect`；日志上限 200；`Clear Log`；选中后显示 `Component: <name>`、`Data Level-0…N`、底部表达式输入 | `debug.tsx` `LogView` / `AMISDebug` |
| 日志来源 | `reportDiagnostic`（api / action / expression / renderer）与动作开始 / 结束日志；控制台分组保持既有 | Vamis D8 `diagnostic.ts` / `actions/run.ts`；Amis `recordDiag` → `debug()`（含 event dispatch，Vamis 不伪造） |
| 数据链 | 每个 `SchemaRenderer` 注册；从自身 `childScope.data`、无子域时 `extraData` 开始，逐级父域到根域；过滤 `__*`，不展示 MobX / Pinia 内部 | Vamis `scope.ts` + `extraData`；Amis 读取 `props.data` 原型链到 `Object.prototype`（`debug.tsx` `stackDataView`） |
| 面板脱敏 | 入缓冲、渲染检查器、表达式求值前统一 `sanitizeDebugValue` / `sanitizeDebugText`：`__*` 移除；敏感键（含驼峰 / `X-Api-Key` / header）、URL query、userinfo、`Bearer`、`password=` 文本替换 `[已脱敏]`；函数 / DOM / 宿主对象 / 循环引用 / 非普通对象摘要；深度 / 条目 / 字符串上限 | Vamis 安全增强；Amis `debug.tsx` 原样用 `JsonView src={data}` 展示，`normalizeDataForLog` 只做 JSON 序列化 |
| 表达式输入 | `${...}` 走 `tryFilterTpl(..., 'raw')`，裸表达式走 `tryEvalFormula`；只消费脱敏后的有效数据；不执行任意 JS | Amis `debug.tsx` `handleInputKeyUp`：`${` 走 `resolveVariableAndFilter`，其他 `new Function('data', with(data){...})` |
| 主题 | 面板固定深色；开关用 Vamis `--card` / `--text-color` / `--primary` / `--radius`；375px 面板字体 16/24 | Amis `_debug.scss` 固定深色；开关 `var(--body-bg)` / `--text-color` / `--primary` / `--borderRadius`；移动主题 16/24 |

## 2. 回归与门禁

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿 **2070**：formula **185** + core **1193**（新增 `debug.test.ts` 8 条）+ editor **8** + sdk **684**（新增 `debug-panel-ui.test.ts` 7 条）。
- `pnpm sdk:build` 通过（SDK 入口包含同一 `@vamis/core` Debug 面板，无独立实现）。
- 新增测试覆盖：
  - core：敏感键 / 驼峰 / header、URL query / userinfo / Bearer、嵌套敏感字段、Map / Set / 错误 / 循环、`__*` 移除；未激活不收集；诊断日志脱敏；200 条上限与清空；节点注册 / 注销清理 active / hover。
  - SDK：默认完全关闭（无面板 / 无 `data-debug-id` / 无 host）；`enableVamisDebug` 单面板（双根共享）、展开 / 切 Tab / 关闭；window 与 URL 开关；点击 input-text 后数据链与脱敏（页面 / 表单 / 根数据中 token、password、`__hidden` 均不出现）；API / 动作日志与 URL / payload 脱敏、Clear Log；表达式 `token` 只返回 `[已脱敏]`、`${name + '!'}` 求值、`window.__vamisDebugPwned = 1` 不执行且记 `[error]`；左右切换与拖拽 resize。

## 3. 真实浏览器双站核对

**工具**：Playwright Chromium（`PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright"`）。两站均为真实文档站页面，再用同源动态入口注入**同一 schema / 同一初始数据**，不依赖截图拼接：

- Amis：打开 `/zh-CN/docs/extend/debug` 后清空 `#root` 上已挂载的文档应用，动态 `import('/packages/amis/src/index.tsx')` 的 `render` + `react-dom/client` 挂载同一 schema，`enableAMISDebug: true` + 受控 fetcher。
- Vamis：打开 `/docs/extend/debug` 后清空 body，动态 `import('/@fs/.../packages/vamis-sdk/src/embed.ts')` 调 `vamis.embed` 挂载同一 schema，`enableVamisDebug: true` + 同一 fetcher。
- 同 schema 关键面：`page.title` / `page.subTitle` / `page.data { profile, token }` + `tpl` + `form`（`input-text` name / `input-password` password / ajax `button`）。两站默认日志条数因此不同（见 §5）。
- 状态：折叠 → 展开 Log → Clear Log（空日志）→ Inspect 空态 → 点击 `input[name=name]` 选中 `input-text` → 底部输入 `profile.name` 回车 → Vamis 再输入 `token` 验证脱敏。
- 会话：`desktop 1440×900` / `mobile 375×812` × `light` / `dark` × 两站 = **8 组**；每组 6 张截图（collapsed、expanded-log、log-empty、inspect-empty、inspect-selected、expression）= **48 张 PNG** + `report.json` / `summary.json`（均保存于 `/tmp/vamis-debug-verify/`，不入库）。
- 主题设置：Amis `localStorage['amis-theme']` = `cxd` / `dark`；Vamis `localStorage['vamis-theme']` = `light` / `dark`（Vamis 文档站 `dark` 时 html 加 `.dark`）。
- 两站所有会话：Vamis `pageerror` / console error **0**；Amis 仅有其自身 React 18 `findDOMNode` / `ReactDOM.render` 两条 deprecation warning（既有，不计入本任务）。

### 3.1 面板壳计算样式（`summary.json`）

| 状态 | 桌面浅色 | 桌面深色 | 375 浅色 | 375 深色 |
|---|---|---|---|---|
| 折叠 | **0** 差异（1440×900：根 24×900，开关 24×48、x=1416,y=450，圆角 4px 0 0 4px，阴影 / 字体 14/21 全等） | 仅开关背景 token 差异 2 项 | **0** 差异（根 24×812，开关 24×48、x=351,y=406） | 仅开关背景 token 差异 2 项 |
| 展开 Log | 2 项：`Log(0)` 文本宽 0.0156px（其余根 420×900、背景 `rgb(39,40,33)`、文字 `rgb(204,204,204)`、Tab 高 30 / 行高 29 / padding 0 16、Clear 按钮 82.67×28.09 / 背景 `rgb(14,99,156)`、关闭 / 移动按钮 18px、resize 4px 全等） | 2 项（同为 Tab 文本子像素宽；面板固定色全等） | 4 项（Tab 文本宽 0.0312px：76.4844 vs 76.4531；移动根 16/24、Tab 高 30 / 内容 / Clear 按钮样式与 Amis 移动主题全等） | 4 项（同浅色移动 + 无额外面板色差异） |
| 检查器空态 | **0** 差异（图标 inline + `top:3px`、提示 x=1052,y=41 与 Amis 相等；`h3` 两边均无） | — | **0** 差异（图标 / 提示对齐；与 Amis 375 一致） | — |
| 选中 `input-text` | 1 项：JSON `2 items` 文本宽 0.0156px；组件标题 16.38/18.018、`margin 16.38px 0`、`Component:` / primary `rgb(0,159,255)`、footer 高 30 / 背景 `rgb(44,44,44)`、input 409×30 / 14px / 16.1px、arrow 11×11、JSON 根 `rgb(39,40,34)` monospace 14/21、key `rgb(249,248,245)` 53.42px 宽、string `rgb(253,151,31)`、meta `rgb(165,159,133)` 等均与 Amis 一致 | — | 3 项：key 宽 0.0156px、meta 宽 0.0156px；其余（key x/y、string、图标、footer 16/24、h3 18.72/20.592 等）全等 | — |

> 说明：上表差异数是 `summary.json` 中 `desktop-light-*` / `desktop-dark-*` / `mobile-*` 的逐属性对比结果；未列为差异的属性与 `box` 坐标均为完全相同（差值 0）。`desktop-light-expanded` 与 `desktop-light-log-empty` 的 2 项为同一条文本宽度差（属性 `width` + 对应 `box.width` 仅在移动汇总为 2 行）。

### 3.2 行为核对

- 两站展开后均显示 `Log(...)` / `Inspect` 两个 Tab、`Clear Log`、右上关闭与左右切换、左边缘 resize。
- 点击 `input[name=name]` 后两站均选中 `Component: input-text`，随后展示 `Data Level-*` 与底部输入；Vamis 切换后 `footer` 出现（Amis 同）。
- 底部输入 `profile.name` 回车：Amis 与 Vamis 的 Log 均出现 `evaluate expression \`profile.name\`` 与值 `Vamis`；Amis 因 `safeStringify` 显示 `"\"Vamis\""`，Vamis 显示 `"Vamis"`（值相同，见差异表）。
- 表达式输入 `token`（仅 Vamis）：Log 显示 `"[已脱敏]"`，`hasMasked=true`，`leaksRawToken=false`；四个 Vamis 会话全部为 `hasMasked=true` / `leaksRawToken=false` / `leaksPassword=false`。
- 检查器 `Data Level`：同 schema 下 Amis 选中 `input-text` 为 Level-0…Level-4（Level-4 空 `{}`）；Vamis 为 Level-0（表单 `extraData`：`name` / `password`）、Level-1（页面 `profile` / `token`，根域为空故不列）。层级差异来自显式 Scope / `extraData` 与 Amis 原型链（见 §5）。

## 4. 截图证据（`/tmp/vamis-debug-verify/`，不入库）

每组两站各 6 张：

- `{amis|vamis}-{desktop-light|desktop-dark|mobile-light|mobile-dark}-collapsed.png`
- `...-expanded-log.png`、`...-log-empty.png`
- `...-inspect-empty.png`、`...-inspect-selected.png`、`...-expression.png`

共 48 张：`amis-desktop-light-*` / `vamis-desktop-light-*` / `amis-desktop-dark-*` / `vamis-desktop-dark-*` / `amis-mobile-light-*` / `vamis-mobile-light-*` / `amis-mobile-dark-*` / `vamis-mobile-dark-*`。`report.json` 含每个选择器的 `box`、全部采集计算属性、文本与错误；`summary.json` 含逐项差异数组、脱敏结果与错误汇总。

## 5. 与 Amis 的差异表

| # | 项 | Amis 6.13.0 | Vamis | 源码依据 / 处理 |
|---|---|---|---|---|
| 1 | 面板深色与固定浮层 | 固定 `#272821` / `#cccccc`，`z-index: 4000`；开关默认 24×48（展开隐藏）、面板 420×视口高 | 同；`z-index: 4000`，尺寸 / 阴影 / 圆角 / 字体全等 | `_debug.scss`；面板固定色没有主题切换；已验证浅 / 深相同 |
| 2 | 深色下开关背景 | `--body-bg` → `rgb(7,13,20)`（dark 主题） | `--card` → `rgb(24,34,48)`（Vamis dark token） | Amis `_debug.scss:87` 取 `--body-bg`；Vamis 开关按宿主 token 取 `--card`；两套全局深色面已不同（既有 Vamis 深色策略，非 Debug 专属）。浅色均为 `#fff`；其余深色面板属性 0 差异 |
| 3 | Tab 文本宽度亚像素 | `Log(0)` 70.921875px（桌面）/ 76.484375px（375） | 70.90625px / 76.453125px（差 1/64 / 1/32 px） | 两站 computed font-family / size / weight / line-height / padding / border 相同，Canvas `measureText` 相同（38.891968）；为 Chromium 对 inline-block 最大内容宽度 1/64 px LayoutUnit 取整差；截图不可见，无 CSS 可消除且不影响盒模型协调 |
| 4 | JSON `2 items` / key 文本宽度亚像素 | meta 74.828125px（桌面）；key `"name"` 60.625px（375） | 74.8125px；60.609375px（差 1/64 px） | 同上字体亚像素取整；JSON 根背景 / 字体 / 颜色、key display inline-block / letter-spacing .5px / opacity .85、string 色、meta 颜色 / italic / padding-left 10 / margin-right 6、子层 padding 3px 5px 3px 20px、border-left `rgb(73,72,62)` 全按 react-json-view monokai 转写；仅有文本宽度亚像素差 |
| 5 | 默认日志条数 / 内容 | 打开面板即有 `Log(3)`：`[event] dispatch init/inited/change`（事件派发日志） | 同 schema 无 initApi 时 `Log(0)`；有 API / 动作 / 表达式错误时记 `[api]` / `[action]` / `[expression]` / `[renderer]` | Amis `debug.tsx` + renderer-event 记录 event；Vamis D8 诊断管线 + `runAction` 日志，不复制 Amis 事件模型；日志文本不同属行为来源差异，面板布局 / 字体 / 间距全等 |
| 6 | 数据链层级 | `props.data` 原型链逐层：Level-0 表单字段 → Level-1…3 父域 → Level-4 空 `{}` | 显式 Scope + `extraData`：Level-0 表单 `extraData` → Level-1 页面域；空根域不列 | Amis `debug.tsx` `stackDataView` 遍历 `Object.getPrototypeOf`；Vamis `SchemaRenderer` 的 `childScope.data` / `extraData` + 父链 `debugChain`；同 schema 层数不同，均为真实公开数据层 |
| 7 | 敏感值展示 | 检查器 / 日志 JSON 原样显示 `password: "top-secret"`、`token` 等 | `password` / `token` / `Authorization` 等替换 `[已脱敏]`；JSON 中显示占位 | Amis `debug.tsx` `JsonView src={stack}` 与 `LogView` 只做 JSON 序列化；Vamis `debug-sanitize.ts` 为安全要求的**有意增强**，不改变面板布局；`env.onDiagnostic` 仍交宿主原始诊断 |
| 8 | 表达式输入执行能力 | `${...}` 走模板过滤，其他输入 `new Function('data', 'with(data){return …}')` 可执行任意 JS | `${...}` 走 `tryFilterTpl(..., 'raw')`；裸表达式走 `tryEvalFormula`，只消费脱敏数据，不执行任意 JS；`window.__vamisDebugPwned = 1` 被记为 `[error]` 且未赋值 | Amis `debug.tsx` `handleInputKeyUp`；Vamis D12 / `env.trusted` 边界 + D8 安全要求；同一 `profile.name` 结果值相同 |
| 9 | 表达式结果在 Log 的显示 | `safeStringify(ext)` 后再 `JSON.parse`，字符串值显示 `"\"Vamis\""`（双重引号） | 原始结果直接进入 JSON 树，显示 `"Vamis"`（单层引号） | Amis `debug.tsx` `debug()` `safeStringify` + `LogView`；Vamis 在写入 `pushDebugLog` 前做脱敏 / 序列化，展示更直接；值一致 |
| 10 | 文档页内置调试面板 | Amis 当前文档站把示例改为 JSX 直挂，`enableAMISDebug` 不自动挂面板（本次用同源动态 `amis.render` 同 schema 核对面板本身） | Vamis 文档活示例走 `VamisRoot`，URL 加 `?vamisDebug=1` 即出现同一面板 | 站点宿主差异；面板源码 / 样式按 Amis 6.13.0 对齐，不将 Amis 文档站探针差异算进组件 UI |

## 6. 未做 / 边界

- 不提供 Amis 的 MobX / MST 内部状态面板：Vamis 没有 MST 运行时，不伪造第二套内部 store；检查器只展示公开 Scope / `extraData` 链。
- 不把 `onDiagnostic` 改为脱敏后对象（保持既定宿主契约）；接入监控的脱敏由宿主负责，文档已写明。
- 不复制 Amis 的 event dispatch 日志；Vamis 日志分类按自身 D8 诊断契约（api / action / expression / renderer）。
- 不修改组件百分比 / TODO 表格（本任务是 kernel D8 可视化 UI，不新增组件 type）；文档域 `extend/debug` 进度 90% → 100%。
- 未跑 `pnpm compare --page`：Debug 面板不是 Amis type 页面，对照探针不覆盖面板；已用真实双站浏览器核对。
