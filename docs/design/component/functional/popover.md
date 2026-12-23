# PopOver 弹出提示 · `popOver` 设计

> 状态：**进行中 95%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/popover) · Amis：`/zh-CN/components/popover`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

PopOver **不是独立 type**，是字段/单元格 HOC：`popOver` 对象或 HOC config，点击/悬浮显示 title/body，支持 position/mode/trigger/icon/overflow。2026-12-23 双站核过 4 主路径示例 × 4 配置；修复 CRUD 默认表头（44 高 / padding 11 10 / 首末列 12 / 1px fill-11 底边 / 移动 hairline）与浮层浅色描边 / 标题样式（fill-10 底 / text-3 字 / 14/18 / 35 高）；列表 / 卡片 popOver host 皮肤核过。余全局 dark token、移动字阶、`className` 宿主、`themeCss` 全局。

## 1. 边界与优先级（先读）

1. **启用**：popOverEnabled；无 body 不弹；table cell/static 各自 defaultPosition。
2. **触发/模式**：trigger click/hover；mode popOver/dialog；exclusive 打开关闭互斥。
3. **位置**：center/auto/方向/fixed；table td 居中、static right 放大镜；offset/gap。
4. **overflow**：ellipsis 时内容放不下才弹；否则常显 icon。
5. **层级**：VamisOverlay + `--z-popover` 1400；外部关闭/卸载清 timer。
6. **包边界**：无 `<style>`、无 fetch；popover token。

### 边界用例

- 无 body/title/icon/ellipsis；click/hover/dialog
- center/auto/方向/fixed/offset
- table 单元格/static/form 混用
- 外部关闭/嵌套/窄屏/深色
- CRUD header/list 皮肤（未核）

### 优先级

1. 启用/触发；2. 位置/overflow；3. 层级/关闭；4. 宿主皮肤。

## 2. 复杂度

- 等级：**L 重**（Amis 356 行；Vamis 448 行）；依赖 tpl/overlay。
- 风险：定位/宿主差异/overflow。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| popOver 对象 | title/body/icon/mode/position | 已接 |
| trigger/mode | 交互 | 已接 |
| overflow/offset | 溢出/偏移 | 已接 |
| table/static 默认位置 | 宿主 | 已接 |
| 宿主皮肤 | CRUD/list | CRUD 表头与 list/cards popOver host 已双站核（2026-12-23）；差：全局 dark / 移动字阶 / 宿主宽 |
| 浮层外观 | 320 min / 640 max / line-9 边 / 标题 fill-10 | 已核：浅色 320×47 / 320×82、标题 318×35 全等；深色为全局 token 差 |

## 4. 架构

- [`PopOverHost.vue`](../../../../packages/vamis/src/renderers/PopOverHost.vue)：触发/位置/溢层。
- [`VamisOverlay.vue`](../../../../packages/vamis/src/overlay/VamisOverlay.vue)：浮层。
- [`popover.ts`](../../../../packages/vamis-core/src/utils/popover.ts)：enable/position/trigger/schema。

## 5. 样式

- popover 白底/深色 `--popover-layer-bg`/层级；无 `<style>`；窄屏/深色单独核。

## 6. 缺口

CRUD 默认 header、list/cards 皮肤、浮层标题 / 描边、hover 示例、popOverEnableOn 已收口；余深色全局 token、移动全局字阶、宿主宽度差、`className` 宿主与 themeCss。

## 7. 验收

- 触发/位置/overflow/宿主/外部关闭/窄屏；未接不误标。

### 验收清单（文档核对 + 实测：15 / 15）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

保持无独立 type；后续全局 dark token / 移动字阶 / className 根化统一处理；themeCss 走全局任务。

---

返回 [组件设计索引](../README.md)
