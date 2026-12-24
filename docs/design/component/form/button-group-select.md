# ButtonGroupSelect 按钮点选 · `button-group-select` 设计

> 状态：**进行中 85%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/button-group-select) · Amis：`/zh-CN/components/form/button-group-select`
> 盘点日期：2026-11-18；复核：2026-12-09。

## 0. 一页结论

ButtonGroupSelect 已从手写 `options → Button` 切到共享 `useOptionsControl`：`source`、单选 / 多选、`joinValues` / `extractValue` / `delimiter`、`labelField` / `valueField`、`autoFill`、`change` 事件与 `clear` / `reset` / `reload` / `setValue` 动作全部复用 Options 契约。UI 改为 Amis 的连体按钮组（`inline-flex`、邻钮 -1px 叠边、首尾圆角），并接 `vertical` / `tiled` / `block`、`btnLevel` / `btnActiveLevel`、`size`、`option.badge`、`readOnly` / `readOnlyOn`。

余 `buttons` 动作组、`btnClassName` / `btnActiveClassName`，以及 option 自定义 icon / label schema。80% 是主路径与布局都核过的真实水位。

## 1. 边界与优先级（先读）

1. **值形态**：`useOptionsControl` 统一 `parseOptionsValue` / `dumpOptionsValue`；单选写单值，多选按 `joinValues` 写字符串或数组，`extractValue` / `delimiter` 生效。
2. **切换**：点击调用 `ctl.toggle(option)`；禁用项、禁用表单、只读态都不写值；`change` 可 preventDefault。
3. **布局**：容器 `data-vamis-button-group`，`inline-flex` + wrap；`vertical` 纵排、`tiled` 等宽、`block` 拉满；邻钮 -1px 叠边，首尾保留圆角。
4. **表单**：`isFormItem: true`，包 FormItem；`label` / `description` / 校验 / static 由 FormItem 提供。
5. **包边界**：无 `<style>`、无 fetch；按钮 / 角标走 `@maxid-open/vamis-ui` 与共享 Host。

### 边界用例

- 空 options / 单选 / 多选 / `joinValues: false` / `extractValue` / 重复 value
- disabled option / 整体 disabled / `readOnly` / `readOnlyOn`
- `source` 变量或 API、`autoFill`
- `vertical` / `tiled` / `block` / `btnLevel` / `btnActiveLevel` / `size`
- `option.badge` 与组件级 `badge` 合并
- 外部 `setValue` / `reset` / `clear` / `reload`；窄屏换行 / 深色

### 优先级

1. 值形态与切换；2. options 契约 / 事件动作；3. 连体布局与主题；4. 角标 / 自定义 label。

## 2. 复杂度

- 等级：**M 中**（Amis 219 行；Vamis 约 110 行）；依赖 Options、FormItem、ButtonGroup 样式。
- 风险：值形态与布局都由共享契约兜底；剩余风险集中在 `buttons` 动作组与自定义 label。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `options` / `source` | 静态 / 动态选项 | 已接 |
| `multiple` / `joinValues` / `extractValue` / `delimiter` | 值形态 | 已接 |
| `labelField` / `valueField` | 选项字段 | 已接 |
| `autoFill` | 选中后自动填充 | 已接 |
| `vertical` / `tiled` / `block` | 布局 | 已接 |
| `btnLevel` / `btnActiveLevel` / `size` | 按钮主题与尺寸 | 已接 |
| `option.badge` / `badge` | 角标 | 已接（组件级与 option 合并） |
| `readOnly` / `readOnlyOn` | 只读 | 已接 |
| `buttons` | 动作按钮组 | 未接 |
| `btnClassName` / `btnActiveClassName` | 从类名反推 level | 未接 |
| option icon / label schema | 自定义内容 | 未接 |
| `change` | 值变化 | 已接 |
| `clear` / `reset` / `reload` / `setValue` | 组件动作 | 已接 |

## 4. 架构

- [`form/ButtonGroupSelect.vue`](../../../../packages/vamis/src/renderers/form/ButtonGroupSelect.vue)：`useOptionsControl` + 连体按钮组。
- [`optionsControl.ts`](../../../../packages/vamis/src/optionsControl.ts)：source / 值形态 / autoFill / 事件 / scoped 动作。
- [`styles.css`](../../../../packages/vamis-ui/src/styles.css)：`[data-vamis-button-group]` 叠边、首尾圆角、vertical / tiled。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label / description / 校验 / static。

### 数据流

```text
field value ──getSelectedOptions──> selected[]
click option ──toggleOption──> commit → change 事件 → dumpOptionsValue → setValue
```

## 5. 样式

- 容器：`position: relative; display: inline-flex; vertical-align: middle; flex-wrap: wrap`。
- 邻钮：`margin-left: -1px`（vertical 改 `margin-top: -1px`）；非首钮去左圆角，非末钮去右圆角。
- `tiled`：`display: flex; width: 100%`，子项 `flex-grow: 1`，按钮 `width: 100%`。
- `vertical`：`flex-direction: column; align-items: flex-start`，子项 100% 宽。
- 桌面实测：首钮 `2px 0 2px 0`、中钮全 0、末钮 `0 2px 0 2px`，邻钮 `-1px`，与 Amis `.ButtonGroup` 一致。

## 6. 缺口

- `buttons` 动作组（Amis 源码支持，文档属性表未列）。
- `btnClassName` / `btnActiveClassName` 的 `getLevelFromClassName` 映射。
- option 自定义 icon / label schema。
- 键盘方向键与 roving tabindex 未做。

## 7. 验收

- 新增 3 条 SDK 回归：单选写值 / 高亮、多选 joinValues、source + vertical/tiled/level + badge。
- 真实浏览器：点击 Option B 后 debug 值 `"type":"b"`，`data-variant` 从 outline 切到 default；叠边与圆角实测正确。
- 对照桌面 / 移动 **6/10**（P0 0）；4 条失败均为 `clear` / `reset` / `reload` / `setValue` 动作示例在 Amis 侧 `rendered:false` 的探针噪声，Vamis 侧动作已由单测覆盖。
- 深色桌面已核；375 由移动对照覆盖。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page button-group-select` 桌面
- [x] `pnpm compare --page button-group-select --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

先补 `buttons` 动作组与 `btnClassName` 映射；自定义 icon / label schema 再按实际需求接。保持值形态走共享 Options 契约，不要在本组件重写一份。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 输入控件中段收口：状态 85%。改动、双站截图/计算样式证据与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-input-mid-todo-verify.md)。
