/**
 * Pro 样式设计规范：机器可读分层 token 字典与外观预设纯数据。
 *
 * 定位（S0 纯数据层，不含任何运行时渲染/DOM 依赖）：
 * - 供文档站《Vamis Pro 样式设计规范》、AI 作者与守卫测试共同消费，避免 token 名称在文档与代码间漂移。
 * - 只收录在 `@maxid-open/vamis-ui`（`styles.css` / `themes.css`）或本包 `styles.css` 中有显式定义的 CSS 变量；
 *   不复制任何 hex 色值（主题色与中性色统一引用 `--colors-*` 色阶真源，测试会核对 CSS 中确实存在该变量定义）。
 * - 本文件零运行时 import、不引 vue / DOM，可在纯 Node 环境直接 import。
 */

export type ProStyleTokenLayer = 'seed' | 'scale' | 'semantic' | 'shell' | 'component'

export interface ProStyleTokenLayerInfo {
  id: ProStyleTokenLayer
  title: string
  description: string
}

export interface ProStyleTokenEntry {
  /** CSS 变量名（不含 var() 包装，如 `--primary`）。 */
  name: string
  layer: ProStyleTokenLayer
  /** 该 token 的设计语义（不绑定具体 hex 数值）。 */
  description: string
  /** 主要定义文件（相对仓库根路径）。 */
  definedIn: string
  /** 控制它的上层外观配置字段（`appearance.*` / `AdminStyleConfig.*`）；无专门配置项时说明主题包自动切换。 */
  controlledBy: string
}

export interface ProStyleTokenGroup {
  id: string
  title: string
  entries: readonly ProStyleTokenEntry[]
}

export interface ProStyleAppearancePreset {
  id: string
  label: string
  /** 与 `AdminAppearance` 及 `RuntimeAppearanceConfig`（`theme` 主题包名自动映射为 `pack`）双向兼容。 */
  appearance: {
    theme: 'cxd' | 'antd' | 'ang' | 'green' | 'amber' | 'gold'
    dark: boolean
    density: 'compact' | 'comfortable'
    chromeRadius: 'default' | 'round'
    brandColor?: string
  }
}

const UI_STYLES = 'packages/vamis-ui/src/styles.css'
const UI_THEMES = 'packages/vamis-ui/src/themes.css'
const PRO_STYLES = 'packages/vamis-pro/styles.css'

/** 五层 token 派生模型（与全站样式规范的「一个量只有一处定义」一致）。 */
export const PRO_STYLE_TOKEN_LAYERS: readonly ProStyleTokenLayerInfo[] = deepFreeze([
  {
    id: 'seed',
    title: 'Seed 源种子',
    description: '最少的设计输入（主题包、品牌色、深色、密度、圆角、外观 cssVars）；修改它会级联派生下游 token。',
  },
  {
    id: 'scale',
    title: 'Scale 色阶与标尺',
    description: '按规则展开的梯度色阶（`--colors-*`）与几何标尺（字号、字重、间距、圆角梯度），业务组件与皮肤只引用标尺，不写字面量。',
  },
  {
    id: 'semantic',
    title: 'Semantic 语义 token',
    description: '面向界面职责的别名（`--primary`、`--text-color`、`--background`、`--border` 等），主题包与深浅色通过这层整体换肤。',
  },
  {
    id: 'shell',
    title: 'Shell 壳布局 token',
    description: '后台壳结构尺寸与侧栏/顶栏专用变量（`--app-header-height`、`--app-sidebar-width` 等），由 `AdminStyleConfig` 或壳模式驱动。',
  },
  {
    id: 'component',
    title: 'Component 组件与分块 token',
    description: '页面、卡片、表单、标签页等部件级变量（`--panel-radius`、`--page-body-padding` 等），可在局部 `appearance.cssVars` 中按需覆盖。',
  },
])

/** 分层 token 字典（按用途分组；层归属见每项 `layer` 字段）。 */
export const PRO_STYLE_TOKEN_GROUPS: readonly ProStyleTokenGroup[] = deepFreeze([
  {
    id: 'brand-color',
    title: '品牌色与色阶',
    entries: [
      { name: '--colors-brand-1', layer: 'scale', description: '品牌色浅阶（悬浮底、弱强调底）；暗色下由品牌派生自动反转方向。', definedIn: UI_THEMES, controlledBy: 'appearance.brandColor（brandScaleVars）或 appearance.theme / pack' },
      { name: '--colors-brand-5', layer: 'scale', description: '品牌主色原色阶（5 阶，主题包默认主色落点）。', definedIn: UI_THEMES, controlledBy: 'appearance.brandColor（覆盖为品牌原色）或主题包 brand-5' },
      { name: '--colors-brand-10', layer: 'scale', description: '品牌深阶（浅色下弱强调底色 `--accent` 来源）。', definedIn: UI_THEMES, controlledBy: 'appearance.brandColor 或主题包自动派生' },
      { name: '--primary', layer: 'semantic', description: '主品牌色（按钮实底、选中强调、进度条、链接强调）。', definedIn: UI_STYLES, controlledBy: 'appearance.brandColor / appearance.theme / pack；cssVars 显式覆盖' },
      { name: '--primary-foreground', layer: 'semantic', description: '主色实底上的前景字色。', definedIn: UI_STYLES, controlledBy: '主题包自动切换；appearance.cssVars 覆盖' },
      { name: '--primary-hover', layer: 'semantic', description: '主色悬浮态。', definedIn: UI_STYLES, controlledBy: '主题包自动切换' },
      { name: '--primary-active', layer: 'semantic', description: '主色按下激活态。', definedIn: UI_STYLES, controlledBy: '主题包自动切换' },
      { name: '--ring', layer: 'semantic', description: '输入控件聚焦描边色。', definedIn: UI_STYLES, controlledBy: '主题包自动切换；appearance.cssVars 覆盖' },
      { name: '--link-color', layer: 'semantic', description: '链接默认色（跟随 `--primary`）。', definedIn: UI_STYLES, controlledBy: 'appearance.brandColor / 主题包；cssVars 覆盖' },
      { name: '--accent', layer: 'semantic', description: '弱强调底色（浅色徽标、选中弱底等）。', definedIn: UI_STYLES, controlledBy: '主题包色阶自动切换' },
    ],
  },
  {
    id: 'neutral-surface',
    title: '中性色、文本与背景边框',
    entries: [
      { name: '--text-color', layer: 'semantic', description: '一级正文与标题色（正文最高可读层级）。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--text-secondary', layer: 'semantic', description: '二级文本色（表单标签、菜单默认字色、页头副标题）。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--text-tertiary', layer: 'semantic', description: '三级辅助说明文本色。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--text-muted', layer: 'semantic', description: '弱文本色（占位提示、禁用文本）。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--icon-color', layer: 'semantic', description: '弱操作图标默认色。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--background', layer: 'semantic', description: '页面/壳画布底色（分块工作台浅灰底来源）。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--card', layer: 'semantic', description: '卡片与面板容器底色（白卡）。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--popover', layer: 'semantic', description: '浮层容器底色（与 `--card` 同源）。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
      { name: '--border', layer: 'semantic', description: '通用边框与分割线色（卡片边框、输入框描边）。', definedIn: UI_STYLES, controlledBy: '深浅色与主题包自动切换' },
    ],
  },
  {
    id: 'status-color',
    title: '功能状态色（克制使用）',
    entries: [
      { name: '--success', layer: 'semantic', description: '成功状态色（Badge、Result、进度等）。', definedIn: UI_STYLES, controlledBy: '主题包功能色阶自动切换，不建议业务改色' },
      { name: '--warning', layer: 'semantic', description: '警告状态色。', definedIn: UI_STYLES, controlledBy: '主题包功能色阶自动切换' },
      { name: '--destructive', layer: 'semantic', description: '危险/失败状态色。', definedIn: UI_STYLES, controlledBy: '主题包功能色阶自动切换' },
      { name: '--info', layer: 'semantic', description: '信息提示状态色。', definedIn: UI_STYLES, controlledBy: '主题包功能色阶自动切换' },
    ],
  },
  {
    id: 'typography',
    title: '字体、字阶与字重',
    entries: [
      { name: '--fontFamilyBase', layer: 'semantic', description: '基础界面字族（系统字体栈）。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars 覆盖' },
      { name: '--fontFamilyMonospace', layer: 'semantic', description: '等宽代码字体栈（编码、数值代码字段、Schema 查看器）。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars 覆盖' },
      { name: '--fontSizeBase', layer: 'scale', description: '基础主字号标尺（14px，对应 Ant Design 主字号）。', definedIn: UI_STYLES, controlledBy: '标尺 token 统一维护；局部 cssVars 覆盖' },
      { name: '--fontSizeSm', layer: 'scale', description: '小字号标尺（12px，说明文字、紧凑表格）。', definedIn: UI_STYLES, controlledBy: '标尺 token' },
      { name: '--fontSizeLg', layer: 'scale', description: '大字号标尺（16px，卡片标题等）。', definedIn: UI_STYLES, controlledBy: '标尺 token' },
      { name: '--fontSizeXl', layer: 'scale', description: '超大字号标尺（18px，页头标题）。', definedIn: UI_STYLES, controlledBy: '标尺 token' },
      { name: '--fontWeightNormal', layer: 'scale', description: '常规字重（400）。', definedIn: UI_STYLES, controlledBy: '标尺 token' },
      { name: '--fontWeightBold', layer: 'scale', description: '加粗字重（700，Vamis 标尺档）。', definedIn: UI_STYLES, controlledBy: '标尺 token' },
      { name: '--lineHeightBase', layer: 'scale', description: '基础行高标尺（1.5）。', definedIn: UI_STYLES, controlledBy: '标尺 token' },
    ],
  },
  {
    id: 'shape-spacing',
    title: '圆角与间距标尺',
    entries: [
      { name: '--radius', layer: 'seed', description: '主题包基础圆角（cxd 4px、antd 6px、ang 2px）。', definedIn: UI_STYLES, controlledBy: 'appearance.theme / pack；appearance.chromeRadius = round 时配合壳圆角规则' },
      { name: '--borderRadiusSm', layer: 'scale', description: '小号圆角标尺（输入框、小按钮）。', definedIn: UI_STYLES, controlledBy: '主题包 --radius 自动派生' },
      { name: '--borderRadiusLg', layer: 'scale', description: '大号圆角标尺（`chromeRadius: round` 时面板与页面圆角升级到此档）。', definedIn: UI_STYLES, controlledBy: 'appearance.chromeRadius' },
      { name: '--borderRadiusFull', layer: 'scale', description: '胶囊全圆角。', definedIn: UI_STYLES, controlledBy: '标尺常量' },
      { name: '--gap-xs', layer: 'scale', description: '紧凑间距标尺（4px）。', definedIn: UI_STYLES, controlledBy: '间距标尺常量' },
      { name: '--gap-sm', layer: 'scale', description: '小间距标尺（8px）。', definedIn: UI_STYLES, controlledBy: '间距标尺常量' },
      { name: '--gap-base', layer: 'scale', description: '基础间距标尺（12px）。', definedIn: UI_STYLES, controlledBy: '间距标尺常量' },
      { name: '--gap-md', layer: 'scale', description: '中等间距标尺（16px，分块卡片常用间距）。', definedIn: UI_STYLES, controlledBy: '间距标尺常量' },
      { name: '--gap-lg', layer: 'scale', description: '中大间距标尺（20px，Vamis 自有标尺，不改为 antd 的 16/24）。', definedIn: UI_STYLES, controlledBy: '间距标尺常量' },
      { name: '--gap-xl', layer: 'scale', description: '大间距标尺（24px，宽间距选档）。', definedIn: UI_STYLES, controlledBy: '间距标尺常量' },
      { name: '--form-group-gutter', layer: 'component', description: '表单分组栅格间距。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars 局部覆盖' },
      { name: '--pro-page-gutter', layer: 'scale', description: 'Pro 分块间距标尺（默认 --gap-md = 16px；cardGutter lg/xl 自动切到 20/24px）。', definedIn: PRO_STYLES, controlledBy: 'page 模板 cardGutter 或局部 cssVars' },
    ],
  },
  {
    id: 'shell-layout',
    title: '后台壳结构尺寸与导航',
    entries: [
      { name: '--app-header-height', layer: 'shell', description: '壳顶栏高度（默认由控件高+间距计算约 56px）。', definedIn: UI_STYLES, controlledBy: 'AdminStyleConfig.headerHeight（48–96，内联派生覆盖）' },
      { name: '--app-sidebar-width', layer: 'shell', description: '展开侧栏宽度（默认 15rem = 240px）。', definedIn: UI_STYLES, controlledBy: 'AdminStyleConfig.sidebarWidth（160–480，内联派生覆盖）' },
      { name: '--app-folded-width', layer: 'shell', description: '折叠侧栏宽度（默认 4rem = 64px）。', definedIn: UI_STYLES, controlledBy: 'AdminStyleConfig.sidebarFolded 切换折叠态' },
      { name: '--app-aside-dark-bg', layer: 'shell', description: '侧栏深色背景（`asideDark` 开启时使用）。', definedIn: UI_STYLES, controlledBy: 'AdminStyleConfig.asideDark + 主题色阶' },
      { name: '--app-aside-dark-color', layer: 'shell', description: '侧栏深色模式文字色。', definedIn: UI_STYLES, controlledBy: 'AdminStyleConfig.asideDark + 主题色阶' },
      { name: '--sidebar', layer: 'semantic', description: '侧栏常规底色 token。', definedIn: UI_STYLES, controlledBy: '主题包自动切换' },
      { name: '--sidebar-accent', layer: 'semantic', description: '侧栏菜单项激活/悬浮底色 token。', definedIn: UI_STYLES, controlledBy: '主题包自动切换（menuStyle = indicator 时作弱底）' },
    ],
  },
  {
    id: 'page-chrome',
    title: '页面外壳与分块卡片',
    entries: [
      { name: '--page-main-bg', layer: 'semantic', description: '主内容区底色（`pageChrome: flat` 整页白纸时使用）。', definedIn: UI_THEMES, controlledBy: '深浅色自动切换；pageChrome 模式选择是否消费' },
      { name: '--page-body-padding', layer: 'component', description: '原生 page body 内边距（默认 12px = --gap-base）。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars 或原生 page 样式配置' },
      { name: '--page-header-padding-y', layer: 'component', description: '原生 page 页头纵向内边距。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars' },
      { name: '--page-header-padding-x', layer: 'component', description: '原生 page 页头横向内边距。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars' },
      { name: '--page-radius', layer: 'component', description: '原生 page 圆角（默认 0；chromeRadius round 时升档）。', definedIn: UI_STYLES, controlledBy: 'appearance.chromeRadius' },
      { name: '--panel-radius', layer: 'component', description: '面板/卡片圆角（Pro blocks 分块卡消费；可按局部 cssVars 覆盖）。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars（如 `--panel-radius: 10px`）' },
      { name: '--panel-margin-bottom', layer: 'component', description: '面板底部外边距标尺（Pro blocks 中统一收为 16px 间距）。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars（非 Pro blocks 场景）' },
      { name: '--panel-shadow', layer: 'component', description: '原生面板默认轻阴影。', definedIn: UI_STYLES, controlledBy: 'appearance.cssVars' },
      { name: '--pro-page-canvas-padding', layer: 'shell', description: 'Pro 壳内容画布内边距（默认 16px 24px 24px）。', definedIn: PRO_STYLES, controlledBy: 'pro-admin 局部 cssVars' },
    ],
  },
  {
    id: 'motion-feedback',
    title: '动效与交互反馈',
    entries: [
      { name: '--animation-duration', layer: 'scale', description: '通用交互动效基准时长（0.2s，对应 Ant Design motionDurationMid 量级）。', definedIn: UI_STYLES, controlledBy: '标尺 token；motion: false 关闭壳动效' },
      { name: '--tabs-ink-duration', layer: 'component', description: 'Tabs 下划线滑动时长（0.3s，对应慢速动效档）。', definedIn: UI_STYLES, controlledBy: '组件 token' },
      { name: '--tabs-ink-ease', layer: 'component', description: 'Tabs 下划线滑动缓动曲线（cubic-bezier 先快后慢）。', definedIn: UI_STYLES, controlledBy: '组件 token' },
      { name: '--pro-motion-duration-fast', layer: 'scale', description: 'Pro 动效快档（0.1s，用于小型元素反馈）。', definedIn: PRO_STYLES, controlledBy: 'Pro 动效标尺 token' },
      { name: '--pro-motion-duration-mid', layer: 'scale', description: 'Pro 动效中档（0.2s，卡片悬浮阴影过渡默认消费）。', definedIn: PRO_STYLES, controlledBy: 'Pro 动效标尺 token' },
      { name: '--pro-motion-duration-slow', layer: 'scale', description: 'Pro 动效慢档（0.3s，用于面板级过渡）。', definedIn: PRO_STYLES, controlledBy: 'Pro 动效标尺 token' },
      { name: '--pro-motion-ease', layer: 'scale', description: 'Pro 动效标准缓动曲线（与壳导航 cubic-bezier(0.2,0,0,1) 一致）。', definedIn: PRO_STYLES, controlledBy: 'Pro 动效标尺 token' },
    ],
  },
])

/**
 * 命名预设主题组合（SD-03：预设 = 一组纯数据外观参数）。
 * `theme` 字段兼容 `AdminAppearance.theme`，同时被 `normalizeRuntimeAppearance` 识别并归一为 `pack`。
 */
export const PRO_STYLE_APPEARANCE_PRESETS: readonly ProStyleAppearancePreset[] = deepFreeze([
  { id: 'cxd-light-compact', label: '云舍浅色紧凑（默认）', appearance: { theme: 'cxd', dark: false, density: 'compact', chromeRadius: 'default' } },
  { id: 'cxd-dark-compact', label: '云舍深色紧凑', appearance: { theme: 'cxd', dark: true, density: 'compact', chromeRadius: 'default' } },
  { id: 'antd-light-compact', label: '仿 AntD 浅色紧凑', appearance: { theme: 'antd', dark: false, density: 'compact', chromeRadius: 'default' } },
  { id: 'antd-light-comfortable', label: '仿 AntD 浅色舒适圆角', appearance: { theme: 'antd', dark: false, density: 'comfortable', chromeRadius: 'round' } },
  { id: 'green-light-comfortable', label: '翠绿浅色舒适', appearance: { theme: 'green', dark: false, density: 'comfortable', chromeRadius: 'default' } },
  { id: 'amber-dark-comfortable', label: '琥珀深色舒适圆角', appearance: { theme: 'amber', dark: true, density: 'comfortable', chromeRadius: 'round' } },
])

/**
 * 按层读取分层 token 列表（纯函数、不改常量；返回浅拷贝新数组，外部修改不会污染字典）。
 * 不传 `layer` 时返回全部层的扁平列表（按分组定义顺序排列）。
 */
export function listProStyleTokens(layer?: ProStyleTokenLayer): ProStyleTokenEntry[] {
  const out: ProStyleTokenEntry[] = []
  for (const group of PRO_STYLE_TOKEN_GROUPS) {
    for (const entry of group.entries) {
      if (layer !== undefined && entry.layer !== layer) continue
      out.push({ ...entry })
    }
  }
  return out
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key])
    }
  }
  return value
}
