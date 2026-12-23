# Portlet 门户栏目 · `portlet` 设计

> 状态：**进行中 85%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/portlet) · Amis：`/zh-CN/components/portlet`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Portlet 是**带 tabs 的栏目容器**：2026-12-23 重写为 Portlet → 共享 Tabs 结构 / 皮肤（`.vamis-tabs--<mode>`），补 `tabsMode`（line/card/radio/vertical/tiled）、逐 tab `unmountOnExit` / `reload` 优先链、Font Awesome / URL 图标与 `iconPosition`、`style` 落根（`styleToComponent` 渲染器选项）；`scrollable` 核实 Amis 6.13.0 Tabs 仅废弃声明、未消费。逐章双站核（7 个主路径示例 × 4 配置）见 [批 3 验证规格](../../../superpowers/specs/component/layout/2026-12-23-longtail-batch3-verify.md)。余：`themeCss`（全局）、多 tab 溢出折叠箭头、`className` 仍落宿主、全局深色 / 移动字阶差。

## 1. 边界与优先级（先读）

1. **tabs**：tabsFromSource/visible；key 用 tabKey；disabled 不切。
2. **active**：activeKey/初始 active；切换先 change 事件，prevented 不写。
3. **懒挂载**：mountOnEnter 默认 false；unmountOnExit 决定离开卸载；visited 控制。
4. **toolbar**：全局+tab 级；description/hideHeader/divider。
5. **包边界**：无 `<style>`、无 fetch；portlet token。

### 边界用例

- 空/单/多 tab/disabled/activeKey
- mountOnEnter/unmountOnExit、change 阻止
- toolbar 全局/tab、description、hideHeader/divider
- 窄屏/深色/scrollable（未接）

### 优先级

1. tabs/active；2. 懒挂载/事件；3. toolbar/description；4. 样式/tabsMode/图标。`scrollable` 不改（Amis 无运行时语义）。

## 2. 复杂度

- 等级：**L 重**（Amis 424 行；Vamis 180 行）；依赖 tabs/action/container。
- 风险：tabs 状态/懒挂载。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| tabs/source | 栏目 | 已接（setContent/visible/对象标题）；双站核 |
| mode / tabsMode | line/card/radio/vertical/tiled | 已接（Amis 源码字段，Tabs 皮肤；SDK 测 5 模式） |
| activeKey/change | 切换 | 已接，change 派发后可阻止；activeKey 文档示例 Amis 运行时未生效、Vamis 按源码应用（差异表） |
| mountOnEnter/unmountOnExit | 懒挂载 | 已接；逐 tab `reload` 布尔 > `unmountOnExit` > 全局，SDK 测 |
| tabs[x].icon / iconPosition | 图标 | 已接 Font Awesome / class / URL / SVG；14×14 桌面、16×16 移动，间距合计 12px |
| toolbar/description | 工具栏/描述 | 已接；工具栏按 Amis 6.13 实际在 Tabs-links 内紧邻 tabs，按钮 4px 间距；desc 1.5em |
| hideHeader/divider | 外观 | 已接；`divider:false` 按文档/源码意图隐藏底线（Amis 6.13 运行时选择器失配，差异表） |
| style / className | 根样式 | style 已落 Portlet 根（`styleToComponent`），className 仍落宿主 |
| scrollable | 溢出滚动 | Amis 6.13.0 `Tabs.tsx:186` 仅保留废弃属性声明，未消费；Vamis 同无额外行为；多 tab 自动溢出折叠箭头未接 |
| themeCss | 主题 | 全局任务，不重复做 |

## 4. 架构

- [`layout/Portlet.vue`](../../../../packages/vamis/src/renderers/layout/Portlet.vue)：tabs/active/visited/toolbar。
- [`portlet.ts`](../../../../packages/vamis-core/src/utils/portlet.ts)：tabs/toolbar/description。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：tab body。

## 5. 样式

- 删除旧 Portlet 自绘 tab CSS，改为 Portlet 根边框 / padding 12 / radius 4 + 共享 Tabs mode 皮肤；line 底线由 `.vamis-tabs__nav::before` 1px、激活按钮 border-bottom 2px primary（无 ink 动效）；pane padding 0；desc / toolbar 对齐 Amis `_portlet.scss`。

## 6. 缺口

**已收口**：tabsMode、icon 像素、reload/unmountOnExit、toolbar 位置与宽度、style 根、divider / hideHeader / 单 tab 无选中。

**保留差 / 未接**：`themeCss` 全局；多 tab 溢出折叠箭头（Amis Tabs 自动溢出，Vamis Portlet 静态布局未接）；`className`（Amis 根 vs Vamis 宿主）；Amis 6.13 运行时 `divider:false` 底线仍在（Vamis 按文档隐藏）；`activeKey` 文档示例 Amis 实际停在首项（Vamis 按源码选中 1）；深色全局色阶、移动全局字号 16 vs 14。

## 7. 验收

- 双站 4 配置 7 示例：desktop-light 核心几何全等（root 764×78 vs 762×78、tab 52.98×31、toolbar x rel 118.97 / 宽 180.28 vs 181.28 1px 内、icon 14×14、desc 21 高、pane 21 高、style borderColor 同 `rgb(51,51,51)`）；移动 icon 16×16 已对齐，其余差为全局移动字号 / 深色 token；见批 3 规格。

### 验收清单（文档核对 + 实测：15 / 15）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（含未入文档表的 tabsMode / iconPosition source 核对）
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

剩余 themeCss（全局）、多 tab 自动溢出折叠（可复用 Tabs JS）、`className` 根化（需要通用 wrapper 选项）；全局移动 / 深色 token 收口时复测。

---

返回 [组件设计索引](../README.md)
