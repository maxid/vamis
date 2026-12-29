# DiffEditor 文档动作 / 禁用响应式 / compare 80% 收口验证规格

> 日期：2026-12-29 · 类型：`diff-editor`（接续 [2026-12-24 editorDidMount 验证](./2026-12-24-editor-did-mount-verify.md) 与 [2026-12-23 D7 验证](./2026-12-23-renderer-api-d7-verify.md) 的 65% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/DiffEditor.tsx`、`amis-ui/src/components/DiffEditor.tsx` / `Editor.tsx`、`amis-ui/scss/components/form/_editor.scss`、文档 `diff-editor.md`）
> Vamis：`http://127.0.0.1:5173/components/form/diff-editor`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/diff-editor`
> 证据目录：`.gstack/diff-editor-completion-verify-2026-12-29/`（`desktop-report.json` / `extras-report.json` / 双站截图 / compare 日志，gitignored）

## 1. 本批实现

- 组件运行时代码复用 D7 / editorDidMount 批已完成能力（无新增运行时代码）：`DiffEditor.vue` 的 `diffValue` 模板解析（`filterTpl`）、`language` 变量解析（`resolveValue`）、右侧字段/`value` 双向同步、`disabled`/`disabledOn`（SchemaRenderer 计算 disabled 传入）实时 `updateOptions({ readOnly })`、`clear`/`reset`/`focus`/`setValue`（`useFormItemComponentApi`）、change/focus/blur（`rendererApi.dispatch`，prevented 阻断）、Monaco Diff 创建（左右并排 `useInlineViewWhenSpaceIsLimited:false`、`originalEditable:false`、json 格式化）与 `mountDiffEditor` 低层 `editorDidMount` 回调/清理。
- `packages/vamis-sdk/__tests__/editor-diff-actions-ui.test.ts` 新增 1 条回归（mock `code-highlight` 保留既有 5 条）：
  - `diffValue:'${source}'` / `language:'${lang}'` / `disabledOn:'this.isDisabled'`：初始 `opts.readOnly=true`、`language=json`、`original='old-origin'`；`form.setValue('isDisabled', false)` → `editor.updateOptions({readOnly:false, originalEditable:false})`；`form.setValue('lang','xml')` → `setModelLanguage(original/modified,'xml')`；`form.setValue('source','new-origin')` → `original.setValue/`getValue` 同步；右侧字段值保持 `{"a":1}`。
- compare 探针 `packages/vamis-sdk/embed-case.html`：
  - `findNodeEl` 对 `diff-editor` 增加 FormItem 外壳 `[data-amis-name]` / `[data-name]` 定位（修复带 `id` 的 disabled/动作示例 Amis `rendered:false` 误报）；
  - `readNodeValue` 对 `diff-editor` 取表单域或 schemaValue（避免 shell 文本 `Diff-Editor` 被当作值）。

## 2. 自动化回归

- 定向：`pnpm --filter @maxid-open/vamis-sdk exec vitest run __tests__/editor-diff-actions-ui.test.ts` → **6/6**（Editor 2 + DiffEditor 4，含新增 reactive 1 条）；既有 `editor-mount-lifecycle-ui.test.ts` 6、`editor-did-mount-ui.test.ts` 5 维持通过。
- SDK 全量：当前工作区（含并行工作区新增测试）**275 文件 1682 测试全过**；本组件基线（本提交可复现范围：前序 272 文件 1670 + 本轮新增 1 条）为 **272 文件 1671 测试**。
- `git diff --check` 通过；`pnpm typecheck` **0**（全仓 vue-tsc 无错误）。

## 3. 桌面 8 个 Vamis 文档示例（Amis 7 示例）双站逐章（1350×1000 浅色）

`desktop-report.json` 记录左右 Monaco 文本、尺寸、debug 值、开关/动作后状态；两站 `pageErrors: []`（Amis count 7，Vamis count 8，Vamis 多 YAML 版变量示例）。

| 示例（Amis 序号 / Vamis 序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（0 / 0） | root 738×202（diff 736×200），原 `hello world` / 改 `hello`，透明底无圆角 | root 736×250（diff 734×248），原 `hello world` / 改 `hello`，背景 `oklch(0.97 0.008 250)` 圆角 6px | 值/文本一致；高度/皮肤差见 §5 |
| 禁用编辑器（1 / 1） | 原 `hello world` / 改 `hello`；初始右侧可输入（点击键入 `X` → 行 `helloX`）；点 switch → 再输入 `Y` 后行保持 `helloX`（拦截）；再切回可编辑 | 同：初始键入 `X` → `helloX`；点 switch 后键入 `Y` 保持 `helloX`；再切回可编辑 | 一致 |
| 数据域两变量（2 / 3，JSON；Vamis 2 为额外 YAML 版） | 原 `hello world` / 改 `hello wrold` | JSON 与 YAML 两例均 `hello world` / `hello wrold` | 一致 |
| clear（3 / 4） | 初始 debug `{"diff":"hello"}`；点清空 → 右侧 `''`、debug `""`，左仍 `hello world` | 同（debug 排版差） | 一致 |
| reset（4 / 5） | 初始 `hello`；在右侧键入 `changed` → 右侧/debug `changed`、root `is-focused`；点重置 → 右侧/debug 回 `hello`、失焦，左 `hello world` | 同（focus 时 root `ring-1 ring-ring`） | 一致 |
| focus（5 / 6） | 点聚焦 → root `is-focused`、焦点在 modified 编辑器、文本 `hello` | 同（root `ring-1`，active 在 modified） | 一致 |
| setValue（6 / 7） | 点赋值 → 右侧 `amis go go go!`、debug 同值，左 `hello world` | 右侧 `vamis go go go!`、debug 同值（品牌文案差），左 `hello world` | 一致（品牌值按站点） |

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面（基本）**：两站 0 pageerror；左右文本 `hello world` / `hello` 一致；Amis root 738×202 / border `rgb(92,96,102)` / 圆角 0 / 背景透明，diff 背景 `rgb(255,255,254)`（`defaultProps.editorTheme:'vs'` 固定浅底）；Vamis root 736×250 / border `rgb(70,83,106)` / 圆角 6px / 背景 `rgb(15,21,30)`，diff 内 `vs-dark` 背景 `rgb(30,30,30)`（未写 editorTheme 自动随 dark）。
- **375 移动（基本）**：
  - Amis root 180.7×202、diff 178.7×200、原/改栏 74 / 104.7（左右并排），文本一致；
  - Vamis root 223.9×250、diff 221.9×248、原/改栏 60 / 96.9（左右并排），文本一致；
  - 两站均未切 inline 视图（`useInlineViewWhenSpaceIsLimited:false`），0 pageerror；宽度差来自移动表单宿主值区（223.9 vs 180.7 全局差）。
- **SDK 对照（批次档）**：
  - `pnpm compare --page diff-editor` → **5/5 · pass 5 · fail 0 · p0-fail 0**
  - `pnpm compare --page diff-editor --mobile` → **5/5 · pass 5 · fail 0 · p0-fail 0**
  - 注：`docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（末次为 diff-editor 移动 5/5）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **默认高度**：Vamis 按文档 `size` 默认 `md` 固定外高 250（Monaco 248）；Amis 6.13.0 源码未显式 `size` 时不加 `EditorControl--<size>`，基础 min-height 200 + border 2 → 实测 202（显式 `size` 档位 min-height sm100/md250/lg300/xl400/xxl500 可对齐；Amis 另按内容动态调整高度）。
2. **外壳皮肤**：Vamis `vamis-monaco rounded-md border` 圆角 6px + 背景 token（浅 `oklch(0.97 0.008 250)` / 深 `rgb(15,21,30)`）；Amis 方角透明底（浅透明 / 深 transparent，实际 Monaco 背景由 theme 决定）。
3. **深色主题**：未写 `editorTheme` 时 Vamis 随 `.dark` 切 `vs-dark`（`rgb(30,30,30)` 深底）；Amis `DiffEditor.tsx defaultProps.editorTheme = 'vs'` 固定浅底 `rgb(255,255,254)`（源码依据，属既有 Vamis 主题策略差异）。
4. **宿主宽度**：桌面 736 vs 738（文档宿主 2px），移动 223.9 vs 180.7（全局移动表单值区差）；内部 Monaco 差值同步 2px/43px，左右并排与原/改文本一致。
5. **文档增强**：Vamis 额外保留 YAML 版「数据域中的两个变量」活示例（Amis 仅 JSON 版）；动作 `setValue` 文案用 Vamis 品牌（`vamis go go go!`）。
6. **非文档/扩展**：schema 层 `editorDidMount` 按 Amis 6.13.0 不透传（非缺口；低层 `mountDiffEditor` 已支持回调/清理）；`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道未接；`readOnly` 小写 / `theme` / `intellisense` / `allowFullscreen` / `hideButtons` 不消费（meta 说明）；动作控制流循环/switch/parallel/广播仍属 D4 P1；深色/浅色下 Monaco 字体继承 12/18 与 Amis 一致。

## 6. 结论与进度

- `diff-editor` **65% → 80%**：桌面 8 个 Vamis 文档示例与 Amis 7 示例逐章双站一致（左右文本、disabledOn 切换输入拦截、YAML/JSON 变量、clear/reset/focus/setValue 动作结果、focus 状态）；深色/375 移动左右并排与文本一致（0 pageerror）；SDK compare 桌面/移动 **5/5**（探针补外壳定位/值读取）；新增 disabledOn/language/diffValue 响应式回归 1 条（定向 6/6，SDK 全量当前工作区 275 文件 1682 测试全过）。剩余为可数差异（默认高度/皮肤/深色主题策略/宿主宽/文档额外示例/非文档扩展），不宣称 100%。
- 同步：TODO `diff-editor` 65→80；全表 ≥80 **146→147**、数据输入 ≥80 **66→67**；全表均值 **86.1%→86.2%**（86.15）、数据输入均值 85.60→85.81（表内 86%）。
