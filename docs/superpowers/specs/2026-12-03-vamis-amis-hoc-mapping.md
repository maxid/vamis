# Amis HOC → Vamis Host / composable

- 日期：2026-12-03
- 状态：已落地（视觉 Host、`wrapControl` 写域与 `pipeIn` / `pipeOut` 值适配已接；`CopyableHost` 与 `QuickEditHost` 已覆盖 Static / Table / CRUD 单元格）
- 范围：所有渲染器共用的包装层，禁止在单个 type 里再发现一遍
- 参考：Amis 6.13.0 `factory.tsx` / `wrapControl.tsx` / `Item.tsx` / `Options.tsx` / `StaticHoc.tsx` / `PopOver.tsx` / `QuickEdit.tsx` / `Copyable.tsx` / `Badge.tsx` / `Scoped.tsx` / `WithStore.tsx`
- 关联：[运行时语义 D6 / D7](./2026-10-20-vamis-runtime-semantics-design.md)、[包分工](../../../.cursor/rules/packages.mdc)

## 0. 判据

Vue 对标 Amis HOC 只问一句：**有没有独立 DOM / 浮层要套在孩子外面？**

| 答案 | 落点 | 禁止 |
|---|---|---|
| 有（角标、放大镜、复制、行内编辑、Teleport） | `xxxHost.vue`：未启用只透传 slot | 在 Table / CRUD / List 各写一套 |
| 没有（写域、选项、Scope、Store） | composable / 现有壳 | 为了对齐名字做 `WrapControlHost` |

`FormItemWrap` 已经是 `FormItem.vue`，不必再叫 Host。

## 1. 栈（外 → 内）

Amis：`SchemaRenderer` → `HocScoped` → `HocStoreFactory` → 渲染器。表单项再套 `wrapControl` → `FormItemWrap` → `OptionsControl` → `@supportStatic()`。单元格：`Copyable` → `QuickEdit` → `PopOverable`。叶子：`withBadge`。

Vamis：

```
SchemaRenderer
  BadgeHost / PopOverHost          ← 视觉包装，按 schema 开关
    FormItem.vue                   ← chrome（label / 错误 / 布局）
      控件
        useFieldValue()            ← wrapControl 写域（tmp / 250ms / flush）
        useOptionsControl()        ← OptionsControl
```

`Tpl` 已是 `BadgeHost > PopOverHost`。全局浮层另挂 `DataTooltipHost` / `OverlayHost` / `ConfirmHost` / `ToastHost`（`VamisApp`），不是装饰器。

## 2. 对照表

| Amis | Vamis | 状态 |
|---|---|---|
| `withBadge` | `renderers/BadgeHost.vue` | 已接 |
| `PopOverable` | `renderers/PopOverHost.vue` | 已接 |
| TooltipWrapper / `[data-tooltip]` | `overlay/DataTooltipHost.vue` | 已接 |
| `Copyable` | `renderers/CopyableHost.vue` | 已接 Static / Table / CRUD 单元格（List 无 copyable 字段） |
| `QuickEdit` | `renderers/QuickEditHost.vue` | 已接 Static / Table / CRUD；私有 `vamis-table__edit*` 已删 |
| `FormItemWrap` | `FormItem.vue` | 已接 |
| **`wrapControl`** | **`useFieldValue(schema)` + Form flush 钩子** | 已接（含 `pipeIn` / `pipeOut`） |
| `OptionsControl` | `useOptionsControl` | 已接 |
| `@supportStatic` | `formItemStaticSelectorNode` | 已接 |
| `HocScoped` | `scope: self` / `provideScoped` | 已接 |
| `HocStoreFactory` | 各渲染器 Pinia / 本地 store | 不搬 MST |
| `withRemoteConfig` | 控件 `source` / `autoComplete` | 按 type 接，不另做 HOC |

## 3. wrapControl 写域（禁止再写进控件）

Amis `wrapControl`：`changeTmpValue` 即时 → `lazyEmitChange` trailing **250ms** 才进 FormStore；`addHook(flush)` 在提交前 `flush()`；`reason !== input` / `changeImmediately` 立即写；`getValue` 读 tmp。卸载是 `cancel()` 不 flush。

Vamis：

- 常量 `FORM_ITEM_LAZY_CHANGE_MS = 250`，算法 `createFormItemLazyWrite`（`@vamis/core`），入口 `useFieldValue`。
- **只有** `FormContext.registerFlushHook` 存在时才去抖（顶层 `Form.vue`）。`NestedFormScope` / 无 Form 的 `ValueHost`（表格行、Page 松散项）立即写：行域没有 submit flush，立即写才能让同行单元格同步。
- 只有显式 `reason === 'input'` 才去抖（tmp 即时、store 250ms trailing）。省略 reason 或 `init` / `action` / `formula` / `hide` / `api` 立即写。Amis wrapControl 默认全表单项 lazy；Vamis 把连续键盘输入做成 opt-in，避免 Checkbox / Select / Transfer / Combo 点选把测试和离散提交拖 250ms。
- 连续输入控件必须传 `'input'`：`input-text` / `textarea` / `input-number` / `editor` / `diff-editor` / `input-rich-text` / `input-verification-code` / `search-box`。点选、增删行、`setData` / `clear` / `reset` 不要传 `'input'`。
- `getValue` 优先返回 tmp，控件受控值不要另备一份 store 快照。
- `Form.validate` / `Form.submit` 先跑全部 flush 钩子。字段卸载也 flush（比 Amis `cancel` 保守，避免未提交按键丢失）。
- `change` 事件仍由控件即时派发；去抖的是 **FormStore / debug JSON**，不是输入框。
- Form 级 `formLazyChange`（再去抖一次 `change` 事件）是另一条，不在本层。
- `pipeIn` / `pipeOut` 已接在 `useFieldValue(schema)`：
  - 读：`getValue(name)` 读原始值后，仅当 `name === schema.name` 且声明了 `pipeIn`，调用 `pipeIn(value, form?.store, data)`（每次读都转换，不写回）。
  - 写：`setValue(name, value, reason)` 写入前，`oldValue` 取转换前存储值（lazy 时为 tmp），调用 `pipeOut(value, oldValue, data)` 再交给底层写域（250ms 去抖 / 行写回语义不变）。
  - 解析：函数直接用；字符串先查 `registerValuePipe(name, fn)` 注册表（宿主显式注册，不受 `env.trusted` 限制），未命中时仅在 `env.trusted === true` 下按 Amis `str2function` 的函数体形式编译，参数顺序 `value, store, data` / `value, oldValue, data`；解析失败原样返回。
  - `Combo` / `input-kv` / `input-kvs` 不再自己调 `pipeIn` / `pipeOut`；行 `rows` 与事件里的值取 `pipeIn` 后形状（对齐 Amis `props.getValue()`），存储走 `pipeOut`。

控件只做：`fieldApi.setValue(name, next)`（立即）或连续输入 `setValue(name, next, 'input')`。禁止再抄 `setTimeout(250)` / 私有 `writeTimer`。

## 4. 新 type 开工检查

1. 要包一层 DOM / 浮层吗？要 → 现有 Host，没有就新开 `*Host.vue`，不要做进渲染器。
2. 要写表单值吗？要 → `useFieldValue()`，不要 `form?.setValue`，不要私有去抖。连续键盘输入必须 `setValue(name, next, 'input')`；点选 / 动作省略 reason。
3. 是选择器吗？→ `useOptionsControl`。
4. 静态展示？→ 走 FormItem 静态映射，不要第二套文本。
5. 单元格 copy / quickEdit？→ `CopyableHost` / `QuickEditHost`，Static / Table / CRUD 已接；禁止再写私有编辑器 / 复制按钮。单元格 HOC 顺序：CopyableHost 在外、QuickEditHost 在内，DOM 为 内容 → 编辑铅笔 → 复制按钮（对齐 Amis `Copyable.tsx` 实测：`td` class `Field--copyable Field--quickEditable`，子节点为 PlainField / quickEditBtn / copyBtn）。

## 5. 验收

- InputNumber / InputText 在 Form 里按键：输入框即时、`form.getData()` 249ms 仍是旧值、250ms 后更新。
- Checkbox / Transfer / Combo 点选、`clear` / `setValue` 动作：立刻进 store。
- 提交前 flush 未发出的 `'input'` tmp。
- Combo 行内 InputText、Table 单元格 Switch：立即写行，不走 250ms。
- `packages/vamis/src/renderers/form/InputNumber.vue` 不再出现 `writeTimer` / `FORM_ITEM_LAZY_CHANGE_MS`。连续输入文件必须出现 `'input'` reason（`form-item.test` 守卫）。
- InputText 声明 `pipeIn` / `pipeOut`：输入框显示 `pipeIn` 后的值、`form.getData()` 存 `pipeOut` 后的值；字符串函数体仅在 `env.trusted` 生效，注册名在 untrusted 下也可用。
- `input-kv` / `input-kvs` 与带自定义 `pipeIn` / `pipeOut` 的 Combo 走同一管线（`value-pipe-ui.test` 守卫）。
- `TableCellBody.vue` / `Static.vue` / `CRUD.vue` 必须引用共享 Host，不得出现私有 `vamis-table__edit*` / 直接 `navigator.clipboard`（`table.test` 守卫）。
