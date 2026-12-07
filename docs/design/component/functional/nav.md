# Nav 导航 · `nav` 设计

> 状态：**进行中 65%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/nav) · Amis：`/zh-CN/components/nav`
> 盘点日期：2026-11-18；复核 2026-12-07。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Nav 现为**多级导航列表 + 远程/懒加载数据源 + 事件动作**：links/source、stacked/横排、children 展开、active/activeOn、disabled、divider/group、defaultOpenLevel/level/accordion、defer/deferApi、expandIcon/expandPosition、click/toggled/change/loaded、updateItems/reset。未接 overflow 收纳、collapsed 缩起、searchable、draggable/itemActions/itemBadge、float/panel。65% 表示主路径与多数章节已双站核完；上述高级项仍是进 80% 的硬缺口。

## 1. 边界与优先级（先读）

1. **数据源**：`links` / `body` 优先；纯变量 `source` 按本地数组；仅无 links/body 时才请求远程 `source`。远程负载取 `links` / `options` / `items` / `rows`。
2. **展开**：`opened` 覆盖归一后的 `unfolded`；`defaultOpenLevel` 只看 depth（从 1 起）；active 后代会展开父链；`accordion` 只保留目标与祖先。
3. **选中**：显式 `active`、`activeOn` 表达式、点击后的 `selectedId`；`level` 到边界时点击只选中不跳转。
4. **跳转**：只发生在叶子；父项点击只 toggle；`disabled` 不响应；`target: _blank` 走 blank。
5. **事件时序**：click → toggled → change；change 只在 active 集合签名变化时派发（含挂载首帧）；`prevented` 阻断后续。
6. **懒加载**：`defer && !loaded` 时点击走 `deferApi || source`，`loaded` 派发成功后才写 children。
7. **包边界**：无 `<style>`、无 fetch；chrome 走 `@vamis/ui` 的 `VamisCaret` / `VamisSpinnerMark` 与 token。

### 边界用例

- 空 / 单层 / 多级 / divider / group / disabled
- source 变量 / 远程 / defer / updateItems / reset
- level / defaultOpenLevel / accordion / activeOn / selected
- 窄屏 / 深色 / overflow / 缩起 / 搜索（后三项未接）

### 优先级

1. 列表 / 展开 / 选中 / 跳转；2. source / defer / 事件 / 动作；3. level / accordion / expandIcon；4. overflow / collapsed / search。

## 2. 复杂度

- 等级：**XL 特重**（Amis 1688 行；Vamis `Nav.vue` 421 行 + `nav.ts` 188 行）。依赖 icon/action/tpl/link/badge。
- 风险：远程与懒加载的状态顺序、事件 prevent、accordion 祖先保留。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| links/source | 导航数据 | 已接；source 支持 Api 与纯变量 |
| children/unfolded/defaultOpenLevel/level | 层级 | 已接 |
| active/activeOn | 高亮 | 已接；不读 URL |
| stacked/mode inline/horizontal | 布局 | 已接；float/panel 未接 |
| divider/group/disabled/disabledTip | 项状态 | 已接；tip 用原生 title |
| defer/deferApi/loaded | 懒加载 | 已接；远程 value 不自动跳 |
| click/toggled/change | 事件 | 已接；collapsed 未接 |
| updateItems/reset | 动作 | 已接；valueField 或 label/title/key 匹配 |
| overflow/collapsed/searchable/draggable/itemActions/itemBadge | 高级项 | 未接 |

## 4. 架构

- [`Nav.vue`](../../../../packages/vamis/src/renderers/Nav.vue)：rows / opened / selectedId / deferState；`loadSource` / `loadDefer` / `doAction` / `emitEvent`。
- [`nav.ts`](../../../../packages/vamis-core/src/utils/nav.ts)：`navRawLinks` / `navPayloadLinks` / `navNormalizeLinks`（depth、level、defaultOpenLevel、active、id 去重）。
- [`IconMark`](../../../../packages/vamis/src/renderers/IconMark.vue) + `@vamis/ui` `VamisCaret` / `VamisSpinnerMark`：图标与加载态。

## 5. 样式

- 项高 40（横排 50 + 1px 底边）；缩进 depth × 16；箭头 10px、展开旋转 90°，`expandPosition: after` 换到文字后。
- 图标 14px + 8px 右边距；active 竖向 `fill-8` + 3px 左指示条，横排 2px 下划线；hover `fill-9`；group 12px `text-5`；divider 1px。
- 无 `<style>`；`VamisSpinnerMark` 外套 `.vamis-nav__spinner`（dev 下 SFC 注释会丢 class fallthrough）。

## 6. 缺口

overflow 收纳、collapsed 缩起与 `collapsed` 事件、searchable/searchConfig、draggable/saveOrderApi、itemActions/itemBadge、mode float/panel、URL active、disabledTip 气泡、themeCss。

## 7. 验收

- 主路径 / 事件 / 动作 / 懒加载 / updateItems-reset 双站核过；对照桌面 / 移动 **17/19**（P0 0；2 条静态服与 Amis 探针噪声）。
- `pnpm test` 1791、`pnpm typecheck` 0、`pnpm build` 242 路由。

### 验收清单（文档核对：10 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（已接项）
- [x] 事件 / 动作逐项核对（collapsed 除外）
- [x] 边界用例逐项核对（已接项）
- [x] 组件页活示例运行、无 console error（主路径 / 事件 / 动作）
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page nav` 桌面
- [x] `pnpm compare --page nav --mobile`
- [ ] 深色 / 375px 窄屏核对

## 8. 后续

先做 overflow 收纳 / collapsed 缩起 / searchable，再做 itemActions / itemBadge / float / panel；深色、键盘与 themeCss 后置。

---

返回 [组件设计索引](../README.md)
