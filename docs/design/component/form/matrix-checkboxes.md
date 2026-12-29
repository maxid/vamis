# MatrixCheckboxes 矩阵勾选 · `matrix-checkboxes` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/matrix-checkboxes) · Amis：`/zh-CN/components/form/matrix-checkboxes`
> 盘点日期：2026-11-18（2026-12-29 更新到 80%）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

MatrixCheckboxes 已对齐 Amis 6.13.0 `MatrixCheckboxes.tsx` / Table 盒模型与文档全部章节：二维值 `matrix[列][行] = {...column,...row,checked}`、`multiple`、`singleSelectMode: cell/row/column`（radio 不可反选）、`xCheckAll`/`yCheckAll` 与列/行半选、`rowLabel`/行描述、`textAlign`、`source` 远程 rows/columns（URL 插值变化重拉、value 合并）、change 事件、clear/reset/reload/setValue 动作与 scoped API（含 `setData`）；表格 th 44 / 全选 49.5 / td 49.5、checkbox 24×21 + `margin 5.5px 8px 0 0`、首末列 padding 12/16 对齐 Amis Table。桌面浅/深与 375 移动双站逐章核过；余全局深色 token、移动宿主 padding/字阶、json 排版与 Spinner 遮罩等可数差异（见 [2026-12-29 验证规格](../../../superpowers/specs/component/form/2026-12-29-matrix-checkboxes-dual-site-verify.md)）。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **值格式**：column-major 二维数组 `value[x][y] = { ...column[x], ...row[y], ...cell, checked }`；source 返回 `value` 需用新 rows/columns 合并后再写回。
2. **行列来源**：`schema.columns/rows` 与 `source` 返回的 `columns/rows` 经 `normalizeOptions`；空行列不崩；source URL 插值变化才重拉，其它 data 变化不重拉。
3. **勾选写回**：`multiple:true` 单元格切换；`multiple:false` 单选按 `singleSelectMode: column(默认)/cell/row` 互斥且 radio 不能反选；无 `name` 目前不写回（文档所有示例带 `name`）。
4. **全选**：仅 `multiple:true` 时 `yCheckAll`（列头）/ `xCheckAll`（行头）渲染；列/行半选用 `aria-checked=mixed`；列头点击整列切换、行头点击整行切换。
5. **事件/动作**：`change` 先于写值派发，`preventDefault` 阻止写值；clear/reset/setValue 组件动作直接写值不派 change；`setValue` 经 `setData({ value })`（`applySetValue` 路径）；`reload` 重拉 source。
6. **包边界**：无 `<style>`、无 fetch；Checkbox 原语 + token；表格样式在 `styles.css`。

### 1.2 边界用例

- 空 rows/columns、单行/单列、半选（首行选中但非全选）
- 全选列/行切换、单选三模式、重复点击已选 radio
- 远程 source（data.columns/rows/value、URL 插值变化、失败 banner 双语）
- change preventDefault、clear/reset/setValue/reload
- 窄屏横向滚动、宽表、深色、行描述

### 1.3 优先级

1. 值/全选/单选；2. source 与 value 合并；3. 事件/动作；4. 表格度量与移动/深色。

## 2. 复杂度

- 等级：**L 重**（Amis `MatrixCheckboxes.tsx` 587 行 / 文档 124 行；Vamis 约 330 行）；依赖 `FormItem`、`checkbox`、`Options` 归一化。
- 风险：列宽/行高由 checkbox margin 与 cell padding 共同决定；source 在 data 变化时的重拉时机；Amis 文档 reload 示例误写 list-select。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `columns` / `rows` | 列/行选项（label + 任意附加属性） | 已接，附加属性并入 cell 值 |
| `rowLabel` | 左上角表头文字 | 已接 |
| `source` | 远程 rows/columns/value | 已接（URL 插值重拉、竞态序号、value 合并、失败 banner） |
| `multiple` | 默认 true | 已接 |
| `singleSelectMode` | `column`(默认)/`cell`/`row` | 已接（radio 不反选） |
| `textAlign` | 默认 multiple ? left : center | 已接（含 RTL 反转） |
| `xCheckAll` / `yCheckAll` | 行/列全选 + 半选 | 已接 |
| change 事件 | `[name]: Array` | 已接（文档 toast 示例） |
| 动作 clear / reset / reload / setValue | 清空 / 初始值 / 重拉 / 写值 | 已接（setValue 走 `setData`） |
| `themeCss` / `wrapperCustomStyle` | 皮肤 | 全局 CustomStyle 管道，暂未接 |

## 4. 架构

- [`form/MatrixCheckboxes.vue`](../../../../packages/vamis/src/renderers/form/MatrixCheckboxes.vue)：`matrix` 计算值（mergeCell/normalize）、`toggleCell/toggleColumn/toggleRow`、`reload`（sourceKey + mergeSourceValue）、`emitChange/commit`、`doAction`、`setData`、scoped API、运行时双语文案。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label/校验/静态。
- `@maxid-open/vamis-ui` Checkbox（reka checkbox）+ `styles.css` 矩阵表格配方。

### 数据流

```text
columns/rows (props 或 source)
  → matrix[x][y] = {...column, ...row, ...cell, checked}
  → 点击 cell/col/row → clone → 互斥/切换 → emit change（prevented → 中止）
  → fieldApi.setValue(name, next)
  → source: URL 插值变化 / reload 动作 / 挂载 → requestApi → data.columns/rows/value 合并
```

## 5. 样式

- `.vamis-matrix`：`border-collapse: separate; border-spacing: 0`；`th/td` padding `11px 10px`；th 首末 `12px`、td 首末 `16px`；thead bg `--colors-neutral-fill-10`、下边框 `--card`、右分隔 `--card`、首末上圆角 `--radius`、`white-space: nowrap`；tbody td 12px/18。
- `.vamis-matrix .vamis-checkbox`：24×21、`margin: 5.5px 8px 0 0`、inline-flex 居中、14/21；radio 样式覆盖圆点。
- `.vamis-matrix-control` 横向滚动；行描述 12px `--text-muted`；错误 banner 走 destructive token。
- 双站度量：桌面 th 44 / 全选 49.5 / td 49.5、首末列 padding 12-10 / 16-10 与 Amis 一致（宽差 2px 来自宿主）；深色与移动截图见验证规格。

## 6. 当前状态与缺口

- 已接：文档全部章节与属性/事件/动作；source 重拉与 value 合并；单选 radio；`setData`；表格度量对齐；新增 SDK 3 条回归。
- 差异/未接：深色 th/td/checkbox 走全局 token；375 移动 Vamis Page 16px padding 导致控制区窄（宽表横向滚动/窄列换行）；`|json` 排版紧凑 vs Amis 2 空格；source 加载中无 Spinner overlay；`themeCss`/`wrapperCustomStyle` 全局管道；reset 按文档回初始值（Amis 文档示例未重置）。
- 对照：TODO **80%**；桌面浅 12 个示例/动作双站逐个核对，深色与 375 移动注入组合 Schema 核对，0 pageerror；未单独跑 `pnpm compare --page matrix-checkboxes`。

## 7. 验收

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis Matrix / options 工具已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（Matrix 相关：新增 3 + 既有 25）
- [x] `pnpm typecheck` 0
- [x] 双站逐章桌面浅色（12 示例/动作）
- [x] 双站深色 + 375 移动注入组合 Schema
- [x] 深色 / 375px 截图核对

## 8. 后续

如后续统一全局深色表格/checkbox token、移动 Page 内边距、Spinner 遮罩与 CustomStyle 管道，可回补差异后再评估 100%；Amis 文档 reload 示例的 list-select 笔误不复制。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 40%→70%。对齐 Amis 6.13.0 二维值 `matrix[列][行] = {...column,...row,checked}`（不再是 `row-col` 字符串）；`multiple`、`singleSelectMode: cell/row/column`、`xCheckAll`/`yCheckAll` 及列/行半选、`rowLabel`/行描述、`source` 远程 rows/columns、change 事件、clear/reset/setValue/reload 动作。 验证与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
> 2026-12-29 收口：70%→80%。表格盒模型对齐 Amis Table（th/td 高度与首末列 padding、checkbox 24×21 + margin 5.5/8）；source URL 插值重拉与 value 合并；radio 不可反选；setData 修复 setValue 动作；新增 3 条 SDK 回归，桌面浅/深 + 375 移动双站逐章核过，见 [验证规格](../../../superpowers/specs/component/form/2026-12-29-matrix-checkboxes-dual-site-verify.md)。
