# Formula D2 表达式层统一与错误诊断验证

> 日期：2026-12-22 · 任务：`09｜D2：统一表达式层并补齐 Formula 错误展示`（`t-mxuknk76-hybqpo`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/form/formula`）
> Vamis：`http://127.0.0.1:5173/components/form/formula`
> 入口：`packages/vamis-core/src/expr.ts`（`ExprApi`）、`packages/vamis-core/src/formula.ts`、`packages/vamis/src/renderers/form/Formula.vue`

## 1. D2 表达式层契约

| 入口 | 行为 | Amis 依据 |
|---|---|---|
| `expr.eval` / `evalFormula` | `${...}` 或裸表达式（`evalMode: true`），返回原类型；语法错误 / 运行时异常分别记诊断并返回 `undefined` | `amis-core/src/utils/tpl.ts` `evalFormula` / `evalJS`；`amis/src/renderers/Form/Formula.tsx` |
| `expr.evalValue` / `resolveValue` | 整串 `${...}` 返回原类型（含 number / boolean / object）；混合模板返回字符串；`$name` 走数据域；`\${...}` 保留字面量 | `formulaExec` / `resolveVariableAndFilter` |
| `expr.evalTemplate` / `evalTemplate` | 模板插值默认补 `|html` 转义，静态标签保留；只有 `|raw` 才允许 HTML 字符串；纯文本不输出 `html` | `Tpl.tsx` `getContent` + parser `defaultFilter: 'html'` |
| `expr.evalCondition` / `evalExpression` | `${...}` / 裸表达式转 boolean；求值异常返回 false 并记诊断 | `evalJS` catch → `null`（falsy） |
| 错误分类 | `phase: 'parse' | 'runtime'`；`env.onDiagnostic` 收到 `{ type: 'expression', message: '表达式语法错误' | '表达式求值失败', path, detail: { expression, phase, reason }, error }`；debug 开关下控制台输出同一诊断 | Vamis D8 诊断契约；Amis `evalJS` catch `console.warn` |
| 安全 | 表达式 / 模板走 `@vamis/formula` parser，不执行任意 JS；JS 字符串函数体仍只在受信任入口（`env.trusted` / 动作脚本） | `tools` / `env.trusted` 既有边界 |

`formula.ts` 只保留 `GETRENDERERDATA` / `GETRENDERERPROP` 函数注册与 `@vamis/formula` 兼容再导出；205 处 core / renderer 既有调用继续从同一门面进入 `expr.ts`，不再各写 catch。

## 2. Formula 变化

- `formula` 含 `${` 走 `tryEvalValue`（整串 `${a + b}` 写回 number；混合 `你好 ${word}` 写回字符串），否则走 `tryEvalFormula`；`NaN` → `0` 保留（Amis 空值示例）。
- `condition` 模板 / 表达式统一走同一层；求值失败不应用（Amis `evalJS` 返回 `null`），诊断带 `path`（schema `id || name || 'formula'`）。
- `initSet` 求值失败时**不写值**（对齐 Amis `result !== null && setPrinstineValue(result)`，保留原字段值）；`autoSet` / `doAction` 失败时写 `''`（对齐 Amis `onChange(nextResult ?? '')`）。成功路径与原有值一致。
- 错误展示：Amis `FormulaControl.render()` 固定返回 `null`，`evalJS` 仅 `console.warn`，**无可见错误块**；Vamis 保持同一可见 UI（不新增控件 / 提示），把结构化错误经 `env.onDiagnostic` 交宿主，debug 开启时控制台分组显示。该差异（Vamis 结构化诊断增强）有 Amis 源码依据，不是缺 UI。

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿 **2031** 条：formula **185** + core **1172** + editor **8** + sdk **666**。
  - 新增 core `expression-layer.test.ts` 7 条：ExprApi 成功路径、类型 / 转义、默认转义与 `|raw`、语法错误诊断（`phase: 'parse'` + `path`）、运行时异常（`phase: 'runtime'` + `error`）、模板回退、无 env / `report: false` 静默。
  - 更新 `diagnostic.test.ts` 语法错误 message / detail；`formula-renderer.test.ts` 静态门禁改查新统一入口 token。
  - 新增 SDK `formula-ui.test.ts` 4 条（共 5 条）：新表达式 `${a + b}` 写回 number 与混合模板字符串、语法错误保留初始值（9）且不渲染公式控件、运行时异常不破坏表单且诊断带路径、模板默认转义 / `|raw` 安全回归。
- `pnpm sdk:build` 通过（对照目录 2292）。
- `pnpm compare --page formula`（桌面 1100×800）：**4/5，fail 1，P0 0**；`--mobile`（375×812）：**4/5，fail 1，P0 0**。唯一失败是 `components-form-formula-3` 日期示例探针 `formula.value: Amis "" / Vamis "2026-12-22"`，为既有 Amis 隐藏值探针噪声（日期实际都在 debug 树输出 `date: 2026-12-22`）。

## 4. 真实双站浏览器证据

**工具**：Playwright Chromium。
- 文档站：Amis `http://127.0.0.1:8888/zh-CN/components/form/formula` vs Vamis `http://127.0.0.1:5173/components/form/formula`，视口 1440×1000，浅 / 深（`localStorage amis-theme=dark` / `vamis-theme=dark`），逐段滚动触发懒挂载后采集 6 个示例（基本、自动、手动、条件、新表达式日期、新表达式小数）。
- 截图（`/tmp/vamis-verify/`，不入库）：`amis-formula-desktop-{light,dark}-ex0..5.png`、`vamis-formula-desktop-{light,dark}-ex0..5.png`、`*-top.png`；计算样式原始数据 `formula-metrics.json`、`wrappers.json`。
- 受控 SDK harness（同 schema / 同数据 / 同状态，`packages/vamis-sdk/dist/sdk.js` + Amis 6.13.0 SDK；1100×800 桌面与 375×812 移动；含 375px 浅色）：`harness-{amis,vamis}-{desktop,375}-{basic,manual,condition,date,float,syntaxError,runtimeError,template}.png`，行为与诊断 JSON `harness-report.json`。
- 交互结果：基本示例两边填入 `2`/`3` → `sum=5`；手动示例两边 `3`/`4` 后点「计算」→ `sum=7`；条件示例单选 `a` 后 Vamis `b=''`（Amis 独立页同样清空，见 `condition-isolated.log`）；日期示例两边 debug 树均输出 `date: 2026-12-22`。
- 错误场景：语法错误 `a +`、运行时异常 `NO_SUCH_FN(1)` 两边 `sum` 均保留初始值 `9`、表单不崩、无可见错误块；Amis 输出 `console.warn`（`evalJS` catch），Vamis 产出 `onDiagnostic`（`type: expression`, `path: sum`, `detail.phase: parse/runtime`, `detail.expression`, `reason`）。Vamis debug 开启时由 `reportDiagnostic` 输出 `[vamis diagnostic] expression: ...`。
- 安全场景：两边 `<div class="tpl-escaped">${name}</div>` 内 `<b>Vamis</b>` 均被转义为文本（`innerHTML: &lt;b&gt;Vamis&lt;/b&gt;`，无 `<b>` 子节点）；`${name|raw}` 才渲染真实 `<b>`。

## 5. 计算样式实测（可见控件，浅 / 深）

桌面文档站同一示例（基本用法）首项输入与标签，同一角色对比（Amis 取 `.cxd-Number` 外盒，Vamis 取 `.vamis-number` 外盒；两站文档预览列宽 788 / 878，故宽度差属宿主，不计组件）：

| 项 | 浅色 Amis | 浅色 Vamis | 深色 Amis（全局 token） | 深色 Vamis |
|---|---|---|---|---|
| 控件盒高 / 字号 / 圆角 | 32px / 14px / 4px | 32px / 14px / 4px | 32px / 14px / 2px | 32px / 14px / 2px |
| 输入背景 / 边框 | #ffffff / 1px #e8e9eb | #ffffff / 1px #e8e9eb | 主题暗底 / 暗边线 | rgb(24,34,48) / rgb(70,83,106) |
| 禁用背景 / 文字 | #f7f8fa / rgb(184,186,191) | #f7f8fa / rgb(184,186,191) | 暗色禁用档 | rgb(32,43,58) / rgb(154,166,180) |
| label 字号 / 字重 / 色 | 14px / 400 / rgb(92,95,102) | 14px / 400 / rgb(92,95,102) | 14px / 400 / rgb(232,233,235) | 14px / 400 / rgb(212,218,227) |
| 提交按钮 | 54×32 / #2468f2 / radius 4 | 54×32 / #2468f2 / radius 4 | 54×32 / #1677ff（dark `--primary`） | 54×32 / #2468f2 / radius 2 |

## 6. 与 Amis 的差异表

| # | 项 | Amis 6.13.0 | Vamis | 源码 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 错误呈现通道 | `evalJS` catch 后 `console.warn` 返回 null；Formula render 返回 null，无可见错误块；错误不结构化外抛 | 可见层同为隐藏 / 不新增错误块；额外把 `parse` / `runtime` 错误写 `env.onDiagnostic`（`type: expression`, `detail.phase/reason`），debug 时控制台分组输出 | Amis `amis-core/src/utils/tpl.ts:193-219`、`amis/src/renderers/Form/Formula.tsx:173-177`；Vamis D8 诊断契约 | 对齐可见行为；诊断增强按 Vamis D8 记录，不改变 Amis 兼容 |
| 2 | `initSet` / `autoSet` 异常写值 | `evalJS` 返回 null：`initSet` 不写（保留初值）；`autoSet` `onChange(result ?? '')` 清空；`doAction` 写 null | `initSet` 保留初值；`autoSet` / `doAction` 写 `''` | Amis `Formula.tsx:113-128, 131-160`；`tpl.ts:216-218` | 对齐；SDK / harness 实测错误时初始值 9 保留 |
| 3 | 日期示例探针对比值 | 探针读到 `formula.value` 为 `""`（隐藏值） | 探针读到 `"2026-12-22"` | 既有探针噪声；两边 debug 树均显示日期 | 不改运行时；compare P0 0 |
| 4 | 文档站预览列宽 / 编辑按钮 | Amis `.Playgroud-preview` 宽 788；无「编辑 Schema」 | Vamis 预览 878；多文档壳「编辑 Schema」按钮 | 两站文档宿主壳 | 记录；组件盒模型按同角色比较一致 |
| 5 | 全局深色 token（输入 / 按钮 / label 色） | dark `--primary: rgb(22,119,255)`、暗底 `rgb(21,28,38)`、边线 `rgb(92,96,102)`、label `rgb(232,233,235)` | 保留 brand-5 `rgb(36,104,242)`、暗底 `rgb(24,34,48)`、边线 `rgb(70,83,106)`、label `rgb(212,218,227)` | 既有全局主题策略，见 Panel verify §5 #1–#3；非 Formula 专属皮肤 | 记录，不改组件 token |
| 6 | 375px 文档井 | 文档站 375 预览井过窄（既有 lessons） | 同左；布局结论以 SDK 375 为准 | 组件 375×812 SDK harness 两站结构 / 顺序一致（Vamis 移动字号沿用全局 token） | 记录；按 SDK `--mobile` 4/5 P0 0 |
| 7 | debug JSON 树排版 | 单行紧凑（`{1 item"date":"2026-12-22"}`） | 带空格布局（`{ 1 item "date" : "2026-12-22" }`） | 既有共享 JSON 树 / 渲染器排版，不在 Formula 范围 | 记录；值一致 |
| 8 | Formula 可见占位 | `render()` 返回 `null`；`input-formula` 才走只读输入 | `type: formula` 无控件；`input-formula` 另项 | Amis `Formula.tsx`；Vamis `Formula.vue` | 对齐；SDK 测试断言无额外 `input` |

## 7. 复跑

```bash
pnpm typecheck
pnpm test
pnpm sdk:build
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page formula
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page formula --mobile
# 文档站双站截图：node /tmp/verify-formula2.cjs（脚本与 /tmp/vamis-verify/ 证据不入库）
```
