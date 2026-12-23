# Chart 图表 · `chart` 设计

> 状态：**进行中 88%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/chart) · Amis：`/zh-CN/components/chart`
> 盘点日期：2026-12-24。本文是研发设计文档；完整属性 / 事件 / 动作表以在线文档为准。

## 0. 一页结论

Chart 是“ECharts option 的数据适配层”：不实现图表类型，只负责 config/source/api 取 option、dataFilter 与数据映射、懒加载 echarts、地图注册、setOption、轮询、容器 resize、事件与组件 API。核心风险是**echarts 可选依赖、option 生命周期、轮询/重载竞态、事件/动作契约**。

2026-12-24 对照 Amis 6.13.0 `Chart.tsx` 补齐：`mapURL` / `mapName`、`dataFilter`、`initFetch`、`init` / `mouseover` / `legendselectchanged` / `finished` 事件、cxd `chartTheme` 浅色注入、`themeCss` / `wrapperCustomStyle`、schema `trackExpression`、config 数据映射与 function 字符串恢复、`reload` / `setValue` 本地数据域语义、ECharts `dispatchAction` 动作透传、ResizeObserver 容器 resize。文档 21 个 schema 示例与 Amis 文档 JSON 解析后逐项一致。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **option 来源**：`config` / `chart` 优先在 ref/挂载时渲染；`api` 返回无 `series` 且存在 `config` → 结果合并数据域后重绘 config；否则直接 `setOption(api 结果)`；`source` 解析出的 option 直接重绘。`api` 成功一次后按 `interval` 链式调度。
2. **dataFilter**：函数体 `function(config, echarts, data)`（支持直接函数）；在数据映射之前执行；返回 falsy 沿用原 config；异常只 console.warn。clone 隔离，不回写作者 schema。
3. **数据映射**：`config` 的 `${...}` / `$var` 递归解析（`disableDataMapping` 关闭），跳过 function 值 / `function ...` 字符串；缺失纯变量回退 `''`（对齐 Amis `resolveMapping` fallback），再 `recoverFunctionType` 恢复 ECharts 函数配置。
4. **echarts 可选依赖**：动态 `loadChartRuntime()`（`chartRuntime.ts`，默认 `import('echarts')`）；未安装显示占位、保留 chart 类型，不让整页白屏。
5. **实例生命周期**：`el`（LazyComponent 可见后）出现才 init；隐藏/卸载 dispose；`setOption(option, replaceChartOption===true)` 决定 merge/replace；`setValue` / `reload` 走 Chart 本地数据域，不污染父域。
6. **轮询**：只对 `api` 成功 reload 后调度 `setTimeout`（`Math.max(interval, 1000)`）；卸载清 timer；`seq` 防陈旧响应覆盖。
7. **地图**：`mapURL` + `mapName` 在 init 前 `requestApi` 拉 GeoJSON，`echarts.registerMap(mapName, data)`；`mapName` 支持纯变量表达式；`mapURL` 过期（含 `$` 或 `trackExpression`）变化时重注册并重绘。
8. **事件**：`init`（prevented 阻止初始 api/source 加载）、`click`、`mouseover`、`legendselectchanged`、`finished`；`click`/`mouseover` 只携带 Amis `DEFAULT_EVENT_PARAMS`；`legendselectchanged` 只 pick `name`/`selected`；`finished` 的非枚举 `echarts` 实例可 `${event.data.echarts}` 读取，不进 `|json`；`clickAction` 拿完整 ECharts 参数且受 onEvent.prevented 门控。
9. **主题**：浅色默认注册 Amis cxd `chartTheme`（`chartTheme.ts`，调色板 `#108cee…`、白底、#333 标题/图例/轴标），深色回落 ECharts 默认；`schema.chartTheme` 注册 `custom`；`html.dark` class mutation 触发重初始化；`themeCss` / `wrapperCustomStyle` 走 `useCustomStyle`。
10. **包边界**：无 `<style>`；默认皮肤只进 `packages/vamis-ui/src/styles.css` 的 `.vamis-chart*`；echarts 不进主包，按需加载。

### 1.2 边界用例

- config / chart / source / api 来源与 api+config 合并；api 返回 `{config}` 兼容展开
- echarts 未安装 / 动态 import 失败 → `vamis-chart__empty` 占位
- dataFilter 正常/返回值 falsy/抛错/依赖 echarts；`disableDataMapping`；function 字符串（formatter/animationDuration/…）
- mapURL/mapName 缺失、GeoJSON 请求失败、mapName 表达式、mapURL 过期
- interval 字符串 / <1000 夹到 1000 / 轮询中 api 变化 / 卸载 / 陈旧响应
- replaceChartOption true/false；setValue merge / override；reload 带 data / dataMergeMode override；showTip/highlight 等 dispatchAction
- click 参数、preventDefault、clickAction；mouseover / legendselectchanged / finished 载荷；init preventDefault
- 容器隐藏/显示、ResizeObserver、LazyComponent unMountOnHidden、浅/深主题切换
- 高度/宽度 0、窄屏 375、echarts 主题 cxd/默认

### 1.3 优先级

1. option 来源/生命周期/数据映射/dataFilter
2. 地图 / 事件 / 动作
3. 主题（cxd / dark / chartTheme / themeCss）
4. 轮询/重载/容器 resize
5. 外部扩展（loadBaiduMap / echarts-stat / dataTool / bmap / wordcloud）

## 2. 复杂度

- 等级：**XL 特重**（Amis `Chart.tsx` 935 行；Vamis `Chart.vue` + `chartRuntime.ts` + `chartTheme.ts` + core `utils/chart.ts`）
- 依赖：`echarts`（按需）、`LazyComponent`、`action`、`page/service` 数据域
- 风险：图表库外部依赖 + 轮询/事件/动作组合 + 主题注册时机

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'chart'`
- Amis 渲染器：`packages/amis/src/renderers/Chart.tsx`
- 在线文档：[Vamis `/components/chart`](/components/chart)

### 3.2 核心属性（摘要）

| 属性 | 语义 | 现状 |
|---|---|---|
| `config` / `chart` | ECharts option；字符串按 JS 求值；数据映射；function 恢复 | 已接（`chart` 为 Vamis 别名） |
| `source` | 数据域变量 option；变化重绘 | 已接 |
| `api` | 远程 option；无 series + config → 合并重绘 config | 已接 |
| `initFetch` | false 跳过初始 api；`init` preventDefault 同样阻止 | 已接（`initFetchOn` 源码未消费） |
| `interval` | 轮询，拉完再 setTimeout，`Math.max(interval, 1000)` | 已接 |
| `replaceChartOption` | setOption replace | 已接 |
| `height` / `width` / `style` | 根尺寸；默认 100% / 300px；style 宽高优先 | 已接 |
| `unMountOnHidden` | 隐藏卸载 | 已接（Vamis 扩展/Amis 源码有） |
| `trackExpression` | 结果变化按当前数据重绘 config | 已接 |
| `dataFilter` | 函数体 `(config, echarts, data)`；映射前执行 | 已接 |
| `mapURL` / `mapName` | GeoJSON 注册地图；mapName 支持表达式 | 已接 |
| `chartTheme` | ECharts 自定义主题 `registerTheme('custom')` | 已接 |
| `disableDataMapping` | 关闭 config 数据映射 | 已接（Amis 源码消费） |
| `themeCss` / `wrapperCustomStyle` | `baseControlClassName` / `wrapperCustomStyle-{id}` | 已接 |
| `clickAction` | 点击行为；onEvent click prevented 时跳过 | 已接 |
| `loadBaiduMap` / echarts 扩展包 | 百度地图 / stat / dataTool / bmap / wordcloud / loadChartExtends | **未接**（差异见文档） |

### 3.3 事件

已接：`init`、`click`、`mouseover`、`legendselectchanged`、`finished`。载荷与 Amis 一致；`finished` 可 `${event.data.echarts}`。

说明：Amis 文档 click/mouseover 示例是 `showSymbol: false` 的 polar line 且未设 `triggerLineEvent`，ECharts 5.5.1/5.6.0 不派发线图形 click/mouseover，双站真实点击同样不触发；事件接线由 SDK 挂载回归（伪造 ECharts handler）验证，`init` / `finished` / `legendselectchanged` 另有真实浏览器双站交互证据。

### 3.4 动作/API

- `reload`：重新请求 api；带 `data` 先合并/覆盖 Chart 本地数据域再请求（Vamis 用 `chartApi.reload(extra, replace)` 承接 ScopedContext）。
- `setValue`：`args.value` 合并/覆盖本地数据域（`dataMergeMode: override`），用本地数据重绘 config；不重新请求。
- ECharts `dispatchAction`（showTip / highlight / downplay …）：`doAction` 透传 `args`（修复 Amis 6.13.0 `Chart.doAction` 只 spread event.data、忽略 args 的源码缺陷，使文档「其他动作」示例按文档可用）。
- Vamis 扩展：`doAction` 保留 `reset` 重读初始 option 的兼容路径；`getData()` 返回本地数据域（对齐 Amis `ChartRenderer.getData` 的 `store.data`）。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`Chart.vue`](../../../../packages/vamis/src/renderers/Chart.vue) | option 获取/预处理、echarts 懒加载、地图/主题注册、setOption、事件、轮询、resize、本地数据域与 scoped API |
| [`chartRuntime.ts`](../../../../packages/vamis/src/renderers/chartRuntime.ts) | 动态加载 echarts、测试可替换 loader、cxd 调色板常量、dark 判定 |
| [`chartTheme.ts`](../../../../packages/vamis/src/renderers/chartTheme.ts) | Amis 6.13.0 cxd `chartTheme` 全量对象（`../amis/packages/amis-ui/src/themes/cxd.ts`） |
| [`utils/chart.ts`](../../../../packages/vamis-core/src/utils/chart.ts) | 纯函数：clone、config string 解析、dataFilter、config dataMapping、函数字符串恢复、prepareChartOption |
| [`LazyComponent.vue`](../../../../packages/vamis-core/src/LazyComponent.vue) | 可见才渲染 echarts 容器；unMountOnHidden |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-chart` relative、`.vamis-chart__content` absolute 全铺、`.vamis-chart > .visibility-sensor` height 100% 与 `.vamis-chart__empty` 占位 |
| `echarts` | 可选 peer/动态依赖；未安装降级 |
| [`website/src/components/chart.md`](../../../../website/src/components/chart.md) | 21 个 Amis 对齐活示例 + 属性/事件/动作表 + 差异 |

### 4.2 状态

```text
config/chart → pendingConfig ─┐
source/api 返回 option ───────┼→ prepareChartOption(clone → parse → dataFilter → dataMapping → recoverFunctions)
localPatch/localData ────────┘            ↓
                                el 可见 → loadChartRuntime → (mapURL? registerMap) → registerTheme → init
                                    ↓
                            setOption(option, replaceChartOption) → click/mouseover/legendselectchanged/finished
                                    ↓
                    reload 成功 → schedulePoll(max(interval,1000))；卸载 → dispose + clear timer/observers
```

- `pendingConfig` / `pendingCtx` 对齐 Amis `pending` / `pendingCtx`：图表未可见/未 init 时保留最后一次 config 与 ctx，`el` 出现后重放。
- `currentData()` = 映射后的 schema.data（默认） + 父域公开数据（覆盖） + 本地 patch（`setValue`/`reload` 写入）；`localOverride` 模拟 `store.updateData(..., replace)`。
- `lastRawConfig` / `lastRenderData` 供主题切换重建；`fetchSeq` 屏蔽轮询/重载竞态。
- `themeObserver` 监听 `html.class` 变化，切换 cxd/默认主题重新 init。

### 4.3 事件/动作顺序

```text
mount → runOnEvent('init', data) → prevented? 跳过初始 api/source，config 仍在可见时渲染
        → source != null → renderChart(value) ；else api && initFetch !== false → reload()
echarts click → pick DEFAULT_EVENT_PARAMS + 数据域 → runOnEvent('click')
             → prevented? stop ；else clickAction(full params + 数据域)
mouseover/legendselectchanged → pick 对应键 + 数据域 → runOnEvent(type)
finished → data + non-enumerable echarts → runOnEvent('finished')
reload action → 本地合并 extra → requestApi → config merge / raw option → setOption → schedulePoll
setValue action → 本地合并/覆盖 → renderChart(config ?? last, currentData)
其他 actionType → chart.dispatchAction({ ...args, type })
```

## 5. 样式与主题

- 根容器 `.vamis-chart`：`position: relative`；inline style `width/height` 默认 `100% / 300px`（Amis `Chart.tsx` 同口径），`style.width/height` 优先。
- `.vamis-chart__content`：absolute 铺满根容器；`echo` 由 ECharts 自建相对定位内层 + canvas，box model 与 Amis `.cxd-Chart-content` 一致。
- 浅色默认 `VAMIS_CHART_THEME` 对齐 Amis cxd `chartTheme`（白底；title #333 / subtext #999；legend #333；axis #999 / split #eee；line width 2 / symbolSize 4；bar border 0 等），画布像素在 21 个文档示例中与 Amis 逐像素一致（ECharts 5.6.0 vs Amis 5.5.1 实测一致）。
- 深色：`isVamisDarkTheme()` 为真且无自定义 `chartTheme` 时不注入主题（ECharts 默认调色板/文字色），与 Amis dark 主题一致；容器文字色继承全局 token（Amis #fff / Vamis #f7f8fa 为全局差）。
- `schema.chartTheme`：`registerTheme('custom', chartTheme)` → `init(el, 'custom')`；`themeCss.baseControlClassName` 与 `wrapperCustomStyle` 由 `useCustomStyle` 注入，类落 `.vamis-chart`。
- 未安装 echarts：`vamis-chart__empty` token 占位；不抛崩溃。

## 6. 当前状态与缺口

- 已接：本文 §3 全部（除 loadBaiduMap / echarts 扩展包）；21 个示例、属性/事件/动作表、差异表；单测 core 5 条 + SDK UI 9 条。
- 未接/差异（有 Amis 源码依据）：`loadBaiduMap` 与 `echarts-stat` / `dataTool` / `bmap` / `wordcloud` / `env.loadChartExtends`（`Chart.tsx` 388–435）；ECharts 5.6.0 vs 5.5.1（`amis-ui/package.json`）；Amis 6.13.0 `doAction` 忽略 `args` 致 showTip 示例不生效（Chart.tsx 473–478 / CmptAction）由 Vamis 按文档意图修复；全局深色文字色 token 差；首页联动示例父级 `grid` 宽度差（Vamis grid `width:100%` vs Amis `_grid.scss` make-row 负 margin，378 vs 386，非 Chart）；Amis 文档 polar 事件示例无 symbol 不触发 click/mouseover（两边同）。
- 双站验证：桌面浅 21 例（除 loadBaiduMap 外 box model 0 差异、画布 19/19 像素一致），桌面深 21 例同；375 浅 21 例（除 loadBaiduMap 外盒模型一致、17 例画布一致，联动例链路因 Amis mobile iframe 500px 懒挂载第二图未初始化），375 深 6 代表例全过；交互见验证规格。

## 7. 验收计划与完成度

### 验收清单

- [x] Amis 入口 / 文档章节 / 21 个 schema 示例逐项核对（JSON 解析后一致）
- [x] Vamis Chart / LazyComponent / chartRuntime / chartTheme / core 纯函数边界定位
- [x] 复杂度、依赖、集成面盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（init/click/mouseover/legendselectchanged/finished; reload/setValue/dispatchAction）
- [x] 边界用例（dataFilter 抛错/falsy、initFetch/preventDefault、mapURL 过期、轮询清理、override）
- [x] 组件页 21 活示例运行、0 console error（Vamis）
- [x] `pnpm test`（Chart 相关 core + SDK）
- [x] `pnpm typecheck` 0
- [x] 双站手核（compare SKIP_TYPES，不收录 chart；以真实 Playwright 双站证据替代）
- [x] 深色 / 375px 窄屏（桌面浅/深 21 例；375 浅 21 例 + 深 6 例）
- [x] echarts 未安装降级（SDK UI 测试）
- [x] 本地 commit（AGENTS 格式，未 push）

### 验收重点

- option 来源优先级与 api+config 合并
- echarts 缺失/加载失败
- dataFilter 顺序与隔离、dataMapping 缺失变量回退
- mapURL/mapName 注册与过期重载
- 轮询清理/竞态、ResizeObserver
- click preventDefault / clickAction、init preventDefault、finished 非枚举 echarts
- setValue/reload 本地数据域 merge/override、showTip dispatchAction
- 浅/深主题与 chartTheme/themeCss/wrapperCustomStyle

## 8. 后续

1. `loadBaiduMap` 与 echarts 扩展包（stat/dataTool/bmap/wordcloud）按需加载与 `env.loadChartExtends`；需要独立的可插拔扩展加载设计（不把整仓 amis 扩展塞进主包）。
2. 可选：按 Amis 文档 polar 事件示例补 `triggerLineEvent: true` 或改用有 symbol 的线图（需同步 Amis 文档差异记录）。
3. 与全局主题管道协同：把 `VAMIS_CHART_THEME` 收敛为可注册主题 token（保留 cxd 默认）。

---

返回 [组件设计索引](../README.md)
