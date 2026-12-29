# InputVerificationCode 文档逐章双站验证规格

> 日期：2026-12-29 · 类型：`input-verification-code`
> 基准：Amis **6.13.0**（`../amis`：`InputVerificationCode.tsx`、`amis-ui/VerificationCode.tsx`、`_verificationCode.scss`、`docs/zh-CN/components/form/input-verification-code.md`）
> Vamis：`http://127.0.0.1:5173/components/form/input-verification-code`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/input-verification-code`
> 证据目录：`.gstack/input-verification-code-verify-2026-12-29/`（`report2.json` / `dark-mobile.json` / `mobile2.json` + 双站截图，gitignored）

## 1. 本批修复

1. **无名 Schema 内部状态**：文档末尾 `finish` / `change` 两个事件示例的 `input-verification-code` 没有 `name`。原实现 `rawValue` 无 `name` 时只读 `props.schema.value`，`commitText` 又不写回，导致逐格输入后值不保留、焦点卡在第 2 格、`finish` 永远不触发（Amis `VerificationCode` 用 `useMergeValue` 维护内部值）。现在增加 `innerValue` 本地状态（有 `name` 仍写 `fieldApi`；无 `name` 写 `innerValue`），`clear` / `reset` / `setValue` 的 `doAction` 同步支持无 `name` 本地值，外部 `schema.value` 变化可回填。
2. **禁用态底色**：`.vamis-root [data-slot='input']:disabled` 位于 `@layer components`，被 Tailwind `bg-card` utility 压过，禁用格实际白底；`styles.css` 无层规则将 `.vamis-verification-code .vamis-verification-code__input:disabled` 设回 `--control-disabled-bg` / `--control-disabled-color` / `--input`（浅色实测底 `rgb(247, 248, 250)` 对齐 Amis）。

新增回归：`packages/vamis-sdk/__tests__/input-verification-code-ui.test.ts` 3 条（无名状态 + change/finish 事件 toast、`separator` null 跳过 + `doAction` setValue/clear/reset + 长度、disabled/readOnly 只读保护）；既有 `input-verification-code-contract-runtime.test.ts`（1）与 `heavy-input-batch-ui.test.ts`（22）保持通过；`pnpm typecheck` **0**。

## 2. 文档章节逐项核对（桌面 1350×1000）

| 章节 / 文档示例 | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（长度 6） | 6 格 `text`，35×31，padding 4×10，字号 14/行高 21，圆角 4，居中 | 同 6 格 35×31 / padding 4×10 / 14/21 / 圆角 4 / 居中 | 一致（宿主宽度 738 vs 736 的 2px 壳差） |
| 密码模式 `masked: true` | 6 格 `type=password`，35×31 | 同 | 一致 |
| 自定义分隔符（length 9，表达式含 `index > 7 ? null`） | 9 格，分隔符 `-` 2 个（第 3、6 格后），`null` 跳过 | 同 2 个 | 一致 |
| 状态：disabled / readOnly | disabled 6 格值 `123456`、readOnly 6 格值 `987654`；disabled 底色 `rgb(247,248,250)` | 同值 / 同禁用与只读属性；禁用底色已对齐 `rgb(247,248,250)` | 一致；禁用文字色 Amis `rgb(84,84,84)` vs Vamis token `rgb(184,186,191)`（全局 disabled token 差） |
| 事件 finish（文档 toast `${event.data.value}`） | 逐格输入 `987654` 填满后 toast `987654` | 修复后表单无 `name` 仍保留各格值并 toast `987654` | 一致 |
| 事件 change（文档 toast `${event.data.value}`） | 输入 `5` 后 toast `5`，再填满后同时有 finish `987654` | 同 | 一致 |
| 粘贴 / 退格 / 自动聚焦 / 单击首空 | 输入 `123` 焦点第 4 格，粘贴 `456789` 补全 `123456`；键盘输入按格分配 | 同 | 一致 |
| 属性表（length / masked / separator + FormItem 公共） | 源码与文档仅这 3 个组件自有属性；`separator` 表达式只读 index/character | 全部消费；`length` 正数兜底 6；`separator` `filterTpl` 求值 null 跳过 | 一致 |
| 发送验证码 / 校验 API | Amis 6.13 源码与文档无该字段 | 不伪造，文档差异已写明 | 非目标（对齐 Amis） |

计算样式：正常格 Vamis 文字色 `rgb(21,27,38)` vs Amis `rgb(0,0,0)`（既有全局文本色差）；边框 `rgb(232,233,235)`、圆角 4、字号 14 / 行高 21 一致。

## 3. 深色（桌面）与 375 移动核对

- **深色桌面**：6 个文档示例两站格数 / 类型 / 值 / 分隔符数一致（6/6/9/12/6/6，分隔符 0/0/2/0/0/0），单格 35×31 一致；Amis 深色用 `dark-` 前缀且输入保持白底 + 圆角 2，Vamis 深色走全局 `--input/--card` token（暗底 + 圆角 4），属于已记录的全局深色 Input 皮肤差；输入 `123` 行为两站一致；0 pageerror。
- **375 移动浅色**：双方注入同一组合 Schema（基本 / 密码 / 分隔符 / disabled / readOnly）到文档首个示例；5 组根节点格数 `[6,6,9,6,6]`、分隔符 `[0,0,2,0,0]`、password 6、disabled 6、readOnly 6 全部一致；单格宽 35 一致，高度 Amis **34** / 字号 **16** vs Vamis **31** / 字号 **14**（既有全局移动字阶差，见重型输入批 §5 #1/#17）；双站截图 `.gstack/.../amis-mobile-combined.png` / `vamis-mobile-combined.png`，0 pageerror。

## 4. 差异与剩余项（均为可数全局项 / 非目标）

1. 文字色：正常 Amis `rgb(0,0,0)` vs Vamis `--text-color`；禁用文字色 Amis `rgb(84,84,84)` vs Vamis `--control-disabled-color`（全局 Input 禁用 token）。
2. 深色 Input 皮肤：Amis 深色白底 / 圆角 2 vs Vamis 深色 token 底 / 圆角 4（全局 `--input` / dark radius）。
3. 375 移动字阶：Amis 16px → 单格高 34；Vamis 14px → 单格高 31（全局移动字号）。
4. 文档宿主宽度 738 vs 736 / 764 vs 762（2px 壳差）。
5. `themeCss` / `wrapperCustomStyle` 未接（`INPUT_VERIFICATION_CODE_STYLES = []`，归全局 CustomStyle 管道）；`placeholder` / `gap` / `readonly` 小写 / `maxLength` 非本组件属性（与 Amis 源码一致）。
6. 发送验证码按钮 / 校验 API 非 Amis 6.13 能力（源码与文档均无），业务用 `onEvent.finish|change` 或 FormItem 校验。

## 5. 结论与进度

- `input-verification-code` **75% → 80%**：文档全部章节（基本 / 密码 / 自定义分隔符 / 状态 / 属性表 / finish・change 事件）逐项双站核过，桌面浅/深与 375 移动实测通过；本轮修复无名 Schema 状态与禁用底色两个真实缺陷并补 3 条回归。剩余仅全局 token / 移动字阶 / themeCss 与 Amis 不存在的发送校验非目标，符合 80% 档。
