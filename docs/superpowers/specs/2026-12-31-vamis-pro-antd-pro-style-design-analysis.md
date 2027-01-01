# Ant Design Pro 样式设计规范分析 × vamis-pro 样式设计改进规划

> 状态：**规范分析与 S0–S4 改进批次全部实施并验收通过**（S0 于 2026-12-31 交付；S1–S4 经用户「继续完成后续任务」指令授权，于 2027-01-01 完成实现与双入口验收）。所有新增外观参数默认不改动既有视觉，`PRO_CAPABILITY_MANIFEST` 的 `planned` 项状态与 `private: true` 保持不变。
>
> 范围边界：
> 1. 只分析「样式设计规范」（设计原则、Design Token、壳外观设置、布局/页面/卡片视觉规则），不重做已完成的 ProComponents 功能对标（`2026-12-29-vamis-pro-industry-commonality-design.md` 的 C1–C10 结论不变，尤其 C5 `ProPreferences` 与已验收的「企业样式设计器」）。
> 2. **不引入 antd / ProComponents 运行时依赖、不引入 CSS-in-JS、不搬运 antd 色值与组件名**；一切可借鉴点必须落到 Vamis 现有的 CSS 变量 token、`--colors-*` 色阶、原生 Schema 积木与包级 `styles.css` 纪律上（对齐既有 P-7 样式归属守卫）。
> 3. 不以「对齐 antd 数值」为由改动全站既有盒模型、间距标尺与断点；Vamis 自身标尺优先（Amis 水标）。

## 0. 证据来源与口径

### 0.1 官方文档（2026-12-31 抓取）

| 主题 | 来源 |
|------|------|
| Design Token 三层模型与全部 Seed/Map/Alias 默认值（v6.7.5） | https://ant.design/docs/react/customize-theme-cn |
| 色彩体系（系统色板/中性色/品牌色/功能色/WCAG） | https://ant.design/docs/spec/colors-cn |
| 布局（画板、8 网格、24 栅格、Gutter、模度） | https://ant.design/docs/spec/layout-cn |
| 字体（主字体 14、字阶/行高/字重、数字等宽、对比度） | https://ant.design/docs/spec/font-cn |
| 暗黑模式设计原则 | https://ant.design/docs/spec/dark-cn |
| 动效原则（自然/高效/克制） | https://ant.design/docs/spec/motion-cn |
| ProLayout API、`Settings`、`SettingDrawer`、Layout/Sider/Header/pageContainer Token | https://pro-components.antdigital.dev/components/layout （文档更新于 2026-12-30） |
| PageContainer 页容器 | https://pro-components.antdigital.dev/components/page-container.html |
| ProCard 卡片与栅格间隔推荐 | https://pro-components.antdigital.dev/components/card.html |
| Ant Design Pro 出厂设置 `config/defaultSettings.ts`（master） | https://raw.githubusercontent.com/ant-design/ant-design-pro/master/config/defaultSettings.ts |

说明：旧 `pro.ant.design/zh-CN/docs/style` 现已 301 跳转到 `preview.pro.ant.design/welcome/`，因此 Pro 侧规范以 **ProComponents 官方文档站 + 官方 preview 实测**为准，不再引用已下线的旧 Pro 文档页。

### 0.2 实测证据（Chromium，2026-12-31）

- 竞品实测：`https://preview.pro.ant.design/dashboard/analysis`（代理 Chromium，1440×900），抓取 SettingDrawer 全项与计算样式。
  - 截图：`.gstack/pro-style-benchmark/antdpro-analysis.png`、`antdpro-setting-drawer.png`、`antdpro-setting-drawer-bottom.png`
  - 计算样式与抽屉文本：`.gstack/pro-style-benchmark/benchmark.json`、`evidence3.json`
- Vamis 实测：`http://127.0.0.1:5173/pro/demo`（真实登录 → 首登改密 → `/pro/demo/dashboard` → 顶栏「样式设计」抽屉）。
  - 截图：`.gstack/pro-style-benchmark/vamis-demo-dashboard.png`、`vamis-style-drawer.png`
  - 计算样式与抽屉控件清单：`.gstack/pro-style-benchmark/vamis-metrics.json`、`evidence3.json`
  - 实测过程 `pageerror` 计数为 0。

---

## 1. Ant Design Pro 样式设计规范拆解

按「原则 → 全局样式 → Token 工程模型 → 应用壳设置 → 布局 Token → 页面/卡片规范」六层拆解。

### 1.1 L0 设计原则（决定 Pro 视觉的底层取向）

- 设计价值观：**自然、确定性、意义感、生长性**；版式四原则：亲密性、对齐、对比、重复。
- 用色克制：色彩服务于信息传递、操作引导与交互反馈，不为了装饰堆色。
- 字体克制：主字体 **14px**（对应行高 22）；一套系统内字阶建议只取 **3–5 种**；字重只用 400/500（必要时 600）。
- 数字可读性：需要纵向对比的数字用 `font-variant-numeric: tabular-nums`（等宽数字）。
- 可访问性：正文/标题与背景对比度按 **WCAG AAA（≥7:1）** 控制；中性色用透明度阶梯而非新增灰色。
- 动效三原则：**自然**（运动规律连贯）、**高效**（尽量短的过渡）、**克制**（只做有意义的动效）。
- 暗黑模式两原则：**内容舒适性**（避免强对比刺眼色）与**信息一致性**（不打破原有层级关系）。

### 1.2 L1 全局样式规范

| 维度 | Ant Design 规则（官方数据） |
|------|------------------------------|
| 色彩模型 | 设计师侧用 **HSB** 模型沟通；系统级 **12 主色 × 10 色阶 = 120 色**基础色板，另有 **13 色中性色板**与 AntV 数据可视化色板 |
| 品牌色 | 从基础色板取**第 6 阶**作主色（`blue-6 = #1677FF`）；`@ant-design/colors` 由主色算法生成完整色板 |
| 功能色 | `colorSuccess #52C41A`、`colorError #FF4D4F`、`colorWarning #FAAD14`、`colorInfo/Link #1677FF`，一套产品内保持一致、不随意自定义 |
| 中性色（透明度实现） | 标题/一级文本 `#000000E0`（dark `#FFFFFFD9`）；二级文本 `#000000A6`（dark `#FFFFFFA6`）；禁用 `#00000040`（dark `#FFFFFF40`）；一级边框 `#D9D9D9`（dark `#424242`）；分割线 `#0505050F`（dark `#FDFDFD1F`）；布局背景 `#F5F5F5`（dark `#000000`） |
| 布局 | 统一画板 **1440**；左右布局固定导航+右侧动态，上下布局先定留白最小值再缩放主区；**8 网格基数**、**24 栅格**、Gutter 定值；常用模度为 8 的倍数双数组，强调偶数思维 |
| 字体 | 字阶 10 级（H1 38 / H2 30 / H3 24 / H4 20 / H5 16 / XL 20 / LG 16 / 默认 14 / SM 12），`lineHeight = 1.5714`；标题行高 1.21–1.5 |
| 圆角 | Seed `borderRadius = 6`；Map 派生 `borderRadiusLG = 8`（Card/Modal 大卡）、`SM = 4`、`XS = 2`、`Outer = 4` |
| 间距/尺寸 | `sizeUnit = 4`、`sizeStep = 4`（紧凑模式 sizeStep = 2）；`controlHeight = 32`、`LG = 40`、`SM = 24`、`XS = 16` |
| 动效 | `motionDurationFast 0.1s / Mid 0.2s / Slow 0.3s`；`motionEaseOut = cubic-bezier(0.215, 0.61, 0.355, 1)` 等 8 组曲线；`motion: false` 可整体禁用 |
| 阴影 | Alias `boxShadow` / `boxShadowSecondary`（浮层）、`boxShadowTertiary = 0 1px 2px rgba(0,0,0,.05), 0 1px 6px -1px rgba(0,0,0,.03), 0 2px 4px rgba(0,0,0,.03)`（轻卡片） |
| 断点 | `screenXS 480 / SM 576 / MD 768 / LG 992 / XL 1200 / XXL 1600` |

### 1.3 L2 Design Token 工程模型（v5+，v6 延续）

- **三层派生**：`Seed Token`（设计意图源头，如 `colorPrimary`、`borderRadius`、`fontSize`、`sizeUnit/sizeStep`）→ `Map Token`（梯度派生，如 `colorPrimaryBg/Hover/Border/Text`、`borderRadiusLG/SM/XS`、`colorBgLayout`）→ `Alias Token`（面向共性组件语义，如 `colorTextHeading/Label/Description`、`controlItemBgHover`、`boxShadowTertiary`）。
- **算法（algorithm）**：`defaultAlgorithm` / `darkAlgorithm` / `compactAlgorithm` 可**组合叠加**（如暗色+紧凑）；推荐用算法改 Map 保证梯度关系，而不是逐点覆盖。
- **组件级 Token**：`theme.components.<Component>` 可单独覆盖，默认不做派生（`algorithm: true` 时才继承全局算法）。
- **消费方式**：`useToken()` / 静态 `getDesignToken(config)` 导出；`cssVar: { prefix, key }` 把 token 落成 CSS 变量；`hashed` 控制样式挂 hash className；v6 新增 `zeroRuntime`（不在运行时生成样式，改用静态 CSS）。
- **主题能力**：动态切换、局部嵌套主题（子主题未改 token 继承父主题）、主题编辑器。

> 关键认知：Pro 的「样式设计」不是给几个 less 变量，而是**「少量 Seed + 算法派生 + 语义 Alias + 组件 Token」的完整分层字典**。preview.pro.ant.design 当前构建仍是 CSS-in-JS（实测 `documentElement` 上没有 `--ant-color-primary` 等全局变量），CSS 变量模式（`cssVar`）是可选开启项——这与 Vamis「CSS 变量原生 + 作用域隔离」的路线并不冲突。

### 1.4 L3 Pro 应用壳外观设置（`Settings` 与 `SettingDrawer`）

出厂 `config/defaultSettings.ts` 实测：

```ts
{
  navTheme: 'light', colorPrimary: '#1677ff', layout: 'mix',
  contentWidth: 'Fluid', fixedHeader: false, fixSiderbar: true,
  colorWeak: false, title: 'Ant Design Pro', logo: '...', iconfontUrl: '', token: {},
}
```

`Settings` 全字段：`navTheme: 'light' | 'realDark'`、`colorPrimary`、`layout: 'side' | 'top' | 'mix'`、`contentWidth: 'Fluid' | 'Fixed'`（仅 top 布局生效，Fixed = **1200px**）、`fixedHeader`、`fixSiderbar`、`menu{ autoClose, collapsedShowTitle, collapsedShowGroupTitle, defaultOpenAll, ignoreFlatMenu, type: 'sub' | 'group', collapsedWidth, request/params }`、`title`、`iconfontUrl`、`colorWeak`、`splitMenus`（仅 mix 生效，把一级菜单切到顶栏）、`suppressSiderWhenMenuEmpty`、`siderMenuType: 'sub' | 'group'`。

preview 实测 `SettingDrawer` 的完整分组（与文档一致）：

| 分组 | 实测项 |
|------|--------|
| Page style setting | 浅色导航 / **真实深色**导航（realDark）缩略图 |
| Theme Color | **9 个预设色板**（techBlue #1677FF、daybreak #1890ff、dust #F5222D、volcano #FA541C、sunset #FAAD14、cyan #13C2C2、green #52C41A、geekblue #2F54EB、purple #722ED1），`colorList` 可自定义/关闭 |
| Navigation Mode | side / top / mix 缩略图 |
| SideMenu Type | sub / group 缩略图 |
| Content Width | Fluid / Fixed 下拉 |
| 布局开关 | Fixed Header（默认关）、Fixed Sidebar（默认开）、Split Menus（默认关） |
| Regional Settings | **Header / Footer / Menu / Menu Header** 四个区域显隐开关 |
| Other Settings | **Weak Mode**（色弱模式） |
| 其他 | `Copy Setting`（复制设置 JSON）、「仅开发环境显示」提示；`hideCopyButton` / `hideHintAlert` 可配置 |
| URL 联动 | `disableUrlParams: true`（默认）时把布局设置同步到 URL query，官方示例 `?layout=top&contentWidth=Fixed`；`enableDarkTheme` 开启黑色主题切换 |

### 1.5 L4 Pro 布局 Token（`ProLayout.token`）

| 分区 | 关键 token 与默认值（官方） |
|------|------------------------------|
| Layout | `bgLayout = linear-gradient(colorBgContainer, colorBgLayout 28%)`；`colorTextAppListIcon(#666)` 等跨站点应用图标色 |
| Header | **`heightLayoutHeader = 56`**；`colorBgHeader = rgba(240,242,245,0.4)`；`colorHeaderTitle`、`colorTextMenu*`、`colorTextRightActionsItem`、`colorBgRightActionsItemHover = rgba(0,0,0,0.03)` |
| Sider | 默认宽 **256**（mix 模式 **215**）；`colorMenuBackground = transparent`、`colorTextMenuTitle`、`colorTextMenu/Secondary/Selected/Active`、`colorBgMenuItemSelected = rgba(0,0,0,0.04)`、`colorBgMenuItemHover = rgba(90,75,75,0.03)`、`colorBgMenuItemCollapsedElevated`、`colorBg/TextCollapsedButton` |
| pageContainer | **`paddingBlockPageContainerContent = 24`、`paddingInlinePageContainerContent = 40`**；`colorBgPageContainer(Fixed)` |
| 内容宽度 | `GridContent`：`contentWidth: 'Fluid' | 'Fixed'`，Fixed 最大宽 **1200px** |

preview 实测计算样式（1440 视口）：header 高 **56px**、sider 宽 **256px**、内容区 `padding: 32px 40px`、统计卡 `border-radius: 8px`（= `borderRadiusLG`）+ `boxShadowTertiary` 轻阴影、菜单选中项高 40、底色 `rgba(0,0,0,0.04)`、圆角 6px、文本 `rgba(0,0,0,0.88)`（= `#000000E0`）。

### 1.6 L5 页面与卡片规范

- **PageContainer**：`title` / `subTitle` / `breadcrumb` / `extra`（页级操作区）/ `extraContent` / `content` / `footer`（页脚工具条，元素右排）/ `tabList + tabActiveKey + onTabChange`（页头页签）/ `fixedHeader`（页头吸顶）/ `loading`（bool | SpinProps | 自定义）/ `waterMarkProps` / `token`（页级覆盖）/ `stylish`。
- **ProCard**：`variant: 'outlined' | 'borderless'`（未传跟随全局 Card variant）、`ghost`（去背景/边框/间距，作透明布局容器）、`size: 'default' | 'small'`、`type: 'default' | 'inner'`、`colSpan`（24 栅格，支持响应式对象、px、百分比）、`gutter`（**官方推荐 `(16+8n)px`，响应式写法 `{ xs: 8, sm: 16, md: 24, lg: 32 }`，支持 `[水平, 垂直]`**）、`split: 'vertical' | 'horizontal'`（卡片切分）、`headerBordered`、`hoverable`（浮起阴影）、`collapsible`、`layout: 'center'`、`actions`、`loading`、`tabs`。
- **典型工作台形态**（preview 实测）：浅灰渐变画布 + 透明页容器 + **独立白卡分块**（4 指标卡 + 图表卡 + 底部双卡），卡片间 gutter 16–24，卡片 8px 圆角 + 轻阴影。

---

## 2. vamis-pro 现有样式体系（源码核实）

| 层 | 现状（文件与契约） |
|----|---------------------|
| 主题包 | `packages/vamis-ui/src/themes.css`：6 包 `cxd / antd / ang / green / amber / gold`，默认 cxd `--colors-brand-5: #2468f2`；antd 包 `#1677ff`、`--radius: 6px`，cxd `--radius: 4px`，ang `--radius: 2px`；`data-theme` / `data-accent` / `data-density` 换包 |
| 语义 token | `packages/vamis-ui/src/styles.css`：`--primary: var(--colors-brand-5)`、`--background`、`--text-color: var(--colors-neutral-text-2)`、`--text-secondary`、`--border`、`--card`、`--fontSizeBase: 14px`、`--fontSizeSm 12 / Lg 16 / Xl 18`、`--gap-md: 16px / --gap-lg: 20px / --gap-xl: 24px`；`--app-header-height: calc(var(--control-h) + var(--gap-xl))`（实测 = 56px）、`--app-sidebar-width` |
| 品牌色派生 | `packages/vamis-core/src/utils/app-appearance.ts` `brandScaleVars(color, dark)`：**品牌 5 为原色，向两端线性插值**生成 `--colors-brand-1..10`（`weight = |i-5| × 0.19 / 0.15`），**暗色反转高低阶**；`syncAppAppearance` 接管/还原 document 主题 |
| 统一运行时外观 | `packages/vamis-core/src/runtime-appearance.ts`：`RuntimeAppearanceConfig { pack, theme(token 包), dark, density, chromeRadius, brandColor, cssVars }`；`applyRuntimeAppearance(target, config)` 支持局部/全局作用域并返回 undo；`mergeRuntimeAppearance` 支持 `cssVars` 增量与别名映射（`resolveCssVars`） |
| Pro 外观契约 | `packages/vamis-pro/src/layouts/admin.ts`：`AdminAppearance { theme, dark, density, chromeRadius, brandColor }`；`AdminStyleConfig { layout: side|top|mix, brandPlacement: header|aside, breadcrumbPlacement: main|header, asideDark, sidebarWidth(160–480), headerHeight(48–96), sidebarFolded, showFooter, showAsideFooter, appearance, pageChrome }`；`pageChrome: 'blocks' | 'flat' | false`（分块白卡 / 整页白纸 / 纯原生） |
| 壳结构 token 化 | `packages/vamis/src/renderers/layout/App.vue`：`shellStyle` 已把 `sidebarWidth` / `headerHeight` 派生为 **`--app-sidebar-width` / `--app-header-height`** 内联 CSS 变量 |
| 包级皮肤 | `packages/vamis-pro/styles.css`（784 行）：`.vamis-pro-page/.vamis-pro-crud/.vamis-pro-admin/.vamis-pro-toolbar` 等包类；分块卡 `[data-vamis-panel]` 已具备 `--panel-radius: var(--radius, 6px)`、`margin-bottom: 16px`、`border: 1px solid var(--border)`、`box-shadow: 0 1px 2px rgb(0 0 0/.03), 0 2px 6px -2px rgb(0 0 0/.02)`（与 Pro `boxShadowTertiary` 同类轻阴影）；页头 `title 20px/600/28px`、`subTitle` 用 `--text-secondary` |
| 偏好与样式设计器 | `packages/vamis-pro/src/preferences/prefs.ts`：`ProPreferences = AdminAppearance & Pick<AdminStyleConfig,...> & { locale, progressBar, motion, menuStyle }`；`createProPreferencesForm({ extensionFields, withC9, persistKeys })` 生成**纯原生 form Schema**；`pickPersistablePreferences` 白名单持久化、剔除函数与敏感键；`toThemeChrome` 显式映射表。演示站抽屉 `playground/src/pro/ProDemoChrome.vue` + `demo-style-designer.ts`（15 个原生控件：布局/品牌落点/面包屑落点/主题包/品牌色取色器/深色/密度/壳圆角/侧栏宽(默认 220)/顶栏高(默认 56)/折叠侧栏/显示页脚/显示侧栏下部区/侧栏深色 + JSON 草稿导入） |
| 动效与菜单 | C9 已交付：`progressBar`（默认 2px、`--primary`、纯 TS 状态机、无 nprogress）、`motion`（含 `prefers-reduced-motion` 降级）、`menuStyle: 'solid' | 'indicator'`（实底或 3px 主色指示条）、`--pro-motion-duration`（默认 280ms） |
| 样式守卫 | `pro-style-source`（P-7：Pro 样式只进 `vamis-pro/styles.css`，禁 hex 硬编码与 `cxd-` 类）、`style-system.test.ts`（字号/文本/圆角等 token 标尺）、`spec-layout.test.ts`（规格白名单）、`app-shell-style.test.ts` / `theme-chrome.test.ts` / `style-palette.test.ts` |

结论：Vamis 已具备「主题包 → 色阶 → 语义 token → 壳/页面 token → 组件皮肤」的**事实上的分层 token 体系**，且有 Pro 侧白名单偏好与包级皮肤纪律；缺的不是引擎，而是**成文的 Pro 样式规范字典**与**少量 Pro 级外观能力项**。

---

## 3. 逐项对照与改进建议（SD-01 ～ SD-16）

图例：✅ 已对齐保持 ｜ 🔧 建议改进（附改法）｜ ⛔ 不建议照搬。

### SD-01 Token 三层派生模型 → 🔧 成文化、字典化（优先级最高、零运行时风险）
- Pro 做法：Seed → Map → Alias 三层派生 + 组件 Token。
- Vamis 现状：`--colors-brand-1..10`（色阶）→ `--primary` 等语义 token（Alias）→ 组件/壳 token（`--app-header-height`、`--panel-radius`、`--page-*`），已同构，但**没有一份 Pro 视角的成文字典与派生关系图**，AI/业务作者只能靠读 `styles.css` 猜该覆盖哪个变量。
- 建议：新增 Pro 样式规范文档（见 S0），按「Seed（主题包/品牌色/dark/density/radius）→ Scale（`--colors-brand-*`、neutral 阶）→ Semantic（`--primary`/`--background`/`--text-*`/`--border`）→ Shell（`--app-header-height`/`--app-sidebar-width`/`--page-*`/`--panel-*`/`--pro-motion-*`）→ Component（各组件 token）」给出**分层 token 字典表 + 覆盖优先级（`appearance.cssVars` > 品牌色派生 > 主题包 > 默认）+ 作用域规则（全局/局部 `appearanceScope`）**。

### SD-02 品牌色派生算法 → ✅ 保留现有算法，🔧 补暗色与可访问性校验
- Pro 做法：`@ant-design/colors` 色板算法 + dark 色板生成工具（主色+背景色两参）。
- Vamis 现状：`brandScaleVars` 线性插值 + 暗色反转高低阶，简单确定、已支撑全站换肤。
- 建议：**不更换算法**（换算法会导致全站色阶漂移与双站回归成本）；补一个**纯函数可访问性校验**（如 `checkBrandColorContrast(color, { dark })`，复用 `playground/src/pro/brand-logo.ts` 已验证的 `relativeLuminance/contrastRatio` 思路并下沉为包内可复用纯函数）：对自定义 `brandColor` 计算「brand-5 与 `--primary-foreground`/卡片底/文本」的对比度，过暗/过亮时给出提示而非拒绝（不影响现有白名单行为）。`brandMarkColor` 已有的「白/深墨自动取字色」实践可写入规范，作为徽章/实底按钮的强制约束。

### SD-03 深色/紧凑「算法组合」 → ✅ 已对齐，🔧 把「预设主题组合」显式契约化
- Pro 做法：`algorithm: [darkAlgorithm, compactAlgorithm]` 可组合。
- Vamis 现状：`pack × dark × density × chromeRadius × brandColor` 已可任意组合且互不串扰（局部 `applyRuntimeAppearance`）。
- 建议：在规范里把「**预设主题 = 一组命名的 `{ pack, dark, density, chromeRadius, brandColor? }` 纯数据**」写成正式概念（如 `cxd-light-compact`、`cxd-dark-compact`、`antd-light-comfortable`），供模板、演示与 AI 引用；不需要引入 algorithm 计算引擎。

### SD-04 中性色透明度梯度与对比度 → ✅ 已对齐，🔧 补语义用途表
- Pro 做法：标题/一级 `#000000E0`、二级 `#000000A6`、禁用 `#00000040`、边框 `#D9D9D9`、分割线 `#0505050F`、布局底 `#F5F5F5`（dark 对应白字透明度与 `#000`）。
- Vamis 现状：`--text-color: var(--colors-neutral-text-2)`、`--text-secondary: var(--colors-neutral-text-4)`、`--text-muted`、`--icon-color`、`--border: var(--colors-neutral-line-8)`、`--background` 已按 neutral 阶派生（实测 cxd 文本 `#151b26`、边框 `#e8e9eb`）。
- 建议：在字典中补齐「**neutral 阶 ↔ 语义用途**」对照（标题/正文/次级/辅助/禁用/图标/边框/分割线/布局底/卡片底），并注明与 antd 透明度法的等价关系与差异原因（Vamis 走色阶而非 alpha），避免后续有人再引入硬编码灰色。

### SD-05 数字等宽 `tabular-nums` → 🔧 小改进（指标/表格数字）
- Pro 做法：纵向对比数字推荐 `font-variant-numeric: tabular-nums`。
- Vamis 现状：全仓未见 `tabular-nums`（已 grep 确认）。
- 建议：在 `vamis-pro/styles.css` 的**指标/统计数字类**（如 `.vamis-pro-page` 内指标卡数值、`vamis-pro-toolbar` 计数、统计 Schema 数值节点）统一加 `font-variant-numeric: tabular-nums`（原生 CSS 特性、无依赖、不影响其他文本）。

### SD-06 间距/栅格/Gutter 标尺 → ✅ 保留 Vamis 标尺，🔧 Pro 页面 gutter 显式选档
- Pro 做法：8 网格、24 栅格、Gutter 定值；ProCard 推荐 `gutter = (16+8n)px`（16/24/32/40，响应式 `{xs:8, sm:16, md:24, lg:32}`）。
- Vamis 现状：`--gap-md: 16px / --gap-lg: 20px / --gap-xl: 24px`，原生 `grid` 的 `gap: 'md'` 与列响应式（`md`/`xs`）已支撑分块布局；实测分块卡 `margin-bottom: 16px`。
- 建议：**不把 `--gap-lg: 20px` 改成 24**（会破坏全站既有盒模型）；规范里明确「Pro 页面/卡片 gutter 选档优先 `--gap-md`(16) 与 `--gap-xl`(24)，需要更宽时用 `--gap-xl` 的整数倍或 Pro 页面级 `gutter` 白名单值（`md|lg|xl`）」，与 ProCard `(16+8n)` 推荐在常用档位上自然一致（16/24/32）。

### SD-07 内容区宽度 `contentWidth` / 页面 padding → 🔧 真实缺口（建议新增白名单配置）
- Pro 做法：`contentWidth: 'Fluid' | 'Fixed'`（Fixed = 1200px，仅 top 布局），`paddingInlinePageContainerContent = 40`、`paddingBlockPageContainerContent = 24`（preview 实测内容区 32px 40px）。
- Vamis 现状：**无 `contentWidth` / `contentMaxWidth` 配置**（已 grep 确认）；页面/内容区 padding 由 `pageChrome` 与 `App.vue` 布局决定，无 Pro 级显式 token。
- 建议（S1）：在 `AdminStyleConfig` / `AdminAppConfig` 增加白名单字段 `contentWidth?: 'fluid' | 'fixed'`（默认 `fluid`，行为不变）与 `contentMaxWidth?: number`（默认 1200，限定合理区间如 960–1920），由 `pro-admin` 编译进内层 `app` 的包裹层 class/变量（如 `--pro-content-max-width` + `margin-inline: auto`）；页面 padding 用 token（如 `--pro-page-padding-inline/block`，默认取 `--gap-xl`/`--gap-lg`）而不是散落数值。**不照搬「仅 top 生效」的限制**（Vamis 可对 side/mix 同样生效，因为业务更常见宽屏报表居中诉求）。

### SD-08 区域显隐（Regional Settings）与 fixedHeader → 🔧 真实缺口（应用级）
- Pro 做法：Regional Settings 支持 **Header / Footer / Menu / Menu Header** 显隐；`fixedHeader` 顶栏吸顶、`fixSiderbar` 侧栏固定。
- Vamis 现状：`showFooter`、`showAsideFooter` 已有；`collapsibleSidebar`/`sidebarFolded` 已有；**没有应用级 `showHeader` / `showMenu(aside)` / `menuHeader(brand)` 显隐，也没有 `fixedHeader`**（已 grep 确认；C1 的「单路由临时收起壳区域」是页面级、不能替代应用级偏好）。`fixSiderbar` 语义已由壳布局天然满足。
- 建议（S1）：`AdminStyleConfig` 增加 `showHeader?: boolean`（默认 true）、`showMenu?: boolean`（默认 true）、`menuHeader?: boolean`（默认 true，控制品牌区）、`fixedHeader?: boolean`（默认 false，行为不变），全部编译为内层 `app` 的既有槽位/类开关，**复用现有壳结构，不新增壳类型**。

### SD-09 色弱/灰色模式（Weak Mode / Gray Mode） → 🔧 可选增强（可访问性）
- Pro 做法：`colorWeak`（色弱模式）与灰色模式（全站滤镜）。
- Vamis 现状：无对应配置。
- 建议（S2）：`AdminAppearance` 增加可选 `colorWeak?: boolean` / `grayMode?: boolean`（默认 false），在 pro-admin 根节点用 CSS `filter` 实现（灰色 `grayscale(1)`；色弱按 Pro 通用做法做反色/对比辅助，具体滤镜参数需实测决定，**须验证 fixed 浮层因 `filter` 产生 containing block 后的定位**，必要时把滤镜挂到 html 而非壳内节点并补充浮层回归测试）。

### SD-10 样式设置的复制 / 重置 / URL 分享 → 🔧 体验缺口（SettingDrawer 心智对齐）
- Pro 做法：`Copy Setting` 一键复制设置；`disableUrlParams` 把布局设置同步 URL query（可分享 `?layout=top&contentWidth=Fixed`）。
- Vamis 现状：抽屉已有 JSON 草稿 + 「导入配置」（等于复制/导入）；**无「复制到剪贴板」「恢复默认」「URL 外观参数分享」**。
- 建议（S3）：抽屉补「复制配置」「恢复默认」（不清除账号/会话数据，只重置外观白名单键）；URL 分享做成**显式白名单参数**（如 `?proStyle={"layout":"mix","theme":"antd","dark":false,"brandColor":"#2468f2","contentWidth":"fixed"}` 的 JSON 或展开式 `layout/theme/dark/brandColor/contentWidth`），**只在演示站与显式开启的 pro-admin 上生效**，解析走 `parseAppearanceConfig` 同款白名单，禁止把会话/权限/敏感键放进 URL，且不自动持久化覆盖用户已保存偏好（提供「应用并保存」动作）。

### SD-11 预设色板（Theme Color 9 色） → 🔧 小改进（色值必须来自 token）
- Pro 做法：SettingDrawer 提供 9 个预设品牌色 + 可自定义 `colorList`。
- Vamis 现状：抽屉只有原生 `<input type="color">` 自由取色。
- 建议（S3）：在取色器旁加**预设色板**，候选色**从现有主题包 `--colors-brand-5` 派生**（cxd `#2468f2`、antd `#1677ff`、ang `#7266ba`、green `#007617`、amber `#9b4500`、gold `#8f6a00`）+ 少量中性扩展（如 `#182230`），**色值集中在 `THEME_BRAND_COLOR`（playground/src/pro/appearance.ts）单一真源**，禁止把 antd 的 9 色硬编码为第二份色板真源；选择预设色 = 设置 `brandColor`，「取消」回退到主题包色（现有 `clearBrandColor` 已具备）。

### SD-12 PageContainer 页头能力 → 🔧 按需补 3 个高频项
- Pro 做法：`title/subTitle/breadcrumb/extra/content/footer/tabList/fixedHeader/loading/waterMarkProps`。
- Vamis 现状：`PageFrame` 已支持 `title`（→ `page.title`）、`description`（→ `page.subTitle`）、`toolbar`（≈ `extra`）、`data`、`pageChrome`；面包屑由壳提供（`breadcrumbPlacement`）；水印已有独立 `watermark` 组件可嵌；`loading` 由组件 `loading` 能力覆盖。
- 建议（S4，**只补高频三项，不全量仿写 PageContainer**）：`PageFrame` 增加 `tabs?: { items, activeKey?, onChange? }`（页头页签，复用原生 tabs）、`fixedHeader?: boolean`（页头吸顶，纯 CSS `position: sticky` + token 背景）、`footer?: Slot`（页脚工具条，右排，复用原生 `page` 的 `toolbar`/`body` 排布能力而非新增组件）；`extra` 不新增（与 `toolbar` 语义重复，规范中明确二者映射关系）。

### SD-13 ProCard 卡片外观（variant/ghost/size/split 等） → ✅ 分块体系已对齐，🔧 少量白名单扩展
- Pro 做法：`variant: outlined|borderless`、`ghost`、`size: small`、`colSpan/gutter/split/headerBordered/hoverable/collapsible`。
- Vamis 现状：`pageChrome: blocks/flat/false` + 原生 `panel/grid/wrapper` 已覆盖「灰底 + 透明页头 + 独立白卡」；白卡边框/圆角/轻阴影与 Pro 实测高度接近（`var(--radius)` + `var(--border)` + 轻阴影）。
- 建议（S4，**不新增 ProCard 组件**）：如需更多卡片控制，在 `pageChrome` 附加白名单字段（如 `cardVariant?: 'outlined' | 'borderless'`、`cardSize?: 'default' | 'small'`、`cardGutter?: 'md' | 'lg' | 'xl'`、`headerBordered?: boolean`、`hoverable?: boolean`），由 `page-chrome.ts` 归一编译为现有包类的修饰类；`ghost` 场景用 `pageChrome: false` + 原生容器表达，`split` 场景用原生 `grid`/`wrapper` 表达。

### SD-14 动效 token → ✅ 已对齐，🔧 时长/缓动统一 token 化
- Pro 做法：`motionDurationFast/Mid/Slow = 0.1/0.2/0.3s`、8 组 `motionEase*` 曲线、`motion: false` 总开关。
- Vamis 现状：`motion` 开关（C9）、`--pro-motion-duration`（默认 280ms ≈ `motionDurationSlow` 量级）、`prefers-reduced-motion` 降级。
- 建议（S4）：把壳动效时长/缓动统一收敛为 token（如 `--pro-motion-duration-fast/mid/slow` 与 `--pro-motion-ease`），**默认值保持现状 280ms**，只在规范文档给出「小元素用 fast、面板用 slow」的使用规则，不改现有视觉。

### SD-15 响应式断点 → ✅ 不照搬 antd 断点表，成文 Vamis 断点规则
- Pro 做法：`screenXS 480 / SM 576 / MD 768 / LG 992 / XL 1200 / XXL 1600`。
- Vamis 现状：`@custom-variant m (max-width: 767px) / pc (min-width: 768px)`（与 Amis 对齐），Pro 壳桌面折叠断点 1024px。
- 建议：规范中明确「**断点沿用 Vamis 标尺（768 移动分界、1024 桌面壳折叠）**，新增 Pro 响应式配置（如 `contentMaxWidth`、`cardGutter` 响应式）只引用现有断点，不引入 antd 的 480/576/992/1600 系列」。

### SD-16 Token 工程化与组件级覆盖 → ⛔ 不引入 CSS-in-JS，🔧 输出机器可读 token 字典
- Pro 做法：`useToken` / `getDesignToken` / `cssVar(prefix, key)` / `zeroRuntime` / `components` 组件级 token。
- Vamis 现状：CSS 变量原生 + `applyRuntimeAppearance`（含局部作用域、undo、多实例隔离）+ `appearance.cssVars` 白名单与别名映射 + SDK `pro.css` 静态产物（天然「零运行时」）。
- 建议：提供一个**纯数据 token 字典导出**（如 `PRO_STYLE_TOKEN_GROUPS` / `listProStyleTokens()`，仅常量数据与类型，供文档、AI 生成与守卫测试共用），并在规范中写明**组件级覆盖的正规姿势**（`appearance.cssVars` 在 pro-admin / pro-page / 任意根积木的局部作用域写法与优先级），而不是引入运行时 CSS-in-JS 或 hash className 体系。

---

## 4. 改进计划（待评审、未授权；全部不改 `PRO_CAPABILITY_MANIFEST` 的 `planned` 状态）

> 通用验收门禁：`pnpm typecheck` 0、`pro-style-source` / `style-system` / `pro-schema-meta` / `package-boundary` / `spec-layout` 全过、相关包 vitest 全绿、`pnpm build` + `preview:size` 在预算内；可见变更用 **Chromium 双端对照（`preview.pro.ant.design` ↔ `/pro/demo`）1440 桌面 + 375 移动、浅色 + 深色**截图核对（证据存 `.gstack/`，不入 git）。

| 批次 | 内容（对应 SD） | 主要落点 | 明确不做 |
|------|------------------|----------|----------|
| **S0 规范与字典（建议先行，零运行时风险）** | SD-01/03/04/15/16：Pro 样式设计规范文档 + 分层 token 字典 + 作用域/优先级规则 + 断点与动效标尺 + 组件级覆盖写法 | 新增 `website/src/pro/style-design.md`（Pro 文档站专页并挂侧栏）；`packages/vamis-pro/src/style-tokens.ts`（纯数据 `PRO_STYLE_TOKEN_GROUPS`/`listProStyleTokens()`）；`packages/vamis-pro/README.md` 与 `configuration.md` 交叉引用；`spec-layout.test.ts` 白名单登记本报告 | 不改任何运行时行为与默认色值；不引入 antd 依赖；不写 ProCard/ProLayout 组件 |
| **S1 壳布局与内容区能力** | SD-07/08：`contentWidth` / `contentMaxWidth`、页面 padding token、`showHeader` / `showMenu` / `menuHeader` / `fixedHeader` | `packages/vamis-pro/src/layouts/admin.ts`（白名单与校验）、`src/renderers/pro-admin.ts` + `schema-meta.ts`（契约与词包）、`packages/vamis/src/renderers/layout/App.vue`（仅复用既有槽位/变量，必要时最小扩展）、`packages/vamis-pro/styles.css`（修饰类） | 不改 `layout: side|top|mix` 现有语义；不引入 `splitMenus` 若原生 App 不支持则先列入原生评估（见备注） |
| **S2 品牌与可访问性** | SD-02/05/09：`checkBrandColorContrast` 纯函数与提示、`tabular-nums`、`colorWeak` / `grayMode` | `packages/vamis-pro/src/appearance/`（或 core 纯函数下沉点）、`styles.css`（数字等宽）、`pro-admin.ts`（滤镜开关与浮层回归测试） | 不更换 `brandScaleVars` 算法；不新增硬编码灰色/色板 |
| **S3 样式设计器体验** | SD-10/11：预设色板（token 真源）、复制配置、恢复默认、URL 外观分享白名单；`createProPreferencesForm` 同步新字段 | `playground/src/pro/ProDemoChrome.vue` + `demo-style-designer.ts` + `appearance.ts`；`packages/vamis-pro/src/preferences/prefs.ts` | 不把敏感信息放 URL；不自动覆盖用户已存偏好；不把 antd 9 色写成第二真源 |
| **S4 页面/卡片与动效 token** | SD-12/13/14：页头 `tabs` / `fixedHeader` / `footer`，`pageChrome` 卡片变体白名单，动效时长/缓动 token | `packages/vamis-pro/src/layouts/page.ts` + `page-chrome.ts` + `styles.css`；`packages/vamis/src/renderers/layout/App.vue` 或原生 page/tabs 复用 | 不新增 ProCard/PageContainer 组件；不改现有 280ms 默认与分块视觉 |

备注（原生依赖评估）：`splitMenus`（mix 一级菜单置顶分割）、`siderMenuType: 'sub' | 'group'`（菜单形态切换）属于**底座 `App` 菜单能力**，若在 S1 评估中确有需要，先按轨道 A 在 `packages/vamis` 侧做最小原生扩展并补测试，再在 `AdminStyleConfig` 暴露白名单；不在 Pro 层绕开原生菜单 DOM 硬改。

### 4.1 S0 实施结果与验收记录（2026-12-31 已交付）

| 项目 | 实际落点与证据 |
| --- | --- |
| 机器可读 token 字典与预设 | `packages/vamis-pro/src/style-tokens.ts`（纯 TS 零运行时 import、深冻结、不含 hex 色值）：`PRO_STYLE_TOKEN_LAYERS`（5 层）、`PRO_STYLE_TOKEN_GROUPS`（8 个用途组）、`PRO_STYLE_APPEARANCE_PRESETS`（6 组 `theme`/`dark`/`density`/`chromeRadius` 纯数据）、`listProStyleTokens(layer?)`（纯函数返回新数组）；包根 `src/index.ts` 具名导出 |
| 规范文档页与侧栏 | `website/src/pro/style-design.md`（标题《Vamis Pro 样式设计规范》，10 节 + 1 个实跑 ts 代码块），`website/nav.mjs` `proNav` 在「配置说明」后新增「样式设计规范」，Playground `/docs/pro/style-design` 与 VitePress `/pro/style-design.html` 同源自动挂载 |
| 交叉引用 | `website/src/pro/configuration.md`（§9.3 末尾与继续阅读）、`packages/vamis-pro/README.md`（新增「样式设计规范与 token 字典」一节） |
| 新增与扩展测试 | 新增 `packages/vamis-pro/__tests__/style-tokens.test.ts` 6 条（结构/深冻结/纯 JSON、无 hex 真源、**每个 token 名在 `styles.css`/`themes.css`/`vamis-pro/styles.css` 中有显式定义**、纯函数过滤与不污染常量、预设与 `normalizeRuntimeAppearance` 一致、文档同步与禁词）；`pro-guide-sidebar-ui.test.ts` 指南表纳入 `style-design`（7 篇统一解析/标题/侧栏/禁词/`/pro/demo` 链接校验）；`pro-guide-code-blocks.test.ts` 原样提取本页 ts 代码块实跑断言 |
| 门禁结果 | `vamis-pro` 全套 **43 文件 343/343**；core 守卫 6 文件 **107/107**（package-boundary、spec-layout、style-system、mock-brand、style、theme-chrome）；SDK Pro 指南与样式守卫 4 文件 **17/17**；`pnpm typecheck` **0**；`NODE_OPTIONS=--max-old-space-size=8192 pnpm build` + `preview:size` 通过（253 条静态路由 + 404，首屏 raw 2,204,283 / JS 954,364 均在预算内） |
| Chromium 实测 | `/docs/pro/configuration` 侧栏点击「样式设计规范」跳转 `/docs/pro/style-design` 且链接高亮正确；1440 桌面浅色/深色与 375 移动均渲染标题、无横向溢出（`scrollWidth === innerWidth`）、0 `vite-error-overlay`、0 `pageerror`、0 console.error；截图在 `.gstack/pro-style-s0-docs/` |
| 顺带发现的存量问题（未扩大改动） | `/docs/pro/*` 在 375px 下仍显示固定约 256px 宽左侧栏，挤压正文成窄列（在既有 `getting-started` 页同样复现，非本刀引入）；列入「后续计划」独立候选，待授权再统一修 |

### 4.2 S1–S4 实施结果与验收记录（2027-01-01 已交付）

#### 实际落地的契约与字段（默认均不改变原行为）

| 批次 | 交付项（精确落地字段与机制） | 未纳入的子项及原因（诚实记录） |
| --- | --- | --- |
| **S1 壳布局与内容区** | `AdminStyleConfig` / `pro-admin` 新增 `contentWidth`（`fluid`/`fixed`，默认 `fluid`）、`contentMaxWidth`（整数 960–1920，缺省 1200）、`showHeader`、`showMenu`、`menuHeader`（默认 `true`）、`fixedHeader`（默认 `false`）；原生 `App.vue` 直接消费（`showAside` 联动 `showMenu`、品牌 `v-if` 联动 `menuHeader`、顶栏 `fixedHeader` sticky、主内容区 `data-content-width="fixed"` + `--pro-content-max-width` 居中限宽，滚动条保持贴右缘）；`APP_NON_PROPERTY_FIELDS` 登记归属（不改 `APP_PROPERTIES` 面板列表与 CCP `auto` 计数）。CSS token `--pro-page-gutter`（默认 16px）、`--pro-page-canvas-padding` 已写入 `vamis-pro/styles.css` 与字典 | `splitMenus` 与 `siderMenuType: sub\|group` 属底座 `App` 菜单结构能力，保持原状未硬改 DOM，待底座原生评估后另立切片 |
| **S2 品牌与可访问性** | 纯函数模块 `src/brand-contrast.ts`：`checkBrandColorContrast(color, { surface?, minRatio? })`、`relativeLuminance`、`contrastRatio`、`brandOnColorText`（非阻断对比度与自动字色建议）；`appearance.colorWeak`（`saturate(0.2) contrast(1.2)`）与 `appearance.grayMode`（`grayscale(1)`）在 `pro-admin` 壳根节点设置真实 `filter`，开启时自动切局部浮层 portal（`data-pro-local-portal`）避免 `filter` containing block 影响弹层定位，关闭/卸载精确还原；`style-tokens` 增补动效标尺；表格 `td` 与工具原语 `.vamis-pro-numeric` 带 `font-variant-numeric: tabular-nums` | `brandScaleVars` 派生算法保持不变；未引入 `colorWeak` 以外的运行时滤镜库 |
| **S3 样式设计器体验** | 包根纯函数 `parseProStyleUrlParams` / `serializeProStyleUrlParams` 与常量 `PRO_STYLE_URL_PARAM_KEYS`（白名单校验、非法忽略、敏感键绝不入参，接收扁平 `ProPreferences`）；`createProPreferencesForm` 默认增加 8 个扩展项（`contentWidth`、`contentMaxWidth`、`showHeader`、`showMenu`、`menuHeader`、`fixedHeader`、`colorWeak`、`grayMode`，可用 `withShellExtras: false` 关闭），`pro-admin` 偏好保存/默认值应用到 `appSchema` 与滤镜（持久化仍按 `persistKeys` 白名单，原 `DEFAULT_PRO_PERSIST_KEYS` 不变，词包中英同步）。演示站抽屉新增预设色板（色值直接来自 `THEME_BRAND_COLOR` 真源）、品牌色对比度警告、快捷壳开关，以及「复制配置」「复制分享链接」「恢复默认」与「URL 预览不落盘 → 保存外观 / 放弃预览」闭环 | 未把竞品 9 色 hex 写为第二份色板；未自动把 URL 参数写入本地存储 |
| **S4 页面/卡片与动效 token** | `PageFrame` / `compilePageLayout` / `pro-page` 支持 `tabs`（`[{ title, body }]`，仅 `layout: 'page'` 且与 `body` 互斥）、`fixedHeader`（页头吸顶）、`footer`（`vamis-pro-page-footer` 容器原语，flex 右排）与卡片修饰 `cardVariant`（`borderless` 去边框色保留 1px 占位）、`cardGutter`（`md/lg/xl` = 16/20/24px）、`cardHeaderBordered`、`cardHoverable`（修饰函数 `proPageModifierClasses`；`pageChrome: false` 下不注入任何 Pro 外壳或修饰类）；动效 token `--pro-motion-duration-fast/mid/slow`（0.1s/0.2s/0.3s）与 `--pro-motion-ease` 已定义并挂字典与 `cardHoverable` 消费（原壳动效 `--pro-motion-duration` 280ms 默认值不变） | 卡片 `size: 'small'` 不另造包装字段（直接用原生 `panel.size`）；不新增 ProCard / PageContainer 组件；未改原生 `app` 面板契约 |

#### 验证结果（实测证据）

- **自动化门禁**：
  - `vamis-pro` 全套 **44 个测试文件 / 353 用例全部通过**（新增 `style-shell-page-s1-s4.test.ts` 10 条 + S0 `style-tokens.test.ts` 6 条）。
  - 新增 SDK 挂载与集成测试 `packages/vamis-sdk/__tests__/pro-style-s1-s4-ui.test.ts` **9/9 通过**（真实挂载 `App.vue`/`pro-admin` 验证壳显隐、限宽变量、吸顶、滤镜与卸载还原、偏好抽屉保存扩展项入库并即时更新壳 DOM、演示站 URL 预览 localStorage 零写入隔离）。
  - 回归批次：SDK `app-*` 全部 7 文件 + 核心 Pro 运行时 11 文件共 **18 文件 / 128 用例全过**；SDK Pro 指南/文档/样式守卫 **6 文件 / 32 用例全过**（含新页 `style-design.md` 两个 ts 代码块原样提取实跑）；core 包边界/样式标尺/mock 品牌/spec-layout 守卫 **6 文件 / 111 用例 + 复核 5 文件 / 64 用例全过**；editor `b-pagesvc-contracts.test.ts` **3/3**（确认 `app` 契约面板属性与 auto/custom 计数未变）。
  - `pnpm typecheck` **0 错误**；`NODE_OPTIONS=--max-old-space-size=8192 pnpm build` + `preview:size` 通过（253 静态路由 + 404；raw **2,204,547 ≤ 2,205,000**、JS **954,364 ≤ 1,000,000**、gzip 512,440 ≤ 520,000、brotli 399,337 ≤ 410,000，预算未上调）。
- **真实 Chromium 端到端验收**（脚本产物与截图在 `.gstack/pro-style-s14-verify/`，报告 `e2e-report.json` 汇总 `E2E_ALL_PASS=true`）：
  - 入口 A（`/pro/demo` 真实后台 + 样式设计抽屉，0 `pageerror` / 0 `console.error`）：点预设色板后品牌色值 `#1677ff` 生效；浅黄 `#ffff00` 弹出对比度提示；1920 视口切 `contentWidth=fixed` 后内容 `cssMaxWidth: 1200px`、实测宽 **1200px**、左右留白 **240px / 240px** 完全对称；勾色弱辅助后壳计算 `filter` 为 `saturate(0.2) contrast(1.2)`，取消后回 `none`；打开分享 URL 进入预览时 localStorage 与打开前**完全一致**（未落盘），抽屉预览条可见，点「保存外观」后预览条关闭并持久化成功；「恢复默认」清除限宽等自定义键。
  - 入口 B（纯 HTML `sdk.js` + 最新构建 `pro.css` 内嵌 `compilePageLayout` 编译后的 S4 Schema）：真实计算样式 `headerPosition: sticky`、`footerDisplay: flex` / `justifyContent: flex-end`、卡片去边框色 `rgba(0,0,0,0)`、卡片间距 `margin-bottom: 20px`（`cardGutter: 'lg'`）、卡片标题分割线 `border-bottom: 1px`、两个页签文本与右下「保存配置」按钮均渲染，0 `pageerror`。
- **端到端验证中抓到并已修复的真实集成问题（3 个）**：
  1. `shareStyleUrl` 初版直接把 `AdminStyleConfig` 传给扁平 `ProPreferences` 序列化函数，导致 `brandColor` 等未入分享链接——已改为展开 `appearance` 拍平后序列化，并用单测与 E2E 锁定。
  2. `pro-admin` 的 `colorWeak` 初版读取 `props.schema.appearance`，而使用 `schemaUrl` 的壳（如 `/pro/demo`）`transformSchema` 注入的 `appearance` 在合并后的 `compiledApp.value.schema.appearance` 上——已改为与既有 `appAppearance` 同源读取合并结果。
  3. `cardHeaderBordered` 初版 CSS 选择器写了 `[data-slot="card-header"]`（普通 `panel` 真实头是 `data-vamis-panel-heading`）、限宽规则只匹配直接子元素漏了 `vamis-app__page-transition` 包装——均已按真实 DOM 修正并在纯 HTML SDK 计算样式与 1920 实机验图确认。

---

## 5. 明确不照搬清单

1. **CSS-in-JS 运行时**（`@ant-design/cssinjs`、hash className、`zeroRuntime` 配套抽取器）：与 Vamis「静态 CSS + CSS 变量 + 作用域」路线相悖。
2. **`@ant-design/colors` 色板算法与 antd 全量色值**：不引入依赖、不替换现有 `brandScaleVars`，避免全站色阶漂移。
3. **antd 组件名与实现**（`ProLayout` / `PageContainer` / `ProCard` / `SettingDrawer` React 组件）：Vamis 用 `pro-admin` + 原生 `page/panel/grid/tabs` + `pageChrome` + 原生偏好表单表达同构能力。
4. **`Settings` 全键名照搬**（`iconfontUrl`、`navTheme: 'realDark'`、`siderMenuType` 等）：图标走 Vamis `iconMap`/Font Awesome/chrome 图标体系；深色导航用 `asideDark`；菜单形态开关需先评估原生能力。
5. **数值一刀切**：`siderWidth 256`（Vamis 默认 `15rem = 240`，演示默认 220）、`paddingInline 40`、`gap-lg 20 → 24`、antd 断点表等，均不作为「对齐目标」强改现有标尺。
6. **Umi/React 专属机制**：`ConfigProvider` 上下文嵌套主题、`getDesignToken` 的 JS 运行时读取模型、`prefixCls`、`stylish` 回调；Vamis 用 `applyRuntimeAppearance` + `appearance.cssVars` + 纯数据字典替代。

---

## 附录 A：实测计算样式对照（2026-12-31，1440 视口）

| 指标 | Ant Design Pro（preview） | Vamis（`/pro/demo`） | 说明 |
|------|---------------------------|------------------------|------|
| 顶栏高 | **56px** | **56px**（`--app-header-height = calc(32px + 24px)`） | 已一致 |
| 侧栏宽 | 256px | 240px（`15rem`；演示抽屉默认 220） | 产品默认差异，**不需要对齐数值** |
| 内容区 padding | `32px 40px` | `pageChrome` 透明页头 + 卡片自身 padding（cxd 实测 `12px 20px`） | 建议 S1 token 化（SD-07） |
| 卡片圆角 | 8px（`borderRadiusLG`） | `var(--radius)`（cxd 默认 4px；antd 包 6px） | 各主题包自身标尺，不强改 |
| 卡片阴影 | `boxShadowTertiary`（轻） | `0 1px 2px rgb(0 0 0/.03), 0 2px 6px -2px rgb(0 0 0/.02)` | 已同类轻阴影 |
| 菜单选中态 | 底 `rgba(0,0,0,0.04)` + 文本 `rgba(0,0,0,0.95)`、高 40、圆角 6 | `menuStyle: 'solid'` 实底 `var(--primary)`（可切 `indicator` 3px 指示条） | 设计选择差异；`indicator` 已覆盖弱色选中风格 |
| 正文字号/颜色 | 14px / `rgba(0,0,0,0.88)` | 14px（`--fontSizeBase`） / `#151b26`（neutral 阶） | 已对齐 |
| 全局主题变量 | CSS-in-JS，`documentElement` 无 `--ant-color-primary` | CSS 变量原生（`--primary: #2468f2`、`--colors-brand-5` 等） | Vamis 的 CSS 变量路线更利于 Pro 级覆盖与多实例隔离 |

实测截图与 JSON 见 §0.2；竞品 SettingDrawer 全项文本：`Page style setting / Theme Color / Navigation Mode / SideMenu Type / Content Width(Fluid) / Fixed Header / Fixed Sidebar / Split Menus / Regional Settings(Header, Footer, Menu, Menu Header) / Other Settings(Weak Mode) / Copy Setting / 仅开发环境提示`。

## 附录 B：与既有文档的关系

- 功能/共性对标：`2026-12-29-vamis-pro-industry-commonality-design.md`（C1–C10，尤其 C5 偏好、C9 动效与进度条）。
- Pro 主规范：`2026-12-26-vamis-pro-design.md`（§8.1 作者入口 `createAdminApp`、扩展点纪律）。
- 全站样式标尺：`2026-11-15-vamis-style-standard.md`、`2026-10-21-vamis-theme-shadcn.md`、`.cursor/rules/style.mdc`。
- 本报告只补「Pro 样式设计规范」这一层，不修改上述文档的任何已验收结论。
