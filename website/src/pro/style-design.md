# Vamis Pro 样式设计规范

本篇定义 Vamis Pro（后台壳、登录壳、`pageChrome` 页面外壳与分块卡片）的**样式设计规范**：分层 token 模型、主题包与品牌色派生、深色/密度/圆角与中性色层级、壳布局尺寸与分块皮肤、断点/间距/动效标尺，以及覆盖优先级、作用域和组件级覆盖写法。它面向业务作者、宿主开发者与生成 Schema 的 AI：所有外观调整都应落在**公开 token 与白名单外观配置**上，而不是写宿主补丁 CSS。

在线体验：[返回全站示例](/pro/demo)（顶栏「样式设计」抽屉与「偏好设置」实时预览外观）· 配套阅读：[配置说明](/pro/configuration)（含 §9.3 统一运行时外观配置）· [权限管理与访问控制](/pro/access-control)。

## 1. 适用范围与四条硬原则

本规范适用于 `vamis-pro` 生成的普通 Schema 页面（`page` / `panel` / `grid` / `crud` / `form`）、`pro-admin` 运行时壳以及消费 `pageChrome` 的分块页面；单个业务组件内部的字段与属性契约归各自组件规范。

1. **只消费 token，不写死色值与字号**：颜色走 `--primary`、`--text-color`、`--background`、`--card`、`--border` 或 `--colors-*` 色阶；字号走 `--fontSize*`；圆角走 `--radius` / `--borderRadius*`；间距走 `--gap-*`。一个量只有一处定义，禁止 `var(--x, #fff)` 这种「第二份兜底色值」。
2. **样式归属分三层，不互相污染**：
   - 公共默认皮肤（按钮、输入、原生 page/panel 等）归 `@maxid-open/vamis-ui`（`styles.css` / `themes.css`），与 SDK `sdk.css` 同源；
   - Pro 模板外壳与分块皮肤（`.vamis-pro-page`、`.vamis-pro-crud`、`.vamis-pro-admin`、`.vamis-pro-toolbar`、登录壳）归 `packages/vamis-pro/styles.css`（SDK 预编译 `pro.css` 同源带出）；
   - 宿主（`playground/src/style.css`）只写演示控制条等**宿主自身业务类**，不写覆盖 CSS 硬掰组件或 Pro 模板内部 DOM。
3. **标尺与断点用 Vamis 自己的，不照搬竞品数值**：间距保持 `--gap-md: 16px` / `--gap-lg: 20px` / `--gap-xl: 24px`（不把 20 改成 24），断点保持 **768px 移动分界**与 **1024px 桌面壳折叠**；对标竞品时取语义和档位思路，不取它的数值表。
4. **输出仍是普通 Schema 积木**：`pro-admin` / `pageChrome` 只是模板与外壳生成器，产物是原生 `page`/`panel`/`crud`/`grid` 节点加 `vamis-pro-*` 外壳类，实例化后可继续逐块编辑、不锁死结构。

## 2. 分层 Token 模型（五层单向派生）

与 Ant Design Pro 的 Seed → Map → Alias 三层模型同构，但实现落在 Vamis 原生 **CSS 变量 + 主题包色阶**上（不使用运行时 CSS-in-JS）。自上而下分五层，上游变化向下游传导，下游禁止反向引用上游内部细节：

| 层标识 | 名称 | 职责与示例 |
| --- | --- | --- |
| `seed` | Seed 源种子 | 最少设计输入：`--radius`（来自主题包）、`appearance` 白名单字段（`theme`/`pack`、`dark`、`density`、`chromeRadius`、`brandColor`、`cssVars`） |
| `scale` | Scale 色阶与标尺 | `--colors-brand-1..10`、中性色阶与功能色阶；字号 `--fontSizeSm/Base/Lg/Xl`、字重 `--fontWeight*`、间距 `--gap-xs..xl`、圆角梯度 |
| `semantic` | Semantic 语义 token | 面向界面职责：`--primary`（→ `--colors-brand-5`）、`--primary-foreground`、`--text-color`、`--text-secondary`、`--background`、`--card`、`--border` |
| `shell` | Shell 壳布局 token | 壳结构尺寸与导航专用：`--app-header-height`、`--app-sidebar-width`、`--app-folded-width`、`--app-aside-dark-bg` |
| `component` | Component 部件 token | 部件级变量：`--panel-radius`、`--page-body-padding`、`--page-header-padding-x/y`、`--tabs-ink-duration` |

机器可读的权威清单由包根纯数据导出（`@maxid-open/vamis-pro`，纯 TS、零 DOM / Vue 依赖，可在纯 Node 环境调用）：

- `PRO_STYLE_TOKEN_LAYERS`：五层模型说明；
- `PRO_STYLE_TOKEN_GROUPS`：按用途分组的 token 条目（`name` / `layer` / `description` / `definedIn` / `controlledBy`），**不内嵌 hex 色值**，避免成为第二份色值真源；
- `listProStyleTokens(layer?)`：纯函数，按层过滤返回新数组（不改常量），不传参返回全部条目。

下面的 `ts` 代码块由仓库单测从 Markdown 原样提取执行，保证示例与真实导出同步：

```ts
import { listProStyleTokens, PRO_STYLE_TOKEN_GROUPS, PRO_STYLE_APPEARANCE_PRESETS } from '@maxid-open/vamis-pro'
import { normalizeRuntimeAppearance, runtimeAppearanceCssVars, type RuntimeAppearanceConfig } from '@maxid-open/vamis-core'

export function listProStyleExamples() {
  const semantic = listProStyleTokens('semantic')
  const all = listProStyleTokens()
  const preset = PRO_STYLE_APPEARANCE_PRESETS.find((p) => p.id === 'antd-light-comfortable')!
  const localAppearance: RuntimeAppearanceConfig = {
    pack: 'green',
    dark: false,
    density: 'comfortable',
    chromeRadius: 'round',
    brandColor: '#2468f2',
    cssVars: { '--panel-radius': '10px' },
  }
  return {
    groupIds: PRO_STYLE_TOKEN_GROUPS.map((g) => g.id),
    groupCount: PRO_STYLE_TOKEN_GROUPS.length,
    totalCount: all.length,
    semanticCount: semantic.length,
    primaryDefinedIn: semantic.find((e) => e.name === '--primary')?.definedIn,
    presetPack: normalizeRuntimeAppearance(preset.appearance).pack,
    localCssVars: runtimeAppearanceCssVars(localAppearance),
  }
}
```

## 3. 常用 token 字典（按用途速查）

完整清单以 `listProStyleTokens()` 输出为准。下表是作者最常覆盖的变量（括号内为层归属）：

| 用途分组 | 代表 token（层） | 典型覆盖方式 |
| --- | --- | --- |
| 品牌色与色阶 | `--colors-brand-5`（scale）、`--primary`（semantic）、`--primary-hover`、`--primary-active`、`--link-color`、`--ring` | `appearance.brandColor` 派生整组色阶，无需逐个覆盖；特殊场景用 `appearance.cssVars` |
| 中性色与表面 | `--text-color`、`--text-secondary`、`--text-tertiary`、`--text-muted`、`--background`、`--card`、`--popover`、`--border` | 深浅色与主题包自动切换；一般不改写 hex |
| 功能状态色 | `--success`、`--warning`、`--destructive`、`--info` | 保持状态色语义稳定，不建议为品牌调性改写成功/错误色 |
| 字阶字重 | `--fontFamilyBase`、`--fontSizeSm`、`--fontSizeBase`、`--fontSizeLg`、`--fontSizeXl`、`--lineHeightBase` | 保持 14px 主字号体系，字阶在 12/14/16/18 中挑选（一套页内 3–5 档） |
| 圆角与间距 | `--radius`（seed）、`--borderRadiusSm`、`--borderRadiusLg`、`--gap-md`、`--gap-lg`、`--gap-xl`、`--form-group-gutter` | `chromeRadius` 切壳圆角；局部卡片圆角用 `appearance.cssVars` 覆盖 `--panel-radius` |
| 壳布局尺寸 | `--app-header-height`、`--app-sidebar-width`、`--app-folded-width`（shell） | `AdminStyleConfig.headerHeight`（48–96）与 `sidebarWidth`（160–480），自动派生内联变量 |
| 页面与分块卡片 | `--page-main-bg`、`--page-body-padding`、`--page-radius`、`--panel-radius`、`--panel-margin-bottom`、`--panel-shadow`、`--pro-page-gutter`（S4，默认 16px）、`--pro-page-canvas-padding`（S1，壳画布内边距） | 首选 `pageChrome` 三档；分块间距用 `cardGutter`；局部微调卡片圆角用 `--panel-radius` |
| 动效反馈 | `--animation-duration`（0.2s）、`--pro-motion-duration-fast/mid/slow`（S4：0.1s/0.2s/0.3s）、`--pro-motion-ease`（S4）、`--tabs-ink-duration`、`--tabs-ink-ease` | 保持快节奏；关闭壳动效用 `motion: false`（见 §7） |

## 4. 主题包、品牌色与命名预设主题

### 4.1 六个内置主题包

主题包由 `data-theme` 属性切换，合法值以 core 的 `THEME_PACKS`（`['cxd', 'antd', 'ang', 'green', 'amber', 'gold']`）为准。下表色值仅作阅读对照，真源在 `packages/vamis-ui/src/themes.css`：

| 主题包 `theme` / `pack` | 品牌主色 `--colors-brand-5` | 基础圆角 `--radius` | 风格定位 |
| --- | --- | --- | --- |
| `cxd`（默认，云舍） | `#2468f2` | `4px` | Vamis 默认企业风格（Amis cxd 语义基线转写） |
| `antd`（仿 AntD） | `#1677ff` | `6px` | 对标 Ant Design 的视觉密度与圆角习惯 |
| `ang` | `#7266ba` | `2px` | 方角商务、紫色品牌 |
| `green` | `#007617` | 主题包定义 | 翠绿品牌包 |
| `amber` | `#9b4500` | 主题包定义 | 琥珀暖色品牌包 |
| `gold` | `#8f6a00` | 主题包定义 | 金色沉稳品牌包 |

注意 `theme` 字段的两义区分：在 `RuntimeAppearanceConfig` 中，若 `theme` 命中内置主题包名（如 `'green'`）会自动识别为 `pack`；只有非主题包名的字符串才按 `registerTheme` 注册的**自定义 token 包名**解析。显式写 `pack`（局部作用域）或 `theme`（`AdminAppearance` 与 `ProPreferences` 字段）都可以，但 `AdminAppearance.theme` 只接受上述六个主题包名。

### 4.2 自定义品牌色派生规则

设置 `appearance.brandColor`（6 位 hex，如 `'#2468f2'`）时，core 的 `brandScaleVars(color, dark)` 自动派生 `--colors-brand-1` 至 `--colors-brand-10`：

- 以品牌色为 **brand-5** 原色，向两端做线性插值；暗色下自动反转色阶方向（低阶变深、高阶变浅），保证浅底强调语义在深色下成立。
- 语义 token `--primary` 等别名引用 `--colors-brand-5`，因此整条品牌链（按钮实底、选中态、链接、进度条）随品牌色一起换。
- 取消自定义品牌色（不写 `brandColor`）即回退当前主题包的 `--colors-brand-5`。
- 品牌徽章（如 Logo 色块上的白字/深墨字）按底色对比度自动取字色（参考 `brandMarkColor` 做法：白色与 `#182230` 深墨对比谁高用谁），保证高明度自定义品牌色下徽章文字仍清晰。
- **品牌色对比度预检（`checkBrandColorContrast`）**：包根纯函数 `checkBrandColorContrast(color, { surface?, minRatio? })` 计算品牌色与参考背景（`surface` 默认 `#ffffff`，深色环境由调用方传实际卡片底色）的 WCAG 对比度，以及品牌色实底上自动取色（白或深墨）的字色对比度，返回 `level: 'good' | 'warning' | 'invalid'` 与中文 `message`。它是**非阻断提示**：不会拒绝应用品牌色；演示站「样式设计」抽屉已内置该提示。

### 4.3 命名预设主题组合

一个「预设主题」在 Vamis 里就是一组纯数据外观参数（`pack`/`theme` + `dark` + `density` + `chromeRadius`），可以任意组合而不需要算法引擎。包根 `PRO_STYLE_APPEARANCE_PRESETS` 预置了 6 个可直接引用的组合（如 `cxd-light-compact`、`cxd-dark-compact`、`antd-light-compact`、`antd-light-comfortable`、`green-light-comfortable`、`amber-dark-comfortable`），其 `appearance.theme` 同时兼容 `AdminAppearance` 与 `normalizeRuntimeAppearance`（自动映射为 `pack`）。业务可在此基础上加 `brandColor` 扩展自己的品牌预设，存放在宿主纯数据配置中。

## 5. 深色、密度、圆角与中性色层级

- **深色 `dark`**：`dark: true` 切换 `.dark` 类（局部作用域下只加到当前实例根节点，浮层也挂到本实例内，保证下拉/弹窗同样拿到深色 token）。
- **密度 `density`**：`'compact'`（紧凑，后台表格与表单默认）或 `'comfortable'`（舒适，行高与控件高度放大），落到 `data-density` 属性，由组件 token 消费。
- **壳圆角 `chromeRadius`**：`'default'` 或 `'round'`；`round` 落到 `data-vamis-radius="round"`，面板、页面等容器圆角升级到 `--borderRadiusLg`，普通控件仍走自身圆角标尺。
- **中性色四档文本与三层表面**（替换硬编码灰色的唯一推荐方式）：
  - 标题与一级正文 `--text-color`（中性色阶 text-2）；表单标签、菜单默认字色、副标题 `--text-secondary`（text-4）；补充说明 `--text-tertiary`（text-5）；占位/禁用 `--text-muted`（text-6）。
  - 页面画布 `--background`（fill-10）、卡片与面板 `--card`（fill-11）、浮层 `--popover`（= `--card`）；边框统一 `--border`（line-8）。
  - 原则：用色克制——颜色服务于信息层级、操作引导与状态反馈，不为了装饰大面积铺品牌色。

## 6. 壳外观配置（`AdminStyleConfig`）与 `pageChrome` 页面外壳

`createAdminApp(config)`、`AdminStyleConfig` 与 `pro-admin` Schema 支持的壳外观字段（包含 S1/S2 已落地扩展）：

| 字段 | 取值 | 默认值 / 说明 |
| --- | --- | --- |
| `layout` | `'side' \| 'top' \| 'mix'` | 菜单模式；缺省 side |
| `brandPlacement` | `'header' \| 'aside'` | 品牌区落点（顶栏或侧栏），默认顶栏 |
| `breadcrumbPlacement` | `'main' \| 'header'` | 面包屑在内容区或顶栏（顶栏时折叠钮一并移到顶栏） |
| `asideDark` | `boolean` | 侧栏单独深色，**不切换整页深色**（区别于整页 `dark`） |
| `sidebarWidth` | 整数 160–480 | 展开侧栏宽度 px，派生 `--app-sidebar-width` |
| `headerHeight` | 整数 48–96 | 顶栏高度 px，派生 `--app-header-height`（默认标尺计算为 56px） |
| `sidebarFolded` | `boolean` | 初始折叠侧栏（折叠宽度由 `--app-folded-width` 控制） |
| `contentWidth`（S1） | `'fluid' \| 'fixed'` | 内容区宽度模式：`fluid`（默认自适应）或 `fixed`（居中限宽；限宽作用在主滚动容器内的块级内容上，滚动条仍贴右缘） |
| `contentMaxWidth`（S1） | 整数 960–1920 | `contentWidth: 'fixed'` 时的最大像素宽度，缺省 **1200**（内联 `--pro-content-max-width`） |
| `showHeader`（S1） | `boolean` | 是否显示应用顶栏（默认 true） |
| `showMenu`（S1） | `boolean` | 是否显示侧栏/导航菜单（默认 true；隐藏时自动隐藏移动端菜单抽屉入口并切为单列） |
| `menuHeader`（S1） | `boolean` | 是否显示顶栏/侧栏菜单头中的品牌 Logo 与系统名（默认 true） |
| `fixedHeader`（S1） | `boolean` | 壳顶栏吸顶（`position: sticky`，默认 false） |
| `showFooter` / `showAsideFooter` | `boolean` | 是否挂载应用页脚槽 / 侧栏下部功能区（默认 false） |
| `pageChrome` | `'blocks' \| 'flat' \| false` | 默认页面外壳模板（见下表），缺省 `'blocks'` |
| `appearance` | `{ theme, dark, density, chromeRadius, brandColor, colorWeak, grayMode }` | `AdminAppearance` 白名单；后两者（S2）为色弱辅助（`saturate(0.2) contrast(1.2)`）与灰色模式（`grayscale(1)`），作用于 `pro-admin` 壳根节点并自动把壳内浮层挂到局部 portal 避免定位异常 |
| `menuStyle` | `'solid' \| 'indicator'` | 菜单选中样式：实底主色（`solid`，默认）或左侧 3px 主色指示条 + 弱底（`indicator`） |
| `motion` | `boolean` 或壳动效配置 | 壳动效开关（含菜单折叠/展开过渡），并受系统 `prefers-reduced-motion` 约束降级 |
| `progressBar` | `boolean` 或高度配置 | 顶部页面加载进度条（默认高度 2px，颜色取 `--primary`，范围 1–4px） |

> 偏好抽屉同步：开启 `pro-admin` 的 `preferences` 后，上述 `layout`/`showHeader`/`contentWidth` 等壳布局键及 `colorWeak`/`grayMode` 也已加入内置偏好表单。按 C5 白名单持久化约定，**须把对应键列入 `preferences.persistKeys`** 才会写入本地存储（也可通过 `preferences.defaults` 设置出厂默认）；未列入 `persistKeys` 的表单键不入库。

`pageChrome` 三档对照（产物全是原生 `page` / `crud` + `vamis-pro-*` 类）：

| `pageChrome` | 视觉与结构 | 适用场景 |
| --- | --- | --- |
| `'blocks'`（默认） | 浅灰画布（`--background`）+ 透明页头（无白底框、无下分割线）+ 独立白卡分块（`.vamis-pro-page` 下的 `panel` 卡片：`--panel-radius`、`1px var(--border)` 轻边框、轻阴影；卡片间距 16px）+ CRUD 筛选卡与表格卡分离 + 同行卡片等高拉伸 | 工作台、驾驶舱、标准 CRUD 列表、分块表单 |
| `'flat'` | 连续白纸页外壳（`--page-main-bg`），保留原生 `page` 页头白底、圆角与标题下分割线和 body 内边距（`--page-header-padding-*`、`--page-body-padding`），归入壳的灰画布留白 | 传统整页表单、详情档案页 |
| `false` | 不注入 `vamis-pro-page` / `vamis-pro-crud` 外壳类，输出 100% 纯原生类结构 | 完全自定义原生布局、嵌入第三方容器 |

自定义积木区块想纳入统一分块体系时，可直接用原生 `panel` 或包级工具 `createProBlockCard(body, title?)`（生成原生 `panel` 节点）和 `vamis-pro-toolbar` 原语，无需再写卡片 CSS。

### 6.1 页面级修饰白名单（`compilePageLayout` / `pro-page`）

在 `compilePageLayout` 配置（`PageLayoutConfig`）或 `pro-page` Schema 上，除 `pageChrome` 外还可声明以下**已落地**页面修饰项（`layout: 'profile' | 'result' | 'exception'` 不支持以下修饰键）：

| 字段 | 取值 | 编译产物与说明 |
| --- | --- | --- |
| `tabs` | `[{ title, body }]`（非空数组） | 仅 `layout: 'page'`（或省略 `layout`）支持，把主体编译为原生 `tabs` 节点；**与 `body` 互斥**（同传报错），其他 layout 传 `tabs` 抛 `UNSUPPORTED_PATTERN` |
| `fixedHeader` | `boolean` | 为 true 时给页面加 `vamis-pro-page--fixed-header`，页头在滚动容器内 `position: sticky` 吸顶 |
| `footer` | Slot（Schema 或数组） | 编译进 `body` 末尾的 `vamis-pro-page-footer` 容器（flex 右排），适合放保存/取消等页脚操作 |
| `cardVariant` | `'outlined' \| 'borderless'` | `borderless` 给分块卡片去边框色（保留 1px 占位与轻阴影，不引起布局抖动） |
| `cardGutter` | `'md' \| 'lg' \| 'xl'` | 设置 `--pro-page-gutter` 为 16 / 20 / 24px，统一卡片与页头间距 |
| `cardHeaderBordered` | `boolean` | 为 true 时分块卡片标题栏下方显示 `1px var(--border)` 分割线 |
| `cardHoverable` | `boolean` | 为 true 时卡片 hover 阴影浮起，过渡时长消费 `--pro-motion-duration-mid` 与 `--pro-motion-ease` |

当 `pageChrome: false`（纯原生不加 Pro 外壳类）时，不注入 `vamis-pro-page` 及 `vamis-pro-page--*` 修饰类。卡片自身的 `size: 'small'` 请直接写在原生 `panel` 节点上，不额外造包装组件。

```ts
import { createAdminApp, compilePageLayout, checkBrandColorContrast } from '@maxid-open/vamis-pro'

export function buildProStyleConfigExamples() {
  const shell = createAdminApp({
    brandName: '样式演示',
    pages: [{ label: '概览', url: '/overview', schema: { type: 'page', body: 'hi' } }],
    layout: 'mix',
    contentWidth: 'fixed',
    contentMaxWidth: 1280,
    fixedHeader: true,
    appearance: { theme: 'antd', dark: false, chromeRadius: 'round', grayMode: false },
  })
  const page = compilePageLayout({
    title: '带页签与工具条的详情页',
    layout: 'page',
    tabs: [
      { title: '概览', body: { type: 'tpl', tpl: '概览内容' } },
      { title: '日志', body: { type: 'tpl', tpl: '日志内容' } },
    ],
    fixedHeader: true,
    cardVariant: 'borderless',
    cardGutter: 'lg',
    cardHeaderBordered: true,
    cardHoverable: true,
    footer: [{ type: 'button', label: '保存' }],
  })
  const contrast = checkBrandColorContrast('#ffff00')
  return {
    shellContentWidth: shell.contentWidth,
    shellContentMaxWidth: shell.contentMaxWidth,
    shellFixedHeader: shell.fixedHeader,
    pageClassName: page.className,
    pageBodyFirstType: (page.body as Array<Record<string, unknown>>)[0]?.type,
    pageFooterClass: (page.body as Array<Record<string, unknown>>).map((n) => n.className).find(Boolean),
    contrastLevel: contrast.level,
    contrastOnBrandText: contrast.onBrandText,
  }
}
```

## 7. 断点、间距与动效标尺

- **断点**：移动端辅助样式用 Vamis `m` 变体（`max-width: 767px`），PC 变体 `pc`（`min-width: 768px`）；后台壳折叠抽屉断点为 **1024px**。新增 Pro 响应式配置只引用这两个断点，不引入竞品 480 / 576 / 992 / 1600 断点表。
- **间距选档**：图标与紧凑内联用 `--gap-xs`(4) / `--gap-sm`(8)，卡片/表单项内块间距用 `--gap-base`(12)，分块网格 gutter 与卡片间距优先 `--gap-md`(16)（对应 `--pro-page-gutter` 默认档）或 `--gap-xl`(24)（对应 `cardGutter: 'xl'`），宽留白用 `--gap-xl`(24)。保持 Vamis `--gap-lg`(20) 既有定义不动。
- **等宽数字（S2）**：Pro 分块页与 CRUD 的表格单元格（`table td`）默认带 `font-variant-numeric: tabular-nums`；指标卡数值等非表格数字节点可加包级工具类 `className: 'vamis-pro-numeric'` 获得同样的等宽对齐效果。
- **动效**：交互反馈走 `--animation-duration`(0.2s) / `--pro-motion-duration-mid`(0.2s) 量级，快反馈用 `--pro-motion-duration-fast`(0.1s)、面板级过渡用 `--pro-motion-duration-slow`(0.3s)，缓动统一 `--pro-motion-ease`；壳菜单折叠动效默认 `--pro-motion-duration`（默认 280ms，**保持原默认不变**），开启 `motion: false` 时关闭壳动效；所有新动效必须支持 `prefers-reduced-motion` 降级且只用 transform/opacity/尺寸变量过渡，不引第三方进度条库。

## 8. 覆盖优先级、作用域与组件级覆盖写法

### 8.1 优先级顺序（从高到低）

1. **动态增量 `setAppearance(partial)`**：通过组件 ref、`env.updateAppearance(partial)` 或 Schema 按钮 `actionType: 'setAppearance'` 提交的最新增量（`cssVars` 按键合并，`cssVars` 中值为空字符串或 undefined 的键会被删除）。
2. **组件 `appearance` prop**：传给 `<VamisRoot :appearance="...">` 的配置。
3. **根节点 `schema.appearance`**：写在根 Schema 节点上的外观字段（`schema.appearance` 仅在局部作用域参与 `localAppearance`；全局根 `app.viewport` 的外观走 `appAppearance`）。
4. **同一外观内部的 CSS 变量覆盖顺序**：`appearance.cssVars`（经 `resolveCssVars` 解析别名）> `brandColor` 派生色阶（`brandScaleVars`）> `theme` 自定义 token 包（`themeTokens`）> 主题包 `themes.css` 默认值。

### 8.2 全局作用域 vs 局部作用域

- **全局作用域（默认）**：适合整站只有一个主应用的部署。`app.viewport: true` 的根 `app` 或 `pro-admin`（非局部）会同步 `document.documentElement` 的 `data-theme` / `data-accent` / `.dark` / `data-density` 与品牌色内联变量，确保传送到 `body` 的全局浮层也拿到主题；卸载时会精确还原。
- **局部作用域（推荐用于嵌入、多实例同页与组件预览）**：给 `<VamisRoot appearance-scope="local" :appearance="...">` 或在局部 `env` 下写根节点 `appearance` 时，主题属性、`.dark`、`data-density`、`data-vamis-radius` 和 CSS 变量只写到当前实例根元素（`pro-admin` 局部模式写到其局部包裹层并返回精确 undo），**不碰 `document.documentElement`**，多个实例同页互不串扰。

### 8.3 组件级覆盖（`appearance.cssVars`）

需要改局部卡片圆角、表格字号等部件 token 时，在局部外观的 `cssVars` 里写 `--` 开头的变量名即可，只影响该作用域子树：

```json
{
  "type": "page",
  "appearance": {
    "pack": "antd",
    "chromeRadius": "round",
    "cssVars": {
      "--panel-radius": "10px",
      "--page-body-padding": "16px"
    }
  },
  "body": [
    { "type": "panel", "title": "局部圆角面板", "body": { "type": "tpl", "tpl": "内容" } }
  ]
}
```

> 注意：根节点 `appearance` 生效需根渲染实例处于局部作用域（宿主给 `<VamisRoot appearance-scope="local">` 或运行时 `env.appearanceScope === 'local'`），见 `configuration.md` §9.3。动态切换按钮直接写 `actionType: 'setAppearance'` + `args`（例如 `args: { dark: true }` 或 `args: { cssVars: { '--panel-radius': '12px' } }`）。

对于 `pro-admin` 壳本身，推荐通过 `preferences`（如 `preferences: { defaults: { theme: 'antd', dark: false, density: 'compact', chromeRadius: 'round', brandColor: '#2468f2' }, persistKeys: [...] }`）或开启 `preferences: true` 后使用内置「偏好设置」表单让用户自行切换并持久化；持久化走 `pickPersistablePreferences` 白名单（自动剔除函数与 `token`/`password`/`secret` 敏感键）。

### 8.4 外观 URL 分享白名单与样式设计抽屉（S3）

- 纯函数 `serializeProStyleUrlParams(flatPrefs)` 与 `parseProStyleUrlParams(query)`（包根导出）只序列化/解析 `PRO_STYLE_URL_PARAM_KEYS` 白名单键（`theme`/`dark`/`density`/`chromeRadius`/`brandColor`/`colorWeak`/`grayMode`/`layout`/`brandPlacement`/`breadcrumbPlacement`/`asideDark`/`sidebarFolded`/`sidebarWidth`/`headerHeight`/`contentWidth`/`contentMaxWidth`/`showHeader`/`showMenu`/`menuHeader`/`fixedHeader`）。注意这两个纯函数接收的是**扁平 `ProPreferences`**（`brandColor` 等外观键在顶层）；若来源是 `AdminStyleConfig`，先把 `appearance` 展开到顶层再传入（演示站 `shareStyleUrl()` 已封装好这一步）。非法值与非白名单键解析时一律忽略，序列化时一律不输出。
- 演示站 `/pro/demo`「样式设计」抽屉已具备：预设品牌色板（色值来自 `THEME_BRAND_COLOR` 真源）、品牌色对比度提示、`contentWidth`/`showHeader`/`showMenu`/`fixedHeader`/`colorWeak`/`grayMode` 快捷控件，以及「复制配置」「复制分享链接」「恢复默认」。带 URL 外观参数打开演示站时会进入**预览态**（内存即时生效、不写本地存储），抽屉顶部出现「保存外观」（持久化）与「放弃预览」（回滚到已存外观）两个按钮，不会静默覆盖用户已保存的偏好。

## 9. 样式归属与验收门禁

新增或修改 Pro 样式必须通过以下既有纪律与自动化守卫：

1. **样式源码归属**（`pro-style-source.test.ts`）：Pro 壳样式只写 `packages/vamis-pro/styles.css`，不带业务演示类、不污染 `vamis-ui/styles.css` 与基础 `sdk.css`；渲染器组件内不写 `<style>` 块。
2. **标尺与包边界守卫**（`style-system.test.ts`、`package-boundary.test.ts`）：选择器不写裸 hex 色与裸 px 字号（消费 `var()` token）；`vamis-pro` 包根纯模块不引用 `vue` 或 core 运行时值。
3. **token 字典与文档防漂移守卫**：`packages/vamis-pro/__tests__/style-tokens.test.ts` 校验字典每个 token 都在 CSS 真源文件中显式定义、无重复、深冻结纯 JSON，且预设主题与 `normalizeRuntimeAppearance` 归一结果一致；`pro-guide-sidebar-ui.test.ts` 与 `pro-guide-code-blocks.test.ts` 校验本页侧栏挂载与 ts 代码块实跑。
4. **视觉与体积门禁**：涉及可见样式或演示默认值变更时，`pnpm typecheck` 必须为 0，`pnpm build` 后 `preview:size` 不超预算，并在 Chromium 下以 **1440 桌面 + 375 移动、浅色 + 深色**截图目检无破版、无横向溢出、`pageerror` 为 0。

## 10. 明确不照搬的竞品做法

- 不引入运行时 CSS-in-JS、`hash className`、`zeroRuntime` 抽取器与 React 上下文嵌套主题；
- 不引入竞品色板算法包替换现有 `brandScaleVars`（避免全站色阶漂移），不硬编码竞品完整色板 hex；
- 不照搬 ProLayout / PageContainer / ProCard 组件实现（用 `pro-admin` + `pageChrome` + 原生 `panel`/`grid`/`page` 表达）；
- 不把竞品 `siderWidth 256`、内容左右 `padding 40` 或断点表当成强改 Vamis 标尺的目标。

完整竞品规范来源、实测对照与后续待授权改进批次（S1–S4）见仓库分析报告：`docs/superpowers/specs/2026-12-31-vamis-pro-antd-pro-style-design-analysis.md`。

继续阅读：[配置说明](/pro/configuration) · [权限管理与访问控制](/pro/access-control) · [全站示例](/pro/demo) · [返回 Pro 宣传页](/pro)
