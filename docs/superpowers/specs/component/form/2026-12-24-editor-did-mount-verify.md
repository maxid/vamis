# Editor `editorDidMount` 生命周期钩子补齐与双站验证规格（任务 37）

> 日期：2026-12-24 · 看板任务：`t-mxukqn0g-b5ka1t`（37｜Editor：补齐 editorDidMount 生命周期钩子）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/form/editor`）
> Vamis：`http://127.0.0.1:5173/components/form/editor`；`http://127.0.0.1:5173/components/form/diff-editor`
> 证据目录：`.gstack/editor-did-mount-verify-2026-12-24/`（gitignored；`verify.mjs`、`verify-sdk.mjs`、`audit-schema.mjs`、`summarize-metrics.mjs`、`report.json`、`sdk-report.json`、`metrics/`、`shots/`、`logs/`）

## 1. Amis 6.13.0 契约核对（真实参数、调用时机、清理、信任边界）

| 项 | Amis 6.13.0 源码 / 文档依据 | 结论 |
|---|---|---|
| schema 入口 | `../amis/packages/amis/src/renderers/Form/Editor.tsx:125-131` `editorDidMount?: string`；`:337-355` 由 Form 渲染器把内部 `handleEditorMounted` 传给 `amis-ui` 的 `Editor`，自身从 props 读取 schema 字段 | 仅 `editor`（含 `*-editor` 变体）消费 schema `editorDidMount`；文档 JS 示例说明也可直接传函数对象（JS 宿主） |
| 调用时机 | `../amis/packages/amis-ui/src/components/Editor.tsx:214-259` `initMonaco`：`monaco.editor.create`（`value` / `language` / `editorTheme` 已传入）→ JSON 默认诊断配置 → `this.editorDidMount(this.editor, monaco)`；`:266-287` 先调用外部 `editorDidMount(editor, monaco)`，再绑定内部 `onDidChangeModelContent` / focus / blur | 每个 Monaco 实例只在创建完成、初始 model/value 可用后调用一次；不是 React 属性更新时重调，也不传组件 `this` 作为特别参数 |
| 真实参数 | `Editor.tsx:255-273` `handleEditorMounted(editor: any, monaco: any)`；`amis-ui Editor.tsx:266-270` 把 `monaco` 命名空间和 Monaco editor 实例依次传入 | `(editor, monaco)`：`editor` 是 `IStandaloneCodeEditor`（可调 `getValue/updateOptions/createDecorationsCollection/onDidChangeModelContent` 等），`monaco` 是 Monaco 命名空间（`monaco.editor/languages/Range/...`） |
| 返回值 / 清理 | `Editor.tsx:270-273` 保存 `const dispose = editorDidMount(editor, monaco)`，仅 `typeof dispose === 'function'` 时推入 `toDispose`；`:170-172` `componentWillUnmount` 逐个调用；`amis-ui Editor.tsx:172-182` 在子组件先销毁 Monaco 订阅 / editor | 返回值必须是同步函数 `() => void`，Promise / 其他值忽略；Amis 清理发生在渲染器卸载阶段（子 UI Editor 已销毁 editor 之后） |
| 字符串函数体 | `Editor.tsx:266-269`：`if (typeof editorDidMount === 'string') editorDidMount = new Function('editor', 'monaco', editorDidMount)`，无条件编译 | 字符串是**函数体**（不是 `return (...)`），可写多条语句并 `return () => ...`；Amis 不做 `env.trusted` 检查 |
| 异常行为 | 源码未 try/catch：编译语法错误或回调抛错会让 `initMonaco` 调用链抛出 | Amis 未定义稳定隔离契约；文档未说明异常处理 |
| `diff-editor` schema | `../amis/packages/amis/src/renderers/Form/DiffEditor.tsx:32-49` schema 仅 `diffValue` / `language` / `options` 等；`:189-191` 内部 `handleEditorMounted(editor)` 只保存实例；`:228-240` 传给 UI `DiffEditor` 的 `editorDidMount` 固定为内部 handler，不透传 schema 字段；`../amis/docs/zh-CN/components/form/diff-editor.md` 0 处 `editorDidMount` | Amis 6.13.0 schema 层 `diff-editor` 不声明 / 不消费 `editorDidMount`；这是契约边界，不是 Vamis 缺口 |
| 文档覆盖 | `../amis/docs/zh-CN/components/form/editor.md:128-154` 只有 JS 函数片段（含「返回函数卸载时调用」注释），无字符串函数体示例、无 live schema 围栏 | Amis 文档没有可直接双站对比的 hook 活示例；本任务用同 schema 注入两站文档预览补实测 |

## 2. Vamis 实现

| 文件 | 改动 / 职责 |
|---|---|
| `packages/vamis-core/src/utils/editor.ts`（新增，`index.ts` 导出） | `compileEditorDidMount(raw, trusted = false)`：函数值直接返回；字符串函数体仅在 `trusted === true` 时 `new Function('editor', 'monaco', raw)`，空白 / 非字符串 / 非 trusted / 语法错误返回 `null`；类型 `EditorDidMountFn<TEditor>` / `EditorDidMountCleanup` |
| `packages/vamis/src/renderers/display/code-highlight.ts` | `MountFormEditorOpts` / `MountDiffEditorOpts` 增加 `editorDidMount`；拆分 `createFormEditorSession` / `createDiffEditorSession` 供直接测试，`mountFormEditor` / `mountDiffEditor` 仍先 `loadMonaco()` 再委托；hook 在 Monaco create、主题、typo、jsonDefaults（form）/ setModel（diff）之后调用；返回函数登记 `didMountCleanup`，`dispose()` 先调用清理一次（`disposed` 幂等），再销毁订阅 / editor / model；清理函数抛错 `console.warn` 后继续销毁；hook 抛错时先销毁 editor/model 再 rethrow |
| `packages/vamis/src/renderers/form/Editor.vue` | `resolveEditorDidMount()` 读取 `props.schema.editorDidMount` 与 `env.trusted === true`，把回调传给 `mountFormEditor`；未 trusted 字符串或语法错误写 `env.onDiagnostic`（`type: 'renderer'`，`detail: {component:'editor', id, name}`）并跳过；回调执行异常捕获并写同一诊断，不中断编辑器挂载；每次 `mount()`（含 `intellisense` 切到 `schema` 的重建）重新解析，旧 session dispose 触发旧清理 |
| `packages/vamis-core/src/schema-type-catalogs.ts` / `schema-type-docs.ts` | Editor schema 补全 / 悬停补 `editorDidMount` 字段及 `env.trusted`、清理说明；类型说明提及该属性 |
| `packages/vamis-core/__tests__/editor.test.ts`（新增 4 条） | 函数值直通、trusted 字符串函数体参数 / 返回值清理、非 trusted 不执行、空白 / 非字符串 / 语法错误、catalog 字段与信任边界说明 |
| `packages/vamis-sdk/__tests__/editor-mount-lifecycle-ui.test.ts`（新增 6 条） | 直接调用 `createFormEditorSession` / `createDiffEditorSession`（注入 mock Monaco）：hook 在 editor/model 就绪后调用一次、参数正确、非函数返回忽略、cleanup 在 editor.dispose 前调用一次、重复 dispose 不再调用、cleanup 抛错不阻断、hook 抛错回滚 editor/model、diff session 在 setModel 之后调用并清理左右 model / editor |
| `packages/vamis-sdk/__tests__/editor-did-mount-ui.test.ts`（新增 5 条） | `embed` 真实 Editor 接线（mock `code-highlight` 驱动 session）：函数值传给共享挂载并卸载清理、trusted 字符串执行与卸载清理、非 trusted 字符串不执行且写诊断、trusted 语法错误诊断、hook 抛错诊断且编辑器保持挂载 |

与 Amis 的刻意安全边界：Amis 6.13.0 `Editor.tsx:267-268` 对字符串无条件 `new Function`；Vamis 只有 `env.trusted === true` 才编译，避免 JSON/YAML schema 隐式执行任意 JS。函数对象由 JS 宿主直接提供，保持直通；诊断字段只写结构化细节，不含凭据。

## 3. 自动化门禁

- `pnpm typecheck` = **0**（`logs/typecheck.log`）。
- 定向回归（`logs/core-targeted.log` / `logs/sdk-targeted.log`）：
  - core `editor.test.ts` 4 + `schema-completions.test.ts` 19 + `style.test.ts` 46 = **69 passed**。
  - SDK 新增 `editor-mount-lifecycle-ui.test.ts` 6 + `editor-did-mount-ui.test.ts` 5 + 既有 `editor-diff-actions-ui.test.ts` 5 = **16 passed**。
- `@vamis/editor` 全量 **25 passed**（`logs/editor-full-test.log`）。
- 全仓 `pnpm test`（`logs/full-test.log` / `logs/sdk-full-test.log`）：
  - formula **185 passed**；editor **25 passed**；
  - core **1328 passed / 3 failed**（失败为任务开始前既有：`group.test.ts` 期望 75% 但 HEAD `/website/src/components/form/group.md` 已改 85%、`mock-brand.test.ts` 对 HEAD `group.md` 中 lowercase `amis-ui` 的既有命中、`spec-layout.test.ts` 既有 `GLOBAL_SPECS` 白名单缺 `2026-12-23-amis-upstream-3-commits-eval.md`）；
  - SDK **952 passed / 2 failed**（既有 `i18n.test.ts` 的 `Yesterday` 断言、`input-table-highlight-ui.test.ts` 的 `extraName` 06:00/07:00 断言）；
  - 本任务新增 15 条（core 4 / SDK 11）全部通过；未修改上述既有失败相关文件。
- `pnpm sdk:build` 通过（`logs/sdk-build.log`），`packages/vamis-sdk/dist` 已用新源码重打（dist / compare-cases 均 gitignored）。

## 4. 示例级 schema 对标（Amis 6.13.0 文档 ↔ Vamis 活示例）

`audit-schema.mjs` 解析文档围栏（`schema-audit.json`、`logs/schema-audit.log`）：Amis `editor.md` 11 个围栏（10 schema + 1 javascript）；Vamis `editor.md` 17 个围栏（16 schema + 1 javascript），schema 围栏 YAML / JSON 均可解析、无错误。`diff-editor.md` 两侧所有 schema 围栏结构均可解析。

### 4.1 Editor

| Amis 6.13.0 文档 | Vamis 活示例 / 字段核对 | 差异记录 |
|---|---|---|
| 基本用法：`form` + `api: /api/mock2/form/saveForm` + `editor{name,label,placeholder}` | 基本用法 `editor{name:editor,label:编辑器,value:代码}` + 独立「占位」节 `editor{name,label,placeholder:同一段代码}` | Amis 用 `placeholder` 展示占位；Vamis 拆 `value` 与「占位」，两字段均覆盖；代码文案相同（Vamis 品牌无影响） |
| 支持的语言：`editor{language:json}`、`json-editor` 两个示例 | 支持的语言：新增 `editor{language:json,value:JSON}` + 既有 `json-editor{value:JSON}` 两个活示例（`value` 内容用 Vamis 品牌 JSON `"hello":"vamis"`） | Vamis 补 `value` 使高亮可见；品牌字符串不同；字段 / type 等价 |
| 只读模式：`json-editor{disabled:true}` | `json-editor{disabled:true,value:JSON}` | 字段一致，多 `value` 仅用于可见内容 |
| 全屏模式：`editor{allowFullscreen:true}` label「支持全屏模式的编辑器」 | `editor{allowFullscreen:true}` label「支持全屏」 | 字段 / 默认值一致，label 为 Vamis 文案 |
| 编辑器展现控制：`editor{options:{lineNumbers:'off'}}` | 同字段 / 同值 | 一致 |
| 编辑器自定义开发：仅 JS `editorDidMount: (editor, monaco) => { ...; return dispose }` 片段 | 保留同一 JS 片段（label 编辑器 / language myLan / 返回 dispose 注释一致）；**新增**字符串函数体 live schema：`editorDidMount: |` 中 `editor.createDecorationsCollection([... range new monaco.Range(1,1,1,9) ... after.content ' ← editorDidMount 已挂载' ...])` + `return () => decorations.clear()`；文档站 `trusted: true` | Amis 文档只有 JS 片段无字符串示例；Vamis 补字符串函数体 live 示例且要求 trusted（见 §6 #1/#2）；函数片段一致 |
| 动作表 clear / reset / focus / setValue：各 1 个 schema（`componentId` 指向各自 id，`setValue` 值 `amis go go go!`） | 四个动作示例逐项同结构，`setValue` 值 `vamis go go go!` | 仅品牌文案差；另 Vamis 文档补事件表 live 示例与 `target` / `componentName` 扩展（第 §6 #7） |

Vamis 额外章节：`占位`、`隐藏按钮区`、`Schema 代码感知`、`options（Monaco 编辑器配置）`、`事件表` 示例，以及 `editorDidMount` live 示例，均为文档增强，不改变 Amis 主路径字段语义。

### 4.2 DiffEditor

| Amis 6.13.0 文档 | Vamis 文档 | 差异记录 |
|---|---|---|
| 基本使用 `diffValue:'hello world', value:'hello'` | 同字段 / 同值 / 同 label `Diff-Editor` | 一致 |
| 禁用编辑器 `diffValue/disabledOn: this.isDisabled` + `switch isDisabled` | 同字段 / 同结构 | 一致 |
| diff 数据域两变量 `data.value1/value2` + `diffValue:'${value1}', name:'value2'` | 同 JSON 示例 + 额外 YAML 版「数据域中的两个变量」活示例 | 额外 YAML 版仅格式便利，字段 / 表达式一致 |
| 动作 clear / reset / focus / setValue（`componentId`、`setValue: amis go go go!`） | 四个动作示例同结构，`setValue: vamis go go go!` | 仅品牌文案差 |
| 属性表无 `editorDidMount` | 属性表无该字段，并注明 Amis 6.13.0 `DiffEditor.tsx` 不透传、低层 `mountDiffEditor` 支持 | 契约一致；不新增 schema 假字段 |

## 5. 真实双站浏览器证据

### 5.1 方法与环境

- Playwright Chromium（同仓 `playwright`）；实际打开两站组件页：
  `http://127.0.0.1:5173/components/form/editor` ↔ `http://localhost:8888/zh-CN/components/form/editor`，
  `http://127.0.0.1:5173/components/form/diff-editor` ↔ `http://localhost:8888/zh-CN/components/form/diff-editor`（均 HTTP 200，页面实际加载）。
- 4 配置：`desktop-light` / `desktop-dark`（1350×1000）、`mobile-light` / `mobile-dark`（文档站移动预览 iframe，宽 375px）；Vamis 用 `localStorage vamis-theme` / `vamis-doc-viewport`，Amis 用 `amis-theme` / `amis-viewMode`。
- 每配置 × 组件 × 2 站先用文档「编辑 Schema / 编辑」注入同一份 JSON（`form` + `actions: []` + editor/diff-editor，不带外层 Page）；每个场景**重新加载页面**后独立注入，避免 React 复用旧 Editor 实例导致 `editorDidMount` 不重新触发（与 Amis 只在挂载触发一致）。场景：
  - editor：`basic`（value hello，无 hook）→ `hook`（`editorDidMount` 字符串：`window.__verifyEditorDidMount++`; `editor.updateOptions({ lineNumbers: 'off' })`; `return () => window.__verifyEditorDidMountCleanup++`）
  - diff-editor：`basic`（old/new）→ `schemaHook`（追加 `editorDidMount: window.__verifyDiffSchemaHook++`）
- 产物：`report.json`（failures **0**、consoleErrors **0**）、`metrics/` 32 份计算样式 + 盒模型 JSON、`shots/` 16 张文档页实际截图 + 32 张注入场景双站截图（加 SDK 7 张 + live 2 张）。
- `verify-sdk.mjs`（真实 SDK `http://127.0.0.1:5173/sdk/hello.html` → `window.vamis.embed` + 新 SDK 构建）：`sdk-report.json`（failures 0），截图 7 张；`logs/` 全日志。
- `verify-init.mjs`（初始化后对标）：4 配置 × 2 站 = 8 次运行；同 schema `type: form` + `initApi: GET /api/mock2/editor-init`（route 返回 `{status:0,data:{code:'initialized'}}`）+ `editor{value:'fallback', editorDidMount:字符串计数}`；`init-report.json` failures 0、errors 0。
- 另保存 Vamis `/components/form/editor` 活示例截图：`shots/live-example-editorDidMount-section.png` / `shots/live-example-editorDidMount-play.png`。

### 5.2 双站行为（全部 4 配置 × 2 站一致）

| 场景 | Vamis 4 配置 | Amis 4 配置 | 结论 |
|---|---|---|---|
| editor basic | 文本 `hello`，visible line numbers 1，hookCalls 0 | 同 | 基线一致 |
| editor hook | 文本 `hello`，visible line numbers **0**，hookCalls **1** | 同（Amis 字符串无条件执行） | 参数 / 调用时机 / 线号关闭视觉一致 |
| diff-editor basic | original `old line` / modified `new line`，visible line numbers 2，schemaHook 0 | 同 | 左右分栏 / 值一致 |
| diff-editor schemaHook | 文本同 basic，visible line numbers 2，schemaHook **0** | 同 | schema 层不透传，匹配 Amis |

`report.json` 中 4 配置 × 2 组件 × 2 站 = **16 次打开 / 32 场景运行**，`failures: []`、`consoleErrors: []`。mobile iframe 的 toast DOM 差异与本任务无关（本任务不使用 toast）。

初始化后对标（`verify-init.mjs` / `init-report.json`）：Vamis 与 Amis 在 desktop / mobile × light / dark 8 次运行中均 `initRequests=1`、最终 Monaco 文本 `initialized`（数据初始化覆盖 `fallback`）、`hookCalls=1`、visible line numbers=1、errors=[]；盒模型与同配置 `basic` 一致（Vamis desktop 736×250 / monaco 734×248，Amis 762×202 / 760×200；Vamis mobile 223.91×250 / 221×248，Amis 262.8×202 / 260×200）。8 张 `shots/init-*.png` + 8 份 `metrics/init-*.json`。

### 5.3 盒模型 / 计算样式实测（同 schema、同数据、同状态；`metrics-summary.txt`）

下表层尺寸为页内 `getBoundingClientRect()`，颜色为 computed color（取值来自 `metrics/*.json`；Vamis 外壳 = `.vamis-monaco` / Vamis diff = `.monaco-diff-editor`，Amis = `.cxd-EditorControl` / `.monaco-diff-editor`）：

| 配置 / 组件 | 侧 | 外壳 W×H | Monaco 根 W×H | 外壳边框 / 圆角 / 背景 | Monaco 根字体 / line | label 字体·色·margin-bottom | 行文本字体 |
|---|---|---|---|---|---|---|---|
| desktop-light editor | Vamis | 736×250 | 734×248 | 1px `rgb(232,233,235)` / 6px / `oklch(0.97 0.008 250)` | 12px/18px | 14px/21px `rgb(92,95,102)` / 0 | 12px/18px |
| desktop-light editor | Amis | 762×202 | 760×200 | 1px `rgb(232,233,235)` / 0 / transparent | 14px/21px | 14px/21px `rgb(92,95,102)` / 8px | 12px/18px |
| desktop-dark editor | Vamis | 736×250 | 734×248 | 1px `rgb(70,83,106)` / 6px / `rgb(15,21,30)` | 12px/18px | 14px/21px `rgb(212,218,227)` / 0 | 12px/18px |
| desktop-dark editor | Amis | 762×202 | 760×200 | 1px `rgb(92,96,102)` / 0 / transparent | 14px/21px | 14px/21px `rgb(232,233,235)` / 8px | 12px/18px |
| desktop-light diff-editor | Vamis | 736×250 | 734×248 | 1px `rgb(232,233,235)` / 6px / `oklch(0.97 0.008 250)` | 12px/18px | 14px/21px `rgb(92,95,102)` / 0 | 12px/18px |
| desktop-light diff-editor | Amis | 762×202 | 760×200 | 1px `rgb(232,233,235)` / 0 / transparent | 14px/21px | 14px/21px `rgb(92,95,102)` / 8px | 12px/18px |
| desktop-dark diff-editor | Vamis | 736×250 | 734×248 | 1px `rgb(70,83,106)` / 6px / `rgb(15,21,30)` | 12px/18px | 14px/21px `rgb(212,218,227)` / 0 | 12px/18px |
| desktop-dark diff-editor | Amis | 762×202 | 760×200 | 1px `rgb(92,96,102)` / 0 / transparent；`.monaco-diff-editor` 背景 `rgb(255,255,254)` | 14px/21px | 14px/21px `rgb(232,233,235)` / 8px | 12px/18px |
| mobile-light editor / diff | Vamis | 223.91×250（doc 壳左右 16px，内宽 item 311） | 221×248 / 221.91×248 | 同桌面 light（1px / 6px / oklch） | 12px/18px | 14px/21px `rgb(92,95,102)`；label 盒 87.08×64（换行） | 12px/18px |
| mobile-light editor / diff | Amis | 262.8×202（iframe 375 无内边距，item 365） | 260×200 / 260.8×200 | 同桌面 light（1px / 0 / transparent） | 16px/24px（包装继承） | 14px/21px `rgb(92,95,102)`；label 盒 102.19×202（flex 拉伸） | 12px/18px |
| mobile-dark editor / diff | Vamis | 223.91×250 | 221×248 / 221.91×248 | 1px `rgb(70,83,106)` / 6px / `rgb(15,21,30)` | 12px/18px | 14px/21px `rgb(212,218,227)` / 0 | 12px/18px |
| mobile-dark editor / diff | Amis | 262.8×202 | 260×200 / 260.8×200 | 1px `rgb(92,96,102)` / 0 / transparent；diff 根白底 `rgb(255,255,254)` | 16px/24px | 14px/21px `rgb(232,233,235)` / 0 | 12px/18px |

- `editor hook` 与 `editor basic` 的外壳 / Monaco / label / 行字体 metrics 完全相同；仅 visible line numbers 由 1→0（两站同 4 配置）。`diff schemaHook` 与 `diff basic` metrics 完全相同。
- 文本实际 `.view-line` 两边均 12px/18px（Amis 外层 `.cxd-EditorControl` / `.monaco-editor` 继承 14/21，内层 view-line 由 Monaco gutter 规则落 12/18）；Vamis 共享 `syncMonacoHostTypo` 在根上显式 12/18，避免 Tailwind preflight 污染。
- mobile 两站 diff 均左右并排（Monaco 0.57 在 `mountDiffEditor` 显式 `useInlineViewWhenSpaceIsLimited: false` 关闭 auto inline）；mobile 两站布局差主要是文档宿主 iframe padding 与全局移动字号（见 §6）。

### 5.4 真实 SDK / 活示例验证（`sdk-report.json`）

| 场景 | 操作 / 断言 | 结果 |
|---|---|---|
| trusted 字符串挂载 / 重建 / 卸载 | `embed` Editor `language:'json', intellisense:false, editorDidMount:字符串`（`hook.calls++` / `updateOptions lineNumbers off` / 返回 `hook.cleanups++`），`env.trusted:true`；等待 Monaco；切 `intellisense:'schema'` 触发 Editor.vue `mount()` 重建；最后 `scoped.unmount()` | 初挂载 `calls=1 cleanups=0`、文本 `{ "ok": true }`、visible line numbers 0、诊断 []；重建后 `calls=2 cleanups=1`；卸载后 `cleanups=2`；截图 `sdk-trusted-string-mounted.png` / `sdk-trusted-string-remounted.png` |
| 非 trusted 字符串 | 同 schema（hook 写 `window.__untrustedHook` + lineNumbers off），`env.trusted:false` | `untrustedHookRan:false`、visible line numbers **1**（未执行）、编辑器仍显示 `hello`，`diags:[renderer "editorDidMount 字符串函数体需要 env.trusted，已跳过"]`；截图 `sdk-untrusted-string-ignored.png` |
| 函数值（非 trusted） | `editorDidMount: (editor, monaco) => { window.__fnHook={editor:true,monaco:true,value:editor.getValue()}; editor.updateOptions({lineNumbers:'off'}); return () => window.__fnCleanup++ }`，`trusted:false` | `fnHook` 收到真实 editor / monaco，初始值 `{"fn":1}`；visible line numbers 0；挂载后 cleanups 0，卸载后 1；截图 `sdk-function-hook-mounted.png` |
| 回调异常 / 语法错误 | trusted 字符串 `throw new Error('hook exploded')`；另一会话 `return (` | 两者 `.monaco-editor` 保持挂载、文本 `hello`；诊断分别为 `renderer "editorDidMount 执行失败"`（error `hook exploded`）与 `renderer "editorDidMount 函数体无法编译"`；截图 `sdk-hook-throws.png` / `sdk-hook-syntax-error.png` |
| diff-editor schema 边界 | `diff-editor{name:diff,diffValue:'old line',value:'new line',editorDidMount:'window.__diffSchemaHook++'}`，`trusted:true` | `.monaco-diff-editor` 挂载、original `old line` / modified `new line`，`diffSchemaHookCalls:0`；截图 `sdk-diff-schema-hook-ignored.png` |
| 文档 live 示例 | 打开 Vamis `/components/form/editor`，滚动到 `编辑器自定义开发` 的 schema 活示例（第 10 个 `.doc-play`，0-based 9），等 Monaco | 16 个 `.doc-play` 全部存在；`.view-line` 首行 `function  ← editorDidMount 已挂载 hello() {`；visible line numbers 4；页面 errors 0；截图 `live-example-editorDidMount-section.png` / `live-example-editorDidMount-play.png` |

> 注：`/sdk/hello.html` 在无 Worker 的测试环境中记录 `pageerror: Event`（Monaco web worker fallback），不是 hook / 渲染异常；本任务所有 hook / 诊断 / 清理断言与 live 页 errors=0 均通过。

## 6. 与 Amis 的差异表（源码依据 / 处置）

| # | 项 | Amis 6.13.0 | Vamis 本实现 / 既有状态 | 源码依据 | 处置 |
|---|---|---|---|---|---|
| 1 | 字符串函数体信任边界 | `Editor.tsx:266-269` 字符串无条件 `new Function('editor','monaco',body)` | 函数值直通；字符串函数体仅 `env.trusted === true` 编译，否则跳过并写 `env.onDiagnostic`；语法错误同样诊断跳过 | `../amis/packages/amis/src/renderers/Form/Editor.tsx:266-269`；Vamis `utils/editor.ts` / `Editor.vue` | 刻意安全收紧，非缺陷；写入 website 差异节；同 trusted 文档环境下双站行为一致（§5.2/5.4） |
| 2 | 字符串函数体异常 / 回调异常 | 无 try/catch，异常从 `initMonaco` 冒出 | Editor 包装捕获 hook 异常写 `renderer` 诊断并继续挂载；低层 `mountFormEditor` 直接调用抛错时先销毁 editor/model 再 rethrow；cleanup 抛错 warn 后继续 dispose | `Editor.tsx:270-273`；`amis-ui Editor.tsx:214-258` | Vamis 可观测契约增强，不破坏 Amis 正常路径；测试 `editor-did-mount-ui` / `editor-mount-lifecycle-ui` |
| 3 | 返回清理调用时机 / 幂等 | 子 UI Editor `componentWillUnmount` 先销毁订阅 & editor，随后渲染器 `componentWillUnmount` 调 `toDispose` 返回函数 | 共享 session `dispose()` 先调用返回清理一次，再销毁订阅 / editor / model；重复 dispose 不重复调用 | `../amis/packages/amis/src/renderers/Form/Editor.tsx:170-172,270-273`；`../amis/packages/amis-ui/src/components/Editor.tsx:172-182` | 文档明确说明；`editor-mount-lifecycle-ui` 断言调用顺序 cleanup→editor.dispose、幂等、清理抛错不阻断销毁 |
| 4 | `diff-editor` schema `editorDidMount` | schema 无字段、渲染器不透传，文档无该字段 | 同样不接线；低层 `mountDiffEditor` / `createDiffEditorSession` 支持 `(IDiffEditor, monaco)` 回调 + 清理，供 SDK 宿主直接用 | `../amis/packages/amis/src/renderers/Form/DiffEditor.tsx:32-49,189-191,228-240` | 非缺口；双站注入 `schemaHook` 两站均 0 次（§5.2），website / design / TODO 均已注明 |
| 5 | 默认高度 / 皮肤 | `Editor.tsx:275-358` 仅显式 `size` 输出 `EditorControl--<size>`；基础 `.cxd-EditorControl` 202px、无圆角透明底、双栏 diff 根白底；`.cxd-MonacoEditor` 继承字体 14/21 | 默认跟文档 `size: md` 250px；`vamis-monaco rounded-md` 6px + bg token（light `oklch` / dark `rgb(15,21,30)`）；Monaco 根 12/18；diff 深色根透明 / 内层深色 | `../amis/packages/amis/src/renderers/Form/Editor.tsx:325-355`；`../amis/packages/amis-ui/scss/components/form/_editor.scss` 1-65；Vamis `code-highlight.ts` `editorHeight` 默认 md / `monaco-host.css` | 既有 Vamis shadcn 皮肤与文档默认；本任务不改视觉，保留 85%/65% 不抬分；写入 website 差异节与 §5.3 |
| 6 | 深色主题 | Editor 渲染器按 `theme==='dark'` 切 `vs-dark`；DiffEditor `defaultProps.editorTheme:'vs'` 直接透传，深色下 diff 编辑区仍浅底；dark 壳 border `rgb(92,96,102)` / label `rgb(232,233,235)` | Editor / DiffEditor 在未显式写 `editorTheme` 时随 `.dark` 切 `vs-dark`（`Editor.vue` / `DiffEditor.vue` 的 `editorTheme` computed + 共享 `applyEditorTheme`）；根 token `rgb(15,21,30)` / border `rgb(70,83,106)` / label `rgb(212,218,227)`；diff 根透明内层深色 | `../amis/packages/amis/src/renderers/Form/DiffEditor.tsx:77-89,228-235`；`Editor.tsx:347`；Vamis 全局 dark token / `Editor.vue` / `DiffEditor.vue` | 深色差异属既有全局主题 + Amis DiffEditor 默认 `vs` 源码行为；写入差异节与 §5.3，不标像素一致 |
| 7 | 文档增强 / 品牌 | Amis `editor.md` 无 `editorDidMount` 字符串示例、无事件活示例；动作 `setValue` 值 `amis go go go!` | Vamis 保留全部主路径示例结构，新增 `language:json` 与字符串 `editorDidMount` 活示例、事件/隐藏按钮/智能提示示例；`setValue` 值 `vamis go go go!`；`setValue` 额外支持 `target` / `componentName` | `../amis/docs/zh-CN/components/form/editor.md:128-154,191-322`；`diff-editor.md:11-245` | 品牌 / 额外能力差异已写入 website 差异节；主路径字段 / 结构 / 默认值逐项对应（§4） |
| 8 | 文档宿主 / 移动排版 | mobile iframe 375 无左右 padding，Amis 全局移动字号 16/24；label 在 normal item 被 flex 拉伸到 202 | Vamis doc-play 移动预览左右 16px（content 311 vs Amis 365）；Monaco host 固定 12/18，label 87.08×64 换行；外壳由文档卡片壳决定 | 两站文档宿壳（`Playgroud--mini` / `.doc-play__mobile-frame`）+ 全局移动皮肤（见 D7 验证规格 #9/#10） | 非组件 hook 行为；按同角色内部尺寸 / 计算样式对比记录，不改宿主；`metrics-summary.txt` 保留全部原始值 |
| 9 | 已存在的全仓测试基线 | — | 与本任务无关的 HEAD 既有失败 5 条（core 3：group.test 75% 期望 / group.md mock-brand / spec-layout 白名单；SDK 2：i18n Yesterday / input-table extraName） | `logs/full-test.log` / `logs/sdk-full-test.log` | 不在本任务范围；本任务新增 15 条回归全绿；报告如实记录 |

## 7. 结论与提交

- `editorDidMount` 真实契约已核对并按 Vamis 信任边界落地：Amis 参数 `(editor, monaco)`、Monaco 创建后调用一次、同步返回清理函数；Vamis 函数直通 / `env.trusted` 字符串函数体 / 清理在 dispose 先于 editor 销毁一次且幂等 / 异常诊断不破坏挂载；共享 form / diff mono session 均支持回调，schema `diff-editor` 忠实保持 Amis 不透传边界。
- 双站真实浏览器 4 配置 × editor / diff-editor × 2 场景 32 次运行 + SDK 6 组 + live 文档示例全通过（failures 0、consoleErrors 0）；`editorDidMount` 行为与双站一致（hook 调用一次、线号隐藏视觉一致、diff schema 0 调用），初始渲染盒模型 / 主题差已有源码依据写入 §6，不抬分、不标 100%。
- 本地 commit 仅含本任务改动（源码 + 测试 + 文档 + 本规格），**不推送远端**；提交哈希见看板 `kanban_execution_report` / 评论（本文件随提交落库，不回写自身哈希）。
