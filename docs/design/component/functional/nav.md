# Nav 导航 · `nav` 设计

> 状态：**进行中 95%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/nav) · Amis：`/zh-CN/components/nav`
> 盘点日期：2026-11-18；复核 2026-12-23（补齐 overflow/collapsed/searchable/draggable/itemActions/itemBadge/float/panel/URL active/disabledTip，双站核对见 [Nav 双站验证规格](../../../superpowers/specs/component/functional/2026-12-23-nav-dual-site-verify.md)）

## 0. 一页结论

Nav 已接完整主路径与高级能力：多级导航列表、远程 / 懒加载数据源、事件动作，以及 `overflow`（popup 收纳 / swipe 左右滚动 / 项收纳）、`collapsed` 与 `collapsed` 事件、`searchable` / `searchConfig`、`draggable` / `saveOrderApi` / `dragOnSameLevel`、`itemActions` / `itemBadge` / `badge`、`mode: float` / `panel`、URL active、`disabledTip` 气泡与 `label` Schema 集合。余 `themeCss` 由全局任务负责；`themeColor` 等 Amis 文档未公开字段未单测，差异与 Amis 源码依据见验证规格。

## 1. 边界与优先级（先读）

1. **数据源**：`links` / `body` 优先；纯变量 `source` 按本地数组；仅无 links/body 时才请求远程 `source`。远程负载取 `links` / `options` / `items` / `rows`。
2. **展开**：`opened` 覆盖归一后的 `unfolded`；`defaultOpenLevel` 只看 depth（从 1 起）；URL / active 后代会展开父链；`accordion` 只保留目标与祖先（仅垂直 inline 非折叠）。
3. **选中**：显式 `active`（boolean）优先；其次 `activeOn`（data 与 location 两域取或）；否则按当前 URL 命中（`activeOn` 缺省路径）；`level` 边界节点的 raw descendants 含 URL 命中时高亮；`selectedId` 本地选中覆盖。`disabled` 不参与高亮。
4. **跳转**：只发生在叶子；父项点击只 toggle / 开关浮层；`target: _blank` 走 blank。
5. **事件时序**：click → toggled → change；change 只在 active 集合签名变化时派发（含挂载首帧）；`prevented` 阻断后续；`collapsed` 只在状态变化后派发（prop 同步修改也会派发），挂载首帧不派发；`collapse` 动作支持 `args.value` 布尔或省略取反。
6. **懒加载**：`defer && !loaded` 时点击走 `deferApi || source`，`loaded` 派发成功后写 children 并展开。
7. **浮层**：`float` / `panel` / `horizontal` / 折叠 / 浮层内子菜单均以 `VamisOverlay` Teleport 到宿主容器；panel popup 最多 3 级（分组列）；hover 开、离开延时关，嵌套浮层用共享 open/chain 管理器保活；点击 outside 关闭。
8. **收纳**：横向 popup 用 ResizeObserver + 实际宽度求最大可见项，`maxVisibleCount` 强制；`overflow.mode: swipe` 走 `HorizontalScroll` 同构（箭头按 clientWidth 滚动、竖轮转横滚、滚动条隐藏）；垂直项内 `link.overflow` 默认展示 `maxVisibleCount || 2` 项后接「…」行，点击一次性展开全部。
9. **搜索**：`searchable` 框展开 / mini 切换，默认 250ms 防抖（`searchImediately !== false`）；`matchFunc` 字符串仅 `env.trusted` 编译，函数直接调用；命中项整棵保留并 `unfolded: true`，无结果回退原列表（Amis 行为）；默认匹配 label/title/key 且含 children 的父项直接命中（Amis `handleSearch` 行为）。
10. **拖拽**：仅垂直 inline；dragBar 位于行左，拖拽 drop indicator 支持 top/bottom/self；`dragOnSameLevel` 限制父级列表；排序后 `saveOrderApi` POST（数据域含 `data: links`），成功后 `reload`，无 API 时 `env.alert('NAV saveOrderApi is required!')`；`navMoveLink` 纯函数保证不修改原树。
11. **包边界**：无 `<style>`、无 fetch；chrome 走 `@maxid-open/vamis-ui` 的 `VamisIcon` / `VamisSpinnerMark` 与 token。

### 边界用例

- 空 / 单层 / 多级 / divider / group / disabled / disabledTip
- source 变量 / 远程 / defer / updateItems / reset / collapse
- level / defaultOpenLevel / accordion / activeOn / URL active / selected / label Schema
- 横向 overflow popup / maxVisibleCount / overflowLabel / overflowIndicator / swipe / 后缀节点
- 垂直项 overflow / 一次性展开 / float / panel 三列面板 / 折叠态悬浮子菜单
- searchable 自定义 matchFunc / 无结果 / mini / clearable / searchImediately
- draggable / dragOnSameLevel / saveOrderApi / 无 API alert
- itemActions / itemBadge / badge / 窄屏 / 深色

### 优先级

1. 列表 / 展开 / 选中 / 跳转；2. source / defer / 事件 / 动作；3. overflow / collapsed / searchable；4. draggable / itemActions / float / panel / URL active / disabledTip（已全部落地）；5. themeCss 全局任务。

## 2. 复杂度

- 等级：**XL 特重**（Amis 1688 行；Vamis `Nav.vue` ~1000 行 + `nav.ts` ~460 行 + `nav/NavItem.vue` / `NavPanel.vue` / `NavGlyph.vue` / `context.ts`）。
- 风险：远程与懒加载的状态顺序、嵌套浮层保活、响应式收纳测量回归、拖拽与省流 rerender、搜索自定义函数 trusted 边界。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| links/source | 导航数据 | 已接；source 支持 Api 与纯变量；远程 value 不自动 jump（差异记录） |
| children/unfolded/defaultOpenLevel/level | 层级 | 已接 |
| active/activeOn/URL | 高亮 | 已接；显式 active > activeOn(data/location) > URL；level 边界查 raw 后代 |
| stacked/mode inline/horizontal/float/panel | 布局 | 已接；float 右出浮层；panel 分组/列表浮层（≤3 级） |
| divider/group/disabled/disabledTip | 项状态 | 已接；disabledTip 走 Tooltip 浮层（12px/8×12/`disabledTip` 文案，非原生 title） |
| defer/deferApi/loaded | 懒加载 | 已接；loaded 保护 preventDefault |
| click/toggled/change/loaded/collapsed | 事件 | 已接；collapsed 状态变化派发，collapse 动作可切换 |
| updateItems/reset/collapse | 动作 | 已接；valueField 或 label/title/key 匹配 |
| overflow | 横向收纳 | 已接 popup / swipe / maxVisibleCount / overflowLabel / overflowIndicator / overflowClassName / overflowPopoverClassName / wrapperComponent / style / overflowSuffix；itemWidth 未消费（差异记录） |
| collapsed | 缩起 | 已接；一级图标或首字 + hover 子菜单 / 标签气泡；60px 宽；badge/箭头隐藏 |
| searchable/searchConfig | 搜索 | 已接 matchFunc（trusted 字符串）/className/placeholder/mini/enhance/clearable/searchImediately |
| draggable/dragOnSameLevel/saveOrderApi | 拖拽 | 已接；POST 保存 + reload；无 API alert |
| itemActions/itemBadge/badge | 附加操作与角标 | 已接；每项 merge 父数据与当前 link；BadgeHost 包一层 badge 字段 |
| expandIcon/expandPosition/indentSize | 外观 | 已接；Vamis chrome 字形映射；自定义 Schema；after 在垂直行右对齐 / 横排 5px 间距 |
| label | 名称 | 支持 string 与 Schema / Schema[]（tpl 等） |
| themeColor | 深色菜单 | 未单测（Amis 文档属性表未公开），跟随宿主主题 token |
| themeCss | 主题皮肤 | 全局任务负责 |

## 4. 架构

- [`Nav.vue`](../../../../packages/vamis/src/renderers/Nav.vue)：数据源 / links、搜索过滤、overflow 测量（popup/swipe）、浮层 open/chain 管理、拖拽、事件与动作、Context provide。
- [`nav.ts`](../../../../packages/vamis-core/src/utils/nav.ts)：`navRawLinks` / `navPayloadLinks` / `navNormalizeLinks`（depth、path、parentId、urlActive、defaultOpenLevel、active/activeOn/URL、label Schema）、`navIsCurrentUrl` / `normalizeNavLink`、`navFilterLinks` / `compileNavMatchFunc` / `navDefaultMatch`、`navOverflowVisibleCount`、`navMoveLink`。
- [`nav/NavItem.vue`](../../../../packages/vamis/src/renderers/nav/NavItem.vue)：单项递归渲染、row inline / popup 模式、项收纳行、disabledTip / collapsed 气泡、itemActions / itemBadge、拖拽 handle、子菜单浮层。
- [`nav/NavPanel.vue`](../../../../packages/vamis/src/renderers/nav/NavPanel.vue)：panel 浮层（有第三级：分组列；否则列表）。
- [`nav/context.ts`](../../../../packages/vamis/src/renderers/nav/context.ts) / `NavGlyph.vue`：递归共享契约与图标映射（VamisIcon → IconMark）。
- `styles.css`：导航 / 搜索框 / 浮层 / panel / 拖拽 / swipe / Tooltip token 化。

## 5. 样式

- 项高 40（横排 50；Amis 行盒 inline-block 实测 51.375 的亚像素差见验证规格）、缩进 depth × 16；箭头 10px（横排 9px / 5px 间距），展开旋转：inline/horizontal 90°→270°，float/panel/popup 保持右指；`expandPosition: after` 在垂直行推到右边缘。
- 图标 14px + 8px 右边距（按字形实际宽，fa 约 12.25 + 8）；active 垂直 `fill-8` + 3px 左指示条，横排 2px 下划线；hover 文字 `--primary`（无底色，对齐 Amis item-active）；group 12px `text-5`；divider 1px。
- 缩起 60px，一级项只显示 16px 图标或 16px 600 首字；浮层 / 子菜单 162×… 起步（menu trigger width 更大时取 trigger 宽）；panel 282×157（wrapper padding 12 / group min-width 120 / group gap 16 / header 1px 底边 + 10 margin）。
- 浮层：`--nav-popup-bg: var(--card)`、边框 `fill-9`、2px 圆角、Amis 三层阴影、max-height 400px；菜单行 40。
- 搜索框 160×32（垂直 searchable 占满容器，横排 margin-left 16），输入 21px 行高，clear + 14px 图标按钮；mini 收起为 30px 图标钮；enhance 变体占位 class 已接。
- swipe：水平菜单 max-content + 滚动主区 calc(100%-64px)，箭头 16px + 两侧 16 margin；disabled 样式仅保留 Amis 的 iconfont 行为（SVG 不变暗）。
- 无 `<style>`；VamisSpinnerMark 外套 `.vamis-nav__spinner`；深/浅色走宿主 token（暗色与 Amis 的色值差为全局主题差）。

## 6. 缺口

- `themeCss` 全局任务。
- `overflow.itemWidth` 未消费；`overflow.style` 只作用于列表（Amis 另注入浮层）。
- `themeColor` 未单独切深色（Amis 文档未公开）。
- 远程 `source` 返回 `value` 不自动 jump（既有文档预览差异）。
- 横排行高 50 vs Amis 51.375、折叠文字行 40 vs 41 的亚像素/行盒模型差（有 Amis 源码依据，见验证规格 §4）。

## 7. 验收

- 双站实测：桌面浅/深（1350px）+ 移动浅/深（375px iframe）；实验页同示例 / 同数据 / 同交互（hover 浮层、panel、float、overflow、折叠、搜索、拖拽、tooltip、swipe）。证据目录 `.gstack/nav-verify-2026-12-23/`（gitignore，不入库）：`shots/`、`metrics/layout-*.json`、`metrics/interactions.json`、对比脚本。
- 自动化：`pnpm typecheck` 0；`nav.test.ts` 25 项、`nav-ui.test.ts` 12 项通过；`pnpm test` 见验证规格。
- 对照：见验证规格与 TODO 记录（如运行 `pnpm compare --page nav` / `--mobile`）。
- 双站差异表（含 Amis 源码依据）见 [Nav 双站验证规格](../../../superpowers/specs/component/functional/2026-12-23-nav-dual-site-verify.md)。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（含 collapsed / collapse）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] 双站桌面浅/深截图 + 计算样式（示例级）
- [x] 双站 375px 浅/深截图 + iframe 布局核对
- [x] 差异表 + Amis 源码依据 + 本地提交

## 8. 后续

Nav 专属能力已收口；`themeCss` 并入全局主题任务，`themeColor` / `overflow.itemWidth` 等小项按需补；下一刀可推进其他 80% 以下组件（如 `anchor-nav` 滚动高亮）。

---

返回 [组件设计索引](../README.md)
