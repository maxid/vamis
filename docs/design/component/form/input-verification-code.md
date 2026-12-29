# InputVerificationCode 验证码 · `input-verification-code` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/input-verification-code) · Amis：`/zh-CN/components/form/input-verification-code`
> 盘点日期：2026-11-18（2026-12-29 更新到 80%）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

InputVerificationCode 已对齐 Amis 6.13.0 `VerificationCode` / `InputVerificationCode.tsx` 的文档全部章节：`length`（默认 6）、`masked`、`separator` 表达式（index/character，null 跳过）、逐格输入、粘贴从当前格填充、Backspace 前移删除、单击首空聚焦、填满自动失焦并派 `finish`、`change` 事件、readOnly/disabled、clear/reset/setValue 与无 `name` 时的内部值。桌面浅/深与 375 移动双站核过；余全局文字/禁用色、深色 Input 皮肤、移动字阶与 `themeCss` 管道，见 [2026-12-29 验证规格](../../../superpowers/specs/component/form/2026-12-29-input-verification-code-completion-verify.md)。

## 1. 边界与优先级（先读）

1. **值**：完整字符串按 `length` 切片，逐格显示；值写回 FormItem 字段（`fieldApi.setValue(name, value, 'input')`），无 `name` 时写组件内部 `innerValue`（文档事件示例依赖）。
2. **输入**：每格只保留一个字符；`separator` 仅负责显示分隔，不进入值；`masked` 仅切换 `type=password`。
3. **长度**：`length` 非正数兜底 6；非整数取整（增强于 Amis `new Array` 行为）；长度变化时按新长度重切显示。
4. **焦点**：输入后下一拍移动到首个空格；填满时 `finish` 并 blur 末格；Backspace 在已填间隙前移删除。
5. **事件**：`change` 先于写值派发，`preventDefault` 阻止写值与焦点/后续 `finish`；`finish` 在填满写值后派发；`clear`/`reset`/`setValue` 组件动作直接写值不派事件。
6. **包边界**：无 `<style>`、无 fetch；Input 原语 + token。

### 边界用例

- 空 / 部分 / 全填 / 粘贴多字符 / Backspace / 单击首空 / 长度 9 分隔符 null 跳过
- 无 `name` 事件示例（内部状态）；`masked`；disabled / readOnly；`separator` 非字符串或空
- `clear` / `reset` / `setValue`（含无 `name` 本地值）
- 375 窄屏换行/溢出、深色、浅色

### 优先级

1. 值与逐格状态（含无 name）；2. 焦点/粘贴/退格；3. 事件与动作；4. 样式/窄屏/深色。

## 2. 复杂度

- 等级：**M 中**（Amis `VerificationCode.tsx` 约 200 行 / 文档 103 行；Vamis 约 220 行）；依赖 `FormItem`、`input-text`。
- 风险：Vue 受控输入与焦点移动时序、无 name 时的内部值、`change` preventDefault 的写值阻断、浮层无（无独立弹层）。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 验证码字符串 | 已接；无 `name` 内部 `innerValue` |
| `length` | 位数，默认 6 | 已接 |
| `masked` | 密码模式 | 已接 |
| `separator` | 表达式（index/character），null 跳过 | 已接 |
| `readOnly` / `disabled` | 状态 | 已接；disabled 底色对齐 `--control-disabled-bg` |
| 粘贴 / 退格 / 自动聚焦 | 输入体验 | 已接 |
| 事件 `finish` / `change` | 文档事件表 | 已接（含 `preventDefault`） |
| 动作 `clear` / `reset` / `setValue` | 组件动作 | 已接（API + 无 name 本地值） |
| 发送验证码 / 校验 API | 文档/源码无 | 非目标，不伪造 |

## 4. 架构

- [`form/InputVerificationCode.vue`](../../../../packages/vamis/src/renderers/form/InputVerificationCode.vue)：`innerValue` / `rawValue` / `chars`、`onInput` / `onKeydown` / `onPaste` / `onClick`、`commitText`（change → 写值 → 聚焦/填满 → finish）、`doAction`、scoped API。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label / 校验 / 静态。
- 无独立弹层；无 `<style>`；`Input` 走 `@maxid-open/vamis-ui`。

### 数据流

```text
field value (或 innerValue)
  → rawValue.slice → chars（length 个）
  → onInput/onPaste/onKeydown 组装 nextText
  → emitEvent('change') （prevented → 中止）
  → fieldApi.setValue / innerValue = nextText
  → nextTick → focusFirstEmpty
  → 全填 → emitEvent('finish') → 末格 blur
```

## 5. 样式

- `.vamis-verification-code`：flex、4px 列间距、`overflow: hidden`；每格 35×31、padding 4×10、居中、14/21、圆角 4。
- disabled 格走 `--control-disabled-bg` / `--control-disabled-color` / `--input`（unlayered 规则压过 Tailwind utility）。
- 桌面与 375 移动、深浅色截图见验证规格；遗留差异：正常/禁用文字色 token、深色 Input 皮肤、移动 16px/34 vs 14px/31 的全局差。

## 6. 当前状态与缺口

- 已接：文档全部章节与属性/事件；无名 Schema 内部状态；disabled 底色；动作 API；新增 SDK 回归 3 条。
- 未接/差异：`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道；文字色/禁用色/深色 skin/移动字阶为全局 token 差；发送验证码/校验 API 属 Amis 无此能力。
- 对照：TODO **80%**；2026-12-29 双站逐章（桌面浅/深 + 375 移动注入组合 schema）0 pageerror；未单独跑 `pnpm compare --page input-verification-code`（本批改为双站脚本逐章验证）。

## 7. 验收

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关：新增 3 + 既有 23）
- [x] `pnpm typecheck` 0
- [x] 双站逐章桌面浅色 / 深色核对
- [x] 双站 375 移动注入组合 Schema 核对
- [x] 深色 / 375px 窄屏截图核对

## 8. 后续

保持 80%：如后续统一全局 Input 深色皮肤/禁用文字 token 或接入 CustomStyle 管道，可回补差异后再评估 100%；发送验证码/校验 API 不在此组件内伪造（需业务 onEvent 或独立组件）。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 50%→75%。对齐 Amis 6.13.0 `VerificationCode`：`length`（默认 6）、`masked` 密码、`separator` 表达式（index/character，支持 null 跳过）、单格输入、粘贴从当前格填充、Backspace 删除前移、单击首空聚焦、填满自动失焦并派 `finish`、`change` 事件、readOnly/disabled、clear/reset/setValue；分格输入盒 35×31 对齐。 验证与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
> 2026-12-29 收口：75%→80%。修复无 `name` 时缺失内部状态（文档 finish/change 示例逐格输入不保留/事件不触发）与 disabled 白底；文档全部章节桌面浅/深 + 375 移动双站核过，新增 SDK 3 条回归；见 [验证规格](../../../superpowers/specs/component/form/2026-12-29-input-verification-code-completion-verify.md)。
