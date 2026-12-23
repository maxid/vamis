# 布局与功能长尾（批 3）：Portlet / Breadcrumb / PopOver / App 双站实测

> 日期：2026-12-23 · 任务 `t-mxukpf9e-fwdg8c` ｜ `26｜布局与功能长尾`
> 基准：Amis **6.13.0**（`../amis`，`http://127.0.0.1:8888/zh-CN/components/<type>`）；Vamis `http://127.0.0.1:5173/components/<type>`
> 证据目录：`.gstack/longtail-verify-2026-12-23/`：`metrics/portlet-verify.json`、`shots/portlet-*`、`verify-portlet.mjs`、`compare/portlet-*.log`（后续环节追加）。

## 1. Portlet（65% → 85%）

### 1.1 Amis 依据（源码 + 实测）

- `amis/src/renderers/Portlet.tsx`：Portlet 不是自绘 tabs，而是 `renderTabs()` 产出 `<Tabs mode={tabsMode || props.mode || 'line'} ... toolbar={renderToolbar()} additionBtns={renderDesc()} className={Portlet-tab + tabsClassName + unactive-select/no-divider} contentClassName linksClassName>`。`renderToolbar()` = 全局 `toolbar` + 当前 `tabs[activeKey].toolbar` 各自 `render(type:'button', level:'link', size:'sm')`；`renderDesc()` 输出 `<span class="Portlet-header-desc">{filter(description,data)}</span>`。
- `tabsMode` 字段：`Portlet.tsx` `tabsMode?: '' | 'line' | 'card' | 'radio' | 'vertical' | 'tiled'`（源码有，Amis 文档属性表未列）。
- `unmountOnExit`：`Portlet.tsx renderTabs()`：`typeof tab.reload === 'boolean' ? tab.reload : typeof tab.unmountOnExit === 'boolean' ? tab.unmountOnExit : unmountOnExit`。
- `scrollable`：`amis-ui/src/components/Tabs.tsx:186` 仅 `scrollable?: boolean; // 属性废弃，为了兼容暂且保留`，全文无其他引用；Portlet 透传后无运行语义。
- `activeKey`：Portlet 源码 `const activeKey = props.activeKey || 0` 初始化 state 并传 Tabs（line 181/385）；但 Amis 文档「监听切换事件」示例 `activeKey: 1` 真实页面初始仍高亮首项 Tab 1（见 §1.3）。
- `_portlet.scss` / `_tabs.scss`：Portlet 根 `border 1px var(--border)`、`border-radius 4px`、`padding 12px`；`.Tabs-link > a` line 模式 `padding-bottom 8px`、`border-bottom 2px`（active 色条直接画在 a 上），li 侧 padding 16（首项无左、末项无右），font 14/400/21；图标 14×14 + 与文字间距 12（margin-right 8 + flex 额外 4）；移动断点 Amis 图标 16×16、正文 16/24。
- `divider:false`：`_portlet.scss` `.Portlet-tab.no-divider .Tabs-links { border-bottom: none }`；Amis 6.13 Tabs line 的底线在 `.Tabs-linksContainer-wrapper::before`，实测「去掉分隔线」示例 Amis 底线仍在（选择器失配）。
- 工具栏：CSS `.Portlet-toolbar { display:inline-flex; float:right; justify-content:flex-end }`，但实测 DOM 是 `ul.Tabs-links`（flex）的子项，`float` 不生效 → 紧邻 tabs 左侧依次排布（实测 rel x 118.97，见截图），题头文档文字「在右侧」与运行时不同。
- `style`：`Portlet.tsx render()` 把 `styleVar`（对象 / 字符串表达式 `resolveVariable`）打在 `.Portlet` 根。

### 1.2 改动

- `packages/vamis-core/src/utils/portlet.ts`：新增 `portletTabsMode(schema,data)`（`tabsMode || mode` 走 Tabs `tabsMode`，空 / 未知失败回 line）与 `portletTabUnmountOnExit(tab, global)`（`tab.reload` 布尔 > `tab.unmountOnExit` > 全局）。单测 `packages/vamis-core/__tests__/portlet.test.ts` 3→6。
- `packages/vamis/src/renderers/layout/Portlet.vue`：重写为 Amis `Portlet → Tabs` 结构（`div.vamis-tabs.vamis-tabs--<mode>` / `__nav` / `__links-wrap` / `__links` / `__link > button` / `__content` / `__pane`）；复用共享 Tabs mode 皮肤；保留 `source`、visible、disabled、`change` 可阻止、activeKey、对象标题、全局 + 活动 tab toolbar、description、hideHeader/divider/unactive-solo；支持 `iconPosition` + `resolveIcon`（`IconMark`）；逐 tab 离开卸载；`style` 通过 `resolveInlineStyle` 落到 Portlet 根。
- 新增通用渲染器选项 `styleToComponent?: boolean`（`packages/vamis-core/src/types.ts`）：`SchemaRenderer.vue` 在该选项为真时不再把 `resolveInlineStyle(schema.style)` 放到 `.vamis-node`，由组件落根；`packages/vamis/src/extras/layout.ts` 给 `portlet` 开启。其他渲染器默认不变；仍保留 `cssVars`。
- `packages/vamis-ui/src/styles.css`：Portlet 块改写为根盒子 + Tabs 皮肤适配（pane padding 0、line 激活按钮边框直接上 primary、末 tab `.is-last` 右 padding 0、图标 14/16 + 间距 12、描述 1.5em、工具栏在当前 tab 紧邻位置 31 高 / 按钮 4px 间距、单 tab 无边框无下划线、divider false 隐藏 nav::before + 激活边）。删除旧 Portlet 自绘 tab 样式。
- SDK：新增 `packages/vamis-sdk/__tests__/portlet-gaps-ui.test.ts` 7 条（5 种 tabsMode class + 2 tab/pane；fa class + URL 图标；desc + 全局/活动 tab 工具栏切换；scrollable no-op；逐 tab unmountOnExit/reload + 全局；hideHeader/divider；style 落根且不重复到 wrapper）。
- 文档：`website/src/components/portlet.md`（进度 85%、tabsMode 源码节 / 属性补充 / 差异表重写；配置工具栏示例字段结构对齐 Amis 6.13，仅 external baidu API 换本机 `/api/mock2/form/saveForm`）、`docs/design/component/layout/portlet.md`、TODO。

### 1.3 双站实测（`verify-portlet.mjs`：desktop/mobile × light/dark × 7 个主路径示例）

**行为**：基本用法点击 Tab 2：Amis / Vamis 均 `Content 1 → Content 2`，激活索引 0→1；`change` 示例（监听切换事件）双站可点切换；SDK 测 `change` prevented 不切换、工具栏随 tab 切换、逐 tab reload 离开卸载、style 生效。

| 示例 | Amis 6.13.0 | Vamis | 结果 |
|---|---|---|---|
| 基本用法 | root 764×78；nav 738×31、底线 1px；tab li 47×31 / 54.8×31，a 28×31 / 35.8×31，font 14/400/21，active a 底边 2px primary；pane 738×21；desc 112×21 | root 762×78；tab 47×31 / 54.8×31；a 几何 / 字体 / 2px 边同；pane 736×21；desc 112×21 | 核心几何全等（文档壳 764 vs 762、pane 738 vs 736 为 2px 宽差） |
| 配置工具栏 | root 764×78；Tab 1/Tab 2 各 52.98×31；toolbar rel x 118.97、180.28→Amis 181.28×31；按钮 固定操作 / ajax请求 / fa-ellipsis-h dropdown | root 762×78；Tab 各 52.98×31；toolbar rel x 118.97、宽 180.28×31；相同三按钮结构（字段对齐；API URL 换本机 mock） | 几何全等（toolbar 宽 1px 定义差内）；结构 / 字段同 Amis 文档，站点 mock URL 为品牌差 |
| 隐藏头部 | root 764×47；Tabs-links display none，仅 Content 1 | root 762×47；不渲染 nav，仅 Content 1 | 可见盒全等（DOM 差：Vamis 不保留 hidden links） |
| 设置 style | root borderColor `rgb(51,51,51)`（#333）；圆角 / padding 同 | root borderColor `rgb(51,51,51)`；不再仅落宿主 | 等（styleToComponent 修复） |
| 去掉分隔线 | root 764×76（单 tab）；nav::before 底线仍 1px（实测 Amis 6.13 缺陷） | root 762×76；单 tab 无 active 边 / 无底线 | 高度 / 宽度 / 内容等；底线可见性差：Vamis 按文档 / `_portlet.scss` 意图隐藏；Amis 选择器失配 |
| 图标 | root 764×78；li0 78.98×31；img 14×14（桌面）/ 16×16（移动），文字间距合计 12px | root 762×78；li0 78.98×31；img 14×14 / 16×16（移动媒体） | 桌面 / 移动均等（icon 差已修） |
| 监听切换事件 | `activeKey:1` 初始 Tab 1 active（a 边 2px）/ Tab 2 0px；pane Content 1 | 初始 Tab 2 active / Tab 1 0px；pane Content 2 | 可见状态差（差异表：Vamis 按 Portlet 源码 `state.activeKey = props.activeKey || 0` 与文档示例意图；Amis 6.13 文档运行时未生效）；点击切换双站正常 |
| 深色 | nav::before `rgb(92,96,102)`；文字 / 背景 Amis dark 色阶 | `rgb(70,83,106)`（全局 dark token）；其余结构同 | 全局 dark 色阶差（`--border` / 文本 token），无 Portlet 专属色差 |
| 移动端 | iframe 内容宽 365 / root 333；正文 / desc 16-24，pane 高 24；root 高 81（基础） | iframe 375 / root 311；全局移动字阶 14-21，pane 高 21；root 高 78 | 全局移动字号（16→14）与文档壳宽差；移动 icon 16×16 已对齐 |

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 结论 |
|---|---|---|---|---|
| 1 | `tabsMode` 五种皮肤 | 源码支持、文档表未列；委托 Tabs | 已实现（共享 Tabs 皮肤）；SDK 5 模式 class 测试 | 源码能力补齐；无 Amis 文档示例可逐图，Tabs 皮肤另由 Tabs 任务双站核过 |
| 2 | `scrollable` | Tabs.tsx 仅废弃声明、无消费 | 无额外行为（保留全部 tab） | 源码依据；不造非 Amis 行为 |
| 3 | 多 tab 自动溢出折叠箭头 | Tabs 组件默认自动溢出 | Portlet 静态 `.vamis-tabs__links`，未接溢出 JS | 保留缺口（85%，不标 100）；`scrollable` 本身在 Amis 无作用 |
| 4 | `themeCss` | 全局主题 | 走全局任务 | 不重复实现 |
| 5 | 工具栏位置 | 实测紧邻 tabs（x rel 118.97），CSS float:right 在 flex 无效；文档称「在右侧」 | 紧邻 tabs，同实测位置 | 以 Amis 运行时为准；与文档措辞差异已注明 |
| 6 | `divider:false` | 文档说去掉；实测 Amis 6.13 选择器失配底线仍在 | 去掉底线 + 激活下划线（单 tab & 根高同 76） | 按 Amis 文档 / SCSS 意图；Amis 运行时缺陷写入差表 |
| 7 | `activeKey:1` | 文档示例实测首项 active（source 初始化但运行时未生效） | 选中第二项（源码 / 示例意图） | 源码依据 + 双站实测记录；不算无意差 |
| 8 | `style` | 打 `.Portlet` 根 | 已同（`styleToComponent`）；`className` 仍打 `.vamis-node` | style 已对齐；`className` 差保留（无可见示例差） |
| 9 | `tabs[x].className` 默认 `bg-white ... wrapper-md` | Amis Tab 默认 class 混入 | 未套 | 低优先缺口记录；无文档示例 |
| 10 | 深色 / 375 移动 | 独立深色 token / 移动字阶 16/24 | 全局 dark token / 移动字阶 14/21 | 全局色阶 / 字阶差（Portlet 无专属）；见上表数值 |
| 11 | 文档补充 `tabsMode` 属性 / 差异表 | Amis 文档 6.13 未列 tabsMode 等 | Vamis 文档回填源码能力 + 逐条差异 | 示例主路径 7 个逐字段对齐（唯一 URL 域名用本机 mock 属品牌 / 环境差） |

### 1.4 验证

- `pnpm typecheck` **0**；`portlet.test.ts` 6 / 6；`portlet-gaps-ui.test.ts` 7 / 7。
- 双站截图：`shots/portlet-{desktop,mobile}-{light,dark}-{amis,vamis}-<章节>.png`；指标 `metrics/portlet-verify.json`。
- `pnpm compare --page portlet` 桌面 **10/10**、移动 **10/10**，fail 0、p0-fail 0（`compare/portlet-desktop.log` / `portlet-mobile.log`）。
