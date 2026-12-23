# Chart 补齐与双站验收规格

> 日期：2026-12-24 · 任务：`t-mxukpw15-l5zite`（32｜Chart：补齐 mapURL / dataFilter / initFetch 与图表事件）
> 基准：Amis **6.13.0**（`../amis`）`packages/amis/src/renderers/Chart.tsx`、`packages/amis-ui/src/themes/cxd.ts`、`docs/zh-CN/components/chart.md`（21 个 schema 示例）
> Vamis：`http://127.0.0.1:5173/components/chart`；Amis：`http://127.0.0.1:8888/zh-CN/components/chart`
> 证据目录（本地不提交）：`.gstack/chart-verify-2026-12-24/`

## 1. 实现契约与落点

| 能力 | Vamis 落点 | Amis 依据（6.13.0） |
|---|---|---|
| `mapURL` / `mapName`：init 前拉 GeoJSON → `registerMap`；`mapName` 表达式；过期重注册并重绘 | `Chart.vue loadChartMapData / ensureChart / mapURL watch` | `Chart.tsx` 319–335 `loadChartMapData`（mapName isPureVariable → resolve；`env.fetcher` → `registerMap`）；296–310 mapURL outdated 分支；400–402 init 前加载 |
| `dataFilter`：`function(config, echarts, data)` 函数体；在 dataMapping 前；falsy 回退；异常仅 console.warn；clone 隔离 | core `utils/chart.ts chartApplyDataFilter / prepareChartOption`；`Chart.vue renderChart` | `Chart.tsx` 568–627 `renderChart`（577–601 dataFilter → 605–616 dataMapping + recoverFunctionType） |
| `initFetch`：false 跳过初始 api；`init` onEvent preventDefault 同样阻止（config 仍渲染） | `Chart.vue onMounted` / `reload` | `Chart.tsx` 256–271 componentDidMount（init dispatch → prevented return → source / api && initFetch !== false） |
| `config` 数据映射 / `disableDataMapping` / function 字符串恢复 / config string | core `chartDataMapping / chartRecoverFunctionType / parseChartConfig`；`prepareChartOption` | `Chart.tsx` 171–212 recoverFunctionType（17 个函数键 + EVAL_CACHE）；603–615 dataMapping(ignoreFunction) |
| schema `trackExpression`：结果变化按当前数据重绘 config | `Chart.vue` trackExpression watch | `Chart.tsx` 289–295（filter 比较） |
| `init` / `mouseover` / `legendselectchanged` / `finished` 事件 + click 载荷对齐 | `Chart.vue bindChartEvents / dispatchChartEvent / handleClick / handleFinished` | `Chart.tsx` 51–62 DEFAULT_EVENT_PARAMS；337–370 handleClick / dispatchEvent（legend 只 pick name/selected）；629–654 finished + 非枚举 echarts；259 init |
| 动作 `reload` / `setValue`：Chart 本地数据域 merge/override，reload 带 data，setValue 不请求接口 | `Chart.vue currentData / setLocalData / reload / setData`；`chartApi.reload/setData/getData` | `Chart.tsx` 561–566 receive、741–752 setData/getData；480–559 reload；`cmptAction` reload/setValue |
| ECharts `dispatchAction` 动作（showTip / highlight / downplay …） | `Chart.vue doAction`（透传 args） | `Chart.tsx` 473–478 doAction；文档「其他动作」 |
| `replaceChartOption`、`interval`（拉完再 setTimeout，`Math.max(interval,1000)`）、容器尺寸变化 | `Chart.vue renderChart / schedulePoll / ResizeObserver + window resize` | `Chart.tsx` 539–547 interval；447–454 resizeSensor；630 setOption replace |
| 浅色 cxd `chartTheme` / dark 默认 / `schema.chartTheme` / `themeCss` / `wrapperCustomStyle` | `chartTheme.ts`（Amis cxd `chartTheme` 全量）、`chartRuntime.ts`、`Chart.vue registerChartTheme / themeObserver / useCustomStyle` | cxd.ts 50–455；`Chart.tsx` 412–415 chartTheme registerTheme('custom')；676–715 class + CustomStyle |
| 814 宽盒子对齐 Amis：根 `position: relative`，内容层 absolute 铺满；默认 100% / 300px | `Chart.vue rootStyle`；`styles.css` `.vamis-chart*` | `_chart.scss` `.cxd-Chart { position: relative }`、`.cxd-Chart-content { position:absolute; inset... }`；`Chart.tsx` 670–673 style 默认 width 100% / height 300px |

### 1.1 依赖 / 主题 / 懒加载约定

- ECharts 仍由 `loadChartRuntime()` 动态 `import('echarts')` 按需加载，主包不引入；测试通过 `setChartRuntimeLoader` 注入假运行时（与 ChartRadios 同约定）。
- `LazyComponent` 保留默认「进视口才 init」、`unMountOnHidden`、`placeholder="..."`；`api`/init 事件仍在组件挂载时执行，与 Amis 一致。
- 主题不使用 `<style>`：`.vamis-chart`、`.vamis-chart__content`、`.vamis-chart > .visibility-sensor`、`.vamis-chart__empty` 全落 `packages/vamis-ui/src/styles.css`。
- 浅色注入 Amis cxd `chartTheme`；深色回落 ECharts 默认（对齐 Amis docs dark 主题不注入 chartTheme）；`schema.chartTheme` 走 `registerTheme('custom')`。
- 未安装 echarts 保留 `.vamis-chart__empty` 占位提示（SDK UI 测试覆盖 loader reject 路径）。

## 2. 文档与示例对齐

- `website/src/components/chart.md` 以 Amis 6.13.0 `docs/zh-CN/components/chart.md` 为真源重组：**21 个 `schema` 示例与 Amis 文档 JSON 解析后逐项一致**（脚本比对 21/21 same JSON，见 `.gstack/chart-verify-2026-12-24/build-doc.mjs` 输出）。
- 新补 10 个主路径示例：init、click、mouseover、legendselectchanged、finished、reload 只刷新、reload 带 data 并刷新、setValue 合并、setValue 覆盖、其他动作（showTip）。
- 保留 Vamis 品牌差异：`amisRequire` SDK 说明改写为 Vamis 动态 import / `mapURL` 方案；属性表按 Vamis 风格写全 Amis 属性 + Vamis 扩展（`chart` 别名、`unMountOnHidden`、`chartTheme`、`disableDataMapping`、`data`、`themeCss`/`wrapperCustomStyle`），并逐项写明默认值 100% / 300px、interval 对齐 `Math.max(…,1000)`、dataFilter 签名与异常语义、mapURL/mapName 行为。
- 事件表补全 5 项与参数说明（DEFAULT_EVENT_PARAMS、legendselectchanged name/selected、finished 非枚举 echarts）；动作表重写为 Amis 的 reload / setValue + ECharts dispatchAction，并注明本地数据域 / override 语义。
- 设计文档 `docs/design/component/display/chart.md` 同步重写；TODO `chart` 行 65→88%，优先级 #49 行与最近核对日志更新；CONTEXT 最近交付/后续计划各一条；页头 banner 88%。

## 3. 回归与门禁

| 项 | 结果 |
|---|---|
| `pnpm typecheck` | **0** |
| core `packages/vamis-core/__tests__/chart.test.ts` | **5/5**（config 数据映射 + 不回写、function 字符串 17 键 + 缓存、dataFilter 参数/顺序/隔离/falsy/异常、config string / disableDataMapping、Chart.vue 字段/事件接线守卫） |
| SDK `packages/vamis-sdk/__tests__/chart-ui.test.ts` | **9/9**（cxd 主题 + dataMapping + formatter 恢复 + 300px 盒；dark 默认 / chartTheme custom / themeCss + wrapperCustomStyle 类与注入；dataFilter 顺序/数据脱敏/无 schema 回写/异常回退；initFetch 默认与 false、api+config 合并、裸 option、init preventDefault；mouseover/legendselectchanged/click/finished 载荷（pick 过滤、hidden echarts、clickAction 完整参数、prevented 阻止 clickAction）；mapURL+mapName 表达式 registerMap 顺序与过期重注册；setValue merge/reload/reload data/showTip；trackExpression 与 source 更新） |
| 本任务相关新增测试 | core +5、SDK +9（原 chart.test.ts 1 条源串断言改为真实纯函数回归并保留接线守卫） |
| formula | 185/185 通过（`pnpm-test.log` 第一段） |
| core 全量 | **1300/1301** 通过；唯一失败 `spec-layout.test.ts`（根目录 spec 白名单缺既有 `2026-12-23-amis-upstream-3-commits-eval.md`，既有基线） |
| SDK 全量 | **884/886** 通过；仅既有基线 `i18n.test.ts` + `input-table-highlight-ui.test.ts` 两条（与本任务无关） |
| 品牌守卫 `mock-brand.test.ts` | **9/9** 通过（修复差异表里 Amis 路径小写 `amis` 品牌守卫命中） |
| 文档校验 | chart 页 21 个活示例真实 Playwright 加载 0 console error（§4）；`pnpm docs:build` 的仓库级生成器会重写 63 个无关组件 md 且当前在 `form/combo.md` 缺结束标签失败（既有生成器问题，非本任务；已 `git checkout` 还原全部无关生成改动，仅保留 `website/src/components/chart.md`） |
| 额外真实浏览器主题/themeCss harness | `.gstack/chart-verify-2026-12-24/theme/` + `theme-check.mjs`：经 Vamis preview-frame 挂载 Chart，`html.dark` 实时切换后回浅色 canvas 与初始逐字节一致（`sameLightAfterToggle:true`、`lightVsDark:true`）；`themeCss.baseControlClassName` 计算背景 `rgb(1,2,3)` / 圆角 `7px`；`wrapperCustomStyle.root` 计算色 `rgb(5,6,7)`；style 标签 `amis-themeChart` / `amis-wrapperCustomStyle-themeChart`；0 error；`schema.chartTheme` 走 `registerTheme('custom')` 由 SDK UI 用例覆盖 |

## 4. 真实浏览器双站证据

方法：Playwright Chromium（`PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright`）；两站文档页都拦截 `/api/mock2/chart/*` 与 `/api/map/HK` 返回**同一份固定数据**（销售柱状图、远程图表、用电量折线、chartData 固定 line、HK GeoJSON），消除随机 mock 差异。Amis 文档 Playgroud 懒挂载：先全量滚动挂载 21 个示例。对比对象为每个示例内的 `.cxd-Chart`（dark 为 `.dark-Chart`）/ `.vamis-chart` 根及其内容层、ECharts 内部 div、canvas（根元素 box + 计算样式）、以及 `canvas.toDataURL()` 原始画布逐像素 diff；文档壳宽度差通过把两侧预览容器统一到 812px（图表根宽 788px）消除，移动端统一钉到 320px 根宽。

### 4.1 桌面浅色 1440×1000（21 示例，全部）

- 输出：`desktop-light/[amis|vamis]-<idx>-<chart>.png`（根元素截图）、`*-canvas.png`（透明画布）、`[amis|vamis]-<idx>.json`（rect/计算样式）、`summary.txt`、`errors.json`。
- **19 个单图示例（idx 0–5、7、8、10–20）：根/内容/内部 div/canvas 的盒模型、position/display/宽高、字号、颜色、边框、padding 等计算样式差异 0；画布逐像素 19/19 完全一致**（`desktop-light` numpy diff=0）。含 static/dataFilter/map/API/事件/动作/RTL 等全部主路径。
- idx 6「通过组件间联动，更新图表」：2 个图均渲染，根/内容/画布宽 Amis 386 vs Vamis 378（2 图一致差 8px）。原因在父级 Grid（见 §5 #2），Chart 自身高度 300、内容层、ECharts 内部样式无差；两边父级宽度差导致 canvas 尺寸不同，未做像素 diff。
- idx 9「加载百度地图」：Amis 在本地拦截外部 `api.map.baidu.com` 脚本后未初始化 ECharts（无 canvas），Vamis 不加载百度地图脚本、按普通 ECharts option 渲染出 300px 画布（配置只有 bmap 无 series，显示空白画布）；作为 `loadBaiduMap` 未接差异（§5 #1）记录，不计入像素一致统计。
- Vamis 侧 console error = 0；Amis 侧仅有既有 findDOMNode warning + abort 百度脚本的 `Failed to load resource` / pageerror Event。

### 4.2 桌面深色 1440×1000（21 示例，全部）

- 输出：`desktop-dark/`，同结构；两站通过 `amis-theme=dark`（body.dark + dark 前缀 class，`.dark-Chart`）/ `vamis-theme=dark`（html.dark）打开。
- **除颜色继承与已知项外盒模型差异 0；画布逐像素 19/19 完全一致**（深色下两站 chartTheme 均回落 ECharts 默认）。
- 差异：根/内容/内部 div/canvas 的 `color` Amis `rgb(255,255,255)` vs Vamis `rgb(247,248,250)`（全局深色文字 token，非 Chart 自身；见 §5 #3）；idx 6 同浅色 Grid 宽度差；idx 9 百度地图差异同浅色。

### 4.3 移动 375×812

- 输出：`mobile-light/`（21 示例全部，iframe 内）、`mobile-dark/`（代表 6 例：1、8、10、13、15、20）。
- 移动文档模式：Amis `amis-viewMode=mobile`（每示例 `iframe.mobile-frame`，innerWidth 365）；Vamis `vamis-doc-viewport=mobile`（共享 `preview-frame.html` 375 宽 + 外层手机壳 16px）。两者壳体宽度/padding 不同，但组件内部按同宽 320px 归一后对比：
- **移动浅色：除 idx 6 / idx 9 外 19 个单图示例盒模型/计算样式全 OK，画布逐像素 19/19 与 Amis 一致**（`mobile-light` diff）。idx 6 联动例 2 个 Chart 根盒均 OK，但 Amis 500px iframe 中第二张图位于视口外、LazyComponent 未挂载 canvas（Vamis 812px 手机屏内已初始化，Amis 只采到 1 张 canvas），属文档 shell 可视高度差。idx 9 两边均未取到图表 frame（Amis 依赖外部百度脚本，Vamis 该移动预览帧未初始化），同 §5 #1。
- **移动深色 6 代表例**：盒模型/计算样式 OK，画布逐像素 6/6 一致；根 color 继承差同 §5 #3。
- 移动归一操作：清掉 doc shell 宽度差后统一设置图表根宽 320px 并触发 resize；Amis 显式 `echarts.getInstanceByDom(...).resize()`，Vamis `window.dispatchEvent(new Event('resize'))`。

### 4.4 真实交互（桌面浅色，双站同数据）

输出：`interactions/`（`report.json` + 动作前后 `[amis|vamis]-<idx>-<tag>-0.png` canvas、`legend-*`、`reload*`、`setValue*`、`showTip*`）。

| 场景 | Amis 6.13.0 | Vamis | 结论 |
|---|---|---|---|
| `init` 示例（idx 11） | toast 文本 `init` | toast 文本 `init` | 一致；Vamis `init` 事件与 Amis 同 |
| `finished` 示例（idx 15，custom script alert dataURL） | 4 次 native 对话框，消息 `data:image/png;base64,iVBOR…` | 4 次 native 对话框，同前缀 | 一致；`${event.data.echarts}` 可调 `getDataURL()`，非枚举不进 JSON |
| `legendselectchanged`（idx 14 点击 legend 坐标 405,14） | toast JSON `{\n  "name": "line",\n  "selected": {\n    "line": false\n  }\n}`；canvas 变化 | toast JSON `{"name":"line","selected":{"line":false}}`；canvas 变化 | 事件数据字段/值一致；仅全局 `\\|json` 过滤器缩进风格差（非 Chart）；前后 canvas 双站像素一致 |
| `reload` 按钮（idx 16 只刷新） | 点击前/后 canvas 变化；两站 after canvas 像素一致 | 同 | 通过；同数据 reload 后一致 |
| `reload` + `data`（idx 17） | 点击后 xAxis 数据切换；after canvas 像素一致 | 同 | 通过 |
| `setValue` 合并（idx 18） | 点击后 line 变 [98,41,51,2,90,40]；after canvas 像素一致 | 同 | 通过 |
| `setValue` override（idx 19） | 点击后 xAxis 变默认 0..5；after canvas 像素一致 | 同 | 通过（Vamis 缺省纯变量回退 `''` 后与 Amis ECharts 默认类目一致） |
| 其他动作 showTip（idx 20 按钮「显示提示框」） | 点击后 canvas/无 tooltip（Amis 6.13.0 `Chart.doAction` 忽略 `action.args`） | 点击后 tooltip DOM 文本 `8.00line8`（dataIndex 8） | **有源码依据的差异**：Vamis 按 Amis 文档意图透传 args；见 §5 #4 |
| click/mouseover 文档示例（polar line `showSymbol:false`） | 鼠标点/悬浮 line 像素 → 无 click 对话框/无 mouseover 事件 | 同（双站 `hasDialog:false`） | 文档示例本身在 Amis 6.13.0/ECharts 5.5.1 下不触发；双站一致；事件接线由 SDK UI 回归（伪造 ECharts handler）逐载荷验证 |

## 5. 差异表（均带 Amis 源码依据或明确未接项）

| # | 现象 / 度量 | Amis 6.13.0 源码依据 | 判定 / 处理 |
|---|---|---|---|
| 1 | `loadBaiduMap` 未加载；`echarts-stat` / `dataTool` / `bmap` / `wordcloud` / `env.loadChartExtends` 未加载；idx 9 桌面 Amis 无 canvas、Vamis 空白画布 | `../amis/packages/amis/src/renderers/Chart.tsx` 388–435 `import('echarts-stat')`、dataTool、bmap、wordcloud、`env.loadChartExtends`；404–408 `loadBaiduMap` loadScript | 已知未接，保留字段与示例 schema 并在文档差异表/TODO 记录，**不标 100%**；移动 idx 9 不计入一致统计 |
| 2 | idx 6 两个 Chart 根宽 386 vs 378（8px）；高度/内容层/内部样式无差 | `../amis/packages/amis-ui/scss/layout/_grid.scss` `.cxd-Grid` make-row（无 `width:100%`，负 margin 使行宽 804）；Vamis `styles.css :where([data-vamis-grid]) { width:100%; margin-left:-8px }` → 行宽 788，列 394/402，Chart = col−16 | 非 Chart（父级 Grid 既有宽度分配差），写入差异表；Chart 根默认 width 100% / height 300 与 Amis 相同；待 Grid 专刀 |
| 3 | 深色根/内容/canvas 继承 `color`：Amis `rgb(255,255,255)` vs Vamis `rgb(247,248,250)` | Amis dark 主题变量 `$text-color` 白；Vamis `themes.css` `.dark --foreground` = `#f7f8fa`（全局深色 token） | 全局深色色差，记入差异表；画布（ECharts 自绘）像素 19/19 一致 |
| 4 | showTip 文档示例：Amis 不显示 tooltip，Vamis 显示（dataIndex 8） | `../amis/packages/amis/src/renderers/Chart.tsx` 473–478 `doAction(action, data){ dispatchAction({...action.actionType, ...data}) }`；`../amis/packages/amis-core/src/actions/CmptAction.ts` 155–165 传 `event.data` 而非 `action.args` → args 丢失；Vamis `runComponentAction` 映射 args，`Chart.vue doAction` 透传 | Vamis 按 Amis 文档「其他动作」意图修复，不照抄源码缺陷；写入差异表 |
| 5 | `finished` 监听次数：Vamis 仅首次 init 绑定一次；Amis 每次 `setOption` 再 `on('finished')` | `Chart.tsx` 629–654 `reloadEcharts` 内 `this.echarts.on('finished', ...)` | 行为等价且避免监听器累积；双站实测均发出 finished（4 次 alert 含重复渲染/聚焦重挂），记入差异表 |
| 6 | ECharts 版本：Vamis `^5.6.0`（锁 5.6.0）vs Amis `amis-ui/package.json` 5.5.1 | `../amis/packages/amis-ui/package.json` `"echarts":"5.5.1"`；Vamis `packages/vamis/package.json` | 当前 21 例实测画布 19/19 像素一致，无可见差；仍记入文档差异表 |
| 7 | legendselectchanged toast 字符串缩进：Amis pretty JSON（多行）vs Vamis compact JSON | 全局 `|json` 过滤器实现差（非 Chart 事件载荷）；事件 data 字段/值相同 | 记入验证规格；不在 Chart 范围修全局 filter；不当作 Chart 差异 |
| 8 | Amis 文档 click/mouseover 示例（polar line `showSymbol:false`）真实鼠标不触发；双站 true/false 一致 | `docs/zh-CN/components/chart.md` click/mouseover 示例 config `series[0].showSymbol:false`，无 `triggerLineEvent`；ECharts 默认 line 事件不命中线图形 | 示例 schema 逐项对齐保留；行为差异记录；事件接线由 SDK UI 9 项回归覆盖 |
| 9 | `initFetchOn` 不消费 | `Chart.tsx` 90–95 schema 类型有 `initFetchOn`，256–271 渲染路径只读 `initFetch` | 与 Amis 源码一致，文档属性表/实现均如实标注 |
| 10 | 移动文档壳：Amis iframe innerWidth 365 / Vamis 375，Amis Page-body padding 16 → 根 333，Vamis 预览壳 16+Page-body 16 → 根 311；联动例 Amis 500px iframe 第二图未 Lazy init | 文档壳（`../amis/examples/mobile.html` iframe 宽 375 + 内容滚动条 10；Vamis `preview-frame-host.ts` 16 壳 + Page body 16）；非 Chart CSS | 组件对比统一根宽 320px 后一致；壳宽差/懒可见性写入差异表 |
| 11 | 旧 Vamis `getData()` 返回 `{option}`；动作 `setValue` 直接换 option | `Chart.tsx` 741–752 `getData(){return store.data}`、`setData` 写 store 后 `renderChart(config, store.data)`；`CmptAction` setValue → setData | 本任务按 Amis 改本地数据域 merge/override 并返回数据域；Vamis 扩展保留 `reset` doAction；文档差异表已注明 |

## 6. 证据索引

- 工具：`.gstack/chart-verify-2026-12-24/dual-metrics.mjs`（桌面浅/深，输出 JSON+根截图+canvas）、`mobile-metrics.mjs`（移动 iframe，统一 320px 根宽）、`interactions.mjs`（真实交互：init toast / finished alert / legend 点击 / 动作按钮 / showTip / click 示例）、`build-doc.mjs`（文档 21 示例 JSON 一致性验证）
- 桌面浅：`desktop-light/`（21 例 × 根截图 + canvas PNG + JSON；`desktop-light.log`、`summary.txt`、`errors.json`；19/19 canvas 像素一致，idx6 Grid 宽差、idx9 Baidu 差异）
- 桌面深：`desktop-dark/`（21 例；19/19 canvas 像素一致；dark 全局文字色/idx6/idx9 登记）
- 移动浅：`mobile-light/`（21 例；单图 19 例含 idx3 320px 一致；idx6 第二图 Amis 未挂载、idx9 两边无 frame）
- 移动深：`mobile-dark/`（idx 1/8/10/13/15/20；盒模型 OK，canvas 6/6 一致）
- 交互：`interactions/report.json` + 各阶段 canvas PNG
- 主题/themeCss：`theme/report.json` + `light-initial.png` / `dark-live.png` / `light-after-toggle.png` / `custom-theme.png`（`theme-check.mjs`）
- 回归：`packages/vamis-core/__tests__/chart.test.ts`（5 条）、`packages/vamis-sdk/__tests__/chart-ui.test.ts`（9 条）
- 提交：本任务本地 commit 哈希记入看板 `kanban_execution_report` 与评论（不推送远端）
