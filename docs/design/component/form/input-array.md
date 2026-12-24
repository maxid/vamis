# InputArray 数组输入 · `input-array` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/input-array) · Amis：`/zh-CN/components/form/input-array`
> 盘点日期：2026-11-18；复核：2026-12-09。

## 0. 一页结论

InputArray 是 Combo 的简化版：值是一维数组，`items` 定义一个重复表单项，行内用 NestedFormScope。本轮补齐 `scaffold`、`addable` / `removable`、`addButtonText`、`minLength` / `maxLength`、`disabled` 透传，并修正删除最后一行回写空数组；`flat` / 对象数组值形态保持原有成对转换。

余 `draggable` / `draggableTip` 与多字段 `items`（后者属于 Combo）。70% 是主路径可用、剩余缺口可数的水位。

## 1. 边界与优先级（先读）

1. **值形态**：字段值是数组；`flat`（默认 true）决定提交扁平标量数组还是对象数组；`flattenArrayRows` / `inflateArrayRows` 成对使用。
2. **单 item**：只取 `items` 第一项，`name` 默认 `item`；多字段 items 需求未支持。
3. **行作用域**：每行 NestedFormScope；子项 `name` 是行内字段；`fieldName` 决定 flat 时取哪个字段。
4. **增删**：`addable` / `removable` 控制按钮显隐；`minLength` / `maxLength` 到界后隐藏对应按钮；删除最后一行回写 `[]`，UI 仍显示一个空行。
5. **scaffold**：对象按字段合并，标量写入 `{ [fieldName]: scaffold }`。
6. **禁用**：组件 disabled / 父级 disabled 透传到子 SchemaRenderer 与增删按钮。
7. **包边界**：无 `<style>`、无 fetch；按钮 / 行间距走 token。

### 边界用例

- 空值 / `[]` / 标量数组 / 对象数组
- `flat` true/false；items name/默认 item
- 增删到 0 行、删除中间行
- 子项 input-text/input-number/input-color 等
- 子项校验 / disabled / static
- 外部 setValue/reset 后行同步
- `scaffold` / `addable` / `removable` / min/max
- 窄屏、深色

### 优先级

1. 值 flat/inflate 与 empty 语义
2. 单 item / 行作用域 / 增删
3. 校验 / disabled
4. scaffold / addable / min/max
5. draggable / 多字段 items / 事件动作

## 2. 复杂度

- 等级：**M 中**（Amis `Form/InputArray.tsx` 70 行 + Combo 语义；Vamis 约 80 行）。
- 依赖：`form`、`FormItem`、`NestedFormScope`、`input-color` / `input-number` 等 items。
- 风险：值形态已稳定；剩余风险是拖拽排序需要行身份 / `$id`。

## 3. Amis 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `items` | 重复项 schema | 只取第一项 |
| `flat` | 扁平标量数组 | 已接（默认 true） |
| `name` | 字段 | 已接 |
| `addable` / `removable` | 增删开关 | 已接 |
| `addButtonText` | 新增文案 | 已接（默认「新增」） |
| `scaffold` | 新增默认值 | 已接（对象 / 标量） |
| `minLength` / `maxLength` | 行数限制 | 已接 |
| `disabled` | 禁用 | 已接，透传子项 |
| `draggable` / `draggableTip` | 拖拽排序 | 未接 |
| `inline` | 行内布局 | 未接（Amis 示例使用，布局差异未逐像素核） |
| 多字段 `items` | 对象数组 | 未接（Combo 领域） |
| 事件 / 动作 | 文档无独立表 | 不适用 |

## 4. Vamis 架构

| 文件 | 职责 |
|---|---|
| [`InputArray.vue`](../../../../packages/vamis/src/renderers/form/InputArray.vue) | 行数组、增删、flat 转换、item 行作用域 |
| [`NestedFormScope.vue`](../../../../packages/vamis/src/NestedFormScope.vue) | 行作用域 / persist |
| `form-extra.ts` | `flattenArrayRows` / `inflateArrayRows` 纯函数 |
| [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue) | label / 校验 / 静态 / 错误 |

### 状态

```text
field value ──inflateArrayRows(name, fieldName)──> rows
rows ──add/remove/persistCurrent──> flattenArrayRows(flat) ──setValue
```

- 空值展示 `[{}]`；删除最后一行写 `[]`，但 UI 仍补一个空行。
- `flat` true：提交标量数组；false：提交 `{[fieldName]: value}` 对象数组。
- `scaffold` 标量写入当前 `fieldName`，对象直接作为新行。

## 5. 样式与边界

- 行布局 `space-y-2 flex`；增删按钮走 `@maxid-open/vamis-ui` Button。
- 无专属皮肤类；无 `<style>`。
- 深色下输入框 / 按钮走 token；375 由移动对照覆盖。

## 6. 当前状态与缺口

- 已接：单 item 行、增删、flat/inflate、scaffold、addable/removable、addButtonText、min/max、disabled 透传、FormItem 壳、NestedFormScope。
- 未接：`draggable` / `draggableTip`、多字段 items、`inline` 布局逐像素对齐、事件/动作（Amis 文档无独立表）。
- 对照：桌面 / 移动 **2/2**（P0 0）。

## 7. 验收

- 新增 4 条 SDK 回归：scaffold 新增、addable/removable/disabled、min/max 边界、删除最后一行回写 `[]`。
- 真实浏览器：第二个示例新增行填入 `0`，行数 / 删除按钮同步。
- 深色已核；375 由移动对照覆盖。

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
- [x] `pnpm compare --page input-array` 桌面
- [x] `pnpm compare --page input-array --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

先补 `draggable`（需要稳定行 key / `$id` 与提交时的字段清理），再评估 `inline` 布局；多字段 items 继续留给 Combo。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 输入控件中段收口：状态 80%。改动、双站截图/计算样式证据与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-input-mid-todo-verify.md)。
