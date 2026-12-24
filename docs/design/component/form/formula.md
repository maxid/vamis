# Formula 公式 · `formula` 设计

> 状态：**进行中 90%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/formula) · Amis：`/zh-CN/components/form/formula`
> 盘点日期：2026-12-22。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Formula 是**公式写值**：`formula` / `value` 计算、`initSet` / `autoSet` / `condition`、组件 API apply 与 `id + target` 手动触发。公式、条件、模板统一走 core 表达式层 `packages/vamis-core/src/expr.ts`（D2），NaN → 0 保留；求值异常按语法 / 运行时写 `env.onDiagnostic`，可见 UI 对齐 Amis（隐藏控件、无可见错误块）。`input-formula` 编辑器仍是独立组件。

## 1. 边界与优先级（先读）

1. **计算**：`formula` 含 `${` 走 `tryEvalValue`（整串 `${a+b}` 返回 number 原类型，混合模板返回字符串），否则 `tryEvalFormula`（裸表达式）；`NaN → 0`（Amis 空值示例的初始值兜底）；结果 string / number。
2. **条件**：`condition` 含 `${` / `<%` 走 `tryEvalValue`，否则 `tryEvalFormula`；结果转 boolean；求值失败返回 false 不应用并已记诊断（对齐 Amis `evalJS` 返回 null）。
3. **写值**：`name + form` 才写；condition 不满足不写；`applying` 防回环；写值 reason = `formula`。
4. **错误处理**：`tryEval*` 返回 `{ ok, value }` 或 `{ ok: false, error: { phase: 'parse' | 'runtime' } }`；`initSet` 失败**不写值**（保留初始值，对齐 Amis `result !== null`）；`autoSet` / `doAction` 失败写 `''`（对齐 Amis `onChange(result ?? '')`）。
5. **autoSet**：监听 `form.store.data` / `data.value` 深比较；卸载停止 watch。
6. **initSet**：挂载先 `apply('init')`；false 不初始化。
7. **错误展示**：Amis `FormulaControl.render()` 返回 null 且 `evalJS` 只 `console.warn`，无可见错误块；Vamis 不新增可见 UI，结构化错误给 `env.onDiagnostic`（debug 时控制台分组输出）。
8. **包边界**：无 `<style>`、无 fetch；`type: formula` 不渲染控件；`input-formula` 只读展示另项。

### 边界用例

- 空 formula / 混合模板 / 整串 `${...}` / 裸表达式 / NaN / 对象归字符串
- 语法错误保留初值；运行时异常不崩表单；条件异常不应用；`initSet: false`
- autoSet / condition / disabled / 回环 / 卸载
- 模板默认转义 + 仅 `|raw` 输出 HTML
- 深色 / 375px 与双站计算样式（见验证规格）

### 优先级

1. 计算 / 写值；2. autoSet / condition；3. 防回环 / 诊断 / API；4. 样式（无专属皮肤）。

## 2. 复杂度

- 等级：**M 中**（Amis `Formula.tsx` 181 行；Vamis `Formula.vue` 约 130 行）。
- 依赖：`@maxid-open/vamis-core` `expr.ts` / `formula.ts`；`@maxid-open/vamis-formula` parser / evaluator；FormItem / Form 域。
- 风险：公式求值 / 回环 / NaN / 异常静默；模板安全默认转义。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `formula` / `value` | 公式；含 `${` 走整值 / 模板求值，否则裸表达式 | 已接（D2 统一） |
| `condition` | 作用条件（模板 / 表达式） | 已接；异常 false 并诊断 |
| `initSet` / `autoSet` | 初始应用 / 数据变化自动应用 | 已接；错误值语义对齐 Amis |
| `id` + `target` | 按钮 target 触发组件 apply | 已接（无 actionType 按钮也触发） |
| 错误诊断 | `env.onDiagnostic`：`type: expression`、`phase`、`path`、`expression`、`reason`、`error` | 已接（D8 契约） |
| `input-formula` 编辑器 | 独立组件，只读 Input 展示 | 另项 |

## 4. 架构

- [`form/Formula.vue`](../../../../packages/vamis/src/renderers/form/Formula.vue)：computed 求值状态（`evaluateFormula`）/ `conditionMet` / `apply(mode)` / watch / API。
- [`core/src/expr.ts`](../../../../packages/vamis-core/src/expr.ts)：D2 统一表达式层 `ExprApi`（`eval` / `evalValue` / `evalTemplate` / `evalCondition`）与 `tryEval*` 结构化结果；模板默认转义与 `|raw` 边界；诊断分类。
- [`core/src/formula.ts`](../../../../packages/vamis-core/src/formula.ts)：`@maxid-open/vamis-formula` 兼容门面 + `GETRENDERERDATA` / `GETRENDERERPROP` 函数注册。
- [`core/__tests__/expression-layer.test.ts`](../../../../packages/vamis-core/__tests__/expression-layer.test.ts)：7 条统一层回归；[`vamis-sdk/__tests__/formula-ui.test.ts`](../../../../packages/vamis-sdk/__tests__/formula-ui.test.ts)：5 条 UI / 错误 / 安全回归。

## 5. 样式

- `formula` 类型不渲染自身控件（对齐 Amis `wrap: false` / `render()` 返回 null）；`input-formula` 保留只读 Input（该 type 另项）。无专属类、无 `<style>`。
- 真实双站（Amis 文档站 vs Vamis 文档站，桌面 1440 / 深色；SDK harness 1100 + 375×812）实测：浅色 `.cxd-Number` 与 `.vamis-number` 外盒均 32px 高 / 14px / radius 4px / 白底 `1px #e8e9eb` / 禁用 `#f7f8fa` / label `14px rgb(92,95,102)` / 提交按钮 `54×32 #2468f2`；深色沿用全局 token 差异（见验证规格差异表 §5 与 Panel verify §5）。文档 375 井与宿主列宽差记录在验证规格。

## 6. 缺口

- Amis `addHook('init')` 表单初始化钩子（`formInited` 后才 initSet）与模板 condition 的 `__prev` 差异比较属高级项，未接。
- `input-formula` 编辑器归该 type 另项，不计入 Formula。
- 无专属皮肤 / `themeCss`（Amis Formula 源码无 themeCss）。

## 7. 验收

- 计算 / 模板 / 整串原类型 / NaN / autoSet / condition / 卸载；语法 / 运行时失败保留初值且不崩。
- 诊断：`onDiagnostic` 收到 `expression` 类型、phase、path、expression、error；debug 开关时控制台输出。
- 模板默认转义与 `|raw` 回归；旧调用方全部从 `formula.ts` 门面进入 `expr.ts`。
- `pnpm typecheck` 0；`pnpm test` **2031** 全绿；`pnpm compare --page formula` 桌面 / 移动 **4/5（P0 0）**。
- 双站截图 / 计算样式 / 行为记录见 [验证规格](../../../superpowers/specs/component/form/2026-12-22-formula-d2-expression-verify.md)。

### 验收清单（文档核对：12 / 12 + D2 新增）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（apply / reload / target 手动应用）
- [x] 边界用例逐项核对（语法 / 运行时 / 条件 / 模板）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test` 全量 2031 通过（本卡新增 core 7 / SDK 4）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page formula` 桌面 / 移动 4/5（P0 0，日期隐藏值探针噪声）
- [x] 深色 / 375px 双站实测（见验证规格）
- [x] D2 统一表达式层 + 错误诊断 + 模板默认转义 / `|raw` 边界回归

## 8. 后续

D2 表达式层与 Formula 错误诊断已收口；余 Amis 高级 init hook / condition `__prev` 语义，`input-formula` 编辑器另项。

---

返回 [组件设计索引](../README.md)
