#!/usr/bin/env node
/**
 * 组件契约全量摸底与执行计划生成器（纯 Node + 已有 typescript / vite，无新增依赖）。
 *
 * 数据源：
 *   - docs/superpowers/specs/2026-10-20-vamis-component-todo.md「实现复杂度评估」155 行主表
 *   - packages/vamis-core/src/schema-type-catalogs.ts 的 TYPE_CATALOGS（自述种子，非能力全集）
 *   - packages/vamis/src/renderer-defs.ts 的 RENDERER_DEFS（type/alias → 规范 type / 渲染器文件）
 *   - @maxid-open/vamis/contracts 的真实 getComponentContract 查询（经 Vite SSR 加载）
 *   - packages/vamis-editor/src/event-actions.ts 的真实 resolveEditorEvents（Vite SSR 加载）
 *   - packages/vamis-editor/src/panel-metadata.ts 的真实 hasDedicatedPanel / buildPanelBody（Vite SSR 加载，.vue 打空桩不渲染）
 *   - packages/vamis/src/renderers 下全部 .vue 的 TypeScript AST 样式挂载扫描（useCustomStyle / CUSTOM_STYLE_CLASSES 常量 / wrapperCustomStyle）
 *
 * 用法：
 *   node scripts/component-contract-plan.mjs              # 生成/刷新计划 md（保留状态列、§7.4 Checklist 勾选与 §7.3 记录块）
 *   node scripts/component-contract-plan.mjs --check      # 校验 155 完整性、批次规则、Checklist 完整/一致与计划文件无漂移
 *   node scripts/component-contract-plan.mjs --out /tmp/plan.md
 *   node scripts/component-contract-plan.mjs --json /tmp/audit.json   # 可选导出机器可读审计明细到指定路径
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { createServer } from 'vite'
import { evaluateContractDrift, collectPropertyFieldNames, canonicalStyleScanFiles } from './component-contract-drift.mjs'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const todoRel = 'docs/superpowers/specs/2026-10-20-vamis-component-todo.md'
const todoPath = path.join(repo, todoRel)
const planRel = 'docs/superpowers/plans/2026-12-26-vamis-component-contract-execution-plan.md'
const defaultPlanPath = path.join(repo, planRel)
const renderersDir = path.join(repo, 'packages/vamis/src/renderers')

const STATUS_VALUES = new Set(['未开始', '进行中', '已完成', '阻塞'])
const BASELINE_COMMIT = 'a8b7419a'
const RECORDS_START = '<!-- batch-records:start -->'
const RECORDS_END = '<!-- batch-records:end -->'
const BATCH_CHECKLISTS_START = '<!-- batch-checklists:start -->'
const BATCH_CHECKLISTS_END = '<!-- batch-checklists:end -->'
const UNIT_CHECKLISTS_START = '<!-- unit-checklists:start -->'
const UNIT_CHECKLISTS_END = '<!-- unit-checklists:end -->'
const ITEM_ID_RE = /^[A-Za-z0-9][A-Za-z0-9:+-]*$/
const CCP_RE = /CCP-\d{3}/g
const CHECKLIST_DIMS = ['props', 'events', 'styles', 'i18n', 'upgrade', 'cleanup', 'gates', 'writeback']

const EXPECTED_BATCH_COUNT = 36
const PRIORITY_RULE = '用户确定的优先级：通用框架与设计器一致性（i18n）验收前，不启动或继续组件批量迁移'
const PLATFORM_BATCH_IDS = ['G0', 'G1', 'G2', 'G3', 'G3D']
const PILOT_BATCH_IDS = ['P-ACT', 'P-DIV', 'P-IT']

const STAGE_ORDER = [
  '平台前置',
  '通用属性适配',
  '通用样式构建',
  '通用运行时i18n',
  '设计器一致性i18n',
  'Button/Action试点',
  '轻/中试点',
  'InputText XL 试点',
  '共享契约',
  '布局/功能',
  '基础表单',
  'Options 家族',
  '日期家族',
  '展示',
  '反馈/其他',
  '重型表格/CRUD/编辑器/枢纽',
]

// 行号引用 TODO「实现复杂度评估」表的 # 编号（1–155）；--check 会逐行核对 type 与 canonical 归属。
const BATCH_DEFS = [
  {
    id: 'G0', kind: 'platform', stage: '平台前置',
    title: 'G0 审计/协议/locale/冲突校验基座',
    rows: [], pre: [], lanes: '1（平台基线先行）',
    focus: '固化 component-contract-plan.mjs 与 --check、契约 protocol/styles/options/defaultValue 结构校验、索引 type/alias 冲突显式拒绝、zh-CN/en-US locale 完整性纯校验 API 与真实字段核对任务单模板。',
  },
  {
    id: 'G1', kind: 'platform', stage: '通用属性适配',
    title: 'G1 通用属性适配与解析（已有 boolean/string/enum/readonly + number）',
    rows: [], pre: ['G0'], lanes: '1（property-contract.ts 串行）',
    focus: '在已有 boolean/string/enum/readonly 与显式 contract-property 引用之上补顶层 number 自动适配（input-number、defaultValue 仅作 undefined 提示不写 Schema、清空写 undefined/删字段而非 0、NaN/字符串当前值只读保护），object/array/schema 即使误配 auto 也继续只读保护。',
  },
  {
    id: 'G2', kind: 'platform', stage: '通用样式构建',
    title: 'G2 通用样式解析/构建（已完成：通用框架 + Action 最小 styles pilot）',
    rows: [], pre: ['G1'], lanes: '1',
    focus: '已落地通用「styles 契约 → 外观区域/状态/能力控件」解析/组合/本地化（resolveEditorStyles / composeStyleContractPanel / localizeStyleContractPanel、contract-style 引用、Manager/插件 styles 与无 Manager 组装）与 A/B 升级验收；Action 仅声明 className 最小 styles pilot（iconSize extra 经 ref.extra 原位保留），不占 #16/#18 组件行也不改其状态；iconClassName、其余样式选择器与 Button 剩余复杂属性归 P-ACT。',
  },
  {
    id: 'G3', kind: 'platform', stage: '通用运行时i18n',
    title: 'G3 通用运行时 i18n 与漂移守卫（已完成：平台机制 + Action 兜底验证）',
    rows: [], pre: ['G2'], lanes: '1',
    focus: '已落地 component-runtime-locale.ts（pack 身份+规范化 locale 去重 extendLocale(..., false)、env.translate 优先/插值/缺失回退）与 Action.vue setup 自注册和两处非 Error 兜底 Action.runtime.failed；--check 接入 found canonical 契约/locale/索引/唯一性、真实面板与 Manager、样式挂载/引用、事件 contract 来源与 legacy 去重漂移守卫，并写明覆盖/不能覆盖范围。',
  },
  {
    id: 'G3D', kind: 'platform', stage: '设计器一致性i18n',
    title: 'G3D 设计器一致性 / i18n（Designer consistency / i18n）',
    rows: [], pre: ['G3'], lanes: '1',
    focus: 'core、组件契约与 vamis-editor 外壳/共享控件/嵌套 SchemaRenderer 遵循同一 i18n 标准，分阶段收口：G3D-a 统一语言包注册/翻译器/响应式 env + 主壳公共页签、G3D-b 首切片与 remainder（公共弹窗/事件/Theme/API/remark/KV/List/CSS 及画布 env 转发）均已交付；G3D-c 子切片已交付：少量公共 chrome 硬编码清理（EditorNodeToolbar 更多、GlobalVariablesPanel、EditorOutlineDrop、ContextJsonTreeNode、preview 画布内置占位）、scripts/editor-i18n-guard.mjs 自动化存量守卫（硬编码中文逐文件上限只减不增 + makeTranslator/extendLocale/provideEnv 私有通道白名单）、事件 dataSchema 变量提示（EditorEventOption.dataSchema 深拷贝与 title 翻译、flattenEventVariables、动作弹窗只读变量区）与双实例全工作区 Chromium 验收；G3D-a/b/c 已全部验收，8 项 Checklist 已勾选，根 test 3140/3140；组件专有 legacy 面板与中文基线存量归各 CCP 批递减。',
  },
  {
    id: 'P-ACT', kind: 'pilot', stage: 'Button/Action试点',
    title: 'P-ACT Button/Action 组件试点收口（action/button 同一 canonical 单元）',
    rows: [16, 18], pre: ['G3D'], lanes: '1（同一 canonical 单元不拆 lane）',
    focus: '在 G0–G3 与 G3D 验收基础上收口 Button 组件单元：ACTION_PROPERTIES 已契约化 48 项（39/40 种子属性 + iconOnly/tooltipRootClose/vendor/popOverContainerSelector/reload/tooltipTrigger/args/messages/onClick 9 个非种子运行时字段，其中 31 auto + 17 custom 无专用编辑器只读+源码），唯一未入契约种子键 link 归 url 槽位与 actionJumpUrl 回退；ACTION_NON_PROPERTY_FIELDS 显式记录 target/copy/content/onEvent/componentId/状态组/样式通道等 owner 与理由。三处共享动作回退（倒计时默认模板 Action.runtime.countDown、toast 兜底 Toast.fallback、ajax/download 失败 Action.requestFailed）已接运行时 locale 并经 SDK updateProps 验证；hover/active 权重与 CSS 编辑器改写经真实 Chromium 计算样式验收、完整 Action A/B 与 B→A→B 真 Action.vue 保真通过。八项 P-ACT Checklist 已全部勾选，标准根 pnpm test 3208/3208 通过，#16/#18 与 unit:action 已完成，下一阶段为 P-DIV。',
  },
  {
    id: 'P-DIV', kind: 'pilot', stage: '轻/中试点',
    title: '轻/中试点：Divider',
    rows: [4], pre: ['G3D'], lanes: '1',
    focus: '已完成 Divider 独立 canonical 契约（DIVIDER_CONTRACT protocol 1，type divider）与同置 Divider.meta.ts/Divider.locale.ts：TYPE_CATALOGS 全部 7 种子属性入契约（lineStyle/direction/color/titleClassName/titlePosition string auto、rotate number auto、title schema/custom + customField 字符串/数字编辑且对象/数组只读源码不字符串化），全部无 defaultValue、动态回退仍由 core divider.ts 负责；DIVIDER_NON_PROPERTY_FIELDS 记录 type/id/name/className/style/themeCss/wrapperCustomStyle/onEvent/公共状态组 owner（wrapperClass 未挂 DOM，不声明 wrapperCustomStyle selectors）。样式 2 区域 titleWrapperControlClassName（default/border，一份契约映射 ::before 与 ::after）与 titleControlClassName（default/font+background；运行时 weights 仅 default important，hover 无 important 会被 default 覆盖故不声明 hover），selectors 均空。事件 click/mouseenter/mouseleave 入契约（SchemaRenderer 宿主真实派发，dataSchema context.nativeEvent），resolveEditorEvents 泛化为 canonical 自身（及既有 action/button）接管且不抢 submit/reset 的 legacy/generic 回退。运行时内置文案审计为无，Divider.vue 未加 setup 词包，editor 解析注册元数据词包。八项 Checklist 已全部勾选，标准根 pnpm test 3264/3264 通过，#4 与 unit:divider 已完成，下一阶段为 P-IT。',
  },
  {
    id: 'P-IT', kind: 'pilot', stage: 'InputText XL 试点',
    title: 'InputText XL 试点（含 canonical 别名行 input-password，CC-06 第 1 步）',
    rows: [84, 67], pre: ['P-DIV'], lanes: '1（同 canonical input-text 单元 2 行必须同 lane）',
    focus: '已完成 input-text 与 alias input-password 共享 canonical `input-text` 契约：30 属性（26 auto + 4 custom）、8 场景事件与 3 样式区域，普通输入框隔离 review/encrypt/revealPassword，suggest 场景才显示 click/enter；8 处运行时文案双语接入，旧属性/事件/样式清单删除，A/B 与 B→A→B 保真通过。标准根 pnpm test 3311/3311、Chromium 20/20、八项 Checklist 与 unit:input-text 全过，#84/#67 同步完成，下一阶段为 G4。',
  },
  {
    id: 'G4', kind: 'shared-contract', stage: '共享契约',
    title: '共享 FormItem / Options 契约（含 Control 包裹契约）',
    rows: [29, 31, 30], pre: ['P-IT'], lanes: '1–2（FormItem 与 Options 两族可并行，共享 schema 值片段串行）',
    focus: '已完成 FormItem 36 属性/1 样式、Options 18 属性（基础 11 + 搜索扩展 7，显式空样式）、Control 37 属性/3 宿主事件/1 共享样式；InputText 经纯函数组合共享片段成 65 属性并清理旧手写清单，Select/Checkboxes 夹具无交叉污染。标准根 pnpm test 3362/3362、Chromium 17/17、八项 Checklist 与三个 canonical 单元全过，B-* 批次放行。',
  },
  {
    id: 'B-L01', kind: 'normal', stage: '布局/功能',
    title: '布局：基础容器与盒布局',
    rows: [2, 5, 6, 7, 8, 13, 15, 11], pre: ['G4'], lanes: '2–3',
    focus: '已完成 8 个独立 canonical（container/flex/grid/grid-2d/hbox/wrapper/switch-container/panel）：55 属性（32 auto + 23 custom）、24 宿主事件、9 个真实样式区域（grid-2d/hbox/wrapper 显式空），旧手写清单删除并补齐 4 个契约专用面板。标准根 pnpm test 3468/3468、Chromium 51/51、构建与 preview:size、八项 Checklist 和八个最终单元全过，下一阶段为 B-L02。',
  },
  {
    id: 'B-L02', kind: 'normal', stage: '布局/功能',
    title: '布局：折叠/页签/门户/分页',
    rows: [3, 12, 14, 9, 10], pre: ['G4'], lanes: '2',
    focus: '已完成 5 实施单元/6 canonical：collapse 16P/6E、collapse-group 7P/4E、pagination 19P/4E（pager 保持原回退）、pagination-wrapper 9P/3E、portlet 12P/4E、tabs 24P/5E/3 顶层样式区域；共 87 属性、26 事件，运行时固定文案已双语。标准根 pnpm test 3552/3552、Chromium 42/42、构建与 preview:size、八项 Checklist 和五个最终单元全过，下一阶段为 B-F01。',
  },
  {
    id: 'B-F01', kind: 'normal', stage: '布局/功能',
    title: '功能：按钮组/工具栏/面包屑/自定义/下拉/导航/浮层提示',
    rows: [19, 33, 20, 21, 22, 24, 25, 26, 27], pre: ['G4'], lanes: '2–3',
    focus: '已完成 9 canonical：button-group 7P/3E、button-toolbar 35P/3E、breadcrumb 12P/3E、custom 11P/3E、dropdown-button 27P/3E、nav 25P/7E、anchor-nav 5P/3E、tooltip-wrapper 21P/3E、popover 宿主契约 5P/0E；共 148P/28E/0S，运行时固定文案双语，Custom 编辑器双派已修复。标准根 pnpm test 3740/3740、Chromium 35/35、构建与 preview:size、八项 Checklist 和九个最终单元全过，下一阶段为 B-FormCore。',
  },
  {
    id: 'B-FormCore', kind: 'heavy', stage: '基础表单',
    title: '基础表单枢纽：Form / FieldSet / Group（CC-06 第 2 步）',
    rows: [28, 53, 57], pre: ['G4'], lanes: '1–2（Form 契约与布局子件分组串行）',
    focus: "已完成 form 62P/14E/8S、fieldset 15P/3E、group 14P/3E，共 91P/20E/8S；CC-06 第 2 步 Form legacy 清单已删，11 个专有事件 payload/prevented 与 8 样式区域均实测，运行时固定文案双语。标准根 pnpm test 3818/3818、Chromium 32/32、构建与 preview:size、八项 Checklist 和三个最终单元全过，下一阶段为 B-FormB1。",
  },
  {
    id: 'B-FormB1', kind: 'normal', stage: '基础表单',
    title: '基础表单：隐藏/UUID/多行/数字/开关/勾选/单选/静态/颜色',
    rows: [58, 63, 85, 66, 80, 36, 71, 81, 39], pre: ['G4'], lanes: '2–3',
    focus: '已完成 9 个基础表单项：330P（240 auto + 90 custom）/30E/0S，全面复用 G4 FormItem 子集，Hidden/Uuid 保持零 DOM 零事件，哨兵与 editorPrecision 保型、运行时固定文案双语及 9 个专用面板均已验证。标准根 pnpm test 3885/3885、Chromium 35/35、构建与 preview:size、八项 Checklist 和九个最终单元全过，下一阶段为 B-FormB2。',
  },
  {
    id: 'B-FormB2', kind: 'normal', stage: '基础表单',
    title: '基础表单：数组/公式/评分/滑块/频率/签名/验证码/子表单/输入组合',
    rows: [32, 56, 50, 74, 75, 76, 98, 99, 79, 60], pre: ['B-FormCore'], lanes: '2–3',
    focus: '已完成 10 个独立 canonical 共 432P（325 auto+107 custom）/36E（9 专有+27 宿主鼠标，formula 0E）/0S；formula 与 input-formula 独立契约，formula 补 wrap:false 实现运行时 0 DOM 0 事件；真实事件 payload/prevented、复杂值保真、专用面板、运行时 i18n 与 A/B 升级均实测。标准根 pnpm test 4051/4051、Chromium 44/44、构建与 preview:size、八项 Checklist 和十个最终单元全过，累计 50/148 个实施单元、52/155 个 CCP 行，下一阶段为 B-Opt1。',
  },
  {
    id: 'B-Opt1', kind: 'normal', stage: 'Options 家族',
    title: 'Options：Select/复选/单选/按钮点选/列表/图表单选/标签/矩阵勾选',
    rows: [78, 37, 72, 34, 61, 73, 83, 64], pre: ['G4'], lanes: '2–3',
    focus: "B-Opt1 已完成（8 行、8 个最终单元与八项 Checklist 全部验收）：8 个独立 canonical 共 475P（350 auto + 125 custom）/41E（17 专有+24 宿主鼠标，select scenarioTypes 含 multi-select 使 alias 亦走契约事件）/4S（全在 radios 的 4 个真实可编辑 themeCss 区域含 2 个 wrapperCustomStyle selector，其余 7 个 styles:[]）。全面复用 G4 FormItem/Options 纯工厂，options 保留 list-items、Matrix rows/columns 保留 list-items，重写 3 个旧手写面板并新建 5 个静态专用 builder（PANEL_BUILDERS 净增 5 键、未加 PANEL_ALIASES）；逐事件核 runOnEvent/宿主冒泡 payload、prevented 与 doAction 差异，InputTag 双 scoped 注册如实记录，Radios label 双 click 冒泡修复、Matrix textAlign CSS 特异性修复、chartRuntime CJS default 归一化修复（恢复 5173 chart-radios 饼图渲染）；运行时固定文案 Select/ListSelect/Matrix 新接入词包、其余复用 core 既有键，panel-metadata 中文基线 627→589。lane 证据：逐单元自然与反向变异 RED→GREEN 留档，9 组 A/B 与 B→A→B 全过，lane editor 全量 921/921、core 全量 1518/1518、SDK 受影响 297/297、typecheck 0、i18n guard、plan:check（含漂移守卫）全过，Chromium 49/49（0 pageerror，含 41 契约事件全触发 dataSchema 核对与 Radios 4 区域 getComputedStyle）及先 Amis 8888 后 Vamis 5173 双站 16 路由截图逐张查看（/tmp/vamis-bopt1-verify/）。标准根 pnpm test 4115/4115、pnpm build/preview:size、B-Opt1:gates/writeback、八个最终 unit:* 与八行 已完成均已验收，累计 58/148 单元、60/155 CCP 行，下一阶段为 B-Opt2。",
  },
  {
    id: 'B-Opt2', kind: 'normal', stage: 'Options 家族',
    title: 'Options 延伸：Picker/城市/树选择/级联/嵌套选择/地理位置',
    rows: [68, 38, 92, 93, 65, 35, 62], pre: ['B-Opt1'], lanes: '2–3',
    focus: "B-Opt2 已完成（七行、七个最终单元与八项 Checklist 全部验收）：7 个独立 canonical（picker/input-city/input-tree/tree-select/nested-select/chained-select/location-picker）共 458P（343 auto + 115 custom）/43E（22 专有 + 21 宿主鼠标）/0S（7 个 SFC 自身均未调 useCustomStyle，styles 显式 [] 不伪造 themeCss 区域），labelKey owner 为 FormItem G4 251、Options G4 58、自有前缀 149；cascader-select 共享 NestedSelect SFC 但未列 scenarioTypes/PANEL_ALIASES，保持 absent 与 generic/none 事件边界（运行时 onEvent change 实测仍可派发）。全面复用 G4 FormItem/Options 纯工厂与 tree-field-properties 前缀参数化树自有工厂（49 项），options 保留单个 list-items-editor，API custom 字段用 api-config-control customField，value/resetValue/rootValue 用 sentinel customField，重写 input-tree/tree-select/nested-select/input-city 4 个旧手写 builder 并新增 picker/chained-select/location-picker 3 个静态 PANEL_BUILDERS 键（PANEL_ALIASES 零改动），panel-metadata 中文基线 589→544（event-actions.ts 保持 202）。运行时固定文案修复：InputCity 3 处请选择与 CitySelect 搜索/空态接词包（补 InputCity.runtime.noResults），TreeField rootLabel/搜索占位/4 个 CUD 提示与失败 notify、TreeBranch 3 处请输入、TreeSelect 占位与清除/移除 aria、ChainedSelect 占位/搜索占位接入既有或新词包，NestedSelect 缺键 noResult 字面量缺陷修复为 NestedSelect.runtime.noResultsText；core en-US 补齐已有中文键对应的 LocationPicker.placeholder/getLocation/City.street（文案对齐 Amis en-US）。lane 证据（/tmp/vamis-bopt2-verify/）：逐单元 R1/R2 自然 RED→GREEN、5 个组件运行时 i18n 自然 RED→GREEN（另 NestedSelect 回退反向变异 RED） 与 7 组反向变异 RED（EXIT_CODE=1）恢复 GREEN（EXIT_CODE=0），7 组 A/B 与 B→A→B 全过；lane 全量 editor（最终计数见 §7.3 与规格）、core 1518/1518、受影响 SDK 批次、typecheck 0、i18n guard、plan:check + 漂移守卫（found canonical 66、运行时挂载待核 0）通过；Chromium 17/17（43/43 契约事件真实触发精确增量与 dataSchema/nativeEvent 核对、7 面板 DOM 写回 undo/redo、实时中英切换、0 pageerror）与先 Amis 8888 后 Vamis 5173 双站 7 路由 14 张 + 深色浮层截图逐张查看完成。标准根 pnpm test 4167/4167、pnpm build/preview:size、B-Opt2:gates/writeback、7 个 unit:* 与七行 已完成均已验收，累计 65/148 单元、67/155 CCP 行，下一阶段为 B-Opt3，TODO 百分比不动。",
  },
  {
    id: 'B-Opt3', kind: 'normal', stage: 'Options 家族',
    title: 'Options：穿梭器家族（Transfer / Picker / TabsTransfer）',
    rows: [88, 89, 90, 91], pre: ['B-Opt1'], lanes: '2',
    focus: "B-Opt3 已完成（四行、四个最终单元与八项 Checklist 全部验收）：4 个独立 canonical（transfer/transfer-picker/tabs-transfer/tabs-transfer-picker，CCP-088/089/090/091）同置唯一 meta/locale 入 DEFAULT_ENTRIES 并纯导出，共 336P（250 auto + 86 custom）/25E（13 专有 + 12 宿主鼠标）/0S（4 组件 SFC 及 5 个子 Pane 均未调组件级 useCustomStyle，styles 显式 []），labelKey owner 为 FormItem G4 142、Options G4 38、自有前缀 156。共享纯工厂 transfer-properties.ts（37 项内层 Transfer/子 Pane 自有规格 + Picker 触发器 3 字段规格 + 5 键运行时词包 TRANSFER_RUNTIME_LOCALES）按前缀产出 fresh 对象与各自前缀 labelKey，充分叠加 G4 FormItem/Options；NON_PROPERTY 与 properties 零交集且覆盖全部种子误列字段（transfer 的 multiple/clearable/mode，tabs-transfer 的 maxTagCount，picker 型 modalMode/embed/pickerSchema/modalTitle 等）。保留 4 个 options 单个 list-items-editor，复杂配置 columns/leftOptions/pagination/menuTpl/valueTpl 等 plain custom 只读卡不字符串化，leftDefaultValue 哨兵 customField 支持数字 0，deferApi api-config-control；重写 1 个手写 transfer builder、新增 3 个静态 PANEL_BUILDERS 键（PANEL_ALIASES 0 改动），panel-metadata 中文基线 544→519（event-actions.ts 保持 202）。逐事件实测 payload/prevented/doAction 与内层透传边界：Transfer selectAll prevented 被忽略仍发 change 写值、setData 直写而 doAction 派 change、子 Pane useTreeState 派 deferLoadFinished；TransferPicker 弹层 draftSchema 清空 onEvent 使内层草稿零外层事件，focus 先于宿主 click，确认 change→blur，change prevented 保持弹窗不关；TabsTransfer 透传内层 onEvent 使 change/selectAll/deferLoadFinished 真实触发并新增自身 tab-change（data.key 数字，prevented 阻切），source 强制 undefined、statistics:false；TabsTransferPicker 只发外层 change/focus/blur。运行时 i18n 将 Transfer 默认结果表头 名称/值、清空检索 aria、搜索失败 notify 与 TabsTransfer 兜底页签 全部 接入共享 TRANSFER_RUNTIME_LOCALES（zh/en 原值不变、en 变 Label/Value/Clear search results/All）。lane 证据（/tmp/vamis-bopt3-verify/）：开工真实 VamisEditor pre-fallback 快照与两轮运行时实证探针存档，逐单元 R1/R2 自然 RED→GREEN、U1/U3 i18n 自然 RED 与 U2/U4 反向变异 RED→恢复 GREEN 全留档，4 组 A/B 与 B→A→B 全过；lane editor 标准全量、core 全量、受影响 SDK、typecheck 0、i18n guard、plan:check + 漂移守卫（found canonical 70、运行时挂载待核 0）通过；Chromium 13/13（25/25 事件精确增量与 dataSchema/nativeEvent 核对、值形状/分页/虚拟/折叠交互、4 面板 DOM 写回 undo/redo、实时中英切换、0 pageerror）与先 Amis 8888 后 Vamis 5173 双站 4 路由及深色弹窗 18 张截图全部逐张 ReadMediaFile 查看。标准根 pnpm test 4212/4212、pnpm build/preview:size、B-Opt3:gates/writeback、4 个 unit:* 与四行 已完成均已验收，累计 69/148 单元、71/155 CCP 行。本批提交后按用户要求暂停，后续从 B-Date1 恢复，TODO 百分比不动。",
  },
  {
    id: 'B-Date1', kind: 'normal', stage: '日期家族',
    title: '日期：单日期核心（含 datetime/time alias）与月/季/年',
    rows: [42, 43, 86, 44, 69, 94], pre: ['G4'], lanes: '1–2（input-date canonical 组同 lane，月/季/年可第二 lane 串行共享片段）',
    focus: "B-Date1 已完成（6 行、4 个最终单元与八项 Checklist 全部验收）：4 canonical（input-date 含 scenarioTypes input-datetime/input-time、input-month、input-quarter、input-year）共用纯工厂 date-properties.ts，各 66P（FormItem G4 36 + 自有 30；49 auto + 17 custom），合计 264P（196 auto + 68 custom）/24E（4 canonical × change/focus/blur 专有 + 3 宿主鼠标）/0S（InputDate.vue 与 5 个日历子件均未调组件级 useCustomStyle，styles 显式 []）。labelKey owner：FormItem G4 144、自有前缀 120；四包 locale 各语言 117 键（FormItem 56 + 自有 61），去重 300 键。自有 30 字段覆盖 format/valueFormat/inputFormat/displayFormat/timeFormat/timeConstraints/isEndDate/viewMode/minDate/maxDate/shortcuts/disabledDate/utc/clearable/closeOnSelect/embed/inputForbid/borderMode/readOnly/resetValue/mobileUI/mobileCalendarMode/popOverContainerSelector/largeMode/schedules/scheduleAction/scheduleClassNames/inputControlClassName/nativeInputClassName/value；NON_PROPERTY 与 P 零交集（含 timezone/showSeconds/native/strictMode 未消费，input-year 另注 min/max 未消费）。重写 buildInputDatePanel + 新增 buildInputMonth/Quarter/YearPanel 三个 PANEL_BUILDERS 键，PANEL_ALIASES 增 input-datetime/input-time→input-date，旧手写 21 字段删除；panel-metadata 中文基线保持 519/event-actions 202。运行时 i18n 复用 core 既有日期键（六占位、clear aria 等）不造组件词包；SDK/VamisEditor 同实例 zh↔en 切换实证。A/B 四组经 runBf01Roundtrip（A 过滤 largeMode/mouseenter/borderMode half），B→A→B 保真未知字段/枚举/themeCss/wrapperCustomStyle/onEvent；RED→GREEN 与 Chromium 39/39、0 pageerror、双站 6 路由 12 张 + 编辑器 2 张 + harness 截图逐张查看；标准根 pnpm test、typecheck 0、build/preview:size、plan:check 全过。六行 CCP 与四个最终单元已完成，累计 73/148 单元、77/155 CCP 行，下一阶段 B-Date2；TODO 百分比不动。",
  },
  {
    id: 'B-Date2', kind: 'normal', stage: '日期家族',
    title: '日期：范围核心（含 datetime-range alias）与月/季/年/时间范围',
    rows: [45, 46, 47, 70, 87, 95], pre: ['B-Date1'], lanes: '1–2',
    focus: "B-Date2 已完成（6 行、5 个最终单元与八项 Checklist 全部验收）：5 canonical（input-date-range 含 scenarioTypes input-datetime-range、input-month-range、input-quarter-range、input-time-range、input-year-range）共用纯工厂 date-range-properties.ts，各 66P（FormItem G4 35 去 placeholder + 自有 31；50 auto + 16 custom），合计 330P（250 auto + 80 custom）/30E（5 canonical × change/focus/blur 专有 + 3 宿主鼠标）/0S（DateRange.vue 与 calendar 子件均未调组件级 useCustomStyle，styles 显式 []）。labelKey owner：FormItem G4 175、自有前缀 155；五包 locale 各语言 112 键（FormItem 56 + 自有 56），去重 336 键/语言。自有 31 字段=value/format/valueFormat/inputFormat/displayFormat/timeFormat/timeConstraints/viewMode/minDate/maxDate/minDuration/maxDuration/shortcuts/ranges/transform/disabledDate/startPlaceholder/endPlaceholder/extraName/joinValues/delimiter/utc/clearable/closeOnSelect/embed/animation/readOnly/inputForbid/popOverContainerSelector/mobileUI/resetValue；NON_PROPERTY 与 P 零交集（placeholder/dateFormat/timezone/showSeconds/native/strictMode 未消费）。重写 buildInputDateRangePanel 为共享 buildDateRangePanel + 新增 month/quarter/time/year range 四个 PANEL_BUILDERS 静态键，PANEL_ALIASES 增 input-datetime-range→input-date-range，删除旧手写 25 字段；event-actions/builtins/panels/register/extras/renderer-defs 零改动，panel-metadata 中文基线 519→494（总 1868→1843，event-actions 保持 202）。运行时 i18n 复用 core 既有日期/Calendar/DateRange/clear/cancel/confirm 键不造组件词包；SDK/VamisEditor 同实例 zh↔en 切换与 VamisRoot translate 覆盖实证。事件/值实测：joinValues=false 数组 payload、delimiter 拼接、extraName 双字段、format/inputFormat 回退、array/object 初值、minDate/maxDate/minDuration/maxDuration 禁用与 disabledDate/transform 函数、embed 自动提交、ranges 优先 shortcuts、change prevented 阻写。A/B 五组经 runBf01Roundtrip（A 过滤 mobileUI/mouseenter/viewMode time），B→A→B 保真未知字段/枚举/themeCss/wrapperCustomStyle/onEvent；RED→GREEN 与 Chromium 44/44、0 pageerror、双站 6 路由 12 张 + 编辑器 3 张 + harness 1 张截图逐张查看；标准根 pnpm test、typecheck 0、build/preview:size、plan:check 全过。六行 CCP 与五个最终单元已完成，累计 78/148 单元、83/155 CCP 行，下一阶段 B-DispText；TODO 百分比不动。",
  },
  {
    id: 'B-DispText', kind: 'normal', stage: '展示',
    title: '展示：模板(含 html alias)/代码/JSON/Markdown/日期展示/链接/映射/标记/搜索框',
    rows: [138, 113, 109, 119, 125, 111, 120, 123, 134, 135], pre: ['G4'], lanes: '2–3',
    focus: 'B-DispText 已完成（10 行、9 个最终单元与八项 Checklist 全部验收）：12 canonical（code/date/datetime/time/month/tpl/json/link/mapping/markdown/remark/search-box；html 为 tpl 的 scenarioTypes alias，不另建 html 契约键；date/datetime/time/month 各自独立 canonical 共用 rest/StaticValue.vue），共 140P（104 auto + 36 custom）/40E（SearchBox search/change/focus/blur + 36 宿主鼠标）/0S（各 SFC 未挂组件级 useCustomStyle，styles 显式 []）。纯工厂 text-display-properties.ts 统一属性/双语词包；重写 tpl/mapping/search-box/remark 四个手写面板并新增 code/json/link/markdown/date/datetime/time/month 八个专用 builder，PANEL_ALIASES 增 html→tpl；旧手写字段清零，event-actions/builtins/register/extras/renderer-defs 零改动。Json/Link/Markdown 固定文案与 StaticValue 无效日期接入运行时双语，Json 搜索/节点操作与 Link 缺省文案、Markdown 非 Error 失败兜底均可同实例切语言；12 包词包键数 27/19×4/30/39/22/20/15/42/35，纯 contracts 入口零注册副作用。14 组真实 VamisEditor 写回、12 组 A/B 与 B→A→B、SDK 事件/转义边界/i18n、Chromium 144/144 与双站 20 路由 25 张截图全过；12 行与 9 单元完成，累计 87/148 单元、93/155 CCP 行，下一阶段 B-DispBadge；TODO 百分比不动。',
  },
  {
    id: 'B-DispBadge', kind: 'normal', stage: '展示',
    title: '展示：颜色/数字/图标/二维码/条码/标签/状态/进度',
    rows: [110, 124, 114, 132, 133, 139, 137, 129], pre: ['G4'], lanes: '2–3',
    focus: 'B-DispBadge 已完成（8 行、8 个最终单元与八项 Checklist 全部验收）：8 个独立 canonical（color/number/icon/progress/qrcode/barcode/status/tag；qr-code 为 qrcode 的 scenarioTypes/面板 alias，不另建契约键），共 72P（53 auto + 19 custom）/25E（7 canonical × 3 宿主鼠标 + Tag click/mouseenter/mouseleave/close 自派）/0S（8 个 SFC 均未调组件级 useCustomStyle，styles 显式 []）。纯工厂 display-badge-properties.ts 统一属性/双语词包；重写 progress/status 两个手写面板，新增 color/number/icon/qrcode/barcode/tag 六个专用 builder 与 PANEL_ALIASES qr-code→qrcode；旧手写字段清零，event-actions/builtins/register/extras/renderer-defs 零改动。Icon 缺失提示（Icon.runtime.missing）与 Status 默认标签（Status.runtime.*）接入运行时双语，QRCode 超长复用 core QRCode.tooLong、Number invalid 复用 core Number.invalid，Tag close 合成 nativeEvent.type=close 对齐 Amis；8 包词包每语言键数 Color 13/Number 19/Icon 15/Progress 33/QRCode 46/BarCode 14/Status 22/Tag 29，纯 contracts 入口零注册副作用。8 个新测试文件（editor 6 + SDK 2）自然 RED→GREEN、9 组 A/B 与 B→A→B、Chromium 79/79 与双站 16 路由 20 张截图全过；8 行与 8 单元完成，累计 95/148 单元、101/155 CCP 行，下一阶段 B-DispChart；TODO 百分比不动。',
  },
  {
    id: 'B-DispChart', kind: 'normal', stage: '展示',
    title: '展示：图表/迷你图/步骤/属性表/时间线/形状/滑动展示/日历',
    rows: [108, 136, 130, 131, 141, 142, 143, 104], pre: ['G4'], lanes: '2–3',
    focus: 'B-DispChart 已完成（8 行、8 个最终单元与八项 Checklist 全部验收）：8 个独立 canonical（calendar/chart/steps/property/sparkline/timeline/shape/slider），共 89P（54 auto + 35 custom）/29E（calendar 4 自派 + chart 5 ECharts + steps/property/sparkline/timeline 各 3 宿主鼠标 + shape 1 click + slider 7）/1S（仅 Chart 真实 baseControlClassName 区域，其余 7 个 styles 显式 []）。纯工厂 display-chart-properties.ts 统一属性/双语词包；重写 steps/chart/property 三个旧手写面板并新增 calendar/sparkline/timeline/shape/slider 五个专用 builder，旧手写字段清零，event-actions/builtins/register/extras/renderer-defs 零改动。Chart 缺失/失败 4 条文案接入 Chart.runtime.* 双语；Calendar/Chart/Sparkline/Shape 最小事件修复消除宿主双派并透传 nativeEvent；Chart baseControlClassName + wrapperCustomStyle 经真实 Chromium getComputedStyle（default/hover/active + root/.vamis-node selectors）验收；8 包词包每语言键数 Calendar 30/Chart 62/Steps 31/Property 22/Sparkline 18/Timeline 33/Shape 24/Slider 25，纯 contracts 入口零注册副作用。9 个新测试文件（editor 7 + SDK 2）自然 RED→GREEN、8 组 A/B 与 B→A→B、Chromium 79/79 与双站 16 路由 20 张 + 编辑器 5 张 + harness 1 张截图全过；8 行与 8 单元完成，累计 103/148 单元、109/155 CCP 行，下一阶段 B-DispCard；TODO 百分比不动。',
  },
  {
    id: 'B-DispCard', kind: 'normal', stage: '展示',
    title: '展示：卡片/卡片组/列表/轮播/循环/宫格导航',
    rows: [105, 106, 121, 107, 112, 118], pre: ['G4'], lanes: '2',
    focus: 'B-DispCard 已完成（6 行、6 个最终单元与八项 Checklist 全部验收）：6 个独立 canonical（card/cards/carousel/each/grid-nav/list），共 113P（66 auto + 47 custom）/25E（card/each/grid-nav 各 3 宿主鼠标；cards 5 自派 + 3 宿主；carousel change + 3 宿主；list itemClick + 3 宿主）/17 actions（cards 7、carousel 3、list 7）/2S（仅 cards 与 each 的真实 baseControlClassName 区域：cards 含 root/.vamis-node selectors，each 仅 themeCss 无 wrapper selector；其余 4 个 styles 显式 []）。纯工厂 display-card-properties.ts 共享 card/cards/list 的 title/选择片段与 cards/list 的 header/footer 片段并统一双语词包；重写 buildEachPanel 并新增 buildCardPanel/buildCardsPanel/buildCarouselPanel/buildGridNavPanel/buildListPanel 五个静态 PANEL_BUILDERS 键，panels.ts 删除 cards/list 旧 EXTRA_PROP_FIELDS，旧手写字段清零，event-actions/builtins/register/extras/renderer-defs 零改动。运行时收口：Card 拖动排序 title、Cards 修改/顺序提示/提交/放弃/全选/切换全选/拖动提示、List 修改/顺序提示/提交/放弃/拖动提示/拖动排序接入运行时双语，Cards/Each/List 占位复用 core placeholder.noData；既有 fallback-plugin 旧夹具最小正向更新（list 已迁入专用面板，改用自定义 renderer 走 FallbackMetadataPlugin），并补 HEAD 并发新增 root spec 的 GLOBAL_SPECS 白名单以恢复标准根测试。6 包词包每语言键数 Card 51/Cards 74/Carousel 52/Each 21/GridNav 27/List 61，纯 contracts 入口零注册副作用。9 个新测试文件（editor 7 + SDK 2）自然 RED→GREEN、6 组 A/B 与 B→A→B、Chromium 76/76 与双站 12 路由 12 张 + 编辑器 5 张 + runtime harness 1 张共 18 张截图逐张查看全过；6 行与 6 单元完成，累计 109/148 单元、115/155 CCP 行，下一阶段 B-DispMedia；TODO 百分比不动。',
  },
  {
    id: 'B-DispMedia', kind: 'normal', stage: '展示',
    title: '展示：图片/图片集/视频/iframe/实时日志/Office(双行)/PDF 预览',
    rows: [116, 117, 140, 115, 122, 126, 127, 128], pre: ['G4'], lanes: '2',
    focus: 'B-DispMedia 已完成（8 行、7 个最终单元与八项 Checklist 全部验收）：7 个独立 canonical（iframe/image/images/log/office-viewer/pdf-viewer/video；office-viewer 为 #126/#127 共享唯一 canonical，Word/Excel 差异由 src 与 wordOptions/excelOptions 场景字段承载，不建双契约键），共 112P（76 auto + 36 custom）/24E（video play/pause/ended 自派 + 21 宿主鼠标）/2 actions（Image preview/zoom）/0S（7 个 SFC 均未调用 useCustomStyle，styles 显式 []）。纯工厂 display-media-properties.ts 统一属性与双语词包并复用缩略图/放大/工具栏图片片段；重写 buildImagePanel 并新增 buildIframePanel/buildImagesPanel/buildLogPanel/buildOfficeViewerPanel/buildPdfViewerPanel/buildVideoPanel 六个静态 PANEL_BUILDERS 键，旧手写字段清零，event-actions/builtins/panels/register/extras/renderer-defs 零改动。运行时收口：Images 空占位、Log 停止刷新/过滤占位、OfficeViewer/PdfViewer 真实文档预览（空占位与加载失败复用 core loadingFailed，保留旧 runtime 词包兼容）、Video 封面/尺寸/时长/加载失败文案接入组件运行时双语并经 translateComponentRuntime 保持宿主覆盖与缺键回退；Video frames 过滤编辑器 $$ 元数据键防伪帧；IFrame/Image/Log 复用 core 既有键。运行时事件核实：iframe 动态 amis:* 消息事件原样处理、image click 自派且 SELF_CLICK_TYPES 防双派 + preview/zoom 动作、images/log/office/pdf 仅宿主鼠标、video play/pause/ended payload 与 dataSchema 对齐。7 包词包每语言键数 Iframe 26/Image 74/Images 60/Log 26/OfficeViewer 21/PdfViewer 17/Video 50，纯 contracts 入口零注册副作用。9 个新测试文件（editor 7 + SDK 2）自然 RED→GREEN、7 组 A/B 与 B→A→B、Chromium 84/84 与双站 16 张 + 编辑器 8 张 + runtime harness 1 张共 25 张截图逐张查看全过；8 行与 7 单元完成，累计 116/148 单元、123/155 CCP 行，下一阶段 B-Feed1；TODO 百分比不动。',
  },
  {
    id: 'B-Feed1', kind: 'normal', stage: '反馈/其他',
    title: '反馈与其他：Alert/Spinner/Toast/角标/头像',
    rows: [144, 147, 148, 152, 149], pre: ['G4'], lanes: '2',
    focus: 'B-Feed1 已完成（5 行、5 个最终单元与八项 Checklist 全部验收）：5 个独立 canonical（alert/spinner/avatar/toast/badge），共 59P（43 auto + 16 custom）/10E（alert close 自派 + 9 宿主鼠标；toast/badge 显式 events:[]）/0S（5 个 SFC 与 ToastHost/ToastMessage/BadgeHost 均未调用组件级 useCustomStyle，styles 显式 []）。Alert/Spinner/Avatar 为真实注册渲染器：重写 buildAlertPanel、新增 buildSpinnerPanel/buildAvatarPanel，均用 contract-property refs + customField 并在 raw 属性页仅保留公共状态组（msg/tipPlacement/draggable 由 autoCollect 呈现）。Toast/Badge 为非 renderer 的宿主路径契约：属性保持对象字段名（toast.items… / badge.mode…），新增 property-contract bindPath 支持导出 toastHostPropertyPanelLayout/badgeHostPropertyPanelLayout 宿主布局槽位，在真实 button Action/avatar 宿主经三代真实 VamisEditor 验证，写回 schema.toast.* / schema.badge.* 并驱动 ToastHost/BadgeHost；不入 PANEL_BUILDERS/调色板/register/renderer-defs，badge 包装属性归属 badge 契约（宿主级 className/style/visibleOn 与根简写保留 NON_PROPERTY），toast 的 body/message/msgType 按实际消费入 NON_PROPERTY（单条 items 内消费或 Action 字段），runtime 复用 core Alert.close/Toast.fallback 不重复打包。词包每语言键数 Alert 31/Spinner 29/Avatar 35/Toast 23/Badge 26（合计 144），纯 contracts 入口零注册副作用。事件 payload 实测：alert close 为当前数据域无 nativeEvent、prevented 保持显示并阻止宿主重复 click；三渲染器宿主鼠标各一次；toast/badge 显式 [] 无伪事件。9 个新测试文件（editor 7 + SDK 2）自然 RED→GREEN、5 组 A/B 与 B→A→B、Chromium 与 Amis+Vamis 双站、根门禁证据见 §7.3 与主规格 §13；TODO 百分比不动。',
  },
  {
    id: 'B-Feed2', kind: 'normal', stage: '反馈/其他',
    title: '其他：音频/任务操作/自定义元素/Schema 内嵌(amis)',
    rows: [150, 151, 154, 155], pre: ['G4'], lanes: '2',
    focus: 'B-Feed2 已完成（4 行、4 个最终单元与八项 Checklist 全部验收）：4 个独立 canonical（audio/tasks/web-component/vamis；amis 为 vamis 的注册表 alias 与 scenarioTypes，契约规范 type 保持 vamis），共 40P（24 auto + 16 custom）/13E（audio/tasks/vamis 各 3 宿主鼠标 + web-component 宿主三鼠标与 change 自派）/0 actions/0S（四个 SFC 均未调用 useCustomStyle，styles 显式 []）。新增 Audio/Tasks/WebComponent/VamisEmbed 同置 meta/locale 并入 DEFAULT_ENTRIES 纯导出；四个静态 PANEL_BUILDERS 键（PANEL_ALIASES 增 amis→vamis），旧手写字段本无（新面板全为 contract refs + autoCollect：loop/name/name/name 不显式引用），raw 属性页仅公共状态组。事件真实派发：WebComponent 跳过宿主三鼠标的组件内重复监听只走 .vamis-node，change 与任意 DOM CustomEvent 经 rendererApi.dispatch 单次并回写 name；audio/tasks/vamis 仅宿主鼠标无专有事件。运行时收口：Tasks 默认列名/状态/按钮/缺失配置与 load/submit 失败文案接入 18 个 Tasks.runtime.* 双语（同实例 zh↔en↔zh，失败行经 __errorKey 重译，切换语言内容未变时不重置本地 items），WebComponent 单次事件；Audio/WebComponent/VamisEmbed 源码核实无内置可见文案。词包每语言键数 Audio 18/Tasks 53/WebComponent 17/VamisEmbed 16（合计 104，含 Tasks 18 runtime）。9 个新测试文件（editor 7 文件 23 测 + SDK 2 文件 11 测）自然 RED→GREEN、4 组 A/B 与 B→A→B、Chromium 59/59 与双站 8 路由 15 张截图逐张查看；TODO 百分比不动。',
  },
  {
    id: 'B-Overlay', kind: 'heavy', stage: '反馈/其他',
    title: '重型弹层容器：Dialog / Drawer',
    rows: [145, 146], pre: ['G4'], lanes: '1–2（共享 Overlay 片段先串行抽取）',
    focus: 'B-Overlay 已完成（2 行、2 个最终单元与八项 Checklist 全部验收）：dialog / drawer 2 个独立 canonical 共用纯 overlay-properties.ts 片段（11 个共享属性规格、6 区域样式工厂、root selector 与双语合并工厂），共 36P（Dialog 19=13 auto+6 custom，Drawer 17=11 auto+6 custom）/10E（各 3 宿主鼠标 click/mouseenter/mouseleave + confirm/cancel 自派，payload 为弹层数据无 nativeEvent）/6 actions（各 confirm/cancel/setValue）/12S（各 6 个真实 themeCss 区域，states 仅 default，root 区域含 wrapperCustomStyle root selector，默认权重 important 压过基础皮肤）。新增 Dialog/Drawer meta+locale、contracts 注册纯导出、buildDialogPanel/buildDrawerPanel 静态面板（draggable/overlay 由 autoCollect 呈现供 A/B 差量），旧清单本无手写面板与 legacy 事件项。运行时补齐 OverlayHost 六区域 themeCss/wrapperCustomStyle/CustomStyle、遮罩 overlayClass、Dialog footerClassName、Drawer className 与内嵌 Dialog/Drawer.vue 同套皮肤消费；setValue/confirm/cancel 真实事件经 prevented 保持打开与单次派发。词包每语言各 56 键（合计 112），无新增 runtime 键，复用 core Dialog.title/Dialog.close/cancel/confirm；真实 VamisEditor 19/17 字段写回、undo/redo、A/B 与 B→A→B、Chromium 35/35 计算样式与双站 4 路由通过。TODO 百分比不动。',
  },
  {
    id: 'B-PageSvc', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '页面/服务/应用枢纽：Page / Service / App（CC-06 第 3 步）',
    rows: [1, 23, 17], pre: ['B-FormCore'], lanes: '2（page 单 lane；service/app 第二 lane，共享页面区域片段串行）',
    focus: 'B-PageSvc 已完成（3 行、3 个最终单元与八项 Checklist 全部验收）：page / app / service 3 个独立 canonical，共 71P（Page 31=18 auto+13 custom，App 25=15 auto+10 custom，Service 15=7 auto+8 custom）/16E（Page init/inited/pullRefresh + 3 宿主鼠标；App init + 3 宿主鼠标；Service init/fetchInited/fetchSchemaInited + 3 宿主鼠标）/9 actions（Page reload/setValue、App reload/refreshSchema/reloadSchema/setValue、Service reload/rebuild/setValue）/6S（仅 Page 6 个真实 useCustomStyle 区域 base/body/header/title/toolbar/aside，5 态，base 含 root 与 5 页面区域 selectors；App/Service 显式 styles:[]）。新增 Page/App/Service meta+locale 入纯索引；PagePlugin 改用 buildPagePanel + contractPanelLayout，PanelPlugin 自动注册 app/service 专用面板；删除 TYPE_EVENTS.page、BUILTIN_PLUGIN_EVENTS.page、PAGE_EVENTS、KNOWN_EVENT_EXTRAS 中 page 项与 builtins pagePanel 手写面板，Page 事件由契约接管并补齐 inited.error、去掉伪 nativeEvent；Service 事件改为真实 createVamisEvent/eventEvalData 并尊重 init prevented；三组件 init prevented 对齐，App 加载/404/面包屑 aria 与 Page/Service 失败文案接入 PAGE/APP/SERVICE runtime locale。真实 VamisEditor 31/25/15 字段逐项写回 undo/redo、A/B 与 B→A→B 均通过（Page 自动收集 initFetchOn、App showFullBreadcrumbPath、Service silentPolling），运行时事件/样式/i18n 证据见 §7.3 与主规格 §13；TODO 百分比不动。',
  },
  {
    id: 'B-TABLE', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '表格族：Table / Table2 / TableView',
    rows: [101, 102, 103], pre: ['G4', 'B-FormCore'], lanes: '2（共享列模型契约先串行，table/table2 与视图分 lane）',
    focus: 'B-TABLE 已完成（3 行、3 个最终单元与八项 Checklist 全部验收）：table / table2 / table-view 3 个独立 canonical，共 107P（68 auto + 39 custom，零 readonly；table 56=38+18、table2 43=26+17、table-view 8=4+4）/33E（table 12 自派+3 宿主鼠标、table2 12 自派+3 宿主鼠标、table-view 3 宿主鼠标；static-table 经 scenarioTypes 继承 table 全事件）/16 actions（table 9、table2 7、table-view 0）/显式 styles:[]（三个 SFC 均未调用 useCustomStyle，不伪造 themeCss/wrapperCustomStyle）。新增共享列模型片段 table-column-properties.ts（30 个列字段能力+选项词条、TABLE_COLUMNS_EDITOR_FIELD_KEYS label/name、tableColumnsEditorFields/createTableColumnsProperty/createTableColumnLocalePair 与 TableView 16 个列视图能力+createTableViewColumnLocalePair）并由 Table/Table2/TableView meta/locale 复用；重写 buildTablePanel、新增 buildTable2Panel/buildTableViewPanel（PANEL_BUILDERS 增 table2/table-view），columns 保留单个 list-items-editor 且 ListItemsEditor 支持 labelKey 双语，与 TableColumnPlugin __table-column 列节点面板职责分界；三组件入 DEFAULT_ENTRIES 纯入口。运行时 Table/Table2 内置文案接入 TABLE/TABLE2 runtime 词包（10/9 键，复用 core 既有键），ColumnToggler/TableHeadSearch/TableHeadFilter 经 runtimePrefix 随 locale 切换；33E 全部来源 contract（原无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 可删，event-actions.ts/builtins.ts 零改动）；真实 VamisEditor 107 字段逐项写回 undo/redo 与 3 组 A/B、B→A→B 全过，Chromium 38/38 与 12 张截图逐张查看全过；TODO 百分比不动。',
  },
  {
    id: 'B-CRUD', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: 'CRUD 枢纽（CC-06 第 4 步收口）',
    rows: [100], pre: ['B-TABLE', 'B-PageSvc'], lanes: '1–2（同一 CRUD 单元内按能力垂直切片串行）',
    focus: 'B-CRUD 已完成（1 行、1 个最终单元与八项 Checklist 全部验收）：crud 独立 canonical 共 56P（37 auto + 19 custom）/10E（selectedChange/columnToggled/rowClick/quickSaveSucc/quickSaveFail/quickSaveItemSucc/quickSaveItemFail 7 自派 + click/mouseenter/mouseleave 宿主鼠标；orderChange 因行拖拽排序未实现不宣称支持）/3 actions（submitQuickEdit/discardQuickEdit/cancelQuickEdit）/显式 styles:[]（CRUD.vue 未调用 useCustomStyle）。新增 CRUD.meta.ts/CRUD.locale.ts 入 DEFAULT_ENTRIES 纯导出，词包每语言 126 键含 9 个 CRUD.runtime.* 键与 CRUD.column.label/name；重写 crudPanelBodyBase 五页签为契约引用（columns 保留 list-items-editor 并支持列字段 labelKey，enlargeWithGallary 经 general 页签 autoCollect 呈现于其他属性供 A/B），新增 property-contract isPropertiesTab 对 general 主属性页支持；删除 event-actions.ts 的 CRUD_EVENTS、TYPE_EVENTS.crud、TYPE_EVENTS.crud2、BUILTIN_PLUGIN_EVENTS.crud 与 KNOWN_EVENT_EXTRAS 展开，crud2 回退 generic/none，submit legacy 保留。运行时新增 selectedChange 真实派发（selectedItems/selectedIndexes/unSelectedItems，Cards 模式经 host setter 单次触发不再透传 selectedChange）、CRUD 运行时内置文案接入 CRUD_RUNTIME_LOCALES 并复用 core 既有键（同实例 zh↔en↔zh 切换选中栏/清空/移除 aria/展开全部/加载更多/未提交栏/加载失败/API 必填提示）；真实 VamisEditor 56 字段逐项写回 undo/redo、A/B 与 B→A→B 全过，Chromium 17/17 与 5 张截图逐张查看；TODO 百分比不动。',
  },
  {
    id: 'B-Editor', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型编辑器：代码编辑器 / Diff 编辑器 / 富文本',
    rows: [52, 51, 77], pre: ['G4', 'B-FormCore'], lanes: '2（editor 与 diff-editor 共享 Monaco 片段串行，富文本另 lane）',
    focus: 'B-Editor 已完成（3 行、3 个最终单元与八项 Checklist 全部验收）：editor / diff-editor / input-rich-text 3 个独立 canonical 共 132P（96 auto + 36 custom）/16E（editor、diff-editor 各 change/focus/blur + 3 宿主鼠标；input-rich-text change + 3 宿主鼠标）/0S（三 SFC 均未调用 useCustomStyle，styles 显式 []）/0 专有 actions（clear/reset/focus/setValue 为全局 FormItem 动作）。新增同置 Editor/DiffEditor/InputRichText meta+locale 入 DEFAULT_ENTRIES 纯导出，词包每语言 101/93/91 键；新增三个静态 PANEL_BUILDERS 专用面板（contract refs，options JSON、intellisense 管道、editorDidMount 只读源码，其余 autoCollect），旧事件/面板本无删除项；运行时 Editor 全屏按钮接入双语 runtime 词包；InputRichText 真实接入 TinyMCE/Froala 动态编辑器与 change 事件，占位/加载失败/上传失败走双语 runtime 词包并保持显式占位不翻译；真实 VamisEditor 写回/undo、A/B 与 B→A→B 保真、36/36 Chromium 与 0 pageerror 全过；TODO 百分比不动。',
  },
  {
    id: 'B-Upload', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型上传：文件 / 图片 / Excel 解析',
    rows: [55, 59, 54], pre: ['G4'], lanes: '2（input-file/input-image 共享上传片段串行，excel 另 lane）',
    focus: 'B-Upload 已完成（3 行、3 个最终单元与八项 Checklist 全部验收）：input-file / input-image / input-excel 3 个独立 canonical 共 194P（153 auto + 41 custom；input-file 71=56+15、input-image 77=60+17、input-excel 46=37+9）/18E（file/image 各 change/remove/success/fail + 3 宿主鼠标；excel change + 3 宿主鼠标）/5 actions（file/image 各 clear；excel clear/reset/setValue）/0S（三 SFC 均未调用 useCustomStyle，styles 显式 []）。新增共享上传片段 upload-properties.ts（属性/事件/双语词包工厂），input-file/image 按 type 隔离专有字段，input-excel 新增专用面板；运行时收口 InputFile 默认文案与 InputExcel 占位/解析/错误提示为组件 runtime 双语词包，成功事件 payload 的 value/[name] 与输入框内文件快照对齐、InputExcel 补 setData 使 setValue 动作走通；真实 VamisEditor 写回/undo、A/B 与 B→A→B 保真、Chromium 与 0 pageerror 全过；TODO 百分比不动。',
  },
  {
    id: 'B-Combo', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型组合与向导：Combo / InputTable / Wizard',
    rows: [40, 82, 153], pre: ['B-FormCore', 'B-TABLE'], lanes: '2–3（各自独立 canonical 单元，共享嵌套行片段先抽）',
    focus: 'B-Combo 已完成（3 行、3 个最终单元与八项 Checklist 全部验收）：combo / input-table / wizard 3 个独立 canonical 共 185P（138 auto + 47 custom；combo 76=55+21、input-table 88=66+22、wizard 21=17+4）/38E（combo add/delete/dragEnd/tabsChange + 3 宿主鼠标 7；input-table 17 专有 + 3 宿主鼠标 20；wizard 8 专有 + 3 宿主鼠标 11）/22 actions（combo 4、input-table 10、wizard 8）/0S（三 SFC 均未调用 useCustomStyle，styles 显式 []）。共享嵌套行片段 nested-row-properties.ts（scaffold/addable/removable/draggable/minLength/maxLength/deleteApi/deleteConfirmText + 双语词条工厂，combo/input-table 复用；三者嵌套表单/校验统一复用 G4 FormItem/校验片段）先抽；重写 combo/input-table/wizard 三个旧手写面板为 contract refs，input-table/wizard 新接入 runtime 双语（序号/排序/重试/加载失败，默认按钮/步骤标题/失败提示），combo aria 改用 core 既有键；真实 VamisEditor 185 字段写回/undo、3 组 A/B 与 B→A→B、SDK 事件 payload/i18n、Chromium 与 0 pageerror 全过；TODO 百分比不动。',
  },
  {
    id: 'B-KV', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型键值：InputKV / InputKVS',
    rows: [48, 49], pre: ['B-FormCore'], lanes: '1（共享键值契约片段集中建设）',
    focus: 'B-KV 已完成（2 行、2 个最终单元与八项 Checklist 全部验收）：input-kv / input-kvs 2 个独立 canonical 共 111P（78 auto + 33 custom；input-kv 57=40+17、input-kvs 54=38+16）/12E（各 add/delete/dragEnd + 3 宿主鼠标）/6 actions（各 clear/reset/setValue）/0S（两 SFC 与 Combo 均未调用 useCustomStyle，styles 显式 []）。共享键值片段 key-value-properties.ts（14 个共享属性 + 各自专属键/值字段配置、事件/动作/双语词条工厂）先抽；新增 buildInputKvPanel/buildInputKvsPanel 为 contract refs + autoCollect；运行时修复 KV 动作在 Combo 表单值域的 setValue/reset 对象转换；真实 VamisEditor 111 字段写回/undo、2 组 A/B 与 B→A→B、SDK 事件 payload/动作/序列化/i18n、Chromium 与 0 pageerror 全过；TODO 百分比不动。',
  },
  {
    id: 'B-Builder', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '条件与 JSON Schema 构建器：ConditionBuilder / JsonSchema / JsonSchemaEditor',
    rows: [41, 96, 97], pre: ['G4', 'B-FormCore'], lanes: '2（condition-builder 单 lane，json-schema 两行共享片段另 lane）',
    focus: 'B-Builder 已完成（3 行、3 个最终单元与八项 Checklist 全部验收）：condition-builder / json-schema / json-schema-editor 3 个独立 canonical 共 119P（83 auto + 36 custom；condition-builder 42=29+13、json-schema 37=26+11、json-schema-editor 40=28+12）/9E（各 3 宿主鼠标，源码核实运行时无专有事件）/3 actions（condition-builder clear/reset/setValue）/0S（三个 SFC 族均未调用 useCustomStyle，styles 显式 []）。共享 JSON Schema 片段 json-schema-properties.ts（value 对象属性 + 双语词条/属性工厂）先抽；新增三个同置 meta/locale 入 DEFAULT_ENTRIES 纯导出（每语言 89/78/91 键，含 JsonSchema 6 runtime 与 JsonSchemaEditor 12 runtime 键）；新增 buildConditionBuilderPanel/buildJsonSchemaPanel/buildJsonSchemaEditorPanel 为 contract refs + autoCollect，value/fields/formula/resetValue/schema/definitions/disabledTypes 等复杂值走 JSON customField；core en-US 补齐 Condition.* 词条，JsonSchema/JsonSchemaEditor 居中固定文案接 runtime 词包，condition-builder 请选择复用 core Select.placeholder；真实 VamisEditor 119 字段写回/undo、3 组 A/B 与 B→A→B、9 宿主事件、SDK 编辑/动作/schema 结构/i18n、Chromium 68/68 与 15 张截图全过；TODO 百分比不动。',
  },
]

// 仅用于共享族标签 / Options 契约依赖标注；计数全部来自运行时读取，不从本表推断字段数。
const OPTIONS_CONSUMER_SET = new Set([
  'select', 'checkboxes', 'radios', 'button-group-select', 'list-select', 'chart-radios',
  'input-tag', 'picker', 'input-tree', 'tree-select', 'nested-select', 'transfer',
  'transfer-picker', 'tabs-transfer', 'tabs-transfer-picker',
])

// 额外宿主/共享件样式扫描映射（仅在该 token 未在 RENDERER_DEFS 命中文件时使用；路径相对 renderers/）。
const EXTRA_STYLE_FILES = {
  formitem: ['FormItem.vue'],
  popover: ['PopOverHost.vue'],
  toast: ['../ToastHost.vue'],
  badge: ['BadgeHost.vue'],
  options: [],
}

function parseArgs(argv) {
  const out = { check: false, out: defaultPlanPath, json: '' }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--check') out.check = true
    else if (arg === '--out') {
      if (!argv[i + 1]) throw new Error('--out 需要文件路径')
      out.out = path.resolve(argv[++i])
    } else if (arg === '--json') {
      if (!argv[i + 1]) throw new Error('--json 需要文件路径')
      out.json = path.resolve(argv[++i])
    } else {
      throw new Error(`未知参数：${arg}`)
    }
  }
  return out
}

function stripBackticks(s) {
  return String(s || '').replace(/`/g, '').trim()
}

function readTodoRows() {
  const text = fs.readFileSync(todoPath, 'utf8')
  const lines = text.split(/\r?\n/)
  const startIdx = lines.findIndex((l) => l.startsWith('## 实现复杂度评估'))
  if (startIdx < 0) throw new Error('未找到「## 实现复杂度评估」章节')
  let endIdx = lines.length
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (lines[i].startsWith('## ') || lines[i].trim() === '---') {
      endIdx = i
      break
    }
  }
  const section = lines.slice(startIdx, endIdx)
  const headerLine = section.find((l) => /^\|\s*#\s*\|/.test(l))
  if (!headerLine) throw new Error('未找到复杂度评估表头')
  const headers = headerLine.split('|').slice(1, -1).map((s) => s.trim())
  const col = (name) => {
    const idx = headers.indexOf(name)
    if (idx < 0) throw new Error(`复杂度表缺少列：${name}`)
    return idx
  }
  const cNum = col('#')
  const cCat = col('分类')
  const cName = col('组件')
  const cType = col('type')
  const cSide = col('侧栏')
  const cLevel = col('等级')
  const cAmis = col('Amis LOC')
  const cVamis = col('Vamis LOC')
  const cDeps = col('依赖')
  const cInteg = col('集成面')
  const cDesign = col('设计')

  const rows = []
  for (const line of section) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue
    const cells = line.split('|').slice(1, -1).map((s) => s.trim())
    const designMatch = cells[cDesign].match(/\[([^\]]*)\]\(([^)]+)\)/)
    const levelFull = cells[cLevel]
    const levelShort = levelFull.split(/\s+/)[0]
    rows.push({
      n: Number(cells[cNum]),
      category: cells[cCat],
      name: cells[cName],
      type: stripBackticks(cells[cType]),
      side: cells[cSide],
      levelFull,
      level: levelShort,
      amisLoc: Number(cells[cAmis]),
      vamisLoc: Number(cells[cVamis]),
      deps: Number(cells[cDeps]),
      integration: cells[cInteg],
      designText: designMatch ? designMatch[1] : '设计',
      designHref: designMatch ? designMatch[2] : '',
    })
  }
  rows.sort((a, b) => a.n - b.n)
  return rows
}

function walkFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walkFiles(full, predicate, out)
    else if (entry.isFile() && predicate(full)) out.push(full)
  }
  return out
}

function unwrapTs(node) {
  let cur = node
  while (
    cur &&
    (ts.isAsExpression(cur) ||
      ts.isSatisfiesExpression(cur) ||
      ts.isParenthesizedExpression(cur) ||
      ts.isTypeAssertionExpression(cur))
  ) {
    cur = cur.expression
  }
  return cur
}

function propNameText(propName, sf) {
  if (!propName) return ''
  if (ts.isIdentifier(propName) || ts.isStringLiteral(propName) || ts.isNumericLiteral(propName)) return propName.text
  return propName.getText(sf).replace(/^['"]|['"]$/g, '')
}

function scanVueStyleFile(full) {
  const text = fs.readFileSync(full, 'utf8')
  const scripts = [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
  const base = { calls: 0, keys: [], unresolved: false, mounted: false, wrapperEnabled: false }
  if (!scripts.includes('useCustomStyle') && !scripts.includes('CUSTOM_STYLE_CLASSES')) return base

  const sf = ts.createSourceFile(path.basename(full) + '.ts', scripts, ts.ScriptTarget.ES2022, true)
  const vars = new Map()
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue
    for (const d of st.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.initializer) vars.set(d.name.text, d.initializer)
    }
  }

  const resolveArray = (node, depth = 0) => {
    const n = node ? unwrapTs(node) : null
    if (!n || depth > 6) return null
    if (ts.isArrayLiteralExpression(n)) return n.elements
    if (ts.isIdentifier(n) && vars.has(n.text)) return resolveArray(vars.get(n.text), depth + 1)
    return null
  }

  const collectKeysFromArrayElements = (elements, into) => {
    for (const el of elements) {
      const eo = unwrapTs(el)
      if (!eo || !ts.isObjectLiteralExpression(eo)) continue
      for (const ep of eo.properties) {
        if (ts.isPropertyAssignment(ep) && propNameText(ep.name, sf) === 'key') {
          const v = unwrapTs(ep.initializer)
          if (v && ts.isStringLiteral(v)) into.add(v.text)
        }
      }
    }
  }

  const keys = new Set()
  for (const [name, init] of vars) {
    if (!name.includes('CUSTOM_STYLE_CLASSES')) continue
    const arr = resolveArray(init)
    if (arr) collectKeysFromArrayElements(arr, keys)
  }

  let calls = 0
  let unresolved = false
  let mounted = false
  let wrapperEnabled = false
  const localRefs = []

  const visit = (node) => {
    if (ts.isCallExpression(node) && node.expression.getText(sf).replace(/\s+/g, '') === 'useCustomStyle') {
      calls++
      const optNode = node.arguments[1] ? unwrapTs(node.arguments[1]) : null
      let wrapperDisabled = false
      if (optNode && ts.isObjectLiteralExpression(optNode)) {
        for (const p of optNode.properties) {
          if (!ts.isPropertyAssignment(p)) continue
          const pn = propNameText(p.name, sf)
          if (pn === 'classNames') {
            const arr = resolveArray(p.initializer)
            if (arr) collectKeysFromArrayElements(arr, keys)
            else {
              const un = unwrapTs(p.initializer)
              if (!(un && ts.isArrayLiteralExpression(un) && un.elements.length === 0)) unresolved = true
            }
          }
          if (pn === 'wrapperCustomStyle' && p.initializer.getText(sf).replace(/\s+/g, '').includes('=>undefined')) {
            wrapperDisabled = true
          }
        }
      }
      if (!wrapperDisabled) wrapperEnabled = true
      const parent = node.parent
      if (parent && ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name)) {
        for (const el of parent.name.elements) {
          const prop = el.propertyName ? propNameText(el.propertyName, sf) : (ts.isIdentifier(el.name) ? el.name.text : '')
          const local = ts.isIdentifier(el.name) ? el.name.text : ''
          if ((prop === 'themeClass' || prop === 'wrapperClass') && local) localRefs.push({ re: new RegExp(`\\b${local}\\b`, 'g'), min: 2 })
        }
      } else if (parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
        const local = parent.name.text
        localRefs.push({ re: new RegExp(`${local}\\s*\\.`, 'g'), min: 1 })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  for (const ref of localRefs) {
    if ((text.match(ref.re) || []).length >= ref.min) mounted = true
  }
  if (calls > 0 && /\bsetThemeClassName\s*\(/.test(text)) mounted = true
  return { calls, keys: [...keys].sort(), unresolved, mounted, wrapperEnabled }
}

function staticObjectKeyCount(tsSourceText, varName) {
  const sf = ts.createSourceFile('mod.ts', tsSourceText, ts.ScriptTarget.ES2022, true)
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue
    for (const d of st.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || d.name.text !== varName || !d.initializer) continue
      const init = unwrapTs(d.initializer)
      if (init && ts.isObjectLiteralExpression(init)) {
        let count = 0
        for (const p of init.properties) {
          if (ts.isSpreadAssignment(p)) return { count, exact: false }
          count++
        }
        return { count, exact: true }
      }
    }
  }
  return { count: 0, exact: false }
}

async function createViteAuditContext() {
  const requireEditor = createRequire(path.join(repo, 'packages/vamis-editor/package.json'))
  const vuePkgDir = path.dirname(requireEditor.resolve('vue/package.json'))
  const server = await createServer({
    root: repo,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
    plugins: [
      {
        name: 'vamis-contract-plan-module-resolve',
        enforce: 'pre',
        resolveId(source) {
          if (source === 'vue') return path.join(vuePkgDir, 'dist/vue.runtime.esm-bundler.js')
          if (source.endsWith('.vue')) return '\0vamis-contract-plan-stub-sfc'
          if (source.endsWith('.css')) return '\0vamis-contract-plan-stub-css'
          if (source === '@maxid-open/vamis-core') return path.join(repo, 'packages/vamis-core/src/index.ts')
          if (source === '@maxid-open/vamis/contracts') return path.join(repo, 'packages/vamis/src/contracts.ts')
          if (source === '@maxid-open/vamis-ui') return path.join(repo, 'packages/vamis-ui/src/index.ts')
          return null
        },
        load(id) {
          if (id === '\0vamis-contract-plan-stub-sfc') return 'export default { name: "ContractAuditStub" }'
          if (id === '\0vamis-contract-plan-stub-css') return 'export default {}'
          return null
        },
      },
    ],
    environments: {
      ssr: {
        resolve: {
          noExternal: [/packages\/vamis/, /vue\.runtime\.esm-bundler/, /pinia/],
        },
      },
    },
  })
  return server
}

function countPanelTabNodes(nodes, buckets) {
  if (!Array.isArray(nodes)) return
  for (const n of nodes) {
    if (!n || typeof n !== 'object') continue
    if (n.type === 'collapse' && Array.isArray(n.body)) {
      buckets.groups.push(typeof n.title === 'string' ? n.title : '')
      countPanelTabNodes(n.body, buckets)
      continue
    }
    if (Array.isArray(n.tabs)) {
      for (const childTab of n.tabs) {
        if (childTab && Array.isArray(childTab.body)) countPanelTabNodes(childTab.body, buckets)
      }
      continue
    }
    if (typeof n.name === 'string' && n.name.trim() !== '') buckets.fields.add(n.name)
    if (Array.isArray(n.body)) countPanelTabNodes(n.body, buckets)
  }
}

function findTabsNode(body) {
  if (!Array.isArray(body)) return null
  for (const n of body) {
    if (n && typeof n === 'object' && n.type === 'tabs' && Array.isArray(n.tabs)) return n
  }
  return null
}

function auditEditorPanel(pm, tokens) {
  const dedicatedFlags = tokens.map((t) => {
    try {
      return pm.hasDedicatedPanel(t) === true
    } catch {
      return false
    }
  })
  const dedCount = dedicatedFlags.filter(Boolean).length
  const dedicatedLabel = dedCount === tokens.length ? '专' : dedCount > 0 ? '部分专' : '非专'
  if (dedCount === 0) {
    return { dedicatedLabel, hasAnyDedicated: false, propText: '面P待核', appText: '面S待核', propFields: null, appFields: null, appGroups: null, buildFailed: false }
  }

  const propFields = new Set()
  const appFields = new Set()
  let appGroups = 0
  let buildFailed = false
  for (let i = 0; i < tokens.length; i++) {
    if (!dedicatedFlags[i]) continue
    try {
      const body = pm.buildPanelBody(tokens[i])
      const tabsNode = findTabsNode(body)
      const tabs = tabsNode ? tabsNode.tabs : []
      if (!tabs.length && Array.isArray(body)) {
        const b = { groups: [], fields: propFields }
        countPanelTabNodes(body, b)
        continue
      }
      for (const tab of tabs) {
        const id = tab?.__editorId || ''
        const title = tab?.title || ''
        const isAppearance = id ? id === 'appearance' : title === '外观'
        const isEvents = id ? id === 'events' : title === '事件'
        if (isEvents) continue
        const buckets = { groups: [], fields: isAppearance ? appFields : propFields }
        countPanelTabNodes(tab.body, buckets)
        if (isAppearance) appGroups += buckets.groups.length
      }
    } catch {
      buildFailed = true
    }
  }
  if (buildFailed) {
    return { dedicatedLabel, hasAnyDedicated: true, propText: '面P待核', appText: '面S待核', propFields: null, appFields: null, appGroups: null, buildFailed: true }
  }
  const multiNote = tokens.length > 1 ? '*' : ''
  return {
    dedicatedLabel,
    hasAnyDedicated: true,
    propText: `面P${propFields.size}${multiNote}`,
    appText: `面S${appGroups}组/${appFields.size}字段`,
    propFields: propFields.size,
    appFields: appFields.size,
    appGroups,
    buildFailed: false,
  }
}

async function collectContractDriftInput({
  contractsMod,
  coreMod,
  propMod,
  styleMod,
  pm,
  ev,
  panelsMod,
  managerMod,
  RENDERER_DEFS,
  scanFile,
}) {
  const candidateTokens = new Set()
  for (const def of RENDERER_DEFS) {
    candidateTokens.add(def.type)
    for (const alias of def.alias ? (Array.isArray(def.alias) ? def.alias : [def.alias]) : []) candidateTokens.add(alias)
  }
  for (const row of readTodoRows()) {
    for (const token of row.type.split('/')) candidateTokens.add(token.trim())
  }

  const foundByCanonical = new Map()
  for (const token of candidateTokens) {
    const lookup = contractsMod.getComponentContract(token)
    if (lookup.status === 'found') {
      const key = String(lookup.canonicalType).toLowerCase()
      if (!foundByCanonical.has(key)) {
        foundByCanonical.set(key, { canonicalType: lookup.canonicalType, requestedSet: new Set() })
      }
      foundByCanonical.get(key).requestedSet.add(lookup.requestedType)
    }
  }

  const canonicals = []
  for (const group of foundByCanonical.values()) {
    const canonicalLower = group.canonicalType.toLowerCase()
    const lookup = contractsMod.getComponentContract(group.canonicalType)
    if (lookup.status !== 'found') continue
    const contract = lookup.contract
    const localeLookup = contractsMod.getComponentContractLocales(group.canonicalType)
    const localeDiagnostics = contractsMod.validateComponentContractLocales(
      contract,
      localeLookup.status === 'found' ? localeLookup.locales : undefined,
    )

    const indexTypesSet = new Set([contract.type, group.canonicalType, ...group.requestedSet])
    for (const def of RENDERER_DEFS) {
      if (def.type.toLowerCase() !== canonicalLower) continue
      indexTypesSet.add(def.type)
      for (const alias of def.alias ? (Array.isArray(def.alias) ? def.alias : [def.alias]) : []) indexTypesSet.add(alias)
    }
    const indexTypes = [...indexTypesSet]
    const lookupsByType = {}
    for (const t of indexTypes) lookupsByType[t] = contractsMod.getComponentContract(t)

    const canonicalFiles = canonicalStyleScanFiles(
      canonicalLower,
      RENDERER_DEFS.filter((d) => d.type.toLowerCase() === canonicalLower).map((d) => d.file),
    )
    const keys = new Set()
    let calls = 0
    let mounted = false
    let wrapperEnabled = false
    let unresolved = false
    let filesExist = canonicalFiles.length > 0
    for (const rel of canonicalFiles) {
      const abs = path.resolve(renderersDir, rel)
      if (!fs.existsSync(abs)) {
        filesExist = false
        continue
      }
      const scan = scanFile(abs)
      scan.keys.forEach((k) => keys.add(k))
      calls += scan.calls
      if (scan.mounted) mounted = true
      if (scan.wrapperEnabled) wrapperEnabled = true
      if (scan.unresolved) unresolved = true
    }
    const runtimeStyles = {
      files: canonicalFiles,
      calls,
      keys: [...keys].sort(),
      mounted,
      wrapperEnabled,
      unresolved,
      canDetermine: filesExist && canonicalFiles.length > 0 && !unresolved,
    }

    for (const type of indexTypes) {
      if (!coreMod.resolveRenderer(type)) {
        coreMod.registerRenderer({ type, component: { name: `ContractDriftGuardStub_${type}` } })
      }
    }
    const eventCheckTypes = Array.isArray(contract.scenarioTypes)
      ? [...new Set([contract.type, ...contract.scenarioTypes])]
      : [...new Set([contract.type, ...indexTypes.filter((type) => pm.hasDedicatedPanel(type))])]
    const panels = []
    const events = []
    for (const type of eventCheckTypes) {
      const m = new managerMod.EditorManager({ autoFocus: true }, { type, label: 'DriftEventProbe' })
      const list = m.getPluginEvents(type)
      const resolvedEvents = ev.resolveEditorEvents({ type, includeGeneric: true })
      events.push({
        type,
        source: resolvedEvents.source,
        eventNames: (resolvedEvents.events || []).map((item) => item.eventName),
        eventOptionNames: ev.eventsForType(type).map((item) => item.name),
        managerEvents: list ? list.map((item) => item.eventName) : undefined,
      })
    }
    for (const type of indexTypes) {
      if (!pm.hasDedicatedPanel(type)) continue
      let rawBody
      let buildBody
      let buildError
      try {
        rawBody = pm.buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false }) || []
        buildBody = pm.buildPanelBody(type) || []
      } catch (err) {
        buildError = err?.message || String(err)
        rawBody = []
        buildBody = []
      }

      const resolvedProps = propMod.resolveEditorProperties({ type })
      const propCompose = propMod.composePropertyContractPanel(rawBody, resolvedProps.properties, {
        type,
        autoCollect: true,
        enabled: resolvedProps.source === 'contract' || resolvedProps.source === 'host',
        strict: false,
      })
      const resolvedStyles = styleMod.resolveEditorStyles({ type })
      const styleCompose = styleMod.composeStyleContractPanel(propCompose.body, resolvedStyles.styles, {
        type,
        autoCollect: true,
        enabled: resolvedStyles.source === 'contract' || resolvedStyles.source === 'host',
        strict: false,
      })

      let managerBody = []
      let managerError
      const managerPropertyDiagnostics = []
      const managerStyleDiagnostics = []
      const managerEventDiagnostics = []
      try {
        const manager = new managerMod.EditorManager({ autoFocus: true }, { type, label: 'DriftPanelProbe' })
        manager.buildPanels()
        manager.getPluginProperties(type)
        manager.getPluginStyles(type)
        manager.getPluginEvents(type)
        const panel = manager.state.panels.find((item) => item.key === 'config')
        managerBody = Array.isArray(panel?.body) ? panel.body : []
        managerPropertyDiagnostics.push(...manager.getPropertyContractDiagnostics())
        managerStyleDiagnostics.push(...manager.getStyleContractDiagnostics())
        managerEventDiagnostics.push(...manager.getEventContractDiagnostics())
      } catch (err) {
        managerError = err?.message || String(err)
      }

      panels.push({
        type,
        rawBody,
        buildBody,
        buildError,
        propertyDiagnostics: propCompose.diagnostics,
        styleDiagnostics: styleCompose.diagnostics,
        styleConsumed: styleCompose.consumed,
        managerError,
        managerBody,
        managerPropertyDiagnostics,
        managerStyleDiagnostics,
        managerEventDiagnostics,
        legacyFieldKeys: (pm.legacyFieldsForPanel(type) || []).map((f) => f.key),
        typePropKeys: (panelsMod.typeProps[type] || []).map((f) => f.key),
        fieldsForTypeKeys: panelsMod.fieldsForType(type).map((f) => f.key),
        rawPropertyFieldNames: collectPropertyFieldNames(rawBody),
      })
    }

    canonicals.push({
      canonicalType: contract.type,
      contract,
      contractLookup: lookup,
      indexTypes,
      lookupsByType,
      localeStatus: localeLookup.status,
      localeDiagnostics,
      runtimeStyles,
      panels,
      events,
      expectedEventsByType: Object.fromEntries(
        eventCheckTypes.map((type) => [type, contractsMod.selectContractEvents(contract, type).map((item) => item.eventName)]),
      ),
    })
  }
  return { canonicals }
}

async function collectAuditData() {
  const server = await createViteAuditContext()
  try {
    const [catalogsMod, defsMod, contractsMod, pm, ev] = await Promise.all([
      server.ssrLoadModule('/packages/vamis-core/src/schema-type-catalogs.ts'),
      server.ssrLoadModule('/packages/vamis/src/renderer-defs.ts'),
      server.ssrLoadModule('/packages/vamis/src/contracts.ts'),
      server.ssrLoadModule('/packages/vamis-editor/src/panel-metadata.ts'),
      server.ssrLoadModule('/packages/vamis-editor/src/event-actions.ts'),
    ])
    const coreMod = await server.ssrLoadModule('/packages/vamis-core/src/index.ts')
    const propMod = await server.ssrLoadModule('/packages/vamis-editor/src/property-contract.ts')
    const styleMod = await server.ssrLoadModule('/packages/vamis-editor/src/style-contract.ts')
    const panelsMod = await server.ssrLoadModule('/packages/vamis-editor/src/panels.ts')
    await server.ssrLoadModule('/packages/vamis-editor/src/builtins.ts')
    const managerMod = await server.ssrLoadModule('/packages/vamis-editor/src/manager.ts')
    const TYPE_CATALOGS = catalogsMod.TYPE_CATALOGS || {}
    const RENDERER_DEFS = Array.isArray(defsMod.RENDERER_DEFS) ? defsMod.RENDERER_DEFS : []

    const catalogLowerMap = new Map()
    for (const key of Object.keys(TYPE_CATALOGS)) {
      const lk = key.toLowerCase()
      if (!catalogLowerMap.has(lk)) catalogLowerMap.set(lk, [])
      catalogLowerMap.get(lk).push(key)
    }
    const lookupCatalog = (token) => {
      if (Object.prototype.hasOwnProperty.call(TYPE_CATALOGS, token)) return { key: token, catalog: TYPE_CATALOGS[token] }
      const lk = token.toLowerCase()
      const candidates = catalogLowerMap.get(lk) || []
      if (candidates.length >= 1) return { key: candidates[0], catalog: TYPE_CATALOGS[candidates[0]] }
      return { key: null, catalog: null }
    }

    const tokenToDef = new Map()
    const ambiguousTokens = new Set()
    const registerToken = (tok, def) => {
      const key = tok.toLowerCase()
      if (tokenToDef.has(key) && tokenToDef.get(key).type !== def.type) ambiguousTokens.add(key)
      tokenToDef.set(key, def)
    }
    for (const d of RENDERER_DEFS) {
      registerToken(d.type, d)
      const aliases = d.alias ? (Array.isArray(d.alias) ? d.alias : [d.alias]) : []
      for (const a of aliases) registerToken(a, d)
    }

    const vueFiles = walkFiles(renderersDir, (f) => f.endsWith('.vue'))
    const styleCache = new Map()
    const scanFile = (absPath) => {
      if (!styleCache.has(absPath)) styleCache.set(absPath, scanVueStyleFile(absPath))
      return styleCache.get(absPath)
    }
    let renderersUseCustomStyleFiles = 0
    let renderersMountedFiles = 0
    for (const f of vueFiles) {
      const r = scanFile(f)
      if (r.calls > 0) renderersUseCustomStyleFiles++
      if (r.mounted) renderersMountedFiles++
    }

    const panelSrc = fs.readFileSync(path.join(repo, 'packages/vamis-editor/src/panel-metadata.ts'), 'utf8')
    const buildersStatic = staticObjectKeyCount(panelSrc, 'PANEL_BUILDERS')
    const aliasesStatic = staticObjectKeyCount(panelSrc, 'PANEL_ALIASES')

    const todoRows = readTodoRows()
    const audited = []
    for (const row of todoRows) {
      const tokens = row.type.split('/').map((s) => s.trim()).filter(Boolean)
      const tokenDefs = tokens.map((t) => tokenToDef.get(t.toLowerCase()) || null)
      const canonicals = [...new Set(tokenDefs.filter(Boolean).map((d) => d.type))]
      const unitKey = canonicals.length ? canonicals.slice().sort().join('+') : `contract:${tokens[0].toLowerCase()}`
      const isFormItem = tokenDefs.some((d) => d && d.isFormItem === true) || ['formitem', 'control', 'fieldset', 'group', 'input-group', 'input-sub-form'].includes(row.type.toLowerCase())

      const contractLookups = tokens.map((t) => contractsMod.getComponentContract(t))
      const foundContracts = contractLookups.filter((c) => c && c.status === 'found')
      const sharedContract = foundContracts.length === tokens.length && foundContracts.length > 0 &&
        new Set(foundContracts.map((c) => String(c.canonicalType).toLowerCase())).size === 1
          ? foundContracts[0].contract
          : null
      const unsupportedContract = contractLookups.some((c) => c && c.status === 'unsupported')
      const contractPropNames = sharedContract && Array.isArray(sharedContract.properties) ? sharedContract.properties.map((p) => p.name) : []
      const contractStyleCount = sharedContract && Array.isArray(sharedContract.styles) ? sharedContract.styles.length : 0

      const propSeedKeys = new Set()
      const eventSeedKeys = new Set()
      const actionSeedKeys = new Set()
      let seedHitTokens = 0
      for (const t of tokens) {
        const hit = lookupCatalog(t).catalog
        if (!hit) continue
        seedHitTokens++
        Object.keys(hit.properties || {}).forEach((k) => propSeedKeys.add(k))
        Object.keys(hit.events || {}).forEach((k) => eventSeedKeys.add(k))
        Object.keys(hit.actions || {}).forEach((k) => actionSeedKeys.add(k))
      }
      const multiMark = tokens.length > 1 ? '*' : ''
      const partialSeed = seedHitTokens > 0 && seedHitTokens < tokens.length
      const seedPText = seedHitTokens === 0 ? '种P无' : `种P${propSeedKeys.size}${partialSeed ? '缺' : ''}${multiMark}`
      const seedEStr = seedHitTokens === 0 ? '无' : `${eventSeedKeys.size}${partialSeed ? '缺' : ''}${multiMark}`
      const seedAStr = seedHitTokens === 0 ? '无' : `${actionSeedKeys.size}${partialSeed ? '缺' : ''}${multiMark}`

      const evAll = tokens.map((t) => ev.resolveEditorEvents({ type: t, includeGeneric: true }))
      const evStrict = tokens.map((t) => ev.resolveEditorEvents({ type: t, includeGeneric: false }))
      const sources = [...new Set(evAll.map((r) => r.source))]
      let eventSourceLabel
      if (sources.length === 1) {
        const src = sources[0]
        const sameCount = evAll.every((r) => (r.events || []).length === (evAll[0].events || []).length)
        const count = (evAll[0].events || []).length
        if (src === 'contract' && tokens.length === 1) {
          const names = (evAll[0].events || []).map((e) => e.eventName).join('/')
          eventSourceLabel = count > 0 ? `${src} ${count}(${names})` : `${src} 0`
        } else {
          eventSourceLabel = `${src} ${sameCount ? count : evAll.map((r) => (r.events || []).length).join('/')}`
        }
      } else {
        eventSourceLabel = tokens.map((t, i) => `${t}:${evAll[i].source}${(evAll[i].events || []).length}`).join('/')
      }
      const rowEventSource = sources.length === 1 ? sources[0] : 'mixed'
      const genericFallbackNoneStrict = evAll.every((r, i) => r.source !== 'generic' || (evStrict[i].source === 'none' && (evStrict[i].events || []).length === 0))

      const panelInfo = auditEditorPanel(pm, tokens)

      // 运行时样式挂载：按 RENDERER_DEFS 映射文件；无注册映射的宿主/共享入口用 EXTRA_STYLE_FILES 补充。
      const mappedFiles = new Set()
      const mappedFromRegistry = new Set()
      for (let i = 0; i < tokens.length; i++) {
        const d = tokenDefs[i]
        if (!d) continue
        if (!mappedFiles.has(d.file)) {
          mappedFiles.add(d.file)
          mappedFromRegistry.add(d.file)
        }
      }
      const extraFallbackFiles = new Set()
      for (const t of tokens) {
        const extras = EXTRA_STYLE_FILES[t.toLowerCase()]
        if (extras && !tokenDefs[tokens.indexOf(t)]) {
          for (const f of extras) {
            extraFallbackFiles.add(f)
            mappedFiles.add(f)
          }
        }
      }
      const styleKeys = new Set()
      let styleMounted = false
      let styleWrapper = false
      let styleUnresolved = false
      let styleCalls = 0
      for (const relFile of mappedFiles) {
        const abs = path.resolve(renderersDir, relFile)
        if (!fs.existsSync(abs)) throw new Error(`样式扫描映射文件不存在：${relFile}（行 #${row.n} ${row.type}）`)
        const r = scanFile(abs)
        styleCalls += r.calls
        r.keys.forEach((k) => styleKeys.add(k))
        if (r.mounted) styleMounted = true
        if (r.wrapperEnabled) styleWrapper = true
        if (r.unresolved) styleUnresolved = true
      }
      const runtimePart = styleMounted
        ? `运行挂k${styleUnresolved ? '待核' : styleKeys.size}${styleWrapper ? '·w' : ''}`
        : '运行未发现/待核'
      const contractSPart = sharedContract ? `契S${contractStyleCount}` : '契S—'
      const contractPPart = sharedContract
        ? `契P${contractPropNames.length}(${contractPropNames.join('/')})`
        : (unsupportedContract ? '契P不支持' : '契P—')

      audited.push({
        ...row,
        tokens,
        canonicals,
        unitKey,
        isFormItem,
        registryMatched: tokenDefs.every(Boolean),
        ambiguous: tokens.some((t) => ambiguousTokens.has(t.toLowerCase())),
        contractFound: !!sharedContract,
        contractCanonical: sharedContract ? sharedContract.type : null,
        contractPropCount: contractPropNames.length,
        contractStyleCount: sharedContract ? contractStyleCount : null,
        contractUnsupported: unsupportedContract,
        seedHitTokens,
        seedPCount: seedHitTokens === 0 ? null : propSeedKeys.size,
        seedECount: seedHitTokens === 0 ? null : eventSeedKeys.size,
        seedACount: seedHitTokens === 0 ? null : actionSeedKeys.size,
        pText: `${contractPPart} · ${seedPText} · ${panelInfo.propText}${panelInfo.hasAnyDedicated ? `(${panelInfo.dedicatedLabel})` : '(非专)'}`,
        eText: `${eventSourceLabel} · 种E${seedEStr} · 种A${seedAStr}`,
        eventSource: rowEventSource,
        genericFallbackNoneStrict,
        sText: `${contractSPart} · ${runtimePart}`,
        appText: panelInfo.hasAnyDedicated ? `${panelInfo.appText}${panelInfo.dedicatedLabel !== '专' ? `(${panelInfo.dedicatedLabel})` : ''}` : `面S待核(非专)`,
        dedicatedPanelLabel: panelInfo.dedicatedLabel,
        hasDedicatedPanel: panelInfo.hasAnyDedicated,
        panelPropFields: panelInfo.propFields,
        panelAppFields: panelInfo.appFields,
        panelAppGroups: panelInfo.appGroups,
        panelBuildFailed: panelInfo.buildFailed,
        styleFiles: [...mappedFiles].sort(),
        registryStyleFiles: [...mappedFromRegistry].sort(),
        extraStyleFiles: [...extraFallbackFiles].sort(),
        styleMounted,
        styleKeyCount: styleUnresolved ? null : styleKeys.size,
        styleWrapper,
        styleCalls,
        styleUnresolved,
      })
    }

    const meta = {
      buildersStaticCount: buildersStatic.count,
      buildersStaticExact: buildersStatic.exact,
      aliasesStaticCount: aliasesStatic.count,
      aliasesStaticExact: aliasesStatic.exact,
      dedicatedPanelTypesCount: pm.dedicatedPanelTypes().length,
      rendererVueFilesTotal: vueFiles.length,
      renderersUseCustomStyleFiles,
      renderersMountedFiles,
      catalogKeyCount: Object.keys(TYPE_CATALOGS).length,
      rendererDefCount: RENDERER_DEFS.length,
    }
    const driftInput = await collectContractDriftInput({
      contractsMod,
      coreMod,
      propMod,
      styleMod,
      pm,
      ev,
      panelsMod,
      managerMod,
      RENDERER_DEFS,
      scanFile,
    })
    return { audited, meta, todoRows, driftInput }
  } finally {
    await server.close()
  }
}

function extractStatuses(existingText) {
  const map = new Map()
  if (!existingText) return map
  for (const line of existingText.split('\n')) {
    if (!line.startsWith('| `CCP-')) continue
    const cells = line.split('|').slice(1, -1).map((s) => s.trim())
    const idMatch = (cells[0] || '').match(/`CCP-(\d{3})`/)
    if (!idMatch) continue
    const n = Number(idMatch[1])
    const status = cells[cells.length - 1]
    if (!STATUS_VALUES.has(status)) {
      throw new Error(`计划执行表 CCP-${String(n).padStart(3, '0')} 的状态「${status}」非法，允许值：${[...STATUS_VALUES].join('/')}`)
    }
    map.set(n, status)
  }
  return map
}

function extractRecordsBlock(existingText) {
  if (!existingText) return null
  const start = existingText.indexOf(RECORDS_START)
  const end = existingText.indexOf(RECORDS_END)
  if (start < 0 || end < start) return null
  return existingText.slice(start, end + RECORDS_END.length)
}

function renderRecordsBlock(existingText) {
  const existingRows = new Map()
  const existingBlock = extractRecordsBlock(existingText)
  if (existingBlock) {
    for (const line of existingBlock.split('\n')) {
      const match = line.match(/^\|\s*([A-Z][A-Za-z0-9-]*)\s*\|/)
      if (match) existingRows.set(match[1], line)
    }
  }
  const lines = [
    RECORDS_START,
    '| 批次 | AI 耗时估算口径 | 实际 AI 分钟 | 根 test / typecheck | 证据（提交/报告/截图路径） | 收口日期 |',
    '|------|-----------------|--------------|----------------------|---------------------------|----------|',
  ]
  for (const b of BATCH_DEFS) {
    lines.push(existingRows.get(b.id) || `| ${b.id} | 审计后待测 | 待测 | 待测 | 待补 | 待填 |`)
  }
  lines.push(RECORDS_END)
  return lines.join('\n')
}

function countBy(items, keyFn) {
  const out = {}
  for (const item of items) {
    const k = keyFn(item)
    out[k] = (out[k] || 0) + 1
  }
  return out
}

const ccpId = (n) => `CCP-${String(n).padStart(3, '0')}`

// 平台批 G0–G3D 均有完整证据并默认勾选；组件级 N/A 项写明边界，不冒充各 CCP 组件全量验收。
const PLATFORM_CHECKLIST_TEXTS = {
  G0: {
    props: '**属性结构校验基线（平台项）**：`validateContract` 的 properties/options/defaultValue 结构校验（含合法 `false`/`0`/`\'\'`/`null` 不误杀）RED→GREEN 通过。组件属性写回：N/A（平台批 0 组件行，不迁移组件属性）。',
    events: '**事件契约结构基线（平台项）**：`validateContract` events/dataSchema 结构与必需 locale 键推导校验通过。组件运行时事件 payload：N/A（平台批 0 组件行，事件来源接管自 G1 后各组件批与 P-ACT 验证）。',
    styles: '**样式契约结构基线（平台项）**：`validateContract` styles/className/states/capabilities/selectors 结构校验通过。运行时计算样式：N/A（平台批 0 组件行，计算样式在 G2 夹具/Action pilot 实测）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（纯校验）**：`validateComponentContractLocales` 直接读原始两语言包校验非空、键集合与插值参数一致（不被 core 中文回退掩盖）；纯函数不注册 locale、导入 `contracts` 不拉 SFC/editor。',
    upgrade: '**协议与索引基座（A/B 组件升级 N/A）**：本批固化 `protocol: 1` 与索引冲突显式拒绝（冲突键 `unsupported` 带诊断、不后写覆盖、其余类型仍 `found`）；组件面板 A/B 升级在 G2 与后续批次实测，本批不冒充组件 A/B 验收。',
    cleanup: '**审计/校验工具固化（组件旧清单删除 N/A）**：交付 `component-contract-plan.mjs` 与 `--check`（155 完整性、批次/canonical 不拆、CC-06 顺序）且不接入根 test；平台批不占组件行，无组件手写面板/legacy 清单可删。',
    gates: '**根 test / typecheck / 计划校验**：根 `pnpm test` **3082/3082**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 通过（见 §7.3 G0 行记录）。',
    writeback: '**状态与证据回写（平台项）**：§6 不占组件行（N/A 组件状态列）；§7.3 G0 行已回写 AI 耗时口径、根 test/typecheck/守卫证据与收口日期 `2026-12-26`，CONTEXT 平台进度已记录。',
  },
  G1: {
    props: '**number 通用属性写回 / undo（平台夹具实测）**：顶层 `number` + `auto` → `input-number`；`0`/正数/负数/小数写回、清空写 `undefined`/删字段而非 `0`、undo/redo 精确恢复、`defaultValue` 仅作缺省提示不写 Schema、`NaN`/字符串当前值与 `object`/`array`/`schema` 误配 auto 走只读保护，经真实 `SchemaControls`/`VamisEditor` DOM 测试通过（具体见 `contract-number-property.test.ts`）。组件行属性迁移：N/A（0 组件行）。',
    events: '**事件影响面回归（平台项）**：本批只扩展属性适配器、不改事件契约或派发（N/A 新增事件 payload 验收）；既有事件来源与面板测试随 editor/根测试全量回归无回退。',
    styles: '**样式影响面回归（平台项）**：本批不改样式契约与运行时挂载（N/A 新增样式计算值验收）；既有外观面板与样式测试回归无回退。',
    i18n: '**zh-CN / en-US 与宿主覆盖（回归）**：复用既有 `contract-property` 与只读保护词包，无新增未翻译硬编码；既有双语与宿主覆盖测试随根 `pnpm test` 3082/3082 回归通过。',
    upgrade: '**通用升级与 B→A→B 保真（平台夹具）**：number 契约经通用属性组合路径注入面板且不污染 A 契约源；B→A→B 往返未知字段/既有属性保真由通用升级与 roundtrip 测试回归覆盖。',
    cleanup: '**旧清单处理（平台边界）**：本批只补通用 number 自动适配能力，不新增组件手写清单迁入（组件旧手写项删除 N/A，归各组件批）；`auto` 收集与手写槽位去重/冲突诊断测试通过。',
    gates: '**根 test / typecheck / 计划校验**：根 `pnpm test` **3082/3082**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 通过（见 §7.3 G1 行记录）。',
    writeback: '**状态与证据回写（平台项）**：§6 不占组件行（N/A 组件状态列）；§7.3 G1 行已回写证据文件与收口日期 `2026-12-26`。',
  },
  G2: {
    props: '**样式面板写回 / undo（平台框架）**：样式控件写入 `themeCss`/`wrapperCustomStyle` 目标键，undo/redo 精确恢复，组合后无同名字段/重复组，`contract-style` 引用与手写 `iconSize` extra 共存正确（`style-contract*.test.ts`）。组件新增业务属性迁移：N/A（仅 className 最小样式 pilot）。',
    events: '**事件影响面回归（平台项）**：本批为通用样式框架（N/A 组件事件契约迁移）；事件来源与 Manager 事件面板测试随 editor 465/465 回归无回退。',
    styles: '**真实计算样式（Chromium `getComputedStyle` 实测）**：Action 背景 `rgb(255, 255, 255)` → `rgb(26, 43, 60)`，undo 回白且去 class、redo 恢复且保留 `<style>` 规则；独立 fixture 背景 `rgba(0, 0, 0, 0)` → `rgb(26, 43, 60)` 同样通过 undo/redo。仅证明平台机制与 `className` pilot，不代表 Button 全量样式收口。',
    i18n: '**zh-CN / en-US 与宿主覆盖（样式面板）**：`localizeStyleContractPanel` 同实例切语言更新样式组 title、selector label、能力与状态标题而 Schema/rightTab/选中/collapse/undo 不变；`className` 区域与 selector 词包过 locale 校验与宿主优先级测试。',
    upgrade: '**A/B 或等效升级（样式区域）**：契约+词包 A/B 实验（B 新增未在布局引用的 `accentSurfaceClassName` 区域）验证 A 不出现、B 自动出现一次并中英文切换；`composeStyleContractPanel` 重组合幂等。组件全量属性升级 B→A→B 归 P-ACT。',
    cleanup: '**旧清单删除（仅限 G2 pilot 范围）**：`buildButtonPanel` 已删除手写 `themeBaseGroup` 与 `singleCssGroup` 并改为带 `iconSize` extra 的 `contract-style` 引用，className 基础组与 `自定义样式` 组/root/span 编辑器各一份；`iconClassName` 与其余手写外观清理未做，留 P-ACT（不在本项冒领）。',
    gates: '**根 test / typecheck / 计划校验**：editor **465/465**（原 446 全保留）、根 `pnpm test` **3082/3082**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 通过（见 §7.3 G2 行记录）。',
    writeback: '**状态与证据回写（平台项）**：§6 不占组件行，#16/#18 保持 `进行中`（未因 pilot 提前标完成）；§7.3 G2 行已回写测试与 Chromium 实测证据、收口日期 `2026-12-26`。',
  },
  G3: {
    props: '**语言切换对 Schema/撤销栈无副作用（平台项）**：同实例 zh→en→zh 切换不改变 Schema、选中节点与撤销栈（已由 `action-runtime-locale-editor.test.ts` 等验证）。新增组件属性迁移：N/A（0 组件行）。',
    events: '**事件来源漂移守卫（平台项）**：found canonical 的契约事件来源必须为 `contract`、事件名无重复且与契约集合一致、无 legacy/generic 混入与多余菜单项，夹具证明真实漂移 exit 1；不在本项冒领组件事件 payload 全量复核（P-ACT 单列）。',
    styles: '**样式契约漂移守卫（平台项）**：`contract-style` 引用解析/重复/丢失诊断与契约 `styles[].className` 对照 AST 运行时挂载核对上线（不可判定挂载列 `待核` 不误报），夹具测试通过；不冒充 Button 全量计算样式验收（归 P-ACT）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（运行时机制 + Action 验证载体）**：`registerComponentRuntimeLocales` 按包身份+规范化 locale 去重 `extendLocale(..., false)`，宿主预置不覆盖、宿主后续覆盖优先、`env.translate` 优先/插值/缺失回退；`Action.runtime.failed`（zh「操作失败」/en「Operation failed」）在 VamisRoot、SDK embed（updateProps zh↔en、双实例隔离）、lazy 分块与 VamisEditor 真实点击验证。Button 其余内置文案核对留 P-ACT。',
    upgrade: '**升级与回退回归（平台项）**：通用运行时 locale 机制与漂移守卫不改变契约索引升级语义；既有 A/B 与 B→A→B 契约测试随 editor **476/476** 全量回归通过。',
    cleanup: '**旧硬编码清单收敛（平台载体范围）**：Action 两处 catch 非 `Error` 兜底硬编码中文收敛为稳定 key `Action.runtime.failed`（`Error.message` 与用户 `confirmText` 不覆盖）；本批无组件 legacy 事件清单可删（N/A）。',
    gates: '**根 test / typecheck / 计划校验**：根 `pnpm test` **3082/3082**、editor **476/476**、SDK **1037/1037**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 与 dist SDK Chromium 实测（宿主预置保留、双实例隔离、pageerror 0）通过（见 §7.3 G3 行记录）。',
    writeback: '**状态与证据回写（平台项）**：§6 #16/#18 保持 `进行中`；§7.3 G3 行已回写实际 AI 分钟（`合计 25（墙钟 25，1 lane）`）与证据、收口日期 `2026-12-26`，CONTEXT 已回写。',
  },
  G3D: {
    props: '**属性与状态保真（已验收）**：G3D-a/b/c 公共控件切语言不改 Schema、Manager、选中、rightTab 或 undo，未提交草稿保持；真实 Chromium 双实例验证动作弹窗取消零写入、确认真实写 `onEvent` 且 undo 精确恢复。组件专有属性迁移归各 CCP 批。',
    events: '**事件面板与 dataSchema 变量提示（已验收）**：事件公共 UI 双语，数组 dataSchema 深拷贝并只翻译 title；动作弹窗按当前事件显示只读变量路径与标题，Action `context.nativeEvent` 提示和真实 `${event.context.nativeEvent.type}` payload 一致。函数型 dataSchema 无 Manager 上下文时不调用、不伪造。',
    styles: '**外观/主题公共控件（已验收）**：ThemeColor/BoxModel/Shadow/Font/ThemeBaseFields/CssCodeEditor 公共文案统一为 Editor.*；双实例已打开浮层语言隔离，token/CSS 值不翻译。组件级全状态计算样式仍由各 CCP 批验收。',
    i18n: '**统一词包、翻译器与存量守卫（已验收）**：EDITOR_LOCALES 575 个稳定键，zh/en 键集、非空和插值一致；主壳、公共弹窗、Theme/API/remark/KV/List、桌面与 iframe 画布使用同一实例翻译器，宿主覆盖优先。',
    upgrade: '**升级与业务值边界（已验收）**：业务 label/title、actionType、eventName、属性路径和 default 不被界面翻译改写；组件专有 A/B 契约升级继续在各 CCP 批执行。',
    cleanup: '**私有通道与存量清理（已验收）**：生产 extendLocale 白名单为空，makeTranslator/provideEnv 使用精确白名单；49 个存量文件 2278 处中文建立只减不增基线，新文件未登记硬编码中文直接失败，存量由 CCP 批递减。',
    gates: '**全量门禁（已验收）**：根 `pnpm test` **3140/3140**、无排除 editor **103 文件 / 560 测试**、`pnpm typecheck` **0**、`pnpm contract:plan:check`、i18n guard 与 `git diff --check` 全过；真实 Chromium 双实例矩阵 **19/19**、0 pageerror。',
    writeback: '**状态与证据回写（已验收）**：G3D-a/b/c 范围、守卫基线、变量提示与 Chromium 报告已写入规格、计划 §7.3/§7.4 和 CONTEXT；八项 Checklist 统一勾选，下一阶段恢复 P-ACT。',
  },
}

const STANDARD_BATCH_CHECKLIST_TEXTS = {
  props: '**属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。',
  events: '**事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。',
  styles: '**样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。',
  i18n: '**zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。',
  upgrade: '**A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。',
  cleanup: '**旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。',
  gates: '**根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。',
  writeback: '**状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。',
}

const BATCH_CHECKLIST_OVERRIDES = {
  'B-DispBadge': {
    props: "**属性真实写回 / undo（已验收）**：8 个独立 canonical 共 **72** 属性（**53 auto + 19 custom**，无 readonly 声明；复杂对象/数组以 JSON custom 保真）：`color` 4（3 auto+1 custom：value/name/defaultColor/showValue）、`number` 9（6 auto+3 custom：value/name/precision/prefix/suffix/affix/percent/kilobitSeparator/unitOptions，percent 支持 true/false/小数位）、`icon` 4（3 auto+1 custom：icon/vendor/iconContent/badge）、`progress` 15（12 auto+3 custom：value/name/source/mode/showLabel/valueTpl/strokeWidth/stripe/animate/gapDegree/gapPosition/map/threshold/showThresholdText/progressClassName）、`qrcode` 18（16 auto+2 custom：value/name/source/placeholder/qrcodeClassName/codeSize/backgroundColor/foregroundColor/level/mode/imageSettings/eyeType/eyeBorderColor/eyeBorderSize/eyeInnerColor/pointType/pointSize/pointSizeRandom；qr-code 为 scenarioTypes alias）、`barcode` 4（2 auto+2 custom：value/name/source/options）、`status` 7（2 auto+5 custom：value/name/data/placeholder/source/map/labelMap）、`tag` 11（9 auto+2 custom：label/value/name/displayMode/color/icon/closeIcon/closable/checkable/checked/disabled）。NON_PROPERTY 与属性零交集，未消费字段（color 的 source/placeholder/tpl/format/kilobitSeparator/defaultValue、number 的 source/format/tpl/defaultValue、progress 的 placeholder/progressBarClassName、qrcode 的 qrcode/defaultValue、barcode 的顶层 width/height/placeholder/defaultValue、status 的 className/style/defaultValue、tag 的 tags/defaultValue、icon 的 'badge.*'/'icon.*' 等）逐项写明 owner。仅无条件 `!== false` 布尔（color.showValue、number.kilobitSeparator、progress.showLabel/animate）设 defaultValue true 提示且窗口不落库；QRCode 的 codeSize/backgroundColor/foregroundColor/level/mode 与 progress.mode、tag.displayMode 写静态 defaultValue 仅作提示；显式 false/0/\"\"/null 与未知枚举经 B→A→B 深等保真。value/percent/unitOptions/map/threshold/imageSettings/options/source/map/labelMap/data/badge 经真实 VamisEditor 控件写回并精确 undo/redo（每个类型一至多项），复杂对象不字符串化；`qr-code` alias 与 qrcode 同面板同属性集（18）；真实 VamisEditor 8 canonical + alias 共 10 节点写回全部诊断 []（`b-dispbadge-editor-writeback.test.ts`）。",
    events: "**事件真实 payload（已验收）**：8 个 canonical 共 **25E** = 7 canonical × 3 宿主鼠标（color/number/icon/progress/qrcode/barcode/status）+ Tag 4（click/mouseenter/mouseleave/close）。前 7 个组件不在 SELF_CLICK_TYPES/SELF_POINTER_TYPES，由外层 `.vamis-node` 派发 click/mouseenter/mouseleave 并带 context.nativeEvent；Tag 在 SELF_CLICK_TYPES 与 SELF_POINTER_TYPES 内（SchemaRenderer 豁免外层），Tag.vue emitTagEvent 经 runOnEvent 自派 click/mouseenter/mouseleave/close，payload 为 `{...data, label}`（dataSchema 声明 data.label）。`close` 经 TDD 修复为合成 nativeEvent `type='close'`（原先继承 MouseEvent click），SDK/Chromium 实测 close 的 context.nativeEvent.type 为 close 且 stopPropagation 不触发 click。`qr-code` 经 scenarioTypes 继承 qrcode 的 3 宿主事件，resolveEditorEvents/eventsForType/Manager 来源均为 contract 且仅一次；dataSchema 与真实 payload 对照一致（宿主三事件 context.nativeEvent、Tag data.label + context.nativeEvent）。宿主显式 events/pluginEvents 含 [] 覆盖优先；submit legacy 与 reset generic 回退、input-kv/crud absent 保持。Tag disabled 时 click/close 均不派发、checkable 真实切换 is-checked；真实 VamisEditor/SDK/Chromium 事件菜单与鼠标动作全过。",
    styles: "**样式真实计算值与显式空样式边界（已验收）**：8 个 canonical 的 SFC（StaticValue(颜色/数字)/Icon/Progress/QRCode/BarCode/Status/Tag）与 BadgeHost/IconMark 子件均未调用组件级 useCustomStyle，`styles` 全部显式 []（0 区域，不伪造 themeCss/wrapperCustomStyle）。`themeCss`/`wrapperCustomStyle` 入 NON_PROPERTY 原值透传；组合面板与 Manager styleCount 0、三诊断 []、无 contract-style 残留，编辑器外观页 themeCss.* 字段与 theme-base-fields 实测均 0（Chromium 8 canonical + qr-code alias 9 节点）。真实 Chromium 对 `className:'badge-business-cls'` + `style:{color:'rgb(18,52,86)'}` 的外层 .vamis-node 计算值 color 精确 `rgb(18, 52, 86)`，未知 `themeCss.fakeBadgeTheme`/`wrapperCustomStyle['.fake-badge']` 不注入任何 style 规则；重点状态色/主题 token 真实计算值实测：Tag `.vamis-tag--normal--success` 背景非透明 token 色、自定义色背景 rgb(255,0,0)、rounded 文字 rgb(0,255,0)、status 模式显示前置图标；Status 自定义 source color 根样式 rgb(1,2,3) 与预设标签 is-* token；Progress `.bg-info` 背景 rgb(36,104,242)、自定义 map 背景 rgb(255,0,0)、threshold borderColor rgb(1,2,3)；9 组 A/B 往返未知 themeCss/wrapperCustomStyle 深等保真。",
    i18n: "**zh-CN / en-US 与宿主覆盖（已验收）**：8 份同置 meta/locale 包 zh/en 键集合与顺序严格一致、全非空、插值参数一致并全过 `validateComponentContractLocales`；每语言键数 Color 13、Number 19、Icon 15、Progress 33、QRCode 46（含 17 枚举选项）、BarCode 14、Status 22、Tag 29（含 close/data.label 等 4 键），合计 191 键/语言；纯 `@maxid-open/vamis/contracts` 导入零注册副作用（`b-dispbadge-pure-locales.test.ts` 断言属性/事件/运行时样本键返回裸 key）。运行时固定文案收敛：① Icon.vue 缺失兜底 `没有 icon {{icon}}` 接入 `Icon.runtime.missing`（en `No icon {{icon}}`）并由 SFC setup 注册运行时包，同实例切语言响应式更新；② Status.vue DEFAULT_LABEL_MAP 5 个默认标签接入 `Status.runtime.success/pending/fail/queue/schedule`（zh 成功/运行中/失败/排队中/调度中、en Success/Running/Failed/Queued/Scheduling），业务 labelMap/source label 保持原文不翻译；③ QRCode 超长复用 core `QRCode.tooLong`（`{{max}}`=2953，zh/en 随 locale 切换）并在 VamisRoot translate 覆盖实测；④ StaticValue 数字 invalid 改经 `env.translate('Number.invalid')` 复用 core 键（原 numberDisplay.text 硬编码中文不再直出）；⑤ Progress/BarCode/Color/Tag 源码核实无内置自然语言固定文案（Tag close aria 复用 core Dialog.close），未伪造 runtime 键。宿主预置 registerLocale 与后续 extendLocale 覆盖优先、cover:false 注册不覆盖宿主；VamisRoot translate 覆盖且未命中回退内建词包；同一已挂载 VamisEditor zh→en→zh 对 9 节点切换字段/分组/事件菜单标签而 Schema/onEvent 键/undoStack/activeId 不变；SDK embed updateProps 与 Chromium 同实例 zh→en→zh 实测 Status/Icon/QRCode/Number 与业务文案稳定；TODO 百分比不动。",
    upgrade: "**A/B 与 B→A→B 保真（已验收）**：9 组经 `runBf01Roundtrip` 三代真实 VamisEditor（8 canonical + qr-code alias；同一 editor 生产代码/布局/宿主，仅 `vi.doMock('@maxid-open/vamis/contracts')` 过滤 A 契约）：B-only auto 属性分别 color.defaultColor、number.affix、icon.iconContent、progress.progressClassName、qrcode.pointSizeRandom、barcode.source、status.placeholder、tag.checked（均刻意不在 builder 显式 ref、由 autoCollect 呈现，A 过滤后 0 悬空 ref 诊断 0 DOM 泄漏）与 mouseenter 事件（A `excludeEvents:['mouseenter']`，B 菜单精确等于契约全集；Tag 为 4 事件）；qr-code alias 组用 type qr-code 验证同面板/同契约/alias 事件继承。B1 真实控件写回 B-only 属性并 undo/redo 精确，A 代真实写保留字段（value/prefix/vendor/value/placeholder/value/name/label）并 undo/redo，B2 用 A 结果重开恢复完整属性数与事件菜单并在真实节点触发 mouseenter 一次（Tag 在 `.vamis-tag` 触发，其余外层 .vamis-node）且 Schema 不变；unknownBadge 对象含 0/''/false/null/数组、unknownEnum、themeCss、wrapperCustomStyle、onEvent 自定义键全程深等保真。",
    cleanup: "**旧清单删除（已核对）**：重写 `buildProgressPanel`（旧手写 value/mode/showLabel/strokeWidth/valueTpl/stripe/animate/gapDegree/gapPosition 及 options）与 `buildStatusPanel`（旧 name/value/source/placeholder/map/labelMap 手写字段），新增 `buildColorPanel/buildNumberPanel/buildIconPanel/buildQRCodePanel/buildBarCodePanel/buildTagPanel` 六个静态 PANEL_BUILDERS 键与 PANEL_ALIASES `qr-code`→`qrcode`；全部改为 contract-property refs + customField/JSON/哨兵，旧手写字段/label/options 删除。event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（原类型无 legacy 事件键）；raw 属性页仅公共状态组 visible/visibleOn，其余手写字段 0；组合后 8 canonical + alias 全部属性恰 1、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；panel-metadata 中文字符集守卫通过（`scripts/editor-i18n-guard.mjs` exit 0，未上升基线）。",
    gates: "**根 test / typecheck / 计划校验（已验收）**：8 个新测试文件（editor 6 + SDK 2）先临时回退已跟踪生产改动保留测试得到自然 RED（editor 6 文件 20 失败/3 通过；SDK 2 文件 4 失败/4 通过；`/tmp/vamis-bdispbadge-verify/rounds/{editor,sdk}-red.log`）后恢复全 GREEN。标准根 `pnpm test` 全绿（见 §7.3 本行记录：formula 185、core 1520、pro 182、editor 1050、SDK 1437），`pnpm typecheck` **0**、`pnpm contract:plan:check`（漂移守卫 found canonical 99、内建专用面板类型 109、属性/样式/事件 3429/33/409、运行时挂载待核 0）、i18n guard、`git diff --check`、`pnpm build`（SDK+playground+静态页）与 `preview:size`（raw 2122997/gzip 497384/brotli 386873，预算内）全过。真实 Chromium **79/79** 通过、0 pageerror、0 console error（编辑器 9 节点写回/undo/redo、事件菜单、zh↔en 切换、外观 0 假 themeCss；运行时值渲染/token 计算色/真实鼠标 Tag 与宿主事件/双语切换；Amis+Vamis 双站 16 路由 200）。",
    writeback: "**状态与证据回写（已验收）**：8 canonical 的 72 属性、25 事件、显式空样式、双语、9 组 A/B 与 Chromium/双站证据已回写主规格 §13 B-DispBadge 审计段、计划与 CONTEXT；§7.3 已填实际 AI 分钟与 `/tmp/vamis-bdispbadge-verify/`；§6 八行同笔更新为已完成、§7.4.2 八个最终单元全勾、B-DispBadge 八项 Checklist 全勾。累计 **95/148** 实施单元、**101/155** CCP 行，下一阶段 B-DispChart；TODO 百分比不动。",
  },
  'B-DispChart': {
    props: "**属性真实写回 / undo（已验收）**：8 个独立 canonical 共 **89** 属性（**54 auto + 35 custom**，无 readonly 声明；复杂对象/数组以 JSON custom 或只读源码卡保真）：`calendar` 9（4 auto+5 custom：value/name/format/valueFormat/schedules/scheduleClassNames/scheduleAction/largeMode/todayActiveStyle）、`chart` 19（11 auto+8 custom：api/config/chart/source/dataFilter/disableDataMapping/height/width/initFetch/replaceChartOption/name/interval/trackExpression/mapURL/mapName/chartTheme/data/unMountOnHidden/clickAction）、`steps` 15（10 auto+5 custom：steps/options/source/name/value/status/mode/labelPlacement/progressDot/iconPosition/mobileUI/iconClassName/titleClassName/subTitleClassName/descriptionClassName）、`property` 9（3 auto+6 custom：title/column/mode/separator/items/source/labelStyle/contentStyle/titleStyle）、`sparkline` 7（5 auto+2 custom：value/name/source/width/height/placeholder/clickAction）、`timeline` 15（11 auto+4 custom：items/source/reverse/direction/mode/itemKeyName/indexKeyName/name/itemTitleSchema/cardSchema/itemClassName/timeClassName/titleClassName/detailClassName/iconClassName）、`shape` 9（7 auto+2 custom：shapeType/paths/radius/width/height/color/stroke/strokeWidth/strokeType）、`slider` 6（3 auto+3 custom：body/left/right/bodyWidth/canSwitch/mobileUI）。NON_PROPERTY 与属性零交集：含未消费种子（calendar defaultValue/embed、chart body/loadBaiduMap、steps defaultValue/current、property defaultValue、sparkline defaultValue、timeline defaultValue/detailCollapsedText/detailExpandedText、shape defaultValue/shape alias、slider defaultValue）与嵌套 owner 说明。`config/chart` 为 object custom（JSON 控件编辑，业务 Schema 始终为对象、不自动字符串化），`clickAction/itemTitleSchema/cardSchema/body/left/right/scheduleAction` 以 custom 只读源码卡展示；`value/status/radius` 经 sentinel 或数字管道保型（0/false/空串保真）；`steps/options/items/schedules/paths` 等数组 custom 经真实 VamisEditor 写回并精确 undo/redo；Chart 的 initFetch 默认值提示不落库、显式 false 不被覆盖；真实 VamisEditor 8 节点逐字段写回、精确 undo/redo 与打开/切语言不写默认，全部诊断 []（`b-dispchart-editor-writeback.test.ts`）。",
    events: "**事件真实 payload（已验收）**：8 canonical 共 **29E**：calendar 4（change/click/mouseenter/mouseleave 自派；change 无 nativeEvent、click/mouseenter/mouseleave 带原生鼠标事件；DateCalendarPanel 把日期格 $event 透传给 Calendar.vue，并加入 SELF_CLICK_TYPES/SELF_POINTER_TYPES 杜绝外层宿主重复派发）、chart 5（init/click/mouseover/legendselectchanged/finished 由 Chart.vue 真实 ECharts 回调派发；click/mouseover 仅携带 DEFAULT_EVENT_PARAMS + 当前数据域，legendselectchanged 携带 name/selected，finished 带非枚举 echarts 实例，init 带当前数据域；chart 加入 SELF_CLICK_TYPES 阻止宿主 click 双派）、steps/property/sparkline/timeline 各 3 宿主鼠标（外层 .vamis-node 真实派发、context.nativeEvent；源码核实运行时无专有事件）、shape 1（wrap:false 根自派 click，payload 当前数据域 + context.nativeEvent；加入 SELF_CLICK_TYPES 避免编辑器包装双派）、slider 7（leftShow/leftHide/rightShow/rightHide 4 自派 + 3 宿主鼠标；payload 当前数据域，无 nativeEvent）。合约事件均仅出现一次，编辑器/Manager/无 Manager 三路径一致；宿主显式 events/pluginEvents（含 []）覆盖优先；submit legacy 与 reset generic 回退保留；SDK 实测每个事件真实触发一次并核对 dataSchema 字段；Calendar clear/reset/setValue actions 由 scoped doAction 真实消费且不发 change/click；Chart reload/setValue actions 合约声明并经运行时 doAction 支持验证；Chromium 实测真实鼠标 hover/click 精确增量与 nativeEvent，0 重复。",
    styles: "**样式真实计算值（已验收）**：8 canonical 仅 **Chart 1 个真实样式区域** `baseControlClassName`（Chart.vue useCustomStyle classNames:['baseControlClassName']，挂 .vamis-chart 根并叠加 wrapperClass），契约 states ['default','hover','active']、capabilities font/background/border/radius/padding/margin、selectors [root, .vamis-node]；其余 7 组件 SFC/子件均未调用 useCustomStyle，`styles: []` 显式空且不伪造 themeCss/wrapperCustomStyle。真实 Chromium 验证 Chart `.vamis-chart.baseControlClassName-chart-verify` 的 themeCss default 背景 rgb(240,250,255)、hover 背景 rgb(1,2,3)、active 文字 rgb(4,5,6) 经 getComputedStyle 精确生效，wrapperCustomStyle root letter-spacing 5px 生效，编辑器外观页出现真实 baseControlClassName 主题控件与 wrapperCustomStyle[root]/wrapperCustomStyle[.vamis-node] 字段（root / .vamis-node selector），写 wrapperCustomStyle[root] CSS 后业务 Schema 与未知 `.keep-unknown` 块保持且 undo 精确恢复；其他 7 组件外观页 theme-base-fields=0、themeCss 字段 0、styleRefs 0，通用 className/style 落外层 .vamis-node 计算 color rgb(18,52,86)，未知 fakeSliderTheme/.fake-slider 不注入任何 style；A/B 往返未知 themeCss/wrapperCustomStyle 深等保真。",
    i18n: "**zh-CN / en-US 与宿主覆盖（已验收）**：8 份同置 meta/locale 包 zh/en 键集合与顺序严格一致、全非空、插值参数一致并全过 validateComponentContractLocales；每语言键数 Calendar 30、Chart 62（含 4 runtime 键）、Steps 31、Property 22、Sparkline 18、Timeline 33、Shape 24、Slider 25；纯 `@maxid-open/vamis/contracts` 导入零注册副作用（样本属性/事件/action/Chart.runtime 键返回裸 key）。运行时固定文案审计与收敛：Chart.vue 4 条缺失/失败文案（echartsMissing/configMissing/renderFailed/apiFailed）接入 Chart.runtime.* 双语并由 SFC setup 注册运行时包，missing 改为 reactive missingKey+computed translateComponentRuntime，同一挂载实例 updateProps zh→en→zh 实时切换 `chart 需要 spec.config 或 spec.api 返回 ECharts option，当前未配置。` ↔ 英文，宿主 registerLocale 预置与后续 extendLocale 覆盖优先、VamisRoot translate 覆盖优先且缺键回退内建词包；Calendar 复用 core Calendar.year/month/Date.weekday/clear/cancel/confirm/Schedule/Time/Content 既有双语键（同实例 zh↔en 标题 2026年/12月 ↔ 2026/Dec，VamisRoot translate 覆盖生效且业务值不变）；Steps/Property/Sparkline/Timeline/Shape/Slider 源码核实无内置自然语言固定文案，未伪造 runtime 键。同一已挂载 VamisEditor zh→en→zh 对 8 个选中节点切换字段/选项/分组/事件菜单/dataSchema 标题而 Schema/onEvent 键/undoStack/activeId 不变；宿主 extendLocale 预置与后续覆盖优先于 cover:false 契约词包。i18n guard 总中文 1843→1801（panel-metadata 494→452，基线 JSON 已同步，唯一减少文件），event-actions 保持 202，新增 0 硬编码文件。",
    upgrade: "**A/B 与 B→A→B 保真（已验收）**：8 canonical 各 1 组共 8 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock('@maxid-open/vamis/contracts') 过滤 A 契约）：A 以 excludeProps 移除一个仅由 autoCollect 呈现的 B-only auto 属性（calendar.largeMode、chart.initFetch、steps.iconPosition、property.separator、sparkline.placeholder、timeline.itemKeyName、shape.strokeWidth、slider.canSwitch；均为 auto 且刻意不写入显式 builder ref，A 面板 0 诊断/0 悬空 ref、DOM 无泄漏；shape skipEvents 因单事件菜单，其事件由 contracts/SDK/Chromium 断言 click）并用 excludeEvents 移除一个 B-only 事件（calendar.change、chart.legendselectchanged、steps/property/sparkline/timeline.mouseenter、slider.leftShow；B 菜单精确等于各契约全集）。B1 真实控件写回 B-only 属性（calendar.largeMode/chart.initFetch switch、property.separator/sparkline.placeholder/timeline.itemKeyName input、shape.strokeWidth 数字、slider.canSwitch switch）仅目标键变化并精确 undo/redo；A 代真实写一个保留字段（calendar.format、chart.width、steps.name、property.title、sparkline.name、timeline.name、shape.shapeType、slider.bodyWidth）并 undo/redo；B2 从 A 结果重开恢复完整属性数（9/19/15/9/7/15/9/6）与完整事件菜单，除 shape 外真实 mouseenter 触发一次（BF01-MENTER|mouseenter，探测目标 .vamis-node 或 calendar 日期格）且 Schema 不变；unknownChart 对象（含 0/''/false/null/数组）、未知枚举 legacy-chart-value、未知 themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真。",
    cleanup: "**旧清单删除（已核对）**：重写 `buildStepsPanel`（旧手写 value/mode/labelPlacement/progressDot/steps/source/name 全删）、`buildChartPanel`（旧 config/api/source/dataFilter/height/width/initFetch/replaceChartOption/name 全删）、`buildPropertyPanelBody`（旧 title/mode/column/separator/source/items 全删），新增 `buildCalendarPanel/buildSparklinePanel/buildTimelinePanel/buildShapePanel/buildSliderPanel` 五个静态 PANEL_BUILDERS 键，PANEL_ALIASES 未新增；8 个 builder 全部改为 contract-property refs + customField（JSON/api-config-control/sentinel）与只读卡，旧手写字段/label/options 清零。event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（本批 type 原无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 手写项，submit/reset/crud/page legacy 回退保持）；raw 属性页仅公共状态组 visible/visibleOn，原始手写字段 0；组合后 8 canonical 全部属性恰 1、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；panel-metadata.ts 中文硬编码 494→452（i18n guard 通过，基线 JSON 同步下调），总中文 1843→1801。",
    gates: "**根 test / typecheck / 计划校验（已验收）**：9 个新测试文件（editor 7 + SDK 2）先临时回退全部已跟踪+未跟踪生产改动保留测试得到自然 RED（editor 7 文件 21 失败/4 通过；SDK 2 文件 6 失败/9 通过；`/tmp/vamis-bdispchart-verify/rounds/{editor,sdk}-red.log`），恢复后全 GREEN。标准根 `pnpm test` **4414/4414** 全绿（formula 185、core 1520、pro 182、editor 1075、SDK 1452，含 version:check/registry:check）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard（总中文 1801 ≤ 1843，panel-metadata 452）、`git diff --check`、`pnpm build` 与 `preview:size` 全过。真实 Chromium **79/79** 通过、0 pageerror、0 console error：编辑器 8 节点写回/undo/redo、事件菜单一次、zh↔en 稳定 Schema、Chart 外观真实样式区域与 7 组件 0 假 themeCss；运行时 Calendar 自派 4 事件与 actions、真实鼠标 hover/click 精确增量、Chart canvas + 计算样式 default/hover/active + 运行时文案切换、Steps/Property/Sparkline/Timeline/Shape/Slider 渲染与事件；Amis+Vamis 双站 8 路由 16 张 + 编辑器 5 张 + runtime harness 1 张截图逐张查看（`/tmp/vamis-bdispchart-verify/shots/`）。",
    writeback: "**状态与证据回写（已验收）**：8 canonical 的 89 属性、29 事件、1 个真实样式区域、8 包双语、8 组 A/B 与 Chromium/双站/根门禁证据已回写主规格 §13 B-DispChart 审计段、计划与 CONTEXT；§7.3 已填实际 AI 分钟与 `/tmp/vamis-bdispchart-verify/`；§6 八行同笔更新为已完成、§7.4.2 八个最终单元全勾、B-DispChart 八项 Checklist 全勾。累计 **103/148** 实施单元、**109/155** CCP 行，下一阶段 B-DispCard；TODO 百分比不动。",
  },
  'B-DispCard': {
    props: "**属性真实写回 / undo（已验收）**：6 个独立 canonical 共 **113** 属性（**66 auto + 47 custom**，无 readonly 声明；复杂对象/数组以 JSON custom 或只读源码卡保真）：`card` 33（21 auto+12 custom：header/title/subTitle/description/desc/avatar/avatarText/highlight/href/blank/body/media/mediaPosition/actions/actionsCount/toolbar/itemAction/secondary/bodyClassName/footerClassName/secondaryClassName/headerClassName/titleClassName/subTitleClassName/descriptionClassName/imageClassName/dragging/selectable/checkable/selected/hideCheckToggler/useCardLabel/checkOnItemClick）；`cards` 17（10 auto+7 custom：card/source/placeholder/title/header/footer/headerClassName/footerClassName/itemClassName/columnsCount/masonryLayout/selectable/multiple/checkOnItemClick/hideCheckToggler/checkAll/hideQuickSaveBtn）；`carousel` 20（10 auto+10 custom：options/value/name/itemSchema/auto/interval/duration/width/height/controls/controlsTheme/animation/thumbMode/alwaysShowArrow/mouseEvent/loop/direction/icons/multiple/placeholder）；`each` 9（4 auto+5 custom：value/source/name/items/body/placeholder/itemKeyName/indexKeyName/maxLength）；`grid-nav` 14（9 auto+5 custom：options/value/name/source/columnNum/square/center/border/reverse/direction/gutter/iconRatio/itemClassName/contentClassName）；`list` 20（12 auto+8 custom：title/source/value/name/maxLength/listItem/placeholder/header/footer/headerClassName/footerClassName/itemClassName/innerClassName/itemAction/showIndexBar/indexField/indexBarOffset/selectable/multiple/checkOnItemClick）。共享片段 `CARD_TITLE_SPEC`/`CARD_SELECTABLE_SPEC`/`CARD_CHECK_ON_ITEM_CLICK_SPEC`/`CARD_HIDE_CHECK_TOGGLER_SPEC` 被 card/cards（hideCheckToggler 仅此二者）复用，`CARD_HEADER_SPEC`/`CARD_FOOTER_SPEC`/`CARD_HEADER_CLASS_SPEC`/`CARD_FOOTER_CLASS_SPEC` 被 cards/list 复用；labelKey 由各 Pascal 前缀生成。`header`/`body`/`media`/`actions`/`toolbar`/`card`/`source`/`options`/`value`/`items`/`listItem` 等为 JSON customField 实测写回；`itemAction`（card/list）与 `itemSchema`（carousel）为 custom 只读源码卡；`title`/`subTitle`/`description`/`desc`/`secondary` 为 input-text 模板 customField（trimContents:false + keepEmptyString）；`highlight`/`placeholder`/`itemClassName`/`gutter`/`maxLength`/`interval`/`duration`/`width`/`height` 经 sentinel 管道保留字符串/数字/布尔/对象型或清空删键；`checkable`/`useCardLabel`/`multiple`/`checkAll`/`center`/`border` 仅无条件 `!== false` 设 defaultValue true 提示不落库，`actionsCount`/`mediaPosition`/`controlsTheme`/`animation`/`thumbMode`/`loop`/`direction`/`columnNum`/`iconRatio` 按无条件常量设 defaultValue 提示。真实 VamisEditor 6 节点逐字段真实控件写回（约 100 次 input/textarea/switch/select 操作）、精确 undo/redo、打开面板/切语言不写默认、三诊断 []（`b-dispcard-editor-writeback.test.ts`）；NON_PROPERTY 与属性零交集，`multiple`（card 未消费）、`data`（table2Source 兜底）、`itemCheckableOn`/`itemDraggableOn`/`valueField`/`showHeader`/`showFooter`/`affixHeader`/`affixFooter`、`hideCheckToggler`（list 未消费）、`draggable`/`size` 及全部嵌套 `header.*`/`media.*`/`body[].*`/`options[].*`/`items.*`/`listItem.*`/`itemAction.*` 等逐项写明 owner 与理由。",
    events: "**事件真实 payload（已验收）**：6 canonical 共 **25E + 17 actions**：`card`/`each`/`grid-nav` 各仅 3 宿主鼠标（外层 `.vamis-node` SchemaRenderer 派发 click/mouseenter/mouseleave，带 context.nativeEvent）；`cards` 8E（selected：data.selectItems/unSelectItems；selectedChange：data.item；rowClick：data.item+index 且带 nativeEvent；orderChange：data.movedItems；quickEditSubmit：data.rows/rowsDiff/rowsOrigin/indexes/unModifiedItems，均无 nativeEvent——除 rowClick 外 payload 由 eventCtx 构造）+ 7 actions（select/selectAll/clearAll/initDrag/cancelDrag/setValue/submitQuickEdit 真实 scoped doAction）；`carousel` 4E（change 于切换前 runOnEvent，data.activeIndex/prevIndex 无 nativeEvent，prevented 阻止切换）+ 3 actions（next/prev/goto-image）；`list` 4E（itemClick 仅在 `onEvent.itemClick.actions` 非空时由 emitItemClick 派发，data.item.data/index 与 data.index，带 nativeEvent；itemAction 与 itemClick 互斥）+ 7 actions。dataSchema 按真实 payload 声明（宿主 context.nativeEvent、Cards/list/carousel 各字段、无伪造 data/context）。SDK happy-dom 实测：Card/Each/GridNav/Carousel 宿主鼠标各一次；Cards checkbox→selectedChange+selected、row click→rowClick+host click、input 修改后提交→quickEditSubmit 精确 rows/diff/origin/indexes/unModified；Carousel 真实点 dot/arrow 与 next/prev/goto-image change 索引；List itemClick+host click、itemAction 回退、字母索引点击、selectAll/clearAll/setValue。Chromium 真实鼠标另测 Card hover/click、Cards 勾选/行点击/快速编辑提交/真实 Sortable 拖拽后提交 orderChange（movedItems[0].id=2）、全选/清空 action、Carousel 箭头与 next action、Each hover/click、GridNav clickAction、List itemClick/索引/拖拽提示，全部一次且 0 双派；事件下拉 Manager/无 Manager 与 eventsForType 各一次、切语言 eventName 不变、宿主显式 events/pluginEvents（含 []）优先、submit legacy 与 reset generic 回退保留。",
    styles: "**样式真实计算值（已验收）**：6 canonical 仅 **2 个真实样式区域**：`cards.baseControlClassName`（Cards.vue useCustomStyle classNames:['baseControlClassName']，themeClass + wrapperClass 均挂 .vamis-cards-wrap 根；契约 states ['default','hover','active']、capabilities font/background/border/radius/padding/margin、selectors [root, .vamis-node]）与 `each.baseControlClassName`（Each.vue useCustomStyle 仅解构 themeClass 挂 .vamis-each 根，未把 wrapperClass 挂 DOM，故 states/capabilities 同上但 selectors 显式 []，不伪造 wrapperCustomStyle selector 槽位）；card/carousel/grid-nav/list 的 SFC 未调用 useCustomStyle，styles 显式 []。真实 Chromium getComputedStyle：Cards 根 background default rgb(240,250,255) → :hover rgb(1,2,3) → 离开恢复；:active color rgb(4,5,6)；wrapperCustomStyle root letter-spacing 5px、`.wrapperCustomStyle-cards-rt .vamis-node` 命中卡片内节点 color rgb(7,8,9)；Each 根 background rgb(11,22,33) → hover rgb(44,55,66) → 恢复；:active color rgb(77,88,99)；Each 根不含 wrapperCustomStyle-* 类且 letter-spacing 保持 normal（wrapper 规则不生效如实记录）；未知 themeCss 键（unknownCardsTheme/unknownEachTheme）未注入 style 文本；Card 通用 className/style 落外层 .vamis-node，计算 color rgb(18,52,86)。编辑器外观页 Cards 出现真实 theme-base-fields[data-classname=baseControlClassName] 1 + wrapperCustomStyle[root] 1 + wrapperCustomStyle[.vamis-node] 1，Each 仅 theme-base-fields 1 且 wrapperCustomStyle 字段 0，其余 4 类型 theme-base-fields/themeCss 字段/styleRefs 均 0；Cards 外观真实 textarea 写入 wrapperCustomStyle[root] letter-spacing:5px 保留未知 `.keep-unknown` 且 undo 精确恢复；6 组 A/B 往返未知 themeCss/wrapperCustomStyle 深等保真。",
    i18n: "**zh-CN / en-US 与宿主覆盖（已验收）**：6 份同置 meta/locale 包 zh/en 键集合与键序严格一致、非空、插值参数一致并全过 validateComponentContractLocales；每语言键数 Card 51、Cards 74（含 7 runtime）、Carousel 52、Each 21、GridNav 27、List 61（含 6 runtime）；纯 `@maxid-open/vamis/contracts` 入口导入零注册副作用（`b-dispcard-pure-locales.test.ts` 断言属性/事件/运行时样本键返回裸 key）。运行时固定文案审计与收敛：Card 拖动图标 title 接 `Card.runtime.dragSort`；Cards 修改/顺序提示（{{count}} 插值）、提交/放弃/全选/切换全选/拖动提示 7 键接 `Cards.runtime.*`；List 修改提示（{{count}}）、顺序提示、提交/放弃/拖动提示/拖动排序 6 键接 `List.runtime.*`；SFC setup 经 `registerComponentRuntimeLocales` 注册运行时包，同实例 updateProps zh→en→zh 实测实时切换（Card title 拖动排序↔Drag to sort；Cards 提示/按钮/全选/拖动提示；List 拖动提示/拖动图标 title）；Cards/Each/List 占位文案未硬编码，缺省复用 core `placeholder.noData` 并随 locale 显示 暂无数据↔No data，自定义占位原样显示；Carousel/GridNav 源码核实无内置自然语言固定文案（占位默认 '-' 为符号），未伪造 runtime 键。宿主 `registerLocale` 预置与后续 `extendLocale` 覆盖优先于 cover:false 契约词包（Card dragSort、Cards submit 实证），VamisRoot translate 覆盖 Card.runtime.dragSort 与 placeholder.noData 生效且未命中回退内建词包；同一已挂载 VamisEditor zh→en→zh 对 6 选中节点切换字段/选项/分组/事件菜单 label 而 Schema/onEvent 键/undoStack/activeId 不变。i18n guard 通过：总中文 1801→1787，panel-metadata 452→442（新 builder 分组用 ASCII 占位 + __editorTitleKey，真实中文在 locale 包），panels 23→19，其余文件不变、无新增含中文文件。",
    upgrade: "**A/B 与 B→A→B 保真（已验收）**：6 canonical 各 1 组共 6 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock('@maxid-open/vamis/contracts') 过滤 A 契约）：B-only auto 属性均由 autoCollect 呈现（刻意不写入 builder ref，A 过滤后 0 诊断/0 悬空 ref/0 DOM 泄漏）— card.checkOnItemClick、cards.checkAll、carousel.alwaysShowArrow、each.indexKeyName、grid-nav.reverse、list.indexBarOffset；B-only 事件为 card.mouseenter、cards.rowClick、carousel.change、each.mouseenter、grid-nav.mouseenter、list.itemClick（B 菜单精确等于各契约全集）。B1 真实控件写回 B-only 属性（switch×3、input indexKeyName、input indexBarOffset 写 '12' 保 number）仅目标键变化并精确 undo/redo；A 代真实写保留字段（card.title、cards.title、carousel.name、each.name、grid-nav.name、list.title）并 undo/redo；B2 由 A 结果重开恢复完整属性数（33/17/20/9/14/20）与完整事件菜单，真实 mouseenter 在 `.vamis-node` 触发一次 BF01-MENTER|mouseenter 且 Schema 不变；unknownCard 对象（含 0/''/false/null/数组）、未知枚举 legacy-card-value、未知 themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真；cards/each 的样式区随 A/B 一致。",
    cleanup: "**旧清单删除（已核对）**：重写 `buildEachPanel`（旧手写 source/items/placeholder/maxLength/name/itemKeyName/indexKeyName 与两处 group 标题全删），新增 `buildCardPanel`/`buildCardsPanel`/`buildCarouselPanel`/`buildGridNavPanel`/`buildListPanel` 五个静态 PANEL_BUILDERS 键（PANEL_ALIASES 零改动），6 builder 全部为 contract-property refs + customField（JSON/input-text/只读源码卡/sentinel）与 `__editorTitleKey` 分组；`panels.ts` 删除 EXTRA_PROP_FIELDS 中 cards（source/title）与 list（source/placeholder）旧手写项（panels.ts 中文 23→19）；`event-actions.ts`/`builtins.ts`/`register.ts`/`extras`/`renderer-defs.ts` 零改动（本批 6 类型原无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 手写项，submit/reset/crud/page legacy 回退保持）。raw `buildPanelBody(..., composeContractProperties:false, composeContractStyles:false)` 属性页仅公共状态组 visible/visibleOn，无手写属性字段；组合后 6 canonical 全部属性恰 1 次、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；panel-metadata 中文基线 452→442、总中文 1801→1787（已同步基线 JSON）。既有 `fallback-plugin.test.ts` 集成夹具因 list 迁入专用面板做最小正向更新（改用已注册自定义 renderer），并按 HEAD 并发新增 root spec 同步 `spec-layout.test.ts` GLOBAL_SPECS 白名单 1 项，均为旧断言正向维护。",
    gates: "**根 test / typecheck / 计划校验（已验收）**：9 个新测试文件（editor 7 + SDK 2）先临时回退本批生产改动保留测试得自然 RED（editor 7 文件 21 失败/3 通过；SDK 2 文件 4 失败/7 通过；`/tmp/vamis-bdispcard-verify/rounds/{editor,sdk}-red.log`），恢复后定向 24/24 与 11/11 全 GREEN。标准根 `pnpm test` **4449/4449 本批口径（共享工作区最终实测 4462/4462 EXIT=0，SDK 1476 含并发会话新增扩展测试 13 项）**（formula 185、core 1520、pro 182、editor 1099、SDK 1463，含 version:check/registry:check）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫：found canonical 113、内建专用面板类型 123、属性/样式/事件 3631/36/463、运行时挂载待核 0）、i18n guard、`git diff --check`、`pnpm build`（SDK+playground）与 `preview:size` 全过。真实 Chromium **76/76**、0 pageerror、0 console error：编辑器 6 节点写回/undo/redo、只读卡、事件菜单、zh↔en 稳定 Schema/undo、Cards/Each 外观真实样式区与其余 4 类型 0 假 themeCss；运行时渲染/Cards+Each default/hover/active 计算样式与 wrapperCustomStyle、Card/Cards/Each/GridNav/List 真实鼠标事件、Cards 快速编辑与真实拖拽 orderChange、Carousel change/next、List 索引与 zh↔en；Amis+Vamis 双站 6 路由 12 张 + 编辑器 5 张 + runtime harness 1 张共 18 张截图逐张查看（`/tmp/vamis-bdispcard-verify/shots/`）。",
    writeback: "**状态与证据回写（已验收）**：6 canonical 的 113 属性、25 事件、17 actions、2 个真实样式区域、6 包双语、6 组 A/B 与 Chromium/双站/根门禁证据已回写主规格 §13 B-DispCard 审计段、计划与 CONTEXT；§7.3 已填实际 AI 分钟与 `/tmp/vamis-bdispcard-verify/`；§6 六行同笔更新为已完成、§7.4.2 六个最终单元全勾、B-DispCard 八项 Checklist 全勾。累计 **109/148** 实施单元、**115/155** CCP 行，下一阶段 B-DispMedia；TODO 百分比不动。",
  },
  'B-DispMedia': {
    props: "**属性真实写回 / undo（已验收）**：7 个 canonical 共 **112** 属性（**76 auto + 36 custom**，无 readonly 声明；复杂对象/数组以 JSON custom 或只读源码卡保真）：`iframe` 8（5 auto+3 custom：src/width/height/name/allow/sandbox/referrerpolicy/frameBorder）；`image` 35（22 auto+13 custom：src/url/value/name/title/imageCaption/caption/alt/href/originalSrc/enlargeAble/enlargeTitle/enlargeCaption/enlargeWithGallary/thumbMode/thumbRatio/imageMode/width/height/defaultImage/placeholder/showToolbar/toolbarActions/clickAction/maxScale/minScale/innerClassName/imageClassName/thumbClassName/imageGallaryClassName/htmlTarget/blank/hoverMode/maskColor/fontStyle；clickAction 只读源码卡）；`images` 25（18 auto+7 custom：source/options/value/name/delimiter/src/originalSrc/defaultImage/placeholder/displayMode/fullThumbMode/thumbMode/thumbRatio/sortType/width/height/hoverMode/maskColor/fontStyle/listClassName/enlargeAble/enlargeWithGallary/showToolbar/toolbarActions/imageGallaryClassName）；`log` 10（8 auto+2 custom：source/placeholder/encoding/credentials/height/rowHeight/autoScroll/maxLength/disableColor/operation；source 为 api-config-control 兼容字符串/对象，无独立 interval 属性——轮询由 Service interval + concatDataFields 拼 source）；`office-viewer` 9（5 auto+4 custom：src/url/name/display/loading/enableVar/trackExpression/wordOptions/excelOptions；#126/#127 共享唯一 canonical，Word/Excel 差异由场景字段承载）；`pdf-viewer` 6（4 auto+2 custom：src/url/name/width/height/background）；`video` 19（14 auto+5 custom：src/poster/videoType/isLive/aspectRatio/minVideoDuration/jumpFrame/frames/columnsCount/jumpBufferDuration/stopOnNextFrame/framesClassName/playerClassName/rates/minPosterDimension/splitPoster/autoPlay/muted/loop）。`src/source` 经 api-config-control 兼容字符串/对象，`width/height/maxScale/minScale` 经 sentinel 保留字符串/数字/表达式，`toolbarActions/fontStyle/frames/rates/minPosterDimension/wordOptions/excelOptions` 以 JSON custom 不字符串化，`clickAction` 只读卡展开源码；7 个 builder 在真实 VamisEditor 逐字段写回并精确 undo/redo、打开面板/切语言不写 defaultValue，全部诊断 []（`b-dispmedia-editor-writeback.test.ts` 覆盖 112 字段，只读卡可展开）；NON_PROPERTY 与属性零交集（含 imageTheme 内部类名、sortType、log.interval/source.interval/api/value/refresh、office.scenarioType、pdf.value/api、video.controls/volume/currentTime/duration/error 及所有嵌套键），逐项写明 owner 与理由。",
    events: "**事件真实 payload（已验收）**：7 canonical 共 **24E + 2 actions**。iframe/image/images/log/office-viewer/pdf-viewer 各 3 宿主鼠标（外层 `.vamis-node` SchemaRenderer 派发 click/mouseenter/mouseleave 并带 context.nativeEvent；image 的 click 由 Image.vue onClick 自派、SELF_CLICK_TYPES 防宿主双派，mouseenter/mouseleave 仍由外层派发；IFrame 的动态 `amis:<type>` message 事件由 onMessage 直接 runOnEvent，事件名由页面消息决定不枚举，onEvent prevented 跳过 legacy `events`）；video 6E（play/pause/ended 由原生 video play/pause/ended 事件经 emit → runOnEvent，data 为数据域合并 currentTime/duration/src（ended 仅 duration）、无 nativeEvent，加 3 宿主鼠标）。Image 专有动作 preview 打开放大预览层、zoom 按 args.scale 百分比缩放（受 minScale/maxScale 夹取）经 schema.id 注册 scoped doAction。dataSchema 与真实 payload 对照一致；SDK happy-dom 与 Chromium 实测：iframe 原生属性/动态 detail 消息、image click 仅一次且 native=click、clickAction 执行与 prevented 阻断、preview/zoom 实际开关与 scale(1.5)→scale(2)、images source/options/value/delimiter/displayMode:full/sortType 与宿主三事件一次、log source/行号/过滤/清空/停止流通知、office/pdf 实际文档解析（office-viewer 文档 / pdfjs-dist 渲染）与 name 数据回退、video play/pause/ended payload 类型与宿主事件一次，全部一次无重复；宿主显式 events/pluginEvents（含 []）覆盖优先，submit legacy、reset generic 与 input-kv/crud/office-viewer-excel absent 保持。",
    styles: "**样式真实计算值与显式空样式边界（已验收）**：7 个 canonical 的 SFC 与共享子件（IFrame/Image/Images/Log/OfficeViewer/PdfViewer/Video/ViewerStub）均未调用组件级 useCustomStyle，`styles` 全部显式 []（0 区域，不伪造 themeCss/wrapperCustomStyle）。`themeCss`/`wrapperCustomStyle` 入 NON_PROPERTY 原值透传；组合面板与 Manager styleCount 0、三诊断 []、无 contract-style 残留，编辑器外观页 themeCss 字段、theme-base-fields 与 wrapperCustomStyle 字段实测均 0（Chromium 7 节点）；未知 themeCss/wrapperCustomStyle 经 A/B 与编辑器外观切换深等保真，组件不产生 baseControlClassName-*/wrapperCustomStyle-* 类；通用 className/style 仍由外观通用槽位与外层 .vamis-node 消费。",
    i18n: "**zh-CN / en-US 与宿主覆盖（已验收）**：7 份同置 meta/locale 包 zh/en 键集合与键序严格一致、全非空、插值参数一致并全过 `validateComponentContractLocales`；每语言键数 Iframe 26、Image 74（含 2 actions）、Images 60（含 1 runtime）、Log 26（含 2 runtime）、OfficeViewer 21（含 2 runtime）、PdfViewer 17（含 2 runtime）、Video 50（含 4 runtime 与事件 data 标题）；纯 `@maxid-open/vamis/contracts` 导入零注册副作用（`b-dispmedia-pure-locales.test.ts` 断言属性/事件/运行时样本键返回裸 key）。运行时固定文案收敛：Images 空占位接 `Images.runtime.empty`（暂无图片↔No image）；Log 停止刷新通知/过滤占位接 `Log.runtime.stopped`/`Log.runtime.filterPlaceholder`（复用 core loading/stop/reload/clear/Log.mustHaveSource/showLineNumber/notShowLineNumber）；OfficeViewer/PdfViewer 真实文档预览的空占位与加载失败文案（失败复用 core loadingFailed 并保留旧 runtime 兼容键）；Video 封面/封面尺寸小于/视频时长小于 {{seconds}} 秒/视频加载失败 4 键接 `Video.runtime.*`，加载失败保存 key 随 locale 重译、duration 经 env.translate 数据插值；各 SFC setup 经 registerComponentRuntimeLocales 注册，translateComponentRuntime 保留宿主显式 translate 覆盖与缺键回退；IFrame/Image 复用 core 既有 Iframe.invalid/invalidProtocol、Image.zoomIn/rotate*/toolbar* 键不重复；宿主 registerLocale 预置与后续 extendLocale 覆盖优先，VamisRoot translate 覆盖生效；同一已挂载 VamisEditor zh→en→zh 对 7 节点切换字段/选项/分组/事件菜单 label 而 Schema/onEvent 键/undoStack/activeId 不变；SDK embed updateProps 与 Chromium 同实例切换 Images/OfficeViewer/PdfViewer/Log/Video 文案实测。i18n guard 通过：panel-metadata 中文 442→420、总中文 1787→1765，无新增含中文文件（基线 JSON 已同步）。",
    upgrade: "**A/B 与 B→A→B 保真（已验收）**：7 canonical 各 1 组共 7 组经 `runBf01Roundtrip` 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 `vi.doMock('@maxid-open/vamis/contracts')` 过滤 A 契约）：B-only auto 属性均由 autoCollect 呈现（刻意不写入 builder ref，A 过滤后 0 诊断/0 悬空 ref/0 DOM 泄漏）— iframe.name、image.alt、images.delimiter、log.encoding、office-viewer.name、pdf-viewer.name、video.framesClassName；B-only 事件统一 mouseenter（A excludeEvents:['mouseenter']，B 菜单精确等于各契约全集，video 为 play/pause/ended + 3 宿主）。B1 真实控件写回 B-only 属性仅目标键变化并精确 undo/redo，A 代真实写保留字段（iframe.allow、image.src、images.name、log.placeholder、office-viewer.trackExpression、pdf-viewer.background 经 input；video.loop 经 switch）并 undo/redo；B2 从 A 结果重开恢复完整属性数（8/35/25/10/9/6/19）与完整事件菜单，并在真实节点触发 mouseenter 一次（BF01-MENTER|mouseenter）且 Schema 不变；unknownCard 对象（含 0/''/false/null/数组）、未知枚举 legacy-media-value、未知 themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真。",
    cleanup: "**旧清单删除（已核对）**：重写 `buildImagePanel`（旧 src/originalSrc/title/caption/alt/defaultImage/width/height/imageMode/thumbMode/href/enlargeAble 与中文分组标题全删），新增 `buildIframePanel`/`buildImagesPanel`/`buildLogPanel`/`buildOfficeViewerPanel`/`buildPdfViewerPanel`/`buildVideoPanel` 六个静态 PANEL_BUILDERS 键（PANEL_ALIASES 零改动），7 个 builder 全部改为 contract-property refs + customField（JSON/api-config-control/sentinel/input-text/只读源码卡）与 `__editorTitleKey` 分组；`event-actions.ts`/`builtins.ts`/`panels.ts`/`register.ts`/`extras`/`renderer-defs.ts` 零改动（本批 7 类型原无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 手写项，submit/reset/crud/page legacy 回退保持）。raw 属性页仅公共状态组 visible/visibleOn，无手写属性字段；组合后 7 canonical 全部属性恰 1 次、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；panel-metadata 中文 442→420、总中文 1787→1765（`scripts/editor-i18n-guard.mjs` exit 0，基线 JSON 已同步）。",
    gates: "**根 test / typecheck / 计划校验（已验收）**：9 个新测试文件（editor 7 文件 24 测 + SDK 2 文件 11 测）先临时回退本批全部生产改动保留测试得自然 RED（editor 7 文件 19 失败/5 通过；SDK 2 文件 5 失败/6 通过；`/tmp/vamis-bdispmedia-verify/rounds/{editor,sdk}-red.log`），恢复后定向 editor 24/24、SDK 11/11 全 GREEN（`rounds/{editor,sdk}-green.log`）。标准根 `pnpm test` 全绿（最终计数见 §7.3 本行记录）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫：found canonical 120、内建专用面板类型 130、属性/样式/事件 3736/36/487、运行时挂载待核 0）、i18n guard、`git diff --check`、`pnpm build`（SDK+playground）与 `preview:size` 全过。真实 Chromium **84/84**、0 pageerror、0 console error：编辑器 7 节点写回/undo/redo、只读卡、事件菜单、zh↔en 稳定 Schema/undo、7 类型外观 0 假 themeCss；运行时 7 组件渲染与属性、Image 点击/clickAction/preview/zoom、各组件宿主事件一次、iframe 动态 amis:detail、Log 行号/过滤/清空、Video play/pause/ended payload、zh↔en 运行时文案切换；Amis+Vamis 双站 16 页面全部 200，25 张截图逐张查看（`/tmp/vamis-bdispmedia-verify/shots/`）。",
    writeback: "**状态与证据回写（已验收）**：B-DispMedia 8 行、7 个最终单元、105 属性、24 事件、2 actions、显式空样式、7 包双语、7 组 A/B 与 Chromium/双站/根门禁证据已回写主规格 §13 B-DispMedia 审计段、计划与 CONTEXT；§7.3 已填实际 AI 分钟与 `/tmp/vamis-bdispmedia-verify/`；§6 八行同笔更新为已完成、§7.4.2 七个最终单元全勾、B-DispMedia 八项 Checklist 全勾。累计 **116/148** 实施单元、**123/155** CCP 行，下一阶段 B-Feed1；TODO 百分比不动。",
  },
  'B-Feed1': {
    props: '**属性真实写回 / undo（已验收）**：5 个独立 canonical 共 **59** 属性（**43 auto + 16 custom**，无 readonly 声明）：`alert` 12（8 auto+4 custom：level/body/title/msg/tpl/showIcon/icon/iconClassName/showCloseButton/closeButtonClassName/actions/data；msg 显式留白由 autoCollect 呈现）；`spinner` 12（10 auto+2 custom：show/showOn/size/overlay/tip/tipPlacement/delay/icon/spinnerClassName/spinnerWrapClassName/body/loadingConfig；tipPlacement 自动收集）；`avatar` 14（10 auto+4 custom：src/defaultAvatar/text/icon/size/shape/fit/gap/alt/draggable/crossOrigin/onError/badge/data；draggable 自动收集）；`toast` 9（7 auto+2 custom：items/position/timeout/closeButton/showIcon/level/title/allowHtml/msg）；`badge` 12（8 auto+4 custom：mode/text/value/size/level/overflowCount/position/offset/animation/visibleOn/className/style）。Toast/Badge 为非 renderer 宿主路径契约：属性保持对象字段名，新增 `property-contract.ts` 的 `bindPath` 组合支持（按 getByPath 读取当前值、生成控件 name 映射到 `toast.*`/`badge.*`），导出纯 `toastHostPropertyPanelLayout()`/`badgeHostPropertyPanelLayout()` 宿主布局槽位并在真实 `button` Action 与 `avatar` 宿主经 `pluginProperties`+`panelBody` 注入三代真实 VamisEditor 验证；两者刻意不入 PANEL_BUILDERS/PANEL_ALIASES/调色板/register/renderer-defs，不建伪 PanelOnlyPlugin。真实 VamisEditor 逐字段真实控件写回（Alert 12、Spinner 12、Avatar 14、Toast host 10 写回项含 auto msg、Badge host 12）驱动 Schema 目标路径变化并精确 undo/redo；`spinner.show`/`toast.showIcon`/`toast.allowHtml` 仅 defaultValue:true 面板提示，打开面板不写 Schema 且 `canUndo=false`；Avatar `size` 与 Badge `text/value` 经 numericStringOut 保数字（48/9），`actions/data/template/body/loadingConfig/badge/badge.offset/badge.style` 等复杂值 JSON/只读卡不字符串化；未知旧枚举、未知字段对象（含 0/空串/false/null/数组）、themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真；NON_PROPERTY 与属性名零交集（含 toast 顶层 body/message/msgType/mobileUI/args 与 items[] 实际消费边界、badge 根简写/宿主级 host.className/host.style/host.visibleOn）。',
    events: '**事件真实 payload（已验收）**：5 canonical 共 **10E + 0 专有动作**：`alert` 4E（宿主 click/mouseenter/mouseleave 由外层 `.vamis-node` 派发并带 context.nativeEvent；`close` 由 Alert.vue `rendererApi.dispatch("close", {})` 派发，payload 为当前数据域、无 nativeEvent，dataSchema 声明 data 通用对象；SDK/Chromium 实测 close 一次且 `.click.stop` 不冒泡宿主 click、prevented 保持提示显示）；`spinner`/`avatar` 各 3E 宿主鼠标（不在 SELF_CLICK/SELF_POINTER 集、SFC 无 runOnEvent，SDK 各事件恰好一次、payload nativeEvent.type 一致）；`toast`/`badge` 显式 `events: []`，`resolveEditorEvents`/`eventsForType`/Manager 均为 contract 且 0 项，不虚构 onEvent（ToastMessage/ToastHost/BadgeHost 无 runOnEvent）；`resolveEditorEvents` 领域事件菜单与无 Manager 路径一致、切语言后 eventName 不变、宿主显式 pluginEvents/events（含 `[]`）优先、submit legacy/reset generic 回退保留。',
    styles: '**样式真实计算值（已验收）**：5 canonical 的 SFC（Alert/Spinner/Avatar）与宿主件（ToastHost/ToastMessage/BadgeHost）源码核实均未调用组件级 `useCustomStyle`/`CustomStyle`，`styles` 全部显式 `[]`（0 区域，不伪造 themeCss/wrapperCustomStyle）。编辑器外观页 alert/spinner/avatar 的 themeCss.* 字段与 theme-base-fields 实测 0、无 contract-style 残留；toast/badge 宿主布局同样 0 伪造样式区，Property/Manager styleCount 0、三诊断 []。真实 Chromium 验证通用 `className`/`style` 落外层 `.vamis-node` 计算 color rgb(18,52,86)；Alert/Spinner/Avatar/Toast 的未知 `themeCss` 与 Alert/Avatar 未知 `wrapperCustomStyle` 不注入任何 style 文本（Action 宿主自身 wrapperCustomStyle 归 Action 契约，不作为 toast canonical 能力）；BadgeHost 角标内联 style/className 在 `.vamis-badge` 与标记落点真实生效；5 组 A/B 往返未知 themeCss/wrapperCustomStyle 深等保真。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：5 份同置 meta/locale 包 zh/en 键集合与键序严格一致、全非空、插值参数一致并全过 `validateComponentContractLocales`；每语言键数 Alert 31、Spinner 29、Avatar 35、Toast 23、Badge 26（合计 144）；纯 `@maxid-open/vamis/contracts` 入口导入零注册副作用（属性/事件/选项样本键返回裸 key）。运行时固定文案审计：Alert 关闭 aria 复用 core `Alert.close`（关闭提示↔Close alert），Toast 空消息兜底复用 core `Toast.fallback`（提示↔Notice），Spinner/Avatar/Badge/ToastHost/ToastMessage 无内置自然语言固定文案（不伪造 runtime 键）；SDK 同实例 `updateProps({locale})` zh→en→zh 实测 Alert.close aria 与 Toast fallback 实时切换、业务内容不变；宿主 `registerLocale` 预置与后续 `extendLocale` 覆盖优先、`VamisRoot translate` 覆盖 Alert.close 生效；同一已挂载 VamisEditor zh→en→zh 对 alert/spinner/avatar 与宿主注入 toast/badge 切换字段/分组/事件菜单 label 而 Schema/onEvent 键/undoStack/activeId 不变；i18n guard 通过（panel-metadata 手写中文旧字段清零、新 builder 分组使用 ASCII 占位 + __editorTitleKey）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：5 个单元各 1 组共 5 组；alert/spinner/avatar 经 `runBf01Roundtrip` 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 `vi.doMock("@maxid-open/vamis/contracts")` 过滤 A 契约）：B-only auto 属性均由 autoCollect 呈现（alert.msg、spinner.tipPlacement、avatar.draggable，A 过滤后 0 诊断/0 悬空 ref/0 DOM 泄漏）且 A 事件过滤 alert.close / spinner.mouseenter / avatar.mouseenter（B 菜单精确等于契约全集）；B1 真实控件写回 B-only 属性并精确 undo/redo（input/select/switch），A 代真实写保留字段（alert.title、spinner.tip、avatar.alt）并 undo/redo；B2 由 A 结果重开恢复完整属性数（12/12/14）与完整事件菜单并真实 mouseenter 一次（BF01-MENTER|mouseenter）且 Schema 不变。toast/badge 经自包含宿主三代夹具（同一真实 VamisEditor、真实 button/avatar 宿主、仅契约过滤）：A 用 `excludeOptionValues` 过滤 toast.position center / badge.position bottom-left，B 仅契约词包即多出对应选项；B1 用真实 select 写回 toast.position=center / badge.position=bottom-left 仅目标嵌套路径变化并 undo/redo（true 生效于 ToastHost/BadgeHost），A 代真实写保留字段（toast.msg、badge.visibleOn）并 undo/redo，B2 重开恢复 9/12 属性与完整选项并保留 A 所写值；toast/badge 各组 unknown 对象（0/空串/false/null/数组）、未知枚举、themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真。',
    cleanup: '**旧清单删除（已核对）**：重写 `buildAlertPanel`（旧手写 level/title/body/showIcon/showCloseButton 字段、中文 label/options 全删）并新增 `buildSpinnerPanel`/`buildAvatarPanel` 两个静态 `PANEL_BUILDERS` 键（PANEL_ALIASES 零改动），三者全为 contract-property refs + customField（textarea/json/input-text/select/switch）与 `__editorTitleKey` 分组；toast/badge 不建专用面板，导出 `toastHostPropertyPanelLayout()`/`badgeHostPropertyPanelLayout()` 纯宿主布局槽位（不注册 PanelOnlyPlugin、不入调色板/register/renderer-defs），属性通过 `property-contract.ts` 新增 `bindPath` 映射真实嵌套字段。`event-actions.ts`/`builtins.ts`/`panels.ts`/`register.ts`/`extras`/`renderer-defs.ts` 零改动（本批类型原无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 手写项，submit/reset/crud/page legacy 回退保持）。raw `buildPanelBody(..., composeContractProperties:false, composeContractStyles:false)` 属性页仅公共状态组 visible/visibleOn，无手写业务字段；组合后 alert/spinner/avatar 契约属性各恰 1 次、Manager 三诊断 []；toast/badge 宿主布局 strict compose 0 诊断且每属性恰 1 次；legacyFieldsForPanel/typeProps/fieldsForType 键无重复。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：9 个新测试文件（editor 7 文件 25 测 + SDK 2 文件 12 测）先保留测试并临时回退本批全部生产改动获得自然 RED（editor 7 文件 20 失败/5 通过；SDK 2 文件 1 失败/11 通过——运行时 i18n 测试复用既有 core Alert.close/Toast.fallback，故仅契约 locale 断言自然 RED；`/tmp/vamis-bfeed1-verify/rounds/{editor,sdk}-red.log`），恢复后定向 editor 25/25、SDK 12/12 全 GREEN。标准根 `pnpm test` 全绿（含 version:check/registry:check，最终计数见 §7.3）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫：found canonical 125、内建专用面板类型 133、属性/样式/事件 3795/36/497、运行时挂载待核 0）、i18n guard、`git diff --check`、`pnpm build` 与 `preview:size` 全过。真实 Chromium 覆盖编辑器 alert/spinner/avatar 写回+undo/redo、事件菜单、zh↔en 稳定 Schema/undo、外观 0 假 themeCss，以及运行时 Alert/Spinner/Avatar/BadgeHost/ToastHost、真实鼠标事件与样式计算值；Amis+Vamis 双站 5 路由全部 200 并截图逐张查看（`/tmp/vamis-bfeed1-verify/`）。',
    writeback: '**状态与证据回写（已验收）**：B-Feed1 5 行、5 个最终单元、59 属性、10 事件、显式空样式、5 包双语（每语言 144 键）、5 组 A/B 与 Chromium/双站/根门禁证据已回写主规格 §13 B-Feed1 审计段、计划与 CONTEXT；§7.3 已填实际 AI 分钟与 `/tmp/vamis-bfeed1-verify/`；§6 五行同笔更新为已完成、§7.4.2 五个最终单元全勾、B-Feed1 八项 Checklist 全勾。累计 **121/148** 实施单元、**128/155** CCP 行，下一阶段 B-Feed2；TODO 百分比不动。',
  },
  'B-Feed2': {
    props: '**属性真实写回 / undo（已验收）**：4 个独立 canonical 共 **40** 属性（**24 auto + 16 custom**，无 readonly 声明）：`audio` 7（4 auto+3 custom：src/autoPlay/loop/inline/rates/controls/progressInterval）、`tasks` 23（17 auto+6 custom：items/name/checkApi/interval/submitApi/reSubmitApi/6 个文案/statusTextMap/statusLabelMap/6 个状态码/3 个类名）、`web-component` 4（2 auto+2 custom：tag/props/body/name）、`vamis` 6（1 auto+5 custom：value/name/defaultValue/schema/body/props；amis 别名共享）。4 个新专用面板均 contract-property refs + autoCollect（audio.loop、tasks.name、web-component.name、vamis.name 不显式引用，A 过滤后 0 诊断/0 悬空 ref）；真实 VamisEditor 逐字段真实控件写回（audio 7/tasks 23/web-component 4/vamis 6，含 api-config-control 三接口与 JSON items/rates/controls/props/body/schema/defaultValue/value），仅目标路径变化并精确 undo/redo，打开面板不写 defaultValue（audio.inline/progressInterval、tasks.interval/6 个状态码）且无多余历史；未知对象（0/空串/false/null/数组）、未知枚举、themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真；NON_PROPERTY 与属性零交集（audio playbackRate/muted/volume 等、tasks retriable/loadingConfig/disabled、web-component props.*/body[].*/shadowRoot、vamis value.*/schema.*/body.*/defaultValue.*/props.*/invalid 等逐项 owner）。',
    events: '**事件真实 payload（已验收）**：4 canonical 共 **13E + 0 专有动作**：audio/tasks/vamis 各 3 宿主鼠标（click/mouseenter/mouseleave 由外层 `.vamis-node` 派发并带 context.nativeEvent；三者 SFC 无 runOnEvent/专有事件；`amis` 别名经 scenarioTypes 继承 vamis 同 3 事件）；web-component 4E（宿主三鼠标同上 + `change` 由 name 绑定/DOM change 监听经 rendererApi.dispatch 单次派发，detail 合并进事件数据，dataSchema 声明 data.value 与 context.nativeEvent；修复前组件内对宿主三鼠标重复监听，现 syncListeners 跳过 click/mouseenter/mouseleave 仅由外层派发；任意 onEvent 键对应 DOM CustomEvent 经同一桥接单次派发，事件名动态不枚举）。SDK/Chromium 实测各事件恰好一次、nativeEvent.type 与 dataSchema 一致；web-component 真实 hover/click 与 change/custom-ping detail 实测；事件页/Manager/无 Manager 路径来源均为 contract 且仅一次；宿主显式 pluginEvents/events 含 [] 优先、submit legacy/reset generic 回退保持。',
    styles: '**样式真实计算值（已验收）**：4 canonical 的 SFC（Audio/Tasks/WebComponent/VamisEmbed）源码核实均未调用组件级 useCustomStyle，`styles` 全部显式 []（0 区域，不伪造 themeCss/wrapperCustomStyle）；`themeCss`/`wrapperCustomStyle` 入 NON_PROPERTY 原值透传。编辑器外观页 audio/tasks/web-component/vamis 与 amis 别名 themeCss.* 字段、theme-base-fields、contract-style、wrapperCustomStyle 字段实测均 0，Manager styleCount 0、三诊断 []；Chromium getComputedStyle 对 5 个节点通用 className/style 实测 color rgb(18,52,86)、class 生效；未知 fakeFeed2Theme/.fake-feed2 不注入任何 style 规则或 wrapper 类；4 组 A/B 往返未知 themeCss/wrapperCustomStyle 深等保真。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：4 份同置 meta/locale 包 zh/en 键集合与键序严格一致、全非空、插值参数一致并全过 validateComponentContractLocales；每语言键数 Audio 18、Tasks 53（含 18 runtime）、WebComponent 17（含 change）、VamisEmbed 16，合计 104；纯 contracts 入口零注册副作用。运行时文案核实：Audio 仅数值/符号倍速与时间格式、WebComponent 无固定文案、VamisEmbed 仅 D8 诊断日志与 Amis parity console.warn（不入词包）；Tasks 默认列名/六状态文案/按钮/缺配置与加载提交失败 18 键接入 Tasks.runtime.* 并由 SFC setup 注册，同实例 updateProps zh→en→zh 实测表头/状态/按钮/load 失败/提交失败实时切换，失败行以 __errorKey 重译，schema 内容未变时切语言不重置本地 items，告警按触发时 locale 输出；宿主 registerLocale 预置与后续 extendLocale 覆盖优先、VamisRoot translate 覆盖生效；同一挂载 VamisEditor zh→en→zh 对 5 节点切换字段/分组/事件菜单 label 而 Schema/onEvent 键/undoStack/activeId 不变；i18n guard 总中文 1755 不变。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：4 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock("@maxid-open/vamis/contracts") 过滤 A 契约）：B-only auto 属性均由 autoCollect 呈现（audio.loop、tasks.name、web-component.name、vamis.name；A 过滤后 0 诊断/0 悬空 ref/0 DOM 泄漏）且 A 事件过滤 mouseenter；B1 真实控件写回 B-only 属性（switch/input）并精确 undo/redo，A 代真实写保留字段（audio.autoPlay switch、tasks.btnText input、web-component.tag input、vamis.defaultValue 字符串 JSON）并 undo/redo；B2 由 A 结果重开恢复完整属性数（7/23/4/6）与完整事件菜单（web-component 含 change）并真实 mouseenter 一次 BF01-MENTER|mouseenter 且 Schema 不变；unknown 对象（0/空串/false/null/数组）、未知枚举、themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真。',
    cleanup: '**旧清单删除（已核对）**：四个类型原先均无专用面板/手写字段（非 contract 时仅通用回退），本批新增 buildAudioPanel/buildTasksPanel/buildWebComponentPanel/buildVamisEmbedPanel 四个静态 PANEL_BUILDERS 键，PANEL_ALIASES 增 amis→vamis；全部使用 contract-property refs + customField（input-text/json/api-config-control）与 __editorTitleKey 分组，未写入任何中文硬编码；autoCollect 呈现 audio.loop、tasks.name、web-component.name、vamis.name；raw buildPanelBody(..., composeContractProperties:false, composeContractStyles:false) 属性页仅公共状态组 visible/visibleOn，组合后 40 属性各恰 1 次、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（本批类型原无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 手写项），submit/reset legacy 与 input-kv/crud/dialog absent 保持。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：9 个新测试文件（editor 7 文件 23 测 + SDK 2 文件 11 测）先保留测试并临时回退本批生产改动（contracts.ts/panel-metadata.ts/Tasks.vue/WebComponent.vue 与 8 个新 meta/locale）获得自然 RED（editor 7 文件 19 失败/4 通过；SDK 2 文件 7 失败/4 通过；/tmp/vamis-bfeed2-verify/rounds/{editor,sdk}-red.log），恢复后定向 editor 23/23、SDK 11/11 全 GREEN。标准根 pnpm test 全绿（计数见 §7.3）、pnpm typecheck 0、pnpm contract:plan:check 含漂移守卫、i18n guard、git diff --check、pnpm build 与 preview:size 全过。真实 Chromium 59/59、0 pageerror、0 console error：编辑器 5 节点（audio/tasks/web-component/vamis/amis）面板属性数/0 诊断、真实输入写回+undo/redo、事件菜单、zh→en→zh Schema/undo/activeId 稳定、外观 0 假 themeCss；运行时 Audio 属性与倍速交互、Tasks 6 状态与按钮/文案切换、WebComponent 标签/属性透传与真实 hover/click+change/custom-ping、Vamis 取值优先级与 amis 别名、5 节点宿主鼠标事件各一次与计算样式；Amis+Vamis 双站 4 路由全部 200，15 张截图逐张查看（/tmp/vamis-bfeed2-verify/）。',
    writeback: '**状态与证据回写（已验收）**：B-Feed2 4 行、4 个最终单元、40 属性、13 事件、显式空样式、4 包双语（每语言 104 键）、4 组 A/B 与 Chromium/双站/根门禁证据已回写主规格 §13 B-Feed2 审计段、计划与 CONTEXT；§7.3 已填实际 AI 分钟与 /tmp/vamis-bfeed2-verify/；§6 四行同笔更新为已完成、§7.4.2 四个最终单元全勾、B-Feed2 八项 Checklist 全勾。累计 125/148 实施单元、132/155 CCP 行，下一阶段 B-Overlay；TODO 百分比不动。',
  },
  'B-Overlay': {
    props: '**属性真实写回 / undo（已验收）**：2 个独立 canonical 共 36 属性（22 auto + 14 custom）：dialog 19（13 auto + 6 custom：title/body/size/width/height/confirm/actions/showCloseButton/closeOnEsc/closeOnOutside/showErrorMsg/showLoading/disabled/draggable/headerClassName/bodyClassName/footerClassName/data/name）、drawer 17（11 auto + 6 custom：title/body/position/size/width/height/confirm/actions/overlay/showCloseButton/closeOnEsc/closeOnOutside/headerClassName/bodyClassName/footerClassName/data/name）。共享 overlay-properties.ts 生成 title/body/width/height/actions/data/name/三个区域类名/confirm 规格与词条；全字段无 defaultValue，显式 false/0/空串与未知枚举保真，title/body 对象或数组落 contract-property-readonly 只读卡不字符串化，width/height 经 numericStringOut 保 number/string。真实 VamisEditor 对 dialog 19 字段与 drawer 17 字段逐项真实控件写回并精确 undo/redo，裸节点打开不写默认字段、canUndo=false；未知 schema/themeCss/wrapperCustomStyle/onEvent 全程深等保真（b-overlay-editor-writeback.test.ts）。',
    events: '**事件真实 payload（已验收）**：两个 canonical 各 5 事件 click/mouseenter/mouseleave（宿主三鼠标，payload 含 context.nativeEvent）+ confirm/cancel（OverlayHost.dispatchDialogEvent/dispatchDrawerEvent 与 core actions 派发，event.data 为弹层数据、无 nativeEvent，dataSchema 仅 data object，prevented 保持弹层打开）。真实 SDK 交互：打开弹层→更新数据→关闭按钮首次 cancel 被 preventDefault 保持打开、再次 cancel 关闭；重新打开点确认仅 confirm 一次并关闭；erroneous double dispatch 0。编辑器事件菜单与 Manager/无 Manager 路径均恰为 click/mouseenter/mouseleave/confirm/cancel；切语言 eventName 不变；宿主显式 events/pluginEvents 含 [] 优先。',
    styles: '**样式真实计算值（已验收）**：dialog/drawer 各 6 个真实 themeCss 区域（dialogClassName / dialogMaskClassName / dialogHeaderClassName / dialogTitleClassName / dialogBodyClassName / dialogFooterClassName 与 drawer* 对应），states 仅 default，root 区域含 wrapperCustomStyle root selector；capabilities 按区域声明（容器 7 项、头部/正文/底部 6 项、标题 font/background/padding/margin、遮罩 background）。OverlayHost 与内嵌 Dialog.vue/Drawer.vue 均调用 useCustomStyle/CustomStyle 并以 default important 权重覆盖基础皮肤；OverlayHost 把 dialogClassName/wrapperClass 挂 DialogContent、mask class 挂 overlayClass、header/title/body/footer 各落实类名，Drawer 同挂 SheetContent/overlay/header/title/body/footer 并消费 className；通用 style 合并 resolveInlineStyle。真实 Chromium getComputedStyle 对 dialog/drawer 各 6 区域 + wrapperCustomStyle root/子选择器命中真实目标，关闭后计算值与 <style> 均清理；harness 内嵌与真实浮层双路径通过，未知 themeCss/wrapper 不注入。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：Dialog.meta/locale 与 Drawer.meta/locale 同置，每语言各 56 键（合计 112），键集合/顺序/非空/插值一致并通过 validateComponentContractLocales；纯 contracts 入口零注册副作用。运行时复用 core 既有 Dialog.title/Dialog.close/cancel/confirm 键，不造新 runtime 键（包内 .runtime. 键 0）；同一挂载实例 zh→en→zh 覆盖默认标题 弹框↔Title、关闭 aria 关闭↔Close、默认按钮 取消/确认↔Cancel/Confirm，业务标题/正文保持不变；registerLocale 预置与 extendLocale 后续覆盖优先、VamisRoot translate 覆盖与缺键回退通过。真实 VamisEditor 同实例切换 19/17 字段标签、分组与事件菜单标签，Schema/onEvent 键/选择器/undo 栈/activeId 不变。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：同一套 editor 生产代码与面板下，A 通过契约过滤去掉 draggable（dialog）/overlay（drawer）与 confirm（dialog）/cancel（drawer），A 不出现对应字段/事件且诊断空；B 真实出现并经真实控件写回生效，B2 从 A 结果重开恢复完整 19/17 属性与 5 事件；未知字段对象（含 0/空串/false/null/数组）、未知枚举、未知 themeCss、wrapperCustomStyle、onEvent 自定义键全程深等保真，6 区域样式声明在 A/B 保持（b-overlay-roundtrip.test.ts）。',
    cleanup: '**旧清单删除（已核对）**：开工审计 dialog/drawer 原无专用 builder（PANEL_BUILDERS 无键），属性页仅通用回退，事件来源均为 generic，TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 无对应手写项；本批新增 buildDialogPanel/buildDrawerPanel 两个静态 PANEL_BUILDERS 键，全部为 contract-property refs + customField（input-text/textarea/json）与 __editorTitleKey 分组，raw 属性页仅公共状态组 visible/visibleOn，draggable/overlay 由 autoCollect 呈现。event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动，submit/reset legacy 与 wizard/input-kv/crud 等未迁移类型保持。旧测试 3 处 dialog absent/generic 断言最小正向更新为 wizard 仍 absent/generic。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：9 个新测试文件（editor 7 文件 16 测 + SDK 2 文件 8 测）先临时回退全部本批生产改动保留测试得自然 RED（editor 7 文件 14 失败/2 通过；SDK 2 文件 4 失败/4 通过；/tmp/vamis-boverlay-verify/rounds/{editor,sdk}-red.log），恢复后全 GREEN。定向 typecheck 0、i18n guard 通过；Chromium 35/35、0 pageerror、0 console error（编辑器真实写回/undo、事件菜单、外观 6 区域真实 themeCss 字号控件写回、运行时内嵌+浮层 getComputedStyle、prevented/confirm/cancel/setValue/清理、zh↔en 与双站 4 路由 9 张截图逐张查看）。标准根 pnpm test、pnpm build 与 preview:size 结果见 §7.3 与执行报告。',
    writeback: '**状态与证据回写（已验收）**：§6 两行（CCP-145/146）同笔改为已完成、§7.4.2 unit:dialog/unit:drawer 同笔勾选、B-Overlay 八项 Checklist 全勾；§7.3 行填入实际 AI 分钟与 /tmp/vamis-boverlay-verify/ 全部证据；主规格 §13 追加 B-Overlay 审计记录，CONTEXT 更新最近交付与后续计划。累计 127/148 实施单元、134/155 CCP 行，下一阶段 B-PageSvc；TODO 百分比不动。',
  },
  'B-DispText': {
    props: "**属性真实写回 / undo（已验收）**：12 canonical 共 **140** 属性（**104 auto + 36 custom**，无 readonly 声明；复杂对象 custom 以 JSON/只读卡保真）：`code` 11（8 auto+3 custom：value/name/source/language/editorTheme/tabSize/wordWrap/lineNumbers/folding/customLang/maxHeight）；`date`/`datetime`/`time`/`month` 各 9（8 auto+1 custom：value/name/format/displayFormat/valueFormat/fromNow/updateFrequency/placeholder/displayTimeZone；四者各自独立 canonical，共用 rest/StaticValue.vue 与 display-date 纯规格）；`tpl` 17（10 auto+7 custom：value/name/source/tpl/html/text/raw/inline/wrapperComponent/showNativeTitle/maxLine/badge/popOver/popOverEnable/popOverEnabled/popOverEnableOn/textOverflow；html 为 scenarioTypes alias，禁止另建 html 键）；`json` 15（12 auto+3 custom：value/name/source/placeholder/levelExpand/displayDataTypes/sortKeys/quotesOnKeys/ellipsisThreshold/enableClipboard/enablePathCopy/searchable/searchPlaceholder/virtualThreshold）；`link` 10（8 auto+2 custom：href/name/body/blank/htmlTarget/title/disabled/icon/rightIcon/badge）；`mapping` 10（5 auto+5 custom：name/value/map/source/placeholder/defaultValue/valueField/labelField/itemSchema/data，map 为 object custom JSON 控件不字符串化）；`markdown` 5（2 auto+3 custom：value/name/source/src/options）；`remark` 23（16 auto+7 custom：content/title/body/label/icon/shape/placement/trigger/rootClose/delay/mouseEnterDelay/mouseLeaveDelay/mobileUI/popOverContainerSelector/tooltip/tooltipClassName/tooltipStyle/tooltipTheme/offset/showArrow/enterable/tooltipArrowClassName/tooltipBodyClassName）；`search-box` 13（11 auto+2 custom：name/placeholder/target/value/mini/enhance/clearable/searchImediately/clearAndSubmit/loading/loadingOn/mobileUI/history）。`value`（code/json/markdown/mapping）与 `maxHeight` 等保持数字/对象/数组类型；`ellipsisThreshold`/`virtualThreshold` 支持 false 哨兵；`code.customLang`、`json.value`、`mapping.map/data`、`remark.trigger/delay/tooltipStyle/offset`、`search-box.history` 经平台 JSON customField 真实编辑，`tpl.popOver` 与 `mapping.itemSchema` 保留只读源码卡不字符串化。真实 VamisEditor 对 13 个类型（12 canonical + html alias）逐字段真实控件写回、画布更新、精确 undo/redo 与打开面板不补写默认值，全部诊断 []（`b-disptext-editor-writeback.test.ts`）；`NON_PROPERTY` 与属性零交集，未消费字段（code.options/wrapperComponent/theme、json.jsonTheme/iconStyle/hideRoot、link.label/value/url、mapping.mapping、date.tpl/kilobitSeparator/dateFormat/showSeconds/timezone/native/strictMode、tpl/remark/search-box嵌套字段与 disabled/state 等）逐项写明 owner。",
    events: "**事件真实 payload（已验收）**：12 canonical 共 **40E** = **36 宿主鼠标 + 4 SearchBox 专有**；除 search-box 外 11 canonical 各仅 click/mouseenter/mouseleave 宿主事件（由外层 `.vamis-node` 真实派发并带 context.nativeEvent）；`tpl` 的 html alias 经 scenarioTypes 继承 3 宿主事件；`search-box` 为 search/change/focus/blur（真实 runOnEvent）加 click/mouseenter/mouseleave。逐事件实测：host 三事件在 13 个类型上各触发一次且 native 类型一致（SDK happy-dom 与 Chromium 真鼠标/悬停）；SearchBox `focus` nativeEvent、`change` data.value（真实 input 时 context.nativeEvent.type=input）、`search` data 合并当前数据与 name 字段（keywords:vamis，无 value/context.nativeEvent；真实点击一次），`prevented search` 仍派发一次但阻止 runQuery 与 localStorage 历史写入，`focus`/`blur` 带 nativeEvent；契约 dataSchema 与真实 payload 对照一致。事件下拉 Manager/无 Manager 与 eventsForType 各一次、切语言 eventName 不变、宿主显式 events/pluginEvents 含 [] 覆盖优先、submit legacy 与 reset generic 回退保留；旧 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS 对 12 类型本无手写项，未误删。",
    styles: "**样式真实计算值与显式空样式边界（已验收）**：12 个 canonical 的 SFC/子件（Code/Json/JsonNode/Markdown/Tpl/Link/Mapping/SearchBox/StaticValue/Remark 与相关 Host）均未调用组件级 useCustomStyle，全部 `styles: []`（0 区域）；`themeCss`/`wrapperCustomStyle` 入 NON_PROPERTY 原值透传，组合面板/Manager styleCount 0、三诊断 []、无 contract-style 残留，编辑器外观页 theme-base-fields 实测 0（Chromium 对 code/date/datetime/time/month/tpl/html/json/link/mapping/markdown/remark/search-box 共 13 节点）。真实浏览器对 13 个外层 `.vamis-node` 在 schema `className: 'disp-business-cls'` + `style:{color:'rgb(18,52,86)'}` 下用 getComputedStyle 逐一断言 class 与 color `rgb(18, 52, 86)` 生效；未知 `themeCss.fakeDispTheme`/`wrapperCustomStyle['.fake-disp-*']` 不注入任何 `<style>`，挂载期间/卸载后均无假节点；A/B 12 组往返未知 themeCss/wrapperCustomStyle 深等保真。",
    i18n: "**zh-CN / en-US 与宿主覆盖（已验收）**：12 份同置 `*.locale.ts` zh/en 键集合与键序严格一致、全非空、插值参数一致并全过 `validateComponentContractLocales`；键数（每语言）Code 27、Date/Datetime/Time/Month 各 19、Tpl 30、Json 39（含 13 个 runtime 键）、Link 22（含 1 runtime）、Mapping 20、Markdown 15（含 1 runtime）、Remark 42、SearchBox 35；纯 `@maxid-open/vamis/contracts` 导入零注册副作用（`b-disptext-pure-locales.test.ts`）。运行时固定文案审计与收敛：Json 的搜索占位/新增/复制/移除/编辑/键名/更新/计数等 13 键经 Json/JsonNode 注册 `JSON_RUNTIME_LOCALES` + translateComponentRuntime 双语且同实例响应式切换；Link 缺省 label 接 `Link.runtime.label`；Markdown 非 Error 加载失败保留 reactive loadError 并随 locale 重译 `Markdown.runtime.loadFailed`；StaticValue 日期无效复用 core `Date.invalid` 随 locale 变英文；SearchBox 复用 core `placeholder.enter`/`searchHistory`/`clear`；Code/Tpl/Mapping/Remark 源码核实无内置运行时固定文案，未伪造 runtime 键。宿主 `registerLocale`/`extendLocale` 预置与后续覆盖优先，真实 VamisEditor 同实例 zh→en→zh 对 13 节点切换属性 label/选项/分组/事件菜单/dataSchema 标题且 Schema/onEvent 键/undoStack/activeId 不变；SDK updateProps 同实例切换 Json 搜索/节点操作、Link、Markdown 失败、日期无效与 SearchBox 移植文案，Chromium 144/144 复核。i18n guard 中文计数 panel-metadata 494 / event-actions 202 保持基线，无新增硬编码。",
    upgrade: "**A/B 或等效升级 + B→A→B 保真（已验收）**：12 canonical 各 1 组共 **12 组**经 `runBf01Roundtrip` 三代真实 VamisEditor（同一生产代码、布局、宿主与面板，仅 `vi.doMock('@maxid-open/vamis/contracts')` 按 A 过滤）：code 过滤 source + editorTheme.hc-black + mouseenter；date/datetime/time/month 过滤 displayTimeZone + mouseenter；tpl/markdown 过滤 source + mouseenter；json 过滤 sortKeys + mouseenter；link 过滤 name + mouseenter；mapping 过滤 placeholder + mouseenter；remark 过滤 tooltipArrowClassName + mouseenter；search-box 过滤 mobileUI + focus。B 仅契约/词包即自动出现 B-only 字段/选项/事件（均为 auto 属性且由 autoCollect 呈现，A 0 诊断 0 悬空 ref）；B1 真实控件写回 B-only 字段仅目标键变化并 undo/redo；A 代真实输入一个保留字段并 undo/redo；B2 用 A 结果重开恢复全量属性/事件菜单并真实 mouseenter 一次（toast BF01-MENTER），未知字段对象含 0/''/false/null/数组、未知枚举、themeCss、wrapperCustomStyle、onEvent 含自定义键全程深等保真；html alias 在 editor/Manager 与 contracts 测试中确认同面板、同契约、同事件。",
    cleanup: "**旧清单删除（已核对）**：重写 `buildTplPanel`/`buildMappingPanel`/`buildSearchBoxPanel`/`buildRemarkPanel`（旧手写 tpl/maxLine/showNativeTitle、mapping name/map/source/placeholder/defaultValue/valueField/labelField、search-box name/placeholder/target/value/mini/enhance/searchImediately/clearable/clearAndSubmit、remark content/label/icon/placement/trigger/shape 字段全删）为纯 `contract-property` ref + contractPropRef customField；新增 `buildCodePanel`/`buildJsonPanel`/`buildLinkPanel`/`buildMarkdownPanel` 与 `buildDateDisplayPanel`/`buildDatetimeDisplayPanel`/`buildTimeDisplayPanel`/`buildMonthDisplayPanel` 八个静态 PANEL_BUILDERS 键；PANEL_ALIASES 新增 html→tpl alias 映射（不新建 HTML_CONTRACT）。`event-actions.ts`/`builtins.ts`/`panels.ts`/`register.ts`/`extras`/`renderer-defs.ts` 零改动（原先进类型无 legacy 事件键）；buildPanelBody 原始属性页除公共状态组 visible/visibleOn/disabled 外无手写字段；组合后每 canonical 全部属性恰 1 次、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；panel-metadata 中文计数 494 不变（基线保持）。",
    gates: "**根 test / typecheck / 计划校验（已验收）**：全部新切片按临时回退生产改动的自然 RED→恢复 GREEN 留档（editor 6 文件 23 失败 / 3 通过，SDK 2 文件 3 失败 / 5 通过；`/tmp/vamis-bdisptext-verify/rounds/*-red-baseline.log`）。批次收口标准根 `pnpm test` **4343/4343**（formula 185、core 1520、pro 182、editor 1027、SDK 1429，含 version:check/registry:check）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫：found canonical 91、内建专用面板类型 100、属性/样式/事件 3357/33/384、运行时挂载待核 0）、i18n guard、`git diff --check`、`pnpm build` 与 `preview:size` 全过。真实 Chromium **144/144**、0 pageerror、0 console error（运行时 13 节点样式/事件/i18n/卸载、编辑器 13 节点写回 undo、双站 10 路由），保存 25 张截图并逐页通过联系表核对；Amis 8888 与 Vamis 5173 双站文档页 20/20 HTTP 200 + 正文 >500。",
    writeback: "**状态与证据回写（已验收）**：12 canonical 的 140 属性、40 事件、显式空样式、双语、12 组 A/B 与 Chromium/双站证据已回写主规格 §13 B-DispText 审计段、计划与 CONTEXT；§7.3 已填实际 AI 分钟与 `/tmp/vamis-bdisptext-verify/`；§6 十行同笔更新为已完成、§7.4.2 九个最终单元全勾、B-DispText 八项 Checklist 全勾。累计 **87/148** 实施单元、**93/155** CCP 行，下一阶段 B-DispBadge；TODO 百分比不动。",
  },
  'B-Date2': {
    props: "**属性真实写回 / undo（已验收）**：5 个独立 canonical（input-date-range 含 scenarioTypes input-datetime-range、input-month-range、input-quarter-range、input-time-range、input-year-range）共用纯工厂 date-range-properties.ts：各 66 属性（FormItem G4 35 去 placeholder + 自有 31；50 auto + 16 custom），合计 **330P（250 auto + 80 custom）**；labelKey owner FormItem G4 **175**、自有前缀 **155**。自有 31 项=value/format/valueFormat/inputFormat/displayFormat/timeFormat/timeConstraints/viewMode/minDate/maxDate/minDuration/maxDuration/shortcuts/ranges/transform/disabledDate/startPlaceholder/endPlaceholder/extraName/joinValues/delimiter/utc/clearable/closeOnSelect/embed/animation/readOnly/inputForbid/popOverContainerSelector/mobileUI/resetValue；与 NON_PROPERTY（type/id/className/style/themeCss/wrapperCustomStyle/onEvent/placeholder/dateFormat/timezone/showSeconds/native/strictMode）零交集。仅无条件 `!== false` 的 joinValues/clearable/closeOnSelect/animation 设 defaultValue true；format/displayFormat/viewMode/shortcuts 等动态回退不写死；显式 false/0/空串/null 与未知枚举保真；timeConstraints/shortcuts/ranges/transform/disabledDate custom 只读卡不字符串化；value/resetValue 用 sentinel customField 支持字符串与数组/对象 JSON 原样往返；mobileUI 由 autoCollect 收集。真实 VamisEditor 六类型写回 format/clearable/viewMode/joinValues/delimiter/animation 与 value JSON 数组并 undo/redo 精确，全部诊断 []。",
    events: "**事件真实 payload（已验收）**：5 canonical × 6E = **30E（15 专有 change/focus/blur + 15 宿主鼠标 click/mouseenter/mouseleave）**；6 type 均不在 SELF_CLICK/SELF_POINTER 豁免集，外层 `.vamis-node` 真实派发宿主鼠标三事件并带 context.nativeEvent。input-date-range 契约 scenarioTypes 声明 input-datetime-range，resolveEditorEvents/eventsForType/Manager 三路径来源均 contract 且 6 事件各一次。dataSchema：change 仅 data.value（无 context，payload value 与同名键为提交格式值：joinValues 默认 delimiter 拼接字符串、false 时为起止数组、extraName 时 payload 为拼接值而字段分别写 name/extraName；写值前派发且 prevented 阻止写值）；focus/blur 有 context.nativeEvent（data.value 为当前已提交区间值，异步写值未完成时 blur 仍可能读旧值如实记录）；宿主三事件 context.nativeEvent。SDK happy-dom 实测 focus→change→blur 各一次、值/同名键一致、prevented 阻写、joinValues=false 数组、delimiter '~'、extraName 双字段、clear change 与 store 同步、ranges 优先 shortcuts、embed 自动提交、format/inputFormat 回退、array/object 初值、min/max 与 duration 禁用窗口、disabledDate/transform 函数；Chromium 44/44 一致；切语言 eventName 不变；宿主 events 含 [] 覆盖优先，submit legacy 与 reset generic 回退保留。",
    styles: "**样式真实计算值（已验收）**：DateRange.vue 与 calendar 子件均不调用组件级 useCustomStyle，5 canonical 的 styles 显式 []（0 样式区域，不伪造 themeCss/wrapperCustomStyle）；themeCss/wrapperCustomStyle 入 NON_PROPERTY 原值透传，组合面板/Manager styleCount 0、样式诊断 []、无未解析 contract-style 残留。真实 Chromium 验证 generic className 落外层 .vamis-node（range-business-cls）、style.color 计算值 rgb(18, 52, 86) 生效、未知 themeCss.fakeRangeTheme/wrapperCustomStyle['.fake-range'] 未注入 style 标签、编辑器外观页 theme-base-fields 数为 0；5 组 A/B 往返未知 themeCss/wrapperCustomStyle 深等保真。",
    i18n: "**zh-CN / en-US 与宿主覆盖（已验收）**：5 份同置 locale 包 zh/en 键集合与顺序一致、全部非空、插值参数一致，validateComponentContractLocales 全 []；每包每语言 **112 键**（FormItem 56 + host mouse 8 + 自有属性 31/选项 5/事件 8/组 4 = 自有 56），跨包自有前缀零交集、FormItem 共享键值一致；纯 @maxid-open/vamis/contracts 导入 0 注册副作用。运行时内置文案审计：DateRange.vue 与 calendar 子件无硬编码中文，全部复用 core 既有 DateRange.*/Calendar.*/Date.*/clear/cancel/confirm 双语键，不造组件 runtime 键。SDK 同实例 updateProps zh→en→zh 实测 8 组起止占位（6 类型+自定义+数组字段）、清除 aria 清空↔Clear、范围快捷键标签 昨天/最近7天/上周/这个月/上个月/上个季度↔英文实时切换且输入值/业务固定占位不变；VamisRoot translate 覆盖 Calendar.startPick/endPick 生效且缺键回退正常。真实 VamisEditor 同实例 zh→en→zh 六选中节点属性 label/分组标题/事件菜单 label 切换而 Schema/onEvent/undoStack/activeId 不变；extendLocale 预置与后续覆盖优先、cover:false 注册不覆盖宿主。panel-metadata.ts 中文基线 519→494（总 1868→1843，已同步基线 JSON），event-actions.ts 保持 202。",
    upgrade: "**A/B 与 B→A→B 保真（已验收）**：5 canonical 各 1 组共 5 组经 runBf01Roundtrip 三代真实 VamisEditor（同生产代码/布局/宿主，仅 vi.doMock 契约查询过滤）：A 用 excludeProps:['mobileUI']、excludeEvents:['mouseenter']、excludeOptionValues:{viewMode:['time']} 构造差量，B 仅契约/词包变化即多出 auto 收集 mobileUI 开关、viewMode time 选项与 mouseenter 菜单事件；B-only 为自动收集或菜单项故 A 面板 0 诊断 0 悬空 ref。B1 真实 DOM 开关写回 mobileUI:true 仅目标键变化并 undo/redo；A 代真实输入 format 到新格式并 undo/redo；B2 由 A 结果重开恢复 66 属性/6 事件与 mobileUI 控件，外层 .vamis-node 真实 mouseenter 触发配置 toast 一次且 Schema 不变。5 组全部验证未知 unknownRange 对象（含 0/''/false/null）、未知枚举、themeCss/wrapperCustomStyle/onEvent 自定义键深等保真、B1/B2 三诊断 []、styles []。",
    cleanup: "**旧清单删除（已核对）**：迁移前真实 VamisEditor 快照 /tmp/vamis-bdate2-verify/pre-fallback.json（HEAD f54cf264）：input-date-range 有手写 buildInputDateRangePanel 25 个右栏字段（legacyFields 25/domFieldCount 25），input-datetime-range/input-month-range/input-quarter-range/input-time-range/input-year-range 非专 hasDedicatedPanel=false 右栏仅 name/label/format/value/visible/visibleOn 6 字段，六 type 契约 absent、事件 generic（includeGeneric:false 时 none）、样式 none。迁移后重写 buildInputDateRangePanel 为共享 buildDateRangePanel + contract-property refs（50 个显式 ref 覆盖除 mobileUI 外 30 自有字段 + FormItem 基础/状态/校验 refs；mobileUI 由 autoCollect） + FormItem 基础/状态/校验 refs；mobileUI 由 autoCollect），新增 buildInputMonthRangePanel/buildInputQuarterRangePanel/buildInputTimeRangePanel/buildInputYearRangePanel 四个 PANEL_BUILDERS 静态键，PANEL_ALIASES 新增 input-datetime-range→input-date-range 使 alias 走同一专用面板；旧手写字段/label/options 全删除。event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（TYPE_EVENTS 无范围项，submit/reset 回退保留）。buildPanelBody 与 Manager 双路径 5 canonical 各 66 属性恰 1 次、三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；既有 B-Date1 旧断言两处（b-date1-host-override/b-date1-pure-locales 的 range absent）先留 RED 日志 old-b-date1-red.log 后最小正向更新为 found/canonical 并保留 input-kv absent。",
    gates: "**根 test / typecheck / 计划校验（已验收）**：标准根 pnpm test **4309/4309** 全绿（formula 185、core 1520、pro 182、editor 1001、SDK 1421，含 version:check/registry:check）、pnpm typecheck **0**、pnpm contract:plan:check（含漂移守卫）、git diff --check 通过；pnpm build 与 preview:size 通过。真实 Chromium **44/44**、0 pageerror（8 范围字段运行时占位/事件/数组值/清除/locale/选择流程/6 视图、编辑器写回与 6 类型面板），Amis+Vamis 双站 6 路由 12 张 + 编辑器 3 张 + harness 1 张截图逐张核对。RED 证据：/tmp/vamis-bdate2-verify/rounds/r0-*.log。",
    writeback: "**状态与证据回写（已验收）**：5 canonical 的 330 属性、30 事件、0 样式、双语、A/B 与 Chromium 证据已回写主规格 §13 B-Date2 审计段、计划与 CONTEXT；§7.3 已填 AI 分钟与 /tmp/vamis-bdate2-verify/；§6 六行同笔更新为已完成、§7.4.2 五单元全勾、B-Date2 八项 Checklist 全勾。累计 **78/148** 单元、**83/155** CCP 行，下一阶段 B-DispText；TODO 百分比不动。",
  },
  'B-Date1': {
    props: "**属性真实写回 / undo（已验收）**：4 个独立 canonical（`input-date` 含 `input-datetime`/`input-time` 两 scenario alias、`input-month`、`input-quarter`、`input-year`）共用纯工厂 `date-properties.ts`：各 66 属性（FormItem G4 36 + 自有 30；49 auto + 17 custom），合计 **264P（196 auto + 68 custom）**；labelKey owner FormItem G4 **144**、自有前缀 **120**。自有 30 项=value/format/valueFormat/inputFormat/displayFormat/timeFormat/timeConstraints/isEndDate/viewMode/minDate/maxDate/shortcuts/disabledDate/utc/clearable/closeOnSelect/embed/inputForbid/borderMode/readOnly/resetValue/mobileUI/mobileCalendarMode/popOverContainerSelector/largeMode/schedules/scheduleAction/scheduleClassNames/inputControlClassName/nativeInputClassName；与 NON_PROPERTY（type/id/className/style/themeCss/wrapperCustomStyle/onEvent/timezone/showSeconds/native/strictMode，input-year 另含未消费 min/max）零交集。仅无条件 `!== false` 的 clearable/closeOnSelect 设 defaultValue true、mobileCalendarMode 设 picker；动态 type/viewMode/borderMode 回退不写死；显式 false/0/空串/null 保真；复杂对象/数组（timeConstraints/shortcuts/schedules/scheduleAction/scheduleClassNames/disabledDate）custom 只读卡不字符串化；value/resetValue 用 customField input-text pipeOut 保留数字类型；largeMode 由 autoCollect 收集。真实 VamisEditor 写回 format/clearable/borderMode/value(1650556800 为 number) 与 undo/redo 精确，全部诊断 []。",
    events: "**事件真实 payload（已验收）**：4 canonical × 6E = **24E（12 专有 change/focus/blur + 12 宿主鼠标 click/mouseenter/mouseleave）**；6 type 均不在 SELF_CLICK/SELF_POINTER 豁免集，外层 `.vamis-node` 真实派发宿主鼠标三事件并带 context.nativeEvent。input-date 契约 scenarioTypes 声明 input-datetime/input-time，resolveEditorEvents/eventsForType/Manager 三路径来源均 `contract` 且 6 事件各一次。dataSchema：change 仅 `data.value`（无 context，payload value 与同名键为提交格式值、写值前派发且 prevented 阻止写值）；focus/blur 有 `context.nativeEvent`（blur 先提交草稿再派发）；宿主三事件 `context.nativeEvent`。SDK happy-dom 实测 focus→change→blur 各一次、值/同名键一致、prevented 阻写、宿主鼠标三事件各一次，Chromium 实测一致；切语言 eventName 不变；宿主 events 含 `[]` 覆盖优先，submit legacy 与 reset generic 回退、input-date-range 等 B-Date2 组件 absent 未动。",
    styles: "**样式真实计算值（已验收）**：`InputDate.vue` 与 5 个 calendar 子件均不调用组件级 `useCustomStyle`，4 canonical 的 styles 显式 `[]`（0 样式区域，不伪造 themeCss/wrapperCustomStyle）；themeCss/wrapperCustomStyle 入 NON_PROPERTY 原值透传，组合面板/Manager styleCount 0、样式诊断 []、无未解析 contract-style 残留。真实 Chromium 验证 generic `className` 落外层 `.vamis-node`、`style.color` 计算值 `rgb(18, 52, 86)` 生效、未知 `themeCss`/`wrapperCustomStyle` 未注入 style 标签、编辑器外观页 `theme-base-fields` 数为 0；4 组 A/B 往返未知 themeCss/wrapperCustomStyle 深等保真。",
    i18n: "**zh-CN / en-US 与宿主覆盖（已验收）**：4 份同置 locale 包 zh/en 键集合与顺序一致、全部非空、插值参数一致，`validateComponentContractLocales` 全 []；每包每语言 **117 键**（FormItem 56 + host mouse 8 + 自有属性 30/选项 10/事件 8/组 5 = 自有 61），跨包自有前缀零交集、FormItem 共享键值一致；纯 `@maxid-open/vamis/contracts` 导入 0 注册副作用（纯入口测试断言样本键返回裸 key）。运行时内置文案审计：`InputDate.vue` 与 calendar 子件无硬编码中文，全部复用 core 既有 `Date/DateTime/Time/Month/Quarter/Year/Calendar/clear/cancel/confirm` 双语键（含 Date.placeholder 等 6 占位与 Date.title*/unit*），不伪造组件 runtime 键。SDK 同实例 `updateProps` zh→en→zh 实测 6 个占位与清除 aria 实时切换、业务固定 placeholder 与 input name 不变；`VamisRoot translate` 覆盖 `Date.placeholder` 生效且缺键回退原 key。真实 `VamisEditor` 同实例 zh→en→zh 在 6 个选中节点切换属性 label/分组标题/事件菜单 label 而 Schema/onEvent/undoStack/activeId 不变；`extendLocale` 预置与后续覆盖优先、`cover:false` 注册不覆盖宿主。`panel-metadata.ts` 中文基线保持 **519**（`event-actions.ts` 202）。",
    upgrade: "**A/B 与 B→A→B 保真（已验收）**：4 canonical 各 1 组共 **4 组**经 `runBf01Roundtrip` 三代真实 `VamisEditor`（同生产代码/布局/宿主，仅 `vi.doMock` 契约查询过滤）：A 用 `excludeProps:['largeMode']`、`excludeEvents:['mouseenter']`、`excludeOptionValues:{borderMode:['half']}` 构造差量，B 仅契约/词包变化即多出 auto 收集 `largeMode` 开关、`borderMode` half 选项与 `mouseenter` 菜单事件；B-only 均为自动收集或菜单项故 A 面板 0 诊断 0 悬空 ref。B1 真实 DOM 开关写回 `largeMode:true` 仅目标键变化并 undo/redo；A 代真实输入 `format`→`YYYY/MM/DD` 并 undo/redo；B2 由 A 结果重开恢复 66 属性/6 事件与 largeMode 控件，外层 `.vamis-node` 真实 `mouseenter` 触发配置 toast 一次且 Schema 不变。4 组全部验证未知 `unknownDate` 对象（含 0/''/false/null）、未知枚举 `borderMode:'half'`、`themeCss`/`wrapperCustomStyle`/`onEvent` 自定义键深等保真、B1/B2 三诊断 []、styles []。",
    cleanup: "**旧清单删除（已核对）**：迁移前真实 `VamisEditor` 快照 `/tmp/vamis-bdate1-verify/pre-fallback.json`（HEAD `51a29c68`）：`input-date` 有手写 `buildInputDatePanel` 21 个右栏字段，`input-datetime`/`input-time`/`input-month`/`input-quarter`/`input-year` 非专仅 `name/visible/visibleOn`，六 type 契约 absent、事件 generic（includeGeneric:false 时 none）、样式 none。迁移后重写 `buildInputDatePanel` 为 `managedContractGroup` + `contract-property` refs（40 个显式 ref 覆盖除 largeMode 外 29 自有字段 + FormItem 状态/校验 refs；`largeMode` 由 autoCollect），新增 `buildInputMonthPanel`/`buildInputQuarterPanel`/`buildInputYearPanel` 三个 `PANEL_BUILDERS` 静态键，`PANEL_ALIASES` 新增 `input-datetime`/`input-time`→`input-date` 使两 alias 走同一专用面板；旧手写字段/label/options 全删除。`event-actions.ts`/`builtins.ts`/`panels.ts`/`register.ts`/`extras`/`renderer-defs.ts` 零改动（`TYPE_EVENTS` 无日期项，submit/reset 回退保留）。`buildPanelBody` 与 Manager 双路径 4 canonical 各 66 属性恰 1 次、三诊断 []、`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复；`input-date-range` 等 B-Date2 范围组件保持 absent，`input-datetime-range`/`input-month-range` 同样 absent。",
    gates: "**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **4284/4284** 全绿（formula 185、core 1520、pro 182、editor 984、SDK 1413，含 version:check/registry:check）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、`git diff --check` 通过；`pnpm build` 与 `preview:size` 通过。真实 Chromium **39/39**、0 pageerror（6 type 占位/交互/事件/读值/styles 与编辑器写回），Amis+Vamis 双站 6 路由 12 张 + 编辑器 2 张 + harness 1 张截图逐张核对。RED 证据：`/tmp/vamis-bdate1-verify/rounds/r1-contracts-natural-red.log` 等。",
    writeback: "**状态与证据回写（已验收）**：4 canonical 的 264 属性、24 事件、0 样式、双语、A/B 与 Chromium 证据已回写主规格 §13 B-Date1 审计段、计划与 CONTEXT；§7.3 已填 AI 分钟与 `/tmp/vamis-bdate1-verify/`；§6 六行同笔更新为已完成、§7.4.2 四单元全勾、B-Date1 八项 Checklist 全勾。累计 **73/148** 单元、**77/155** CCP 行，下一阶段 B-Date2；TODO 百分比不动。",
  },
  'B-Opt3': {
  "props": "**属性真实写回 / undo（lane 已验证勾选）**：4 个独立 canonical 共 **336** 个契约属性（**250 auto + 86 custom**；labelKey owner：FormItem G4 **142**、Options G4 **38**、自有前缀 **156**，与 `NON_PROPERTY_FIELDS` 零交集）：`transfer` 84（35 FI 去 mode + 10 Opt + 39 自有，62 auto）、`transfer-picker` 88（35 FI + 10 Opt + 43 自有，66 auto，含 `readOnly` 布尔与 `pickerSize/borderMode/maxTagCount` 触发器字段）、`tabs-transfer` 80（36 FI + 9 Opt + 35 自有，59 auto，无 source）、`tabs-transfer-picker` 84（36 FI + 9 Opt + 39 自有，63 auto，无 source，外层触发器消费 `maxTagCount`）。共享纯工厂 `transfer-properties.ts` 导出 `createTransferCoreProperties(prefix, {exclude})`（37 项内层 Transfer 及子 Pane 真实读取规格：27 auto + 10 custom）与 `createTransferPickerTriggerProperties(prefix)`，按传入 Pascal 前缀生成 fresh 对象与自有前缀 labelKey，纯测试逐对象 `toEqual` 核对工厂输出与契约字段一致。各 SFC 未消费字段绝不虚构：Transfer `mode` 是 `selectMode || mode` 别名回退且与 FormItem 布局 `mode` 同名故 FI 去 mode 且 `mode` 入 NON_PROPERTY（统一用 `selectMode` 编辑，原值透传）；`transfer` 固定多值不读种子 `multiple`、结果清空钮恒渲染不读种子 `clearable`；`tabs-transfer` 内层强制 `source:undefined/statistics:false`、左标题被页签插槽替代，故 `source/statistics/leftTitle/selectTitle/pagination` 排除并说明，`maxTagCount`（种子误列）与 `defaultSelectedIndex`（仅透传但内层 Transfer 未读）入 NON_PROPERTY；`tabs-transfer-picker` 同样排除这 4 个内层覆盖项及 `source`（链内不拉取）并保留外层真实消费的 `maxTagCount/readOnly`；Picker 型 `modalMode/modalTitle/modalSize/embed/pickerSchema` 因固定 Dialog + 固定内嵌 Transfer/TabsTransfer 而非 CRUD 均入 NON_PROPERTY（尺寸用真实 `pickerSize`，标题固定 `Select.placeholder`）。`checkAll`（G4 `checkAll`）override `defaultValue:true` 对应 SFC `!== false`，`joinValues/statistics/initiallyOpen/autoCheckChildren` 仅无条件 `!== false` 设 `defaultValue` 提示且实测不落 Schema；`selectMode/searchResultMode/leftMode/rightMode/pickerSize/borderMode` options 与运行时合法值逐一核对（`searchResultMode` 不含 SFC 会映射回 list 的 associated；`pickerSize` 6 项、`borderMode` full/half/none 与文档表一致）。`options` 4 个面板各保留单个 `list-items-editor`（`__editorLabelKey: Options.property.options`），Tabs 型 `options` override `descriptionKey` 说明页签项结构而保留 G4 labelKey；`leftDefaultValue` 哨兵编辑支持数字 `0`（真实写回测试 `'0'`→`0` 并 undo/redo）；`deferApi` 用 `api-config-control` customField；`columns/leftOptions/pagination/menuTpl/valueTpl` 等复杂 plain custom 走只读卡不字符串化。真实 `VamisEditor` happy-dom（`b-opt3-editor-writeback.test.ts` 11 次写入含 autoCollect 开关、哨兵 0、数字与枚举下拉）与 Chromium（4 组件真实 DOM 输入写回驱动画布、undo/redo 精确、业务 label 不变）双验证，属性/样式/事件三诊断全 `[]`，每字段逻辑计数恰 1。",
  "events": "**事件真实 payload（lane 已验证勾选）**：4 个 canonical 共 **25E（13 专有 + 12 宿主鼠标，4 个 type 均不在 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES`）**：`transfer` 6（`change/selectAll/deferLoadFinished` + 3 宿主）、`transfer-picker` 6（`change/focus/blur` + 3 宿主）、`tabs-transfer` 7（`change/selectAll/tab-change/deferLoadFinished` + 3 宿主）、`tabs-transfer-picker` 6（`change/focus/blur` + 3 宿主）。全部 `resolveEditorEvents`/`eventsForType`/`Manager.getPluginEvents` 来源 `contract` 且事件名各一次（`b-opt3-event-dataschema`/`b-opt3-host-override` 断言菜单、resolver、Manager 三路径一致且无 legacy/generic 混入，宿主显式 `pluginEvents` 含 `[]` 覆盖优先）。先用未改源码的实证探针（`probe-transfer.json`/`probe-pickers.json`/`probe2.json`）摸清内层事件流再定契约：`Transfer.vue` 自身只对 `change/selectAll` `runOnEvent`，5 个子 Pane `.vue` 不直接 `runOnEvent` 但内嵌 `useTreeState` 在懒加载成功时以透传 `schema`（含外层 `onEvent`）派发 `deferLoadFinished`；`TabsTransfer` `transferSchema` 保留外层 `onEvent` 故内层 `change/selectAll/deferLoadFinished` 透传触发外层监听，自身 `onTabChange` 另发 `tab-change`（payload `data.key` 为 0 起数字下标，无 `data.value` 专有注入，prevented 阻切 activeIndex，点击当前页签不发 `tab-change` 但冒泡宿主 click）；`TransferPicker`（含 `tabs=true` 的 TabsTransferPicker）`draftSchema` 显式 `onEvent: undefined`，弹层内页签切换/勾选草稿 **0** 外层专有事件（测试仍绑 `onEvent['tab-change']` 捕获验证 0 调用，Chromium 用 `expect:{}` 空增量手势断言 0 行），仅确认/取消/doAction 发外层事件。payload 与 prevented 实测：`Transfer` `change/selectAll` 含 `value/item/options/items/selectedItems`（item 无选中为 null），`deferLoadFinished` 含 `result/items/value`；`selectAll` 在非全选切全选（或 table pane toggle-all）时先于 `change` 派发，且 **selectAll 的 preventDefault 被 `addAll` 忽略**（仅 prevent selectAll 时仍发 change 并写值 `'a,b,c'`，单独 prevent change 才阻写），doAction `selectAll` 调 `addAll(false)` 不发 `selectAll` 只发 `change`；`Transfer` `setData` 直写不派 change 而 doAction `clear/reset/setValue` 均派 change 且 prevented 阻写（reset 优先 pristine 再 resetValue），左标题勾选标记 `.stop` 不冒泡宿主 click、结果项容器点击冒泡一次。`TransferPicker`/`TabsTransferPicker` `change` payload 含 `value/item/selectedItems` 与 `options/items`（**`flatOptions` 扁平候选叶子数组而非选中结果**，描述与词包明确区分），`focus/blur` 仅 `value`；打开时 `focus` 先于宿主 click 冒泡，取消只发 `blur` 且值不变，确认先发 `change` 再发 `blur`（`blur` value 为写后新值），`change` prevented 使确认返回 false 保持弹窗打开且不发 `blur`；doAction `clear/reset/setValue` 全走 `commitValue` 派 change，setData 直写不派。`tab-change` dataSchema 只声明 `data.key`（number）不伪造 `context`。Chromium **25/25** 契约事件逐手势精确增量与 dataSchema/nativeEvent 核对全过。",
  "styles": "**样式区域核对（lane 已验证勾选，4 个 S 全为 0）**：源码核实 `Transfer.vue`、`TransferPicker.vue`、`TabsTransfer.vue`、`TabsTransferPicker.vue`（薄包装）及 5 个子 Pane（`SelectAssociatedPane/SelectChainedPane/SelectResultTreePane/SelectTablePane/SelectTreePane.vue`）均未调用组件级 `useCustomStyle`（仅外层 FormItem `inject:false` 与 G4 `descriptionClassName` 归 FormItem owner）。故 4 个契约 `styles` 全部显式 `[]`，`themeCss/wrapperCustomStyle` 入 `NON_PROPERTY` 原值透传，不伪造穿梭器 themeCss 区域或 wrapper selector（0 真实样式区域故不虚造 getComputedStyle 契约项）。Manager 与 `buildPanelBody` 组合面板 `styleCount:0`、无未解析 `contract-style` 残留、样式诊断 `[]`，漂移守卫样式挂载待核 **0**；面板外观走共享 `appearanceBody()`，未知 `themeCss: { unknownOptTheme: { background: 'yellow', opacity: 0 } }` 与 `wrapperCustomStyle` 在 4 组 A/B→B→A→B 往返深等保真；双站浅色与 6 张深色截图（4 张 harness + 2 张文档深色弹窗）逐张查看确认默认 token 皮肤正常。",
  "i18n": "**zh-CN / en-US 与宿主覆盖（lane 已验证勾选）**：4 份 `*.locale.ts` 原始词包 zh/en `Object.keys` 键集合与顺序严格相等、非空，插值参数集合逐键一致（`{{...}}` 正则比对），全过 `validateComponentContractLocales`：每语言键数 `Transfer` **171**、`TransferPicker` **183**、`TabsTransfer` **175**、`TabsTransferPicker` **184**（各包含 G4 `FORM_ITEM_LOCALES`/`OPTIONS_LOCALES` 与 `hostMouseEventLocalePair`；4 包合计 713/语言，去重后 **452** 唯一键、非 G4 唯一 **365** 键）。跨组件非 G4 键前缀零交集，G4 共享键各包值一致；纯 `contracts` 入口首断言样本键与 `TRANSFER_RUNTIME_LOCALES` 全部 5 键在 `makeTranslator` 返回裸 key，证明 0 导入注册副作用。运行时固定文案收敛到单一共享纯包 `TRANSFER_RUNTIME_LOCALES`（5 键：`columnLabel` 名称/Label、`columnValue` 值/Value、`searchFailed` 搜索失败/Search failed、`clearSearch` 清空搜索结果/Clear search results、`all` 全部/All）：① `Transfer.vue` setup 注册并将默认 `resultColumns` `'名称'/'值'` 改 `env.translate` 读这两键（zh 原值不变，en 不再显示中文表头），`clearSearch` aria 与失败兜底 notify 同包，结果移除钮 aria 复用 core `'remove'`；② `TabsTransfer.vue` setup 注册同一包并把平铺 options 兜底单页签 `'全部'`（原 line 51–52 硬编码）改为 `env.translate('Transfer.runtime.all')`，`TabsTransferPicker` 弹层内嵌 `TabsTransfer` 自动共享同键单源（en-US 弹层内实测显示 `'All'` 而无需在 TabsTransferPicker 另造词键）；③ `TransferPicker.vue` 触发占位与弹窗标题本就用 core `'Select.placeholder'`、按钮用 core `cancel/confirm`（zh/en 原已双语，未虚造多余运行时键，en-US 实测 `'Select'/'Cancel'/'Confirm'`）。自然 RED 证据：U1 默认表头 `['名称','值']` vs `['Label','Value']`（`u1-r3-natural-red.log`）、U3 平铺页签 `'全部'` vs `'All'`（`u3-r3-natural-red.log`）；U4 共享页签 `'全部'` 由反向变异改回硬编码证明 U4 测试敏感性（`u4-reverse-all-i18n-red.log`）。宿主 `extendLocale` 预置与后续覆盖优先于 `cover:false` 契约词包注册（`b-opt3-i18n-editor.test.ts`）；同一已挂载 `VamisEditor` 在 4 个选中节点 zh→en→zh 切换字段/事件菜单标签而 Schema/onEvent/undo 栈/activeId 不变；Chromium 同实例 `updateProps` zh→en→zh 实测表头 `名称/值↔Label/Value`、清空 aria、页签 `全部↔All`、搜索占位 `请输入关键字↔Enter keyword` 实时切换且业务 `label`/选项文本原样保留。editor i18n 守卫 `panel-metadata.ts` 中文上限 **544→519**（基线 JSON 已下调到 519），`event-actions.ts` 保持 **202**，审计 0 违规。",
  "upgrade": "**A/B 与 B→A→B 保真（lane 已验证勾选）**：4 个 canonical 各 1 组共 **4 组**复用自包含三代真实 `VamisEditor` harness（`vi.resetModules` + `vi.doMock('@maxid-open/vamis/contracts')` 仅过滤契约查询，同一 editor 生产代码与布局，不向宿主塞清单；`b-opt3-roundtrip-a.test.ts` 2 组 `transfer/transfer-picker`、`b-opt3-roundtrip-b.test.ts` 2 组 `tabs-transfer/tabs-transfer-picker` 全过）。B 组比 A 组多自动收集的 B-only auto 布尔开关（均刻意不放显式 `contractPropRef` 由 autoCollect 呈现，使 A 代过滤后 0 诊断且 DOM 无该字段）：`transfer` `showArrow`、`transfer-picker` 与 `tabs-transfer-picker` `readOnly`、`tabs-transfer` `onlyChildren`；另 B 比 A 多 `change` 事件（A 经 `excludeEvents:['change']` 过滤后菜单不含 change，B 菜单精确等于契约全集 `E` 列表）。B1 真实 DOM 开关写回 `bOnlyPropName` 为 `true` 并验证 Schema 仅该键变化、undo/redo 精确；A 代真实 `label` 输入框写 `'A改业务标签'` 并 undo/redo；B2 用 A 结果重开恢复完整 P 数（84/88/80/84）与完整事件菜单、`bOnlyPropName` 重现，并在外层 `.vamis-node` 派发 `mouseenter` 触发已配置 `toast` 精确 1 次且不改 Schema。全部 4 组深等验证 `unknownOptField`（含 `0/false/''/null/[1,'2',null]`）、未知枚举 `mode:'legacy-unknown-mode'`（`transfer`/`transfer-picker` FI 去 mode 走非契约原值透传，`tabs` 型未知枚举回落只读卡不字符串化且 A→B 不改值）、`themeCss`、`wrapperCustomStyle`、`onEvent.change/mouseenter` 键集合保真，三诊断全 `[]`、`styles` 全 `[]`。",
  "cleanup": "**旧清单删除（lane 已核对勾选）**：迁移前先用真实挂载 `VamisEditor`（逐节点 `setActiveId` 选中真实节点）实测右栏、Manager `getPluginProperties`、`legacyFieldsForPanel`/`typeProps`/`fieldsForType`、事件与样式来源，快照 `/tmp/vamis-bopt3-verify/pre-fallback.json`（HEAD `d7089ca0`）：`transfer` `hasDedicatedPanel=true`（手写 `buildTransferPanel` 含 4 组手写字段与 `optionsListField`），`dom` 右栏 29 字段、`getPluginProperties` 为 0（面板不走静态 plugin.properties 清单），事件全 `generic`、契约 `absent`、样式 `none`；`transfer-picker` 非专 `className/visible/visibleOn`；`tabs-transfer` 非专 `className/visible/visibleOn`；`tabs-transfer-picker` 动态标量回退 `name/visible/visibleOn`；后三者 `legacyFields` 全 `[]`、事件全 `generic`。迁移后重写 `buildTransferPanel` 为纯 `managedContractGroup` + 契约 ref + 共享 FormItem 状态/校验 refs + 单个 `optionsListField`，新建 `buildTransferPickerPanel/buildTabsTransferPanel/buildTabsTransferPickerPanel` 并在 `PANEL_BUILDERS` 增加 **3 个静态字面量键**（`'transfer-picker'/'tabs-transfer'/'tabs-transfer-picker'`），`PANEL_ALIASES` **0** 改动。`git diff` 核对 `event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts` **0** 改动（`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 原本无这 4 个 type 手写项，`submit/reset/crud/page` legacy 回退保留专项断言）。raw `buildPanelBody(..., composeContractProperties:false, composeContractStyles:false)` 手写非契约字段节点与 `themeCss.*` 字段全 `[]`，组合面板 336 个属性各恰 1、三诊断 `[]`、`legacyFieldsForPanel/typeProps/fieldsForType` 键无重复（4 组 `assertRawClean`/`assertOptPanelHealthy` 全过）；`panel-coverage.test.ts` 对 `transfer.options` 为 `list-items-editor` 的既有断言零改动继续通过。既有测试 2 处需求变化旧断言先留定向 RED（`rounds/old-b-opt1-bopt2-transfer-red.log`：`transfer: expected 'found' to be 'absent'` 两处）再最小更新：`b-opt1-host-override.test.ts` `nonMigratedDedicated` 将 `transfer` 换为未迁移 `crud`（保留 `cascader-select`），`b-opt2-host-override.test.ts` `transfer` absent 抽查改为 `crud` absent；更新后这 2 文件通过，editor 标准无排除全量一次 **372 文件/968 测全过**（期间未放宽其他旧断言）。`contract:plan` + `contract:plan:check` 漂移守卫通过（found canonical **66→70**、内建专用面板统计 **71→75**、P/S/E **2623/33/290**、运行时挂载待核 **0**）。",
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **4212/4212** 通过（formula 185、core 1518、pro 156、editor 968、SDK 1385），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **13/13**、0 pageerror，25 个契约事件全触发、4 组 A/B 保真、双站与深色弹层截图均已核对。',
    writeback: '**状态与证据回写（已验收）**：4 个 Transfer 穿梭器的 336 属性、25 事件、显式空样式、运行时 i18n、专用面板和 A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bopt3-verify/`。B-Opt3 八项 Checklist、四行 CCP 与四个最终单元全部完成，累计 69/148 个实施单元、71/155 个 CCP 行。本批提交后按用户要求暂停，后续从 B-Date1 恢复。',
  },
  'B-Opt2': {
  "props": "**属性真实写回 / undo（lane 已验证勾选）**：7 个独立 canonical 共 **458** 个契约属性（**343 auto + 115 custom**；labelKey owner：FormItem G4 **251**、Options G4 **58**、各组件自有前缀 **149**，全部与 `NON_PROPERTY_FIELDS`（12–20 键/个）零交集）：`picker` 58（36 FI + 9 Opt + 13 自有，44 auto）、`input-city` 45（35 FI 去 placeholder + 4 Opt + 6 自有，34 auto；3 处 CitySelect 占位固定不读 schema.placeholder 故 exclude placeholder 并入 NON_PROPERTY）、`input-tree` 103（36 + 12 + 55，76 auto，clearable 种子未读入 NON_PROPERTY）、`tree-select` 105（36 + 13 + 56，77 auto，heightAuto/highlightTxt/itemHeight 未读入 NON_PROPERTY）、`nested-select` 59（36 + 13 + 10，47 auto，`checkAll` override defaultValue true 对应 SFC `!== false`）、`chained-select` 47（36 + 6 + 5，35 auto；multiple/extractValue/labelField/valueField/clearable/resetValue 种子未读入 NON_PROPERTY）、`location-picker` 41（36 + 1 + 4，30 auto；`ak/coordinatesType/autoSelectCurrentLoc` 种子未读入 NON_PROPERTY，真实定位占位开关 `onlySelectCurrentLoc` 入 P）。全面经 `createFormItemProperties`/`createOptions*`/`createOptionValueProperties` 与 `tree-field-properties.ts` 49 项前缀参数化纯工厂组装，自有 labelKey 与组件词包同前缀（TreeField 共享工厂仅生成属性 labelKey 不跨组件污染词包）。`options` 在 5 个 Options 树/选择器保留单个 `list-items-editor`（`__editorLabelKey: Options.property.options`，不再叠 `contractPropRef('options')`），`deferApi/addApi/editApi/deleteApi/editInitApi` custom 用 `api-config-control` customField，`value/resetValue/rootValue` 用 `sentinelContractPropRef`（支持 JSON 对象/数字 0/false/null 且空串删字段，LocationPicker `value` JSON 输入 `{\"address\":\"北京\",\"lng\":116}` 实测还原对象）。仅无条件 `!== false` 布尔（`joinValues/allowCity/allowDistrict/itemClearable/autoCheckChildren/showIcon/hideRoot/rootCreatable/initiallyOpen`）与静态默认 `modalMode:dialog/modalSize:md` 写 `defaultValue` 提示且实测不落 Schema；`defaultValue` 不落 schema 在切语言/切分组测试中验证。真实 `VamisEditor` 在 happy-dom（`b-opt2-editor-writeback.test.ts` 17 次写入覆盖显式 ref/autoCollect 开关/下拉/数字/哨兵 JSON）与 Chromium（7 组件真实 DOM 输入写回 + `undo/redo` 精确恢复 + 业务 label 不变）双路径验证，三诊断全 `[]`。",
  "events": "**事件真实 payload（lane 已验证勾选）**：7 个 canonical 共 **43E（22 专有 + 21 宿主鼠标，7 个 SFC 均不在 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES`）**：`picker` 5（change/itemClick + 3 宿主）、`input-city` 4（change + 3 宿主）、`input-tree` 9（change/itemClick/addConfirm/editConfirm/deleteConfirm/deferLoadFinished + 3 宿主）、`tree-select` 11（change/focus/blur/itemClick/*Confirm×3/deferLoadFinished + 3 宿主）、`nested-select` 6（change/focus/blur + 3 宿主）、`chained-select` 4（change + 3 宿主）、`location-picker` 4（change + 3 宿主）。全部 `resolveEditorEvents`/`eventsForType`/`EditorManager.getPluginEvents` 来源 `contract` 且只出现一次（宿主 `pluginEvents` 含 `[]` 覆盖优先实测，`submit/reset/crud/page` legacy 与 `cascader-select` generic/none 回退不动）。`dataSchema` 只声明真实 `event.data` 键：Picker `change` 含 `value/option/selectedItems/items` 无 `options`（单选 `option` 对象、`selectedItems` 非数组），`itemClick` 仅 `data.item`（无 `data.value`）；InputCity/ChainedSelect/LocationPicker `change` 仅 `data.value`；InputTree `change` 多选 `item:null` 含 `selectedItems` 而 `itemClick` 无 `value/selectedItems`；`*Confirm` 走 `runOptionConfirm` `optionConfirmDataSchema`（`value` 为当前字段值、含 `item/options/items` 无 `selectedItems`）；TreeSelect/NestedSelect `focus/blur` 含 `value/options/items/selectedItems`；专有事件均不声明 `context`、宿主三鼠标声明 `context.nativeEvent`。prevented 与 doAction 差异全部实测：Picker `commitPickerValues` prevented 阻写且弹窗不关闭；InputCity `change` prevented 阻写 store 但本地 state 已先改且 doAction clear/reset/setValue 直写不派 change；InputTree `commitSelected/commitRawValue`（含 doAction clear/reset/setValue 与 setData）均派 change 且 prevented 阻写，`*Confirm` prevented 阻 API 与本地 CUD；TreeSelect `setData` 直写不派 change 而 doAction clear/reset/setValue 走 `commitRaw` 派 change、change prevented 时单选不收起下拉、`focus/blur` prevented 不阻开关；NestedSelect `change` prevented 阻写（`pickSingle` 仍随后关菜单）、own scoped api reset/setValue 直写不派而 own clear 与 optionsControl 注册在前被 `getComponentById` 命中的 api 分路如实测出；ChainedSelect `change` prevented 同时阻写值与 `closeMenu()`，doAction clear/reset/setValue 直写不派；LocationPicker 仅 UI 清除钮派 change 且 `stopPropagation` 不冒泡宿主 click、根壳点击冒泡 1 次宿主 click 不写值、doAction 直写且 `locked` 直接返回。SDK 测试 + 反向变异 + Chromium **43/43** 契约事件逐手势精确增量核对全过。",
  "styles": "**样式区域与透传核对（lane 已验证勾选，7 个 S 全为 0）**：逐一 `grep`/源码核实 `Picker.vue`、`InputCity.vue`（及子件 `CitySelect.vue`）、`InputTree.vue`、`TreeSelect.vue`、`NestedSelect.vue`、`ChainedSelect.vue`、`LocationPicker.vue` 7 个组件 SFC 均未调用组件级 `useCustomStyle`（仅外壳 `FormItem.vue` 以 `inject:false` 计算 themeClass 并单独挂载 G4 FormItem 的 `descriptionClassName` 样式区域）。因此与 B-Opt1 `Select`/`InputTag` 一致，7 个契约 `styles` 全部显式 `[]`，`themeCss`/`wrapperCustomStyle` 入 `NON_PROPERTY_FIELDS` 如实说明归属与原值透传，不伪造 Amis `themeCss` 专有区域或 `wrapperCustomStyle` selector（无样式区域故不虚造 getComputedStyle 目标；双站真实渲染截图与深色浮层截图逐张查看确认正常 token 皮肤）。面板验证：7 个 builder 统一使用共享 `appearanceBody()`，`composeStyleContractPanel` 与 `EditorManager` 组合后 `styles` 契约项全被消费（0 项）、面板中残留未解析 `contract-style` 节点 `[]`、`raw` 面板 `themeCss.*` 字段 `[]`、样式诊断全 `[]`；`contract:plan:check` 漂移守卫样式挂载待核 **0**、运行时误报 **0**。`themeCss: { unknownOptTheme: { background: 'yellow', opacity: 0 } }` 与 `wrapperCustomStyle: { '.keep-opt-style': { opacity: '0.9' } }` 在 7 组 A/B→B→A→B 往返中逐字节深等保真。",
  "i18n": "**zh-CN / en-US 与宿主覆盖（lane 已验证勾选）**：7 份 `*.locale.ts` 原始词包 zh/en `Object.keys` 键集合与顺序严格相等、非空且全过 `validateComponentContractLocales`（键数/语言：Picker **133**、InputCity **110**、InputTree **182**、TreeSelect **187**、NestedSelect **125**、ChainedSelect **111**、LocationPicker **108**，含 G4 `FORM_ITEM_LOCALES`/`OPTIONS_LOCALES` 与宿主 `hostMouseEventLocalePair` 及 `dataSchema` 标题键——`InputTree` 自有工厂额外 `value/resetValue/rootValue` 词键 2+1+5 extras 等全核对，跨组件非 G4 键零交集、G4 共享键各包值一致）。`b-opt2-pure-locales.test.ts` 独立文件首断言 `makeTranslator` 对全部组件样本键及 `InputCity.runtime.noResults`/`TreeField.runtime.rootLabel`/`NestedSelect.runtime.noResultsText` 返回裸 key，证明纯入口 `@maxid-open/vamis/contracts` 0 注册副作用。运行时固定文案收敛（全部经自然 RED 或反向变异 RED 证明敏感性）：① `InputCity.vue` 3 处硬编码 `placeholder=\"请选择\"` 改 `env.translate('Select.placeholder')`（core 键 `'请选择'/'Select'` 不重复打包），`CitySelect.vue` 搜索占位 `'搜索'` 改 core `'Select.searchPromptText'`（`'搜索'/'Search'`）、空态 `'未找到任何结果'` 接新 `InputCity.runtime.noResults` 并由 SFC setup `registerComponentRuntimeLocales`（`extendLocale(..., false)` + WeakMap 去重不覆盖宿主覆盖）；② `TREE_FIELD_RUNTIME_LOCALES`（6 键 `rootLabel/searchPlaceholder/createTip/editTip/removeTip/rootCreateTip`）在 `useTreeField` setup 注册并配 `translateComponentRuntime` 替换 `'顶级'/'请输入'/添加子节点/编辑该节点/移除该节点/添加一级节点` 默认值，同时复用 `OPTIONS_LOCALES` 传 `t` 给 `optionsAddDialogSchema`/`optionsEditDialogSchema`/`optionsDeleteConfirmText` 并本地化加载/补全/CUD 失败 notify，`TreeBranch.vue` 3 处行内输入 `placeholder=\"请输入\"` 复用 core `'placeholder.enter'`；③ `TreeSelect.vue` 触发占位回退 `'请选择'` 改 core `'Select.placeholder'`，2 处移除与 1 处清除 aria 改 core `'remove'`/`'clear'`；④ `ChainedSelect.vue` 占位/搜索占位回退改 core `'Select.placeholder'`/`'Select.searchPromptText'`；⑤ `NestedSelect.vue` `noResultsText` 原回退 `env.translate('noResult')`（core 无此键导致中英文均渲染字面量 `'noResult'`）修复为新运行时键 `'NestedSelect.runtime.noResultsText'`（`'未找到任何结果'/'No results found'`）——此项回归在 Chromium 与 SDK 双语实测；⑥ core `en-US` 补齐原本只有中文的 `LocationPicker.placeholder`（`'Pick location'`）、`LocationPicker.getLocation`（`'Click to obtain location information'`）与 `City.street`（`'Enter street address'`），英文文案与 Amis 6.13 en-US 对齐（`City.street` 取清晰英文 `'Enter street address'`），不再回退中文。同一已挂载 `VamisEditor` zh→en→zh 在 7 个选中节点间切换字段/事件标签而 `Schema`/`onEvent` 键/undo 栈/activeId 完全不变；宿主 `extendLocale` 预置与后续覆盖优先于 `cover:false` 契约词包注册（`b-opt2-i18n-editor.test.ts`）；Chromium 同实例 `updateProps` zh→en→zh 7 组固定占位/搜索/根文案（含 rootLabel `'顶级'→'Root'→'顶级'`）与 en-US 新挂载浮层内 CitySelect `Search`/NestedSelect `No results found` 实测全过；业务 `label`/`placeholder`/`getLocationPlaceholder`/`options` label/`onEvent` 键切语言逐字不变。editor i18n 守卫 `panel-metadata.ts` 中文上限 **589→544**（只降不升，基线 JSON 已收紧到实测 544），`event-actions.ts` 保持 **202**，守卫 9/9 通过。",
  "upgrade": "**A/B 与 B→A→B 保真（lane 已验证勾选）**：7 个 canonical 各 1 组共 **7 组**复用 B-Opt1 自包含三代真实 `VamisEditor` harness（`vi.resetModules` + `vi.doMock('@maxid-open/vamis/contracts')` 仅过滤契约属性/事件/枚举/样式查询，editor 生产代码与布局同一套，`b-opt2-roundtrip-a.test.ts` 4 组 + `b-opt2-roundtrip-b.test.ts` 3 组全过）：B 组比 A 组多出自动收集的 B-only auto 开关（picker `embed`、input-city `allowStreet`、input-tree/tree-select `showOutline`、nested-select `hideNodePathLabel`、chained-select `mobileUI`、location-picker `onlySelectCurrentLoc`——均刻意不在 builder 显式 `contractPropRef` 中，靠 autoCollect 呈现使 A 代过滤后 0 诊断 0 DOM 残留）与 `change` 事件（A 通过 `excludeEvents:['change']` 过滤后菜单不含 change，B 菜单精确等于契约事件全集），picker 另带 `excludeOptionValues: { modalMode: ['drawer'] }` 枚举过滤差量。B1 真实 DOM 开关写回 B-only 属性（`expectValue: true`）并验证 Schema 仅该键变化及 undo/redo 精确恢复；A 代真实 `label` 输入框写 `'A改业务标签'` 并 undo/redo；B2 用 A 结果重开，恢复完整 P 数与完整事件菜单、`bOnlyPropName` 重新出现，并在外层 `.vamis-node` 真实派发 `mouseenter` 使已配置 `toast` 精确触发 1 次且不改 Schema。全部 7 组验证 `unknownOptField`（含 `0/false/''/null/[1,'2',null]`）、未知 `mode:'legacy-unknown-mode'`、`themeCss.unknownOptTheme`、`wrapperCustomStyle`、已配置 `onEvent.change`/`mouseenter` 键集合在 B→A→B 全程深等不变，B1/B2/Manager 三诊断全 `[]`、`styles` 均为 `[]`。",
  "cleanup": "**旧清单删除（lane 已核对勾选）**：开工先用真实 `VamisEditor`（happy-dom 生产挂载逐节点选中）实测迁移前右栏存 `/tmp/vamis-bopt2-verify/pre-fallback.json`：`picker/chained-select/location-picker` 非专 `hasDedicatedPanel=false` 右栏仅 `className,visible,visibleOn`、事件全 `generic`；`input-city`（18 字段）/`input-tree`（29）/`tree-select`（27）/`nested-select`（26）有手写专用 builder 但事件仍 `generic`。迁移后 `buildInputCityPanel/buildInputTreePanel/buildTreeSelectPanel/buildNestedSelectPanel` 4 个手写 builder 全部重写为纯 `managedContractGroup` + `contract-property` ref + 共享 `formItemBasic/State/ValidationContractRefs` + 单个 `optionsListField`（无 options 的 InputCity/LocationPicker 用 `listFields: []` 断言无 list 误配），并新增 `buildPickerPanel/buildChainedSelectPanel/buildLocationPickerPanel` 与 `PANEL_BUILDERS` 静态字面量键 `picker/'chained-select'/'location-picker'`（净增 **3** 个键，`PANEL_ALIASES` **0** 改动，未把 `cascader-select` 塞进 alias/scenarioTypes，保持 `hasDedicatedPanel('cascader-select')===false`、`getComponentContract('cascader-select').status==='absent'`、`includeGeneric:true/false` 分别 `generic/none`、`buildPanelBody` undefined，同时专项测其共享 SFC 运行时 `onEvent.change` 仍正常派发）。`git diff` 核对 `event-actions.ts`/`builtins.ts`/`panels.ts`/`register.ts`/`extras`/`renderer-defs.ts` **0 改动**（`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 原本只含 `submit/crud/crud2/page` 无需删项，`submit/reset/crud/page` legacy 保留专项断言通过），`TYPE_CATALOGS` 种子表与组件 TODO 百分比未动。raw `buildPanelBody(type, {composeContractProperties:false, composeContractStyles:false})` 属性页手写非 `contract-property`/`panelCustomControl` 字段节点 `[]`、`themeCss.*` 字段 `[]`，显式 ref 无重复且全在契约属性集合；组合后 `buildPanelBody` 与真实 `EditorManager` 面板全部 458 个契约属性逻辑计数恰 1、三诊断全 `[]`、`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复（`assertOptPanelHealthy`/`assertRawClean` 7 个全过）。`contract:plan:check` 漂移守卫通过（found canonical **59→66**、内建专用面板类型按审计 **64→71** 口径见脚本输出、属性/样式/事件 **2287/33/265**、运行时挂载待核 **0**）。既有基线测试先留 editor 全量 RED 日志 `/tmp/vamis-bopt2-verify/rounds/b-opt2-old-baseline-red.log`（352 文件/942 测中仅 3 处失败，其中 `contract-drift-guard` 为计划未重生成时序差异，`pnpm contract:plan` 后不改测试即过），仅 2 处真实需求变化断言做最小正向更新并保留原回退保护：`b-opt1-host-override.test.ts` `nonMigratedDedicated` 移除本批 6 个 type、保留 `transfer: true` 并加 `cascader-select: false`；`select-panel.test.ts:51` `tree-select` 事件来源由 `generic` 改 `contract` 并补 `cascader-select` 仍 `generic` 断言；定向复跑 3 文件 11 测全绿。其余旧测试（含 `panel-coverage` 的 options `list-items-editor` 断言、palette、`b-opt1` 往返/i18n/纯入口测试）零改动全过。",
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **4167/4167** 通过（formula 185、core 1518、pro 149、editor 949、SDK 1366），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **17/17**、0 pageerror，43 个契约事件全触发、7 组 A/B 保真、双站与深色浮层截图均已核对。',
    writeback: '**状态与证据回写（已验收）**：7 个 Options 延伸选择器的 458 属性、43 事件、显式空样式、运行时 i18n、专用面板和 A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bopt2-verify/`。B-Opt2 八项 Checklist、七行 CCP 与七个最终单元全部完成，累计 65/148 个实施单元、67/155 个 CCP 行，下一阶段为 B-Opt3。',
  },
  'B-Opt1': {
    props: "**属性真实写回 / undo（lane 已验证勾选，批次状态保持进行中待主代理收口）**：8 个独立 canonical 共 **475** 个契约属性（**350 auto + 125 custom**；labelKey owner：FormItem G4 **284**、Options G4 **70**、各组件自有前缀 **121**，全部与 properties 零交集的 NON_PROPERTY 对照）：`select` 106（36 FormItem + 18 Options + 52 自有）、`checkboxes` 57（35+10+12）、`radios` 50（35+7+8）、`button-group-select` 59（36+10+13）、`list-select` 56（36+10+10）、`chart-radios` 47（35+6+6）、`input-tag` 54（36+8+10）、`matrix-checkboxes` 46（35+1+10）。全面经 `createFormItemProperties`/`createOptionsBaseProperties`/`createOptionsValueSerializationProperties` 等纯工厂按适用子集组装，自有工厂输出在测试中逐对象 `toEqual` 比对 `labelKey/valueType/edit/options/defaultValue` 不复制第二份真源；`placeholder` 仅在 SFC/ctl 真实渲染的 Select/ButtonGroupSelect/ListSelect/InputTag 保留。`options` 在 7 个 Options 选择器保留单个 `list-items-editor`（`__editorLabelKey: Options.property.options`），Matrix `columns/rows` 各保留 1 个 `list-items-editor`（`showHeader:false`），API 字段经 `api-config-control` customField 支持字符串/对象接口，复合 `menuTpl/config/itemSchema/activeItemSchema/columns/overlay` 等走 plain custom 只读卡（全面板只读卡合计 **67** 个）+ 真实源码入口，`value/resetValue/optionsTip/leftDefaultValue` 用哨兵 customField 支持 0/false/null/字符串/数组且不误写空值。仅 `!== false` 布尔（`dropdown/autoCheckChildren/initiallyOpen` 及 G4 `joinValues/checkAllBySearch`）带 defaultValue 提示且实测不落 Schema；`onlyChildren`/`virtualThreshold`/`textAlign`/`singleSelectMode` 动态默认不写死。真实 VamisEditor（happy-dom 与 Chromium）写回驱动画布并 undo/redo 精确，切语言/分组不写 defaultValue（各 `*-editor.test.ts`、`b-opt1-roundtrip-*.test.ts` 与 `browser-report.json`）。",
    events: "**事件真实 payload（lane 已验证勾选）**：8 个 canonical 共 **41E（17 专有 + 24 宿主鼠标）**：`select` 10（change/focus/blur/addConfirm/editConfirm/deleteConfirm/deferLoadFinished + 3 宿主，声明 `scenarioTypes: ['multi-select']` 使静态 alias `multi-select` 也走 contract 事件而非 generic）、`checkboxes` 5（change/addConfirm + 3 宿主，不虚构 focus/blur/editConfirm/deleteConfirm）、`radios`/`button-group-select`/`list-select`/`chart-radios`/`matrix-checkboxes` 各 4（change + 3 宿主）、`input-tag` 6（change/focus/blur + 3 宿主）。`resolveEditorEvents`/`eventsForType`/`EditorManager.getPluginEvents` 来源全为 `contract` 且事件名各一次；所有事件 `dataSchema` 只声明真实 `event.data` 键——Matrix `change` 仅 `data.value`（无 options/items/selectedItems），`*Confirm` 含 `data.item` 无 `selectedItems`，专有事件 `context` 均无 `nativeEvent`（dataSchema 不伪造 context），宿主三鼠标带 `context.nativeEvent`。prevented 实测：`useOptionsControl.commit/clear/reset` prevented 阻写 store/autoFill（toggle 菜单收起仍发生），CUD `*Confirm` prevented 阻断接口/本地选项/选中写值，`deferLoadFinished` prevented 不回滚已合并节点，Matrix `commit` prevented 不写二维矩阵，InputTag `emitChange`/`emitRawChange` prevented 阻写而 `focus/blur` prevented 被忽略且 blur 先于合并草稿的 change 派发。doAction 差异实测：共享 optionsControl `clear/reset` 派 change 而 `setValue`/`setData` 直写不派 change；InputTag 自身 `scopedApi` clear/setValue/setData 走 change 但源码存在双重 scoped 注册（`useOptionsControl` api 先注册导致同名 `getComponentById` 命中前者）已如实分路测试记录；Matrix doAction clear（写空串）/reset/setValue 均直写不派 change。InputTag 双注册与 `Radios.vue` label 双 click 冒泡已处理：Radios label 修复前 Chromium 实测宿主 click 2 次（`browser-run3.log` RED），最小 label 侧非 input target 停止冒泡后单次鼠标操作 change/click 各 1。Chromium exhaustive 矩阵实测 **41/41** 契约事件全部真实触发且逐行匹配 `dataSchema` 键与 `nativeEvent` 有无；宿主显式 `properties/events`（含 `[]`）在 resolver 与 Manager 双路径优先（`b-opt1-host-override.test.ts`）；`submit/reset/crud/page` legacy 回退未动。",
    styles: "**样式真实计算值（lane 已验证勾选）**：契约 `styles` 与运行时真实挂载严格对齐——仅 `radios` 声明 **4** 个样式区域：`radiosControlClassName`（default/hover/disabled 3 态，对齐 weights 键不含 active/focused；selectors 为唯一 root `.vamis-radios` 与子选择器 `.vamis-radio-option` 共 2 项）、`radiosClassName`（3 态圆点环）、`radiosCheckedInnerClassName`（3 态内点图标，经 `...theme` 直通）、`radiosShowClassName`（仅 default 1 态），其余 **7 个** canonical 全部显式 `styles: []`（无自身 `useCustomStyle` 注入，FormItem 子壳 `inject:false` 不伪造 wrapper CSS 注入；built 面板 `theme-base-fields` 实测恰为 4 或 0）。审计发现 `Radios.vue` `formateCheckThemeCss` 无条件以 `radiosControlClassName`/`radiosClassName` 的 `checked-*` 派生键覆盖直接传入的 `themeCss.radiosControlCheckedClassName`/`radiosCheckedClassName`，故这两个直接 themeCss 区域**未建假编辑区**，在 `NON_PROPERTY` 指明真实 owner（SDK 测试实证直接写同名键不入 CSS 而被派生键生效）。Chromium `getComputedStyle` 实测：`radiosControlClassName` 默认 `rgb(10,20,30)`、`page.hover` 后 `rgb(40,50,60)`、移出恢复，禁用 label 为 `rgb(150,160,170)`；`radiosClassName` mark 背景 `rgb(17,34,51)`、`radiosCheckedInnerClassName` dot 色 `rgb(200,10,20)`、`radiosShowClassName` mark 字号 `19px`；`wrapperCustomStyle` root `padding-left:11px` 与 `.vamis-radio-option` `letter-spacing:3px` 全部命中真实 DOM，卸载后 DOM class 与注入 `<style>` 规则清理。真实编辑器外观 `theme-base-fields` font-size 控件写 `radiosControlClassName` 26px 到画布计算字号并经 undo/redo 恢复，切英文后样式组/selector 标签变英文而计算样式与 `themeCss` 不变（`editor-radios-appearance-*.png`）。7 个 `styles:[]` 组件外层 `.vamis-node` `style.color` 计算值 `rgb(18,52,86)` 与 undo 通过；`matrix-checkboxes` 审计发现 `.vamis-matrix th/td` 特异性压过 `textAlign` 类使计算值恒 left（`u8-css-align-red.log` Chromium RED），在 `styles.css` 将 3 条对齐选择器加 `.vamis-matrix` 前缀后 left/center/right 计算值全部实测生效，`justify` 无对应 CSS 规则入 NON_PROPERTY 不虚报。",
    i18n: "**zh-CN / en-US 与宿主覆盖（lane 已验证勾选）**：8 包 `zh-CN`/`en-US` 原始键集合与顺序完全一致、值全非空字符串，`validateComponentContractLocales` 全 `[]`；每语言键数依次为 select **208**、checkboxes **126**、radios **126**、button-group-select **135**、list-select **122**、chart-radios **117**、input-tag **125**、matrix-checkboxes **125**（均展开 G4 FormItem/Options 与宿主鼠标词包，含各自自有 label/options/event/dataSchema 标题/group/运行时键）。`b-opt1-pure-locales.test.ts` 在不调用任何 editor resolver 前断言全部 8 自有样本键、`FormItem.property.name` 与 3 个运行时新键均为裸 key（纯入口零导入期注册，运行时包只在对应 SFC setup 注册）。运行时自然 RED→GREEN：Select 默认全选/无结果/汇总（含 3 个下拉子面板复用 `Select.checkAll`/`placeholder.noOption` 与新增 `Select.runtime.noResultsText`/`valuesNoWrapSummary`）、ListSelect 静态无 label 回退 `ListSelect.runtime.optionIndex`、Matrix 非 Error fetcher 拒绝时 `.vamis-matrix-control__error` 词包 `MatrixCheckboxes.runtime.loadFailed`（英文原显示硬编码「加载失败」RED 后变 `Load failed`）；Checkboxes（`Checkboxes.selectAll`/`placeholder.noOption`）与 InputTag（`Tag.placeholder`/`Tag.tip`/`remove`/`clear`）核源码已接 core 词包并实测双语与切换；Radios/ButtonGroupSelect/ChartRadios 源码审计无固定自然语言文案（业务 label/placeholder/选项/百分比分隔符如实说明）。同实例 `VamisEditor` `zh-CN→en-US→zh-CN`（`b-opt1-i18n-editor.test.ts` 8 节点逐个选中）字段 label、只读卡标题、自有 label、group `title`、事件菜单 label、radios 样式组与 selector label 同步变化而 `cleanNodeSourceValue(schema)`、`onEvent` 键、undoStack 长度、activeId 不变；SDK `updateProps({locale})` 与 `VamisRoot` `translate` prop 优先均实测。宿主 `extendLocale` 预置与后续 `extendLocale`（cover=true）覆盖优先，契约/运行时包 `registerLocalePack` 走 `extendLocale(..., false)` 不覆盖宿主预置不复活旧值（后续 extendLocale 对已缓存 computed 回退文案在新挂载生效，与 G3 平台语义一致）。业务 `label/options[].label/placeholder/checkAllLabel/noResultsText/optionsTip/checkAllText` 均不翻译。`panel-metadata.ts` 中文硬编码基线 **627→589**（仅下降，`editor-i18n-baseline.json` 已下调锁定），`node scripts/editor-i18n-guard.mjs` exit 0（总中文 1976→1938）。",
    upgrade: "**A/B 或等效升级 + B→A→B 保真（lane 已验证勾选）**：使用既有真实 `runBf01Roundtrip` 生产升级夹具（同一套 `VamisEditor` 生产源码、布局与宿主配置，仅模块级 `getComponentContract` 契约差量过滤，不改产品分支）跑 **9 组**全绿（`b-opt1-roundtrip-a/b/c.test.ts`，8 canonical + `multi-select` alias）：A 代过滤 `excludeProps`（8 个 B-only 自动属性 `showInvalidMatch/defaultCheckAll/optionClassName/block/submitOnDBClick/showTooltipOnHighlight/enableBatchAdd/yCheckAll`，全部**不放显式 ref** 而交给 autoCollect，故 A 代 0 悬空 ref 诊断、B 代在 `other-properties` 恰好 1 个可写控件）、`excludeEvents: ['change']`、`excludeOptionValues`（selectMode/optionType/btnLevel/size/mode/textAlign 枚举值差量）与 `radios` 专属 `excludeStyles: ['radiosShowClassName']`（该样式区域不放显式 `contract-style` ref 由样式 autoCollect 收集，A 代 `aStyleNames` 为其余 3 个样式区域且 0 style 诊断，B1/B2 恢复 4 个）。B 写 B-only 属性仅目标路径变化、undo/redo 精确；A 改 `label` 仅 `label` 变化并精确 undo/redo；B2 恢复全量 475 属性与各契约事件菜单、重触发 `mouseenter` 画布真实动作一次且 Schema 不变；`0/false/''/null` 未知字段、`mode: 'legacy-unknown-mode'` 未知枚举、`themeCss` 未知键、`wrapperCustomStyle` 与 `onEvent`（含 A 代已从菜单消失的 `change`）经 `cleanNodeSourceValue` 深等保真，未字符串化。另宿主显式 `properties/events/styles`（含 `[]`）在 `resolveEditorProperties/Events/Styles` 与 `EditorManager` 双路径优先接管，`multi-select` 未设宿主时继承 `select` 宿主 properties/events，全部 0 诊断。",
    cleanup: "**旧清单删除（lane 已验证勾选）**：开工先用真实 `VamisEditor`（happy-dom 生产组件挂载、逐节点 `setActiveId`）实测迁移前右栏并保存 `/tmp/vamis-bopt1-verify/pre-fallback.json`：`select`（手写专用 builder 28 个面板字段）、`button-group-select`（专用手写 builder）、`list-select`（专用手写 builder）有手写 name/label/options/source/开关/文本清单，其余 `checkboxes/radios/input-tag/matrix-checkboxes` 非专 fallback 右栏仅 `className/visible/visibleOn`，`chart-radios` 仅 `name/label/selectFirst/visible/visibleOn` 动态标量回退，8 个事件来源全部 `generic`（`click/mouseenter/mouseleave`）。迁移后 `buildSelectPanel`/`buildButtonGroupSelectPanel`/`buildListSelectPanel` 重写为纯 `contract-property`/`contract-style` 引用与共享 FormItem refs，新增 `buildCheckboxesPanel`/`buildRadiosPanel`/`buildChartRadiosPanel`/`buildInputTagPanel`/`buildMatrixCheckboxesPanel`；`git diff` 核对 `PANEL_BUILDERS` 只新增 **5 个静态字面量键**（checkboxes/radios/chart-radios/input-tag/matrix-checkboxes），`PANEL_ALIASES` 未新增键（保留原有 `multi-select: select` 使 alias 面板与属性契约一致）。raw `buildPanelBody(type, {composeContractProperties:false, composeContractStyles:false})` 属性页手写业务字段节点（非 `contract-property`/`panelCustomControl`）与 `themeCss.*` 字段全部 `[]`，显式 `contract-property` ref 无重复且均在契约属性集合内；组合后 `buildPanelBody` 与真实 `EditorManager.buildPanels()` config 面板中 475 个契约属性每个逻辑计数恰 1、属性/样式/事件三诊断全 `[]`、`contract-style` 无未解析残留；`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复。`event-actions.ts` `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 原本只含 `submit/crud/crud2/page` 无本批键可删，未删改 `submit/reset/crud/page` legacy 事件（专项断言通过）；B-FormB1 单 `radio/checkbox/switch` 契约保持 46/46/47 属性未混入多选，B-Opt2/B-Opt3 抽查（picker/chained-select/input-tree/tree-select/nested-select/transfer/input-city）契约仍 `absent`、专用面板有无与 HEAD 源码逐一相等。未改 `register.ts`/`extras`（`git diff` 0），`TYPE_CATALOGS` 种子表未动，组件 TODO 百分比全部未上调。",
  },
  'B-L02': {
    props: '**属性真实写回 / undo（已验证，勾选）**：5 个实施单元 / 6 个独立 canonical 共 **87** 个契约属性（66 `auto` + 20 `custom` + 1 `readonly`）：`pagination-wrapper` 9（8 auto + 1 custom）、`pagination` 19（17 auto + 2 custom）、`collapse` 16（10 auto + 6 custom，`disabled` 归 `DISABLED_PANEL_TYPES` 公共状态组 owner 不重复声明）、`collapse-group` 7（3 auto + 4 custom）、`portlet` 12（9 auto + 3 custom）、`tabs` 24（19 auto + 4 custom + `onSelect` readonly）。种子字段全核并补齐非种子运行时字段（`pagination` `mobileUI/buttonType/name/popOverContainerSelector`；`collapse` `mountOnEnter/unmountOnExit/enableFieldSetStyle`；`collapse-group` 非种子别名 `accordions`；`portlet` 非种子 `linksClassName/tabsMode/activeKey`；`tabs` `sidePosition/toolbarClassName/addBtnText/collapseBtnLabel/showTip/showTipClassName/onSelect/name` 等）。仅无条件 `!== false` 布尔（`collapsable`/`showArrow`/`enableFieldSetStyle`/`divider`/`mountOnEnter`）设 `defaultValue: true` 面板提示且实测不落 Schema；动态/env 默认（`collapsed` 独立回退、`mobileUI` env、`activeKey/defaultKey`）不设静态 `defaultValue`。复杂 `body/expandIcon/tabs/toolbar/layout/perPageAvailable` 走 `custom` 只读卡 + YAML 源码深等不字符串化；`title/header/label/key/activeKey/defaultKey` 用 `customField` 字符串/数字分流（数组/对象/`null` 当前值自动回落只读卡；`numericStringOut` 保数字 `0` 与字符串）。`tabs` 保留单个 `list-items-editor` 专用编辑器（`__editorLabelKey` 双语）不重复生成只读卡。显式 `false`/`0`/`""`/`null` 与未知枚举（`mode:\'legacy-mode\'`）实测保留；真实 `VamisEditor` 在 happy-dom 与 Chromium 写回驱动画布并 undo/redo 精确恢复（各组件 `*-editor.test.ts`/`*-writeback.test.ts`、`*-roundtrip.test.ts` 与 `/tmp/vamis-bl02-verify/report.json`）。',
    events: '**事件真实 payload（已验证，勾选）**：先查 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES`，6 个 type 均不在豁免集，外层 `.vamis-node` 宿主真实派发 `click`/`mouseenter`/`mouseleave`（复用 B-L01 `host-mouse-events.ts` 纯工厂，3 项含 `context.nativeEvent` `dataSchema`，共 18 项宿主事件）+ 8 个专有事件共 **26** 项契约事件：`collapse` 6（`change/expand/collapse`+3 宿主）、`collapse-group` 4（仅 `change`+3 宿主，**不虚构 expand/collapse 给 group**）、`pagination` 4（`change`+3 宿主）、`portlet` 4（`change`+3 宿主）、`tabs` 5（`change/delete`+3 宿主）、`pagination-wrapper` 3（仅 3 宿主，内嵌 Pagination 只走 Vue `page-change` 更新本地切片，实测内嵌点击 **0** 次 wrapper `change`）。`dataSchema` 与真实 `event.data`（`collapsed` 布尔 / `value` 字符串 / `page,perPage` 数字与 `dir` / `activeKeys` 数组+`collapseId`+`collapsed`）一致且不伪造 `context.nativeEvent`。实测顺序与 prevented：`collapse` `emitChange` 先 `change` 再 `collapse/expand` 且两者都派发后才判 prevented（change prevented 时状态不改但 toggle 仍触发一次）；group `toggle/setCollapsed` 先更新 `activeKeys` 再派 `change`（`preventDefault` 不回滚已更新 `activeKeys`）且子 `Collapse` 的 `change/collapse` 先于 group `change`、group `change` 不双派；`pagination` 先 `runOnEvent` 后写 `page/perPage`（notify 触发瞬间 DOM 仍为旧页）且 prevented 不提交、不写 `field`；`tabs` 点当前页仍派 `change`、关闭钮 `stopPropagation` 使 `delete` 一次而宿主 `click`/`change` 不增且不改业务 `tabs` 数组；`portlet` 点当前/禁用 tab 均 0 `change`。`resolveEditorEvents` 6 canonical 来源全为 `contract`，菜单/Manager/`eventsForType` 无重复；`pager` 静态 alias 未列入 `scenarioTypes` 保持 `generic` 三鼠标事件回退（`includeGeneric:false` 为 `none`、Manager `getPluginEvents(\'pager\')` 为 `undefined`，不误继承 `change`），`pager` 属性按 canonical 索引解析、宿主显式 `events`/`[]` 优先。全部 6 canonical 实测宿主显式 `events`/`[]` 覆盖优先，`submit`/`reset` 回退未动（各 `*-events.test.ts` 与 Chromium `report.json` 42/42）。',
    styles: '**样式真实计算值（已验证，勾选）**：契约 `styles` 与运行时挂载严格对齐——仅 `tabs` 声明顶层 **3** 个 `TABS_CUSTOM_STYLE_CLASSES` 区域（`titleControlClassName` 按 weights 键声明 `[\'default\',\'hover\',\'focused\',\'disabled\']` 4 态不含未配 weights 的 `active`，`focused` 选择器 `.cls.is-active > button` 不与其他态碰撞；`toolbarControlClassName`/`contentControlClassName` 仅 `[\'default\']`；6 能力 `font/background/border/radius/padding/margin`）与 **4** 个互不碰撞的 `wrapperCustomStyle` selector 字段（`root` 仅一次挂根 `[data-vamis-tabs]`，`.vamis-tabs__text`、`.vamis-tabs__toolbar`、`.vamis-tabs__content` 各 1 个 CSS 组/字段）。嵌套 `panelControlClassName` 属 `tabs[i]` 内嵌 owner（`tabPanelThemeClass` 与 `<CustomStyle :id="tab.id">`），不写成第 4 个顶层区域。其余 5 canonical 运行时无 `useCustomStyle` 一律 `styles: []`，外观页 0 个伪造 `theme-base-fields`/`css-code-field`，原 `themeCss`/`wrapperCustomStyle` 深等保真。Chromium `getComputedStyle` 实测：Tabs `titleControlClassName` 激活 button `focused` 25px、非激活 default 15px、真实鼠标悬停 19px、离开回 15px、禁用 27px；`toolbar` 17px、`content` 18px；4 个 `wrapperCustomStyle` selector `letter-spacing` 精确 `2/3/4/5px`（确认 `formatCustomStyle` 子属性须 kebab-case CSS 名）；嵌套 `panelControlClassName-tab-item-a` 同时挂链接 div 与 pane div 且计算字号均 `23px`、不挂根，卸载后 3 份 `<style>` 全部移除。`tabs` 外观真实 `ThemeFontControl` 选 `26px` 写回后激活按钮计算字号 `26px`、undo 离开 26px、redo 回 `26px`；5 个 `styles:[]` 组件在预置 `themeCss`/`wrapperCustomStyle` 下实测 0 伪类、0 `<style>` 注入（`/tmp/vamis-bl02-verify/report.json`）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验证，勾选）**：6 份同置 `*.locale.ts` 原始词包 zh/en 键集合及顺序一致、非空、插值参数一致并全过 `validateComponentContractLocales`：每语言键数 `PaginationWrapper` 26、`Pagination` 42、`Collapse` 38、`CollapseGroup` 25、`Portlet` 37、`Tabs` 62（合计 230 键/语言，前缀互不冲突）。纯 `@maxid-open/vamis/contracts` 导入零注册副作用（`b-l02-pure-locales.test.ts` 不引 editor 独立文件断言样本元数据与运行时键未注册且 core 键可用，`contracts-pure-entry.test.ts` 亦过）。运行时文案逐核：① `Collapse.vue` 无标题回退 `折叠` 复用 core 公共键 `Panel.collapse`（zh `折叠`/en `Collapse`）经 `translateComponentRuntime`，词包不重复打包、SFC 不加词包注册；② `PaginationWrapper.vue` 空态 `请配置内容` 接 `PAGINATION_WRAPPER_RUNTIME_LOCALES[\'PaginationWrapper.placeholder\']`（zh `请配置内容`/en `Please configure content`）并在 SFC setup 仅注册运行时包，`VamisRoot` 切 locale 响应式更新；③ `Tabs` 默认 `Tab N` 接 `TABS_RUNTIME_LOCALES[\'Tabs.defaultTabTitle\']`（`Tab {{index}}`），默认溢出 `collapseBtnLabel` 在 core `tabsCollapseBtnLabel` 新增可选 `translate` 后由 `Tabs.vue` 传 `env.translate` 走已有 core `more` 键（zh `更多`/en `More`，自定义业务文案保持原文，纯调用缺省中文不变），关闭钮继续用 core `Tabs.close` 不重复打包；`addBtnText` 默认 `新增` 对齐 Amis `defaultProps` 显式不翻译注释保留并记录；④ `Portlet` 无标题回退接 `PORTLET_RUNTIME_LOCALES[\'Portlet.defaultTabTitle\']`（SFC setup 仅注册运行时包）；⑤ `Pagination` core `Pagination.prev/next/goto/go/select/totalCount/totalPage` 保持 core 单一真源（`PAGINATION_LOCALES` 不含这些键），aria/totalText 双语实测；⑥ `CollapseGroup.vue` 自身无内置固定文案（词包无 `.runtime.` 键）。全部经 SDK `embed updateProps` / `VamisRoot` 同实例、双实例、`registerLocale` 预置不被覆盖、`extendLocale` 后改与 `VamisRoot` `props.translate`/`vamisEnv.translate` 宿主覆盖实测，业务 `title`/`body`/选项 `value`/`eventName`/`onEvent` 键不翻译且 Schema/undo 栈不变。真实 `VamisEditor` zh→en→zh 字段/选项/契约组 `__editorTitleKey`/事件菜单/`dataSchema` 标题/只读卡提示与按钮/`CSS 类名` 组标题同步切换。editor i18n 守卫 `panel-metadata.ts` 中文上限 **789→754**（总 **2160→2125**，只降不升，0 新增/超基线文件，守卫测试通过）。',
    upgrade: '**A/B 与 B→A→B 保真（已验证，勾选）**：5 个单元各跑自包含三代真实 `VamisEditor`（`vi.resetModules` + `vi.doMock(\'@maxid-open/vamis/contracts\')` 只换契约/词包查询，同一 editor 生产代码与布局，不向宿主插件塞清单），全部 5 单元均跑完整真实 `VamisEditor` 三代挂载实例（满足至少一个额外完整编辑器路径且超出要求）。差量：① `pagination-wrapper` B 多自动收集 `ellipsisPageGap` 属性与 `mouseenter` 事件（B 9P/3E，A 8P/2E），A 只改 `position`；② `pagination` B 多 `buttonType` 自动收集 select（B 19P，A 18P）与 `mouseenter`（B 4E/A 3E），B1 `buttonType` 写 `text` 改变画布 `data-button-type` 与文字翻页，A 只改 `mode`，B 仅改 meta/locale 不加面板 ref 证明 editor 零源码改动升级；③ `collapse` B 多自动收集 `unmountOnExit` 开关（B 16P/A 15P）与 `mouseenter`（B 6E/A 5E），B1 驱动真实折叠卸载 DOM，A 只改 `title` 保留 `key:0` 数字类型与 `expandIconPosition:\'right\'`；④ `collapse-group` B 多 `mouseenter` 事件（B 4E/A 3E）而 A 另过滤 `enableFieldSetStyle` 属性与 `expandIconPosition` 的 `right` 枚举（B 4E/7P/2 选项，A 3E/6P/1 选项），A 只改 `accordion`；⑤ `portlet` B 多自动收集 `unmountOnExit`（B 12P/A 11P）与 `mouseenter`（B 4E/A 3E），B1 切栏真实卸载 pane，A 只改 `description`；⑥ `tabs` B 多 `name` 自动收集属性（B 24P/A 23P）、`mouseenter`（B 5E/A 4E）与 `titleControlClassName` 的 `.vamis-tabs__text` selector CSS 字段（A 仍保留 `wrapperCustomStyle[root]` 与 3 个 `theme-base-fields`），B1 真实 CSS fallback 写 `letter-spacing: 6px` 并注入 `<style>`，A 只改 `tabsMode` 为 `card`。全部 A 组 0 属性/样式/事件契约诊断，B-only 项在 A 菜单与面板（含只读卡）不出现，但 A Schema 中原 B 值与复杂子 Schema、未知 `themeCss`/`wrapperCustomStyle`（含 B 写入的选择器块）、未知字段与未知 `onEvent` 键全深等保真，A undo/redo 精确往返，重开 B2 控件/选择器/事件菜单恢复并真实触发 `mouseenter` 一次且不改 Schema（各 `*-roundtrip.test.ts`）。',
    cleanup: '**旧清单删除（已核对，勾选）**：`panel-metadata.ts` 删除 `buildCollapseGroupPanel` 手写 `sw(\'accordion\')`、`text(\'activeKey\')`、`sw(\'enableFieldSetStyle\')` 与 `sel(\'expandIconPosition\')` 及其 options；删除 `buildCollapsePanel` 手写 `text(\'title\'/\'header\')`（旧会把对象标题字符串化）、`sw(\'collapsed\')`、`swDefaultOn`、手写 `sel(\'expandIconPosition\')` 及外观 `headingClassName/bodyClassName` 两个手写文本组，改 `contractPropRef` + 契约样式外观组；删除 `buildTabsPanel` 手写 6 项残缺 `tabsMode` options、`defaultKey`/`activeKey` 文本控件、`source` 文本、`closable/addable/editable/draggable/swipeable` 手写 `sw` 及外观 3 个手写 `*ClassName` 文本与 3 个无状态 `themeColorField(\'themeCss.*.background\')`，改 `contract-property`/`contract-style` 引用、自动收集并保留单个 `list-items-editor` 专用 `tabs` 编辑器与通用 `className/style.*` 外观槽位、公共 `状态` 组。`PANEL_BUILDERS` 新增静态字面量键 `pagination`、`pagination-wrapper`、`portlet`（`dedicatedPanelTypes`/`typeProps` 同步，未加 `PANEL_ALIASES`，`pager` 不加面板别名避免污染场景）；`collapse`/`collapse-group`/`tabs` 原 builder 替换为契约引用布局。`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS`/`builtins.ts` 原本就没有这 6 个 type 的手写事件清单，无需删除键；迁入后 canonical `resolveEditorEvents` 不再落 `generic` 而 `pager` 按计划保持原 `generic`/`none` 回退，`submit`/`reset` 回退不动。`buildPanelBody` 与真实 `EditorManager` 双路径诊断全 `[]`，`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复，漂移守卫 `pnpm contract:plan` + `contract:plan:check` 通过（found canonical 20、运行时挂载待核 0、0 错误）。既有基线测试仅 `theme-and-order.test.ts` 的 Tabs 外观 1 处旧断言按需求变化更新（旧断言找无状态 `themeColorField` 节点名 `themeCss.*.background`，迁移后为真实 `contract-style` `theme-base-fields`，已改为与同文件 Panel 一致的 `themeBaseFieldBaseNames` 断言 3 组 3 背景键，原失败日志存 `/tmp/vamis-bl02-verify/theme-and-order-old-assertion-red.log`）；`core/tabs.test.ts` 新增 1 个 `it`（原有用例全保留）；`crud-appearance`/`panels`/`panel-coverage`/`theme-base-builder`/`editor-i18n-guard` 等既有守卫零改动全过（editor 无排除全量 202 文件/729 测全过）。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3552/3552** 通过（formula 185、core 1485、pro 26、editor 729、SDK 1127），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **42/42**、0 pageerror，18 张编辑器与双站截图已逐张核对；PaginationWrapper 两轮反向变异 RED/GREEN 补验已如实记录。',
    writeback: '**状态与证据回写（已验收）**：5 个实施单元/6 个 canonical 的 87 属性、26 事件、Tabs 3 顶层样式区域与运行时 i18n、A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟与 `/tmp/vamis-bl02-verify/`。B-L02 八项 Checklist、CCP-003/009/010/012/014 与五个最终单元全部完成，下一阶段为 B-F01。',
  },
  'B-F01': {
    props: '**属性真实写回 / undo（已验证，勾选）**：9 个实施单元共 **148** 个契约属性（**98 auto + 50 custom**，`edit` 无 readonly 项，复杂联合字段经 `custom` 渲染只读卡）与 **0** 个契约样式区域：`button-group` 7（5 auto+2 custom）、`button-toolbar` 35（24 auto+11 custom，复用 `createFormItemProperties` 去 placeholder/visible/visibleOn 的 33 项与共享 `createButtonCollectionProperties`，G4 零交集不另写 name/label/校验清单）、`breadcrumb` 12（8 auto+4 custom）、`custom` 11（4 auto+7 custom）、`dropdown-button` 27（21 auto+6 custom）、`nav` 25（15 auto+10 custom，补齐 `defaultOpenLevel`/`deferApi`/`searchConfig`/`overflow`/`showKey` 等非种子并区分链接级字段）、`anchor-nav` 5（3 auto+2 custom）、`tooltip-wrapper` 21（14 auto+7 custom）、`popover` 宿主属性契约 5（4 auto+1 custom，`canonicalType: \'popover\'` 兼容查询 `popOver`/`popover` 并与生成器 unitKey `contract:popover` 一致）。`buttons` 在 button-group/button-toolbar/dropdown-button 各保留唯一 `list-items-editor`（作为 hand-written 字段使自动收集跳过，不生成第二份卡片/JSON 控件）；`items/links/options/body/html/onMount/onUpdate/onUnmount/tooltip/trigger/tooltipStyle/offset/cssVars/source/expandIcon/searchConfig` 等复合或联合字段用 custom/customField 字符串分流（对象/数组/Schema/函数字面值一律只读卡 + 真实源码入口不字符串化；`label`/`active` 数字字符串经 `numericStringOut` 保数字类型）。仅无条件 `closeOnOutside !== false` 设 `defaultValue:true` 面板提示且实测不落 Schema/undo；`breadcrumbSeparator`（>）、`labelMaxLength`（16）、`tooltipMouseLeaveDelay`（200）、`indentSize`（16）、动态 `mode`/`stacked` 等均无静态 default。真实 `VamisEditor` 与 Chromium 控件写回驱动画布 DOM 并精确 undo/redo，`false`/`0`/`\'\'`/`null`/未知枚举（如 `btnLevel:\'brand-custom-level\'`）与未知字段/themeCss/wrapperCustomStyle/onEvent 深等保真。',
    events: '**事件真实 payload（已验证，勾选）**：契约事件在 `resolveEditorEvents`/`eventsForType` 与真实 `EditorManager` 菜单均只出现一次且来源全为 `contract`：7 个组件各声明 3 个真实鼠标事件（共 21 项；ButtonGroup/ButtonToolbar/Breadcrumb/AnchorNav/TooltipWrapper/DropdownButton 不在 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES`，由外层 `.vamis-node` 派发宿主 `click/mouseenter/mouseleave`；Custom `wrap:false` 由自身 `onHostEvent` 派 3 事件，`context.nativeEvent` 一致）。Nav 声明 **7** 项：`click`（`data.item`）、`change`（`data.value` 激活项数组）、`toggled`（`data.item` + `data.open` 布尔）、`collapsed`（`data.collapsed` 布尔）、`loaded`（`data.data`/`data.items` source 模式与 `data.data`/`data.item` defer 模式并存声明）+ 宿主 `mouseenter`/`mouseleave`（`Nav` 在 `SELF_CLICK_TYPES` 故宿主 click 豁免不双派，不在 `SELF_POINTER_TYPES` 故鼠标进出由外层派发）。实测 payload/prevented：Nav `click` preventDefault 阻止跳转/选中且不改变状态，`toggled` preventDefault 保持 `aria-expanded=false`，`loaded` 在 source 模式因先写 `remoteLinks` 后 emit 而不回滚已加载数据，defer `loaded` preventDefault 阻止 `deferChildren` 与展开写入；`toggled` 在 `click` 之后且 `open` 为布尔 true；`click` 触发一次且仅一次。PopOver 宿主契约显式 `events: []`（`resolveEditorEvents(\'popover\'/\'popOver\')` 均 source contract、`eventsForType` 为 `[]`、Manager 返回 `[]`，不伪造独立 `onEvent`）。同时修复并实证 Custom 在编辑器选中包装下的双派根因：`SchemaRenderer.vue` `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES` 纳入 `custom`（Custom 根始终自监听 3 事件），R31 临时移除豁免得到 6 次事件 RED、恢复后合成与 Chromium `page.mouse` 均精确 1 次。`navigation` 与 `tooltip` 静态 alias 未列入 `scenarioTypes`：事件保持 `generic`/`none` 回退不误继承 `nav` 专有事件，属性按 canonical 索引解析；宿主显式 `events`/`[]` 覆盖优先，`submit`/`reset` 未触碰。',
    styles: '**样式真实计算值（已验证，勾选）**：9 个 canonical 契约 `styles` **全部显式为 `[]`**，与运行时各自 SFC 均无 `useCustomStyle` 挂载严格一致（ButtonToolbar 内挂的 G4 `FormItem` 外壳样式归 `FormItem` 契约 owner，不作为 ButtonToolbar 自有 `themeCss` 区域；Amis `TooltipWrapper` 的 `baseControlClassName`/`tooltipControlClassName`/`wrapperCustomStyle` 与 Amis `DropDownButton` 插件 `buttonStateFunc`/`theme:cssCode` 在 Vamis 对应 SFC 均未挂载 `useCustomStyle`，明确记入 `NON_PROPERTY_FIELDS` 而不伪造主题区域；PopOverHost 亦无 `useCustomStyle`）。8 个业务面板外观页均为通用 `className`/`style.*` 槽位 + 真实契约 `*ClassName` 字符串属性引用，0 个伪造 `theme-base-fields`，原 `themeCss`/`wrapperCustomStyle` 随 Schema 深等保真。真实 Chromium 实证：`breadcrumb` `styles:[]` 下通用 `style.width=\'320px\'` 经 `styleToComponent:true` 落在内层根 `div.vamis-breadcrumb`（`getComputedStyle().width` 为 `320px`，undo 后离开 320px）而顶层 `className` 落外层 `.vamis-node`；`dropdown-button` `btnClassName` 真实写到按钮 class；TooltipWrapper 浮层类名 owner 为 `.vamis-overlay--tooltip`（`tooltipClassName`）而 `tooltipStyle`/`vamis-tooltip--dark` 在内层 `[role=tooltip]`，浅/深色计算色可读。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验证，勾选）**：9 份同置 `*.locale.ts` 全部入 `contracts.ts` `DEFAULT_ENTRIES` 并纯导出，原始 zh/en 键集合与顺序完全一致、非空、插值参数一致并全过 `validateComponentContractLocales`：每语言键数 `ButtonGroup` 32、`ButtonToolbar` 69（含 G4 `FORM_ITEM_LOCALES` 单源合并）、`Breadcrumb` 28、`Custom` 22、`DropdownButton` 66、`Nav` 63、`AnchorNav` 17、`TooltipWrapper` 39、`PopOver` 10，合计各语言 **346** 键，9 个词包之间键**零交集**（`b-f01-pure-locales.test.ts` 与 `contracts-pure-entry.test.ts` 通过，纯 `contracts` 导入不注册任何属性/运行时键；SFC 注册的 `*_RUNTIME_LOCALES` 独立纯导出并在对应组件 `*_LOCALES` 中同值合并）。运行时固定文案逐核并落地：① `PopOverHost` `aria-label` 查看详情接 `PopOver.viewDetail`（zh 查看详情/en View details），`core/utils/popover.ts` `popOverOverlaySchema` 增可选第 3 参 `closeLabel`（默认 `\'关闭\'` 不变，`...obj.actions` 自定义动作仍优先）由 Host 传 `PopOver.close`（zh 关闭/en Close），实测真实 Dialog 中英 `关闭`↔`Close`、Drawer/本地浮层交互；② `Breadcrumb` 无文本 caret 兜底 aria 接 `Breadcrumb.dropdown`（zh 下拉菜单/en Dropdown menu），替代原英文 `\'dropdown\'` 常量；③ `Nav` 固定 aria 清除搜索/取消搜索与拖拽 `title` 拖拽排序与 `saveOrderApi` 缺失 `env.alert` 兜底接 `NAV_RUNTIME_LOCALES`（`Nav.clearSearch`/`Nav.cancelSearch`/`Nav.dragSort`/`Nav.saveOrderApiRequired`），搜索 placeholder/搜索按钮/左右滚动箭头复用 core `placeholder.enter`/`search`/`Image.scrollPrev`/`Image.scrollNext` 不重复打包；④ 其余 6 个 SFC（ButtonGroup/ButtonToolbar/Custom/DropdownButton/AnchorNav/TooltipWrapper）运行时固定 UI 文案审计为**无**（Custom 钩子跳过/失败中文 message 属 D8 `reportDiagnostic` 开发诊断而非界面 UI 文案，按 D8 规范保留原文，不翻译 `Error.message`；作者业务 `label/title/body/html/value/eventName` 一律不翻译）。所有运行时文案经 `translateComponentRuntime` 在 SDK `updateProps`/`VamisRoot` 同实例、宿主 `registerLocale` 预置与 `extendLocale` 覆盖优先、双实例与浏览器切换实测；编辑器 `__editorLabelKey`/`__editorTitleKey`/选项/事件/dataSchema/只读卡提示随切语言变化且 Schema 不变（公共 `状态/可见/条件` 与 ListItems 内层字段标签为既有 chrome 基线如实记录）。i18n 守卫 `panel-metadata.ts` 中文上限 **754→725**，总上限 **2125→2096**（只降不升，9 条守卫测试通过）。',
    upgrade: '**A/B 与 B→A→B 保真（已验证，勾选）**：**9 个单元全部**经共享夹具 `bf01-roundtrip-harness-fixtures.ts` 跑三代真实 `VamisEditor`（`vi.resetModules` + `vi.doMock(\'@maxid-open/vamis/contracts\')` 仅过滤目标 canonical 查询、其余契约透传，不向宿主插件塞清单），满足「至少 DropdownButton/Nav/Custom 完整编辑器路径」并超额全覆盖。B 仅契约/词包差量（A 过滤自动收集属性 + `mouseenter` 事件/枚举选项等）：`button-group` B 多 `disabled`（7P vs 6P）；`button-toolbar` B 多 G4 `inline`（35P vs 34P）与 `mode.row` 枚举；`breadcrumb` B 多自动收集 `popOverContainerSelector`（12P vs 11P）与 `tooltipPosition.right` 选项；`anchor-nav` B 多自动收集 `direction`（5P vs 4P）；`tooltip-wrapper` B 多自动收集 `mouseLeaveDelay`（21P vs 20P）；`custom` B 多自动收集 `inline`（11P vs 10P，切根标签 span/div）；`dropdown-button` B 多自动收集 `mobileUI`（27P vs 26P）；`nav` B 多自动收集 `collapsed`（25P vs 24P）与 7E/6E 菜单差量；`popOver` 以**真实宿主 `tpl` + `PopOverHost`** 通过生产 `popOverHostPropertyPanelLayout()` 槽位与 `pluginProperties` 边界升级（B 多 `popOverEnabled` 与 `textOverflow.ellipsis`），不伪造独立 renderer。全部 A 组 0 属性/样式/事件契约诊断且面板无 B-only 字段/ref 诊断，A 只改一个字段（size/mode/separator/active/placement/label/html/align/popOverEnableOn）时所有 B 新增值、未知枚举、复杂 `buttons/body/links/items/popOver`、钩子函数字符串、`themeCss`/`wrapperCustomStyle`/未知 `onEvent` 键均深等保真，A undo/redo 精确恢复完整初始 Schema（含目标新键删除），重开 B2 控件与字段恢复并真实触发一次 `mouseenter`（PopOver 为 B2 实时编辑 `popOverEnableOn` 驱动画布 PopOverHost 卸载/恢复并打开嵌套正文浮层）；`dropdown-button`/`nav`/`custom` 等 B1 B-only 控件写回同样验证画布与 undo/redo。',
    cleanup: '**旧清单删除（已核对，勾选）**：`panel-metadata.ts` 替换 `buildButtonGroupPanel` 手写布局为契约 ref（保留单个共享 `buttonsListField`）、替换 `buildButtonToolbarPanel` 为共享按钮 `list-items-editor` + G4 FormItem `contract-property` 引用（不写第二份 name/label/校验控件/options）、替换 `buildBreadcrumbPanel` 手写 `text(\'separator\'/\'source\')`/`json(\'items\')` 及外观类名文本、替换 `buildNavPanel` 手写残缺 2 项 `mode` options/`json(\'links\')`/`text(\'source\'/\'valueField\')` 与手写 `sw` 清单、替换 `buildDropdownButtonPanel` 手写 `text/sel/sw` 与 `LEVEL_OPTIONS`/`SIZE_OPTIONS` 引用及独立 `listItemsField` 第二份配置（并删除不再使用的 `SIZE_OPTIONS` 常量），全部改为 `contract-property` 显式引用 + 受控自动收集（每字段恰生成一次）；新建专用契约引用面板 `custom`/`anchor-nav`/`tooltip-wrapper` 加入 `PANEL_BUILDERS`（静态字面量键，`dedicatedPanelTypes`/`typeProps`/`legacyFieldsForPanel` 同步且键无重复），替代开工实测 Manager 中仅 `className` + `状态` 的裸调色板回退（`pre-manager-audit.json`）。`popover` **刻意不**加 `PANEL_BUILDERS`/`PANEL_ALIASES`/调色板，不注册 `PanelOnlyPlugin` 或伪 SFC，仅导出纯宿主属性布局函数 `popOverHostPropertyPanelLayout()` 供宿主槽位/测试复用；`PANEL_ALIASES` 未加 `navigation`/`tooltip` 避免事件/场景污染。`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 原本无这 9 个 type 手写项无需删除，`submit`/`reset` 等回退未动。`buildPanelBody` 与真实 `EditorManager` 双路径属性/样式/事件诊断均 `[]`，`pnpm contract:plan` + `contract:plan:check` 通过（found canonical **29**、内建专用面板类型 **32**、运行时挂载待核 **0**、0 错误）。既有基线测试零断言改动（仅本批自写 R9 断言同步 R11 `popOverContainerSelector` 自动收集布局，editor 标准无排除全量 **225 文件/767 测**全过）。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3740/3740** 通过（formula 185、core 1487、pro 102、editor 767、SDK 1199），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **35/35**、0 pageerror，43 张双站、编辑器与交互截图已逐张核对；反向变异 RED/GREEN 补验与 Custom 双派根因均已记录。',
    writeback: '**状态与证据回写（已验收）**：9 个 canonical 的 148 属性、28 事件、空样式边界、运行时 i18n、安全与 A/B 证据已回写主规格、计划、CONTEXT 和 lessons；§7.3 已记录实际 AI 分钟与 `/tmp/vamis-bf01-verify/`。B-F01 八项 Checklist、九行 CCP 与九个最终单元全部完成，下一阶段为 B-FormCore。',
  },
  'B-L01': {
    props: '**属性真实写回 / undo（已验证，勾选）**：8 个独立 canonical 共 **55** 个属性（32 `auto` + 23 `custom`）：container 4、flex 7、grid 5、grid-2d 7、hbox 7、wrapper 4、switch-container 1、panel 20。种子覆盖并补齐真实运行时非种子字段（Panel `headerControlClassName`/`bodyControlClassName`/`headerTitleControlClassName`/`actionsControlClassName`/`panelClassName`/`mobileUI`、HBox `subFormMode`/`subFormHorizontal`、Flex `mobile` 窄屏覆盖、Grid `body` 别名、Grid2D `gapRow`/`rowGap` 回退等）。仅无条件布尔缺省 `wrapperBody`/`wrap` 设 `defaultValue: true` 面板提示（实测不落 Schema、显式 `false` 不覆盖），动态默认（Flex direction/justify/alignItems/alignContent、Grid/HBox gap/align、Grid2D cols=12/rowHeight=3.125rem/width=auto、Wrapper size=md、Panel affixFooter/mobileUI）均无静态 `defaultValue`。复杂 `body/items/columns/grids/actions/header/footer/mobile/subFormHorizontal` 全部 `custom` 只读卡 + 真实源码 YAML 深等保真不字符串化（Panel `title` 联合 customField 支持字符串模板与数字保型编辑，对象/false 落只读卡；Grid2D 5 个 `number|string` 尺寸字段 customField `pipeOut` 保数字类型）。真实 `VamisEditor` 控件写回驱动画布 DOM 与盒模型并精确 undo/redo，覆盖 `false`/`0`/`""`/`null`/`always`/未知旧枚举与 `visible` pipeIn/pipeOut，打开面板与切语言不写默认（`container/flex/grid/grid2d/hbox/wrapper/switch-container/panel` 的 `*-editor.test.ts`、`*-styles-i18n.test.ts`）。',
    events: '**事件真实 payload（已验证，勾选）**：8 个渲染器源码审计均无自有 `dispatchEvent` 专有事件，亦均不在 `SchemaRenderer` `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES` 豁免集，外层 `.vamis-node` 宿主真实派发 `click`/`mouseenter`/`mouseleave`（Amis `Container`/`SwitchContainer` 插件与运行时同样声明/派发这 3 个鼠标事件）。8 份契约各声明 3 个事件（共 24 项，含 `context.nativeEvent` `dataSchema` 双语标题），`resolveEditorEvents` 来源全部为 `contract`，Manager 与无 Manager 菜单均恰好 3 项无重复（不再走 generic 兜底）。真实 `VamisEditor` 画布与真实 Chromium `page.mouse` 移入/移出/点击实测每次触发恰好一次 toast，payload `${event.context.nativeEvent.type}`/`${event.type}` 与 `dataSchema` 一致；切语言 `eventName` 与业务 `onEvent`（含未知自定义事件键）深等不变，宿主插件显式 `events` 与 `[]` 覆盖优先，`submit`/`reset` 回退未触碰（各组件 `*-editor.test.ts`、Chromium `/tmp/vamis-bl01-verify/report.json` 8/8 鼠标事件组全过）。',
    styles: '**样式真实计算值（已验证，勾选）**：只声明真实 `useCustomStyle`/`<CustomStyle>` 挂载的 **9** 个区域与 **15** 个 selector 项。`container`/`flex`/`grid` 各 1 个 `baseControlClassName`（无 weights 时 focused/disabled 选择器会与 default 碰撞，故只声明 `default/hover/active` 3 态，6 能力，`selectors` 为 `root` 与 `.vamis-node`），`switch-container` 为 1 个 `baseControlClassName`（3 态、3 个 selector：`root`、`.vamis-node`、`.vamis-switch-container__body`）；`panel` 5 个区域 `baseControlClassName`/`bodyControlClassName`/`headerControlClassName`/`titleControlClassName`/`footerControlClassName`（`themeStateWeights` 5 态选择器互不碰撞，声明全 5 态与 6 能力，共 6 个 selector：`root`/`.vamis-node`/`.vamis-panel-heading`/`.vamis-panel-body`/`h3`/`.vamis-panel-footer`）。`grid-2d`/`hbox`/`wrapper` 运行时无 `useCustomStyle`（Amis 亦无对应 themeCss），契约 `styles` 显式 `[]` 且外观页 0 个伪造 `theme-base-fields`，通用 `className`/`style.*` 槽位保留。真实 Chromium `getComputedStyle` 实测：Container 默认外壳 `display: contents` 时样式落 `.vamis-container-body`、默认样式态 15/19/23px、`wrapperBody:false` 有样式时外壳变真实盒子承接类与计算样式、非 div `section` 外壳生效与卸载 `<style>` 清理；Panel 5 区域各 5 态字号全部命中指定计算值、5 个 selector letterSpacing 命中各自 DOM、清样式与卸载清理正确；Flex `mobile.direction` 在 375px 视口 computed `flex-direction: column` 桌面回 `row`；Grid 根样式与列 `col-nested` 嵌套 `themeCss` 边界分离（列样式类不挂根）。Grid 列嵌套 `themeCss`/`wrapperCustomStyle`（需列 `id` 才生成类名与注入）在审计与 NON_PROPERTY 中记录 owner，不建伪 canonical（`grid2d` 等无 style 挂载测试与 `report.json` 实测全过）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验证，勾选）**：8 个同置 `*.locale.ts` 原始词包 zh/en 键集完全一致、非空并过 `validateComponentContractLocales`：Container 16、Flex 45、Grid 30、Grid2D 15、HBox 33、Wrapper 18、SwitchContainer 13、Panel 50 键（合计各语言 220 键，前缀互不冲突），纯 `@maxid-open/vamis/contracts` 导入零注册副作用（`b-l01-pure-locales.test.ts` 与 `contracts-pure-entry.test.ts` 通过）。运行时内置文案审计：其余 7 个组件为**无**（不造 runtime key、不改 SFC setup），仅 Panel 已有 `env.translate("Panel.collapse")` 直接复用 core 公共键（zh `折叠` / en `Collapse`），Panel 词包刻意不重复打包该键，真实切语言箭头 `aria-label` 双语切换实证。真实已挂载 `VamisEditor` zh→en→zh 与并排双实例切换属性 label/选项 label/事件菜单 label/dataSchema 标题/样式组与 selector/state 标签/只读卡提示与打开源码按钮/`CSS 类名` 组标题（`__editorTitleKey`）同步变化，业务 Schema、选项 `value`、事件名、`eventName`/`onEvent` 键与撤销栈不变；宿主 `vamisEnv.translate` 优先、`registerLocale` 预置不被 `registerLocalePack` 覆盖、后续 `extendLocale` 覆盖与缺键回退均实证。editor i18n 守卫基线上限 `panel-metadata.ts` 由 826 降至 **789**（总硬编码中文 2197→2160，0 新增/超基线文件，守卫测试通过）。',
    upgrade: '**A/B 与 B→A→B 保真（已验证，勾选）**：8 个单元各自用自包含生产 `VamisEditor` 三代（B1→A→B2）`vi.resetModules` + `vi.doMock` 仅切换 `@maxid-open/vamis/contracts` 查询（同一 editor 生产代码、同一布局与宿主配置，不向宿主插件塞清单）实证。其中 **container 与 panel** 走完整真实 `VamisEditor` 升级路径（`container-roundtrip.test.ts` B-only `wrapperBody` 开关与 `.vamis-node` selector；`panel-roundtrip.test.ts` B 20 属性/A 19 属性、`subFormMode` B 多 `horizontal` 枚举、B 多 `mouseenter` 菜单事件与 `.vamis-node` selector），其余 6 个经同一生产面板公共 API 参数化差量（flex B-only `alignContent` 与 `justify` `space-evenly` 枚举；grid B-only `valign` 与 `.vamis-node` selector；grid-2d B-only `cols` number 控件；hbox B-only `valign` select；wrapper B-only `wrap` 开关驱动内层包装 div 增减；switch-container B-only `.vamis-switch-container__body` selector 经真实 CSS 编辑器写回与 B 多 `mouseenter` 事件菜单）。各组 A 均 0 缺失 ref 诊断、B-only 项在 A 不出现，A 只改一个字段（`wrapperComponent`/`direction`/`gap`/`rowHeight`/`title`/`className` 等）后所有 B 新增字段/未知枚举、复杂子 Schema 数组或对象、未知 `themeCss` 区域与 token、`wrapperCustomStyle` 未知选择器与块、未知字段及未知 `onEvent` 键全部深等保真，A undo/redo 精确往返，重开 B2 控件与样式恢复并真实触发 click/mouseenter toast 一次且不改 Schema。',
    cleanup: '**旧清单删除（已核对，勾选）**：`panel-metadata.ts` 中 `buildContainerPanel` 手写 `wrapperComponent` 与 `themeBaseGroup`/`bodyClassName` 文本、`buildPanelPanel` 手写 `title/header/footer/actions` 文本（旧会把对象字符串化）、手写 4 组 `needState:false` `themeBaseGroup`、内嵌 `subFormMode`/`affixFooter` extra、手写 `wrapperCustomStyle` `customCssGroup` 与 6 个区域 class 文本、`buildWrapperPanel` 手写 `innerClassName`、`buildFlexPanel` 手写 4 组 select/options（含旧 `alignContent` 残缺 5 选项）全部删除，替换为 `contract-property`/`contract-style` 显式引用、布局条件属性与自动收集；`grid`/`switch-container` 原物料 `panelFor` 空 `className` 回退面板与 `grid-2d`/`hbox` 的 `FallbackMetadataPlugin` 动态标量键面板由新建专用契约引用面板替代（`PANEL_BUILDERS` 新增 `grid`/`grid-2d`/`hbox`/`switch-container` 4 键，保留通用 `formItemAppearance()` 非契约 `className`/`style.*` 槽位与公共 `状态` 组 `visible`/`visibleOn`，Container/Panel 保留单一 `className` 通用外观槽位与契约样式区域）。8 个 canonical 在 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS`/`builtins.ts` 本就无手写事件列表，无需删除伪事件项；`resolveEditorEvents` 改由契约接管后不再混入 generic。`buildPanelBody` 与真实 `EditorManager.buildPanels()` 双路径属性/样式/事件诊断均为 `[]`，`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复，`pnpm contract:plan` + `contract:plan:check`（漂移守卫 found canonical 14、0 错误 0 待核）通过。既有测试仅按契约样式迁移更新 `theme-base-builder.test.ts` 中 Panel 内容组 `needState` 与 `fieldConfigs` 标签一处断言（迁移理由已验证并记录规格 §13），其余既有断言原样全过。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3468/3468** 通过（formula 185、core 1456、pro 22、editor 692、SDK 1113），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **51/51**、0 pageerror，19 张编辑器与双站截图已逐张核对；Grid R2 漏跑前置 RED 已用反向变异补验并如实记录。',
    writeback: '**状态与证据回写（已验收）**：8 个 canonical 的 55 属性、24 事件、9 样式区域与 15 selector、双语及 A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bl01-verify/`。B-L01 八项 Checklist、CCP-002/005/006/007/008/011/013/015 与八个最终单元全部完成，下一阶段为 B-L02。',
  },
  'G4': {
    props: '**属性真实写回 / undo（已验证，勾选；根 pnpm test 与最终单元状态留收口人）**：FormItem `createFormItemProperties()` 36 项（27 auto + 9 custom，含 `label` accepts `[false]`、`horizontal`/`validations`/`validationErrors`/`autoFill`/`staticSchema` custom、`labelRemark`/`remark` customField `remark-switch-control`、`validateApi` customField `api-config-control`、`labelWidth` customField `input-text`），全字段动态默认不设静态 defaultValue；Options `createOptionsProperties()` 18 项（基础 11 + 搜索扩展 7，基础与 `Source`/`FieldProjection`/`ValueSerialization`/`Interaction` 细分纯工厂均独立深拷贝且支持 `exclude`）；Control 37 项（26 auto + 11 custom，复用 FormItem 去 placeholder + `body`/`control` schema/custom 只读源码）。真实 `VamisEditor` 经控件改 `label`/`description`/`required`/`labelWidth`/`size` 与 Control `name`/`label`/`disabled` 驱动画布并 undo/redo 精确恢复，`visible` 布尔保留 `pipeIn`（`v !== false`）与 `pipeOut`（`v ? undefined : false`）各一次，`defaultValue` 提示不落 Schema，`body` 对象/数组与复杂 `validations`/`themeCss` 深等保真不字符串化（`g4-input-text-shared-writeback.test.ts`、`g4-control-editor-writeback.test.ts`）。',
    events: '**事件真实 payload（已验证，勾选）**：`formitem`/`options` 为 kernel 共享契约，`events` 显式 `[]`，`resolveEditorEvents` 来源为 `contract` 且菜单/Manager 均 0 项（不伪造通用鼠标事件或运行时 renderer）。`control` 为真实注册包裹器，`CONTROL_EVENTS` 3 项 `click`/`mouseenter`/`mouseleave` 由 SchemaRenderer 外层 `.vamis-node` 宿主真实派发（Control 不在 SELF_CLICK/SELF_POINTER 集）：真实画布与 Chromium 鼠标 `page.mouse` 实测每事件恰好 1 次 toast，payload `${event.context.nativeEvent.type}`/`${event.type}` 与 `dataSchema`（`context.nativeEvent`）一致；切语言 `eventName`/`onEvent` 键不变，宿主显式 `events`/`[]` 优先（`control-events-runtime.test.ts`、`/tmp/vamis-g4-verify/report.json`）。InputText 既有 8 场景事件与密码隔离全回归通过。',
    styles: '**样式真实计算值（已验证，勾选）**：`FORM_ITEM_STYLES` 与 `CONTROL_STYLES`（复用 `createFormItemStyles()`）仅 1 个真实自注入区域 `descriptionClassName`（`FormItem.vue` 第二处 `useCustomStyle` 以 `${id}-item` 为样式 ID，生成 `<style id="amis-{id}-item">` 与 `.vamis-form-description` 上 `descriptionClassName-{id}-item` 类），`states` 5 态（default/hover/active/focused/disabled）与 `capabilities`（font/background/padding/margin）在真实 Chromium 对 InputText 与 Control 各做计算值与重置实测全部通过（active 选择器 `:hover:active`、focused `:focus-within`、disabled 父级 `.vamis-form-item.is-disabled`），清 `themeCss` 与卸载后 style 元素移除；`selectors` 不声明（`FormItem.vue` 首处 `inject:false` 的 wrapperCustomStyle CSS 注入归消费控件，不伪造）。`OPTIONS_STYLES` 显式空 `[]`（无独立皮肤）；InputText 专有 `INPUT_TEXT_STYLES` 3 区域保持，`描述样式` themeCss 控件作明确共享布局槽位。契约 style 区域在 Control/FormItem/InputText 面板均消费 1 次且 0 诊断（`report.json` 17/17）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验证，勾选）**：原始词包 zh/en 键集完全一致非空、插值参数一致并过 `validateComponentContractLocales`：`FORM_ITEM_LOCALES` 56 键、`OPTIONS_LOCALES` 31 键、`CONTROL_LOCALES` 67 键（FormItem 56 + Control 自有 11 零重叠）、`INPUT_TEXT_CONTRACT_LOCALES` 157 键（三基础包 + InputText 70 键合并零重叠；`InputText.vue` 运行时包仍 70 键）。纯 `contracts` 入口零注册副作用。运行时固定文案接入统一机制：`FormItem.vue` `validateFormItem` 两处兜底改 `FormItem.runtime.validateFailed` 并注册词包；Options `options.ts` 纯助手加可选 `translate`（缺省中文原值逐字不变）+ `optionsControl.ts` 10 个运行时键经 `translateComponentRuntime`，`Error.message` 原文不动，SDK 同实例 `updateProps` 与双实例隔离通过（`formitem-runtime-locale.test.ts`、`options-runtime-locale.test.ts`）。编辑器同实例 `VamisEditor` zh→en→zh 与并排双实例切换字段/选项/契约组标题（`__editorTitleKey` + 词包 group 键）/样式组/事件菜单 label，业务 Schema/事件名/undo 不变；宿主 `vamisEnv.translate`、`extendLocale` 预置/后改优先通过。editor i18n guard 基线上限由 2205 降至 **2197**（`panel-metadata.ts` 834→826），守卫 9/9 通过。',
    upgrade: '**A/B 与 B→A→B（已验证，勾选）**：`g4-contract-roundtrip-fixtures.ts`/`g4-contract-roundtrip.test.ts` 用同一 editor 生产代码、同一 Control 布局与宿主配置，仅经 `vi.doMock` 换契约查询：A 契约少 `labelOverflow`/`size` 2 个共享属性、`mode` 少真实 `row` 枚举值、少 `descriptionClassName` 样式区域（35 属性、0 样式区域），B 仅契约差异即经自动收集/枚举出现全部新增项（37/1）并真实生效（`labelOverflow:ellipsis` 写画布 `vamis-form-item__label--ellipsis` class）。降级 A 重开 B1 Schema 后新增面板项消失、原值与 `mode:row` 画布类仍在，A 只改 `label` 后全部新增字段、未知 `themeCss` 区域与内部 token、`wrapperCustomStyle` 未知选择器、`body` 复杂数组、未知字段与未知 `onEvent` 键深等保真，A undo/redo 精确恢复，重开 B2 面板项/值/画布类恢复且真实 click 再触发一次 onEvent。InputText 既有 P-IT A/B 回归亦通过。',
    cleanup: '**旧清单删除（已核对，勾选）**：`inputTextPanel`/`inputTextAppearance` 删除手写 `name`/`label`/`description`/`size`（原 theme-base-fields extra）/`labelAlign` 选项/`labelWidth` 等，改为 `contract-property` ref 与自动收集；`withCommonPropertyGroups` 对 `__editorContractGroup` 契约托管组按稳定 `__editorId` 去重保留，对未迁类型（Select/Textarea 等）走原逻辑不变。`INPUT_TEXT_PROPERTIES` 经 `composeContractProperties` 组合 FormItem 36 + Options 基础 11 + InputText 专有 18 共 65 项（无字面重复），`INPUT_TEXT_NON_PROPERTY_FIELDS` 缩为与契约零交集的 7 键（`type`/`id`/`className`/`style`/`themeCss`/`wrapperCustomStyle`/`onEvent`）。新增 `control`/`formitem`/`options` 专用契约引用面板替代 Control 的残缺 fallback；`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无对应手写事件项，伪类型无 generic 事件混入；Manager/buildPanelBody 双路径诊断均 `[]`，漂移守卫 0 错误 0 待核（found canonical 6，211/9/17）。Select/Checkboxes/Picker 等消费方按后续 CCP 状态保留，不提前标完成。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：全部切片遵循逐行为 RED→最小实现→GREEN；标准根 `pnpm test` **3362/3362** 通过（formula 185、core 1414、pro 22、editor 639、SDK 1102），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含共享样式扫描与漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **17/17**、0 pageerror，Amis 与 Vamis formitem/control/input-text 同路径截图已核对。',
    writeback: '**状态与证据回写（已验收）**：FormItem/Options/Control 共享契约、纯函数片段工厂、InputText 复用和 G4 门禁证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟及 `/tmp/vamis-g4-verify/`。G4 八项 Checklist 全勾，CCP-029/CCP-030/CCP-031 与 `unit:contract:formitem`/`unit:contract:options`/`unit:control` 全部完成，后续 B-* 批次按执行顺序推进。',
  },
  'P-ACT': {
    props: '**属性真实写回 / undo（已验证，勾选）**：`ACTION_PROPERTIES` 达 **48** 项（31 `auto` + 17 `custom`），覆盖 `TYPE_CATALOGS` 40 个种子属性中的 39 个（唯一排除 `link`，由 `url` 槽位 `actionType=url/link` 条件显示与 `actionJumpUrl` 的 `rec.link` 回退共同覆盖）及 9 个非种子真实运行时字段（`iconOnly`/`tooltipRootClose`/`vendor`/`popOverContainerSelector`/`reload`/`tooltipTrigger`/`args`/`messages`/`onClick`）。新 auto 字段统一按通用适配器进「其他属性」、契约顺序稳定且不重复、无动态默认值写入，空串/`false`/`0`/未知值保真（`primary` 仅在 `level` 缺省时回退，`iconOnly` 动态推导不写死）；13 个新增 `custom` 复合/联合字段（`body`/`feedback`/`dialog`/`drawer`/`toast`/`required`/`nextCondition`/`close`/`tooltipTrigger`/`reload`/`args`/`messages`/`onClick`）与 `badge` 均以 `contract-property-readonly` 只读展示 + 源码入口打开当前节点 YAML，绝不字符串化。真实 `VamisEditor` + `Action.vue` 代表组（`active`/`primary`/`activeClassName`、`countDown`/`countDownTpl`、`loading`/`loadingOn`/`iconOnly`、`blank`/`copyFormat`、`title` 及 `dialog`/`body`/`required`/`close`）实测写回、undo/redo 与 zh/en 标签（`action-remaining-auto-properties.test.ts`、`action-auto-fields-editor.test.ts`、`action-complex-remaining-properties.test.ts`）。',
    events: '**事件真实 payload（已有完整证据，勾选）**：`click`/`mouseenter`/`mouseleave` 已由 `action` 契约接管（`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无 action/button 手写清单，`submit`/`reset` 回退保留），插件/Manager 与无 Manager 路径不叠加兜底（`plugin-events.test.ts`、`event-contract-source.test.ts`）；真实 Button 交互派发 3 事件且 `context.nativeEvent` 字段与 `dataSchema` 一致（`packages/vamis-sdk/__tests__/button-events-contract-ui.test.ts`），B→A→B 中 `mouseenter` 真实触发一次（`contract-upgrade-roundtrip.test.ts` 与 `action-full-contract-roundtrip.test.ts`）。',
    styles: '**样式真实计算值（已验证，勾选）**：`className` 与 `iconClassName` 2 个样式区域与运行时 `useCustomStyle` 挂载一致，`iconSize` extra 仅在 `iconClassName` 一份；`Action.vue` 的 hover/active 权重补齐 Amis 对齐的 `:not(:disabled):not(.is-disabled)` 守卫（`action-style-states-css-editor.test.ts` RED→GREEN），`CssCodeEditor` Monaco 会话改写 `wrapperCustomStyle[root]` 与 `[i]` 保留其它 selector 块并 undo/redo 通过。真实 Chromium `getComputedStyle` 实测按钮 default `15px`/`rgb(20,30,40)`、hover `19px`/`rgb(200,40,50)`、active（`:hover:active`）`23px`/`rgb(10,160,70)`、移开恢复与图标 `:hover` `16px`，CSS 编辑器输入 `letter-spacing: 4px` 与 `font-style: italic` 真实改变画布计算值且 undo/redo 恢复、zh↔en 标签切换不改业务文案（`/tmp/vamis-pact-final-verify/report.json` 9/9、0 pageerror）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验证，勾选）**：48 项属性 labelKey、事件、样式组/iconSize 词包齐全且 `validateComponentContractLocales` 0 诊断。三处共享动作固定中文回退已收口：倒计时默认模板走组件运行时键 `Action.runtime.countDown`（zh `${timeLeft} 秒` / en `Wait for ${timeLeft}s`，保留 `${timeLeft}` 公式模板、作者 `countDownTpl` 原文优先、宿主 `extendLocale` 覆盖生效）；空 toast 兜底走 core `Toast.fallback`（zh `提示` / en `Notice`，`notifyToasts` 第 4 参可选 fallback/translate 保持旧调用兼容，`body`/`title`/`bodySchema`/`allowEmpty` 空 msg 语义不变）；ajax/download 失败兜底走 core `Action.requestFailed`（zh `请求失败` / en `Request failed`，经 `ctx.env.translate`，`api/action messages.failed` 与 `payload.msg` 优先、download 补齐 `action` 消息传递、`Error.message` 原文不变）。SDK `embed` `updateProps` 双语切换、独立 `VamisRoot`、双实例与 lazy 分块测试均过（`action-countdown-locale`/`action-toast-locale`/`action-request-failed-locale` 与 3 个 SDK i18n 测试文件）。',
    upgrade: '**A/B 或等效升级 + B→A→B 保真（已验证，勾选）**：既有复杂属性 A/B（B 专属 `shortcutHint`）与样式 A/B 已适配 48 属性 + 2 样式区域；`action-full-roundtrip-fixtures.ts` + `action-full-contract-roundtrip.test.ts` 用真 `Action.vue` 完成完整 Action 差量 A/B 与 B→A→B：B 仅改契约与词包多出 `betaActionHint` auto 字段与 `iconClassName` 样式区域，A 不含新增 31 项；B1→A 只改 `label` 后所有新增 auto/custom 字段（含 activeClassName 空串与 countDown 0/`close` 联合值/数组对象）与 `link`/`copy`/`target`、未知 `themeCss`/`wrapperCustomStyle`/`onEvent` 参数深等保真、undo/redo 精确恢复；重开 B 面板控件与 `iconClassName` 区域恢复，真实点击与 `mouseenter` toast 各触发一次且不改 Schema。',
    cleanup: '**旧清单删除（已核对，勾选）**：`buildButtonPanel` 属性页与外观页属性项全部为 `contract-property` 引用（15 个原位 ref），未迁入契约的 auto/custom 字段由通用 `composePropertyContractPanel` 自动收集进唯一 `other-properties` 组（无复制清单、无重复字段，真实漂移守卫 `component-contract-drift.mjs --check` 通过）；`actionType` 10 项手写 options、`levelContract` 派生等旧手写清单已删除，仅保留 `iconSize` extra 一份且 label/placeholder/options 走统一 key。`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无 action/button 手写事件清单；`typeProps`/`fieldsForType` 继续由 `legacyFieldsForPanel` 从同一 `buildPanelBody` 派生且键无重复（中文兼容快照口径按主规格保留），`submit`/`reset` 事件回退按规格保留。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3208/3208** 通过（formula 185、core 1385、pro 6、editor 586、SDK 1046）；editor 测试配置固定 maxWorkers 2 / timeout 30000 后标准命令无排除全过，typecheck 0、i18n guard、漂移守卫、contract:plan:check 与 git diff --check 全过。',
    writeback: '**状态与证据回写（已验收）**：48 属性及 owner 边界、运行时三文案、样式和完整 A/B 证据已回写规格、计划与 CONTEXT；#16/#18 同步为已完成，unit:action 已勾，八项 P-ACT Checklist 全部完成，下一阶段为 P-DIV。',
  },
  'P-DIV': {
    props: '**属性真实写回 / undo（已验证，勾选）**：`DIVIDER_PROPERTIES` 共 **7** 项（`lineStyle`/`direction`/`color`/`titleClassName`/`titlePosition` 为 `string/auto`，`rotate` 为 `number/auto`，`title` 为 `schema/custom`），完整覆盖 `TYPE_CATALOGS` 7 个种子属性；全部不设 `defaultValue`（`dividerLineStyle`/`dividerDirection`/`dividerTitlePosition` 等 core 动态回退不被面板预写，初始 `{type:"divider"}` 打开不产 `canUndo`）。`title` ref 配 `customField` `input-text`：字符串与模板原文编辑、数字 title 输入经 pipeOut 保持 number（如 2026→2027）不把字符串标题转数字，对象/数组 SchemaNode（及 false）落 `contract-property-readonly` 只读卡 + 真实源码入口 YAML 保留对象结构不字符串化。未显式放置的 `rotate`/`titleClassName` 由自动收集进唯一 `other-properties` 组一次出现；`titlePosition` 保留原 `direction === "vertical"` `hiddenOn`。真实 `VamisEditor`+`Divider.vue` 与 Chromium 实测各属性写回→画布 `data-*`/inline style/span DOM/style→精确 undo/redo（`divider-full-editor.test.ts`、`divider-title-custom-field.test.ts`）。',
    events: '**事件真实 payload（已验证，勾选）**：Divider 渲染器（Amis `Divider.tsx` 同样无专有 dispatchEvent，Amis `DividerPlugin` 未声明专有事件）无专有事件，但 Vamis `SchemaRenderer.vue` 外层节点对 `click`/`mouseenter`/`mouseleave` 三个宿主事件真实派发 `onEvent`（`divider` 不在 SELF_CLICK/SELF_POINTER 豁免集），`rendererApi.dispatch` 构造 `event.context.nativeEvent.{type,target.className}` 与 `event.type` 可经公式读取。三者以 `DIVIDER_EVENT`/`DIVIDER_EVENTS` 稳定 key 与真实 `dataSchema`（`context.nativeEvent`，zh/en 标题本地化）入契约；`resolveEditorEvents` 泛化为「请求键等于 canonical 自身或既有 button/action」才走 found 契约事件数组，divider 来源从 `generic` 变为 `contract`，`eventsForType`/`Manager.getPluginEvents` 菜单项恰好 3 个无重复，`submit`/`reset` 仍保留原 legacy/generic 回退，宿主显式 `events`/`[]` 覆盖优先。真实 `VamisEditor` 画布与 Chromium 真实鼠标移入/移出/点击逐一触发一次且仅一次动作，payload `${event.type}` 与 `${event.context.nativeEvent.type}` 一致，切语言后 `eventName` 与业务 `onEvent` 不变，未知 `bizCustomDividerEvt` 保留（`divider-events-contract.test.ts`、`divider-events-runtime.test.ts` 与 Chromium `/tmp/vamis-pdiv-verify/report.json`）。',
    styles: '**样式真实计算值（已验证，勾选）**：`DIVIDER_STYLES` 只声明运行时 `useCustomStyle` `classNames` 中真实挂载的 2 个 key：`titleWrapperControlClassName`（`states: ["default"]`、`capabilities: ["border"]`）与 `titleControlClassName`（`states: ["default"]`、`capabilities: ["font","background"]`）。`titleWrapperControlClassName` 在运行时数组里以 `::before`/`::after` 两条 default 权重出现，契约只声明一次、`contract-style` 一份，Chromium `getComputedStyle(el,"::before")` 与 `"::after"` 同时命中 4px（面板真实 border 控件写回 `border:default` 对象后 undo/redo 恢复 1px/4px）及纯预览 3px dashed `rgb(10,20,30)`。`titleControlClassName` 只声明 `default`：运行时 `weights` 仅给 default `important:true`，hover/active 权重缺省无 `!important` 会被 default `!important` 字号覆盖，故不伪造 hover 状态；`font`/`background` default 经真实 ThemeFont/ThemeColor 控件改写 computed `font-size` 24px 与背景色并 undo/redo 恢复，纯预览 19px/`rgb(200,30,40)`/背景 `rgb(250,240,200)` 实证。`selectors` 不声明：`useCustomStyleEffect` 虽注入 `wrapperCustomStyle` CSS，但 Divider.vue 仅解构 `themeClass`、未把 `wrapperClass` 挂到任何 DOM，实测 `wrapperCustomStyle-{id}` 类名不存在且预设 root outline 5px 不生效。无手写 `themeCss.title*` 或 `wrapperCustomStyle[...]` 重复清单，契约引用消费且无诊断（`divider-panel-contract.test.ts`、Chromium 14/14）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验证，勾选）**：`Divider.locale.ts` 原始 zh-CN/en-US 词包键集合完全一致、非空，`validateComponentContractLocales(DIVIDER_CONTRACT, DIVIDER_EVENT_LOCALES)` 0 诊断，覆盖 7 属性 label、7 枚举 option、2 样式区域 label、3 事件 label/description 与 dataSchema `context`/`nativeEvent` title。纯 `@maxid-open/vamis/contracts` 入口导入不注册词包（`makeTranslator` 仍返回原 key），由 editor `resolveEditorProperties`/`resolveEditorStyles`/`resolveEditorEvents` 经 `registerComponentContractLocales` 注册元数据词包。同一已挂载 `VamisEditor` zh→en→zh 切换属性 label、select 选项 label、事件菜单 label（`eventName` 仍为 click/mouseenter/mouseleave）与样式组 title/状态/能力 label，业务 `title`/`color`/`onEvent`/undo 栈不变；宿主 `vamisEnv.translate` 对 `Divider.property.color` 覆盖优先生效。Divider 运行时内置文案源码审计为**无**（`Divider.vue`/`divider.ts` 不渲染固定提示文案），故不造 runtime key、不改 `Divider.vue` setup、无需 `registerComponentRuntimeLocales`。',
    upgrade: '**A/B 或等效升级 + B→A→B 保真（已验证，勾选）**：`divider-roundtrip-fixtures.ts` + `divider-roundtrip.test.ts` 使用同一 `VamisEditor` 生产代码、同一 `buildDividerPanel` 布局与内置 Palette 插件（不给宿主插件塞 B 清单），以 `vi.resetModules`+`vi.doMock` 仅切换 `@maxid-open/vamis/contracts` 查询结果：A 契约只有 5 个布局 ref 属性（`lineStyle`/`direction`/`color`/`title`/`titlePosition`）、仅 `titleControlClassName` 1 样式区域，B 为完整 `DIVIDER_CONTRACT`（多出自动收集的 `rotate`/`titleClassName` 真实属性与 `titleWrapperControlClassName` 真实样式区域）与对应词包。B1 中 A 没有的 `rotate`/`titleClassName` 控件与 `titleWrapperControlClassName` 基础组自动出现一次且零诊断，`rotate` 真实改为 30 生效；降级 A 重开面板这 3 项自动消失，A 中只改 `title` 后全部 B 字段（rotate 30、titleClassName）、`color`、未知字段 `unknownCustomField`、未知 `themeCss` key/区域、`wrapperCustomStyle` 与未知 `onEvent.bizCustomEvent` 及 `mouseenter` 动作 args 全部深等保真，A undo/redo 精确往返；重开 B 控件与样式区域恢复显示原值，真实 click/mouseenter 各触发一次且不改 Schema。',
    cleanup: '**旧清单删除（已核对，勾选）**：`buildDividerPanel` 已删除手写 `text("title")`、`lineStyle`/`direction`/`titlePosition` 三组手写 `sel` 与 options 数组、手写 `color` 文本字段及 `分割线颜色` 内的重复输入，替换为 5 个 `contract-property` 显式引用（`title` 带 `customField` input-text、`titlePosition` 保留 `hiddenOn` 条件，`rotate`/`titleClassName` 自动收集不重复）与 2 个 `contract-style` 引用；外观保留非 `themeCss` 冲突的 `formItemAppearance()` 通用 `className`/`style.*` 控件。`TYPE_EVENTS`、`BUILTIN_PLUGIN_EVENTS` 与 `builtins.ts` 均无 divider 手写事件清单，事件由契约接管后 generic 不再重复混入；`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复，真实漂移守卫 `evaluateContractDrift` 对 divider 0 错误 0 待核。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：P-DIV 全部切片遵循 RED→预期失败→最小实现→GREEN；标准根 `pnpm test` **3264/3264** 通过（formula 185、core 1407、pro 6、editor 603、SDK 1063），editor 无排除标准配置（maxWorkers 2 / timeout 30000）**117 文件 / 603 测试全过**，`pnpm typecheck` **0**、`node scripts/editor-i18n-guard.mjs`（中文计数 2278→2246，0 新增/超基线文件）与 i18n guard 测试、`version:check`/`gen-renderer-defs --check`、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；真实 Chromium `getComputedStyle`/面板控件/事件/切语言矩阵 **14/14**（`/tmp/vamis-pdiv-verify/report.json`，0 pageerror），Amis 8888 与 Vamis 5173 文档截图已核对。',
    writeback: '**状态与证据回写（已验收）**：字段、样式、事件、非契约 owner、运行时无内置文案审计、RED→GREEN、根门禁与 Chromium 报告已回写主规格 §13、本计划与 CONTEXT；§7.3 已记录实际 AI 分钟和证据路径，P-DIV 八项 Checklist 全部勾选，§6 `CCP-004` 为 `已完成`，`unit:divider` 已勾，下一阶段为 P-IT。',
  },
  'P-IT': {
    props: `**属性真实写回 / undo（已验证，勾选）**：canonical \`input-text\` \`INPUT_TEXT_PROPERTIES\` 共 **30 项**（26 \`auto\` + 4 \`custom\`：\`addOn\` \`schema/custom\`+customField 文本编辑且对象回落只读、\`options\`/\`transform\`/\`loadingConfig\` 只读卡+源码入口不字符串化），覆盖全部 **26** 个 \`TYPE_CATALOGS\` 种子键并新增真实运行时字段 \`value\`/\`readOnly\`/\`revealPassword\`/\`loadingConfig\`；仅 4 个动态默认 true 布尔开关设 \`defaultValue: true\` 面板提示（实测不落 Schema、显式 \`false\` 不覆盖），\`revealPassword\` 经 \`types:[input-password]\` 限定密码场景。真实 \`VamisEditor\` 控件写回 placeholder/maxLength(0)/clearable/readOnly/revealPassword/suffix(空串) 驱动画布 DOM 并 undo/redo 精确恢复，\`prefix:null\`、未知 \`borderMode\` 枚举、\`options\`/\`transform\`/\`addOn\` 对象均深等保真（\`input-text-editor-writeback.test.ts\`、\`input-text-panel-contract.test.ts\`）。`,
    events: `**事件真实 payload（已验证，勾选）**：契约 \`INPUT_TEXT_EVENTS\` 8 项按场景选择（纯函数 \`selectContractEvents\`）：\`input-text\` 基础 \`change/focus/blur/clear\`（不含 review/encrypt），\`input-password\` 基础多出 \`review/encrypt\`；\`click\` 仅 suggest 模式、\`enter\` 仅 suggest 且 \`creatable !== false\` 出现（无 suggest 回车实测 0 派发）。已删除 \`INPUT_TEXT_EVENTS\` 及 \`TYPE_EVENTS['input-text']\`/\`BUILTIN_PLUGIN_EVENTS['input-text']\`/\`KNOWN_EVENT_EXTRAS\` 挂载；\`resolveEditorEvents\` 支持 \`scenarioTypes\`（\`input-password\`）继承与 canonical 宿主事件继承、宿主显式 \`events\`/\`pluginEvents\`（含 \`[]\`）最高优先；\`input-email\`/\`input-url\` 等其它 alias 保持 generic 回退不污染，\`submit\`/\`reset\` 回退保留。真实 Vue/Chromium 实测各事件触发一次且 payload \`event.data.value\`/\`event.data[name]\`/带 native 事件的 \`event.context.nativeEvent\` 与 \`dataSchema\`（\`data\`、\`data.value\`、\`context.nativeEvent(.type)\`）一致（\`input-text-events-contract.test.ts\`、\`input-text-events-runtime.test.ts\`、Chromium \`/tmp/vamis-pit-verify/report.json\`）。`,
    styles: `**样式真实计算值（已验证，勾选）**：\`INPUT_TEXT_STYLES\` 仅 3 个真实挂载区域 \`inputControlClassName\`/\`labelClassName\`/\`addOnClassName\`，\`selectors\` 共 4 个真实可达目标（\`root\`→\`.vamis-text-control\` 因 \`inputWrapperClass\` 已挂载而真实生效、\`.vamis-text-control__native\`、\`.vamis-form-item__label\`、\`.vamis-text-control__addon\`）。真实 Chromium \`getComputedStyle\` 验证：inputControl default/hover/focused/disabled 字号 15/19/23/25px（\`active\` 因 mousedown 聚焦被后序 focused 权重覆盖故不声明）、label default/hover/active/disabled 13/17/20/28px（\`focused\` 权重 \`:focus-within\` 在 label 上聚焦输入框实测仍 13px 故不声明）、addOn 五态 14/18/22/26/30px；状态选择器选项数恰为 4/4/5；4 个 \`wrapperCustomStyle\` 选择器经真实 CSS 编辑器 fallback 输入分别写出 letter-spacing 4/3/2/5px 到各自目标且 4 步 undo/redo 精确恢复，预设 \`wrapperCustomStyle\` 静态计算值同验通过（\`/tmp/vamis-pit-verify/report.json\`）。`,
    i18n: `**zh-CN / en-US 与宿主覆盖（已验证，勾选）**：\`INPUT_TEXT_EVENT_LOCALES\` 两语言各 **70** 键键集完全一致、非空、插值一致并过 \`validateComponentContractLocales\`（含 **8** 个 \`InputText.runtime.*\` 运行时键）；元数据词包只在 editor 解析时注册，\`InputText.vue\` 模块级 \`registerComponentRuntimeLocales\` 自注册运行时词包且纯 \`contracts\` 入口零注册副作用。运行时 8 处固定文案（chip 移除/clear 清除/密码显示隐藏 aria、新增前缀、加载中、source/autoComplete 非 Error 失败兜底）接入 \`translateComponentRuntime\`，\`Error.message\` 原文不翻译；SDK 同实例 \`updateProps\` zh→en→zh 与双实例隔离通过。真实 \`VamisEditor\` 同实例切 \`vamisEnv.locale\` 字段/placeholder 提示/边框 options/样式组/事件菜单双语切换而 Schema、onEvent 键、undo 栈不变，宿主 \`vamisEnv.translate\` 与 \`extendLocale\`/env.translate 覆盖优先（\`input-text-locale-pure.test.ts\`、\`input-text-i18n-editor.test.ts\`、SDK \`input-text-runtime-locale.test.ts\`）。i18n guard 基线上限由 2278 下调至 **2205**（仅减不增，\`event-actions.ts\` 234→224、\`panel-metadata.ts\` 897→834）。`,
    upgrade: `**A/B 或等效升级 + B→A→B 保真（已验证，勾选）**：\`input-text-roundtrip-fixtures.ts\`/\`input-text-roundtrip.test.ts\` 用同一 editor 生产代码、布局与 Palette 插件（无宿主伪造清单、三代 \`vi.resetModules\` 真实 \`VamisEditor\`+真 \`InputText.vue\`）：A 契约少 2 个真实自动收集类名字段（\`inputControlClassName\`/\`nativeInputClassName\`）与 2 个样式区域（\`labelClassName\`/\`addOnClassName\`），B 仅契约+词包即自动出现这 2 字段与 2 样式区域（\`other-properties\` 顺序确定、3 区域各 1 次）并真实写回画布 class。B→A 面板项消失但 Schema 原值不动，A 只改 \`placeholder\` 后所有新增字段、未知 \`themeCss\` 区域与内部键、\`wrapperCustomStyle\` 未知选择器、未知字段与 \`onEvent.bizCustomInputEvt\` 深等保真，A undo/redo 精确恢复；重开 B 面板/样式/画布 class 恢复且画布 focus 真实触发一次 onEvent。`,
    cleanup: `**旧清单删除（含 CC-06 第 1 步，已核对勾选）**：已删除 \`event-actions.ts\` 的 \`INPUT_TEXT_EVENTS\`、\`TYPE_EVENTS['input-text']\`、\`BUILTIN_PLUGIN_EVENTS['input-text']\` 及 \`KNOWN_EVENT_EXTRAS\` 中的 INPUT_TEXT 展开，内建 \`input-text\`/\`input-password\` 插件不再挂手写 \`events\`，事件由契约统一接管且 \`review\`/\`encrypt\` 不进入普通 \`input-text\` 菜单、不经 \`EVENT_LOOKUP\` 复活中文旧标签；\`submit\`/\`reset\` 回退与非契约 alias 的 generic 回退保持原基线。\`inputTextPanel\`/\`inputTextAppearance\` 手写属性、options、\`themeCss.inputControlClassName/labelClassName/addOnClassName\` 和旧 5 项 \`singleCssGroup\` 已删并改为契约引用/自动收集，保留 FormItem G4 基本/校验/状态组与 \`size\`/\`labelAlign\`/\`labelWidth\`/\`descriptionClassName\` 非契约槽位；\`buildPanelBody\` 与 Manager 双路径属性/样式/事件诊断均 0，真实漂移守卫 0 错误 0 待核（\`input-text-panel-contract.test.ts\`，G4 共享需求已记录在 \`INPUT_TEXT_NON_PROPERTY_FIELDS\` 与主规格）。`,
    gates: `**根 test / typecheck / 计划校验（已验收）**：全部切片遵循 RED→预期失败→最小实现→GREEN；标准根 \`pnpm test\` **3311/3311** 通过（formula 185、core 1414、pro 14、editor 621、SDK 1077），\`pnpm typecheck\` **0**，\`pnpm contract:plan:check\`（含场景漂移守卫）、i18n guard 与 \`git diff --check\` 通过；因修改 contracts 入口，\`pnpm build\`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium 属性/事件/样式/i18n 矩阵 **20/20**、0 pageerror，Amis 与 Vamis input-text/input-password 同路径截图已核对。`,
    writeback: `**状态与证据回写（已验收）**：30 属性、8 事件、3 样式区域、场景继承与 G4 owner 需求已回写主规格、执行计划和 CONTEXT；§7.3 已记录实际 AI 分钟与 \`/tmp/vamis-pit-verify/\` 证据，P-IT 八项 Checklist 全勾，CCP-084/CCP-067 同步为已完成，\`unit:input-text\` 已勾，下一阶段为 G4。`,
  },
  'B-FormCore': {
    props: "**属性真实写回 / undo（lane 已验证，勾选）**：3 个独立 canonical 共 **91** 个契约属性（**69 auto + 22 custom**，`edit` 无 readonly 项，复杂 custom 字段经 ref 无 customField 或当前值不可表示时渲染只读卡不字符串化）：`form` 62（48 auto + 14 custom）、`fieldset` 15（11 auto + 4 custom）、`group` 14（10 auto + 4 custom，其中 label/description/mode/labelAlign/labelWidth/labelOverflow/labelClassName/inputClassName 复用 G4 FormItem 片段过滤子集、labelRemark/remark 复用 remark customField，不写第二份清单）。仅无条件 `!== false` 布尔（`inheritData`/`canAccessSuperData`/`closeDialogOnSubmit`/`wrapWithPanel`/`clearPersistDataAfterSubmit`/`initFetch` 与 FieldSet `showArrow`）设 `defaultValue: true` 面板提示且实测不落 Schema/undo；动态默认（`title`/`submitText`/`mode`/`checkInterval`/`initCheckInterval`/`persistData`/`direction`/`gap`/`titlePosition`）不写死。4 个 Form API 字段保留 `api-config-control` customField，仅 `rules`/`persistDataKeys` 各保留 1 个 JSON 编辑器（平台新增 `json` customField 支持，经 `convertPanelWriteValue` 解析回数组/对象，非法 JSON 不写 Schema）；`persistData` 保留 `persistDataPipeIn`/`persistDataPipeOut`（平台新增 ref pipeIn/pipeOut 透传，组合期不预执行，实测各执行 1 次，`false` 删除键、`undo` 精确恢复原 key 字符串）；`labelOverflow` 保留 `pipeIn` 与 `button-group-select`/`size:xs`；`labelWidth`/`title`/`collapseTitle` 用 `input-text` customField（`accepts:[false]` 或数字保型 pipeOut）。显式 `false`/`0`/`\"\"`/`null`（如 `submitText: ''`、`title: false`、`label: false`、`labelWidth: 120`）与未知枚举（`direction: 'brand-legacy-dir'`）实测保真。真实 `VamisEditor` 与 Chromium 写回驱动画布类/DOM/列宽比并精确 undo/redo；宿主显式 `properties`/`events`/`styles`（含 `[]`）接管优先（`formcore-host-override.test.ts`）。留作自动收集的 `trackExpression`（form）、`headingClassName`（fieldset）、`labelClassName`（group）均恰生成 1 份且双路径诊断 0。",
    events: "**事件真实 payload（lane 已验证，勾选；CC-06 第 2 步完成）**：契约事件来源全部为 `contract`，Manager 与无 Manager 菜单及 `eventsForType` 均恰好 1 份且无重复：`form` **14**（11 专有 `inited/change/formItemValidateSucc/formItemValidateError/validateSucc/validateError/submit/submitSucc/submitFail/initApiFinished/asyncApiFinished` + 3 真实宿主鼠标 `click/mouseenter/mouseleave`，`form` 不在 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES` 且 SFC 不自派鼠标事件；catalog 旧名 `validateFail` 未迁移且菜单 0 出现）、`fieldset` **3** 与 `group` **3**（仅真实宿主鼠标事件；FieldSet 折叠只改本地 ref 不派 change/expand/collapse，`fieldSet` 小写后命中 canonical 亦解析为 `contract` 3 事件）。每个专有事件与宿主事件均在真实 SDK `embed`（happy-dom 与 Chromium）至少真实触发一次并核对次数、`event.data`、`context`、`prevented` 与双语 `dataSchema` 一致：form 专有 `event.data` 为 `{...store.data, ...extra}`（公式上下文走 `eventEvalData` 合入 `props.data`，`__rendererData` 取 `form.getData()` 不含 `result` extra），不伪造统一空 `data`/`nativeEvent`；`formItemValidate*` 带 `__formName/__formValue/__errors`（`__formValue` 混型不钉 `type`），`submitSucc` 带 `result`，`submitFail` 带 `buildSubmitFailExtra` 的 `error/result/responseData/responseStatus/responseMsg/errorInfo`（HTTP 失败 status=500、网络异常回退 -1 与 `{}`），`initApiFinished` 的 `__trigger` 为不可枚举 `init/reload`（`Object.keys` 不含但属性/`${event.data.__trigger}` 公式路径可读）；初始 `initApi` 完成先派 `initApiFinished` 再派 `inited`，无 initApi 时 `inited` extra 为 `{error:false}`，reload 不重复 `inited`。`prevented` 按运行时事实锁定：`submitSucc` prevented 仅抑制成功 toast 不回滚已合并数据/后续轮询清理，`submit` prevented 被运行时忽略（不阻止 submitSucc 与成功 toast），`submitFail`/`validate*`/`initApiFinished`/`asyncApiFinished` 运行时均不读 prevented；`asyncApiFinished` 仅提交 `asyncApi` 实际轮询结束时派（`initAsyncApi` 不派），提交成功顺序实测 `validateSucc → submit → submitSucc → asyncApiFinished → 成功 toast`；无 api/target 分支只派 `submit` 不派 `submitSucc`，参数校验或 `validateApi` 失败不派 `submit`/`submitFail`（`validateApi` 失败前已过 `validateSucc`）。已删除 `FORM_EVENTS`、`TYPE_EVENTS.form`、`BUILTIN_PLUGIN_EVENTS.form` 与 `KNOWN_EVENT_EXTRAS` 的 form 展开，内建 form 插件 `.events` 为 undefined；`EVENT_LOOKUP` 不复活已删 form 中文标签（未迁 page 自有 `inited` 标签仍归 page 原 legacy），`crud`/`page`/`submit` legacy 回退未动；宿主 `pluginEvents` 含 `[]` 优先（`form-events-contract-runtime.test.ts`、`form-legacy-cleanup.test.ts`、`fieldset-editor.test.ts`、`group-editor.test.ts`）。",
    styles: "**样式真实计算值（lane 已验证，勾选）**：`form` **8** 个 `FORM_CUSTOM_STYLE_CLASSES` 区域全部入 `FORM_STYLES`（`panelClassName`/`formControlClassName`/`headerControlClassName`/`headerTitleControlClassName`/`bodyControlClassName`/`actionsControlClassName`/`itemClassName`/`itemLabelClassName`），`fieldset`/`group` SFC 无 `useCustomStyle` 显式 `styles: []`（外观面板 `theme-base-fields` 实测 0 个）。weights 与源码逐项核对：`panelClassName` 与 header/title/body/actions 为 `defaultImportant:true`，`formControlClassName` 与 `itemClassName`/`itemLabelClassName` 为 `defaultImportant:false`；`itemClassName`/`itemLabelClassName` 的 themeClass 挂在 form 根、靠 `weights.inner` `.vamis-form-item` / `.vamis-form-item__label` 命中内部 DOM（已在 DOM 类落点断言验证，不把它当成 `.vamis-form-item` 上的类）。Chromium 真实外观面板对 8 区域逐一打开 `ThemeColorControl` 自定义 hex 写入 `themeCss.<cn>.background:default`（8 个不同 hex）并 `getComputedStyle` 命中对应真实 DOM（`rgb(26,43,1..8)`），逐一 undo 背景复原且类 token/规则移除、redo 恢复，全部撤销后原未知 `themeCss.keepFormTheme` 保留。`wrapperCustomStyle` 只生成 7 个真实唯一 selector 字段（`root` isRoot 仅 1 次在 `panelClassName`，其余 6 个为真实后代选择器，避免 `wrapperCustomStyle[root]` 重复字段）：`wrapperCustomStyle[root]` 用真实 CSS 编辑器输入 `letter-spacing: 5px;` 计算生效并撤销清理（保留未知 `.keep-form-wrap`），全部 7 个 selector 在运行时实测 5px–11px 命中目标 DOM；`wrapWithPanel:false` 时 wrapper class 移到 form 根并实测 13px 生效。8 区域 `hover`（`#20c864` → `rgb(32,200,100)`）与 `active (:hover:active)`（`#c81e8c` → `rgb(200,30,140)`）均用真实 `page.mouse.move`/`down` 全部计算生效；`focused (:focus-within)`（`#3050e0` → `rgb(48,80,224)`）实测 6 个有真实可聚焦场景的区域生效（聚焦 body 输入框命中 panel/formControl/body/item/itemLabel，聚焦 actions 提交按钮命中 `actionsControlClassName`），而 `headerControlClassName`/`headerTitleControlClassName` 因标题区无可聚焦子节点不匹配 `:focus-within`，契约 `states` 已据此只声明 `default/hover/active`（不含虚报 `focused`；全部 8 区域运行时也不挂 `.is-disabled` 故不含 `disabled`）。卸载后 `amis-bfcStyleForm` 与 `amis-wrapperCustomStyle-bfcStyleForm` `<style>` 标签及类全部清理（`/tmp/vamis-bformcore-verify/report.json` 32/32）。",
    i18n: "**zh-CN / en-US 与宿主覆盖（lane 已验证，勾选）**：`FORM_LOCALES`（139 键/语言，含 `FORM_RUNTIME_LOCALES` 合并）、`FIELD_SET_LOCALES`（86 键，含复用 G4 FormItem 词包与 hostPair）、`GROUP_LOCALES`（79 键）zh/en 键集合与键序完全一致、插值参数一致并全过 `validateComponentContractLocales`；三包自身前缀键（`Form.`/`FieldSet.`/`Group.`）两两零交集，`NON_PROPERTY` 与 `properties` 零交集；纯导入 `contracts` 零 locale 注册副作用（`b-formcore-pure-locales.test.ts`）。Form 运行时两处硬编码中文（`runValidateApi` 兜底 `表单项「${name}」校验失败` 与 `rules` 缺省 `message` 时 `'表单校验失败'`）收敛到 `FORM_RUNTIME_LOCALES`（`Form.runtime.validateApiFailed` 带 `{{name}}` 插值、`Form.runtime.ruleFailed`），另将 Form 内 `apiMessage` 硬编码 `'请求失败'` 回退的 3 处调用改为 `resolveActionMessage` 保留 `api.messages.failed`/服务端 `msg` 并回退 core 单源 `fetchFailed`/`Form.saveFailed`；core `Form.submit`/`submitting`/`title`/`validateFailed`/`saveFailed`/`fetchFailed`/`submitWithoutApi`/`promptPageLeave` 保持 core 词包单源不重复打包。同实例 zh→en 切换后 `validateApi`/`rules` 兜底双语更新，宿主 `translate` prop 优先，宿主 `extendLocale` 覆盖优先且新实例重复注册 `FORM_RUNTIME_LOCALES` 不复活覆盖（WeakMap 去重）；业务 `messages`/`submitText`/`title`/`label`/字段 label、服务端 `msg`/`errors` 与 `Error.message`、D8 诊断不盲译（均已断言）。FieldSet/Group SFC 无固定内置文案（标题/描述均为业务 Schema），未伪造运行时提示键；面板字段/选项/事件/样式标签同实例切语言在 happy-dom 与 Chromium 通过且 Schema/事件名/选择器/撤销栈不变。editor i18n 中文上限只降不升：`panel-metadata.ts` 725→680、`event-actions.ts` 224→202。",
    upgrade: "**A/B 或等效升级 + B→A→B 保真（lane 已验证，勾选）**：3 个单元均用同一套生产 `VamisEditor`/真实 SFC 与布局/宿主配置经共享三代夹具（仅按 A/B 过滤目标 canonical 契约槽位）验证：Form B-only 自动收集属性 `trackExpression`（自动属性位，不进手写 ref 以避免 A 缺 ref 诊断）、`mode.row` 枚举差量、`mouseenter` 事件与自动收集样式区域 `itemLabelClassName` 在 B1/B2 出现且驱动真实效果、A 均不出现；A 只经真实输入框改 `title` 一个字段（含 undo/redo 精确）后 `body/actions/api(对象与 mock initApi)/rules(数组对象)/messages/onValidate(函数字符串)/data`、未知字段与 `themeCss`/`wrapperCustomStyle`/含未知键的 `onEvent` 深度保真（经 `cleanNodeSourceValue` 去内部 `$$id`），重开 B2 后 62 属性/8 样式/14 事件恢复且画布触发一次 `mouseenter` toast（`BF01-MENTER|mouseenter`）匹配 payload。FieldSet（B-only `headingClassName`、`titlePosition.bottom`、`mouseenter`，A 改 `title`，保真 `body/expandIcon/collapseTitle`）与 Group（B-only `labelClassName`、`gap.normal`、`mouseenter`，A 改 `label`，保真 `body[i].columnRatio`）同路径通过，且另加真实编辑器属性写回、Manager `pluginEvents`/`[]` 与宿主插件 `properties/events/styles`（含 `[]`）覆盖路径（`form-roundtrip.test.ts`、`fieldset-roundtrip.test.ts`、`group-roundtrip.test.ts`、`formcore-host-override.test.ts`）。",
    cleanup: "**旧清单删除（含 CC-06 第 2 步，lane 已验证勾选）**：已删除 `event-actions.ts` 的 `FORM_EVENTS` 常量、`TYPE_EVENTS.form`、`BUILTIN_PLUGIN_EVENTS.form` 与 `KNOWN_EVENT_EXTRAS` 中 form 展开，内建 form 插件不再挂手写 `.events`；`fieldSet` alias 与 `submit`/`reset`/`crud`/`page` 回退未误删。`panel-metadata.ts` 重写 `formPanelBodyBase`：4 个 API 手写调用改为 4 个 `contract-property` ref + `api-config-control` customField（每字段仍恰 1 个），删除其余手写 `text`/`sw`/`swDefaultOn`/`json`/`num`/`sel` 属性与 `mode`/`labelAlign`/`labelOverflow` options、手写 `themeBaseGroup` 组与内嵌 extra font/padding 字段、表单项样式手写 `labelAlign/labelWidth` select/options 与手写 `themeFontField`/`themePaddingField`、独立 `customCssGroup(cssCodeField('wrapperCustomStyle'))` 以及 `CSS 类名` 中 6 个手写 `text`；替换为 61 个属性 ref（`trackExpression` 自动收集）与 7 个 `contract-style` ref（`itemLabelClassName` 样式自动收集）+ 通用 `className` 槽位，外观按 STRUCTURED_APPEARANCE_TYPES 不挂外层 `style.*` 组。`fieldset`（先实测预迁移 Manager 裸 `className`+状态回退）与 `group`（先实测 `FallbackMetadataPlugin` 动态标量键回退并留 `pre-non-dedicated-fallback.json`）新建专用契约 builder（`PANEL_BUILDERS.fieldset`/`group`，`PANEL_ALIASES.fieldSet='fieldset'`），不写伪 `themeCss`/`wrapperCustomStyle` 字段；`fieldset` 加入 `DISABLED_PANEL_TYPES` 提供真实消费的 `disabled` 开关。`buildPanelBody` 与真实 `EditorManager.buildPanels()` 双路径诊断全 0，`pnpm contract:plan` + `plan:check`（含漂移守卫 found canonical 32、运行时挂载待核 0）通过；既有 6 个测试文件的 8 处旧断言（form absent、11 旧事件列表与中文标签、3 个 mode 选项缺 row、外观组含其他属性、外层 style.background 旧期望、form 插件挂手写 events、旧 Form 内容区无状态控件）均先留 RED 日志（`/tmp/vamis-bformcore-verify/rounds/form-old-baseline-red.log`）再按需求变化最小更新，其余旧断言全保留。",
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3818/3818** 通过（formula 185、core 1489、pro 102、editor 792、SDK 1250），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **32/32**、0 pageerror，Form 8 区域计算值与双站截图均已核对，反向变异 RED/GREEN 证据完整。',
    writeback: '**状态与证据回写（已验收）**：Form/FieldSet/Group 的 91 属性、20 事件、8 样式区域、CC-06 第 2 步、运行时 i18n 和 A/B 证据已回写主规格、计划、CONTEXT 与 lessons；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bformcore-verify/`。B-FormCore 八项 Checklist、三行 CCP 与三个最终单元全部完成，下一阶段为 B-FormB1。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **4115/4115** 通过（formula 185、core 1518、pro 149、editor 921、SDK 1342），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **49/49**、0 pageerror，41 个契约事件全触发、9 组 A/B 保真、双站及编辑器截图均已核对。',
    writeback: '**状态与证据回写（已验收）**：8 个 Options 基础选择器的 475 属性、41 事件、4 样式区域、运行时 i18n、专用面板和 A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bopt1-verify/`。B-Opt1 八项 Checklist、八行 CCP 与八个最终单元全部完成，累计 58/148 个实施单元、60/155 个 CCP 行，下一阶段为 B-Opt2。',
  },
  'B-FormB2': {
    props: "**属性真实写回 / undo（lane 已验证勾选）**：10 个独立 canonical 共 **432** 属性（**325 auto + 107 custom**，`edit:'readonly'` 声明 0 项；复杂 custom 无 customField 时渲染只读源码卡「打开源码」，不字符串化）：`formula` 11（10+1，5 个 G4 字段子集 name/disabled/disabledOn/visible/visibleOn + id/formula/value/condition/initSet/autoSet 6 自有，无 FormItem label/placeholder/description 外壳属性）、`input-array` 54（40+14，G4 36 + 18 自有，flat/multiple/multiLine 被 inputArrayComboSchema 强制覆盖入 NON_PROPERTY）、`input-group` 38（26+12，G4 去 placeholder 35 + body/controls/validationConfig 3 自有）、`input-repeat` 39（29+10，G4 36 + value/options/resetValue 3 自有）、`input-rating` 48（36+12，G4 去 placeholder 35 + 13 自有，已重写手写 buildInputRatingPanel）、`input-range` 54（39+15，G4 去 placeholder 35 + 19 自有）、`input-verification-code` 41（31+10，G4 去 placeholder 35 + 6 自有）、`input-signature` 48（39+9，G4 去 placeholder 35 + 13 自有）、`input-sub-form` 53（41+12，G4 36 + 17 自有）、`input-formula` 46（34+12，G4 36 + value/evalMode/mixedMode/inputMode/allowInput/variables/functions/btnLabel/title/level 10 自有，与 formula 契约零共享对象互不合并）。全部 FormItem 外壳组件复用 `createFormItemProperties` 子集与共享 `formItem*ContractRefs` 面板辅助函数，不复制第二份 name/label/remark/校验清单；专有属性 labelKey 全为各自组件前缀（不用 `Options.*`/`FormItem.*` 冒充 owner），`NON_PROPERTY` 与属性名零交集（`b-formb2-pure-locales.test.ts`）。`formula`/`condition`/`value`/`separator`/`items`/`scaffold`/`form`/`variables`/`functions`/`marks`/`texts`/`colors` 等公式与复杂 Schema/数组/对象原文或原结构保真：公式 customField `input-text` 带 `trimContents:false` + `__editorKeepEmptyString:true` 实测保留首尾空格与 `''`，数组/对象配置走只读卡（68 个 readonly 面板节点）不写字符串。整数字段 `editorPrecision:0`（minLength/maxLength/count/length/width/height）面板输入显示纯整数不补 10 位小数；评分 `value` 改 custom 自然小数输入后 `2` 显示 `'2'`（修掉 auto number 补零 `2.0000000000`）。`0`/`false`/`''`/`null`/未知枚举（如 `level:'dark'`、`textPosition:'left'`、`flat:false` 顶层原值）均实测不被 defaultValue 覆盖；10 个单元均有真实 `VamisEditor` 右栏控件写回→画布 DOM/Schema→undo/redo（`*-editor.test.ts`）及 `buildPanelBody`/`Manager` 双路径诊断 0；宿主 `properties`（含 `[]`）优先全过（`b-formb2-host-override.test.ts`）。",
    events: "**事件真实 payload（lane 已验证勾选）**：36 个契约事件 = **9 专有 + 27 宿主鼠标**，来源全为 `contract`，Manager 与事件下拉菜单名称/顺序与契约完全一致且各恰一次（Chromium `openEventMenu` 实测），`host` 显式 `events`/`pluginEvents`（含 `[]`）与 `getHostEvents` 覆盖优先全过。按源码真实 `runOnEvent` + `SELF_CLICK/SELF_POINTER` 逐项核对：**0 专有事件**如实 `0` 的有 `formula`（`events:[]` 且补 `wrap:false` 对齐 Amis/设计文档，运行时无 `.vamis-node` 故 0 宿主鼠标，A/B roundtrip 用 `skipEvents:true` 并在纯契约测试断言 `eventsForType`/`Manager.getPluginEvents` `[]`）、`input-array`（3 宿主鼠标；InputArray.vue 无自有 runOnEvent，透传给 Combo 的 `add/delete/dragEnd/tabsChange` 委托能力记 `NON_PROPERTY.onEvent` owner 不复制未迁移 Combo 清单）、`input-group`（3 宿主鼠标；SFC 无 runOnEvent，子输入 `change` 实测不触发组 change）、`input-sub-form`（3 宿主鼠标；增删改/拖拽/doAction 均直接 `writeValue` 写 store，实测全程 0 专有 change，与 Amis SubForm 一致）。其余专有事件均实测 payload `{...data, value, [name]}`、context 无 `nativeEvent`（`dataSchema` 只声明 `data.value`，宿主鼠标 dataSchema 含 `context.nativeEvent`）：`input-repeat` `change`（Vamis `emitChange` 真实 runOnEvent 但 Amis 原版无 dispatchEvent，差异已写入描述/owner；切周期写裸频率串 `'weekly'`，doAction clear/reset/setValue 与 setData 也走 emitChange）、`input-rating` `change`（prevented 不写值；重击同值清 0 写 number `0` 而 doAction clear 写 `''`；setData 直接写不派事件；星 click 冒泡宿主 click 一次）、`input-range` `change/focus/blur`（focus/blur 仅由 showInput 数字输入框触发、滑块拖动不触发；`extraName` 双字段模式 store 拆写 min/max 两 number 而事件 `value`/`[name]` 为 `[min,max]` 数组；`onAfterChange` 不派 schema 事件）、`input-verification-code` `change/finish`（仅 `commitText` 派发，change prevented 阻断写值与焦点移动，填满时 change→finish 顺序且 finish 在 focusFirstEmpty 后、末格 blur 前；focus/blur 不派组件事件；doAction clear/reset/setValue 直接 setValue **不派 change**，与 Rating/Range 不同）、`input-signature` `change`（仅 confirm 写 PNG dataURL 前派发，prevented 不写 store 且内嵌弹窗保持打开；clear/预览删除写 `undefined` 不派 change 且不受 prevented 阻断；undo 只动本地笔画；cancel 不写不派；无 doAction）、`input-formula` `change`（外层 allowInput 输入或弹窗语法通过后写值前派发，prevented 阻写 store；`confirmEditor` 未 await `writeValue` 故弹窗同步乐观关闭已如实写入描述；语法错误提前 return 不派 change 且弹窗保持打开；无 doAction，`validateControl` 接入 FormItem）。可见类型宿主 click 均带 `nativeEvent` 一次（InputFormula/Rating 等内部点击冒泡路径实测）。",
    styles: "**样式真实计算值与显式空样式边界（lane 已验证勾选）**：10 个目标 SFC（`InputArray`/`InputFormula`/`Formula`/`InputGroup`/`InputRating`/`InputRange`/`InputRepeat`/`InputSubForm`/`InputSignature`/`InputVerificationCode`）源码均未调用 `useCustomStyle`，10 份契约均显式 `styles: []`、Manager `getPluginStyles` 与 `contract.styles` 均 `[]`、`getStyleContractDiagnostics()` 均 `[]`；`buildPanelBody` 与 `Manager` 组合后 `theme-base-fields` 均为 0、无 `contract-style` 残留 ref、属性页无 `themeCss.*` 手写字段（Chromium `managerInfo` 与单测断言）。FormItem 内部 `descriptionClassName` 样式区域归 G4 owner 未复制进本批组件契约；通用 `className`/`style` owner 与各 SFC 类绑定事实写入 `NON_PROPERTY`（如 InputRange 根 `.vamis-range` 自拼 `schema.className`、Signature 根 `.vamis-signature` 未自拼 className 而由外层 `.vamis-node`/FormItem 承接）。Chromium 在 10 个节点的初始 Schema `style:{color:'rgb(18, 52, 86)'}` 下用 `getComputedStyle` 实测存在 `color: rgb(18, 52, 86)` 的外层 `.vamis-node` 且 `display`/`fontSize` 有效，证明通用 style 通道经 SchemaRenderer `nodeStyle` 生效而无需伪造组件 themeCss 区域；未知 `themeCss`/`wrapperCustomStyle` 在 10 个 B→A→B roundtrip 中深等保真。10 张专用面板右栏与 20 张双站文档图已全部 `ReadMediaFile` 逐张查看，修复了评分默认分值 `2.0000000000` 补零与公式 `level` 标签过长换行挤压两处面板视觉问题。",
    i18n: "**zh-CN / en-US 与宿主覆盖（lane 已验证勾选）**：10 包原始 `*.locale.ts` zh/en 键集合与键序完全一致、值非空、`{{err}}` 等插值参数一致并全过 `validateComponentContractLocales`（键数依次为 formula 65、input-array 86、input-group 69、input-repeat 83、input-rating 86、input-range 101、input-verification-code 79、input-signature 90、input-sub-form 86、input-formula 104）；纯入口无导入期词包注册（独立纯测试断言 10 个自有 sample 键在未调编辑器 resolver 前 `makeTranslator` 返回裸 key），跨组件前缀不互抄（`input-signature` 包不含 `FormulaEditor.*`，`input-formula` 不含 `formula` 自动计算属性）。core `locale.ts` 自包含补齐原仅有中文的 `Signature.*`（6 键英文对齐 Amis 官方 `clear/undo/confirm/cancel/Click to sign/Update to sign`）、`FormulaEditor.*`（11 键含 `Formula Edit` 等）与 `Condition.formula_placeholder`（`'Please enter a formula'`），并新增 `'Combo.add'`（`'新增'/'Add'`）供 `Combo.vue` 默认 addLabel 复用（修掉英文环境 `Combo`/`input-array` 新增按钮仍硬编码 `'新增'`）。组件运行时词包经 `registerComponentRuntimeLocales`（`extendLocale(..., false)` 不覆盖宿主预置）注册并与契约 `*_LOCALES` 合并：Repeat 单位 8 档、`Repeat.unsupported`、`Repeat.placeholder`（`Repeat.pre` 用 helper 读取 core 既有键）；InputFormula 注册 `INPUT_FORMULA_RUNTIME_LOCALES` 保证弹窗变量/函数/运行/校验错误/占位双语；Signature 注册 `INPUT_SIGNATURE_RUNTIME_LOCALES` 并保留 core `Dialog.*`（全屏/退出全屏）复用；SubForm 新增 `SubForm.staticSeparator`（`'、'/', '`）并直接复用 core 既有 `SubForm.add/button/editDetail`、`placeholder.empty`、`delete` 不重复打包。硬编码固定文案审计：InputRange `aria-label=\"清空\"` 改复用 core `'clear'`，InputSignature 预览删除 `aria-label=\"close\"` 改复用 `env.translate('Dialog.close')`。`formula`/`input-rating`/`input-verification-code`/`input-group` 源码核实无内置自然语言固定文案（aria 仅序号或业务 label），未伪造运行时键。同实例 `updateProps({locale})` zh↔en 切换、同页 zh/en 双实例互不串扰、宿主 `extendLocale` 预置与挂载后覆盖（触发响应式 locale 重算后读取）优先、`VamisRoot` 顶层 `translate` prop 覆盖优先（core `VamisRoot.vue` `props.translate || makeTranslator` 通道）及缺键回退裸 key 均实测通过；业务 `label`/`title`/`btnLabel`/`placeholder`/`texts`/`separator`/变量 label/`form.title`/子字段 label 与 `eventName`/`onEvent` 键不翻译（SDK 与 Chromium 均断言）。面板所有 `__editorLabelKey`/`__editorTitleKey`/option `__editorLabelKey` 在 zh/en translator 下精确等于词包值；`panel-metadata.ts` 中文硬编码计数 **636→627** 且基线上限同步下调至 627（只降不升），`editor-i18n-guard` 通过。",
    upgrade: "**A/B 或等效升级 + B→A→B 保真（lane 已验证勾选）**：10 个单元全部用生产 `VamisEditor` 与共享三代夹具 `runBf01Roundtrip`（`vi.doMock` 仅按契约过滤目标 canonical，editor 源码零改动）完成 A/B 与 B→A→B：9 个有事件组件在事件页实测 B 事件菜单与契约全等、A 过滤目标事件后不出现，并在 B2 画布真实目标外层 `.vamis-node` 派发 `mouseenter` 验证恰好 1 次 `BF01-MENTER|mouseenter` 且不改变 Schema；`formula` 因 0 事件用 `skipEvents:true` 并额外由 11 属性列表断言区分。B-only 字段（均走自动收集位，避免 A 代悬空 `contract-property` ref 诊断，该规则在 U1-R4 实测发现并应用）依次为：`formula` `condition`（自然 RED 后引入）、`input-array` `draggableTip`（自然 RED）、`input-repeat` `resetValue`（自然 RED）、`input-rating` `textClassName`（自然 RED，并过滤 `textPosition.left` 选项与 `mouseleave`）、`input-range` `showInputUnit`（自然 RED，并过滤 `focus` 与 `tooltipPlacement.bottom`）、`input-verification-code` `resetValue`（自然 RED，并过滤 `finish`）、`input-signature` `embedBtnLabel`（自然 RED）、`input-formula` `title`（自然 RED，并过滤 `level.dark` 选项与 `mouseleave`）；`input-group` 以 `body`/`controls` autoCollect 只读卡做 B-only 并临时移除契约 `body` 项补反向变异 RED→恢复 GREEN。A 代均通过真实面板输入单次修改一个保留字段（如 `label`/`formula`/`placeholder`/`btnLabel`/`unit`/`char`/`labelField`/`value`）并验证 undo/redo 精确回初值与重做后重开 B2 恢复全量属性/事件。B→A→B 后 `condition`/`draggableTip` 等原值、`flat:false`（input-array 运行期覆盖但 Schema 原值保留）、`minLength:0`/`maxLength:0`/`step:0`/`value:0` 显式 0、复杂嵌套 `form`（含 select options/校验/lazyLoad）与对象数组 `value`（含嵌套 `{arr:[0,'']}`）、`items` Schema、`variables.children` 嵌套与混合类型 `functions` 数组、`marks` 样式对象、`texts`/`colors` 映射、公式模板分隔符 `separator` 原文、签名 dataURL 字符串、未知字段、未知 `themeCss`/`wrapperCustomStyle` 与含未知监听键的 `onEvent` 均经 `cleanNodeSourceValue` 深等保真。",
    cleanup: "**旧清单删除（lane 已验证勾选）**：`panel-metadata.ts` 将 `buildInputRatingPanel`（原 1904–1917 行手写 `formItemGroup`/`num`/`sw`/`text`/`json('texts')` 数组示例占位）整体重写为纯 `contract-property` 引用 + 共享 `formItem*ContractRefs` 辅助函数 + 其余 G4 自动收集（其中 `textClassName` 自动收集），旧手写 `count`/`value`/`half`/`allowClear`/`char`/`texts`/`readOnly` 控件与手写属性页字段全部清零（raw `composeContractProperties:false` 下属性页手写 `input-text`/`switch`/`select`/`input-number`/`json` 实测 `[]`，本批 10 个面板均断言为 `[]`）。开工先用真实 `VamisEditor` 选中各子项实测非专 fallback（快照 `/tmp/vamis-bformb2-verify/pre-fallback.json`：除 input-rating 外 9 个 `hasDedicatedPanel=false`，右栏仅 `className` 或 `name/label` + `visible/visibleOn`、事件来源 `generic:click,mouseenter,mouseleave`），随后为 9 个非专类型在 `PANEL_BUILDERS` 新增静态字面量键专用 builder（未加 `PANEL_ALIASES` 映射），`dedicatedPanelTypes()`/`typeProps`/`legacyFieldsForPanel`/`fieldsForType` 自动派生且键集合无重复（各 `*-contract.test.ts` 断言）。`event-actions.ts` 的 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 源码核对原本只含 `submit`/`crud`/`crud2`/`page`（crud/page），本批 10 类型原本无 legacy 事件键可删，未误删 `submit`/`reset`/`crud`/`page` 回退（`b-formb2-host-override.test.ts` 断言 `submit` 回退 `click/mouseenter/mouseleave`、`crud` 非空）及 `slider-verify` 非本批面板边界（未启动 B-Opt1 或改 slider-verify）。`PANEL_BUILDERS` 全部为无展开静态字面量键，`contract:plan` + `plan:check` 漂移守卫通过（found canonical 41→51、内建专用面板类型 45→55、属性/事件契约项 1354/181、运行时样式挂载待核 0）。",
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **4051/4051** 通过（formula 185、core 1514、pro 149、editor 882、SDK 1321），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **44/44**、0 pageerror，20 张双站图与 10 张编辑器图均已核对，自然 RED 与反向变异证据完整。',
    writeback: '**状态与证据回写（已验收）**：10 个复合输入与辅助表单项的 432 属性、36 事件、显式空样式、运行时 i18n 与 A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bformb2-verify/`。B-FormB2 八项 Checklist、十行 CCP 与十个最终单元全部完成，累计 50/148 个实施单元、52/155 个 CCP 行，下一阶段为 B-Opt1。',
  },
  'B-FormB1': {
    props: "**属性真实写回 / undo（已验证，勾选）**：9 个独立 canonical 共 **330** 个契约属性（**240 auto + 90 custom**，`edit:'readonly'` 声明 0 项；复杂 custom 字段无专用 customField 时经 ref/autoCollect 渲染只读卡 + 打开源码不字符串化）：`checkbox` 46（32+14，G4 去 placeholder 35 项）、`input-color` 44（34+10，G4 36 项）、`hidden` 5（4+1，field owner 子集无 FormItem label/description/mode）、`uuid` 4（4+0，field owner 子集）、`input-number` 54（38+16，G4 36 项 + 18 自有）、`radio` 46（32+14，G4 去 placeholder）、`switch` 47（34+13，G4 去 placeholder/size，`size` 单源 md/sm）、`static` 37（24+13，G4 去 static 系列 29 项因 SFC 强制 `static:false`）、`textarea` 47（38+9，G4 36 项）。全部表单项组件复用 `createFormItemProperties` 子集且专有属性与 G4/Options 字段 owner 零交集（`options`/`multiple` 均不入单选/开关契约）。`trueValue`/`falseValue`/`value`/`resetValue` 在 Checkbox/Radio/Switch 与 Static `value` 用平台保型 `sentinelPipeIn`/`sentinelPipeOut`（ref 根与 customField 同步管道、`hasPipeIn` 为真）：实测裸字符串原样、数字 `0` 保 number、布尔 `false` 保 boolean、`false` 字符串 显式字符串与 空串字面量 空串哨兵、`null` 保 null 且键保留、清空删键、undo/redo 精确；5 个整数 auto number 字段（`length` 与 Textarea `minRows`/`maxRows`/`maxLength`/`minLength`）用 `editorPrecision: 0` 面板显示纯整数不补 10 位小数。InputNumber `min`/`max`/`step`/`precision`/`value`/`resetValue` 用 `numericStringOut` `input-text` 管道，显式 `min:0`/`precision:0`/`step:0`/`minLength:0` 实测不被默认值覆盖（`step:0` 运行回退 1 已记源码事实）；`trimContents`/`keyboard`/`showSteps`/`allowCustomColor`/InputColor `clearable` 仅 `defaultValue:true` 面板提示且实测打开面板/undo 不写 Schema。复杂 `presetColors`/`quickEdit`/`popOver`/`copyable`/`unitOptions`/`badge`/对象 `onText`/`labelWidth` 均走 custom/readonly 只读卡不字符串化；`quickSaveItemApi`/`validateApi` 各保留恰 1 个 `api-config-control`。自动收集 B-only 槽（依次为 `clearValueOnHidden`、`length`、`popOverContainerSelector`、`partial`、`text`、`partial`、`optionAtLeft`、`minRows`、`kilobitSeparator`）均恰 1 份且双路径诊断 0。宿主 `properties`（含 `[]`）在解析器与 `EditorManager` 优先（`b-formb1-host-override.test.ts`）。",
    events: "**事件真实 payload（lane 已验证勾选）**：30 个契约事件来源全为 `contract`（`hidden`/`uuid` 为 `contract` 0 事件、`eventsForType` `[]`、`Manager.getPluginEvents` `[]`），Manager/buildPanelBody/eventsForType 菜单无重复无 legacy/generic 混入。专有 `change` 覆盖 `checkbox`/`radio`/`switch`（各 1，payload `{...data, value: next, [name]: next}`，`createVamisEvent` 未传 native 故 `context` 为 `{}` 无 `nativeEvent`，`dataSchema` 只含 `data.value` 不伪造 `context`）与 `input-number`（`change`/`focus`/`blur` 3 个同样无 native，`value` 可为数字/带单位字符串/`undefined` 故不钉 `type`，`context` 不入 `dataSchema`）；`textarea` `change`/`focus`/`blur` 传 native 故 `dataSchema` 同时含 `data.value` 与 `context.nativeEvent`（清空按钮/Ctrl+Z 的 change 实测无 `nativeEvent` 亦写入描述）。宿主 `click`/`mouseenter`/`mouseleave` 由外层 `.vamis-node` 经 `SchemaRenderer` 派发带 `context.nativeEvent`（7 个有 DOM 组件各 3 项共 21 项，InputNumber 原生 input 的 `@click.stop` 边界实测输入区点击不触发宿主 click）。`InputColor` 源码无 `runOnEvent` 不伪造专有 change/focus/blur；`Static` 无专有 `change`（quickEdit 内部 Vue `@change` 触发 `onQuickChange` 不派 static `change`）。`prevented` 差异全部实测：`change` on Checkbox/Radio/Switch 与 InputNumber `commit`/`doAction clear/reset` 先派后写且 prevented 不写值（Switch 还回退原生 `input.checked`），Textarea 输入 prevented 回滚 DOM、clear 按钮 prevented 撤本次 undo 项、blur/focus prevented 被忽略且 blur 前已 trim 写回，InputNumber focus/blur prevented 忽略且 blur 前先派 commit 的 `change` 再派 `blur`。`static` 不声明 `scenarioTypes`，`static-tpl`/`static-image` 保持 `generic`（`includeGeneric:true`）/`none`（`false`）事件回退不误继承，且 `static-image` 因 `SELF_CLICK_TYPES` 与内层 `Image.vue` 自派实测点击 1 次。`doAction` 真实核：Checkbox/Radio/Switch 支持 `clear`（写 `''` 非 `falseValue`）/`reset`（pristine ?? resetValue ?? ''）/`setValue` 且不派 `change`；Textarea `doAction` `clear`（写 `''` 非 `resetValue`）/`reset`/`focus`/`setValue` 不派 `change`（仅 UI 清空按钮派）；InputNumber `doAction` 支持 `clear`/`reset`（派 `change` 可 prevent）/`setValue`（不派 `change`），源码与 Amis 均无 `focus` 分支（实测不聚焦）。宿主 `pluginEvents`（含 `[]`）与 `getHostEvents` 优先全过（`b-formb1-host-override.test.ts`）。",
    styles: "**样式真实计算值与显式空样式边界（lane 已验证勾选）**：9 个 SFC 自身均未调用 `useCustomStyle`（已 AST/源码核对，仅共享 `FormItem.vue` 内部 inject 类与 `descriptionClassName` 区域归 G4 owner），9 份契约均显式 `styles: []`，Manager `getPluginStyles` 均 `[]`，`buildPanelBody` 与真实 `EditorManager` 组合后 `theme-base-fields` 与 `contract-style` 残留均为 **0**（Chromium `managerInfo` 与外观页 DOM 实测 `themeBaseDom === 0`），漂移守卫 `[style.runtime.mount]` 0 错误、运行时挂载待核 0。未伪造组件 `themeCss` 区域或 selectors；未知 `themeCss`/`wrapperCustomStyle` 深层保真在各三代往返验证原样保留。保留的外观通用 `className`/`style.*` 槽位在真实 Chromium 面板逐一写 `className='b1-gen-<type>'` 与 `style.width='321px'`，对子节点外层 `.vamis-node` 用 `getComputedStyle` 实测类名挂载与宽度 `321px` 生效、undo 后类与宽度精确清理；`Static` `borderMode` 经真实 `select` 从 `full`（`getComputedStyle` `borderTopWidth`/`borderBottomWidth` 均 `1px`）切到 `none`（`0px`/`0px`）并 undo 恢复 `1px`。9 张专用面板右栏 Chromium 截图在 `/tmp/vamis-bformb1-verify/screenshots/ed-*.png` 已逐张查看。",
    i18n: "**zh-CN / en-US 与宿主覆盖（lane 已验证勾选）**：9 包原始 `*.locale.ts` zh/en 键集合与键序完全一致、非空且插值一致并全过 `validateComponentContractLocales`（键数分别为 Checkbox 84、InputColor 81、Hidden 59、Uuid 59、InputNumber 99、Radio 84、Switch 86、Static 78、Textarea 89），9 个自身前缀键两两零交集（`b-formb1-pure-locales.test.ts`），`NON_PROPERTY` 与属性零交集；`contracts` 纯入口导入不调用 `registerLocale`/`extendLocale`/`registerComponentRuntimeLocales`（`contracts-pure-entry.test.ts` 与独立文件 `makeTranslator` 裸 key 断言）。运行时固定文案收敛与单源复用：`Textarea.vue` 硬编码 `aria-label=清除` 与 `InputColor.vue` 硬编码清除 aria 统一复用既有 `'InputText.runtime.clear'`（`'清除'/'Clear'`，值直接引用 `InputText.locale.ts` 单源不另造字面量），`InputColor` 默认占位新增 `'InputColor.runtime.placeholder'`（对齐 Amis `ColorPicker.placeholder` `'请选择颜色'/'Select color'`），经 `registerComponentRuntimeLocales`（WeakMap 去重、`extendLocale(..., false)` 不覆盖宿主预置）+ `translateComponentRuntime`（先读 `env.translate` 与 `env.locale`）在 SFC setup 注册并实测同实例 zh→en→zh 切换、宿主 `extendLocale` 覆盖后 Textarea 与 InputText 清除钮同时生效（证明同键单源且后续实例不复活覆盖）、宿主 `VamisRoot` `translate` 覆盖优先。`Static` 链路共享宿主 `QuickEditHost.vue` 硬编码编辑 aria 改复用 core `'Select.edit'`（`'编辑'/'Edit'`），`CopyableHost.vue` 默认 tip 复用 core `'Copyable.tip'`（`'点击复制'/'Copy'`）且作者 `copyable.tooltip` 优先；core `Switch.on/off`（静态态兜底 `'开/关'`↔`'On/Off'`）、`InputNumber.increase/decrease`（加减钮 `aria-label`）与 VamisPopUp `cancel`/`confirm`（移动底栏 `'取消/确认'`↔`'Cancel/Confirm'`）直接复用 core 键不重复打包。Hidden/Uuid 源码核实 0 固定界面文案未伪造运行时键。业务 `placeholder`/`option`/`label`/`text`/`tpl`/`onText`/`offText`/`popOver.title`/`unitOptions.label`/`presetColors.title` 与 `eventName`/`onEvent` 键切语言逐字不变（SDK 与 Chromium 均断言）；面板字段/分组标题/事件与选项标签同实例切语言通过，`panel-metadata.ts` 中文上限 `680→636`（只降不升）、`event-actions.ts` 保持 `202`。",
    upgrade: "**A/B 或等效升级 + B→A→B 保真（lane 已验证勾选）**：9 个单元全部用同一套生产 `VamisEditor` 与共享三代夹具（`bf01-roundtrip-harness-fixtures.ts`，按 A/B 仅过滤目标 canonical 契约生成 B1/A/B2 三代）验证「editor 零源码改动升级」，且 B-only 属性均放自动收集位避免 A 代悬空 ref 诊断：`hidden`（B-only 自动 `clearValueOnHidden`，A 改 `name`）、`uuid`（B-only 自动 `length` 数字写 16 保 number，A 改 `name`）、`input-color`（B-only 自动 `popOverContainerSelector`、`format.rgba` 枚举项与 `mouseleave` 事件，A 改 `placeholder`）、`radio`（B-only 自动 `partial`、`optionType.button` 与 `change`，A 改 `option`）、`static`（B-only 自动 `text`、`borderMode.half` 与 `mouseleave`，A 改 `label`）、`checkbox`（B-only 自动 `partial`、`optionType.button` 与 `change`，A 改 `option`）、`switch`（B-only 自动 `optionAtLeft`、`size.sm` 与 `change`，A 改 `option`）、`textarea`（B-only 自动 `minRows` 写 6 保 number、`borderMode.none` 与 `blur`，A 改 `placeholder`）、`input-number`（B-only 自动 `kilobitSeparator`、`displayMode.enhance` 与 `focus`，A 改 `prefix`）。9 个 roundtrip 测试全部验证 B1/B2 出现且 A 均不出现并 0 诊断、A 单次真实写回（含 undo/redo）后重开 B 恢复全量属性/事件，复杂字段（`trueValue` 布尔 false/`resetValue:0`/`minLength:0`/`min:0`/`precision:0`、`presetColors` 对象数组、`quickEdit`/`popOver`/`copyable`/`unitOptions` 对象/数组）与未知字段、未知 `themeCss`/`wrapperCustomStyle`、含未知监听键的 `onEvent` 经 `cleanNodeSourceValue` 深等保真。非 hidden/uuid 的 7 个可见组件还在 B2 画布真实目标节点上派发 `mouseenter` 验证 1 次 `BF01-MENTER|mouseenter` 且不改变 Schema；另 9 个均有真实 `VamisEditor` 面板控件写回/undo 路径（`hidden` JSON 值编辑器、其余含 input/select/switch/enhance 加减钮）与 Chromium 真实面板写回。",
    cleanup: "**旧清单删除（lane 已验证勾选）**：`panel-metadata.ts` 重写既有手写 `buildCheckboxPanel`/`buildSwitchPanel`/`buildTextareaPanel`/`buildInputNumberPanel`/`buildUuidPanel` 为 `contract-property` ref + `sentinelContractPropRef`/`numericStringOut` customField + 自动收集，删除原手写 `text`/`sw`/`swDefaultOn`/`num`/`sel` 字段与重复 `options`（含 Switch/Textarea/Number 的 `displayMode`/`optionType` 手写 options），属性页手写 `input-text`/`switch`/`select` 字段实测为 **0**；`managedContractGroup` 避免 `withCommonPropertyGroups` 注入旧手写 `required`/`labelRemark`/`remark`/`state` 重复项，`panel-coverage.test.ts`（`状态` 组 `'可见'`/`'条件'` 与 `校验` 组标题/无 `validateTrigger`）原断言未放宽全过。非专 `input-color`/`radio`/`static` 在迁移前先实测 fallback（快照 `/tmp/vamis-bformb1-verify/pre-non-dedicated-fallback.json`）后新建 `buildInputColorPanel`/`buildRadioPanel`/`buildStaticPanel` 专用契约面板；另为 field owner 最小契约 `hidden` 新建 `buildHiddenPanel`。`event-actions.ts` 的 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 源码核对原本就只含 `submit`/`crud`/`crud2`/`page`，本批 9 类型无事件 legacy 键可删，故未误删 `submit`/`reset`/`crud`/`crud2`/`page`/`KNOWN_EVENT_EXTRAS` 回退或 `static-tpl`/`static-image` 的 `generic`/`none` 回退；`PANEL_ALIASES` 未给 `static-tpl`/`static-image` 加映射使其保持非专不误继承。`typeProps`/`fieldsForType`/`legacyFieldsForPanel` 由 `dedicatedPanelTypes` 自动派生且键无重复，`contract:plan` + `plan:check`（含漂移守卫 found 41、面板双路径诊断 0、事件来源全 `contract`）通过。",
    gates: '**根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3885/3885** 通过（formula 185、core 1489、pro 102、editor 837、SDK 1272），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **35/35**、0 pageerror，36 张双站图与 9 张编辑器图均已核对，自然 RED 与反向变异证据完整。',
    writeback: '**状态与证据回写（已验收）**：9 个基础表单项的 330 属性、30 事件、空样式边界、哨兵/精度、运行时 i18n 与 A/B 证据已回写主规格、计划、CONTEXT 与 lessons；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bformb1-verify/`。B-FormB1 八项 Checklist、九行 CCP 与九个最终单元全部完成，下一阶段为 B-FormB2。',
  },
  'B-PageSvc': {
    props: '**属性真实写回 / undo（已验收）**：3 个独立 canonical 共 **71P**（40 auto + 31 custom；无 readonly 声明）：page 31（18 auto + 13 custom：title/subTitle/remark/remarkPlacement/toolbar/aside/body/data/regions/asideResizor/asideMinWidth/asideMaxWidth/asideSticky/asidePosition/mobileUI/useMobileUI/initApi/initFetch/initFetchOn/interval/silentPolling/stopAutoRefreshWhen/pullRefresh/loadingConfig/css/cssVars/headerClassName/toolbarClassName/bodyClassName/asideClassName/name；regions 保留专用 checkbox 与 pipeIn/pipeOut，initFetchOn 由 autoCollect 收集）、app 25（15 auto + 10 custom：brandName/logo/pages/api/data/layout/viewport/sidebarWidth/headerHeight/collapsibleSidebar/sidebarFolded/brandPlacement/breadcrumbPlacement/asideDark/showBreadcrumb/showFullBreadcrumbPath/showBreadcrumbHomePath/appearance/header/asideHeader/asideBefore/asideAfter/asideFooter/footer/name；showFullBreadcrumbPath 自动收集）、service 15（7 auto + 8 custom：api/schemaApi/ws/initFetch/initFetchSchema/interval/silentPolling/stopAutoRefreshWhen/dataProvider/messages/showErrorMsg/loadingConfig/data/body/name；silentPolling 自动收集）。真实 VamisEditor 对 page 31 / app 25 / service 15 字段逐项真实控件写回并精确 undo/redo、仅目标路径变化、裸节点不补写 defaultValue，未知字段对象（含 0/空串/false/null/数组）、未知枚举、themeCss/wrapperCustomStyle/onEvent 自定义键深等保真；Page 对象 title 写入只读卡、body 等 JSON 对象不字符串化，App pages 对象/数组、brandName false 保真，Service dataProvider 对象只读卡、api 对象保真（b-pagesvc-editor-writeback.test.ts）。',
    events: '**事件真实 payload（已验收）**：3 canonical 共 **16E** = 7 专有 + 9 宿主鼠标：page 6（init/inited/pullRefresh + click/mouseenter/mouseleave；inited 补 error 布尔，responseData/responseStatus/responseMsg 与当前域一致，init/inited/pullRefresh 均不带伪 nativeEvent，init 与 pullRefresh 的 preventDefault 分别阻断初始化请求与 reload）、app 4（init + 3 宿主；init 不带 nativeEvent，prevented 阻断远程菜单加载）、service 6（init/fetchInited/fetchSchemaInited + 3 宿主；emitServiceEvent 改用 createVamisEvent+eventEvalData，init 可 preventDefault 阻断初始化请求，fetch 事件 payload 含 responseData/Status/Msg/error）。真实 SDK happy-dom 实测触发一次且仅一次、dataSchema 字段/类型对齐、context 空对象或宿主 context.nativeEvent 正好匹配；删除 event-actions.ts 的 TYPE_EVENTS.page、BUILTIN_PLUGIN_EVENTS.page、PAGE_EVENTS、KNOWN_EVENT_EXTRAS page 展开与 builtins PagePlugin 手写 events；resolveEditorEvents/eventsForType/Manager 均只返回契约事件且来源 contract，切语言 eventName 不变，宿主显式 events/pluginEvents 含 [] 优先。',
    styles: '**样式真实计算值（已验收）**：page 6 个真实 themeCss 区域（base/body/header/title/toolbar/aside ControlClassName，5 态，base 含 root + `.vamis-page__body/__header/__title/__toolbar/__aside` selectors）与运行时 PAGE_CUSTOM_STYLE_CLASSES/useCustomStyle 一一对应；真实 Chromium getComputedStyle 六个区域背景/标题文字色字号/标题 padding/边栏与 wrapper root/子选择器全部命中，卸载后 style 与 wrapper 标签清理。app/service 源码未调 useCustomStyle，styles 显式 []；真实 Chromium 注入 themeCss/wrapperCustomStyle 后无 style 标签、无类名、无 themeCss 控件；编辑器外观页 0 个 theme-base-fields/contract-style/wrapperCustomStyle 字段（b-pagesvc-runtime-i18n.test.ts 与 Chromium 31/31）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：Page/App/Service 同置 meta+locale 入 DEFAULT_ENTRIES，zh/en 键集合与键序一致、全非空、插值参数一致并全过 validateComponentContractLocales（含 PAGE/APP/SERVICE_RUNTIME_LOCALES），纯 contracts 入口零注册副作用（b-pagesvc-pure-locales.test.ts）。运行时内置文案收敛：Page 初始化失败、App 加载失败/加载中/页面不存在/面包屑、Service 初始化失败/加载失败/WebSocket 不可用/请求失败接入 runtime 词包（App/Service 错误提示保存 key 随 locale 重译，messages.fetchFailed 自定义文案优先且不翻译）。真实 SDK updateProps 同实例 zh→en→zh 实测 Page 失败兜底、Service 错误 alert、App notFound，VamisRoot translate 覆盖 App.runtime.notFound 生效；真实 VamisEditor 同实例切换 page/app/service 字段标签、分组与事件菜单标签（init/pullRefresh/fetchInited 等）且 Schema/onEvent 键/undoStack/activeId 不变；宿主 extendLocale 预置与后续覆盖优先、registerComponentContractLocales 不覆盖宿主（b-pagesvc-i18n-editor.test.ts）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：3 canonical 各 1 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock 契约查询过滤 A）：A 分别过滤 page initFetchOn + pullRefresh、app showFullBreadcrumbPath + mouseleave、service silentPolling + fetchSchemaInited（B-only 属性均由 autoCollect 呈现，A 0 诊断/0 悬空 ref/0 DOM 泄漏）；B 真实控件写回 B-only 字段并 undo/redo，A 代真实写保留字段（headerClassName/brandName/name）并 undo/redo，B2 从 A 结果重开恢复完整 31/25/15 属性与 6/4/6 事件并真实 mouseenter 一次；未知字段对象（0/空串/false/null/数组）、未知枚举、themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真（b-pagesvc-roundtrip.test.ts）。',
    cleanup: '**旧清单删除（含 CC-06 第 3 步，已验收）**：删除 event-actions.ts 的 PAGE_EVENTS、TYPE_EVENTS.page、BUILTIN_PLUGIN_EVENTS.page 与 KNOWN_EVENT_EXTRAS 的 page 展开；PagePlugin 删除手写 pagePanel/events 改用 buildPagePanel + contractPanelLayout，属性页全部 contract refs（regions 保留专用 checkbox，initFetchOn 自动收集）；新增 buildPagePanel/buildAppPanel/buildServicePanel 三个静态 PANEL_BUILDERS 键，app/service 走 PanelOnlyPlugin 契约面板；raw 属性页仅公共状态组 visible/visibleOn，组合后 71 属性各恰一次，Manager 三诊断 []，legacyFieldsForPanel/typeProps/fieldsForType 无重复；submit legacy 与 crud legacy 仍保留，page/app/service 不再是 legacy/generic。i18n baseline builtins 142→108、event-actions 202→196（panel-metadata 保持 410）。旧测试对 page legacy/generic 与旧手写面板的断言均最小正向更新，不误删 crud/submit/reset 回退。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：5 个 editor 新测试文件 14 测与 2 个 SDK 新测试文件 8 测先自然 RED（editor 5 文件 13 失败/1 通过；SDK 2 文件 6 失败/2 通过；/tmp/vamis-pagesvc-verify/rounds/{editor,sdk}-red.log），恢复后 GREEN（editor 14/14、SDK 8/8）。标准根 pnpm test 4719/4719（formula 185、core 1580、pro 182、editor 1217、SDK 1555），pnpm typecheck 0，pnpm contract:plan:check（found canonical 134、专用面板 143、属性/样式/事件 3942/54/536、运行时挂载待核 0），i18n guard，git diff --check，pnpm build（SDK+playground+249 静态页）与 preview:size（raw 2139916/gzip 502160/brotli 391178 预算内）全过；Chromium 31/31、0 pageerror/0 console error，12 张编辑器/runtime/双站截图逐张查看。',
    writeback: '**状态与证据回写（已验收）**：§6 三行（CCP-001/017/023）同笔改为已完成、§7.4.2 unit:page/unit:app/unit:service 同笔勾选、B-PageSvc 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-pagesvc-verify/ 全部证据；主规格 §13 追加 B-PageSvc 审计记录，CONTEXT 更新最近交付与后续计划。累计 130/148 实施单元、137/155 CCP 行，下一阶段 B-TABLE；TODO 百分比不动。',
  },
  'B-TABLE': {
    props: '**属性真实写回 / undo（已验收）**：3 个独立 canonical 共 **107P**（**68 auto + 39 custom**，无 readonly 声明）：table 56（38 auto+18 custom；columns 保留 list-items-editor、lazyRenderAfter/combineFromIndex/popOverContainerSelector 由 autoCollect 收集，columnsTogglable/reUseRow 走 sentinel 管道、combineNum 数值/表达式管道，className 分组保留在外观页契约引用）、table2 43（26 auto+17 custom；columns 同源、itemDraggableOn/indentSize/showBadge/perPage 由 autoCollect 收集，columnsTogglable sentinel，title/footer/placeholder/loading 对象/数组回退只读卡、结构字段 JSON 不字符串化）、table-view 8（4 auto+4 custom；width/padding numericStringOut 数字保型、borderColor autoCollect、trs/cols JSON）。共享列模型片段 table-column-properties.ts：30 个列字段能力+选项词条、TABLE_COLUMNS_EDITOR_FIELD_KEYS label/name、tableColumnsEditorFields（ListItemsEditor labelKey 随语言切换）与 TableView 16 个列视图能力（column 2/row 4/cell 10）。全部经真实 VamisEditor 107 字段逐项写回仅目标路径变化、undo/redo 精确恢复；裸节点打开属性/外观不写 defaultValue、canUndo=false；显式 false/0/空串/null/未知枚举/复杂对象与 null 字段保真（b-table-editor-writeback.test.ts）。',
    events: '**事件真实 payload（已验收）**：33 个契约事件 = table 15（12 自派：selectedChange/columnSort/columnSearch/columnFilter/columnToggled/orderChange/rowClick/rowDbClick/rowMouseEnter/rowMouseLeave/quickEdit/quickEditSubmit + 3 宿主鼠标）、table2 15（selectedChange/columnSort/columnSearch/columnFilter/columnToggled/orderChange/rowClick/rowDbClick/rowMouseEnter/rowMouseLeave/quickEdit/quickSaveSubmitted + 3 宿主鼠标）、table-view 3 宿主鼠标；来源全为 contract（static-table 经 scenarioTypes 继承 table 全事件，Manager/eventsForType/事件下拉各恰一次无重复）；SDK 实测 Table/Table2 真实行点击、双击、移入移出、勾选、排序各一次且 payload 含 item/index/indexPath（Table）或 item/index（Table2）、context.nativeEvent 正确，columnSort 被 preventDefault 时不改顺序；Table 组件动作 selectAll/clearAll/setValue/toggleExpanded/setExpanded 与 Table2 selectAll/clearAll/setValue/expand 经 scoped.doAction 实测（b-table-runtime-contract.test.ts）。',
    styles: '**样式真实计算值（已验收）**：table/table2/table-view 三个 SFC 均未调用 useCustomStyle/CustomStyle，契约显式 `styles: []`（不伪造 themeCss/wrapperCustomStyle 区域）；真实 VamisEditor 外观页 3 节点无 theme-base-fields/themeCss.*/wrapperCustomStyle 字段，Manager styles=[]、三诊断 []；Chromium 注入 themeCss（baseControlClassName/tableHeadClassname/tableBodyClassname）与 wrapperCustomStyle 根后无 style 标签/主题类注入、卸载区保持干净；作者类名属性（headingClassName/tableClassName/headerClassName/footerClassName/toolbarClassName/headerToolbarClassName/footerToolbarClassName）作为顶层 string 属性落真实 DOM，不在契约 styles 中冒充区域；Table 外观页保留旧有 标题区样式/工具栏样式/内容区样式/底部区样式 契约引用分组。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：3 份同置 locale 包（TABLE_LOCALES 195 键/语言、TABLE2_LOCALES 183 键/语言、TABLE_VIEW_LOCALES 37 键/语言，含 30 列字段片段与 16 列视图能力及 runtime 词包 TABLE 10 / TABLE2 9 键）zh/en 键序一致、全非空、插值参数一致、validateComponentContractLocales 全 []；纯 @maxid-open/vamis/contracts 入口零注册副作用；运行时 Table 占位/序号/列显隐 aria/排序 aria/拖拽提示/导出文案/未提交栏，Table2 占位/翻页/列显隐 aria/排序 aria/选择菜单/加载中/保存失败/quickSaveItemApiRequired 接入 translateComponentRuntime + core 已有键复用，SDK 同实例 updateProps locale zh→en→zh 实测实时切换且业务标题/数据不变；VamisRoot translate 覆盖 placeholder.noData/Pagination.next 生效；extendLocale 预置与后续覆盖优先生效；真实 VamisEditor 同实例 zh→en→zh 切换 3 节点字段/分组/事件标签与列列表编辑器 label/name 字段标签，Schema/onEvent 键/undoStack/activeId 不变。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：3 canonical 各 1 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock(@maxid-open/vamis/contracts) 过滤 A 契约）：A 分别过滤 table popOverContainerSelector + quickEditSubmit、table2 showBadge + quickSaveSubmitted、table-view borderColor + mouseleave；B-only 属性均由 autoCollect 呈现、A 过滤后 0 诊断/0 悬空 ref/0 DOM 泄漏；B1 真实控件写回 B-only 属性（input/switch）并精确 undo/redo；A 代真实写保留字段（title/name/caption）undo/redo；B2 由 A 结果重开恢复完整 56/43/8 属性与 15/15/3 事件并真实 mouseenter 一次；未知对象（含 0/空串/false/null/数组）、未知枚举、未知 themeCss/wrapperCustomStyle/onEvent 自定义键全程深等保真（b-table-roundtrip.test.ts）。',
    cleanup: '**旧清单删除与面板接管（已验收）**：3 个类型原本无 TYPE_EVENTS / BUILTIN_PLUGIN_EVENTS / KNOWN_EVENT_EXTRAS 手写事件与 event-actions.ts / builtins.ts 专属逻辑，事件由契约接管（static-table 经 scenarioTypes 继承）；重写 buildTablePanel 并新增 buildTable2Panel/buildTableViewPanel（PANEL_BUILDERS 增 table2/table-view，PanelOnlyPlugin 自动获得专用契约面板）；旧 Table 手写 title/source/showHeader/showFooter/showIndex/placeholder/selectable/multiple/draggable/resizable/columnsTogglable/tableLayout 字段全部替换为 contract-property 引用（columns 保留单个 list-items-editor，与 TableColumnPlugin __table-column 节点面板职责分界）；保留 submit/reset 等 legacy/generic 回退与 wizard/crud 等未迁移类型；旧测试 crud-appearance table 外观分组保持通过、b-opt3 absent 断言最小正向更新（table→wizard 仍 absent）。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：6 个 editor 新测试文件 20 测 + 2 个 SDK 新测试文件 12 测先自然 RED 再 GREEN；标准根 pnpm test **4751/4751** 通过（formula 185、core 1580、pro 182、editor 1237、SDK 1567）、pnpm typecheck **0**、pnpm contract:plan:check（漂移守卫：found canonical 137、内建专用面板类型 147、属性/样式/事件 4049/54/569、运行时挂载待核 0）与 git diff --check 通过；i18n guard、pnpm build（SDK+playground+249 静态页）与 preview:size（raw 2139910 / gzip 502186 / brotli 391437，预算内）通过；Chromium 38/38、0 pageerror、0 console error，12 张截图逐张查看（/tmp/vamis-btable-verify/）。',
    writeback: '**状态与证据回写（已验收）**：§6 三行（CCP-101/102/103）同笔改为已完成、§7.4.2 unit:table/unit:table2/unit:table-view 同笔勾选、B-TABLE 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-btable-verify/ 证据；主规格 §13 追加 B-TABLE 审计记录，CONTEXT 更新最近交付与后续计划；累计 133/148 实施单元、140/155 CCP 行，下一阶段 B-CRUD；TODO 百分比不动。',
  },
  'B-CRUD': {
    props: '**属性真实写回 / undo（已验收）**：crud 独立 canonical 共 **56P（37 auto + 19 custom，无 readonly 声明）**：标题/名称/模式（table/cards/list 选项）/列配置/查询表单/查询可收起/默认展示/选择/多选/点击勾选/全选/隐藏全选/项类名/同步地址栏/主键/翻页保留/严格主键/标签上限/溢出浮层/浮层容器/子行字段/展开配置/聚合图片/批量动作/行点击动作/顶部工具栏/底部工具栏/始终分页/卡片/列表项/数据接口/静态数据源/快速保存接口/快速保存单条接口/即时保存/隐藏快速保存/刷新目标/消息提示/加载配置/一次性拉取/过滤重拉/匹配函数/每页条数/可选每页条数/加载更多配置/追加位置/列显隐/7 个区域类名/标签与值字段。真实 VamisEditor 同实例对 56 字段逐个真实控件写回（含 filter JSON、filterTogglable/columnsTogglable 哨兵管道、perPageAvailable 逗号数组管道、api/quickSaveApi/quickSaveItemApi api-config-control、列列表 label、switch/number/select/json）仅目标路径变化并精确 undo/redo；裸节点打开五页签不写 defaultValue、canUndo=false，显式 false/0/空串/null/未知枚举（mode/filterTogglable/expandConfig/messages）原样保真，复杂对象未被字符串化；未知 crud 字段/未知枚举/themeCss/wrapperCustomStyle/onEvent 全程深等保真（b-crud-editor-writeback.test.ts、b-crud-contracts.test.ts）。',
    events: '**事件真实 payload（已验收）**：crud 共 **10E** = 7 自派 + 3 宿主鼠标：selectedChange（notifyPickerSelection 在真实选择变化时统一派发，payload 含 selectedItems/selectedIndexes/unSelectedItems，树形选择父子级联与取消、Picker 清空均单次；Cards 模式经 host setSelectedItems 只触发 CRUD 自身事件且不再透传 Cards selectedChange 避免双派）、columnToggled（columns 当前显示列）、rowClick（item/index/indexPath + context.nativeEvent，宿主 click 冒泡一次）、quickSaveSucc（rows/rowsDiff/indexes/rowsOrigin/unModifiedItems/ids/result）、quickSaveFail（error）、quickSaveItemSucc（item/modified/origin/result）、quickSaveItemFail（error）与 click/mouseenter/mouseleave 宿主鼠标（context.nativeEvent）。orderChange 经核未实现行拖拽排序（drag-toggler 关闭、backlog #41）不入契约；crud2 为独立手写渲染器回退 generic。事件来源全为 contract（Manager/eventsForType/事件下拉各恰一次），SDK 真实操作逐项触发一次且 dataSchema 字段/类型一致、quickSave 4 事件含成功与失败分支、crud2 渲染回归通过，宿主显式 events/pluginEvents 含 [] 优先（b-crud-runtime-contract.test.ts、b-crud-host-override.test.ts）。',
    styles: '**样式真实计算值（已验收）**：CRUD.vue 未调用 useCustomStyle/CustomStyle，契约显式 `styles: []`（不伪造 themeCss/wrapperCustomStyle 区域）；真实 VamisEditor 外观页无 theme-base-fields/themeCss.*/wrapperCustomStyle 字段，Manager styles=[] 且三诊断 []；7 个作者类名（headingClassName/tableClassName/headerClassName/footerClassName/toolbarClassName/headerToolbarClassName/footerToolbarClassName）作为顶层 string 契约属性（外观页区域样式/工具栏分组）真实落 DOM class；Chromium 注入 themeCss 与 wrapperCustomStyle 后运行时无 style 标签/主题类注入，卸载区干净，Amis 双站 CRUD 页对照无可见样式回归（b-crud-runtime-i18n.test.ts、browser-report.json）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：CRUD_LOCALES 与 CRUD_RUNTIME_LOCALES 同置：每语言 **126** 键（56 属性 + 模式/追加选项与列字段键、7 事件 label/desc + 宿主鼠标 + 17 个 dataSchema/data 标题、3 动作 label/desc、8 分组、9 运行时键），zh/en 键集合/顺序严格一致、值非空、插值参数一致并过 validateComponentContractLocales；纯 @maxid-open/vamis/contracts 入口零注册副作用（b-crud-pure-locales.test.ts）。运行时内置文案收敛：选中条数/清空/移除 aria/展开全部/加载更多三态/加载失败/导出 CSV 失败/quickSave 两项 API 必填提示接入 CRUD_RUNTIME_LOCALES，表格占位/提交/放弃/未提交栏/筛选/搜索/刷新/导出文案复用 core 既有键；列表加载失败以 key 存储并随 locale 重译，同实例 updateProps zh→en→zh 实测选中栏、清空、移除 aria、展开全部、加载更多、未提交栏、alert 必填提示实时切换且业务标题/数据不变；宿主 extendLocale 预置与后续覆盖优先、VamisRoot translate 覆盖 placeholder.noData 生效；同一挂载 VamisEditor zh→en→zh 切换字段/分组/列列表字段/事件菜单标签而 Schema/onEvent 键/undoStack/activeId 不变（b-crud-i18n.test.ts、b-crud-runtime-i18n.test.ts）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：使用 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock(@maxid-open/vamis/contracts) 过滤 A 契约）：A 过滤 enlargeWithGallary、selectedChange/mouseleave 与 mode cards 选项；B-only enlargeWithGallary 由 general 页签 autoCollect 呈现（A 过滤后 0 诊断/0 悬空 ref/0 DOM 泄漏），B1 真实 switch 写回并精确 undo/redo，A 代真实 input 写回 title 并 undo/redo（保留 onEvent/filter/bulkActions/未知字段/未知枚举/themeCss/wrapperCustomStyle 深等保真），B2 从 A 结果重开恢复完整 56 属性与 10 事件并真实 mouseenter 触发一次 BF01-MENTER|mouseenter 且 Schema 不变；mode 选项恢复 table/cards/list（b-crud-roundtrip.test.ts）。',
    cleanup: '**旧清单删除（含 CC-06 第 4 步，已验收）**：event-actions.ts 删除 CRUD_EVENTS 常量、TYPE_EVENTS.crud、别名键 TYPE_EVENTS.crud2、BUILTIN_PLUGIN_EVENTS.crud 与 KNOWN_EVENT_EXTRAS 的 CRUD_EVENTS 展开；crud2 回退 generic（eventsForType 3 宿主鼠标，includeGeneric:false 为 none）且 Manager 面板/渲染回归通过，submit legacy 与 reset generic 保持。panel-metadata.ts 重写 crudPanelBodyBase 五页签（常规/接口/外观/事件/其他）全部手写业务字段改为 contract-property refs + customField（filter/JSON、API api-config-control、perPageAvailable 管道），columns 保留单个 list-items-editor 并改用 CRUD 列字段 labelKey，raw 属性页仅含契约 ref、columns 与通用状态/基本样式槽位；enlargeWithGallary 由 general 页签 autoCollect 呈现；property-contract isPropertiesTab 识别 CRUD general 主属性页。raw 与组合后 56 属性各恰一份，Manager 属性/样式/事件三诊断 []，legacyFieldsForPanel/typeProps/fieldsForType 键无重复；i18n 基线 event-actions 196→180、panel-metadata 391→347（总 1696→1636，基线 JSON 同步锁定）。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：旧测试先保留 10 处需求变化断言 RED（crud legacy/absent/旧面板/旧事件标签，日志 /tmp/vamis-bcrud-verify/rounds/existing-editor-tests.log）后最小正向更新（crud→crud2 或 contract）；新增 editor 6 文件 11 测 + SDK 2 文件 7 测全 GREEN，并以 selectedChange 派发、运行时 expandAll 词条、契约 title 属性 3 组反向变异取得断言级 RED→恢复 GREEN（rounds/red-*.log）；根 pnpm test 与 typecheck 0、contract:plan/check（found canonical 138、专用面板 148、属性/样式/事件 4105/54/579、待核 0）、i18n guard、git diff --check、pnpm build/preview:size 通过；Chromium 17/17、0 pageerror/0 console error、5 张截图逐张查看（/tmp/vamis-bcrud-verify/browser-report.json）。',
    writeback: '**状态与证据回写（已验收）**：§6 CCP-100 同笔改为已完成、§7.4.2 unit:crud 同笔勾选、B-CRUD 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-bcrud-verify/ 证据；主规格 §13 追加 B-CRUD 审计记录（含 §7.1 任务单与 §7.2 真实字段核对表），CONTEXT 更新最近交付与后续计划；累计 134/148 实施单元、141/155 CCP 行，下一阶段 B-Editor；TODO 百分比不动。',
  },
  'B-Editor': {
    props: '**属性真实写回 / undo（已验收）**：3 个独立 canonical 共 **132P（96 auto + 36 custom，无 readonly 声明）**：editor 45（FormItem G4 去 size 35 + 自有 10：language/size/options/editorTheme/allowFullscreen/hideButtons/intellisense/editorDidMount/value/resetValue；33 auto + 12 custom）、diff-editor 41（FormItem G4 去 size/placeholder 34 + 自有 7：diffValue/language/options/editorTheme/size/value/resetValue；31 auto + 10 custom）、input-rich-text 46（FormItem G4 36 + value/vendor/receiver/videoReceiver/fileReceiver/fileField/borderMode/options/buttons/readOnly；32 auto + 14 custom）。三者全面复用 createFormItemProperties 并保留 FormItem labelKey；options 为 object custom 用 json customField 真实写回对象不字符串化，editorDidMount 为 string custom 只读源码卡不字符串化，intellisense 为 boolean/custom（accepts schema）经 input-text pipe 双向转换 true/false/schema；size/editorTheme 枚举走真实 select 选项；value/placeholder/resetValue/language 等输入与开关真实写回。真实 VamisEditor 同实例逐项写回并 undo/redo 精确恢复，打开面板/切分组/切语言不写 defaultValue、canUndo=false，显式 false/0/空串/null/未知枚举（editorTheme/legacy-*）与未知字段/themeCss/wrapperCustomStyle/onEvent 全程保真；diff-editor 不含 placeholder/editorDidMount 字段，input-rich-text vendor/borderMode 走 select、options/buttons JSON、receiver/videoReceiver/fileReceiver 为 api-config-control、saveAsUbb 留 NON_PROPERTY（b-editor-editor-writeback.test.ts、b-editor-contracts.test.ts）。',
    events: '**事件真实 payload（已验收）**：共 **16E** = editor 6（change/focus/blur + 3 宿主鼠标）、diff-editor 6（change/focus/blur + 3 宿主鼠标）、input-rich-text 4（change + 3 宿主鼠标）。change/focus/blur 由 Editor.vue/DiffEditor.vue 在 Monaco 内容/焦点回调经 rendererApi.dispatch 派发，payload data.value 与 data[name] 均为当前代码/修改值，不伪造 context.nativeEvent；preventDefault 阻止写表单字段（Monaco 已输入文本不回滚，focus/blur prevented 不改变焦点状态）；diff-editor 仅右侧 modified 派发，左侧 original 不派发；input-rich-text 由 TinyMCE/Froala 内容变化派发 change（payload data.value 与 data[name]，无 nativeEvent；preventDefault 阻止写值），focus/blur 不派发。宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent；签名与 dataSchema 一致。来源全部为 contract（resolveEditorEvents/eventsForType/Manager 各恰一次无重复），语言别名 js-editor 等保持注册表别名与 generic 回退不误继承；宿主显式 events/pluginEvents（含 []）优先，submit legacy 与 reset generic 保留（b-editor-runtime-contract.test.ts、b-editor-host-override.test.ts、b-editor-contracts.test.ts）。',
    styles: '**样式真实计算值（已验收）**：Editor.vue / DiffEditor.vue / InputRichText.vue 均未调用 useCustomStyle/CustomStyle，三契约显式 `styles: []`（不伪造 themeCss/wrapperCustomStyle 区域）；真实 VamisEditor 外观页三节点 theme-base-fields/themeCss.*/wrapperCustomStyle 字段均 0，Manager styles=[] 且属性/样式/事件诊断均 []。真实 Chromium 对三节点通用 className/style 验证外层 `.vamis-node` 计算 color 为 rgb(18, 52, 86)，未知 themeCss（unknownEditorTheme/unknownDiffTheme/unknownRichTheme）与 wrapperCustomStyle（.keep-*）不注入任何 style 文本；通用 className 由 SchemaRenderer/FormItem 既有通用通道落点，不冒充组件样式区域（b-editor-runtime-i18n.test.ts、b-editor-contracts.test.ts、browser-report.json）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：三份同置 locale 包（EDITOR_LOCALES 101 键/语言、DIFF_EDITOR_LOCALES 93 键/语言、INPUT_RICH_TEXT_LOCALES 91 键/语言，均含 FormItem G4 56 键与 hostMouseEventLocalePair 8 键）zh/en 键集合与顺序一致、全非空、插值参数一致并过 validateComponentContractLocales；纯 @maxid-open/vamis/contracts 入口零注册副作用（b-editor-pure-locales.test.ts）。运行时固定文案收口：Editor.vue 全屏/退出全屏接入 EDITOR_RUNTIME_LOCALES（全屏↔Fullscreen、退出全屏↔Exit fullscreen），InputRichText.vue 占位走 core placeholder.enter（默认请输入/Enter）、加载失败/上传失败接 INPUT_RICH_TEXT_RUNTIME_LOCALES（富文本编辑器加载失败/Failed to load rich text editor、上传失败/Upload failed），显式占位不被翻译；DiffEditor 源码核实无内置运行时文案（不伪造键）；Editor 的 editorDidMount 诊断消息保持 D8 中文诊断通道（非界面文案）。同实例 SDK updateProps zh→en→zh 实测全屏按钮（含全屏态退出文案）、富文本占位/加载失败实时切换，业务 label 与 Schema 不变；宿主 extendLocale 预置/后续覆盖与 VamisRoot translate 覆盖优先、缺键回退正常（fr-FR→中文）；同一已挂载 VamisEditor zh→en→zh 切换字段/枚举选项/分组/事件菜单与 label 而 Schema/onEvent 键/undoStack/activeId 不变（b-editor-i18n.test.ts、b-editor-runtime-i18n.test.ts）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：3 canonical 各 1 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock(@maxid-open/vamis/contracts) 过滤 A）：A 过滤由 autoCollect 呈现的 inline 属性、一个事件（editor change / diff-editor focus / input-rich-text mouseenter）与一个选项值（editor size full、diff-editor editorTheme hc-black）；B-only inline 出现并经真实 switch 写回 undo/redo，A 代真实 input 写回保留字段（language/placeholder）并 undo/redo，B2 从 A 结果重开恢复完整 45/41/46 属性与 6/6/4 事件并真实 mouseenter 一次性触发 BF01-MENTER|mouseenter 且 Schema 不变；未知字段/未知枚举/未知 themeCss/wrapperCustomStyle/未知 onEvent 全程深等保真，选项与属性集恢复（b-editor-roundtrip.test.ts）。',
    cleanup: '**旧清单删除与面板接管（已验收）**：三类型原本无 TYPE_EVENTS / BUILTIN_PLUGIN_EVENTS / KNOWN_EVENT_EXTRAS 手写事件与旧专用面板（迁移前事件 generic 3、面P 待核）；event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动，TYPE_EVENTS 仅 submit 与 submit/reset 回退保留，json-editor 等语言别名不加入 scenarioTypes、无 PANEL_ALIASES 改动、hasDedicatedPanel(json-editor) 仍 false。新增 buildEditorPanel/buildDiffEditorPanel/buildInputRichTextPanel 三个静态 PANEL_BUILDERS 键：properties 页分组全为 contract-property 引用（显式 ref editor 31 / diff-editor 27 / input-rich-text 31，余下 FormItem 布局/静态属性由 autoCollect 进入其他属性），options 用 json customField、intellisense 用 input-text pipe、editorDidMount 为只读源码卡，raw 属性页无手写契约字段、无 themeCss/wrapperCustomStyle 字段；组合后面板与 Manager 属性逐项恰 1、三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；新 builder 使用 ASCII 占位 + __editorTitleKey，i18n 基线 panel-metadata 保持 347、总基线不变。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：新增 8 个测试文件 20 测；3 组反向变异（Editor 全屏按钮硬编码、InputRichText 事件清空、Editor options 面板失 JSON customField）取得断言级 RED→恢复 GREEN（rounds/red-editor-runtime-i18n.log、red-input-rich-events.log、red-editor-options-panel.log）。标准根 pnpm test **4789/4789** 全绿（formula 185、core 1580、pro 182、editor 464 文件 1262 测、SDK 253 文件 1580 测），pnpm typecheck **0**，pnpm contract:plan:check（漂移守卫：found canonical **141**、内建专用面板类型 **151**、属性/样式/事件 **4228/54/594**、运行时挂载待核 0）与 git diff --check 通过；i18n guard（总 1636、panel-metadata 347）通过；pnpm build（SDK+playground+249 静态页）与 preview:size（raw **2139916** / gzip **502188** / brotli **391460**，预算内）通过；Chromium **36/36**、0 pageerror、0 console error，13 张编辑器/runtime/双站截图逐张查看（/tmp/vamis-beditor-verify/）。',
    writeback: '**状态与证据回写（已验收）**：§6 CCP-051/052/077 三行同笔改为已完成、§7.4.2 unit:diff-editor/unit:editor/unit:input-rich-text 同笔勾选、B-Editor 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-beditor-verify/ 证据；主规格 §13 追加 B-Editor 审计记录（含 §7.1 任务单与 §7.2 真实字段核对表），CONTEXT 更新最近交付与后续计划；累计 137/148 实施单元、144/155 CCP 行，下一阶段 B-Upload；TODO 百分比不动。',
  },
  'B-Upload': {
    props: '**属性真实写回 / undo（已验收）**：3 个独立 canonical 共 **194P（153 auto + 41 custom，无 readonly 声明）**：input-file 71（FormItem G4 去 placeholder 35 + 共享上传 28 + 文件专属 8；56 auto + 15 custom）、input-image 77（FormItem G4 去 placeholder 35 + 共享上传 28 + 图片专属 14；60 auto + 17 custom）、input-excel 46（FormItem G4 36 + 自有 10；37 auto + 9 custom）。共享上传片段 upload-properties.ts 统一属性/事件/词包工厂；autoUpload/initAutoFill/joinValues/dropCrop/reCropable/includeEmpty/plainText/imageDataURI 设 defaultValue:true 提示且打开面板不落库；receiver/startChunkApi/chunkApi/finishChunkApi/templateUrl 走 api-config-control，useChunk 经 input-text 双向转换 true/false/auto，crop/limit/uploadBtnText 走 json 对象不字符串化；真实 VamisEditor 逐项写回并 undo/redo 精确恢复，显式 false/0/空串/未知枚举/未知字段/themeCss/wrapperCustomStyle/onEvent 保真，validations 只读源码可展开（b-upload-editor-writeback.test.ts、b-upload-contracts.test.ts）。',
    events: '**事件真实 payload（已验收）**：共 **18E** = input-file 7（change/remove/success/fail + 3 宿主鼠标）、input-image 7（同）、input-excel 4（change + 3 宿主鼠标）。四个上传事件由 InputFile.vue emitEvent 真实派发，change 携带 value/同名字段与 file 快照；remove 携带 item/path 且 preventDefault 阻止移除；fail 携带 item/error 且失败状态照常落盘；success 的 data.value 与 data[name] 为上传完成后的表单值（修复此前成功事件写出旧值问题）、data.file 为新上传项快照、item/result/path 对齐契约 dataSchema；input-excel 解析 xlsx 后 change 携带解析结果数组，.xls 拒绝路径按 Amis 同口径派发 change(undefined)，支持 clear/reset/setValue 动作（setValue 补 setData 走通内置动作管线）。来源全部 contract（resolveEditorEvents/eventsForType/Manager 各恰一次），宿主显式 events/pluginEvents（含 []）优先（b-upload-runtime-contract.test.ts、b-upload-contracts.test.ts）。',
    styles: '**样式真实计算值（已验收）**：InputFile.vue / InputExcel.vue 及 ImageCropper/ImageGallery 均未调用 useCustomStyle/CustomStyle，三契约显式 `styles: []`（不伪造 themeCss/wrapperCustomStyle 区域）；真实 VamisEditor 三节点外观页 theme-base-fields/themeCss.*/wrapperCustomStyle 字段均 0，Manager styles=[] 且属性/样式/事件诊断均 []。真实 Chromium 对三节点通用 className/style 验证外层 `.vamis-node` 计算 color 为 rgb(18, 52, 86)，未知 themeCss 与 wrapperCustomStyle 不注入任何 style 文本、无假主题类；FormItem 外壳既有 wrapperCustomStyle-{id} 类不携带作者样式键，卸载后无样式残留（b-upload-runtime-i18n.test.ts、b-upload-contracts.test.ts、browser-report.json）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：三份同置 locale 包（INPUT_FILE_LOCALES / INPUT_IMAGE_LOCALES / INPUT_EXCEL_LOCALES）zh/en 键集合与顺序一致、全非空、插值参数一致并过 validateComponentContractLocales；纯 @maxid-open/vamis/contracts 入口零注册副作用（b-upload-pure-locales.test.ts）。运行时固定文案收口：InputFile.vue 全部硬编码中文改为 Upload.runtime.* 共享词包 + InputFile/InputImage 专属（文件上传/图片上传/拖拽排序），InputExcel.vue 占位/已解析/解析中/解析失败/类型限制/拖拽到此处改为 InputExcel.runtime.*（补英文）；显式 btnLabel/uploadBtnText/placeholder/invalid* 等业务文本不翻译。同实例 SDK updateProps zh→en→zh 实测文件大小提示/按钮/下载模板/移除 tooltip/图片上传块/拖拽提示/开始上传/Excel 占位/已解析/错误提示实时切换，业务 label 不变；宿主 extendLocale 预置覆盖、VamisRoot translate 覆盖与 fr-FR 缺词条回退正常；同一挂载 VamisEditor zh→en→zh 切换字段/选项/分组/事件菜单 label 而 Schema/onEvent 键/undoStack/activeId 不变（b-upload-i18n.test.ts、b-upload-runtime-i18n.test.ts）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：3 canonical 各 1 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock(@maxid-open/vamis/contracts) 过滤 A）：A 过滤 autoCollect 的 inline 属性、一个事件（input-file success / input-image fail / input-excel change）与 input-excel parseMode array 选项；B-only inline 出现并经真实 switch 写回 undo/redo，A 代真实 input 写回保留字段（btnLabel/frameImage/placeholder）并 undo/redo，B2 从 A 结果重开恢复完整 71/77/46 属性与 7/7/4 事件及 parseMode object/array 选项并真实 mouseenter 一次性触发 BF01-MENTER|mouseenter 且 Schema 不变；未知字段/未知枚举（含 parseMode legacy-parse）/未知 themeCss/wrapperCustomStyle/未知 onEvent 全程深等保真（b-upload-roundtrip.test.ts）。',
    cleanup: '**旧清单删除（已验收）**：input-file / input-image 的旧手写 buildInputFilePanel（字段/开关/中文 label）重写为 buildInputFilePanel/buildInputImagePanel 纯 contract-property 引用 + 共享 formItemBasic/State/Validation refs，新增 buildInputExcelPanel 与静态 PANEL_BUILDERS 键 input-excel；旧手写字段清零、无 PANEL_ALIASES 改动；raw 属性页手写契约字段 0，input-file 显式 ref 56、input-image 62、input-excel 31，其余 15 个 FormItem 布局/静态字段经 autoCollect 进入其他属性；event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（三类型原本无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS/KNOWN_EVENT_EXTRAS 条目，submit/reset/crud2 generic 回退保留）；组合后 194 属性各恰 1、三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；新 builder 使用 ASCII 占位 + __editorTitleKey，panel-metadata 中文计数下降，i18n guard 通过。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：新增 editor 5 文件 17 测 + SDK 2 文件 9 测；4 组反向变异（成功事件旧 payload、crop 失 JSON customField、InputExcel 失 setData、按钮文案硬编码）取得断言级 RED→恢复 GREEN（/tmp/vamis-bupload-verify/rounds/red-*.log）；标准根 pnpm test **4815/4815** 全绿（formula 185、core 1580、pro 182、editor 469 文件 1279 测、SDK 255 文件 1589 测，含 version:check/registry:check）、pnpm typecheck **0**、pnpm contract:plan:check（漂移守卫 found canonical 144、专用面板 154、属性/样式/事件 4422/54/612、待核 0）与 git diff --check 通过；i18n guard（总 1617、panel-metadata 328）、pnpm build 与 preview:size（raw 2139969/gzip 502201/brotli 391369，预算内）通过；Chromium **44/44**、双站 6 路由 12 张截图逐张查看全过、0 pageerror、0 console error（/tmp/vamis-bupload-verify/）。',
    writeback: '**状态与证据回写（已验收）**：§6 CCP-054/055/059 三行同笔改为已完成、§7.4.2 unit:input-excel/unit:input-file/unit:input-image 同笔勾选、B-Upload 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-bupload-verify/ 证据；主规格 §13 追加 B-Upload 审计记录（含 §7.1 任务单与 §7.2 真实字段核对表），CONTEXT 更新最近交付与后续计划；累计 140/148 实施单元、147/155 CCP 行，下一阶段 B-Combo；TODO 百分比不动。',
  },
  'B-Combo': {
    props: '**属性真实写回 / undo（已验收）**：3 个独立 canonical 共 **185P（138 auto + 47 custom，无 readonly 声明）**：combo 76（FormItem G4 36 + 自有 40；55 auto + 21 custom）、input-table 88（FormItem G4 36 + 自有 52；66 auto + 22 custom）、wizard 21（自有 21；17 auto + 4 custom，非 FormItem 容器）。先抽共享嵌套行片段 nested-row-properties.ts（scaffold/addable/removable/draggable/minLength/maxLength/deleteApi/deleteConfirmText + 双语词条工厂，combo/input-table 复用；嵌套表单/校验统一复用 G4 FormItem 片段）；items/columns/conditions/scaffold/subFormHorizontal/syncFields/deleteBtn/addBtn/copyData/footerAddBtn/resetValue/steps 走 JSON customField 保留对象/数组不字符串化，minLength/maxLength/perPage/startStep 走 input-text 保留数字/表达式，deleteApi/addApi/updateApi/deferApi/initApi/api 走 api-config-control；组合框/文本/JSON 非字符串化与条件增删/分页/唯一性等未消费种子字段（value/defaultValue/addBtnText/unique/quickEdit/showFooter/actions）入 NON_PROPERTY。真实 VamisEditor 逐字段写回并 undo/redo 精确恢复，打开面板不写 defaultValue、显式 false/0/空串/未知枚举/未知字段/themeCss/wrapperCustomStyle/onEvent 保真，validations 只读源码可展开（b-combo-editor-writeback.test.ts、b-combo-contracts.test.ts）。',
    events: '**事件真实 payload（已验收）**：共 **38E** = combo 7（add/delete/dragEnd/tabsChange + 3 宿主鼠标）、input-table 20（add/addConfirm/addSuccess/addFail/edit/editConfirm/editSuccess/editFail/delete/deleteSuccess/deleteFail/change/orderChange/rowClick/rowDbClick/rowMouseEnter/rowMouseLeave + 3 宿主鼠标）、wizard 11（inited/stepChange/change/stepSubmitSucc/stepSubmitFail/finished/submitSucc/submitFail + 3 宿主鼠标）。Combo 四事件由 emitComboEvent 真实派发：add 的 value/[name] 为新增前值且 preventDefault 阻止新增，delete 的 index/item/value/[name] 为删除前值，tabsChange 的 index/item 目标行与 preventDefault 阻切走通，dragEnd 在真实拖拽落位后以 index/oldIndex/item/value/oldValue 派发；InputTable 行级事件由 emitTableEvent 真实派发，add/addConfirm/addSuccess/addFail/edit/editConfirm/editSuccess/editFail/delete/deleteSuccess/deleteFail/change 带 value/index/indexPath/item 与 error，orderChange 带 movedItems/value，rowClick 带 rowItem/item/index/indexPath 其余行事件带 item/index/indexPath，needConfirm true 的 add→addConfirm→change→addSuccess 与 addApi/updateApi/deleteApi 失败路径全覆盖；Wizard 8 专有事件经 rendererApi.dispatch 派发，inited 带 responseData/responseStatus/responseMsg，stepChange 带 step，change/finished 带合并数据域，submitSucc 带 result，stepSubmitFail/submitFail 带 error；三组件宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。来源全部 contract（resolveEditorEvents/eventsForType/Manager 各恰一次无重复），宿主显式 events/pluginEvents（含 []）优先，submit legacy 与 reset/crud2 generic 保留（b-combo-runtime-contract.test.ts、b-combo-contracts.test.ts）。',
    styles: '**样式真实计算值（已验收）**：Combo.vue / InputTable.vue / Wizard.vue 均未调用 useCustomStyle/CustomStyle，三契约显式 `styles: []`（不伪造 themeCss/wrapperCustomStyle 区域）；真实 VamisEditor 三节点外观页 theme-base-fields/themeCss.*/wrapperCustomStyle 字段均 0，Manager styles=[] 且属性/样式/事件诊断均 []。真实 Chromium 对三节点通用 className/style 验证外层 `.vamis-node` 计算 color 为 rgb(18, 52, 86)，未知 themeCss 与 wrapperCustomStyle 不注入任何 style 文本；FormItem 外壳既有 wrapperCustomStyle-{id} 类不携带作者样式键，卸载后无样式残留（b-combo-runtime-i18n.test.ts、b-combo-contracts.test.ts、browser-report.json）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：三份同置 locale 包（COMBO_LOCALES 153 键/语言、INPUT_TABLE_LOCALES 211 键/语言、WIZARD_LOCALES 88 键/语言；combo/input-table 含 FormItem G4 56 键与 hostMouseEventLocalePair 8 键，wizard 为宿主鼠标 + 自有键 + 9 个 runtime 键）zh/en 键集合与顺序一致、全非空、插值参数一致并过 validateComponentContractLocales；纯 @maxid-open/vamis/contracts 入口零注册副作用（b-combo-pure-locales.test.ts）。运行时固定文案收口：InputTable.vue 序号/排序 aria/加载失败/重试与重试提示接入 INPUT_TABLE_RUNTIME_LOCALES（5 键，补英文）；Wizard.vue 默认上一步/下一步/保存并下一步/完成/步骤标题与校验/保存/提交/初始化失败兜底接入 WIZARD_RUNTIME_LOCALES（9 键，补英文）并保留显式 action*Label；Combo.vue 源码核实内置文案全部复用 core 既有键（Combo.add/Combo.type/Combo.dragDropSort/delete/clear/deleteConfirm/validateFailed/Form.unique/placeholder.empty），硬编码删除/拖拽排序 aria 改为 env.translate，不造重复 runtime 键。同实例 SDK updateProps zh→en→zh 实测 Combo 占位/新增/删除 aria、InputTable 序号/排序 aria/重试提示、Wizard 默认按钮/步骤标题实时切换，业务 label 与 Schema 不变；宿主 extendLocale 预置覆盖、VamisRoot translate 覆盖与 fr-FR 缺词条回退正常；同一挂载 VamisEditor zh→en→zh 切换字段/分组/事件菜单 label 而 Schema/onEvent 键/undoStack/activeId 不变（b-combo-i18n.test.ts、b-combo-runtime-i18n.test.ts）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：3 canonical 各 1 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock(@maxid-open/vamis/contracts) 过滤 A）：A 过滤由 autoCollect 呈现的 inline（combo/input-table）与 initFetch（wizard）属性、一个事件（combo add / input-table change / wizard stepChange）；B-only 属性出现并经真实 switch 写回 undo/redo，A 代真实 input 写回保留字段（combo/input-table placeholder、wizard actionPrevLabel）并 undo/redo，B2 从 A 结果重开恢复完整 76/88/21 属性与 7/20/11 事件并真实 mouseenter 一次性触发 BF01-MENTER|mouseenter 且 Schema 不变；未知字段/未知枚举/未知 themeCss/wrapperCustomStyle/未知 onEvent 全程深等保真（b-combo-roundtrip.test.ts）。',
    cleanup: '**旧清单删除与面板接管（已验收）**：旧手写 buildComboPanel（formItemGroup+items/增删与排序/高级中文手写字段）重写为纯 contract-property refs（显式 61 个）+ autoCollect；旧手写 buildInputTablePanel（行列操作/按钮与接口手写字面字段）重写为 contract-property refs（显式 73 个）+ autoCollect；旧手写 buildWizardPanel（接口与拉取/基本/步骤设置手写字段）重写为 contract-property refs（显式 20 个，initFetch 经 autoCollect）+ 新 Wizard 面板；三面板状态/校验/外观回归既有 builder；旧手写契约字段清零、无 PANEL_ALIASES 改动；raw 属性页手写契约字段 0，input-table 字段集合 88、combo 76、wizard 21 逐项恰 1，事件页新增来源为 contract，属性/样式/事件三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（三类型原本无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS/KNOWN_EVENT_EXTRAS 条目，submit/reset/crud2 回退保留）；新 builder 使用 ASCII 占位 + __editorTitleKey，i18n guard 通过。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：新增 editor 5 文件 17 测（contracts 7、writeback 4、i18n 2、pure-locales 1、roundtrip 3）+ SDK 2 文件 7 测（runtime-contract 4、runtime-i18n 3）先自然/反向变异 RED 再 GREEN；标准根 pnpm test **4839/4839** 全绿（formula 185、core 1580、pro 182、editor 474 文件 1296 测、SDK 257 文件 1596 测，含 version:check/registry:check）、pnpm typecheck **0**、pnpm contract:plan:check（漂移守卫 found canonical 147、专用面板 157、属性/样式/事件 4607/54/650、待核 0）与 git diff --check 通过；i18n guard（总基线不变、panel-metadata 中文计数下降）、pnpm build 与 preview:size（raw 2139979/gzip 502216/brotli 391486，预算内）通过；Chromium **56/56**、0 pageerror、0 console error，14 张编辑器/runtime/双站截图逐张查看（/tmp/vamis-bcombo-verify/）。',
    writeback: '**状态与证据回写（已验收）**：§6 CCP-040/082/153 三行同笔改为已完成、§7.4.2 unit:combo/unit:input-table/unit:wizard 同笔勾选、B-Combo 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-bcombo-verify/ 证据；主规格 §13 追加 B-Combo 审计记录（含 §7.1 任务单与 §7.2 真实字段核对表），CONTEXT 更新最近交付与后续计划；累计 143/148 实施单元、150/155 CCP 行，下一阶段 B-KV；TODO 百分比不动。',
  },
  'B-KV': {
    props: '**属性真实写回 / undo（已验收）**：2 个独立 canonical 共 **111P（78 auto + 33 custom，无 readonly 声明）**：input-kv 57（FormItem G4 36 + 共享键值片段 14 + 专属 7；40 auto + 17 custom）、input-kvs 54（FormItem G4 36 + 共享键值片段 14 + 专属 4；38 auto + 16 custom）。先抽共享键值片段 key-value-properties.ts（value/scaffold/addable/removable/draggable/minLength/maxLength/deleteApi/deleteConfirmText/addButtonText/addButtonClassName/draggableTip/itemClassName/itemsWrapperClassName + 属性/事件/动作/双语词条工厂）；value/scaffold/keySchema/valueSchema/keyItem/valueItems 走 JSON customField 保留对象/数组不字符串化，minLength/maxLength 走 input-text 保留数字/表达式，deleteApi 走 api-config-control，defaultValue 走 input-text；真实 VamisEditor 逐字段写回并 undo/redo 精确恢复，打开面板不写 defaultValue、显式 false/0/空串/未知枚举/未知字段/themeCss/wrapperCustomStyle/onEvent 保真，validations 只读源码可展开（b-kv-editor-writeback.test.ts、b-kv-contracts.test.ts）。',
    events: '**事件真实 payload（已验收）**：共 **12E** = input-kv 6（add/delete/dragEnd + 3 宿主鼠标）、input-kvs 6（add/delete/dragEnd + 3 宿主鼠标）。三个专有事件由 Combo.vue emitComboEvent 经 createVamisEvent/runOnEvent 真实派发：add 的 value/[name] 为新增前行值数组且 preventDefault 阻止新增，delete 的 key/index/item/value/[name] 为删除前值且 preventDefault 阻止删除，dragEnd 在真实拖拽落位后以 index/oldIndex/item/value/oldValue 派发；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。来源全部 contract（resolveEditorEvents/eventsForType/Manager 各恰一次无重复），宿主显式 events/pluginEvents（含 []）优先，submit legacy 与 reset/crud2 generic 保留（b-kv-runtime-contract.test.ts、b-kv-contracts.test.ts、browser-report.json）。',
    styles: '**样式真实计算值（已验收）**：InputKv.vue / InputKvs.vue / Combo.vue 均未调用 useCustomStyle/CustomStyle，两契约显式 styles: []（不伪造 themeCss/wrapperCustomStyle 区域）；真实 VamisEditor 两节点外观页 theme-base-fields/themeCss.*/wrapperCustomStyle 字段均 0，Manager styles=[] 且属性/样式/事件诊断均 []。真实 Chromium 对两节点通用 className/style 验证外层 .vamis-node 计算 color 为 rgb(18, 52, 86)，未知 themeCss 与 wrapperCustomStyle 不注入任何 style 文本，卸载后无样式残留（b-kv-runtime-i18n.test.ts、b-kv-contracts.test.ts、browser-report.json）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：INPUT_KV_LOCALES 126 键/语言、INPUT_KVS_LOCALES 120 键/语言（含 FormItem G4 56 键、hostMouseEventLocalePair 8 键、共享/专属属性/事件/动作/数据标题/分组键），zh/en 键集合与顺序一致、全非空、插值参数一致并过 validateComponentContractLocales；纯 @maxid-open/vamis/contracts 入口零注册副作用（b-kv-pure-locales.test.ts）。运行时源码核实内置文案复用 core 既有键（Combo.add/Combo.type/Combo.dragDropSort/delete/deleteConfirm/validateFailed/Form.unique/placeholder.empty），不造重复 runtime 键；Key/Value 为 Amis 兼容占位字面量（可经 keyPlaceholder/valuePlaceholder 覆盖），不伪造 runtime 词包。同实例 SDK updateProps zh→en→zh 实测占位/新增/删除 aria 实时切换且业务 label、显式 addButtonText、显式占位不翻译；宿主 extendLocale 预置覆盖 Combo.add、VamisRoot translate 覆盖与缺键回退正常；同一挂载 VamisEditor zh→en→zh 切换字段/分组/事件菜单 label 而 Schema/onEvent 键/undoStack/activeId 不变（b-kv-i18n.test.ts、b-kv-runtime-i18n.test.ts）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：2 canonical 各 1 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock(@maxid-open/vamis/contracts) 过滤 A）：A 过滤由 autoCollect 呈现的 inline 属性与 dragEnd 事件；B-only inline 出现并经真实 switch 写回 undo/redo，A 代真实 input 写回保留字段（input-kv keyPlaceholder、input-kvs addButtonText）并 undo/redo，B2 从 A 结果重开恢复完整 57/54 属性与 6 事件并真实 mouseenter 一次性触发 BF01-MENTER|mouseenter 且 Schema 不变；未知字段/未知枚举/未知 themeCss/wrapperCustomStyle/未知 onEvent 全程深等保真（b-kv-roundtrip.test.ts）。',
    cleanup: '**旧清单删除与面板接管（已验收）**：两类型原无专用面板/手写字段（非 contract 时仅通用回退），新增 buildInputKvPanel/buildInputKvsPanel 两个静态 PANEL_BUILDERS 键，全部为 contract-property refs + autoCollect（显式 ref：input-kv 42、input-kvs 39；余 15 个 FormItem 布局/静态字段经 autoCollect 进入“其他属性”）；raw 属性页手写契约字段 0、themeCss/wrapperCustomStyle 字段 0；组合后 111 属性与 __editorContractField 逐项恰 1、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复。event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（两类型原本无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS/KNOWN_EVENT_EXTRAS 条目，submit legacy、reset/crud2 generic 回退保留）；旧测试中未迁移示例由 input-kv/input-kvs 改为 condition-builder/json-schema；新 builder 使用 ASCII 占位 + __editorTitleKey，i18n guard 通过。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：新增 editor 5 文件 13 测（contracts 5、writeback 3、i18n 2、pure-locales 1、roundtrip 2）+ SDK 2 文件 9 测（runtime-contract 7、runtime-i18n 2）先自然/反向变异 RED 再 GREEN；标准根 pnpm test **4861/4861** 全绿（formula 185、core 1580、pro 182、editor 479 文件 1309 测、SDK 259 文件 1605 测，含 version:check/registry:check）、pnpm typecheck **0**、pnpm contract:plan:check（漂移守卫 found canonical 149、专用面板 159、属性/样式/事件 4718/54/662、待核 0）与 git diff --check 通过；i18n guard（总基线不变、panel-metadata 中文计数保持）、pnpm build 与 preview:size（raw 2139979 / gzip 502212 / brotli 391500，预算内）通过；Chromium **43/43**、0 pageerror、0 console error，10 张编辑器/runtime/双站截图逐张查看（/tmp/vamis-bkv-verify/）。',
    writeback: '**状态与证据回写（已验收）**：§6 CCP-048/049 两行同笔改为已完成、§7.4.2 unit:input-kv/unit:input-kvs 同笔勾选、B-KV 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-bkv-verify/ 证据；主规格 §13 追加 B-KV 审计记录（含 §7.1 任务单与 §7.2 真实字段核对表），CONTEXT 更新最近交付与后续计划；累计 145/148 实施单元、152/155 CCP 行，下一阶段 B-Builder；TODO 百分比不动。',
  },
  'B-Builder': {
    props: '**属性真实写回 / undo（已验收）**：3 个独立 canonical 共 **119P（83 auto + 36 custom，无 readonly 声明）**：condition-builder 42（FormItem G4 去 placeholder 35 + 自有 value/fields/formula/showNot/addBtnVisibleOn/addGroupBtnVisibleOn/resetValue；29 auto + 13 custom）、json-schema 37（FormItem G4 去 placeholder 35 + 共享 value + schema；26 auto + 11 custom）、json-schema-editor 40（FormItem G4 去 placeholder 35 + 共享 value + definitions/rootTypeMutable/showRootInfo/disabledTypes；28 auto + 12 custom）。先抽 JSON Schema 共享片段 json-schema-properties.ts（JSON_SCHEMA_SHARED_SPECS value + createJsonSchemaProperties/createJsonSchemaLocaleEntries 工厂）供 json-schema / json-schema-editor 复用；复杂规则/schema/definitions/disabledTypes 走 JSON customField 保对象/数组不字符串化，字符串字段 auto、布尔 auto、showNot/rootTypeMutable/showRootInfo defaultValue:false 仅提示不落库；真实 VamisEditor 逐字段写回并 undo/redo 精确恢复，打开面板不写默认值，显式 false/0/空串/未知枚举/未知字段/themeCss/wrapperCustomStyle/onEvent 保真，validations 只读源码可展开（b-builder-editor-writeback.test.ts、b-builder-contracts.test.ts）。',
    events: '**事件真实 payload（已验收）**：共 **9E**（condition-builder / json-schema / json-schema-editor 各 3 宿主鼠标 click/mouseenter/mouseleave，源码核实运行时无专有事件，均为契约宿主事件）。事件全部来自契约（resolveEditorEvents/eventsForType/Manager 各恰一次无重复、label 非裸 key、切语言 eventName 不变）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent，SDK 与真实 Chromium 对三节点各触发一次且 nativeType 对齐；宿主显式 events/pluginEvents（含 []）优先，submit legacy 与 reset/crud2/cascader-select generic 回退保留；原 22 个旧测试的未迁移示例由 condition-builder/json-schema 改为 cascader-select 并全过（b-builder-contracts.test.ts、b-builder-runtime-contract.test.ts、browser-report.json）。',
    styles: '**样式真实计算值（已验收）**：ConditionBuilder.vue/ConditionGroup.vue、JsonSchema.vue/jsonschema/*、JsonSchemaEditor.vue/schemaeditor/* 均未调用 useCustomStyle/CustomStyle，三契约显式 styles: []（不伪造 themeCss/wrapperCustomStyle 区域）；真实 VamisEditor 三节点外观页 theme-base-fields/themeCss.*/wrapperCustomStyle 字段均 0，Manager styles=[] 且属性/样式/事件诊断均 []。真实 Chromium 对三节点 className/style 验证外层 .vamis-node 计算 color 为 rgb(18, 52, 86)，未知 themeCss（baseControlClassName）与 wrapperCustomStyle（.keep-builder-style）不注入任何 style 文本或类，卸载后节点 0 且无样式残留（b-builder-contracts.test.ts、b-builder-runtime-i18n.test.ts、browser-report.json）。',
    i18n: '**zh-CN / en-US 与宿主覆盖（已验收）**：CONDITION_BUILDER_LOCALES 89、JSON_SCHEMA_LOCALES 78（含 6 runtime）、JSON_SCHEMA_EDITOR_LOCALES 91（含 12 runtime）键/语言（含 FormItem G4 56 键、hostMouseEventLocalePair 8 键、属性/事件/动作/数据标题/分组键），zh/en 键集合与顺序一致、全非空、插值参数一致并过 validateComponentContractLocales；纯 @maxid-open/vamis/contracts 入口零注册副作用（b-builder-pure-locales.test.ts）。core en-US 补齐 Condition.* 操作符/按钮/占位/校验词条（对齐 Amis en-US），ConditionValue 选择占位复用 core Select.placeholder；JsonSchema runtime 接 addProperty/addItem/keyPlaceholder/boolean/object/array 6 键，JsonSchemaEditor runtime 接 7 类标签/keyPlaceholder/titlePlaceholder/required/itemsLabel/addProperty 12 键，均经 registerComponentRuntimeLocales + translateComponentRuntime 支持宿主覆盖与缺键回退。SDK updateProps 同实例 zh→en→zh 实测 condition-builder 非/且或/操作符/占位/按钮/aria 切换，json-schema 添加属性/添加项/键占位/枚举占位/删除 aria 与 empty，json-schema-editor 类型标签/占位/必填/成员类型/添加属性/空态切换，业务 label/字段值保持且 Schema 不变；VamisRoot translate 与 extendLocale 预置覆盖优先；同一挂载 VamisEditor zh→en→zh 切换属性 label/分组/事件菜单/dataSchema 标题而 Schema/onEvent 键/undoStack/activeId 不变（b-builder-i18n.test.ts、b-builder-runtime-i18n.test.ts）。',
    upgrade: '**A/B 与 B→A→B 保真（已验收）**：3 canonical 各 1 组经 runBf01Roundtrip 三代真实 VamisEditor（同一生产代码/布局/宿主，仅 vi.doMock(@maxid-open/vamis/contracts) 过滤 A）：A 过滤由 autoCollect 呈现的 inline 属性与 click 事件；B-only inline 出现并经真实 switch 写回 undo/redo，A 代真实 input 写保留字段（label）并 undo/redo，B2 从 A 结果重开恢复完整 42/37/40 属性与 3 事件并真实 mouseenter 一次性触发 BF01-MENTER|mouseenter 且 Schema 不变；未知对象（0/空串/false/null/数组）、未知枚举、未知 themeCss/wrapperCustomStyle/onEvent 全程深等保真（b-builder-roundtrip.test.ts）。',
    cleanup: '**旧清单删除与面板接管（已验收）**：三类型原无专用面板/手写字段（非 contract 时仅通用回退，无旧手写面板可删），panel-metadata.ts 新增 buildConditionBuilderPanel/buildJsonSchemaPanel/buildJsonSchemaEditorPanel 三个静态 PANEL_BUILDERS 键（PANEL_ALIASES 零改动），全部为 managedContractGroup + contract-property refs + 共享 formItemBasic/State/ValidationContractRefs（显式 ref：condition-builder 27、json-schema 22、json-schema-editor 25；余 15 个 FormItem 布局/静态字段由 autoCollect 进入“其他属性”）：value/fields/formula/resetValue/schema/definitions/disabledTypes 用 JSON customField；raw 属性页手写契约字段 0、themeCss/wrapperCustomStyle 字段 0、onEvent event-editor 保留；组合后 119 属性与 __editorContractField 逐项恰 1、Manager 三诊断 []、legacyFieldsForPanel/typeProps/fieldsForType 键无重复；event-actions.ts/builtins.ts/panels.ts/register.ts/extras/renderer-defs.ts 零改动（三类型原本无 TYPE_EVENTS/BUILTIN_PLUGIN_EVENTS/KNOWN_EVENT_EXTRAS 条目，submit legacy、reset/crud2/cascader-select generic 回退保持）；旧测试中未迁移示例由 condition-builder/json-schema 改为 cascader-select；新 builder 使用 ASCII 占位 + __editorTitleKey，panel-metadata 中文计数不变、i18n guard 通过。',
    gates: '**根 test / typecheck / 计划校验（已验收）**：新增 editor 5 文件 18 测（contracts 8、writeback 4、i18n 2、pure-locales 1、roundtrip 3）+ SDK 2 文件 10 测（runtime-contract 7、runtime-i18n 3）先反向变异 RED 再 GREEN（5 组：契约缺失、面板映射缺失、clear 动作失效、runtime 词包未注册、roundtrip inline 缺失；/tmp/vamis-bbuilder-verify/rounds/red-*.log 与 green-*.log）；标准根 pnpm test **4889/4889** 全绿（formula 185、core 1580、pro 182、editor 484 文件 1327 测、SDK 261 文件 1615 测，含 version:check/registry:check）、pnpm typecheck **0**、pnpm contract:plan:check（漂移守卫 found canonical 152、内建专用面板类型 162、属性/样式/事件 4837/54/671、运行时挂载待核 0）与 git diff --check 通过；i18n guard 通过；pnpm build 与 preview:size（raw 2141241 / gzip 502494 / brotli 391494，预算内）通过；Chromium **68/68**、0 pageerror、0 console error，15 张编辑器/runtime/双站截图逐张查看（/tmp/vamis-bbuilder-verify/）。',
    writeback: '**状态与证据回写（已验收）**：§6 CCP-041/096/097 三行同笔改为已完成、§7.4.2 unit:condition-builder/unit:json-schema/unit:json-schema-editor 同笔勾选、B-Builder 八项 Checklist 全勾；§7.3 填实际 AI 分钟与 /tmp/vamis-bbuilder-verify/ 证据；主规格 §13 追加 B-Builder 审计记录（含 §7.1 任务单与 §7.2 真实字段核对表），CONTEXT 更新最近交付与后续计划；累计 **148/148** 实施单元、**155/155** CCP 行，36/36 批次全部完成进入用户验收；TODO 百分比不动。',
  },
}

function batchChecklistItems(batch) {
  return CHECKLIST_DIMS.map((dim) => {
    const id = `${batch.id}:${dim}`
    let text
    if (batch.kind === 'platform') {
      text = PLATFORM_CHECKLIST_TEXTS[batch.id][dim]
    } else {
      text = STANDARD_BATCH_CHECKLIST_TEXTS[dim]
      const override = BATCH_CHECKLIST_OVERRIDES[batch.id]?.[dim]
      if (override) text = override
    }
    const defaultChecked =
      batch.kind === 'platform' ||
      batch.id === 'P-ACT' ||
      batch.id === 'P-DIV' ||
      batch.id === 'P-IT' ||
      batch.id === 'G4' ||
      batch.id === 'B-L01' ||
      batch.id === 'B-L02' ||
      batch.id === 'B-F01' ||
      batch.id === 'B-FormCore' ||
      batch.id === 'B-FormB1' ||
      batch.id === 'B-FormB2' ||
      batch.id === 'B-Opt1' ||
      batch.id === 'B-Opt2' ||
      batch.id === 'B-Opt3' ||
      batch.id === 'B-Date1' ||
      batch.id === 'B-Date2' ||
      batch.id === 'B-DispText' ||
      batch.id === 'B-DispBadge' ||
      batch.id === 'B-DispChart' ||
      batch.id === 'B-DispCard' ||
      batch.id === 'B-DispMedia' ||
      batch.id === 'B-Feed1' ||
      batch.id === 'B-Feed2' ||
      batch.id === 'B-Overlay' ||
      batch.id === 'B-PageSvc' ||
      batch.id === 'B-TABLE' ||
      batch.id === 'B-CRUD' ||
      batch.id === 'B-Editor' ||
      batch.id === 'B-Upload' ||
      batch.id === 'B-Combo' ||
      batch.id === 'B-KV' ||
      batch.id === 'B-Builder'
    return { id, text, defaultChecked }
  })
}

function collectUnitGroups(audited) {
  const execOrder = computeExecutionOrder(audited)
  const groups = []
  const byKey = new Map()
  for (const row of execOrder) {
    if (!byKey.has(row.unitKey)) {
      const g = { unitKey: row.unitKey, batchId: row.batchId, rows: [], itemId: `unit:${row.unitKey}` }
      byKey.set(row.unitKey, g)
      groups.push(g)
    }
    byKey.get(row.unitKey).rows.push(row)
  }
  for (const g of groups) {
    g.rows.sort((a, b) => a.n - b.n)
    g.ccpIds = g.rows.map((r) => ccpId(r.n))
  }
  return groups
}

function extractCheckboxStates(existingText) {
  const map = new Map()
  if (!existingText) return map
  for (const line of existingText.split('\n')) {
    const m = line.match(/^- \[( |x)\] `([^`]+)`\s+\S/)
    if (m) map.set(m[2], m[1] === 'x')
  }
  return map
}

function renderChecklists(audited, existingText) {
  const diskStates = extractCheckboxStates(existingText)
  const checkboxLine = (id, text, defaultChecked) => {
    const checked = diskStates.has(id) ? diskStates.get(id) : defaultChecked
    return `- [${checked ? 'x' : ' '}] \`${id}\` ${text}`
  }

  const lines = [
    BATCH_CHECKLISTS_START,
  ]
  for (const b of BATCH_DEFS) {
    const rowsInB = audited.filter((r) => r.batchId === b.id)
    lines.push(
      `<!-- batch-checklist:${b.id}:start -->`,
      `**批次 \`${b.id}\`**｜${b.title}（${b.kind}，${rowsInB.length} 组件行；人工证据与 AI 分钟填 §7.3 对应行）`,
      '',
      ...batchChecklistItems(b).map((it) => checkboxLine(it.id, it.text, it.defaultChecked)),
      `<!-- batch-checklist:${b.id}:end -->`,
      '',
    )
  }
  lines.push(BATCH_CHECKLISTS_END)

  const units = collectUnitGroups(audited)
  const unitLines = [UNIT_CHECKLISTS_START]
  for (const g of units) {
    const canonicalLabel = g.rows[0].canonicals.length
      ? `\`${g.rows[0].canonicals.join('` / `')}\``
      : `\`${g.unitKey}\``
    const ccpDesc = g.rows.map((r) => `${ccpId(r.n)}（\`${mdCell(r.type)}\`）`).join(' + ')
    const splitNote = g.rows.length > 1
      ? `本单元 ${g.rows.length} 行（含 alias/场景行）共享同一实施单元，不可拆开单独宣称完成，八项 DoD 全过且 §6 状态同改 \`已完成\` 后才勾`
      : '八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）'
    unitLines.push(checkboxLine(
      g.itemId,
      `**最终单元验收**｜批次 \`${g.batchId}\`，canonical 单元 ${canonicalLabel}：${ccpDesc}——${splitNote}。`,
      [
        'unit:action', 'unit:divider', 'unit:input-text', 'unit:contract:formitem', 'unit:contract:options', 'unit:control',
        'unit:container', 'unit:flex', 'unit:grid', 'unit:grid-2d', 'unit:hbox', 'unit:panel', 'unit:wrapper', 'unit:switch-container',
        'unit:collapse+collapse-group', 'unit:pagination', 'unit:pagination-wrapper', 'unit:tabs', 'unit:portlet',
        'unit:button-group', 'unit:breadcrumb', 'unit:custom', 'unit:dropdown-button', 'unit:nav', 'unit:anchor-nav',
        'unit:tooltip-wrapper', 'unit:contract:popover', 'unit:button-toolbar',
        'unit:form', 'unit:fieldset', 'unit:group',
        'unit:checkbox', 'unit:input-color', 'unit:hidden', 'unit:uuid', 'unit:input-number', 'unit:radio', 'unit:switch', 'unit:static', 'unit:textarea',
        'unit:input-array', 'unit:input-formula', 'unit:formula', 'unit:input-group', 'unit:input-rating',
        'unit:input-range', 'unit:input-repeat', 'unit:input-sub-form', 'unit:input-signature', 'unit:input-verification-code',
        'unit:select', 'unit:checkboxes', 'unit:radios', 'unit:button-group-select',
        'unit:list-select', 'unit:chart-radios', 'unit:input-tag', 'unit:matrix-checkboxes',
        'unit:picker', 'unit:input-city', 'unit:input-tree', 'unit:tree-select',
        'unit:nested-select', 'unit:chained-select', 'unit:location-picker',
        'unit:transfer', 'unit:transfer-picker', 'unit:tabs-transfer', 'unit:tabs-transfer-picker',
        'unit:page', 'unit:app', 'unit:service',
        'unit:crud',
        'unit:diff-editor', 'unit:editor', 'unit:input-rich-text',
        'unit:input-excel', 'unit:input-file', 'unit:input-image',
        'unit:combo', 'unit:input-table', 'unit:wizard',
        'unit:input-kv', 'unit:input-kvs',
        'unit:condition-builder', 'unit:json-schema', 'unit:json-schema-editor',
      ].includes(g.itemId),
    ))
  }
  unitLines.push(UNIT_CHECKLISTS_END)

  return {
    batchSection: lines.join('\n'),
    unitSection: unitLines.join('\n'),
  }
}

function parseCheckboxDocument(mdText) {
  const entries = []
  const malformed = []
  let inFence = false
  const lines = mdText.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      inFence = !inFence
      continue
    }
    if (inFence || !/^\s*-\s*\[/.test(lines[i])) continue
    const m = lines[i].match(/^- \[( |x)\] `([^`]+)`\s+\S/)
    if (!m) malformed.push({ lineIndex: i, line: lines[i] })
    else entries.push({ lineIndex: i, checked: m[1] === 'x', id: m[2], line: lines[i] })
  }
  return { lines, entries, malformed }
}

function findSingleMarkerLine(lines, marker, label, errors) {
  const indices = []
  lines.forEach((line, i) => {
    if (line.trim() === marker) indices.push(i)
  })
  if (indices.length !== 1) {
    errors.push(`${label}：标记 ${marker} 须恰好出现 1 次，实际 ${indices.length} 次`)
    return -1
  }
  return indices[0]
}

function validateChecklists(mdText, audited, statusByN, errors, label, options = {}) {
  const strict = options.strict !== false
  const { lines, entries, malformed } = parseCheckboxDocument(mdText)
  const expectedBatchIds = new Set()
  for (const b of BATCH_DEFS) {
    for (const dim of CHECKLIST_DIMS) expectedBatchIds.add(`${b.id}:${dim}`)
  }
  const unitGroups = collectUnitGroups(audited)
  const expectedUnitMap = new Map(unitGroups.map((g) => [g.itemId, g]))
  const expectedIds = new Set([...expectedBatchIds, ...expectedUnitMap.keys()])
  if (strict && expectedIds.size !== BATCH_DEFS.length * CHECKLIST_DIMS.length + unitGroups.length) {
    errors.push(`${label}：生成器内部 item ID 发生冲突`)
  }

  if (strict) {
    for (const m of malformed) {
      errors.push(`${label}：第 ${m.lineIndex + 1} 行 checkbox 格式非法（必须严格为 \`\`- [ ] \`itemId\` 说明\`\` 或 \`\`- [x] \`itemId\` 说明\`\`，只能手改方括号内空格与 x）：${m.line.slice(0, 80)}`)
    }
  }

  const byId = new Map()
  for (const e of entries) {
    if (!byId.has(e.id)) byId.set(e.id, [])
    byId.get(e.id).push(e)
    if (strict && !ITEM_ID_RE.test(e.id)) {
      errors.push(`${label}：非法 item ID 格式「${e.id}」（第 ${e.lineIndex + 1} 行）`)
    } else if (strict && !expectedIds.has(e.id)) {
      errors.push(`${label}：未知 item ID「${e.id}」（第 ${e.lineIndex + 1} 行）`)
    }
  }
  for (const [id, list] of byId) {
    if (list.length > 1) {
      errors.push(`${label}：checkbox item ID 重复「${id}」（行号 ${list.map((e) => e.lineIndex + 1).join(', ')}）`)
    }
  }
  if (strict) {
    for (const id of expectedIds) {
      if (!byId.has(id)) errors.push(`${label}：缺少 checklist 项「${id}」`)
    }
  }

  // 批次 checklist 区块与归属校验（严格模式）
  const bStart = strict ? findSingleMarkerLine(lines, BATCH_CHECKLISTS_START, label, errors) : -1
  const bEnd = strict ? findSingleMarkerLine(lines, BATCH_CHECKLISTS_END, label, errors) : -1
  if (bStart >= 0 && bEnd > bStart) {
    const sub = lines.slice(bStart + 1, bEnd)
    const markers = []
    sub.forEach((line, i) => {
      const m = line.trim().match(/^<!-- batch-checklist:([A-Za-z0-9-]+):(start|end) -->$/)
      if (m) markers.push({ batchId: m[1], kind: m[2], lineIndex: bStart + 1 + i })
    })
    const expectedBatchOrder = BATCH_DEFS.map((b) => b.id)
    const pairedBatchIds = []
    let pairingOk = true
    for (let i = 0; i < markers.length; i += 2) {
      const s = markers[i]
      const e = markers[i + 1]
      if (!s || !e || s.kind !== 'start' || e.kind !== 'end' || s.batchId !== e.batchId) pairingOk = false
      else pairedBatchIds.push(s.batchId)
    }
    if (!pairingOk || JSON.stringify(pairedBatchIds) !== JSON.stringify(expectedBatchOrder)) {
      errors.push(`${label}：批次 checklist 边界标记不配对或批次集合/顺序与 BATCH_DEFS（${EXPECTED_BATCH_COUNT} 批）不一致（实际配对：${pairedBatchIds.join(', ') || '无'}）`)
    } else {
      for (let i = 0; i < pairedBatchIds.length; i++) {
        const batchId = pairedBatchIds[i]
        const from = markers[i * 2].lineIndex
        const to = markers[i * 2 + 1].lineIndex
        const idsInBlock = entries.filter((e) => e.lineIndex > from && e.lineIndex < to).map((e) => e.id)
        const expectedIdsInBlock = CHECKLIST_DIMS.map((d) => `${batchId}:${d}`)
        if (JSON.stringify(idsInBlock) !== JSON.stringify(expectedIdsInBlock)) {
          errors.push(`${label}：批次 ${batchId} checklist 须按序恰好包含 ${expectedIdsInBlock.join(', ')}，实际为 ${idsInBlock.join(', ') || '空'}`)
        }
      }
    }
  }

  // 最终单元验收区：所有 155 CCP 恰好一次、canonical 单元一行一勾不拆不合（严格模式）
  const uStart = strict ? findSingleMarkerLine(lines, UNIT_CHECKLISTS_START, label, errors) : -1
  const uEnd = strict ? findSingleMarkerLine(lines, UNIT_CHECKLISTS_END, label, errors) : -1
  if (uStart >= 0 && uEnd > uStart) {
    const regionText = lines.slice(uStart + 1, uEnd).join('\n')
    const allCcp = regionText.match(CCP_RE) || []
    const ccpCounts = new Map()
    for (const c of allCcp) ccpCounts.set(c, (ccpCounts.get(c) || 0) + 1)
    if (allCcp.length !== 155) {
      errors.push(`${label}：最终单元验收区 CCP 编号出现总次数应为 155（不含额外引用），实际 ${allCcp.length}`)
    }
    const ccpProblems = []
    for (let n = 1; n <= 155; n++) {
      const id = ccpId(n)
      const c = ccpCounts.get(id) || 0
      if (c !== 1) ccpProblems.push(`${id}×${c}`)
    }
    if (ccpProblems.length) {
      errors.push(`${label}：最终单元验收区 CCP ID 覆盖异常（每个须恰好 1 次）：${ccpProblems.join(', ')}`)
    }

    const unitEntriesInRegion = entries.filter((e) => e.lineIndex > uStart && e.lineIndex < uEnd)
    if (unitEntriesInRegion.length !== unitGroups.length) {
      errors.push(`${label}：最终单元验收勾选行数应为 ${unitGroups.length}（每个 canonical 单元一行），实际 ${unitEntriesInRegion.length}`)
    }
    for (const e of unitEntriesInRegion) {
      const g = expectedUnitMap.get(e.id)
      if (!g) continue
      const actualCcp = e.line.match(CCP_RE) || []
      if (JSON.stringify(actualCcp) !== JSON.stringify(g.ccpIds)) {
        errors.push(`${label}：最终验收项 ${e.id} 的 CCP 覆盖为 [${actualCcp.join(', ')}]，应为 [${g.ccpIds.join(', ')}]（canonical 单元不可拆分或跨单元合并）`)
      }
    }
  }

  // 状态列与最终单元验收勾选一致性（部分批次维度勾选不受此限）
  for (const g of unitGroups) {
    const entry = byId.get(g.itemId)?.[0]
    if (!entry) continue
    const states = g.rows.map((r) => statusByN.get(r.n))
    if (states.some((s) => !STATUS_VALUES.has(s))) continue
    const allDone = states.every((s) => s === '已完成')
    if (allDone && !entry.checked) {
      errors.push(`${label}：单元「${g.unitKey}」（${g.ccpIds.join(', ')}）状态为「已完成」但最终验收未勾选（须同一笔编辑同步勾选后再生成）`)
    }
    if (!allDone && entry.checked) {
      errors.push(`${label}：单元「${g.unitKey}」（${g.ccpIds.join(', ')}）已勾选最终验收，但状态为「${[...new Set(states)].join('/')}」而非「已完成」（须同一笔编辑同步状态后再生成）`)
    }
  }
}

function mdCell(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
}

const FAMILY_LABELS = {
  'P-ACT': 'Action 按钮规范族（action/button 同一 canonical）',
  'P-DIV': '基础分割线（独立 canonical）',
  'P-IT': '文本输入规范族（InputText.vue 共享，canonical input-text）',
  G4: '表单项/选项共享契约层（kernel 契约行）',
  'B-L01': '盒布局与基础容器族',
  'B-L02': '折叠/页签/门户/分页容器族',
  'B-F01': '按钮组/导航/浮层提示功能族',
  'B-FormCore': '表单容器与分组布局族',
  'B-FormB1': '基础标量与选择开关表单项族',
  'B-FormB2': '复合输入与辅助表单项族',
  'B-Opt1': 'Options 基础选择器族（共享 Options 契约）',
  'B-Opt2': '树/级联/Picker/定位选择器族',
  'B-Opt3': '穿梭器族（Transfer 族共享片段）',
  'B-Date1': '单值日期输入族（InputDate.vue）',
  'B-Date2': '范围日期输入族（DateRange.vue）',
  'B-DispText': '文本/模板/数据映射展示族',
  'B-DispBadge': '符号/数值/状态徽标展示族',
  'B-DispChart': '可视化/步骤/属性/日历展示族',
  'B-DispCard': '卡片/列表/循环容器展示族',
  'B-DispMedia': '图片/媒体/文档预览族',
  'B-Feed1': '轻反馈与角标头像族',
  'B-Feed2': '媒体任务与外部嵌入族',
  'B-Overlay': '模态/抽屉弹层容器族',
  'B-PageSvc': '页面/数据服务/多页应用枢纽族',
  'B-TABLE': '表格列模型族（Table/Table2 共享列契约）',
  'B-CRUD': 'CRUD 增删改查枢纽',
  'B-Editor': '代码/富文本编辑器族',
  'B-Upload': '文件上传族（InputFile.vue 共享基础）',
  'B-Combo': '嵌套组合/表格输入/向导族',
  'B-KV': '键值对输入族',
  'B-Builder': '条件规则与 JSON Schema 构建器族',
}

function buildFamilyAndNotes(audited) {
  const unitGroups = new Map()
  for (const row of audited) {
    if (!unitGroups.has(row.unitKey)) unitGroups.set(row.unitKey, [])
    unitGroups.get(row.unitKey).push(row)
  }
  for (const g of unitGroups.values()) {
    g.sort((a, b) => {
      const aPrimary = a.tokens.length === 1 && a.canonicals[0] && a.type.toLowerCase() === a.canonicals[0].toLowerCase() ? 0 : 1
      const bPrimary = b.tokens.length === 1 && b.canonicals[0] && b.type.toLowerCase() === b.canonicals[0].toLowerCase() ? 0 : 1
      return aPrimary - bPrimary || a.n - b.n
    })
  }

  const rowNotes = {
    100: "B-CRUD 已完成：crud canonical 56P（37 auto + 19 custom）/10E（7 自派 + 3 宿主鼠标；orderChange 未实现不宣称）/3 actions（submitQuickEdit/discardQuickEdit/cancelQuickEdit）/0S（styles 显式 []）；词包每语言 126 键（含 9 运行时键与 CRUD.column.label/name）；重写五页签面板为契约 refs + general autoCollect enlargeWithGallary，删除 CRUD_EVENTS/TYPE_EVENTS.crud/TYPE_EVENTS.crud2/BUILTIN_PLUGIN_EVENTS.crud，crud2 回退 generic；运行时新增 selectedChange 真实派发与 9 项 runtime 双语。",
    40: "B-Combo 已完成：combo canonical 76P（55 auto + 21 custom；FormItem G4 36 + 自有 40：items/columns/conditions/scaffold/addable/removable/draggable/minLength/maxLength/deleteApi/deleteConfirmText/multiple/flat/joinValues/delimiter/draggableTip/addButtonText/addButtonClassName/addattop/nullable/tabsMode/tabsStyle/tabsLabelTpl/lazyLoad/multiLine/noBorder/perPage/typeSwitchable/canAccessSuperData/strictMode/syncFields/syncDefaultValue/subFormMode/subFormHorizontal/itemClassName/itemsWrapperClassName/formClassName/mobileUI/deleteBtn/addBtn）/7E（add/delete/dragEnd/tabsChange + 3 宿主鼠标）/4 actions（addItem/clear/reset/setValue）/0S（styles 显式 []）；共享嵌套行片段 nested-row-properties.ts 先抽并复用；词包 153 键/语言；重写 buildComboPanel 为 contract refs + autoCollect；运行时 aria 改 env.translate（复用 core 键），add/delete/tabsChange/dragEnd payload 与 preventDefault 实测。",
    82: "B-Combo 已完成：input-table canonical 88P（66 auto + 22 custom；FormItem G4 36 + 自有 52：columns/items/scaffold/addable/removable/draggable/minLength/maxLength/deleteApi/deleteConfirmText/editable/needConfirm/copyable/copyData/copyBtnLabel/copyBtnIcon/showCopyBtn/addBtnLabel/addBtnIcon/editBtnLabel/editBtnIcon/updateBtnLabel/updateBtnIcon/deleteBtnLabel/deleteBtnIcon/confirmBtnLabel/confirmBtnIcon/cancelBtnLabel/cancelBtnIcon/showIndex/resizable/showTableAddBtn/showFooterAddBtn/footerAddBtn/childrenAddable/childrenColumnName/subAddBtnLabel/subAddBtnIcon/addApi/updateApi/perPage/deferApi/itemDraggableOn/matchFunc/tableLayout/toolbarClassName/rowClassName/rowClassNameExpr/valueField/resetValue/strictMode/canAccessSuperData）/20E（add/addConfirm/addSuccess/addFail/edit/editConfirm/editSuccess/editFail/delete/deleteSuccess/deleteFail/change/orderChange/rowClick/rowDbClick/rowMouseEnter/rowMouseLeave + 3 宿主鼠标）/10 actions（add/addItem/deleteItem/remove/delete/clear/reset/initDrag/cancelDrag/setValue）/0S；词包 211 键/语言含 5 个 runtime 键；重写 buildInputTablePanel 为 contract refs + autoCollect，序号/排序 aria/加载失败/重试提示双语。",
    153: "B-Combo 已完成：wizard canonical 21P（17 auto + 4 custom；自有 steps/mode/startStep/initApi/initFetch/initFetchOn/api/target/redirect/reload/name/wrapWithPanel/actionPrevLabel/actionNextLabel/actionNextSaveLabel/actionFinishLabel/actionClassName/stepsClassName/stepClassName/bodyClassName/footerClassName）/11E（inited/stepChange/change/stepSubmitSucc/stepSubmitFail/finished/submitSucc/submitFail + 3 宿主鼠标）/8 actions（next/prev/goto-step/step-submit/submit/reset/reload/setValue）/0S；词包 88 键/语言含 9 个 runtime 键；重写 buildWizardPanel 为 contract refs（initFetch 经 autoCollect），默认按钮/步骤标题/失败提示双语。",
    48: "B-KV 已完成：input-kv canonical 57P（40 auto + 17 custom；FormItem G4 36 + 共享键值 14 + 专属 7：valueType/keyPlaceholder/valuePlaceholder/keySchema/valueSchema/defaultValue/autoParseJSON）/6E（add/delete/dragEnd + 3 宿主鼠标）/3 actions（clear/reset/setValue）/0S（styles 显式 []）；词包 126 键/语言；新增 buildInputKvPanel 为 contract refs + autoCollect；运行时动作 setValue/reset 按 KV 表单对象经 pipeIn 转行值；add/delete 事件 payload、defaultValue/autoParseJSON/valueType/keySchema/valueSchema、唯一必填校验与动作实测。",
    49: "B-KV 已完成：input-kvs canonical 54P（38 auto + 16 custom；FormItem G4 36 + 共享键值 14 + 专属 4：keyItem/valueItems/valueIsArray/multiLine）/6E（add/delete/dragEnd + 3 宿主鼠标）/3 actions（clear/reset/setValue）/0S（styles 显式 []）；词包 120 键/语言；新增 buildInputKvsPanel 为 contract refs + autoCollect；结构化/扁平 _value/valueIsArray 数组序列化、keyItem/valueItems、重复键校验与动作实测。",
    41: "B-Builder 已完成：condition-builder canonical 42P（29 auto + 13 custom；FormItem G4 去 placeholder 35 + 自有 7：value/fields/formula/showNot/addBtnVisibleOn/addGroupBtnVisibleOn/resetValue）/3E 宿主鼠标/3 actions（clear/reset/setValue）/0S（styles 显式 []）；词包 89 键/语言；新增 buildConditionBuilderPanel 为 contract refs + autoCollect，value/fields/formula/resetValue 用 JSON customField，showNot/addBtnVisibleOn/addGroupBtnVisibleOn 自动控件；补齐 core en-US Condition.* 词条；嵌套规则/字段切换/公式/显隐表达式/动作实测。",
    96: "B-Builder 已完成：json-schema canonical 37P（26 auto + 11 custom；FormItem G4 去 placeholder 35 + 共享 value + schema）/3E 宿主鼠标/0S（styles 显式 []）；词包 78 键/语言（含 6 runtime）；共享 json-schema-properties.ts 的 value 规格；新增 buildJsonSchemaPanel（value/schema JSON customField）；对象/数组/枚举/布尔/数字渲染与写回、别名 jsonSchema 与 schema.value 播种、runtime 文案双语实测。",
    97: "B-Builder 已完成：json-schema-editor canonical 40P（28 auto + 12 custom；FormItem G4 去 placeholder 35 + 共享 value + definitions/rootTypeMutable/showRootInfo/disabledTypes）/3E 宿主鼠标/0S（styles 显式 []）；词包 91 键/语言（含 12 runtime）；新增 buildJsonSchemaEditorPanel（value/definitions/disabledTypes JSON customField）；结构与 items 类型编辑、definitions 预设、disabledTypes、rootTypeMutable/showRootInfo 默认隐藏/锁定与 runtime 文案双语实测。",
    51: "B-Editor 已完成：diff-editor canonical 41P（31 auto + 10 custom；FormItem G4 去掉 size/placeholder 34 + 自有 7：diffValue/language/options/editorTheme/size/value/resetValue）/6E（change/focus/blur + 3 宿主鼠标）/0S（styles 显式 []）；词包每语言 93 键；新增 DiffEditor.meta.ts/DiffEditor.locale.ts 与 buildDiffEditorPanel（options JSON、editorDidMount 在 NON_PROPERTY 明确不适用）；运行时不虚构专属文案。",
    52: "B-Editor 已完成：editor canonical 45P（33 auto + 12 custom；FormItem G4 去 size 35 + 自有 10：language/size/options/editorTheme/allowFullscreen/hideButtons/intellisense/editorDidMount/value/resetValue）/6E（change/focus/blur + 3 宿主鼠标）/0S；词包每语言 101 键；新增 Editor.meta.ts/Editor.locale.ts 与 buildEditorPanel（options JSON、intellisense pipe、editorDidMount 只读源码），全屏按钮双语 runtime 词包；语言别名保持注册表别名与 generic 事件回退。",
    77: "B-Editor 已完成：input-rich-text canonical 46P（32 auto + 14 custom：FormItem G4 36 + value/vendor/receiver/videoReceiver/fileReceiver/fileField/borderMode/options/buttons/readOnly）/4E（change + 3 宿主鼠标）/0S；词包每语言 91 键；TinyMCE 6.8.6 / Froala 3.1.1 按需动态 chunk，options/buttons/vendor/上传 form-data/base64/change 事件/静态 HTML 过滤/加载失败与上传失败双语；buildInputRichTextPanel 增 Editor/Upload 分组；saveAsUbb/options.* 入 NON_PROPERTY。",

    54: "B-Upload 已完成：input-excel canonical 46P（37 auto + 9 custom；FormItem G4 36 + 自有 10：value/resetValue/allSheets/parseMode/includeEmpty/plainText/parseImage/imageDataURI/maxLength/multiple）/4E（change + 3 宿主鼠标）/3 actions（clear/reset/setValue）/0S（styles 显式 []）；词包 zh/en 97 键；新增 InputExcel.meta.ts/InputExcel.locale.ts 与 buildInputExcelPanel（placeholder 保留 FormItem 键），运行时占位/解析/错误/拖拽提示收口为 InputExcel.runtime 双语并补 setData 走通 setValue。",
    55: "B-Upload 已完成：input-file canonical 71P（56 auto + 15 custom；FormItem G4 去 placeholder 35 + 共享上传片段 28 + 文件专属 8：btnLabel/drag/btnClassName/btnUploadClassName/downloadUrl/templateUrl/documentation/documentLink）/7E（change/remove/success/fail + 3 宿主鼠标）/1 action（clear）/0S；共享上传属性/事件/词包工厂 upload-properties.ts，词包含 Upload.runtime 共享与 InputFile.runtime 键；重写 buildInputFilePanel 为 contract refs + autoCollect；运行时硬编码文案全部双语化，success payload 对齐新上传值。",
    59: "B-Upload 已完成：input-image canonical 77P（60 auto + 17 custom；FormItem G4 去 placeholder 35 + 共享上传片段 28 + 图片专属 14：uploadBtnText/limit/frameImage/fixedSize/fixedSizeClassName/draggable/draggableTip/imageClassName/crop/dropCrop/initCrop/cropFormat/cropQuality/reCropable）/7E（change/remove/success/fail + 3 宿主鼠标）/1 action（clear）/0S；新增 buildInputImagePanel 为 contract refs（crop/limit/uploadBtnText JSON），file-only 字段不入契约并记 NON_PROPERTY；运行时图片上传/拖拽提示接入双语词包。",
    105: "B-DispCard 已完成：card canonical 33P（21 auto+12 custom：header/title/subTitle/description/desc/avatar/avatarText/highlight/href/blank/body/media/mediaPosition/actions/actionsCount/toolbar/itemAction/secondary/8 个 classNames/dragging/selectable/checkable/selected/hideCheckToggler/useCardLabel/checkOnItemClick）/3E 宿主鼠标/0S；媒体/头部/动作复杂配置走 JSON/只读卡，词包 51 键，新增 buildCardPanel。",
    106: "B-DispCard 已完成：cards canonical 17P（10 auto+7 custom：card/source/placeholder/title/header/footer/headerClassName/footerClassName/itemClassName/columnsCount/masonryLayout/selectable/multiple/checkOnItemClick/hideCheckToggler/checkAll/hideQuickSaveBtn）/8E（selected/selectedChange/rowClick/orderChange/quickEditSubmit + 3 宿主）/7 actions（select/selectAll/clearAll/initDrag/cancelDrag/setValue/submitQuickEdit）/1S（baseControlClassName + wrapperCustomStyle root/.vamis-node）；词包 74 键，新增 buildCardsPanel，旧 panels EXTRA_PROP_FIELDS 删除。",
    107: "B-DispCard 已完成：carousel canonical 20P（10 auto+10 custom：options/value/name/itemSchema/auto/interval/duration/width/height/controls/controlsTheme/animation/thumbMode/alwaysShowArrow/mouseEvent/loop/direction/icons/multiple/placeholder）/4E（change + 3 宿主）/3 actions（next/prev/goto-image）/0S；词包 52 键，新增 buildCarouselPanel。",
    112: "B-DispCard 已完成：each canonical 9P（4 auto+5 custom：value/source/name/items/body/placeholder/itemKeyName/indexKeyName/maxLength）/3E 宿主鼠标/1S（baseControlClassName，themeClass 挂载、SFC 未挂 wrapperClass 故 selectors 显式 []）；词包 21 键，重写 buildEachPanel，占位接 core placeholder.noData。",
    118: "B-DispCard 已完成：grid-nav canonical 14P（9 auto+5 custom：options/value/name/source/columnNum/square/center/border/reverse/direction/gutter/iconRatio/itemClassName/contentClassName）/3E 宿主鼠标/0S；词包 27 键，新增 buildGridNavPanel。",
    121: "B-DispCard 已完成：list canonical 20P（12 auto+8 custom：title/source/value/name/maxLength/listItem/placeholder/header/footer/headerClassName/footerClassName/itemClassName/innerClassName/itemAction/showIndexBar/indexField/indexBarOffset/selectable/multiple/checkOnItemClick）/4E（itemClick + 3 宿主）/7 actions（select/selectAll/clearAll/initDrag/cancelDrag/setValue/submitQuickEdit）/0S；词包 61 键，新增 buildListPanel。",
    42: "B-Date1 已完成（标准根 pnpm test 4284/4284）：input-date canonical（scenarioTypes 含 input-datetime/input-time）66P（49 auto+17 custom，FormItem 36+自有 30）/6E（change/focus/blur + 3 宿主）/0S；日期纯工厂 date-properties.ts 四单元共享；format/valueFormat/inputFormat/displayFormat/timeFormat/minDate/maxDate 等 30 自有字段入契约，timezone/showSeconds/native/strictMode 未消费入 NON_PROPERTY；词包 117 键，运行时复用 core 日期键；面板重写为 contract refs。",
    43: "B-Date1 已完成（标准根 pnpm test 4284/4284）：input-datetime 为 input-date scenario alias（canonicalType=input-date，同单元同状态），66P/6E/0S 与 canonical 共用，PANEL_ALIASES 映射 input-datetime→input-date 使右栏同专用面板；日期时间场景由 type 推导 displayFormat/timeFormat/placeholder 等运行时回退；词包与 canonical 共享同一 INPUT_DATE_LOCALES 117 键。",
    86: "B-Date1 已完成（标准根 pnpm test 4284/4284）：input-time 为 input-date scenario alias（canonicalType=input-date，同单元同状态），66P/6E/0S；时间场景 viewMode=time、格式 HH:mm(:ss) 与 timeConstraints 真实消费；PANEL_ALIASES 映射 input-time→input-date；词包共享 INPUT_DATE_LOCALES 117 键。",
    44: "B-Date1 已完成（标准根 pnpm test 4284/4284）：input-month 独立 canonical 66P/6E/0S（49 auto+17 custom，FormItem 36+自有 30），共用 InputDate.vue 与日期纯工厂，自建 buildInputMonthPanel 入 PANEL_BUILDERS；type=month 推导月份视图/显示格式/占位；词包 117 键（自有前缀 InputMonth）。",
    69: "B-Date1 已完成（标准根 pnpm test 4284/4284）：input-quarter 独立 canonical 66P/6E/0S，共用 InputDate.vue 与日期纯工厂，自建 buildInputQuarterPanel；type=quarter 推导季度视图/YYYY [Q]Q 格式；词包 117 键（自有前缀 InputQuarter）。",
    94: "B-Date1 已完成（标准根 pnpm test 4284/4284）：input-year 独立 canonical 66P/6E/0S，共用 InputDate.vue 与日期纯工厂，自建 buildInputYearPanel；type=year 推导年份视图/YYYY 格式，未消费的 min/max 种子入 NON_PROPERTY（统一 minDate/maxDate）；词包 117 键（自有前缀 InputYear）。",
    45: "B-Date2 已完成（标准根 pnpm test 4309/4309）：input-date-range canonical（scenarioTypes 含 input-datetime-range）66P（50 auto+16 custom，FormItem 35 去 placeholder+自有 31）/6E（change/focus/blur + 3 宿主）/0S；范围纯工厂 date-range-properties.ts 五单元共享；format/valueFormat/inputFormat/displayFormat/timeFormat/minDate/maxDate/minDuration/maxDuration/shortcuts/ranges/transform/disabledDate/joinValues/delimiter/extraName 等 31 自有字段入契约，placeholder/dateFormat/timezone/showSeconds/native/strictMode 未消费入 NON_PROPERTY；词包 112 键，运行时复用 core 日期键；面板重写为 contract refs。",
    46: "B-Date2 已完成（标准根 pnpm test 4309/4309）：input-datetime-range 为 input-date-range scenario alias（canonicalType=input-date-range，同单元同状态），66P/6E/0S 与 canonical 共用，PANEL_ALIASES 映射 input-datetime-range→input-date-range 使右栏同专用面板；日期时间场景由 type 推导 displayFormat/valueFormat/placeholder 等运行时回退；词包与 canonical 共享同一 INPUT_DATE_RANGE_LOCALES 112 键。",
    47: "B-Date2 已完成（标准根 pnpm test 4309/4309）：input-month-range 独立 canonical 66P/6E/0S（50 auto+16 custom，FormItem 35+自有 31），共用 DateRange.vue 与范围纯工厂，自建 buildInputMonthRangePanel 入 PANEL_BUILDERS；type=month 推导月份视图/YYYY-MM 格式/占位/默认快捷键；词包 112 键（自有前缀 InputMonthRange）。",
    70: "B-Date2 已完成（标准根 pnpm test 4309/4309）：input-quarter-range 独立 canonical 66P/6E/0S，共用 DateRange.vue 与范围纯工厂，自建 buildInputQuarterRangePanel；type=quarter 推导季度视图/YYYY-[Q]Q 显示与 YYYY-MM 存储/默认快捷键；词包 112 键（自有前缀 InputQuarterRange）。",
    87: "B-Date2 已完成（标准根 pnpm test 4309/4309）：input-time-range 独立 canonical 66P/6E/0S，共用 DateRange.vue 与范围纯工厂，自建 buildInputTimeRangePanel；type=time 推导时间视图/HH:mm 值格式/空快捷键，timeConstraints/timeFormat 真实消费；词包 112 键（自有前缀 InputTimeRange）。",
    95: "B-Date2 已完成（标准根 pnpm test 4309/4309）：input-year-range 独立 canonical 66P/6E/0S，共用 DateRange.vue 与范围纯工厂，自建 buildInputYearRangePanel；type=year 推导年份视图/YYYY 格式/默认快捷键；词包 112 键（自有前缀 InputYearRange）。",
    138: "B-DispText 已完成：tpl canonical 17P（10 auto+7 custom，含 tpl/html/text/raw/value/name/source、inline/wrapperComponent/showNativeTitle/maxLine、badge/popOver/popOverEnable/popOverEnableOn/textOverflow）/3E 宿主鼠标/0S；html 为 scenarioTypes alias 同单元同状态、禁止另建 html 契约键；词包 30 键，面板重写为 contract refs。",
    113: "B-DispText 已完成：html 为 tpl canonical 的静态 alias（canonicalType=tpl，同单元同状态），17P/3E/0S 与 Tpl 共用；PANEL_ALIASES 增 html→tpl 使右栏同专用面板，事件经 scenarioTypes 继承契约；无独立 HTML_CONTRACT 键。",
    109: "B-DispText 已完成：code canonical 11P（8 auto+3 custom，value/language/editorTheme/tabSize/wordWrap/lineNumbers/folding/customLang/maxHeight/name/source）/3E 宿主鼠标/0S；lineNumbers 支持 boolean/on/off/relative，editorTheme 含 vs/vs-dark/hc-black；词包 27 键，新增 buildCodePanel。",
    119: "B-DispText 已完成：json canonical 15P（12 auto+3 custom，value/source/levelExpand/placeholder/mutable/displayDataTypes/sortKeys/quotesOnKeys/ellipsisThreshold/enableClipboard/enablePathCopy/searchable/searchPlaceholder/virtualThreshold/name）/3E 宿主鼠标/0S；jsonTheme/iconStyle 未消费入 NON_PROPERTY；词包 39 键（含 13 runtime），新增 buildJsonPanel。",
    125: "B-DispText 已完成：markdown canonical 5P（2 auto+3 custom，value/name/source/src/options）/3E 宿主鼠标/0S；默认 HTML 转义、options.html 显式开启作者级原始 HTML；非 Error 失败兜底 Markdown.runtime.loadFailed 可响应切语言；词包 15 键，新增 buildMarkdownPanel。",
    111: "B-DispText 已完成：date/datetime/time/month 四个独立 canonical（同单元 unit:date+datetime+month+time），各 9P（8 auto+1 custom：value/name/format/displayFormat/valueFormat/fromNow/updateFrequency/placeholder/displayTimeZone）/3E 宿主鼠标/0S；共用 rest/StaticValue.vue 与 display-date 纯规格；无效日期复用 core Date.invalid 双语；词包各 19 键。",
    120: "B-DispText 已完成：link canonical 10P（8 auto+2 custom，href/name/body/blank/htmlTarget/title/disabled/icon/rightIcon/badge）/3E 宿主鼠标/0S；label/value/url 未消费入 NON_PROPERTY；缺省链接文案接 Link.runtime.label 双语；词包 22 键，新增 buildLinkPanel。",
    123: "B-DispText 已完成：mapping canonical 10P（5 auto+5 custom，name/value/map/source/placeholder/defaultValue/valueField/labelField/itemSchema/data）/3E 宿主鼠标/0S；map object 以 custom JSON 控件编辑且不字符串化，mapping legacy 别名保真；词包 20 键，面板重写为 contract refs。",
    134: "B-DispText 已完成：remark canonical 23P（16 auto+7 custom，content/title/body/label/icon/shape/placement/trigger/rootClose/delay/mouseEnterDelay/mouseLeaveDelay/mobileUI/popOverContainerSelector/tooltip 配置）/3E 宿主鼠标/0S；tooltip/delay 等复杂对象 custom 保真；词包 42 键，面板重写为 contract refs。",
    135: "B-DispText 已完成：search-box canonical 13P（11 auto+2 custom，name/placeholder/target/value/mini/enhance/clearable/searchImediately/clearAndSubmit/loading/loadingOn/mobileUI/history）/7E（search/change/focus/blur + 3 宿主鼠标）/0S；search prevented 阻止查询与历史写入，change/focus/blur 带真实 nativeEvent；词包 35 键，面板重写为 contract refs。",
    110: "B-DispBadge 已完成：color canonical 4P（3 auto+1 custom：value/name/defaultColor/showValue）/3E 宿主鼠标/0S；复用 rest/StaticValue.vue 颜色分支与 readValue；source/placeholder/tpl/format/kilobitSeparator 未消费入 NON_PROPERTY；词包 13 键，新增 buildColorPanel。",
    124: "B-DispBadge 已完成：number canonical 9P（6 auto+3 custom：value/name/precision/prefix/suffix/affix/percent/kilobitSeparator/unitOptions）/3E 宿主鼠标/0S；复用 rest/StaticValue.vue 数字分支与 numberDisplay，无效值复用 core Number.invalid 双语；percent 支持 true/false/小数位，unitOptions 为 JSON custom；词包 19 键，新增 buildNumberPanel。",
    114: "B-DispBadge 已完成：icon canonical 4P（3 auto+1 custom：icon/vendor/iconContent/badge）/3E 宿主鼠标/0S；icon 支持注册 SVG/FA 类/URL/对象（对象走只读卡）与 BadgeHost；缺失提示 Icon.runtime.missing 双语；词包 15 键，新增 buildIconPanel。",
    129: "B-DispBadge 已完成：progress canonical 15P（12 auto+3 custom：value/name/source/mode/showLabel/valueTpl/strokeWidth/stripe/animate/gapDegree/gapPosition/map/threshold/showThresholdText/progressClassName）/3E 宿主鼠标/0S；line/circle/dashboard 几何、map 档位与 threshold 实测，Progress.vue 未调 useCustomStyle 故 styles []；词包 33 键，重写 buildProgressPanel 为契约 refs。",
    132: "B-DispBadge 已完成：qrcode canonical 18P（16 auto+2 custom：value/name/source/placeholder/qrcodeClassName/codeSize/backgroundColor/foregroundColor/level/mode/imageSettings/eyeType/eyeBorderColor/eyeBorderSize/eyeInnerColor/pointType/pointSize/pointSizeRandom）/3E 宿主鼠标/0S；qr-code 为 scenarioTypes alias 同单元同状态，PANEL_ALIASES 加 qr-code→qrcode；超长文案复用 core QRCode.tooLong；imageSettings JSON 保真；词包 46 键，新增 buildQRCodePanel。",
    133: "B-DispBadge 已完成：barcode canonical 4P（2 auto+2 custom：value/name/source/options）/3E 宿主鼠标/0S；options 为 JSON custom 承载 format/width/height/lineColor 等全部 JsBarcode 配置，顶层 width/height 未消费入 NON_PROPERTY；词包 14 键，新增 buildBarCodePanel。",
    137: "B-DispBadge 已完成：status canonical 7P（2 auto+5 custom：value/name/data/placeholder/source/map/labelMap）/3E 宿主鼠标/0S；source>labelMap>DEFAULT 优先级与图标/色/placeholder 实测，默认 5 标签接 Status.runtime.* 双语，业务 source/labelMap 不翻译；词包 22 键，重写 buildStatusPanel 为契约 refs。",
    139: "B-DispBadge 已完成：tag canonical 11P（9 auto+2 custom：label/value/name/displayMode/color/icon/closeIcon/closable/checkable/checked/disabled）/4E（click/mouseenter/mouseleave/close 自派，SELF_CLICK/POINTER 豁免外层防双派）/0S；close nativeEvent 合成 type=close 对齐 Amis，data.label 真实 payload，禁用/可选中/三模式与主题 token 计算色实测；词包 29 键，新增 buildTagPanel。",
    104: "B-DispChart 已完成：calendar canonical 9P（4 auto+5 custom：value/name/format/valueFormat/schedules/scheduleClassNames/scheduleAction/largeMode/todayActiveStyle）/4E（change/click/mouseenter/mouseleave 自派，click/mouseenter/mouseleave 带 nativeEvent）/3 actions（clear/reset/setValue）/0S；DateCalendarPanel 透传 $event，calendar 加入 SELF_CLICK/POINTER 豁免防双派；词包 30 键，新增 buildCalendarPanel。",
    108: "B-DispChart 已完成：chart canonical 19P（11 auto+8 custom：api/config/chart/source/dataFilter/disableDataMapping/height/width/initFetch/replaceChartOption/name/interval/trackExpression/mapURL/mapName/chartTheme/data/unMountOnHidden/clickAction）/5E（init/click/mouseover/legendselectchanged/finished，click/mouseover 仅 DEFAULT_EVENT_PARAMS+数据域）/2 actions（reload/setValue）/1S（baseControlClassName + wrapperCustomStyle real computed default/hover/active）；chart 加入 SELF_CLICK_TYPES 防宿主 click 双派，4 条运行时文案 Chart.runtime.* 双语；词包 62 键，重写 buildChartPanel。",
    130: "B-DispChart 已完成：steps canonical 15P（10 auto+5 custom：steps/options/source/name/value/status/mode/labelPlacement/progressDot/iconPosition/mobileUI/iconClassName/titleClassName/subTitleClassName/descriptionClassName）/3E 仅宿主鼠标（无专有事件）/0S；options 为 steps 别名，status 支持字符串或对象映射，current 未读入 NON_PROPERTY；词包 31 键，重写 buildStepsPanel。",
    131: "B-DispChart 已完成：property canonical 9P（3 auto+6 custom：title/column/mode/separator/items/source/labelStyle/contentStyle/titleStyle）/3E 仅宿主鼠标/0S；title 复杂 SchemaNode 落只读卡，items/source 与三组 style 走 JSON custom；词包 22 键，重写 buildPropertyPanelBody。",
    136: "B-DispChart 已完成：sparkline canonical 7P（5 auto+2 custom：value/name/source/width/height/placeholder/clickAction）/3E 宿主鼠标（click 由自身 onClick 派发并带 nativeEvent，加入 SELF_CLICK_TYPES 防宿主双派）/0S；value 支持数字/对象数组，点击 prevented 阻止 clickAction；词包 18 键，新增 buildSparklinePanel。",
    141: "B-DispChart 已完成：timeline canonical 15P（11 auto+4 custom：items/source/reverse/direction/mode/itemKeyName/indexKeyName/name/itemTitleSchema/cardSchema/itemClassName/timeClassName/titleClassName/detailClassName/iconClassName）/3E 仅宿主鼠标/0S；items/source 支持数组/API/数据映射，itemTitleSchema/cardSchema 只读卡，detailCollapsedText 等未实现字段入 NON_PROPERTY；词包 33 键，新增 buildTimelinePanel。",
    142: "B-DispChart 已完成：shape canonical 9P（7 auto+2 custom：shapeType/paths/radius/width/height/color/stroke/strokeWidth/strokeType）/1E（click 自派，带 nativeEvent，shape 加入 SELF_CLICK_TYPES）/0S；radius 经输入管道保数字/表达式，paths JSON custom，shape alias 未读入 NON_PROPERTY；词包 24 键，新增 buildShapePanel。",
    143: "B-DispChart 已完成：slider canonical 6P（3 auto+3 custom：body/left/right/bodyWidth/canSwitch/mobileUI）/7E（leftShow/leftHide/rightShow/rightHide 自派 + 3 宿主鼠标）/0S；body/left/right 只读源码卡，mobileUI 由 overlayIsMobile 接 env 动态回退；词包 25 键，新增 buildSliderPanel。",
    88: "B-Opt3 已完成（标准根 pnpm test 4212/4212 与批次八项 Checklist 全过）：Transfer 契约 84P（62 auto+22 custom，FI 去 mode 35+Opt 10+自有 39）/6E（change/selectAll/deferLoadFinished + 3 宿主）/0S；selectAll prevented 被忽略仍发 change 写值、setData 直写而 doAction 派 change、子 Pane useTreeState 懒加载透传 deferLoadFinished 实测；multiple/clearable/mode 种子未按名生效入 NON_PROPERTY；默认结果表头 名称/值 等 5 键运行时词包化；词包 171 键",
    89: "B-Opt3 已完成（标准根 pnpm test 4212/4212 与批次八项 Checklist 全过）：TransferPicker 88P（66 auto+22 custom）/6E（change/focus/blur + 3 宿主）/0S；draftSchema 清 onEvent 使弹层草稿零外层事件，focus 先于宿主 click、确认 change→blur、change prevented 保持弹窗不关，change options/items 为 flatOptions 扁平候选叶子；modalMode/embed/pickerSchema/modalTitle 入 NON_PROPERTY，pickerSize/borderMode 与文档表对齐；词包 183 键",
    90: "B-Opt3 已完成（标准根 pnpm test 4212/4212 与批次八项 Checklist 全过）：TabsTransfer 80P（59 auto+21 custom）/7E（change/selectAll/tab-change/deferLoadFinished + 3 宿主）/0S；内层 onEvent 透传使 change/selectAll/deferLoadFinished 可发，自身 tab-change data.key 数字且 prevented 阻切；source 强制 undefined、statistics false、左标题插槽替代入 NON_PROPERTY，种子 maxTagCount 与 defaultSelectedIndex 未消费说明；兜底页签 全部 词包化；词包 175 键",
    91: "B-Opt3 已完成（标准根 pnpm test 4212/4212 与批次八项 Checklist 全过）：TabsTransferPicker 84P（63 auto+21 custom）/6E（change/focus/blur + 3 宿主）/0S；TransferPicker tabs=true 薄包装，弹层内层页签切换不冒泡外层 tab-change/change，确认外层 change→blur 并跨页签解析 flatOptions 标签，外层触发器 maxTagCount 折叠入 P；英文弹层兜底页签共享显示 All；词包 184 键",
    68: "B-Opt2 已完成（标准根 pnpm test 4167/4167 与批次八项 Checklist 全过）：Picker 契约 58P（44 auto+14 custom，FI 36+Opt 9+自有 13）/5E（change 含 value/option/selectedItems/items 无 options、itemClick 仅 item + 3 宿主）/0S；pickerSchema/modalMode/modalSize/embed/labelTpl 等弹层内嵌字段入契约，种子 searchable 与 autoComplete/creatable 外层未读入 NON_PROPERTY；词包 133 键",
    38: "B-Opt2 已完成（标准根 pnpm test 4167/4167 与批次八项 Checklist 全过）：InputCity 45P（34 auto+11 custom，FI 去 placeholder 35+Opt 4+自有 6）/4E（change 仅 value/[name] + 3 宿主）/0S；内置 cityData 不接 source/options/multiple，doAction 直写与 change prevented 本地 state 先改如实记录；请选择/搜索/空态词包化补 City.street en；词包 110 键（+运行时 1 键）",
    92: "B-Opt2 已完成（标准根 pnpm test 4167/4167 与批次八项 Checklist 全过）：InputTree 103P（76 auto+27 custom）/9E（change/itemClick/*Confirm×3/deferLoadFinished + 3 宿主）/0S；共享 useTreeField 树勾选/CUD/路径/懒加载全量核对，种子 clearable 未读入 NON_PROPERTY，nodeBehavior 默认 ['check'] 与 *Confirm 的 value 为当前值实测；词包 182 键（+共享运行时 6 键）",
    93: "B-Opt2 已完成（标准根 pnpm test 4167/4167 与批次八项 Checklist 全过）：TreeSelect 105P（77 auto+28 custom）/11E（change/focus/blur/itemClick/*Confirm×3/deferLoadFinished + 3 宿主）/0S；TreeSelect 自身 emitTreeEvent 与 useTreeField itemClick/*Confirm 分路、setData 直写 vs doAction 派 change、change prevented 菜单不收起实测；占位与清除/移除 aria 词包化；词包 187 键",
    65: "B-Opt2 已完成（标准根 pnpm test 4167/4167 与批次八项 Checklist 全过）：NestedSelect 59P（47 auto+12 custom，checkAll defaultValue true）/6E（change/focus/blur + 3 宿主）/0S；双 scoped 注册（optionsControl api 先注册被 getComponentById 命中）分路实测，popOverContainerSelector 未绑 container 入 NON_PROPERTY；修复 noResult 缺键字面量缺陷；cascader-select 保持 absent/generic 边界且运行时 change 可用；词包 125 键（+运行时 1 键）",
    35: "B-Opt2 已完成（标准根 pnpm test 4167/4167 与批次八项 Checklist 全过）：ChainedSelect 47P（35 auto+12 custom）/4E（change 仅 value/[name] + 3 宿主）/0S；逐级单选路径 joinValues/delimiter、labelField/multiple/extractValue/resetValue/clearable 种子未读入 NON_PROPERTY，prevented 同时阻写与关菜单；词包 111 键",
    62: "B-Opt2 已完成（标准根 pnpm test 4167/4167 与批次八项 Checklist 全过）：LocationPicker 41P（30 auto+11 custom）/4E（change 仅 UI 清除 + 3 宿主）/0S；不接在线地图 SDK，ak/coordinatesType/autoSelectCurrentLoc 种子入 NON_PROPERTY，真实 onlySelectCurrentLoc/getLocationPlaceholder 入 P，清除钮 stopPropagation 与根点击冒泡区分实测；core en 补 LocationPicker 2 键；词包 108 键",
    78: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：106P（76 auto+30 custom，FormItem 36+Options 18+自有 52）/10E（change/focus/blur/addConfirm/editConfirm/deleteConfirm/deferLoadFinished+3 宿主，scenarioTypes ['multi-select'] 使 alias 同走契约事件与属性）/0S；共享 optionsControl 序列化与 clear/reset 派 change、setValue 直写差异实测，CUD *Confirm 的 value 为当前值、item 为操作项且 prevented 阻接口与写值，deferLoadFinished tree 懒加载真实派发；默认全选/无结果/汇总与 3 个下拉子面板固定文案接词包并双语实测；词包 208 键，专用手写面板已重写为契约引用+单个 options list-items",
    37: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：57P（42 auto+15 custom，FormItem 去 placeholder 35+Options 10+自有 12）/5E（change+addConfirm+3 宿主，无 focus/blur/editConfirm/deleteConfirm）/0S；optionsMultiple 对 checkboxes 恒 true、clearable/searchable 等未接 UI 字段入 NON_PROPERTY 不做假开关；默认 joinValues true 拼串、joinValues:false 值数组/对象数组、0 值选项、全选与三态、addConfirm 弹窗真实派发及 prevented 已测；Checkboxes.selectAll/placeholder.noOption 复用 core 词包双语；词包 126 键，新建静态专用 builder 替代 className 裸回退",
    72: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：50P（38 auto+12 custom，FormItem 去 placeholder 35+Options 7+自有 8）/4E（change+3 宿主）/4S（radiosControlClassName 3 态+2 selector、radiosClassName 3 态、radiosCheckedInnerClassName 3 态、radiosShowClassName 1 态）；formateCheckThemeCss 覆盖直接 checked themeCss 两键入 NON_PROPERTY 不建假区，Chromium getComputedStyle 4 区域/3 态/selector/卸载清理与编辑器 font-size 26px undo/redo 全过；label 原生双 click 冒泡经 TDD 最小修复单次宿主 click 与 change；joinValues/extractValue 全 false 写整项 option 对象实测；词包 126 键",
    34: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：59P（45 auto+14 custom，FormItem 36+Options 10+自有 13）/4E（change+3 宿主）/0S；btnLevel/btnActiveLevel 选项值复用 ACTION_PROPERTIES level 值源并共用本组件选项 labelKey，activeVariant 优先级（btnActiveLevel 优先于 btnClassName 反推 level）实测，single clearable 重击清空与 fallback buttons 内嵌按钮 0 组 change 已核；placeholder 仅 options 与 buttons 双空时显示如实记录；源码无固定自然语言文案，业务 label 不译；词包 135 键，重写原手写 builder 并移除未再调用的 selectBtnLevel 无遗留重复",
    61: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：56P（42 auto+14 custom，FormItem 36+Options 10+自有 10）/4E（change+3 宿主）/0S；itemSchema 走 SchemaRenderer 模板（extra-data 为 option）、activeItemSchema 仅非静态激活卡生效、内嵌 a/button 目标点击不触发 ListSelect toggle 实测；submitOnDBClick 在 toggle 后调父 form.submit 派发表单自身 submit 事件而非 ListSelect 专有事件；ownsStatic 下卡片取 selected、无 label 静态回退 ListSelect.runtime.optionIndex 双语（自然 RED 后 GREEN）；词包 122 键，重写原手写面板并保留 options list-items",
    73: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：47P（34 auto+13 custom，FormItem 去 placeholder 35+Options 6+自有 6 含 readOnly）/4E（change+3 宿主，ECharts click 回调未传 native 故 change context 无 nativeEvent）/0S；ECharts series pie 扇区点击排除 legend/bar/禁用项/locked，clearable 重击清空与 showTooltipOnHighlight highlight/showTip 实测；chartRuntime.ts loadChartRuntime 补 CJS default-only 归一化修复 5173 文档页 echarts.init undefined 静默空饼图（Chart.vue 同受益），真实鼠标点扇区与重拍饼图截图验证；静态摘要 label：百分比 不译；词包 117 键",
    83: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：54P（41 auto+13 custom，FormItem 36+Options 8+自有 10）/6E（change/focus/blur+3 宿主）/0S；controlSchema 强制 multiple:true 故 multiple/creatable 入 NON_PROPERTY（始终自由录入、allowCreate 未读亦入 NON_PROPERTY），max/maxTagLength/maxTagCount 整数保 0、enableBatchAdd 按 separator 切分；blur 先于合并草稿 change 且 blur 载荷含预览值、chip 删除与清空 @click.stop 不冒泡宿主 click、UI change 有监听时 prevented 阻写；源码双 scoped 注册（optionsControl api 先于自身 scopedApi）导致同名 getComponentById 命中前者已如实分路实测；Tag.placeholder/Tag.tip/remove/clear 复用 core 词包；词包 125 键",
    64: "B-Opt1 已完成（标准根 pnpm test 4115/4115 与批次八项 Checklist 全过）：46P（32 auto+14 custom，FormItem 去 placeholder 35+Options multiple 1+自有 10）/4E（change 载荷仅 value+同名键无 options/items/selectedItems+3 宿主）/0S；值形状为列优先二维 MatrixCell 数组（外层列 x 内层行 y，合并 {...col,...row,checked} 与 Amis value[x][y] 同构），multiple:false 下 singleSelectMode cell/row/column 互斥、xCheckAll 行全选/yCheckAll 列全选三态（partial 点击先清行再点全选）实测；doAction clear（写空串）/reset/setValue 直写不派 change；textAlign CSS 特异性 TDD 修复后 left/center/right Chromium 计算值生效，justify 无规则入 NON_PROPERTY；非 Error source 失败横幅 MatrixCheckboxes.runtime.loadFailed 双语；词包 125 键，columns/rows 各 1 个 list-items",
    32: "B-FormB2 已完成（标准根 pnpm test 4051/4051、Chromium 44/44 与批次八项 Checklist 全过）：54P（40 auto+14 custom，G4 36+18 自有）/3E（仅 3 宿主鼠标，onEvent 透传 Combo 的 add/delete/dragEnd 记 owner 不复制 Combo 清单）/0S；inputArrayComboSchema 强制 flat:true/multiple:true/multiLine:false 入 NON_PROPERTY，扁平行数组（含空串项）与 item Schema 只读保真；新增按钮经 Combo.add 双语；专用面板与 A/B（B-only draggableTip）全过；词包 86 键",
    50: "B-FormB2 已完成（与 formula 独立 canonical 不合并，标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：46P（34 auto+12 custom，G4 36+10 自有）/4E（change value+同名字段无 nativeEvent、prevented 阻写 store 但弹窗按源码乐观关闭已记；外加 3 宿主鼠标）/0S；value/separator 公式原文 trimContents:false 保首尾空格，variables/functions 只读不字符串化且 ${varList} 源解析、混合模式包装 ${} 与 evalMode:false 模板实测；FormulaEditor.* 与 Condition.formula_placeholder 英文补齐并经运行时包注册；Amis 未接字段 variableMode/header/btnSize/borderMode/inputSettings 等入 NON_PROPERTY；完整编辑器路径与 A/B（B-only title + level.dark + mouseleave）全过；词包 104 键",
    56: "B-FormB2 已完成（独立 canonical，标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：11P（10 auto+1 custom，5 个 G4 字段子集 name/disabled/disabledOn/visible/visibleOn + id/formula/value/condition/initSet/autoSet）/0E（events:[]，0 宿主鼠标）/0S；不挂 FormItem 外壳故不复制 label/description/placeholder/校验清单；extras/rest.ts 补 wrap:false（registry:gen 已同步）对齐 Amis @FormItem wrap:false 与设计文档，运行时实测 0 包裹 DOM（原空 .vamis-node 经 TDD RED 消除）且 initSet/autoSet/condition/NaN→0/doAction target 重算与语法错误 onDiagnostic 保留初值均实测；Chromium 公式页两侧均无自身标签行；专用面板与 A/B（B-only condition）全过；词包 65 键",
    60: "B-FormB2 已完成（标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：38P（26 auto+12 custom，G4 去 placeholder 35+body/controls/validationConfig 3 自有）/3E（仅 3 宿主鼠标，0 专有事件，子项 change 不触发组 change 实测）/0S；body 优先于 controls 回退、非 action 子项强制 label:false 而按钮子项保留 label、validationConfig errorMode full/partial 类与 delimiter 连接聚合错误（(1)子项label 格式）实测；复杂 body/controls/validationConfig 只读卡不字符串化；专用面板替代实测 className+状态裸回退与 A/B（body/controls B-only）全过；词包 69 键",
    74: "B-FormB2 已完成（标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：48P（36 auto+12 custom，G4 去 placeholder 35+13 自有；value 后改 custom 自然小数输入修掉面板 2.0000000000 补零并经 RED/GREEN 验证）/4E（change value+同名键无 nativeEvent、prevented 不写值 + 3 宿主鼠标，星 click 冒泡宿主 click 一次已记）/0S；手写 buildInputRatingPanel 手写项清零改契约 ref；半星像素点击 2.5、重击清 0 vs doAction clear 写空串差异、doAction reset/setValue、texts/colors 阈值映射与 textPosition 全实测；运行时无内置自然语言固定文案；完整编辑器与 A/B（B-only textClassName + textPosition.left + mouseleave）全过；词包 86 键",
    75: "B-FormB2 已完成（标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：54P（39 auto+15 custom，G4 去 placeholder 35+19 自有；marks 对象只读，parts 数字可编数组只读，min/max/step 数值/表达式文本管道）/6E（change/focus/blur + 3 宿主鼠标；focus/blur 仅 showInput 输入框触发而非滑块拖动，均实测无 nativeEvent）/0S；单值 number 与 0、双值 joinValues 拼接串、joinValues:false {min,max} 对象与 extraName 拆写两数值而事件 value 为 [min,max] 数组实测；step 小数位决定精度（顶层 precision 未读入 NON_PROPERTY）、tipFormatter 仅函数守卫、清空 aria 改复用 core clear 双语；专用面板与 A/B（B-only showInputUnit + focus + tooltipPlacement.bottom）全过；词包 101 键",
    76: "B-FormB2 已完成（标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：39P（29 auto+10 custom，G4 36+value/options/resetValue 3 自有；options custom 文本保留显式空串、数组当前值回退只读）/4E（change + 3 宿主鼠标；Vamis emitChange 真实 runOnEvent 与 Amis 原版无 dispatchEvent 的差异已记 owner）/0S；freq:count 字符串与空串/0 挂载不被覆写（schema.value:0 表单初值保 number 0，value:\"\" 按 applyFormItemDefaults 规则不入 store 但 select 显示空），切周期写裸 freq 串、count slider 写 freq:num；单位 8 档/不支持/默认占位词包 Repeat.* 双语与宿主预设覆盖实测，business placeholder 不译；A/B（B-only resetValue + mouseleave）全过；词包 83 键",
    79: "B-FormB2 已完成（标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：53P（41 auto+12 custom，G4 36+17 自有；form Schema/value 对象或数组/resetValue 只读不字符串化）/3E（仅 3 宿主鼠标，增删改/拖拽/doAction 均无专有 change，实测全程 0 change）/0S；multiple false 对象与 true 对象数组、labelField 摘要剥 HTML 与 btnLabel 模板优先级、min/max 增删限制、弹层确认合并保留未列字段而 cancel 不写、doAction clear([]/undefined)/reset/setValue 原形状透传全实测；lazyLoad/scaffold/顶层 body/controls 在 SFC 未读入 NON_PROPERTY 并如实注明 Amis 差异；静态摘要分隔符接 SubForm.staticSeparator 双语，复用 SubForm.* 与 delete 键；完整编辑器路径（labelField 写画布行摘要）与 A/B（B-only draggableTip）全过；词包 86 键",
    98: "B-FormB2 已完成（标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：48P（39 auto+9 custom，G4 去 placeholder 35+13 自有；bgColor 与 Amis 兼容拼写 ebmedCancelLabel 入契约，backgroundColor/fullScreen/uploadApi/按钮 icon 字段未消费或未接入 NON_PROPERTY）/4E（change 仅 confirm 派、prevented 不写值且内嵌弹窗保持打开 + 3 宿主鼠标）/0S；Chromium 真实 Pointer 绘制/撤销不写值、确认导出真实 PNG dataURL 并写 store、clear 与预览删除写 undefined 不派 change、弹窗 cancel 不写不派全实测；Signature.* 英文补 core 与运行时包，预览删除 aria-label=\"close\" 改复用 Dialog.close；作者按钮 label 优先于词包且不翻译；完整编辑器（embed 切换 visibleOn 与画布 px 宽）与 A/B（B-only embedBtnLabel）全过；词包 90 键",
    99: "B-FormB2 已完成（标准根 pnpm test 4051/4051 与批次八项 Checklist 全过）：41P（31 auto+10 custom，G4 去 placeholder 35+value/length/masked/readOnly/separator/resetValue 6 自有）/5E（change/finish + 3 宿主鼠标；focus/blur 无组件 runOnEvent 不伪造）/0S；length 正整数 editorPrecision:0 默认 6，masked 切 password，separator 模板含 index/character 保原文；仅 commitText 派 change（prevented 阻写值与焦点移动）并在填满时按 change→finish 顺序（input 防抖 250ms 落盘实测说明）、Backspace/粘贴/IME 输入框焦点行为与 doAction clear/reset/setValue 直接 setValue 不派 change 的边界均实测；种子 gap 未读入 NON_PROPERTY；value 字符串前导 0 保真且 init-only 默认语义已注明；A/B（B-only resetValue + finish）全过；词包 79 键",
    36: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：46P（32 auto+14 custom，G4 去 placeholder 35 项 + 11 自有，零 Options 多选混入）/4E（change 载荷 value+同名字段且无 nativeEvent + 3 宿主鼠标）/styles:[]；旧手写 text/sw 删除，trueValue/falseValue 保型支持字符串/0/false/null，clear 写空串不派 change；词包 84 键',
    39: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：44P（34 auto+10 custom，36 G4 + format/allowCustomColor/clearable/presetColors/value/resetValue/mobileUI/popOverContainerSelector 8 项；closeOnSelect SFC 未读入 NON_PROPERTY）/3E（仅宿主鼠标，0 专有 change）/0S；桌面预设/移动缓冲确认取消/容器选择器实测，默认占位与清除 aria 本地化（复用 InputText.runtime.clear）；词包 81 键',
    58: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：最小 field owner 契约 5P（name/value/clearValueOnHidden/visible/visibleOn，4 auto+1 custom）/0E（events:[]）/0S；不塞 FormItem label/mode 外壳，Form 初始化与 clearHiddenFormValues 实测，wrap:false 运行时 0 包裹 DOM 0 宿主事件；新建专用面板；词包 59 键',
    63: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：最小契约 4P（name/length/visible/visibleOn 全 auto，length editorPrecision:0 整数显示）/0E/0S；extras/rest.ts 补 wrap:false（registry:gen 已同步）对齐 Amis 且运行时零 DOM 元素与 0 宿主事件，空值生成/length 截取/非空保留/清空重生成实测；buildUuidPanel 改契约 ref；词包 59 键',
    66: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：54P（38 auto+16 custom，36 G4 + 18 自有含 big/unitOptions；顶层 unit 源码 0 读取入 NON_PROPERTY）/6E（change/focus/blur 源码不传 native 故 dataSchema 无 context，加 3 宿主鼠标）/0S；显式 0 保留、step:0 运行回退 1 已记录；showAsPercent 需 suffix=%、单位写字符串、doAction 仅 clear/reset/setValue（无 focus）实测；词包 99 键',
    71: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：46P（32 auto+14 custom，G4 去 placeholder + 11 自有）/4E（change 无 nativeEvent + 3 宿主）/0S；按源码 onToggle(!checked) 切换、prevented 不写值、Combo onRadioChange 返回 false 在 change 前阻断；新建专用面板，哨兵保型支持 0/false/null；词包 84 键',
    80: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：47P（34 auto+13 custom，size 单源 options md/sm）/4E（change + 3 宿主）/0S；prevented 不写 store 且回退原生 input.checked，loading/loadingOn 锁交互，doAction 写值不派 change；静态兜底复用 core Switch.on/off 双语，业务 onText/offText/option 不译且 Schema 型 onText 只读卡；词包 86 键',
    81: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：37P（24 auto+13 custom，G4 去 static* 29 项 + 8 自有）/3E（canonical static 仅 3 宿主鼠标；不列 scenarioTypes，static-tpl/static-image 保持 generic/none 回退）/0S；quickEdit/quickSaveItemApi 与 resetOnFailed、popOver、copyable 实测，QuickEditHost aria 复用 core Select.edit；词包 78 键',
    85: 'B-FormB1 已完成（标准根 pnpm test 3885/3885 与批次八项 Checklist 全过）：47P（38 auto+9 custom，36 G4 + 11 自有）/6E（change/focus/blur dataSchema 含 nativeEvent + 3 宿主）/0S；输入 prevented 回滚 DOM 不写值、blur 先 trim 后派发且 blur prevented 不回滚、清空按钮写 resetValue 带 undoStack/Ctrl+Z 而 doAction clear 写空串无事件；清除 aria 复用 InputText.runtime.clear；词包 89 键',
    2: 'B-L01 实现与证据已交付：4 属性（3 auto + 1 custom，wrapperBody 布尔 defaultValue 提示不落库）+ 1 baseControlClassName 样式区域（3 态/2 selector）+ 3 宿主事件；默认 div display:contents 样式落 body、wrapperBody:false 有样式外壳成真实盒子经 Chromium getComputedStyle 实证；词包 16 键，运行时内置文案无；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    5: 'B-L01 实现与证据已交付：7 属性（4 auto + 3 custom，含 mobile 窄屏覆盖对象只读与 justify 8/alignContent 8 完整 Amis 枚举）+ 1 样式区域（3 态/2 selector）+ 3 宿主事件；375px 视口 mobile.direction computed 覆盖已实证；词包 45 键，运行时文案无；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    6: 'B-L01 实现与证据已交付：新建专用契约引用面板替代物料残缺 fallback（5 属性 3 auto + 2 custom，valign 经自动收集一次）+ 根 1 样式区域（3 态/2 selector）+ 3 宿主事件；列 themeCss/wrapperCustomStyle/columnClassName 等属 columns[i] 内嵌 owner（需列 id 注入）不建伪 canonical；词包 30 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    7: 'B-L01 实现与证据已交付：新建专用契约引用面板替代动态标量 fallback（7 属性全种子：cols number auto + 5 个 string/number union customField input-text 数字保型 + grids 只读源码）+ 显式空样式 styles: []（运行时不挂 useCustomStyle，未伪造管道）+ 3 宿主事件；词包 15 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    8: 'B-L01 实现与证据已交付：新建专用契约引用面板替代动态标量 fallback（7 属性：gap/align/valign 枚举 + subFormMode 含空串继承项驱动子表单项类名 + columns/body/subFormHorizontal custom 只读）+ 显式空样式 + 3 宿主事件；列宽/mode 等属列项内嵌配置；词包 33 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    13: 'B-L01 实现与证据已交付：4 属性（size 6 档含 xl 覆盖运行时全集、wrap defaultValue 提示、innerClassName、body 只读）+ 显式空样式（Wrapper.vue 无 useCustomStyle，Amis 亦无 themeCss）+ 3 宿主事件；style 同时落外层 .vamis-node 与内层 innerStyle 已记录 owner，disabled 经 props 透传子项；词包 18 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    15: 'B-L01 实现与证据已交付：唯一业务字段 items array/custom 只读（首个 visibleOn 命中项 body 渲染与 disabled props 透传已实证，schema.activeIndex 未被 SFC 读取故不声明）+ 1 样式区域（3 态/3 selector 含 .vamis-switch-container__body）+ 3 宿主事件；词包 13 键；Amis 侧无 switch-container 路由正文已如实记录截图；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    11: 'B-L01 实现与证据已交付：20 属性（14 auto + 6 custom，核清 themeCss 5 key 与作者 headerTitleControlClassName 等 10 个顶层类名/色档字段分层）+ 5 真实样式区域全 5 态（6 selector）+ 3 宿主事件；Panel.collapse 保持 core/env 翻译不重复打包；title 联合 customField 字符串/数字/对象分流；词包 50 键，Chromium 5 区域×5 态与 5 selector 计算值全过；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成',
    9: 'B-L02 canonical pagination 19 属性（17 auto + layout/perPageAvailable 2 只读，补齐 mobileUI/buttonType/name/popOverContainerSelector）/4 事件（change data.page/perPage/dir + 3 宿主鼠标）/空样式；静态 alias pager 不列 scenarioTypes 保持 generic 三事件回退不误继承 change，属性经 canonical 索引解析，宿主 events/[] 优先；core Pagination.* 键单源复用，标准根 pnpm test 3552/3552 与批次八项 Checklist 全过，单元已完成',
    10: 'B-L02 canonical pagination-wrapper 9 属性（8 auto + body 只读）/3 宿主鼠标事件（无专有 change，内嵌 Pagination 仅 Vue page-change 更新本地切片实测 0 wrapper change）/空样式；固定空态 请配置内容 接运行时词包 PaginationWrapper.placeholder 支持双语/宿主覆盖/双实例；新建专用面板替代实测残缺 fallback，标准根 pnpm test 3552/3552 与批次八项 Checklist 全过，单元已完成',
    12: 'B-L02 canonical tabs 重型契约：24 属性（19 auto+4 custom+onSelect readonly，tabs 保留单个 list-items-editor 专用编辑器）/5 事件（change value=key、delete value=key + 3 宿主鼠标）/顶层 3 真实样式区域（title 4 态无 active、toolbar/content default，4 selector 项）与嵌套 tabs[i].themeCss.panelControlClassName owner 分离并经 Chromium 计算值验证；默认 Tab N 与 more 文案接运行时 i18n（more 复用 core 键，Tabs.close 复用 core），标准根 pnpm test 3552/3552、Chromium 42/42 与批次八项 Checklist 全过，单元已完成',
    14: 'B-L02 canonical portlet 12 属性（9 auto+3 custom，补齐非种子 linksClassName/tabsMode/activeKey）/4 事件（change value=key + 3 宿主鼠标）/空样式；styleToComponent:true 内联 style 落根 div[data-vamis-portlet] owner 核清，无 title 默认 Tab N 接 Portlet.defaultTabTitle 运行时词包双语与宿主覆盖，新建专用面板替代 fallback，标准根 pnpm test 3552/3552 与批次八项 Checklist 全过，单元已完成',
    1: 'B-PageSvc 已完成：page canonical 31P（18 auto+13 custom；regions 保留专用 checkbox、initFetchOn 由 autoCollect 收集），6E（init/inited/pullRefresh + 3 宿主鼠标；inited 补 error 字段并去掉伪 nativeEvent，pullRefresh prevented 阻止 reload，init prevented 阻止初始化请求），2 actions，6 个真实 themeCss 区域（5 态 + root/5 页面区域 selectors）；PagePlugin 改用 buildPagePanel + contractPanelLayout；旧 TYPE_EVENTS.page/BUILTIN_PLUGIN_EVENTS.page 与 pagePanel 删除；真实 VamisEditor 31 字段写回 undo/redo、A/B 与运行时事件/样式/i18n 全过',
    17: 'B-PageSvc 已完成：app canonical 25P（15 auto+10 custom；showFullBreadcrumbPath 由 autoCollect 收集），4E（init + 3 宿主鼠标），4 actions（reload/refreshSchema/reloadSchema/setValue），显式 styles:[]（App.vue 未调用 useCustomStyle）；新增 buildAppPanel；运行时 init 去伪 nativeEvent、prevented 阻止菜单加载，加载中/页面不存在/面包屑 aria 接入 App.runtime.* 双语；真实 VamisEditor 25 字段写回 undo/redo、A/B 与运行时测试全过',
    23: 'B-PageSvc 已完成：service canonical 15P（7 auto+8 custom；silentPolling 由 autoCollect 收集），6E（init/fetchInited/fetchSchemaInited + 3 宿主鼠标；emitServiceEvent 改用真实 createVamisEvent/eventEvalData 并支持 init prevented），3 actions（reload/rebuild/setValue），显式 styles:[]（Service.vue 未调用 useCustomStyle）；新增 buildServicePanel；运行时错误文案接入 Service.runtime.* 双语并保留 messages.fetchFailed 覆盖；真实 VamisEditor 15 字段写回 undo/redo、A/B 与运行时测试全过',
    101: 'B-TABLE 已完成（标准根 pnpm test 与批次八项 Checklist 全过）：table canonical 56P（38 auto+18 custom；columns 共享 list-items-editor、lazyRenderAfter/combineFromIndex/popOverContainerSelector 由 autoCollect 收集，columnsTogglable/reUseRow sentinel、combineNum 数值/表达式管道，外观页保留 4 个类名分组契约引用）/15E（12 自派：selectedChange/columnSort/columnSearch/columnFilter/columnToggled/orderChange/rowClick/rowDbClick/rowMouseEnter/rowMouseLeave/quickEdit/quickEditSubmit + 3 宿主鼠标；static-table 经 scenarioTypes 继承）/9 actions（select/selectAll/clearAll/initDrag/cancelDrag/submitQuickEdit/toggleExpanded/setExpanded/setValue）/styles:[]；词包 195 键/语言',
    102: 'B-TABLE 已完成：table2 canonical 43P（26 auto+17 custom；columns 共享编辑器、itemDraggableOn/indentSize/showBadge/perPage 由 autoCollect 收集，columnsTogglable sentinel，title/footer/placeholder/loading 对象回退只读卡，结构字段 JSON）/15E（selectedChange/columnSort/columnSearch/columnFilter/columnToggled/orderChange/rowClick/rowDbClick/rowMouseEnter/rowMouseLeave/quickEdit/quickSaveSubmitted + 3 宿主鼠标）/7 actions（select/selectAll/clearAll/expand/initDrag/submitQuickEdit/setValue）/styles:[]；词包 183 键/语言',
    103: 'B-TABLE 已完成：table-view canonical 8P（4 auto+4 custom；width/padding numericStringOut 数字保型、borderColor autoCollect、trs/cols JSON）/3E（仅 3 宿主鼠标）/0 actions/styles:[]；共享 TableView 列视图能力片段 16 项（column 2 / row 4 / cell 10）；词包 37 键/语言',
    3: 'B-L02 拆为两份独立 canonical：collapse 16 属性（10 auto+6 custom，disabled 归公共状态组）/6 事件（change+expand+collapse+3 宿主鼠标）/空样式 + 复用 core Panel.collapse 折叠回退；collapse-group 7 属性（含非种子 accordions）/4 事件（仅 change+3 宿主鼠标，不虚构 expand/collapse）/空样式。实测子 change/collapse 先于 group change、group change 不双派、prevented 路径差异；两份独立契约均入 DEFAULT_ENTRIES，标准根 pnpm test 3552/3552、Chromium 42/42 与批次八项 Checklist 全过，单元已完成',
    4: '独立 canonical divider 契约已落地：7 种子属性（6 auto + title schema/custom，title customField 支持字符串/数字输入、对象/数组只读源码不字符串化，均无 defaultValue 由 core 动态回退）+ titleWrapperControlClassName/titleControlClassName 2 个 default 样式区域（无 selectors）+ click/mouseenter/mouseleave 3 宿主事件契约；非契约字段归 DIVIDER_NON_PROPERTY_FIELDS 与公共组，运行时内置文案无；A/B 与 B→A→B 深等保真、Chromium 14/14 与标准根 pnpm test 3264/3264 通过，八项 Checklist、#4 与 unit:divider 已完成',
    16: '已入契约 48 个属性（31 auto + 17 custom 只读+源码；含 39/40 种子属性，link 由 url 槽位与 actionJumpUrl 回退覆盖）与 9 个非种子运行时字段，target/copy/content/onEvent/状态组/样式通道等经 ACTION_NON_PROPERTY_FIELDS 显式 owner 覆盖；3 个事件契约化，className 与 iconClassName 2 个样式区域及 hover/active 伪类计算值、CSS 编辑器改写经 Chromium 实证；Action.runtime.failed/countDown 与 Toast.fallback/Action.requestFailed 三处运行时回退已双语并经 SDK updateProps 验证，完整 Action A/B 与真 Action.vue B→A→B 深等保真通过；八项 P-ACT Checklist 全部已勾，标准根 pnpm test 3208/3208 通过，Action/Button 单元已完成',
    18: '与 #16 action 共享 canonical action 契约（button 为 RENDERER_DEFS alias）：48 个属性（39/40 种子 + 9 非种子）与 className/iconClassName 2 个样式区域已契约化，面板无手写重复属性/options，3 处运行时回退文案与完整 A/B、B→A→B 保真已实证；根 pnpm test 3208/3208 通过，已与 #16 同步标记已完成',
    19: 'B-F01 已完成：7P（5 auto+2 custom）/3 宿主鼠标事件/空 styles:[]；buttons/body 共享片段，btnLevel/size 复用 Action options 值真源；btnActiveLevel/btnClassName/btnActiveClassName 经审计 Vamis 未消费归 NON_PROPERTY；btnLevel/size/vertical/tiled 写回画布与 undo 通过；标准根 pnpm test 3740/3740 与批次八项 Checklist 全过',
    20: 'B-F01 已完成：12P（8 auto+4 custom，补 tooltipPosition/4 个类名/popOverContainerSelector）/3 宿主鼠标事件/空 styles:[]；styleToComponent:true 使 style 落内层根 .vamis-breadcrumb、className 落外层 .vamis-node；tooltip 延迟 300ms 为 SFC 固定非 schema 字段；Chromium 实测下拉、截断 tooltip、分隔符与 style.width 写回/undo；运行时兜底 aria 接 Breadcrumb.dropdown 双语',
    21: 'B-F01 已完成：11P（4 auto+7 custom）/3 自派鼠标事件/空 styles:[]；html/onMount/onUpdate/onUnmount 支持 textarea 字符串编辑与函数/对象只读不字符串化；trusted 边界未放宽（untrusted 跳过+去重中文 D8 诊断，trusted 执行，D8 诊断与 Error.message 不翻译）；SchemaRenderer SELF_CLICK/POINTER 纳入 custom 修复编辑器选中包装双派，Chromium page.mouse 实测 click/mouseenter 各 1 次',
    22: 'B-F01 已完成：27P（21 auto+6 custom）/3 宿主鼠标事件/空 styles:[]（Amis buttonStateFunc themeCss 在 Vamis 未挂载不伪造）；复用 Action label/level/size/icon/rightIcon/block/iconOnly 值/options 真源，按钮单 list-items；actionType/api/activeLevel 不混入根契约；Chromium 实测菜单打开/closeOnClick/closeOnOutside 与宿主 click 单次；标准根 pnpm test 3740/3740 与批次八项 Checklist 全过',
    24: 'B-F01 已完成（源码实测 1340 行而非旧 V80）：25P（15 auto+10 custom）/7 事件（click/change/toggled/collapsed/loaded + 宿主 mouseenter/mouseleave）/空 styles:[]；defer/disabledTip 属链接级、badge 别名归 itemBadge；navigation alias 保持 generic 事件不污染；5 专有事件 payload/prevented 实测；固定 aria/drag title/saveOrder alert 接 i18n 并复用 core 键；三代 A/B 全绿，标准根 pnpm test 3740/3740 与批次八项 Checklist 全过',
    25: 'B-F01 已完成：5P（3 auto+2 custom，active 数字/字符串 customField 保数字 0）/3 宿主鼠标事件/空 styles:[]；body 归 links[i].body 非顶层；新建专用契约面板替代实测裸回退；active:0/字符串、IntersectionObserver 300ms 保护与滚动边界在 SDK 实测；三代 A/B 全绿，标准根 pnpm test 3740/3740 与批次八项 Checklist 全过',
    26: 'B-F01 已完成：21P（14 auto+7 custom）/3 宿主鼠标事件/空 styles:[]；alias tooltip 保持 generic 事件不误继承；trigger 字符串/数组与 title/content Schema 联合只读卡不字符串化；Amis themeCss 区域在 Vamis 未挂 useCustomStyle 记 NON_PROPERTY；真实浮层 trigger/delay/enterable/rootClose/disabled/浅深计算色浏览器验证；三代 A/B 全绿',
    27: 'type 为 popOver（大写 O），未直接出现在 RENDERER_DEFS type/alias；浮层经宿主机制承载。B-F01 已完成宿主属性契约（非独立业务 renderer）：canonical type 为 popover，getComponentContract 兼容 popOver/popover 且 unitKey 为 contract:popover（最终 itemId unit:contract:popover）；5 个顶层真实宿主键入 properties（4 auto+1 custom），trigger/showIcon/title/body/position/mode/offset/popOverClassName 等 8 个嵌套键按 popOver.<key> 归 NON_PROPERTY 零交集；显式 events:[]/styles:[]，不注册新 SFC/renderer/调色板/PANEL_BUILDERS；PopOverHost 查看详情 aria 与 dialog/drawer 默认关闭动作经 PopOver.viewDetail/PopOver.close 双语，Chromium 实测 local/dialog/drawer/fixed 交互与真实 tpl 宿主三代 A/B；标准根 pnpm test 3740/3740、批次八项 Checklist 与最终 unit 全过',
    33: 'B-F01 已完成：35P（复用 G4 FormItem 33 项去 placeholder/visible/visibleOn + 共享 buttons/body）/3 宿主鼠标事件/空 styles:[]（不伪造专有 themeCss，FormItem 外壳样式归 G4 owner）；无第二份手写 name/label/校验清单，保留单个 buttons list-items；label/required 驱动 FormItem 星标与 undo 实证；标准根 pnpm test 3740/3740 与批次八项 Checklist 全过',
    29: 'G4 kernel FormItem 共享契约已完成：36 属性（27 auto + 9 custom）+ descriptionClassName 1 样式区域（${id}-item 特殊注入 Chromium 5 态 4 能力实证）+ 0 伪类型事件；不注册 RENDERER_DEFS/SFC，稳定纯工厂每次深拷贝，标准根 pnpm test 3362/3362 与八项 Checklist 全过',
    43: '在 RENDERER_DEFS 是 input-date 的静态 alias（canonical input-date），但 PANEL_ALIASES 未映射该键，PANEL_BUILDERS 直查为非专——须实测右栏是否经插件/规范类型回退拿到日期面板',
    46: '在 RENDERER_DEFS 是 input-date-range 的静态 alias，PANEL_ALIASES 未含该键（非专/待核），与 #45 同 canonical 单元一起收口并验证别名右栏一致',
    67: 'P-IT 密码场景行，G4 后 canonical input-text 元数据 65 项经 selectContractProperties 在 input-password 解析出 65 属性（含 revealPassword 与 G4 共享 FormItem/Options 片段，无重复 nonProperty），基础 6 事件与 suggest 场景事件保持；密码场景回归通过，行已完成状态与百分比不变',
    84: 'P-IT canonical input-text 主条目，G4 后 INPUT_TEXT_PROPERTIES 由 createFormItemProperties() + createOptionsBaseProperties() + 18 专有字段纯函数组装成 65 项（普通 input-text 解析 64 项），旧 FormItem/size/labelAlign/labelWidth 手写槽位已删改为契约 ref，3 个专有样式区域与基础 4 事件保持，P-IT A/B 回归通过；行已完成状态与百分比不变',
    86: '在 RENDERER_DEFS 是 input-date 的静态 alias（canonical input-date），PANEL_ALIASES 未含 time 映射（非专/待核），与 #42/#43 同单元验证 time 格式 overlay',
    30: 'G4 Control 独立 canonical 契约已完成：37 属性（复用 FormItem 去 placeholder 35 项 + body/control 2 个 schema/custom，name 仅数据链取值不注册表单字段）+ 3 SchemaRenderer 宿主事件 + 复用 FormItem descriptionClassName 样式区域；专用契约引用面板替代旧残缺 fallback，标准根 pnpm test 3362/3362 与八项 Checklist 全过',
    31: 'G4 kernel Options 共享契约已完成：18 属性（基础 11 与选择器搜索扩展 7 分离，不把 searchable/searchApi/filterOption 强加 InputText）+ 显式空样式 + 0 伪类型事件（真实 change/focus/blur 归各选择器 B-Opt* 批次）；不注册运行时 renderer，标准根 pnpm test 3362/3362 与八项 Checklist 全过',
    111: '单行含 date/datetime/time/month 四个 type，均映射 rest/StaticValue.vue；每个 token 是独立 canonical，契约入口按 type 场景格式化',
    115: 'B-DispMedia 已完成：iframe canonical 8P（5 auto+3 custom：src/width/height/name/allow/sandbox/referrerpolicy/frameBorder）/3E 宿主鼠标（动态 amis:* 消息不枚举，events/onEvent 原样处理）/0S；src 支持字符串与 {url} 经 api-config-control，width/height 哨兵保数字/单位，复用 core Iframe.invalid/invalidProtocol 双语；词包 26 键，新增 buildIframePanel。',
    116: 'B-DispMedia 已完成：image canonical 35P（22 auto+13 custom：src/url/value/name/title/imageCaption/caption/alt/href/originalSrc/enlargeAble/enlargeTitle/enlargeCaption/enlargeWithGallary/thumbMode/thumbRatio/imageMode/width/height/defaultImage/placeholder/showToolbar/toolbarActions/clickAction/maxScale/minScale/innerClassName/imageClassName/thumbClassName/imageGallaryClassName/htmlTarget/blank/hoverMode/maskColor/fontStyle）/3E 宿主鼠标（click 自派 SELF_CLICK_TYPES 防双派）+2 actions（preview/zoom）/0S；clickAction 只读卡，width/height/maxScale/minScale 哨兵，toolbarActions/fontStyle JSON；复用 core Image.* 键；词包 74 键，重写 buildImagePanel。',
    117: 'B-DispMedia 已完成：images canonical 25P（18 auto+7 custom：source/options/value/name/delimiter/src/originalSrc/defaultImage/placeholder/displayMode/fullThumbMode/thumbMode/thumbRatio/sortType/width/height/hoverMode/maskColor/fontStyle/listClassName/enlargeAble/enlargeWithGallary/showToolbar/toolbarActions/imageGallaryClassName）/3E 宿主鼠标/0S；空占位接 Images.runtime.empty 双语，list 等未消费字段入 NON_PROPERTY；词包 60 键，新增 buildImagesPanel。',
    122: 'B-DispMedia 已完成：log canonical 10P（8 auto+2 custom：source/placeholder/encoding/credentials/height/rowHeight/autoScroll/maxLength/disableColor/operation）/3E 宿主鼠标/0S；source 走 api-config-control 兼容字符串/API 对象，无独立 interval（轮询由 Service interval+concatDataFields 拼 source）；停止刷新/过滤占位接 Log.runtime.* 双语，复用 core loading/stop/reload/clear/Log.* 键；词包 26 键，新增 buildLogPanel。',
    126: 'B-DispMedia 已完成：office-viewer 为 #126/#127 共享唯一 canonical（type office-viewer），9P（5 auto+4 custom：src/url/name/display/loading/enableVar/trackExpression/wordOptions/excelOptions）/3E 宿主鼠标/0S；src/url 支持模板与 name 数据域/文件名回退，office-viewer@0.3.14 真实解析渲染 Word/Excel，Word/Excel 场景差异由 wordOptions/excelOptions 字段承载不建第二契约键；词包 21 键，新增 buildOfficeViewerPanel。',
    127: 'B-DispMedia 已完成：Excel 场景行与 #126 同一 canonical office-viewer / 同一实现单元，9P（src/url/name/display/loading/enableVar/trackExpression + wordOptions/excelOptions 场景字段）/3E 宿主鼠标/0S；type 仍为 office-viewer（office-viewer-excel 仅文档页名，无独立契约键），office-viewer@0.3.14 真实解析 xlsx/csv/tsv 并渲染 Excel 画布；词包 21 键共享。',
    128: 'B-DispMedia 已完成：pdf-viewer canonical 3P（1 auto+2 custom：src/url/name）/3E 宿主鼠标/0S；src/url 模板与 name 数据域/文件名回退，width/height/background 占位未消费入 NON_PROPERTY；默认文档名/未接入预览提示接 PdfViewer.runtime.* 双语；词包 14 键，新增 buildPdfViewerPanel。',
    140: 'B-DispMedia 已完成：video canonical 19P（14 auto+5 custom：src/poster/videoType/isLive/aspectRatio/minVideoDuration/jumpFrame/frames/columnsCount/jumpBufferDuration/stopOnNextFrame/framesClassName/playerClassName/rates/minPosterDimension/splitPoster/autoPlay/muted/loop）/6E（play/pause/ended 自派 + 3 宿主鼠标）/0S；frames 过滤编辑器 $$ 键防伪帧，封面/尺寸/时长/加载失败文案接 Video.runtime.* 双语（加载失败存 key 随 locale 重译）；词包 50 键，新增 buildVideoPanel。',
    144: 'B-Feed1 已完成：alert canonical 12P（8 auto+4 custom：level/body/title/msg/tpl/showIcon/icon/iconClassName/showCloseButton/closeButtonClassName/actions/data）/4E（click/mouseenter/mouseleave 宿主鼠标 + close 自派，payload 当前数据域无 nativeEvent，prevented 保持显示）/0S；重写 buildAlertPanel 为 contract refs（msg 自动收集），真实编辑器逐字段写回/undo/redo；词包 31 键；A/B msg+close 差量与 B→A→B 深等保真。',
    145: 'B-Overlay 已完成：dialog canonical 19P（13 auto+6 custom：title/body/size/width/height/confirm/actions/showCloseButton/closeOnEsc/closeOnOutside/showErrorMsg/showLoading/disabled/draggable/headerClassName/bodyClassName/footerClassName/data/name）/5E（3 宿主鼠标 + confirm/cancel）/3 actions（confirm/cancel/setValue）/6S（dialogClassName/dialogMaskClassName/dialogHeaderClassName/dialogTitleClassName/dialogBodyClassName/dialogFooterClassName，default 态 + root selector）；新增 buildDialogPanel，draggable 自动收集；词包 56 键；A/B draggable+confirm 差量与 B→A→B 深等保真。',
    146: 'B-Overlay 已完成：drawer canonical 17P（11 auto+6 custom：title/body/position/size/width/height/confirm/actions/overlay/showCloseButton/closeOnEsc/closeOnOutside/headerClassName/bodyClassName/footerClassName/data/name）/5E（3 宿主鼠标 + confirm/cancel）/3 actions（confirm/cancel/setValue）/6S（drawerClassName/drawerMaskClassName/drawerHeaderClassName/drawerTitleClassName/drawerBodyClassName/drawerFooterClassName，default 态 + root selector）；新增 buildDrawerPanel，overlay 自动收集；词包 56 键；A/B overlay+cancel 差量与 B→A→B 深等保真。',
    147: 'B-Feed1 已完成：spinner canonical 12P（10 auto+2 custom：show/showOn/size/overlay/tip/tipPlacement/delay/icon/spinnerClassName/spinnerWrapClassName/body/loadingConfig）/3E 宿主鼠标（无专有事件）/0S；新增 buildSpinnerPanel（tipPlacement 自动收集），show defaultValue true 仅提示不落库；词包 29 键；A/B tipPlacement+mouseenter 差量与 B→A→B 深等保真。',
    148: 'B-Feed1 已完成：toast canonical 9P（7 auto+2 custom：items/position/timeout/closeButton/showIcon/level/title/allowHtml/msg）/0E/0S；宿主路径契约经 bindPath toast.* 在真实 button Action 写回并驱动 ToastHost，顶层 toast.body/message/msgType 与 mobileUI 等按源码实际消费入 NON_PROPERTY（仅 items 内消费或 Action 字段），复用 core Toast.fallback/Alert.close；TOAST_EVENTS 显式 []；词包 23 键；A/B position center 选项差量与 B→A→B 深等保真。',
    149: 'B-Feed1 已完成：avatar canonical 14P（10 auto+4 custom：src/defaultAvatar/text/icon/size/shape/fit/gap/alt/draggable/crossOrigin/onError/badge/data）/3E 宿主鼠标（无专有事件）/0S；新增 buildAvatarPanel（draggable 自动收集、size numericStringOut、badge/data JSON），BadgeHost 消费 schema.badge；词包 35 键；A/B draggable+mouseenter 差量与 B→A→B 深等保真。',
    152: 'B-Feed1 已完成：badge canonical 12P（8 auto+4 custom：mode/text/value/size/level/overflowCount/position/offset/animation/visibleOn/className/style）/0E/0S；非独立 renderer/面板，BadgeHost 包装属性经 bindPath badge.* 在真实 avatar 宿主写回并生效，宿主级 className/style/visibleOn 与根简写入 NON_PROPERTY；词包 26 键；A/B position bottom-left 选项差量与 B→A→B 深等保真。',
    150: 'B-Feed2 已完成：audio canonical 7P（4 auto+3 custom：src/autoPlay/loop/inline/rates/controls/progressInterval）/3E 宿主鼠标（无专有事件）/0S；重写 buildAudioPanel，loop 自动收集；词包 18 键；A/B loop+mouseenter 差量与 B→A→B 深等保真。',
    151: 'B-Feed2 已完成：tasks canonical 23P（17 auto+6 custom：items/name/checkApi/interval/submitApi/reSubmitApi/6 个文案/statusTextMap/statusLabelMap/6 个状态码/3 个类名）/3E 宿主鼠标/0S；新增 buildTasksPanel（name 自动收集），三类 API 走 api-config-control；默认列名/状态/按钮与失败告警 18 个 Tasks.runtime.* 双语；词包 53 键；A/B name+mouseenter 差量与 B→A→B 深等保真。',
    154: 'B-Feed2 已完成：web-component canonical 4P（2 auto+2 custom：tag/props/body/name）/4E（宿主三鼠标 + DOM change 自派，修复宿主鼠标重复监听；动态 CustomEvent 桥接单次）/0S；新增 buildWebComponentPanel（name 自动收集）；词包 17 键；A/B name+mouseenter 差量与 B→A→B 深等保真。',
    155: 'B-Feed2 已完成：type `amis` 是 Vamis 注册表内 `vamis`（rest/VamisEmbed.vue）的 alias，契约规范 type 保持 vamis 并声明 scenarioTypes amis，面板保持 type 字段原值不改写；vamis canonical 6P（1 auto+5 custom：value/name/defaultValue/schema/body/props）/3E 宿主鼠标（amis 经 scenarioTypes 继承）/0S；新增 buildVamisEmbedPanel（name 自动收集）与 PANEL_ALIASES amis→vamis；词包 16 键；A/B name+mouseenter 差量与 B→A→B 深等保真。',
  }

  for (const row of audited) {
    const group = unitGroups.get(row.unitKey)
    const parts = []
    if (group.length > 1) {
      const others = group.filter((r) => r.n !== row.n).map((r) => `#${r.n}`).join('/')
      parts.push(`规范共享单元(${row.unitKey}，与 ${others} 同单元)`)
    }
    const baseLabel = FAMILY_LABELS[row.batchId] || row.category
    if (row.n === 67) parts.push(`InputText.vue 共享规范契约（input-password 为 input-text 的 alias）`)
    else if (row.n === 84) parts.push(`InputText.vue 共享规范契约（input-text 主条目）`)
    else if (row.n === 44 || row.n === 69 || row.n === 94) parts.push(`InputDate.vue 同 SFC 族（独立 canonical ${row.canonicals.join('/')}）`)
    else if (row.n === 47 || row.n === 70 || row.n === 87 || row.n === 95) parts.push(`DateRange.vue 同 SFC 族（独立 canonical ${row.canonicals.join('/')}）`)
    else if (row.n === 55 || row.n === 59) parts.push(`InputFile.vue 同 SFC 上传族（独立 canonical）`)
    else if (row.n === 111) parts.push(`StaticValue.vue 展示族（独立 canonical ${row.canonicals.join('/')}）`)
    else if (row.n === 110 || row.n === 124) parts.push(`StaticValue.vue 格式化展示族（独立 canonical）`)
    else parts.push(baseLabel)

    const preItems = []
    const tokensLower = row.tokens.map((t) => t.toLowerCase())
    if (row.isFormItem && row.batchId !== 'G4') preItems.push('G4 FormItem 契约')
    if (tokensLower.some((t) => OPTIONS_CONSUMER_SET.has(t))) preItems.push('G4 Options 契约')
    if (row.batchId === 'B-Opt1' || row.batchId === 'B-Opt2' || row.batchId === 'B-Opt3') {
      if (!preItems.some((p) => p.includes('Options'))) preItems.push('同批 Options 选择器共享片段')
    }
    if (row.batchId.startsWith('B-Date') && row.n !== 42 && row.n !== 45) preItems.push('同批日期主契约片段')
    if (row.batchId === 'B-Opt3') preItems.push('Transfer 值契约')
    preItems.push(`批次前置 ${row.batchPre.join(',') || '无（平台起点）'}`)
    const note = rowNotes[row.n] || ''
    row.familyText = parts.join('；')
    row.preText = preItems.join(' + ')
    row.specialNote = note
  }
  return unitGroups
}

function validatePlanIntegrity(audited, meta, existingPlanText, options = {}) {
  const errors = []
  const ok = (cond, msg) => {
    if (!cond) errors.push(msg)
  }

  ok(audited.length === 155, `主清单必须 155 项，实际 ${audited.length}`)
  audited.forEach((row, i) => {
    ok(row.n === i + 1, `第 ${i + 1} 项编号异常：${row.n}`)
    ok(!!row.type, `#${row.n} 缺少 type`)
    ok(!row.ambiguous, `#${row.n} 的 type 在 RENDERER_DEFS 中命中多个不同规范 type（别名歧义）`)
    ok(!!row.designHref && row.designHref.startsWith('../../design/component/'), `#${row.n} 设计文档链接异常：${row.designHref}`)
    if (row.designHref) {
      const full = path.resolve(path.dirname(todoPath), row.designHref)
      ok(fs.existsSync(full), `#${row.n} 设计文档不存在：${row.designHref}`)
    }
  })

  const levels = countBy(audited, (r) => r.level)
  ok(levels.S === 7 && levels.M === 60 && levels.L === 40 && levels.XL === 48,
    `复杂度汇总必须为 S7/M60/L40/XL48，实际 ${JSON.stringify(levels)}`)

  const byN = new Map(audited.map((r) => [r.n, r]))
  ok(byN.get(16)?.type === 'action' && byN.get(18)?.type === 'button', '必须包含 #16 action 与 #18 button 且 type 正确（不可漏行）')
  ok(byN.get(29)?.type === 'formitem' && byN.get(31)?.type === 'options', '必须包含 #29 formitem 与 #31 options 共享契约行')
  ok(meta.buildersStaticExact && meta.aliasesStaticExact, 'PANEL_BUILDERS / PANEL_ALIASES 静态计数含展开运算符，无法确认精确键数')
  ok(meta.buildersStaticCount + meta.aliasesStaticCount === meta.dedicatedPanelTypesCount,
    `PANEL_BUILDERS(${meta.buildersStaticCount}) + PANEL_ALIASES(${meta.aliasesStaticCount}) 与 dedicatedPanelTypes()(${meta.dedicatedPanelTypesCount}) 不一致`)

  const batchIds = new Set()
  const batchById = new Map()
  const batchIdx = new Map()
  BATCH_DEFS.forEach((b, i) => {
    ok(!batchIds.has(b.id), `批次 ID 重复：${b.id}`)
    batchIds.add(b.id)
    batchById.set(b.id, b)
    batchIdx.set(b.id, i)
  })

  for (let i = 1; i < STAGE_ORDER.length; i++) {
    ok(STAGE_ORDER[i - 1] !== STAGE_ORDER[i], 'STAGE_ORDER 内部重复')
  }
  let lastStageRank = -1
  BATCH_DEFS.forEach((b) => {
    const rank = STAGE_ORDER.indexOf(b.stage)
    ok(rank >= 0, `批次 ${b.id} 的 stage「${b.stage}」不在 STAGE_ORDER`)
    ok(rank >= lastStageRank, `批次 ${b.id} 的 stage「${b.stage}」违反执行大阶段顺序（前序 rank ${lastStageRank} → ${rank}）`)
    if (rank >= lastStageRank) lastStageRank = rank
    for (const pre of b.pre) {
      ok(batchById.has(pre), `批次 ${b.id} 的前置批次 ${pre} 不存在`)
      if (batchIdx.has(pre)) ok(batchIdx.get(pre) < batchIdx.get(b.id), `批次 ${b.id} 的前置 ${pre} 排在当前批次之后`)
    }
  })

  const assigned = new Map()
  for (const b of BATCH_DEFS) {
    const units = new Set()
    for (const n of b.rows) {
      ok(byN.has(n), `批次 ${b.id} 引用了不存在的 TODO 编号 #${n}`)
      if (!byN.has(n)) continue
      ok(!assigned.has(n), `TODO #${n} 被重复分配到批次 ${assigned.get(n)} 与 ${b.id}`)
      assigned.set(n, b.id)
      units.add(byN.get(n).unitKey)
    }
    const uCount = units.size
    if (b.kind === 'normal') ok(uCount >= 4 && uCount <= 12, `常规批次 ${b.id} 实施单元数须为 4–12，实际 ${uCount}`)
    if (b.kind === 'heavy') ok(uCount >= 1 && uCount <= 3, `重型批次 ${b.id} 实施单元数须为 1–3（重型单独或 2–3 个），实际 ${uCount}`)
    if (b.kind === 'platform') ok(b.rows.length === 0, `平台批次 ${b.id} 不应占用 155 组件行`)
    if (b.kind === 'pilot') ok(uCount === 1 && b.rows.length >= 1 && b.rows.length <= 2, `试点批次 ${b.id} 须为 1 个试点实施单元`)
    if (b.kind === 'shared-contract') ok(uCount >= 1 && uCount <= 4, `共享契约批次 ${b.id} 单元数须在 1–4，实际 ${uCount}`)
  }
  ok(assigned.size === 155, `分配到批次的 TODO 编号只有 ${assigned.size} 个，必须为 155`)

  const unitToBatch = new Map()
  for (const row of audited) {
    const bId = assigned.get(row.n)
    row.batchId = bId || ''
    const b = batchById.get(bId)
    row.batchPre = b ? b.pre : []
    if (!unitToBatch.has(row.unitKey)) unitToBatch.set(row.unitKey, new Set())
    unitToBatch.get(row.unitKey).add(bId)
  }
  for (const [uk, bSet] of unitToBatch) {
    ok(bSet.size === 1, `同一规范契约单元「${uk}」被拆到了多个批次：${[...bSet].join(',')}`)
  }

  const findRowByType = (t) => audited.filter((r) => r.type === t)
  for (const t of ['input-text', 'form', 'page', 'crud']) {
    ok(findRowByType(t).length === 1, `CC-06 校验要求 type=${t} 恰好一行`)
  }
  const idxOfRow = (r) => batchIdx.get(assigned.get(r.n))
  if (findRowByType('input-text').length === 1 && findRowByType('form').length === 1 &&
      findRowByType('page').length === 1 && findRowByType('crud').length === 1) {
    const iIT = idxOfRow(findRowByType('input-text')[0])
    const iForm = idxOfRow(findRowByType('form')[0])
    const iPage = idxOfRow(findRowByType('page')[0])
    const iCrud = idxOfRow(findRowByType('crud')[0])
    ok(iIT < iForm && iForm < iPage && iPage < iCrud,
      `CC-06 事件迁移顺序必须为 input-text → form → page → crud（批次索引 ${iIT} → ${iForm} → ${iPage} → ${iCrud}）`)
  }

  const idxOfBatch = (id) => batchIdx.get(id)
  ok(BATCH_DEFS.length === EXPECTED_BATCH_COUNT, `批次总数必须为 ${EXPECTED_BATCH_COUNT}，实际 ${BATCH_DEFS.length}`)
  ok(PLATFORM_BATCH_IDS.every((id, i) => BATCH_DEFS[i]?.id === id && BATCH_DEFS[i]?.kind === 'platform'),
    `前 ${PLATFORM_BATCH_IDS.length} 个批次必须依次为平台批次 ${PLATFORM_BATCH_IDS.join('/')}`)
  ok(idxOfBatch('G0') < idxOfBatch('G1') && idxOfBatch('G1') < idxOfBatch('G2') &&
     idxOfBatch('G2') < idxOfBatch('G3') && idxOfBatch('G3') < idxOfBatch('G3D'),
    '平台前置链必须为 G0(审计/协议/locale/冲突) → G1(通用属性 number) → G2(通用样式构建) → G3(通用运行时 i18n 与漂移守卫) → G3D(设计器一致性/i18n)')
  for (const pilotId of PILOT_BATCH_IDS) {
    ok(idxOfBatch(pilotId) > idxOfBatch('G3D'), `组件试点 ${pilotId} 必须在平台 G0–G3 与 G3D 之后`)
    ok(idxOfBatch(pilotId) < idxOfBatch('G4'), `组件试点 ${pilotId} 必须在共享契约 G4 之前`)
  }
  ok(idxOfBatch('P-ACT') < idxOfBatch('P-DIV') && idxOfBatch('P-DIV') < idxOfBatch('P-IT') &&
     idxOfBatch('P-IT') < idxOfBatch('G4'), '试点与共享链必须为平台 G0–G3 + G3D → P-ACT(Button) → P-DIV(Divider) → P-IT(InputText) → G4(共享 FormItem/Options/Control)')
  ok(byN.get(16) && assigned.get(16) === 'P-ACT' && assigned.get(18) === 'P-ACT' && byN.get(4) && assigned.get(4) === 'P-DIV',
    'Button/Action（#16/#18）必须在 P-ACT，Divider（#4）必须在 P-DIV')

  for (const row of audited) {
    if (row.isFormItem && row.batchId !== 'G4' && row.batchId !== 'P-IT') {
      ok(idxOfBatch(row.batchId) > idxOfBatch('G4'), `表单项 #${row.n} ${row.type} 在批次 ${row.batchId}，必须在 G4 共享 FormItem/Options 契约之后`)
    }
  }
  for (const b of BATCH_DEFS) {
    if (b.kind !== 'platform') {
      ok(idxOfBatch(b.id) > idxOfBatch('G3D'), `非平台批次 ${b.id} 必须在全部平台批次 G0–G3 与 G3D 之后`)
    }
    if (b.kind === 'normal' || b.kind === 'heavy') {
      ok(idxOfBatch(b.id) > idxOfBatch('G4'), `推广批次 ${b.id} 必须在平台 G0–G3、试点（P-ACT/P-IT）与 G4 共享契约之后`)
    }
  }

  // 检查执行顺序列表内同一实施单元行相邻
  const execOrder = computeExecutionOrder(audited)
  const posOfN = new Map(execOrder.map((r, i) => [r.n, i]))
  const groupsByUnit = new Map()
  for (const r of execOrder) {
    if (!groupsByUnit.has(r.unitKey)) groupsByUnit.set(r.unitKey, [])
    groupsByUnit.get(r.unitKey).push(r)
  }
  for (const [uk, g] of groupsByUnit) {
    if (g.length < 2) continue
    for (let i = 1; i < g.length; i++) {
      ok(posOfN.get(g[i].n) === posOfN.get(g[i - 1].n) + 1, `执行表中同一单元「${uk}」的多行未相邻`)
    }
  }

  // 状态与初始约束
  if (existingPlanText) {
    let statuses
    try {
      statuses = extractStatuses(existingPlanText)
    } catch (e) {
      errors.push(e.message)
      statuses = new Map()
    }
    for (const r of audited) {
      if (statuses.has(r.n) && ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 50, 53, 56, 57, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 71, 72, 73, 74, 75, 76, 78, 79, 80, 81, 83, 84, 85, 88, 89, 90, 91, 92, 93, 98, 99, 100, 51, 52, 77, 54, 55, 59, 40, 82, 153, 48, 49, 41, 96, 97].includes(r.n))) {
        ok(statuses.get(r.n) !== '未开始', `已完成组件契约（#${r.n}）状态不可回退为「未开始」`)
      }
    }
    const statusByUnit = new Map()
    for (const r of audited) {
      if (!statuses.has(r.n)) continue
      const st = statuses.get(r.n)
      if (!statusByUnit.has(r.unitKey)) statusByUnit.set(r.unitKey, new Map())
      const m = statusByUnit.get(r.unitKey)
      m.set(st, [...(m.get(st) || []), r.n])
    }
    for (const [uk, m] of statusByUnit) {
      if (m.size > 1) {
        ok(false, `同一规范共享单元「${uk}」的各行状态必须一致，当前为 ${[...m.entries()].map(([st, ns]) => `${st}:#${ns.join(',#')}`).join(' / ')}`)
      }
    }
    validateChecklists(existingPlanText, audited, statuses, errors, '磁盘计划', { strict: !!options.strictChecklist })
  }

  return errors
}

function computeExecutionOrder(audited) {
  const out = []
  for (const b of BATCH_DEFS) {
    const rowsInB = audited.filter((r) => r.batchId === b.id)
    const byUnit = new Map()
    for (const r of rowsInB) {
      if (!byUnit.has(r.unitKey)) byUnit.set(r.unitKey, [])
      byUnit.get(r.unitKey).push(r)
    }
    const groups = [...byUnit.values()].map((g) => {
      g.sort((a, b) => {
        const aP = a.tokens.length === 1 && a.canonicals[0] && a.type.toLowerCase() === a.canonicals[0].toLowerCase() ? 0 : 1
        const bP = b.tokens.length === 1 && b.canonicals[0] && b.type.toLowerCase() === b.canonicals[0].toLowerCase() ? 0 : 1
        return aP - bP || a.n - b.n
      })
      return g
    })
    groups.sort((a, b) => Math.min(...a.map((r) => r.n)) - Math.min(...b.map((r) => r.n)))
    for (const g of groups) out.push(...g)
  }
  return out
}

function assignBatches(audited) {
  const batchById = new Map(BATCH_DEFS.map((b) => [b.id, b]))
  const byN = new Map(audited.map((r) => [r.n, r]))
  for (const b of BATCH_DEFS) {
    for (const n of b.rows) {
      if (byN.has(n)) {
        byN.get(n).batchId = b.id
        byN.get(n).batchPre = b.pre
      }
    }
  }
  return batchById
}

function renderPlan(audited, meta, options = {}) {
  const existingText = options.existingText || ''
  const statusFromDisk = extractStatuses(existingText)
  const statusByN = new Map()
  for (const row of audited) {
    const status = statusFromDisk.get(row.n) || ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 50, 53, 56, 57, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 71, 72, 73, 74, 75, 76, 78, 79, 80, 81, 83, 84, 85, 88, 89, 90, 91, 92, 93, 98, 99, 100, 51, 52, 77, 54, 55, 59, 40, 82, 153, 48, 49, 41, 96, 97].includes(row.n) ? '已完成' : '未开始')
    statusByN.set(row.n, status)
  }

  const unitGroups = buildFamilyAndNotes(audited)
  const execOrder = computeExecutionOrder(audited)
  const checklistSections = renderChecklists(audited, existingText)
  const batchById = new Map(BATCH_DEFS.map((b) => [b.id, b]))
  const batchIdx = new Map(BATCH_DEFS.map((b, i) => [b.id, i]))
  const unitGroupSize = new Map()
  for (const g of unitGroups.values()) {
    for (const r of g) unitGroupSize.set(r.n, g.length)
  }

  const catCounts = countBy(audited, (r) => r.category)
  const levelCounts = countBy(audited, (r) => r.level)
  const eventSourceCounts = countBy(audited, (r) => r.eventSource)
  const contractFoundRows = audited.filter((r) => r.contractFound)
  const foundCanonicalInfo = [...new Map(contractFoundRows.map((r) => [r.contractCanonical, r])).values()]
  const pascalName = (t) => String(t).replace(/(^|-)([a-z])/g, (_m, _dash, ch) => ch.toUpperCase())
  const foundCanonicalText = foundCanonicalInfo.map((r) => `\`${r.contractCanonical}\`（properties=${r.contractPropCount}、styles=${r.contractStyleCount}）`).join('、')
  const seedMissingRows = audited.filter((r) => r.seedHitTokens === 0)
  const dedicatedRows = audited.filter((r) => r.hasDedicatedPanel)
  const fullDedicatedRows = audited.filter((r) => r.dedicatedPanelLabel === '专')
  const partialDedicatedRows = audited.filter((r) => r.dedicatedPanelLabel === '部分专')
  const styleMountedRows = audited.filter((r) => r.styleMounted)
  const genericRows = audited.filter((r) => r.eventSource === 'generic')
  const genericStrictNoneCount = genericRows.filter((r) => r.genericFallbackNoneStrict).length
  const panelBuildFailedRows = audited.filter((r) => r.panelBuildFailed)
  const unregisteredRows = audited.filter((r) => !r.registryMatched)
  const extraStyleFallbackRows = audited.filter((r) => r.extraStyleFiles.length > 0)

  const listRowLabels = (rows) => rows.map((r) => `#${r.n}(${r.type})`).join('、')

  // 同 SFC 但 canonical 不同的行分组（自动推导）
  const fileUnitGroups = new Map()
  for (const row of audited) {
    if (row.tokens.length !== 1 || row.canonicals.length !== 1) continue
    for (const f of row.registryStyleFiles) {
      if (!fileUnitGroups.has(f)) fileUnitGroups.set(f, new Map())
      const m = fileUnitGroups.get(f)
      if (!m.has(row.unitKey)) m.set(row.unitKey, [])
      m.get(row.unitKey).push(row)
    }
  }
  const sharedSfcMultiCanonical = []
  for (const [file, m] of [...fileUnitGroups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (m.size > 1) {
      const desc = [...m.values()].map((g) => `${g.map((r) => `${r.type}(#${r.n})`).join('/')}→\`${g[0].canonicals[0]}\``).join('；')
      sharedSfcMultiCanonical.push(`\`${file}\`：${desc}`)
    }
  }

  const lines = []
  const push = (...items) => { for (const it of items) lines.push(it) }

  push(
    '# 组件契约全量执行计划（155 项摸底与批次清单）',
    '',
    `- 日期：2026-12-26`,
    `- 状态：**执行真源（G0–G3 平台前置已验收；G3D 设计器一致性/i18n 验收后推进组件批，当前 P-ACT、P-DIV、P-IT、G4、B-L01、B-L02、B-F01、B-FormCore、B-FormB1、B-FormB2、B-Opt1、B-Opt2、B-Opt3、B-Date1、B-Date2、B-DispText、B-DispBadge、B-DispChart、B-DispCard、B-DispMedia、B-Feed1、B-Feed2、B-Overlay、B-PageSvc、B-TABLE、B-CRUD、B-Editor、B-Upload、B-Combo、B-KV 与 B-Builder 均已完成，全部 36 批契约迁移收口，等待用户最终验收）**；契约迁移范围覆盖组件 TODO 侧栏 **155** 项，不上调任何组件完成度`,
    `- **${PRIORITY_RULE}**。平台阶段 G0 → G1 → G2 → G3 与设计器一致性平台批 G3D 全部验收通过后，才允许启动或继续推进 P-ACT / P-DIV / P-IT 等组件批；试点与 G4 共享契约验收后再进入批量推广。`,
    `- 摸底基线：\`${BASELINE_COMMIT}\`（\`dev\` 分支基线提交；每次运行脚本均以当前工作区源码实时重算审计数据）`,
    `- 生成方式：由 [\`scripts/component-contract-plan.mjs\`](../../../scripts/component-contract-plan.mjs) 自动生成。**不要手改计数、ID、type、批次列或 checklist 的 item ID/说明结构**；修改批次配置或 checklist 模板后运行 \`pnpm contract:plan\`，校验运行 \`pnpm contract:plan:check\`（也可用 \`node scripts/component-contract-plan.mjs [--check] [--out <路径>]\`）。重生成会自动保留执行表「状态」列、§7.4 Checklist 所有手动勾选状态与 §7.3 批次验收记录块。`,
    '- **验收勾选速查（§7.4）**：直接手改 §7.4 的 `- [ ]` ↔ `- [x]`（保持 ``- [x] `itemId` 说明`` 格式与 item ID 不变）。批次 Checklist 允许部分维度先勾且状态保持 `进行中`；最终单元验收勾选与 §6 状态列强绑定——**收口时同一笔编辑把该单元所有行状态改为 `已完成` 并勾对应 `unit:*` 行，回退时同一笔取消勾选并改回 `进行中`**，然后再依次跑 `pnpm contract:plan`（按批次 ID + item ID / 单元 ID 对齐保留，不靠行号或标题）和 `pnpm contract:plan:check`。',
    `- 关联真源：[组件契约单一真源主规格](../specs/2026-12-25-vamis-component-contract-single-source.md)（下称「主规格」，其 CC-07 已链接本计划作为全量执行清单）、[组件 P0 TODO 实现复杂度评估表](../specs/2026-10-20-vamis-component-todo.md)（下称「TODO 主表」）、[155 篇设计文档索引](../../design/component/README.md)。`,
    '',
    '## 1. 审计口径与图例',
    '',
    '### 1.1 数据源与提取方法',
    '',
    '| 数据源 | 提取方法 | 角色与边界 |',
    '|---|---|---|',
    '| TODO「实现复杂度评估」表 | 纯 Node 解析表头与 155 个数据行（按表头名定位列，不手抄） | **唯一主清单**：155 项、编号 #1–#155、分类、组件名、type、侧栏档位、等级、Amis LOC、Vamis LOC、依赖数、集成面、设计文档链接。绝不用 163 个注册 type 或 type+alias 总数替代；#16 `action` 与 #18 `button` 两行均保留。 |',
    `| \`@maxid-open/vamis/contracts\` 的 \`getComponentContract\` | Vite SSR \`ssrLoadModule\` 执行真实查询（纯入口无副作用） | **真实组件契约**：当前已接管 canonical 为 ${foundCanonicalText || '（无）'}，属性/事件/样式明细以各 meta 与 §6 契P/契S 实时审计列为准，别名按 \`RENDERER_DEFS\` 命中对应 canonical。其余行标 \`契P— / 契S—\`，表示**契约尚未接管**，不代表组件没有这些能力。 |`,
    `| \`packages/vamis-editor/src/event-actions.ts\` | Vite SSR 加载后逐 token 调用真实 \`resolveEditorEvents({ type, includeGeneric: true/false })\` | **编辑器事件来源**：区分 \`contract\` / \`legacy\` / \`generic\` / \`none\`（同时记录关闭通用回退后的严格来源）。\`generic\` 只是通用 click/mouseenter/mouseleave 兜底，**绝不算组件事件已迁移**。 |`,
    '| `packages/vamis-editor/src/panel-metadata.ts` | Vite SSR 加载（`.vue` 以空组件桩替代，只执行纯面板 Schema 构建器，不渲染 DOM），调用真实 `hasDedicatedPanel` / `buildPanelBody` | **editor 面板摸底**：专用面板有无 + 属性字段 `name` 去重数 + 外观组/字段数。无专用 builder 的行一律记 `待核`（可能由 `builtins.ts` 插件 `panelBody` 或动态 fallback 提供），不伪造精确字段数。 |',
    `| \`packages/vamis-core/src/schema-type-catalogs.ts\` \`TYPE_CATALOGS\`（本基线 ${meta.catalogKeyCount} 个键） | Vite SSR \`ssrLoadModule\` 读取（与数据 URL 转译等价的纯模块读取，支持精确键与大小写一致键匹配，不猜测同义词映射） | **运行时自述种子**：统计 \`properties\` / \`events\` / \`actions\` 键数。种子是文档/补全提示，**种子计数不是组件完整能力上限；种子缺失（\`种无\`）不等于运行时没有该字段或事件**。 |`,
    `| \`packages/vamis/src/renderers/**/*.vue\`（及宿主回退文件） | 纯递归遍历目录 + TypeScript AST 解析 \`<script>\`：定位 \`useCustomStyle\` 调用、\`classNames\` 数组与 \`*CUSTOM_STYLE_CLASSES\` 常量的 \`key\`、解构出的 \`themeClass\`/\`wrapperClass\` 或 \`setThemeClassName\` 使用点、\`wrapperCustomStyle\` 选项 | **运行时样式挂载**：有真实 \`useCustomStyle\` 消费（挂载）才记 \`运行挂k<key数>\`；否则记 \`运行未发现/待核\`（可能是子控件/共享壳/宿主间接消费或尚未实现，**绝不等于 Amis 无样式能力**）。 |`,
    `| \`packages/vamis/src/renderer-defs.ts\` \`RENDERER_DEFS\`（本基线 ${meta.rendererDefCount} 条注册） | Vite SSR 加载，建立 type 与 alias → 规范 \`def.type\`、渲染器 \`file\` 映射 | **规范契约键与共享族依据**：判断哪些行共享同一 canonical \`contract.type\`、哪些行共享同一 SFC 文件、哪些行未直接注册（宿主/契约行）。 |`,
    '',
    '> Vite SSR 加载面板构建器时会对 `pipeIn`/`pipeOut` 函数与 `registerListItemsControl()` 等模块初始化做真实执行；统计的字段数是 `buildPanelBody(type)`（含 CC-04a/b 公共分组组装与默认开启的契约属性组装）返回 Schema 树中**非空 `name` 属性去重数**，不包含纯分组容器名。CRUD 顶层为「常规/接口/外观/事件/其他」五页签，其 `面P` 为 `general + api + other` 非外观/非事件页字段合计。',
    '',
    '### 1.2 紧凑格式图例',
    '',
    '| 列 | 格式 | 含义 |',
    '|---|---|---|',
    '| `P`（属性） | `契P<契约属性> · 种P<种子属性> · 面P<面板字段>(<专/非专>)` | `契P—` = 组件契约未接管属性；`契P4(block/label/level/size)` 为格式图例示例（Action 实时契约属性数以实时审计 `契P<n>` 与 §2.2 数值为准）。`种P无` = `TYPE_CATALOGS` 无该键；`种P<number>` 为种子属性键数（`*` 多 type 并集，`缺` 行内部分 token 无种子）。`面P` 为有专用面板时的字段去重数（`*` 多 token 并集），无专用面板为 `面P待核(非专)`。 |',
    '| `E`（事件） | `<来源> <事件数> · 种E<数/无> · 种A<数/无>` | 来源为 \`contract\`（契约已接管，Button 附事件名）/ \`legacy\`（`input-text`/`form`/`crud`/`page` 等 editor 手写专属中文清单）/ \`generic\`（仅通用三事件兜底，未迁移）/ \`none\`（无事件；`includeGeneric: true` 下本表不会落入）。`种E`/`种A` 为自述种子事件/动作键数。 |',
    '| `S`（契约与运行时样式） | `契S<数或—> · 运行挂k<keys>[·w]` 或 `契S<数或—> · 运行未发现/待核` | `契S` 为契约 `styles` 区域数（`契S—` 表示契约未接管，`契S0` 表示契约已接管但尚未声明样式区域，`契S<n>` 为实时声明数；当前 Action 契约仅含 `className` 最小 pilot 1 个区域）。`k` = 该组件映射渲染文件中传给 `useCustomStyle` 的 `classNames` 与 `*CUSTOM_STYLE_CLASSES` 常量的 `key` 并集去重数（`k待核` 表示含无法静态解析的外部表达式，未编造数字）。`w` = 存在未禁用 `wrapperCustomStyle` 的 `useCustomStyle` 调用通道。 |',
    '| `编辑器外观` | `面S<G>组/<F>字段` 或 `面S待核(非专)` | editor 外观页的 `collapse` 分组数（含嵌套）与去重字段 `name` 控件数（`theme-font-control` 等复合控件按 1 个面板控件计）。**属于编辑器现状，与运行时样式契约、运行时真实挂载分开解读**。 |',
    '| `执行 ID` / 单元 | `CCP-NNN` | `NNN` = TODO 主表原 `#` 编号（三位补齐）。同一规范 `contract.type` 的多行属于**同一实施单元**（格内第二行标 `单元 <canonical>`），必须同批同 lane 迁移，单元全部完成前单元内各行不得单独标完成。 |',
    '',
    '### 1.3 每刀核对铁律（禁止把摸底计数当全集）',
    '',
    '1. **本表不是逐字段清单，只是基线摸底。** 每一刀开工前，执行者必须从三处交叉核出该组件**完整逐字段清单**并写进任务单：',
    '   - 运行时真实消费：对应 `.vue` SFC 及其组合式函数、`packages/vamis-core/src/utils/<type>.ts`、`formContext.ts` / `optionsControl.ts` 等实际读取的 `schema.*` 字段、默认值/动态回退、合法值域与事件派发点；',
    '   - Amis 6.13 对照：本地 `../amis` 入口 `@Renderer` / `@FormItem` / `OptionsControl` 源码 + Amis editor 插件 `panelBody` / `events` / `themeCss` + Amis 文档；',
    '   - 本组件设计文档（每行链接）与既有验证规格（`docs/superpowers/specs/component/`）中的契约表与差异表。',
    '2. **禁止拿 `TYPE_CATALOGS` 种子计数当完整能力。** 种子字段多不代表全部已接入，种子缺键（`种P无`）也不代表运行时无能力（例如 `button` 运行时共享 `action` 实现，但种子表没有 `button` 键）。',
    '3. **禁止把 `generic` 当组件事件迁移。** `generic` 只证明通用鼠标事件兜底存在；组件专有事件（如 `change`/`select`/`itemClick`）若仅出现在运行时、未在契约 `events` 声明，必须在本刀补齐真实派发核对并写进契约。',
    '4. **禁止把编辑器外观面板当运行时样式契约。** 现有外观字段可能写 `themeCss.*` 而目标组件根本没有 `useCustomStyle` 消费点（假配置风险），或运行时挂载了 `className` key 而外观页没暴露。迁移时必须对齐 `className` 键与真实 DOM 计算样式。',
    '5. **别名与规范键不改写业务 Schema。** 契约索引用 `contract.type` 与 `RENDERER_DEFS` 静态 type/alias 建立；`button`→`action`、`input-password`→`input-text`、`input-datetime`/`input-time`→`input-date`、`input-datetime-range`→`input-date-range`、`html`→`tpl` 等场景差异用 overlay/场景策略表达，业务 Schema 的 `type` 字段保持原值。',
    '',
    '## 2. 总体摸底统计（脚本实时计算）',
    '',
    `### 2.1 主清单与复杂度分布`,
    '',
    `- 主清单总数：**${audited.length}** 项；复杂度：**S 轻 ${levelCounts.S || 0} / M 中 ${levelCounts.M || 0} / L 重 ${levelCounts.L || 0} / XL 特重 ${levelCounts.XL || 0}**。`,
    `- 分类分布：${Object.entries(catCounts).map(([k, v]) => `${k} **${v}**`).join(' / ')}。`,
    '',
    '### 2.2 契约、种子、面板、事件与运行时样式汇总',
    '',
    '| 维度 | 基线统计 | 明细与解读 |',
    '|---|---|---|',
    `| 组件契约已接管 | **${contractFoundRows.length} / ${audited.length}** 行（${contractFoundRows.map((r) => `#${r.n} ${r.type}→canonical ${r.contractCanonical}`).join('；')}） | 共 ${foundCanonicalInfo.length} 个真实契约 meta 文件（${foundCanonicalInfo.map((r) => `${pascalName(r.contractCanonical)}.meta.ts`).join('、')}），canonical 分别为 ${foundCanonicalText}；契约事件均为 click/mouseenter/mouseleave 3 个（Divider 为宿主通用事件契约接管），专有 actions 未声明。其余 ${audited.length - contractFoundRows.length} 行全部 ` +
      `未接管属性/样式契约。 |`,
    `| 自述种子覆盖 | 有种子行 **${audited.length - seedMissingRows.length}**，完全无种子行 **${seedMissingRows.length}** | 完全无种子的行：${listRowLabels(seedMissingRows)}。其中 \`button\`（种子在 action 键下）、\`input-password\`/\`input-datetime\`/\`input-time\`（alias 在规范 type 键下）属别名无独立种子键，\`html\`/\`amis\` 同理；仍须按运行时核对，不能当无能力。 |`,
    `| editor 专用面板（PANEL_BUILDERS） | 静态 builder **${meta.buildersStaticCount}** 个 + 别名映射 **${meta.aliasesStaticCount}** 个 = \`dedicatedPanelTypes()\` **${meta.dedicatedPanelTypesCount}** 个 | 155 行中任一/全部 token 命中专用 builder 的行 **${dedicatedRows.length}** 行（完全专用 **${fullDedicatedRows.length}** 行，部分专用 **${partialDedicatedRows.length}** 行${partialDedicatedRows.length ? '：' + listRowLabels(partialDedicatedRows) : ''}），无专用 builder **${audited.length - dedicatedRows.length}** 行（字段数全部标 \`待核\`）。 |`,
    `| 事件来源（includeGeneric: true） | contract **${eventSourceCounts.contract || 0}** · legacy **${eventSourceCounts.legacy || 0}** · generic **${eventSourceCounts.generic || 0}** · none **${eventSourceCounts.none || 0}** | legacy 行：${listRowLabels(audited.filter((r) => r.eventSource === 'legacy'))}。仅 \`generic\` 的 **${genericRows.length}** 行中，关闭 \`includeGeneric\` 后解析为 \`none\`（0 事件）的有 **${genericStrictNoneCount}** 行——证明它们除通用三鼠标事件外没有 editor 专属事件清单，更没有契约事件。注意 \`event-actions.ts\` 的 \`TYPE_EVENTS\` 另有 \`crud2\`、\`submit\` 两个非 155 独立行键，CRUD/Button 批次需一并清理核对。 |`,
    `| 运行时样式挂载扫描 | \`renderers/\` 下共扫描 **${meta.rendererVueFilesTotal}** 个 \`.vue\`，含 \`useCustomStyle\` 调用 **${meta.renderersUseCustomStyleFiles}** 个、判定真实挂载 **${meta.renderersMountedFiles}** 个；映射到 155 行后 \`运行挂\` **${styleMountedRows.length}** 行，\`运行未发现/待核\` **${audited.length - styleMountedRows.length}** 行 | \`运行挂\` 行：${listRowLabels(styleMountedRows)}。其余 ${audited.length - styleMountedRows.length} 行未发现挂载**不能据此断言 Amis 无样式能力**（不少组件样式在共享子控件或 FormItem 壳消费，或 Vamis 尚未接入该样式管道），必须逐刀查 Amis 源码与设计文档。 |`,
    `| 未在 RENDERER_DEFS 直接匹配的 type | **${unregisteredRows.length}** 行 | ${listRowLabels(unregisteredRows)}。\`formitem\`/\`options\` 是共享契约行；\`popOver\`/\`toast\`/\`badge\` 走宿主/包装件（样式回退扫描文件：${extraStyleFallbackRows.map((r) => `#${r.n}→${r.extraStyleFiles.join(',')}`).join('；')}）。 |`,
    panelBuildFailedRows.length ? `| 面板构建异常提示 | ${panelBuildFailedRows.length} 行 \`buildPanelBody\` 抛错已降级为待核 | ${listRowLabels(panelBuildFailedRows)} |` : '| 面板构建执行可靠性 | 全部有专用 builder 的面板构建调用均成功返回 | 无伪造字段数；个别未来新增类型若构建失败会自动降级为 `待核` 并在检查中可见 |',
    '',
    '### 2.3 共享规范键（canonical）与共享 SFC 关系（决定实施单元边界）',
    '',
    '**A. 多行共享同一规范 `contract.type` 的组（必须同批、同实施单元，差异用 overlay）：**',
    '',
    ...(() => {
      const out = []
      for (const g of unitGroups.values()) {
        if (g.length <= 1) continue
        out.push(`- **规范契约单元 \`${g[0].unitKey}\`**：${g.map((r) => `#${r.n} \`${r.type}\`（CCP-${String(r.n).padStart(3, '0')}）`).join('、')} → 批次 \`${g[0].batchId}\``)
      }
      return out
    })(),
    '',
    '**B. 共享同一 SFC 渲染文件但各有独立 canonical `type` 的组（共享属性片段模块，各自建独立 `contract.type` 契约）：**',
    '',
    ...sharedSfcMultiCanonical.map((s) => `- ${s}`),
    '',
    '**C. 单行含多个 type 的特殊行：**',
    '- `#3 collapse/collapse-group`：对应 `Collapse.vue` 与 `CollapseGroup.vue` 两个文件；`#111 date/datetime/time/month`：四个 type 均映射 `rest/StaticValue.vue`（且 `date`/`datetime`/`time`/`month` 各为独立 canonical）。一行保留在 155 表内，内部按各 token 核字段与事件差异。',
    '',
    `## 3. 平台前置、设计器一致性与共享能力规范（G0–G3 平台、G3D 设计器一致性、P-ACT/P-DIV/P-IT 试点与 G4 共享契约）`,
    '',
    `> **${PRIORITY_RULE}** 平台 G0、G1、G2、G3 四批均已验收通过；G3D（Designer consistency / i18n）平台批验收后才继续推进组件试点与推广（当前工作区 P-ACT #16/#18 保持 \`进行中\` 直至八项 DoD 全过，不因计划重生成改变状态）。平台批不占用 155 组件行。`,
    '',
    '### 3.1 G0：审计/协议/locale/冲突校验基座（0 组件行）',
    '',
    '- **目标**：在任何组件试点前固化审计器、协议与结构校验、索引冲突拒绝、语言资源完整性校验与真实字段核对模板。',
    '- **任务**：',
    '  1. 交付并维护 `scripts/component-contract-plan.mjs`、`pnpm contract:plan` 与 `pnpm contract:plan:check`；校验 155 完整性、编号/type/批次无遗漏、canonical 单元不拆批、平台先于所有试点/推广、CC-06 顺序、批次总数/单元规模与生成文件无漂移。**不接入根 `pnpm test`**。',
    '  2. 复核 `protocol: 1` 与 `createComponentContractQuery`；**显式拒绝索引冲突**：不同契约条目竞争同一 canonical type 或静态 alias 键（含不同 canonical 争同一 alias、同 canonical 重复不同契约）时，冲突 type/alias 返回 `unsupported` 与含 `type`/`path`/`reason` 诊断，绝不后写覆盖，无冲突其他类型仍 `found`；旧 `ACTION_*` 导出与纯入口边界不变。',
    '  3. `validateContract` 结构校验覆盖 `styles`（数组、`className` 非空唯一、`labelKey` 非空、`states`/`capabilities` 枚举合法去重、`selectors` 的 `labelKey`/`selector` 非空且 selector 唯一）与属性 `options`/`defaultValue`（options 数组、labelKey 非空、值标量不重复、defaultValue 标量；合法 `false`/`0`/`\'\'`/`null` 不误杀）。',
    '  4. 交付纯校验 API `validateComponentContractLocales(contract, locales)`：直接读原始 `zh-CN`/`en-US` 语言包（不走 core 中文回退掩盖英文漏译），检查必需包与非空字符串、键集合一致、插值参数集合一致，必需键至少覆盖 properties `labelKey`/`descriptionKey`/`options[].labelKey`、events `eventLabel`/`description`/`strongDesc`/`dataSchema` 递归 `title`、styles `labelKey`/`selectors[].labelKey`、actions `actionLabel`/`description`。纯函数不注册 locale；`getComponentContractLocales` 保持原有 lookup 与宿主普通字符串事件元数据兼容。',
    '  5. 交付 §7.2 真实字段核对模板与 §7.1 任务单模板。',
    '- **验收**：`pnpm contract:plan:check`、editor 契约定向测试（冲突/styles/options/locale 各有 RED→GREEN 证据）与 `pnpm typecheck` 通过；导入 `contracts` 不注册 locale、不拉 SFC/editor。',
    '',
    '### 3.2 G1：通用属性适配与解析（0 组件行；boolean/string/enum/readonly + number）',
    '',
    '- **已完成平台基线**：布尔/字符串/标量枚举 `auto` 适配器、`contract-property` 显式引用、「其他属性」自动收集与只读项（含当前值不可表示只读保护）、非顶层路径拒绝 auto、A/B 与 B→A→B 保真。',
    '- **本阶段任务（本刀只做 number 属性适配，不做新组件迁移）**：补顶层 `number` + `edit: \'auto\'` → `input-number`（`clearValueOnEmpty: true`、受控默认精度保证小数不被截断或挂载改写）；`defaultValue` 仅在当前值为 `undefined` 时作显示提示、绝不写入 Schema；`0`/负数/小数真实写回，清空写 `undefined`/删除字段而非 `0`，undo/redo 精确恢复；当前值为 `NaN`/字符串/对象等不可表示值走已有只读项不字符串化；`object`/`array`/`schema` 即使误配 `auto` 也继续只读保护。通用能力用测试夹具/宿主契约测试验证，不给 Action 增加 `countDown` 等组件专属属性。',
    '',
    '| valueType / 形态 | 默认 edit 策略 | 允许 auto 的条件 | 禁止行为 |',
    '|---|---|---|---|',
    '| 顶层 `string`（无模板/对象混用歧义） | `auto` | 运行时按字符串或模板消费，清空可写 `""` 或删字段（按运行时语义选定并测试） | 把 `label` 求值结果或 `title` 回退填回输入框 |',
    '| 顶层 `boolean` | `auto` | 运行时布尔消费，`defaultValue` 仅作缺省提示 | 覆盖显式 `false`、用 `Boolean(x)` 把字符串 `"false"` 当真值不处理 |',
    '| 顶层 `number` | `auto`（G1） | 运行时数字消费，当前值须为有限数字或 undefined；清空写 undefined/删字段 | 把空串强转为 0 写入 Schema、把 NaN 或字符串静默字符串化后覆盖 |',
    '| 标量枚举 `options` | `auto` | `options` 值域来自契约，未知旧枚举值原样保留显示 | 打开面板即把未知值改写成首项 |',
    '| `object` / `array`（复杂配置） | 默认 `custom` 或 `readonly` | 仅有已验证专用编辑器且路径顶层才可 `custom` | 误配 `auto` 时用文本框/数字框编辑或 `JSON.stringify` 写回 |',
    '| `schema`（`body`/`dialog` 子 Schema） | 默认 `custom` 或 `readonly` | 有专用 Schema 选择/编辑面板时 `custom` | 自动文本框编辑 JSON 字符串覆盖子树 |',
    '| 非顶层路径（`style.width`、`themeCss.*`） | 默认 `custom`/`readonly` 或编辑器显式槽位 | 属性路径读写已由适配器专项测试证明无损 | 按扁平 key 写入 Schema 造成嵌套对象污染 |',
    '',
    '- **验收**：`number` 0/正数/负数/小数/清空 undefined/undo/redo/defaultValue 不写 Schema 在真实 `SchemaControls` 与 `VamisEditor` + `input-number` DOM 测试通过；`NaN`/字符串当前值与 `object`/`array`/`schema` 误配 auto 走只读；现有 editor 测试全绿。',
    '',
    '### 3.3 G2：通用样式解析/构建（0 组件行；Action 最小 styles pilot 仅证平台）',
    '',
    '- **状态**：**已完成（通用样式框架与 Action `className` pilot）**；Button 全量样式随后已在 P-ACT 收口，#16/#18 已完成；本 G2 平台记录不代表当时的组件完成态，组件 TODO 百分比不上调。',
    '- **已交付平台能力**：`packages/vamis-editor/src/style-contract.ts` 提供 `resolveEditorStyles`（请求 type 宿主显式 `styles` 含动态函数与 `[]` → 通用 canonical 宿主 `styles` → 内建 `contract.styles` → `none`；`unsupported` 空样式+诊断；深拷贝并复用组件词包注册）、`CONTRACT_STYLE_REF_TYPE = \'contract-style\'` 显式引用与 `composeStyleContractPanel`（复用 `themeBaseGroup`/`themeBaseFieldsSchema`/`singleCssGroup`，`capabilities` 映射与 `padding`/`margin` 独立隐藏，`selectors` → `wrapperCustomStyle[root或selector]`；只向已有 appearance 页自动收集未放置区域并按契约顺序不重复、支持 `exclude`、重复/丢失/手写冲突诊断与重组合幂等，稳定 `__editorId` 基于 className/用途）与 `localizeStyleContractPanel`（同实例切 locale 更新样式组 title、selector label、能力与状态标题，保持 rightTab/选中/collapse/Schema/undo）。`PluginInterface`/`BasePlugin` 增可选 `styles`，Manager 建 `pluginStyles` 索引并提供 `getPluginStyles`/`getStyleContractDiagnostics`；`buildPanelBody`/`panelBodyForType` 无 Manager 默认组合样式，`composeContractProperties: false` 保持未组合基础布局。`index.ts` 导出公共 API，`contracts` 纯入口边界不变。',
    '- **Action 平台最小 pilot 边界（已执行）**：`ACTION_CONTRACT.styles` 仅声明 `className` 一个区域（`default`/`hover`/`active`、`font`/`background`/`border`/`padding`/`margin`/`radius`、根 `.vamis-button` isRoot 与 `span` 两个 selector，zh-CN/en-US 齐全）。`buildButtonPanel` 已删除对应手写 `themeBaseGroup` 与 `singleCssGroup`，改为携带 `iconSize` 手写 `extra` 的 `contract-style` 引用；`level`/`activeLevel`/`size` 不动，全面板 className 基础组与 `自定义样式` 组、root/span 编辑器各一份。本刀**未迁 `iconClassName`**（仅保留原 `themeCss.iconClassName.iconSize` 附加字段），未改 `Action.vue` 运行时映射，未迁 Button 剩余复杂属性，#16/#18 均保持 `进行中` 并在 P-ACT 收口。',
    '- **验收结果**：通用夹具与 Action 单元/宿主/VamisEditor 测试随 editor 全量 **465/465** 通过（原 446 全保留），`pnpm typecheck` **0**；契约与词包 A/B 实验（仅 B 契约+词包新增未在布局引用的 `accentSurfaceClassName` 区域）在独立 fixture 上验证 A 不出现、B 自动出现一次并中英文切换，`ThemeColorControl` 写 `themeCss` 经真实 `useCustomStyle` 驱动目标 DOM class 与 `<style>` 注入。真实 Chromium（Playwright）实测 `getComputedStyle`：Action 按钮背景 `rgb(255, 255, 255)` → `rgb(26, 43, 60)`、undo 回白且去 class、redo 恢复且保留 `<style>` 规则，切英文组/选择器/能力标题更新而 Schema 与计算样式不变；fixture 背景 `rgba(0, 0, 0, 0)` → `rgb(26, 43, 60)` 同样通过 undo/redo 与 locale 保持验证。最终随通用框架收口复核根 `pnpm test` **3082/3082** 通过。',
    '',
    '### 3.4 G3：通用运行时 i18n 与漂移守卫（0 组件行）',
    '',
    '- **状态**：**已完成（平台机制与 Action 兜底验证；完整 Button 仍归 P-ACT）**。',
    '- **通用运行时语言资源机制**：`packages/vamis/src/component-runtime-locale.ts` 提供 `registerComponentRuntimeLocales(pack)`（委托 core 统一 `registerLocalePack`，按资源包对象身份 + 规范化 locale `normalizeLocale` 去重并调用 `extendLocale(locale, messages, false)`；G3D-a 起 editor `registerComponentContractLocales` 与新 `registerEditorLocales` 同样委托该 core API）与 `translateComponentRuntime(env, key, options)`；宿主预置键不被覆盖、宿主后续 `extendLocale`（默认 cover=true）可覆盖且再次挂载不复活已删覆盖，`env.translate` 显式优先，支持 `data` `{{}}` 插值与缺失 key 回退（`env.translate` 未命中再经 `makeTranslator(env.locale)` 回退，随后 `fallbackKey`/`fallback`，最终回退 key）。不依赖 editor/`event-locale.ts`、不 import SFC/`register.ts`，`contracts` 纯入口不注册任何语言、不引入 helper，无全量语言包副作用注册。',
    '- **Action 平台验证载体**：`Action.vue` setup 显式调用 `registerComponentRuntimeLocales(ACTION_EVENT_LOCALES)`；两处 catch 的非 `Error` 兜底统一为稳定 key `Action.runtime.failed`（zh-CN「操作失败」、en-US「Operation failed」，均在 `Action.locale.ts`），`Error.message` 原样保留、用户 `confirmText` 不覆盖。独立 Vue `VamisRoot`、SDK `vamis.embed`（初始 en、`updateProps` zh↔en、双实例隔离）、lazy 按需分块（加载 Action 前 key 未注册、加载后自动翻译、无需 editor）与 `VamisEditor` 同实例 zh→en→zh 均已用真实点击与真实 `env.notify` 验证；历史已入队 toast 不做 retroactive 改写声明，仅断言新触发通知跟随语言。未迁 `iconClassName`、P-ACT 复杂属性或 Button 其他运行时文案。',
    '- **漂移守卫**：`scripts/component-contract-drift.mjs` 纯评估器接入 `scripts/component-contract-plan.mjs` 与 `--check`，对真实漂移 `exit 1`；漏 en key、重复面板 auto 字段、失效/重复 `contract-style` 引用、契约 style 指向运行时扫描不到的挂载、事件回退 legacy/generic 均经夹具测试证明失败。覆盖与不能覆盖范围见 §5.3。',
    '- **验收结果**：editor 全量 **476/476**（原 **465** 全保留，新增 11 条）通过，SDK 全量 **1037/1037**（含本刀新增 12 条通用 helper/宿主/embed/lazy 测试）通过，`pnpm typecheck` **0**，`pnpm contract:plan:check` 通过（found canonical 1、内建专用面板类型 2、属性/样式/事件 4/1/3、运行时挂载待核 0）。`pnpm sdk:build` 后真实 Chromium 加载 `dist/sdk.js` 实测：宿主预置 `Browser host preset` 保留、A/B 双实例分别稳定 `操作失败`/`Operation failed`、`updateProps` zh↔en 跟随、`Error` 原样为 `dist-exact-message`、pageerror 0；浏览器脚本经 stdin 执行、本地静态服务与临时目录测试产物均已清理/不入库。最终根 `pnpm test` **3082/3082** 通过。',
    '',
    '### 3.5 G3D：设计器一致性 / i18n（Designer consistency / i18n，0 组件行）',
    '',
    '- **目标**：core 运行时、组件契约与 `vamis-editor` 外壳 / 共享控件 / 嵌套 `SchemaRenderer` 遵循同一 i18n 标准：稳定 key、core `registerLocalePack` / `makeTranslator` 注册与回退、宿主 `translate` 与预置/后续 `registerLocale`/`extendLocale` 覆盖优先、实例 `locale` 响应式、展示副本与业务 Schema / 稳定 ID 分离；禁止新增私有翻译器、初始化中文 `env` 覆盖宿主环境、硬编码新界面文案。',
    '- **G3D-a（基座 + 主壳公共页签，已交付子切片）**：core `registerLocalePack` 统一去重注册，`registerComponentRuntimeLocales` 与 `registerComponentContractLocales` 委托同一实现；editor `registerEditorLocales`（`Editor.*` 词包走同一 core API）、唯一 computed `editorTranslate` 与 `useEditorTranslate`（`EditorEventTranslateKey` 保留兼容 alias），`editorPanelEnv.translate`/`locale` 响应式同步；`SchemaControls`（及小范围同类 `MobileDeviceToolbar`/`EventSchemaForm`）不再无条件 provide 初始化中文 env；主壳左面板标题（组件/视图结构/源码/全局变量）、右侧普通 `properties/appearance/events` 与 CRUD `general/api/other` 页签显示、预览/编辑及公共组展示副本翻译。G3D-a 的证据已纳入 G3D 整批验收。',
    '- **G3D-b 已完成子切片（共享弹窗 + 事件/动作公共界面 + 主壳工具与通知首切片）**：`EventEditor`（添加事件、已添加提示、动作行工具提示/aria、拖拽提示、温馨提示前缀、空态、事件配置弹窗标题/说明/防重/埋点字段与校验错误/确认取消）、`EventActionDialog`（标题/说明/常用动作标签/执行动作/搜索与清空/未匹配/空态/动作说明/基础设置/高级设置/无配置内容/错误忽略选项与说明/阻断·执行·确认文案与 placeholder/提交校验、内置通用动作 label/description/group/field/options 展示副本经 `localizeActionOption` 与 `translateBuiltinActionText` 翻译而 `value`/`defaultValue`/`actionType` 不变、常用动作 localStorage `value` 不变、确认/取消写回语义不变）、`JsonValueInput` JSON 校验提示（供 `EventJsonFieldControl`/`EventSchemaForm` 复用）、`ContextDataDialog`（标题、当前/上层/上 N 层层级标签按 index 展示副本、确认取消）、`EditorScaffoldDialog`（缺省标题、向导步骤 aria、skip/prev/next/confirm/cancel 按钮与必填错误文案随语言即时更新，Schema 字段 label/title 不动）、`EditorSourcePanel`（内层 `VamisRoot` 显式 `:locale`/`:translate` 转发 + 源码解析错误展示文案可选 translator，无上下文调用默认中文不变）、`EditorInsertDrawer`/`EditorSubRendererPicker`（抽屉标题、系统/自定义页签、搜索 placeholder/aria、全部标签显示文案、详情、空态、替换/插入/取消/关闭 label）、`EditorQuickEditPopover`（关闭/加粗/斜体/段落标签 aria、内容/文字内容/文字格式标签与格式选项展示副本）、`VamisEditor` 主壳品牌/桌面移动 aria 与 tooltip/快捷键触发与弹窗/左轨工具提示（区分 `大纲`/`代码` 轨提示与 `视图结构`/`源码` 面板标题）/悬浮与折叠按钮/面板与画布拖拽提示/空页提示/系统与自定义组件与搜索/大纲查询与弹窗列表、`Manager` copy/cut/空剪贴板 paste 通知经 `EditorManagerConfig.translate` 实例 hook 解析（`VamisEditor` 注入当前 computed translator，无上下文 `new EditorManager` 保持中文）。`EditorPaletteItem` 默认中文 `previewEnv` 与 `EditorSourcePanel` 内层 `VamisRoot` 已修复显式转发祖先 `locale` 与统一 `translate`。以上随原始词包校验、同实例 zh→en→zh 全链路（不写 Schema/undo/选中/rightTab/未提交输入）与双实例弹窗隔离/宿主覆盖测试验收，相关证据已纳入 G3D 整批验收。',
    '- **G3D-b remainder（已完成并纳入整批验收，含 `editor-remainder-i18n.test.ts` 21 条新测试）**：主题/样式公共控件（`ThemeColorControl`/`theme-color.ts`/`theme-color-tokens.ts`、`ThemeBoxModelControl`/`theme-box-model.ts`、`ThemeShadowControl`/`theme-shadow.ts`、`ThemeFontControl`、`ThemeBaseFields`、`CssCodeEditor`，及 `theme-base-builder.ts` 尺寸/默认标签展示副本）与 `ScaffoldFetchColumns`、`MobileDeviceToolbarControl` 公共文案；API 配置三组件与 `api-config.ts`（`buildApiErrorKeys` 存稳定 `Editor.api.*` 键，确认时才构建值，`urlRequired`/`cacheInvalid`/`jsonInvalid`/`jsonNotObject` 随语言即时切换，`method`/`dataType`/URL/用户 messages/adaptor 代码原值不变）；remark 三选项与设置弹窗公共文案；`KvDataEditor`/`ListItemsEditor` 固定文案（用户 `fields[].label`/`options`/`addText`/`emptyText` 自定义值不动）；`JsonValueInput` 沿用首切片 JSON 校验提示。词包层面 `EDITOR_LOCALES` 扩至 548 键并把 `style-contract.ts` 的 `Editor.styleContract.*`（13 键）与 `panel-special-controls.ts` 的 `Editor.contractProperty.*`（2 键）从私有 `extendLocale` 迁入统一 `registerLocalePack` 注册。env 审查结论：`EditorFrame` 独立 `createApp` 现显式安装独立 `createPinia` 并给 `VamisRoot` 传响应式 `:locale` 与 `:translate`（优先 `env.translate`），修复宿主 `env.translate` 后续变更到不了 iframe 内层运行时的断链；`VamisEditor` `previewEnv` 显式补 `locale`/`translate` 且桌面画布 `VamisRoot` 显式传 `:locale`/`:translate`（`VamisRoot` 本身不消费 `env.translate` 变更，必须走 prop），`MiniEditor` 独立入口与主画布一致；业务 label/title 不做键翻译，节点级 `en-US` schema 覆盖与 `env.replaceText` 按 core 原语义生效（均有测试实证）。',
    '- **G3D-c（已完成并纳入整批验收）**：1）硬编码中文/私有通道存量守卫与少量公共 chrome 清理：`scripts/editor-i18n-guard.mjs`（+ `.d.mts` 与 Vitest 9 条）用 TS AST + `@vue/compiler-sfc` template AST 统计 UI 字符串字面量/模板文本/属性（排除注释、属性键、`value`/`defaultValue` 子树与标识符字段、测试/fixtures/词包中文），基线 JSON `packages/vamis-editor/test-fixtures/editor-i18n-baseline.json` 冻结为 100 个扫描生产文件、49 个含中文文件、2278 处上限（逐文件只减不增，新文件含中文即失败）；`makeTranslator` 按文件白名单上限、`extendLocale` 生产白名单 `{}`（统一走 `registerLocalePack`）、`provideEnv` 仅白名单两处且内联 `provideEnv(createDefaultEnv(...))` 全禁；负例（新中文文件/超上限/私有 extend/makeTranslator/默认 env 覆盖及真源内存副本注入）均失败，减少计数通过。`EditorNodeToolbar`「更多」、`GlobalVariablesPanel`、`EditorOutlineDrop` 提示、`ContextJsonTreeNode` aria/计数与 `preview.ts` 内置画布占位已清理（自定义 `region.placeholder`/`label` 与业务值不动），剩余 `panel-metadata.ts`/`event-actions.ts`/`scaffold-forms.ts` 等存量基线由 CCP 批递减。2）事件 `dataSchema` 变量提示最小真实实现：`EditorEventOption.dataSchema` 深拷贝并递归翻译 `title`（函数型保留不调用），`flattenEventVariables` 展平路径（`context`、`context.nativeEvent`，数组项 `rows[].name`），`EventEditor` 按 `draftEventName` 传 `EventActionDialog` 只读变量区（中文 `可用事件变量`/`上下文`/`鼠标事件对象`，英文 `Available event variables`/`Context`/`Mouse event object`；无 dataSchema 不渲染空框）；真实 Action click 契约测试与运行时 `${event.context.nativeEvent.type}` → `click` 验证路径与 payload 对应，弹窗取消不改 Schema/undo、确认写回并可 undo。3）并排双实例 Chromium 验收：宿主页并排两个独立 document iframe 各挂一个 `VamisEditor`（避免同 document 模态遮罩互挡），覆盖主壳页签/公共组、同时打开的动作弹窗（含变量提示与切语言）、ThemeColor popover、Remark 设置弹窗与未提交 title 草稿、已迁 Action 面板、桌面与移动 EditorFrame iframe 画布内置运行时提示（`操作失败`/`Operation failed`）、宿主 `translate` 只作用目标实例、业务 label/title（`添加事件`/`属性`）不被当键翻译，19/19 通过、0 pageerror（`/tmp/vamis-g3d-c-verify/report.json`）。',
    '- **Checklist 与状态（已完成）**：G3D-a/b/c 全部交付，根 `pnpm test` **3140/3140**、editor **560/560**、typecheck 0、i18n guard 与 Chromium 双实例矩阵 **19/19** 通过；§7.4.1 `G3D:*` 八项统一勾选，§7.3 已记录整批验收，下一阶段恢复 P-ACT。',
    '',
    '### 3.6 P-ACT / P-DIV / P-IT：平台之后的三组组件试点（G0–G3 与 G3D 验收后才允许启动/继续）',
    '',
    '- **P-ACT（#16 `action` + #18 `button`，同一 canonical `action` 单元，2 行 1 单元，已完成）**：G0–G3 与 G3D 验收之后继续收口 Button 组件自身范围：',
    '  1. **CC-04b 属性迁移收口（48 项 + 显式 owner 边界）**：`ACTION_PROPERTIES` 共 48 项（31 auto + 17 custom），覆盖 39/40 `TYPE_CATALOGS` 种子属性与 `iconOnly`/`tooltipRootClose`/`vendor`/`popOverContainerSelector`/`reload`/`tooltipTrigger`/`args`/`messages`/`onClick` 9 个非种子运行时字段；`actionType` 保持面板原 10 项子集与 unknown 旧值保真，`activeLevel` 与 `level` 共用 options。唯一未入契约种子键 `link` 由 `url` 字段（`actionType=url/link` 条件显示）与 `actionJumpUrl` 的 `rec.url || rec.link` 回退覆盖；`target`/`copy`/`content`/`onEvent`/`componentId`/`componentName`/`disabled`/`visible`/`visibleOn`/样式通道等不进入 `ACTION_PROPERTIES` 的字段全部由 `ACTION_NON_PROPERTY_FIELDS` 给出 owner 与理由。复合/联合 `custom` 字段无专用编辑器时统一走 `contract-property-readonly` 只读提示 + 当前节点源码入口，不字符串化。',
    '  2. **运行时 i18n、样式与升级收口**：`Action.runtime.failed` 与倒计时默认模板 `Action.runtime.countDown`（组件词包）、`Toast.fallback`/`Action.requestFailed`（core 词包）均已双语接入并经 SDK `updateProps` 验证；样式 `className`/`iconClassName` 2 区域、hover/active `:not(:disabled):not(.is-disabled)` 权重守卫与 CSS 编辑器 `wrapperCustomStyle` 真实改写/undo/redo 通过 Vitest 与真实 Chromium `getComputedStyle` 自检（`/tmp/vamis-pact-final-verify/report.json` 9/9）。完整 Action A/B（B 仅契约/词包新增字段与样式区域）与真 `Action.vue` B→A→B 深等保真通过；`P-ACT` 八项 Checklist 与 `unit:action` 已全部勾选，标准根 `pnpm test` **3208/3208** 通过。',
    '  - **验收**：Button 单元八项 DoD（§5.1）全部通过，#16/#18 已同步标记 `已完成`，`unit:action` 已勾。',
    '- **P-DIV（#4 `divider`，1 实施单元，已完成）**：Divider 独立 canonical 契约已落地：7 种子属性全入契约（6 auto + `title` `schema/custom`+customField 字符串/数字编辑与对象/数组只读源码，全部无 `defaultValue` 由 core 动态回退）；样式 `titleWrapperControlClassName`/`titleControlClassName` 2 个仅 `default` 区域（运行时 weights 仅 default `important`，不伪造 hover），均不声明 `selectors`（`wrapperClass` 未挂 DOM）；`click`/`mouseenter`/`mouseleave` 3 宿主事件契约接管，`resolveEditorEvents` 泛化到 canonical 自身并保留 `submit`/`reset` 回退；运行时内置文案审计为无、纯入口零词包注册；A/B 与 B→A→B 深等保真、真实 Chromium **14/14** 与标准根 `pnpm test` **3264/3264** 通过。八项 Checklist 与 `unit:divider` 全部勾选，#4 已完成，下一阶段为 P-IT。',
    '- **P-IT（#84 `input-text` + #67 `input-password`，同一 canonical `input-text` 单元，2 行 1 单元，已完成）**：',
    '  - `input-password` 在 `RENDERER_DEFS` 是 `input-text` 的静态 alias，两行共享 `contract.type = \'input-text\'` 规范契约；`input-password` 专有 `revealPassword` 等属性与 `review`/`encrypt` 事件用场景 overlay/请求 type 策略限定，不污染普通 `input-text`。',
    '  - 完成 **CC-06 第 1 步 `input-text` 事件契约**：核 `change/focus/blur` 与 `INPUT_TEXT_EVENTS` 中 `review/encrypt` 的真实派发与 payload，补齐真实支持的事件，删除 `TYPE_EVENTS[\'input-text\']` 与 `BUILTIN_PLUGIN_EVENTS[\'input-text\']`，泛化 `event-actions.ts` 写死 `button`/`action` 的 canonical 继承并保留 `submit`/`reset` 回退。',
    '  - 沉淀 FormItem 共享需求（label/description/remark/required/validations/labelWidth/horizontal/size/disabled 等）作为 G4 输入；广泛表单项推广一律等 G4。',
    '  - **验收**：30 属性（26 auto + 4 custom）、3 样式区域、8 场景事件与 8 个运行时文案键已落地，旧清单已删除；A/B 与 B→A→B、标准根 `pnpm test` **3311/3311**、Chromium **20/20**、`pnpm build` 与 preview:size 均通过。P-IT 八项 Checklist 与 `unit:input-text` 全部勾选，CCP-084/CCP-067 同步完成，下一阶段为 G4。',
    '- **组件推广放行闸门**：P-IT 验证完成后才执行 **G4 共享 FormItem/Options/Control 契约**；G4 全绿并回归 InputText 后，才允许启动 `B-*` 批量推广。',
    '',
    '### 3.7 G4：共享 FormItem / Options / Control 契约（#29 formitem、#31 options、#30 control）',
    '',
    '- **`formitem`（#29）**：声明 FormItem 外壳共享属性片段/契约工厂（`name/label/placeholder/description/labelRemark/remark/required/disabled/readonly/visibleOn/disabledOn/validateApi/validateOnChange/size/horizontal/labelWidth/labelAlign` 等，以运行时 `FormItem.vue`/`formContext.ts` 与 Amis FormItem 逐项核对后定稿）；表单项控件的规范契约通过共享片段组装自身 `properties`（每个组件契约仍是完整自包含的 `properties` 数组或经确定性纯函数展开），面板合并公共组按稳定 `__editorId` 去重。`static` 与 `validations` 复杂对象走 `custom`/`readonly`。',
    '- **`options`（#31）**：抽取 Options 共享属性片段（`options`/`source`/`labelField`/`valueField`/`multiple`/`joinValues`/`extractValue`/`delimiter`/`searchable`/`searchApi`/`filterOption`/`clearable` 等，以 `optionsControl.ts`/`options.ts` 与各控件差异核实），形成可被 Select/Checkboxes/Picker/Tree/Transfer 契约复用的纯函数，不建全局可变共享数组引用。',
    '- **`control`（#30）**：表单项包裹控件契约，复用 FormItem 片段并核专属包裹字段。',
    '- **验收**：共享片段在 InputText（P-IT 回归）+ 至少 2 个差异较大的选择器/输入组件夹具上验证无字段重复、无交叉污染；`object`/`array` Options 配置走已验证 `custom` 或只读边界；通过后才放行 `B-*` 批次。',
    '- **G4 最终验收（已完成）**：三个 canonical（`formitem`/`options` 的最终单元 ID 为 `unit:contract:formitem`/`unit:contract:options`，`control` 为 `unit:control`）代码、测试与 Chromium 证据完整；标准根 `pnpm test` **3362/3362**、Chromium **17/17**、构建与 preview:size 全过。§6 三行与三个最终单元已同步完成，G4 八项 Checklist 全勾，后续 B-* 批次按执行顺序推进。完整证据见主规格 §13 G4 记录与 `/tmp/vamis-g4-verify/`。',
    '',
    '### 3.8 跨阶段共享平台技术规则（所有批次必须遵守）',
    '',
    '- **契约文件与出口**：规范组件同目录建 `<Name>.meta.ts`（纯数据、无注册副作用、不 import `.vue`/editor）与 `<Name>.locale.ts`（zh-CN/en-US 与纯本地化函数）；`contracts.ts` 的 `DEFAULT_ENTRIES` 只收录规范契约（如 `contract.type = \'action\'` 收录一次，`button` 由 alias 索引命中，不再单独加 `button` 条目）。同一 canonical 的 3 个日期行或 2 个 KV/Office 场景不得产生两份同名 `type` 契约条目。',
    '- **纯入口与包边界**：`contracts` 子路径不得拉入 SFC、`register.ts` 或 editor；组件运行时语言包只随对应组件懒加载注册，不进全量 contracts 首屏索引；不引入新的 i18n 库或第二套 locale 状态。改 exports/构建入口后必须跑 `pnpm build` 与 `pnpm preview:size`。',
    '- **共享事件解析**：`resolveEditorEvents` 的优先级保持「请求 type 宿主显式（含动态函数与显式 `[]`）→ 允许继承的规范 type 宿主显式 → 内建契约 → legacy（含 submit 类型回退）→ generic（仅未接管回退）」。将写死的 `button`/`action` canonical 继承改为按 `getComponentContract` 返回的 `canonicalType` 泛化时，必须保留场景策略（`input-password`/`submit`/`reset` 等不盲目复制全部主类型事件或属性），且已删 legacy 项不得经 `BUILTIN_PLUGIN_EVENTS`、`EVENT_LOOKUP` 或 `GENERIC_EVENTS` 复活成新增可选项。',
    '- **组件专有动作与 `dataSchema`**：通用动作继续由全局动作系统提供；组件专有动作只有运行时真实支持 `doAction` 调用时才写进契约 `actions`（当前全组件未迁，属于每刀核对项）。`dataSchema` 已可本地化但事件 UI 变量提示尚未全消费——契约先保证 `dataSchema` 结构与真实 payload 一致，不声称面板变量提示已自动生效，若面板已支持提示则加真实路径测试。',
    '- **`TYPE_CATALOGS` 与种子定位**：`TYPE_CATALOGS` 服务于 core `registerRenderer` 智能感知/补全与文档提示，不是右侧面板能力真源。本计划只要求删除 **editor 侧** 重复能力清单；不要在某组件契约切片里顺手删除种子表字段导致 schema 补全测试失败（若 G0 决定后续收敛种子与契约的关系，单独立项并跑 core 测试）。',
    '',
    '## 4. 批次划分、执行顺序与并行规则',
    '',
    '### 4.1 执行总顺序与显式调序理由',
    '',
    '```text',
    'G0 平台：审计/协议/locale/冲突校验',
    '  → G1 平台：通用属性适配与解析（boolean/string/enum/readonly + number）',
    '  → G2 平台：通用样式解析/构建（Action 最小 styles pilot 仅证平台，不收口 Button）',
    '  → G3 平台：通用运行时 i18n 与漂移守卫',
    '  → G3D 平台：设计器一致性 / i18n（G3D-a 基座+主壳页签 → G3D-b 公共控件 → G3D-c 存量守卫与双实例全工作区验收；全部验收后才继续组件批）',
    '  → P-ACT 组件试点：Button/Action 同一单元收口（CC-04b 复杂属性 + i18n/样式收口，2 行，保持进行中直至 DoD 全过）',
    '  → P-DIV 组件试点：轻/中 Divider',
    '  → P-IT 组件试点：InputText XL（含 alias input-password 同单元；CC-06 input-text）',
    '  → G4 共享契约：FormItem / Options / Control（P-IT 之后）',
    '  → 布局/功能（B-L01 → B-L02 → B-F01）',
    '  → 基础表单（B-FormCore [CC-06 form] → B-FormB1 → B-FormB2）',
    '  → Options 家族（B-Opt1 → B-Opt2 → B-Opt3）',
    '  → 日期家族（B-Date1 → B-Date2）',
    '  → 展示（B-DispText → B-DispBadge → B-DispChart → B-DispCard → B-DispMedia）',
    '  → 反馈/其他（B-Feed1 → B-Feed2 → B-Overlay Dialog/Drawer）',
    '  → 重型枢纽：页面/服务/应用（B-PageSvc [CC-06 page]）→ 表格族（B-TABLE）→ CRUD（B-CRUD [CC-06 crud]）',
    '    → 重型编辑器 / 上传 / 组合向导 / 键值 / 条件与 Schema 构建器（B-Editor … B-Builder）',
    '```',
    '',
    '**相对家族默认顺序的显式调整及理由（均可由 `--check` 验证）：**',
    '',
    '0. **用户确定的优先级调序：平台 G0–G3 与设计器一致性 G3D 先于一切组件批继续推进，Button 剩余复杂属性移出平台必需项**：先完成 G0（审计/协议/locale/冲突校验）、G1（number 通用属性适配）、G2（通用样式构建，Action 仅最小 styles pilot）、G3（通用运行时 i18n 与漂移守卫）四个 0 组件行平台批，并在 G3 与 P-ACT 之间插入 G3D（Designer consistency / i18n，0 组件行平台批，分 a/b/c 三阶段验收）；G3D 验收后已完成 P-ACT、P-DIV 与 P-IT（根 3311/3311、Chromium 20/20 与八项 Checklist 全过）；下一阶段进入共享 FormItem/Options/Control（G4，名称保持共享 FormItem/Options，避免与平台 G3 重号）。`--check` 断言批次总数 36、平台批为前五批（G0/G1/G2/G3/G3D）且 `rows` 为空、P-ACT 与所有后续非平台批均在 G3D 之后、推广批均在 G4 之后。',
    '1. **`input-password`（#67）并入 `P-IT` InputText XL 试点批**：按 TODO 分类它原可排后面，但 `RENDERER_DEFS` 将 `input-password` 定义为 `input-text` 的静态 alias，共享规范契约键 `input-text`。若拆到后续批次，一旦 `input-text` 契约入索引，`input-password` 会立刻经 alias 命中部分契约而出现属性/事件半迁移。故将两行作为同一实施单元在 `P-IT` 一次闭环（CC-06 第 1 步 `input-text` 也在此完成）。',
    '2. **`page`（#1）不放在早期「布局/功能」批，而与 `service`/`app` 组成 `B-PageSvc` 重型枢纽批放在 `form` 之后、`crud` 之前**：CC-06 硬约束要求事件契约顺序 `input-text → form → page → crud`，同时要求每组件按垂直切片干净收口、避免长期双真源。把页面/服务/应用三个数据域/容器枢纽作为 heavy 批（3 单元）排在 `B-FormCore`（CC-06 `form`）之后，既严格满足 `form < page`，也让 `page` 与 XL/L 枢纽同组，不拆开 `page` 的属性与事件两半。`page` 批次前置声明 `B-FormCore`，执行表顺序也严格位于 `form` 之后。',
    '3. **表格族 `B-TABLE` 排在 `page` 之后、`B-CRUD` 之前**：`crud` 强依赖表格列模型与分页/选择契约，`table/table2/table-view` 先行共享列契约可减少 CRUD 返工；CC-06 只约束到 `crud`（此时 `input-text < form < page < crud` 依然严格递增）。`Dialog/Drawer`（`B-Overlay`）作为反馈分类的重型弹层容器标 `heavy`（2 单元）放在「反馈/其他」阶段尾部，不受常规批 4–12 下限限制。',
    '',
    '### 4.2 批次总览表',
    '',
    '- 估算口径（纯 AI 编码执行）：全计划所有批次（含 G0–G3 与 G3D 平台批）统一为 **「审计后待测 / 按批次记录实际 AI 分钟」**，不预填日历工期类数字；实测结果回写到 §7.3 的 `实际 AI 分钟` 列。',
    '- `kind` 规则：`normal` = 常规推广批（每批 **4–12 个实施单元**，本计划全部满足）；`heavy` = 重型批（每批 **1–3 个实施单元**，重型单独或 2–3 个）；`platform`（G0–G3 与 G3D，均 0 组件行）、`pilot`（P-ACT 2 行 / P-DIV 1 行 / P-IT 2 行，各 1 实施单元）、`shared-contract`（G4）为平台、试点与共享契约特例（单元数见下表）。',
    '',
    '| 顺序 | 批次 ID | 阶段 | kind | 主题 | 行数 | 实施单元数 | 状态分布（未/进/完/阻） | 前置批次 | 建议 lanes |',
    '|---:|---|---|---|---|---:|---:|---|---|---|',
    ...BATCH_DEFS.map((b, i) => {
      const rowsInB = audited.filter((r) => r.batchId === b.id)
      const units = new Set(rowsInB.map((r) => r.unitKey)).size
      const sc = countBy(rowsInB, (r) => statusByN.get(r.n))
      const dist = `${sc['未开始'] || 0}/${sc['进行中'] || 0}/${sc['已完成'] || 0}/${sc['阻塞'] || 0}`
      return `| ${i + 1} | ${b.id} | ${b.stage} | ${b.kind} | ${mdCell(b.title)} | ${rowsInB.length} | ${units} | ${dist} | ${b.pre.join(', ') || '—'} | ${b.lanes} |`
    }),
    '',
    '### 4.3 各批次执行要点与覆盖组件（按批次顺序）',
    '',
  )

  for (const b of BATCH_DEFS) {
    const rowsInB = execOrder.filter((r) => r.batchId === b.id)
    const typesDesc = rowsInB.map((r) => `\`${r.type}\`(#${r.n})`).join('、')
    push(`- **${b.id}｜${b.title}**（${rowsInB.length} 行 / ${new Set(rowsInB.map((r) => r.unitKey)).size} 单元，前置：${b.pre.join(', ') || '无'}）`)
    push(`  - 组件：${typesDesc || '平台任务，不占 155 组件行'}`)
    push(`  - 重点：${b.focus}`)
  }

  push(
    '',
    '### 4.4 并行 lane 适用条件（2–4 条纯 AI 编码 lane）',
    '',
    '- **默认 1–2 条 lane**：所有 G0–G3 与 G3D 平台基线阶段（平台批本身串行顺序验收），以及试点阶段与重型批中共享契约片段尚未抽出的阶段。重型的「单独 1 个」批（如 `B-CRUD`）在组件内按「属性组 → 样式 → 事件 → 清理」垂直切片串行，不为凑 lane 并行改同一契约文件。',
    '- **开 3 条 lane 的条件（需同时满足）**：当前批次为 `normal` 且实施单元数 **≥ 8**；拆分后的各 lane 负责的规范契约/词包/组件测试文件互不重叠；**没有任何一个规范共享单元（多行共享同一 canonical）被拆到不同 lane**（例如 `B-Date1` 的 `input-date/input-datetime/input-time` 三行必须整体在 lane A，lane B 只能拿 `input-month` 等独立 canonical，且共享日期片段一旦需改动先由主 lane 串行落盘）。',
    '- **开第 4 条 lane 的条件**：仅当 `normal` 批实施单元数 **≥ 10**、共享属性片段与样式契约 helper 已提前在本批开工前合入稳定基线（lane 只写各自组件的 `*.meta.ts`/`*.locale.ts`/专属测试，不改公共 helper）、且收口人已安排好公共索引文件的串行合并窗口。不满足任一条件时退回 2–3 条 lane。',
    '- **同一 SFC 多 canonical 的 lane 隔离**：如 `input-month` 与 `input-date` 共用 `InputDate.vue`，不同 lane 分别改各自契约时**不得同时改 `InputDate.vue` 的运行时逻辑**；若某字段确需改运行时消费，先在批内协调将该运行时改动归并到单一 lane 提交。',
    '',
    '### 4.5 共享文件串行规则（防多 lane 互相覆盖）',
    '',
    '以下文件同一时刻只允许 **1 个 lane / 收口人** 编辑，其他 lane 需要变更时排入串行队列或交收口人统一合并：',
    '',
    '| 文件 | 串行规则 |',
    '|---|---|',
    '| `packages/vamis/src/contracts.ts`（`DEFAULT_ENTRIES`、导出） | 各 lane 新建各自 `*.meta.ts`/`*.locale.ts`；往 `DEFAULT_ENTRIES` 追加与公共导出修改由批次收口人在合并窗口串行执行（每行一个 entry 减少冲突），并跑 contracts 纯入口边界测试。 |',
    '| `packages/vamis-editor/src/event-actions.ts` | `resolveEditorEvents` canonical 泛化只允许在 P-IT 试点窗口改一次并回归；删除各组件 `TYPE_EVENTS` / `BUILTIN_PLUGIN_EVENTS` 条目由收口 lane 在对应组件契约事件 GREEN 后串行执行，不同时并发改同一对象字面量。 |',
    '| `packages/vamis-editor/src/panel-metadata.ts`、`panels.ts`、`builtins.ts`、`property-contract.ts` | `number` 通用属性适配在 G1 落地、通用样式构建在 G2 落地；各组件手写面板字段删除、改为 `contract-property` 引用或调整 `PANEL_BUILDERS` 映射时，同一文件串行 rebase，禁止两条 lane 同时重写 `withCommonPropertyGroups` 或公共外观函数。 |',
    '| `packages/vamis/src/renderers/*.vue`、`form/*.vue` 等共享运行时 SFC | 同一规范单元/同一 SFC 的多行只在一个 lane 改运行时；其他组件批次不得顺手改公共 SFC 样式或事件派发逻辑（如发现运行时缺口，登记后单独开 RED→GREEN 切片）。 |',
    '| `packages/vamis/src/renderer-defs.ts`、`renderer-loaders.ts` | 生成文件，禁止手改；本契约迁移计划原则上不改注册 type/alias，若宿主需要调整注册，单独运行 `pnpm registry:gen` 并过 `pnpm registry:check`。 |',
    '| `CONTEXT.md`、主规格 §13 状态、本计划生成文件 | lane 内编码者不直接并发改 `CONTEXT.md`；由批次收口人统一写「最近交付」一句、「后续计划」一条，并运行 `pnpm contract:plan` + `pnpm contract:plan:check` 更新本计划。TODO 完成度百分比保持不动。 |',
    '',
    '## 5. 每批 Definition of Done（验收门禁）与状态更新规则',
    '',
    '### 5.1 统一 Definition of Done（八项缺一不可）',
    '',
    '本计划内每个组件实施单元（含批次内所有单元）只有满足以下全部条款才可标 `已完成`。迁移契约**不等于**运行时 Amis 语义已 100% 对齐，因此**本计划执行本身不上调组件 TODO 完成度百分比**；若某刀另按组件任务卡补齐了运行时缺口，须按组件 TODO 独立规则验收，不与契约迁移混为一谈。',
    '',
    '1. **真实属性写回 / undo**：在真实 `VamisEditor` / `Manager` 面板通过真实控件交互修改字段，业务 Schema 仅变化目标路径，`pipeIn`/`pipeOut` 各执行一次，`undo`/`redo` 精确恢复；打开面板、切分组、切语言、保存其他字段均不补写 `defaultValue`，不触发多余 `change` 历史；显式 `false`/`0`/`""`/`null` 不被默认值覆盖；动态缺省（如 `primary` 回退、纯图标尺寸）不被写死；未知旧枚举值不被首项覆盖；`custom`/`readonly` 复杂对象不字符串化、不写历史，只读入口可真实展开当前节点源码。',
    '2. **真实事件 payload**：契约事件在编辑器事件下拉出现且只出现一次（Manager 与无 Manager 路径一致）；通过画布/运行时真实用户操作触发一次且仅一次 `onEvent`，执行配置动作并核对 payload 字段/类型与契约 `dataSchema` 一致；`eventName` 与 `onEvent` 键在切语言后完全不变；宿主显式 `events`/`pluginEvents` 与显式 `[]` 覆盖优先级正确；已删除的 legacy 项不再出现在新增可选列表中。',
    '3. **真实计算样式**：外观面板修改样式控件后，写入 `themeCss` / `wrapperCustomStyle` 的键与契约 `styles` 及运行时 `useCustomStyle` 挂载一致；在真实浏览器 DOM 上用计算样式（`getComputedStyle` 或 Playwright 实测）断言目标 DOM 元素、对应 `default`/`hover`/`active`/`focused`/`disabled` 状态与选择器（含 `wrapperCustomStyle` 根/子选择器）生效；卸载或重置后样式清理正确。只断言 JSON 多出键或 `<style>` 标签存在不算通过。',
    '4. **zh-CN / en-US 双语**：直接核对组件原始语言包 `zh-CN` 与 `en-US` 键齐全非空、键集合一致、插值参数集合一致；同一已挂载实例切语言后字段名、选项标签、事件名显示、事件说明、`dataSchema` 标题、样式区域标签与运行时内置提示同步变化，而 Schema/事件名/选择器/`className`/撤销栈/选中节点/未提交输入不变；宿主 `translate` 与预置/后续 `registerLocale` 覆盖优先，内建注册用 `extendLocale(..., false)` 不覆盖宿主预置，缺键回退正常。若组件无内置运行时文案，须在源码核实后在任务单注明「运行时内置文案：无」，不伪造提示字符串。',
    '5. **A/B 或等效升级**：按主规格 §12.1 思路，用**同一套 editor 生产代码、布局和宿主配置**分别挂 A（旧契约/词包）与 B（新契约/词包）证明：B 仅改组件契约与语言资源即可让新增真实属性、枚举值、事件或样式区域出现并真实生效，A 不出现；覆盖带未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 保真。轻组件若使用等效证明（例如基于通用升级夹具 + 本组件契约差量快照与真实面板注入），必须在任务单写明等效理由并经复核确认覆盖「editor 零源码改动即升级」判据。',
    '6. **旧清单删除**：已迁入契约的属性字段、枚举 options、默认值和事件清单从 editor 旧手写处删除（`panel-metadata.ts` 对应手写控件或插件 `panelBody`/`typeProps` 重复项、`event-actions.ts` 的 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 及 `builtins.ts` 中对应预填列表）；保留的布局槽位用 `contract-property` 引用契约，不再复制 label/options/defaultValue 真源。CRUD 批同时清理 `TYPE_EVENTS.crud2` 并回归；Button/InputText/日期/模板等 alias 相关回退逐项回归（`submit`/`reset`/`multi-select`/`static-table` 等不在误删范围的要保留）。',
    '7. **根 test / typecheck 与边界门禁**：每个垂直切片遵循 RED → 最小实现 → GREEN；单组件收口运行相关定向测试与 `pnpm typecheck`（必须 **0 错误**）；**批次收口必须跑根 `pnpm test`（全绿，含 `version:check`、`registry:check`）与 `git diff --check`**。修改包 exports、`contracts` 入口、Vite alias 或 lazy 入口时加跑 `pnpm build` 与 `pnpm preview:size`；`package-boundary` 与 contracts 纯入口依赖检查通过。面板结构、样式或交互有可见变化时按 `.cursor/rules/amis-visual-verify.mdc` 补 Amis + Vamis 双站真实浏览器验证与截图。',
    '8. **计划状态与 Checklist 回写**：批次收口人把本计划执行表中该单元所有行「状态」统一更新（全单元过八项才一起改 `已完成`），并在**同一笔手动编辑**中把 §7.4.2 该单元的最终验收行改为 `- [x]`（不拆单元），勾选 §7.4.1 本批对应 DoD 项，填写 §7.3 实际 AI 分钟与证据链接，运行 `pnpm contract:plan`（同步批次状态汇总并保留勾选）和 `pnpm contract:plan:check` 通过后交付，并在 `CONTEXT.md` 更新「最近交付」一句与「后续计划」一条（TODO 百分比不动）。',
    '',
    '### 5.2 状态流转与 Checklist / 状态列回写规则',
    '',
    '- 状态词只允许：**`未开始`**、**`进行中`**、**`已完成`**、**`阻塞`**。',
    '- **初始状态与预勾**：P-ACT、P-DIV、P-IT、G4、B-L01、B-L02、B-F01、B-FormCore、B-FormB1、B-FormB2、B-Opt1、B-Opt2、B-Opt3、B-Date1、B-Date2、B-DispText、B-DispBadge、B-DispChart、B-DispCard、B-DispMedia、B-Feed1、B-Feed2、B-Overlay、B-PageSvc、B-TABLE、B-CRUD、B-Editor、B-Upload、B-Combo、B-KV 与 B-Builder 对应的 155 个 CCP 行已完成，无剩余未开始行；这 31 个组件/共享批的 148 个最终单元已勾。G0–G3D 平台批及上述 31 批的八项 Checklist 均按完整证据默认勾选 `[x]`，其余批次和单元最终验收默认 `[ ]`，按实际执行状态持久化。',
    '- **勾选格式与持久化**：每行 checkbox 固定为 ``- [ ] `itemId` 说明`` 或 ``- [x] `itemId` 说明``（小写 `x`、单反引号 ID、ID 与说明之间一个空格）。手动勾选只改方括号内的空格/`x`，**不要改 item ID 或增删/挪动行**；item ID 用「批次 ID + DoD 维度 ID」（如 `P-ACT:events`）或「`unit:` + canonical unitKey」（如 `unit:action`、`unit:input-text`），重生成按这些稳定 ID 对齐磁盘勾选（显式取消 `[x]`→`[ ]` 也会保留），不依赖行号或标题文字。任何改文案/增删维度都须改 `scripts/component-contract-plan.mjs` 后重生成。',
    '- **认领与推进**：某实施单元开始编码时将单元内所有行改为 `进行中`；同一 `unitKey` 的多行（如 `action`/`button`、`input-text`/`input-password`、`input-date`/`input-datetime`/`input-time`、`html`/`tpl`、`office-viewer` 双行）状态必须一致推进、同时完成，不得单独标完成。**部分维度勾选允许 `进行中` 状态**：§7.4.1 批次 Checklist 勾了几项而执行表仍为 `进行中` 是正常中间态，`--check` 不报错。',
    '- **最终验收与状态列的回写顺序（强一致，缺一不可）**：',
    '  1. **收口前**：确认该 canonical 单元八项 DoD 全部满足、§7.4.1 对应批次维度已验证、§7.3 已填 AI 分钟与证据。',
    '  2. **同一笔手动编辑改两处**：把 §6 执行表中该单元**所有行**「状态」改为 `已完成`，**同时**把 §7.4.2 该单元唯一一行 `- [ ] \`unit:...\`` 改为 `- [x]`。不要分两次保存后跑生成器（`--check` 与重生成都会拦截最终验收勾选与状态不一致、或 item ID 重复；缺行/旧版无 Checklist 则由重生成按默认态补齐）。',
    '  3. **重生成与校验**：依次运行 `pnpm contract:plan`（按稳定 ID 保留勾选与状态并刷新审计摘要/批次状态分布）和 `pnpm contract:plan:check`（显式校验「已完成」↔已勾最终验收双向一致、155 CCP 各覆盖一次、canonical 不拆、item ID 无非法/重复/缺失）。',
    '  4. **回退顺序**：复核发现不达标需回退时，在**同一笔编辑**中把该 `unit:*` 行改回 `- [ ]` 并把执行表该单元所有行改回 `进行中`（或 `阻塞`），再运行 `pnpm contract:plan` 与 `--check`。批次收尾则在该批全部单元完成后勾齐 §7.4.1 剩余项（尤其 `writeback`）。',
    '- **阻塞**：外部契约/平台缺口确实阻塞时保持或改为 `阻塞`（此时最终验收必须为 `[ ]`），并在 §7.3 或当轮说明中写明阻塞原因（遵循 AGENTS「未合入的项保持原状态并注明阻塞」，不虚报完成）。',
    '- **刷新与校验**：' +
      `\`pnpm contract:plan\` 重算实时审计数据（若其他主线代码变动导致计数变化，表格摘要会随之更新）并保留磁盘上已有的合法状态、§7.4 勾选与 §7.3 记录块；\`pnpm contract:plan:check\` 校验 155 完整、编号/type/批次/链接/状态合法、批次规则与 CC-06 顺序、${EXPECTED_BATCH_COUNT} 批 Checklist 完整与最终单元验收区 155 CCP 恰好一次/canonical 不拆/item ID 合法无重复/状态与勾选一致，以及文件与实时生成结果无漂移。`,
    '- 本脚本命令**刻意不接入根 `test`**：在全部 155 项迁移完成前，旧组件仍有手写面板与 `generic` 事件，契约覆盖率本身不作为每次 `pnpm test` 的阻断条件；各迁移组件的行为门禁由包测试、根 `pnpm test` 和 `pnpm typecheck` 把关。',
    '',
    '### 5.3 漂移守卫覆盖范围 / 不能覆盖范围',
    '',
    '- **覆盖范围（只对 `getComponentContract` 返回 `found` 的 canonical 契约生效，不强求未迁移旧组件完整）**：',
    '  1. **契约与语言包**：所有 found canonical 的 `getComponentContract(canonical)` 为 `found`（含 `protocol: 1` 与属性/事件/样式结构查询有效）、`canonicalType` 与 `contract.type` 一致、`getComponentContractLocales` 为 `found`、`validateComponentContractLocales` 直接对原始 `zh-CN`/`en-US` 词包校验零诊断；规范 `type` 与 `RENDERER_DEFS` 静态 alias 索引全部命中同一 `canonicalType` 且无 `unsupported` 冲突；契约 `properties.name`、`styles.className`（含 selector 与生成 `wrapperCustomStyle` key）、`events.eventName`、`actions.actionType` 内部唯一（`actions` 唯一性由本守卫补齐，`validateContract` 本身不查 actions 唯一）。',
    '  2. **真实面板与 Manager 双路径**：对 found canonical 的 `indexTypes` 中有内建专用面板（`hasDedicatedPanel`）的类型，采集真实 `buildPanelBody`（默认组合结果与 `composeContractProperties:false/composeContractStyles:false` 原始布局）与真实 `EditorManager`（注册最小运行时渲染器桩后加载 `builtins`，读取 `config` 面板与 `getPluginProperties`/`getPluginStyles`/`getPluginEvents`）。断言 `composePropertyContractPanel`/`composeStyleContractPanel`（`strict:false`）诊断与 Manager 记录的属性/样式/事件契约诊断全为空；每个 `contract-style` 引用可解析且无重复、无未解析残留 ref；每个 `styles.className` 均被 consume，基础组/`theme-base-fields` 成对且无重复、CSS 组数量与 selector 字段（`wrapperCustomStyle[...]` 名称与 `selector` 值）恰好各一份；`edit:"auto"` 属性在组合后与 Manager 面板中无同名字段重复，手写原始面板字段（不经 `collectTopLevelFields` 的 `seen` 去重掩盖）对契约属性也不重复。',
    '  3. **运行时样式挂载核对**：契约 `styles[].className` 对照 canonical 直接映射 `.vue` 文件 AST 扫描出的 `useCustomStyle` `classNames`/`*CUSTOM_STYLE_CLASSES` key。可直接映射且扫描确定（`canDetermine`）时未找到 key 报 `[style.runtime.mount]` 明确错误并列出实际挂载键与文件；未直接注册映射（host/共享壳）或含无法静态解析的外部 `classNames` 表达式时列入 `待核`（`pending` 输出），不报失败、不误报。',
    '  4. **事件来源与 legacy 去重**：对 canonical `contract.type` 本体与 `contract.scenarioTypes`（未声明 `scenarioTypes` 时取 `indexTypes` 中 `hasDedicatedPanel(type)` 为真的类型）指定的事件场景类型，`resolveEditorEvents({ includeGeneric: true })` 来源必须为 `contract`，且各场景事件集合等于按 `selectContractEvents(contract, type)` 计算的 `expectedEventsByType[type]`（声明 `scenarioTypes` 的共享契约允许未列出的其它 alias 保持原事件回退，不按 canonical 一刀切）（不得回退 `legacy`/`generic` 提供新增能力），解析事件名无重复且集合与契约 `events` 完全一致；`eventsForType` 菜单项无重复且无 legacy/generic 额外混入；`Manager.getPluginEvents` 事件集合与契约一致。`legacyFieldsForPanel`、`typeProps`、`fieldsForType` 键无重复。',
    '- **不能覆盖范围（仍需每批 DoD 与运行时/浏览器测试）**：',
    '  1. **不证明运行时逐字段消费或完整能力全集**：静态面板/source 检查不能证明所有运行时 `schema.*` 字段都被真实消费、默认值/动态回退语义正确或没有运行时额外支持但未声明的字段/事件；`TYPE_CATALOGS` 种子计数不参与契约完整判定。运行时逐字段写回、清空/undo/redo、复杂对象不字符串化仍是每批 DoD。',
    '  2. **不证明事件真实派发与 payload**：来源为 `contract` 只说明编辑器事件清单来源已接管，不证明 `eventName` 在运行时用户操作中恰好派发一次、`payload` 字段与类型和 `dataSchema` 一致或专有 `actions` 支持 `doAction`；这些必须靠真实组件交互测试核对。',
    '  3. **不证明计算样式与状态视觉**：AST 挂载只证明 `useCustomStyle` 声明了该 key，不证明 `themeCss`/`wrapperCustomStyle` 写到正确 DOM 后 `getComputedStyle` 在 `default/hover/active` 等状态真实生效，也不证明 `states`/`capabilities` 配置完整。样式计算值与卸载清理仍需浏览器计算样式测试。',
    '  4. **`待核`、场景回退别名与宿主接管边界**：共享子组件、父壳或宿主间接消费样式的场景在静态扫描中只列 `待核` 不误报，需当批人工核源码并记录；脚本事件检查走无宿主显式 `events` 覆盖的内建路径，宿主显式 `pluginEvents`/`properties`/`styles`（含 `[]`）接管属于设计优先级，不在脚本中判为漂移。`submit`/`reset` 等无内建专用面板、按计划 §8.6 保留场景 legacy/generic 回退的静态 alias 仍纳入契约索引无冲突检查，但其事件来源不在 G3 强制判 `contract`（避免误删 `submit`/`reset` 回退），留 P-ACT 回归核对。',
    '  5. **未迁移组件与执行方式**：未迁移 `absent` 组件的 legacy 事件/手写面板/外观组不做完整性阻断，其 `generic` 计数不算契约迁移。脚本刻意不接入根 `pnpm test`，独立以 `pnpm contract:plan` / `pnpm contract:plan:check` 运行。',
    '',
    '## 6. 155 行逐项执行列表（按执行顺序排列）',
    '',
    '> 速查图例：`契P/契S` 组件契约已接管项（`—` 未接管 ≠ 无能力）；`种P/种E/种A` `TYPE_CATALOGS` 自述种子键数（`无` 种子缺键 ≠ 运行时无能力，`*` 多 token 并集，`缺` 部分 token 无种子）；`面P/面S` editor `PANEL_BUILDERS` 专用面板字段/外观统计（`待核` = 无专用 builder，字段需实测右栏，`专`/`非专` 标识）；E 来源 `contract`（已迁移）/ `legacy`（手写专属清单未入契约）/ `generic`（仅通用鼠标三事件兜底，未迁移）/ `none`（无事件）；`S` 列 `运行挂k<n>·w` 表示运行时真实 `useCustomStyle` 挂载、`className` key 数与 wrapper 通道，`运行未发现/待核` 不断言 Amis 无样式。完整口径见 §1。每刀必须先按 §1.3 核出逐字段清单再写代码。设计文档链接在每行组件名上（`../../design/component/...`）。',
    '',
    '| 执行 ID | 组件 / type / 设计 | 分类 / 复杂度 | P（属性） | E（事件） | S（样式契约 / 运行时） | 编辑器外观 | 共享族 / 主要前置 | 批次 | 状态 |',
    '|---|---|---|---|---|---|---|---|---|---|',
  )

  for (const row of execOrder) {
    const idCell = unitGroupSize.get(row.n) > 1
      ? `\`CCP-${String(row.n).padStart(3, '0')}\`<br>单元 \`${row.unitKey}\``
      : `\`CCP-${String(row.n).padStart(3, '0')}\``
    const compCell = `[${mdCell(row.name)}](${row.designHref})<br>\`${mdCell(row.type)}\``
    const sizeCell = `${mdCell(row.category)} · **${row.level}**<br>A${row.amisLoc}/V${row.vamisLoc}·依${row.deps}·${mdCell(row.side)}`
    const preFull = row.specialNote
      ? `${mdCell(row.familyText)}<br>前置：${mdCell(row.preText)}<br>${mdCell(row.specialNote)}<br>集成：${mdCell(row.integration)}`
      : `${mdCell(row.familyText)}<br>前置：${mdCell(row.preText)}<br>集成：${mdCell(row.integration)}`
    push(`| ${idCell} | ${compCell} | ${sizeCell} | ${mdCell(row.pText)} | ${mdCell(row.eText)} | ${mdCell(row.sText)} | ${mdCell(row.appText)} | ${preFull} | ${row.batchId} | ${statusByN.get(row.n)} |`)
  }

  push(
    '',
    '> 列说明：`分类 / 复杂度` 格内 `A/V` 为 Amis/Vamis LOC，`依` 为依赖数，末尾为侧栏档位（P0/P1/P2）；`集成` 为 TODO 主表集成面原文。',
    '',
    '## 7. 每刀任务单模板、真实字段核对模板与验收记录',
    '',
    '### 7.1 任务单模板（交给每个编码 lane 前填写）',
    '',
    '```markdown',
    '- 任务编号：CCP-NNN（及同 canonical 单元关联行 CCP-NNN） / 批次：<批次 ID>',
    '- 主规格：docs/superpowers/specs/2026-12-25-vamis-component-contract-single-source.md；执行计划：docs/superpowers/plans/2026-12-26-vamis-component-contract-execution-plan.md',
    '- 工作目录/分支/基线：<路径与分支>（保留基线，不碰未授权工作区；不 commit/push 除非用户明确要求）',
    '- 规范 contract.type 与别名/场景 overlay：<canonical、包含哪些 alias、场景差异字段>',
    '- 本次唯一能力范围（P/E/S/专有 actions 子集）：<列出本切片具体字段名/事件名/className>',
    '- 明确不迁移项（保留手写/回退）：<逐项列出，禁止顺手扩大>',
    '- 逐字段核对表：附下方 §7.2 已填表（三方出处：运行时文件行号、Amis 源码/文档、设计文档）',
    '- 公共接口与真实用户验收路径：VamisEditor / SchemaControls / EventEditorRenderer / Manager / VamisRoot / SDK embed（按适用项勾选）',
    '- RED → GREEN 切片顺序：<每个可观察行为一条测试名>',
    '- 回归要求：宿主覆盖与显式 []、zh/en 与宿主 locale 优先级、Schema 与事件键不被翻译污染、undo/redo、B→A→B 保真',
    '- 门禁命令：定向包测试 + pnpm typecheck；批次收口根 pnpm test + git diff --check（涉及构建入口另加 pnpm build / preview:size）',
    '- 收工回写：删除的旧清单路径清单、§7.4.1 批次 DoD 勾选、同单元状态列与 §7.4.2 最终验收同一笔同步更新、§7.3 实际 AI 分钟；CONTEXT 由收口人写，组件 TODO 百分比不动',
    '```',
    '',
    '### 7.2 真实字段核对表模板（每刀必填，不拿种子/面板计数顶替）',
    '',
    '**属性逐字段核对表**（`edit` 策略只填 `auto` / `custom` / `readonly` / 本刀排除）：',
    '',
    '| Schema 字段路径 | 运行时读取点（文件:行/函数） | Amis 契约/插件面板出处 | 运行时默认值与动态回退 | valueType 与 accepts | edit 策略与理由 | 面板槽位/布局（__editorId/组） | 写回与 undo 测试点 | zh-CN key / en-US key |',
    '|---|---|---|---|---|---|---|---|---|',
    '| `<字段名>` | `<文件与行号>` | `<Amis 文件/文档章节>` | `<缺省行为，区分 undefined 与 false/0/空串>` | `<string/number/boolean/object/array/schema；哨兵值>` | `<auto 或 custom/readonly 理由>` | `<properties.basic 等>` | `<改值→画布→undo>` | `<组件.property.xxx>` |',
    '',
    '**事件与专有动作核对表**（迁移的事件清单一次迁完整，不多不少；payload 与真实派发一致）：',
    '',
    '| 事件/动作标识（稳定不翻译） | 运行时真实派发位置与触发方式 | Amis events/actions 声明 | payload/dataSchema 字段与类型 | 现有 editor 来源（contract/legacy/generic/none） | 是否本刀迁移 | labelKey / descriptionKey / zh-CN / en-US | 真实交互触发测试点 |',
    '|---|---|---|---|---|---|---|---|',
    '| `<eventName / actionType>` | `<dispatchEvent 位置>` | `<Amis 声明位置>` | `<context/字段类型>` | `<当前来源>` | `<是/否>` | `<键与中英文原文>` | `<真实操作→onEvent 一次>` |',
    '',
    '**样式区域核对表**（契约 `styles` 与运行时 `useCustomStyle` 挂载双向核对，未挂载不声明可编辑假区域）：',
    '',
    '| className（themeCss 区域键） | 运行时 useCustomStyle 数组与 weights/状态后缀 | 真实挂载 DOM（选择器/模板位置） | wrapperCustomStyle / selectors 目标 | states 与 capabilities | 外观页现有字段与迁移后去向 | labelKey / zh-CN / en-US | 计算样式断言（DOM+状态+CSS 属性） |',
    '|---|---|---|---|---|---|---|---|',
    '| `<className 键>` | `<文件:行与 weights>` | `<真实 class 落点>` | `<wrapper 或 selector>` | `<default,hover... / font,bg...>` | `<删除/引用/新建>` | `<键与文案>` | `<getComputedStyle 值>` |',
    '',
    '### 7.3 批次验收与实际 AI 分钟记录（人工回写区，脚本重生成原样保留）',
    '',
    '> 填写说明：`实际 AI 分钟` 记录该批次从开工到全部 DoD 门禁全绿的有效 AI 执行总耗时（多 lane 并行时同时记录墙钟分钟与合计 AI 分钟，格式如 `合计 320（墙钟 95，3 lanes）`）；G0–G3 与 G3D 平台批同样在「实际 AI 分钟」列标记实测分钟数，「AI 耗时估算口径」列保持「审计后待测 / 按批次记录实际 AI 分钟」，不预填日历工期单位（G3D 行可填 a/b/c 子阶段证据，`收口日期` 列在整批根门禁复核前保持整批待收口）。重生成按批次 ID 对齐保留各行已填记录。',
    '',
)
  push(renderRecordsBlock(existingText))
  push(
    '',
    '### 7.4 验收 Checklist（可勾选验收真源，重生成按稳定 ID 保留）',
    '',
    '> 使用说明：本节全部由生成器产出结构。**手动验收只需把 `- [ ]` 改为 `- [x]`（取消则改回 `- [ ]`）**，保留行首方括号格式与紧随其后的反引号 itemId 标记不变；不要在本节内另加没有 item ID 的 `- [ ]` 行，也不要改 item ID 或挪动条目归属批次/单元。执行中的 DoD 过程勾选在 §7.4.1 按批次进行（允许部分勾选 + `进行中`）；§7.4.2 每个 canonical 实施单元只有**一行最终验收勾选**（同行列出该单元全部 CCP ID，alias/场景行不可拆开单独宣称完成），且必须与 §6 执行表「状态」同进同完。回写顺序与回退顺序见 §5.2。',
    `> 校验口径（\`pnpm contract:plan:check\`）：① ${EXPECTED_BATCH_COUNT} 个批次 checklist 边界标记配对且每批恰好按序含 8 个 \`<批次ID>:<维度ID>\` 项；② 最终单元验收区每行 ID 为 \`unit:<unitKey>\`，每个单元恰好一行、该单元所有 CCP ID 恰好在行内且全部 155 个 \`CCP-NNN\` 在整个区域各出现恰好 1 次（canonical 不可拆到多个勾选、也不可跨单元合并）；③ 全文 item ID 格式合法、无未知/重复/缺失；④ 任一单元状态为 \`已完成\` 当且仅当对应 \`unit:*\` 已勾 \`[x]\`，否则 \`--check\` 报错退出（exit 1）。`,
    '',
    `#### 7.4.1 批次验收 Checklist（${EXPECTED_BATCH_COUNT} 批）`,
    '',
    checklistSections.batchSection,
    '',
    '#### 7.4.2 最终单元验收 Checklist（canonical 实施单元，覆盖全部 155 CCP ID）',
    '',
    checklistSections.unitSection,
    '',
    '## 8. 已知边界与风险清单（执行时必须正视）',
    '',
    `1. **无专用 builder 的 ${audited.length - dedicatedRows.length} 行 editor 字段为 \`待核\`**：这些类型的右栏可能由 \`builtins.ts\` 插件 \`panelBody\`（如 PagePlugin 的 \`pagePanel()\`、TableColumnPlugin 等）、宿主插件或 \`fallback-plugin.ts\` 按现有 schema 键动态生成。开工必须用真实编辑器实例核实当前右栏面板结构（含公共状态/校验组与插件区域），不能因 \`buildPanelBody\` 返回 \`undefined\` 就当面板为空。`,
    '2. **种子表不是全集且别名键不齐**：`button`、`input-password`、`input-datetime`、`input-time`、`html`、`amis` 等在 `TYPE_CATALOGS` 无同名键（部分对应规范 type 或别名另有键）；`action` 有 40 个种子属性，但 Button 面板手写项与 Amis 契约并不止这些。种子只作查漏线索，逐字段真源按 §1.3 三方核对。',
    `3. **运行时样式 \`运行未发现/待核\`（${audited.length - styleMountedRows.length} 行）不等于无样式能力**：许多表单项的输入框/标签/错误态样式在共享子组件或 \`FormItem.vue\` 消费，部分组件通过子 \`SchemaRenderer\` 透传 \`themeCss\` 或 CSS 类，而 \`options\` 是无独立 SFC 的共享状态机。设计 \`styles\` 契约前必须查运行时真实 DOM class 落点与 Amis \`themeCss\` 区域定义；若运行时尚未消费 \`themeCss\` 对应键，按主规格 §9.2 先补运行时真实消费再进契约（属运行时行为补齐，需独立行为测试，不顺手改 TODO 百分比）。`,
    '4. **canonical / alias 冲突与场景污染**：`input-password`（→`input-text`）、`input-datetime`/`input-time`（→`input-date`）、`input-datetime-range`（→`input-date-range`）、`html`（→`tpl`）、`button`（→`action`）在 `RENDERER_DEFS` 是静态 alias；`input-month`/`input-quarter`/`input-year` 等则是共用 SFC 但独立 canonical。契约索引按规范 type 注册，绝不为 alias 另建不同 `contract.type` 或重复键条目；`event-actions.ts` 目前把 canonical 事件继承写死在 `button`/`action`，推广 alias 前必须先泛化并测试 `submit`/`reset` 等回退。多契约同键冲突拒绝已列入 G0 基座并由查询索引显式拒绝（冲突键返回 `unsupported`）。',
    '5. **特殊 155 行结构**：`#3 collapse/collapse-group` 与 `#111 date/datetime/time/month` 是一行多 type；`#126/#127` 是两行同为 `office-viewer`（Word 与 Excel 入口）。同一 `contract.type` 只能有一份规范契约对象；多 type 行的种子/外观汇总标 `*`，审计摘要内的计数不能直接当成某个单 type 的独立字段数。',
    '6. **非 155 行但必须同步处理的 legacy 键**：`event-actions.ts` 的 `TYPE_EVENTS` 还有 `crud2`（复用 `CRUD_EVENTS`）和 `submit`（`LEGACY_SUBMIT_EVENTS` 引用 Action 翻译键）。`B-CRUD` 清理 CRUD legacy 时必须一并处理 `crud2` 键与 `BUILTIN_PLUGIN_EVENTS`；`submit` 作为 `action` alias 的遗留类型回退在 P-ACT/Button 事件回归时核对，不盲目删除导致提交按钮事件回退变化。',
    '7. **编辑器现有兼容快照与外壳分阶段翻译**：主规格 §8/§13 明确 `typeProps`/`fieldsForType` 标签仍是中文兼容快照，编辑器外壳/公共控件/嵌套 SchemaRenderer 与 core、组件契约遵循同一 i18n 标准并按 G3D-a/b/c 分阶段收口（已交付 G3D-a 统一基座与主壳公共页签/公共组切片、G3D-b 共享弹窗/事件动作公共界面/主壳工具通知首切片与 G3D-b remainder（Theme*/API/remark/Kv/ListItems/CSS/公共 scaffold/mobile 按钮及 EditorFrame/previewEnv/MiniEditor env 传递），G3D-c 子切片已交付），`dataSchema` 已被动作弹窗只读变量提示消费（`context`/`context.nativeEvent` 等相对路径；函数型 `dataSchema(manager)` 只读兼容不伪造，提示不做表达式自动插入），组件专有 `actions` 与组件专有 legacy 面板字段归各 CCP 批迁移。G3D 整批已验收，组件专有文案与全量组件行为仍以各 CCP 批 DoD 为准。',
    '8. **对照与截图纪律**：契约迁移若只改内部元数据且面板视觉不变，按主规格 §12 不机械跑全量 SDK 对照；若外观组/属性槽位/事件页结构或计算样式发生变化，按 `.cursor/rules/amis-visual-verify.mdc` 做双站同状态实测与截图，批次级 `compare` 仍按 `.cursor/rules/compare.mdc` 的批次口径执行。',
    '',
  )
  return lines.join('\n')
}

function parseExecutionTableRows(mdText) {
  const rows = []
  for (const line of mdText.split('\n')) {
    if (!line.startsWith('| `CCP-')) continue
    const rawCells = line.split('|')
    const cells = rawCells.slice(1, -1).map((s) => s.trim())
    rows.push({ line, cells })
  }
  return rows
}

function checkPlanTableAgainstAudit(mdText, audited, label, errors) {
  const tableRows = parseExecutionTableRows(mdText)
  if (tableRows.length !== 155) {
    errors.push(`${label}：执行表行数应为 155，实际 ${tableRows.length}`)
    return
  }
  const byN = new Map(audited.map((r) => [r.n, r]))
  const seenIds = new Set()
  for (const tr of tableRows) {
    const { cells, line } = tr
    if (cells.length !== 10) {
      errors.push(`${label}：表格列数不是 10 列（行首 ${line.slice(0, 60)}…）`)
      continue
    }
    const idMatch = cells[0].match(/`CCP-(\d{3})`/)
    if (!idMatch) {
      errors.push(`${label}：无法解析执行 ID（${cells[0]}）`)
      continue
    }
    const id = `CCP-${idMatch[1]}`
    const n = Number(idMatch[1])
    if (seenIds.has(id)) errors.push(`${label}：执行 ID 重复 ${id}`)
    seenIds.add(id)
    const expected = byN.get(n)
    if (!expected) {
      errors.push(`${label}：出现主清单外 ID ${id}`)
      continue
    }
    if (n < 1 || n > 155 || String(n).padStart(3, '0') !== idMatch[1]) {
      errors.push(`${label}：执行 ID ${id} 与编号不规范`)
    }
    if (!cells[1].includes(`\`${expected.type}\``) || !cells[1].includes(`(${expected.designHref})`)) {
      errors.push(`${label}：${id} 的 type 或设计链接与主表不符`)
    }
    if (cells[8] !== expected.batchId) {
      errors.push(`${label}：${id} 批次列为「${cells[8]}」，应为「${expected.batchId}」`)
    }
    if (!STATUS_VALUES.has(cells[9])) {
      errors.push(`${label}：${id} 状态「${cells[9]}」非法`)
    }
    if (cells[3] !== expected.pText || cells[4] !== expected.eText || cells[5] !== expected.sText) {
      errors.push(`${label}：${id} 的 P/E/S 摘要与当前实时审计不一致`)
    }
  }
  for (let n = 1; n <= 155; n++) {
    if (!seenIds.has(`CCP-${String(n).padStart(3, '0')}`)) errors.push(`${label}：缺少执行 ID CCP-${String(n).padStart(3, '0')}`)
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const { audited, meta, driftInput } = await collectAuditData()
  assignBatches(audited)
  const driftResult = evaluateContractDrift(driftInput)

  const existingText = fs.existsSync(opts.out) ? fs.readFileSync(opts.out, 'utf8') : ''
  const errors = [...validatePlanIntegrity(audited, meta, existingText || null, { strictChecklist: opts.check }), ...driftResult.errors]

  const checkRenderedInvariants = (text, label) => {
    if (!text.includes(PRIORITY_RULE)) errors.push(`${label}：缺少顶部优先级规则「${PRIORITY_RULE}」`)
    if (text.includes('人日')) errors.push(`${label}：不得出现人日口径，统一记录实际 AI 分钟`)
    const block = extractRecordsBlock(text)
    const ids = block
      ? block.split('\n').map((line) => line.match(/^\|\s*([A-Z][A-Za-z0-9-]*)\s*\|/)?.[1]).filter(Boolean)
      : []
    const expectedIds = BATCH_DEFS.map((b) => b.id)
    if (JSON.stringify(ids) !== JSON.stringify(expectedIds)) {
      errors.push(`${label}：验收记录批次 ID 列表须与 BATCH_DEFS（${expectedIds.length} 批）一致`)
    }
    let statusMap
    try {
      statusMap = extractStatuses(text)
    } catch (e) {
      errors.push(`${label}：状态解析失败：${e.message}`)
      return
    }
    validateChecklists(text, audited, statusMap, errors, label)
  }

  // 额外自检：全新生成（无历史状态）时默认状态必须严格满足未开始/进行中规则
  const freshText = renderPlan(audited, meta, { existingText: '' })
  checkRenderedInvariants(freshText, '全新生成计划')
  for (const tr of parseExecutionTableRows(freshText)) {
    const idMatch = tr.cells[0].match(/`CCP-(\d{3})`/)
    const n = idMatch ? Number(idMatch[1]) : -1
    const expectedStatus = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 50, 53, 56, 57, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 71, 72, 73, 74, 75, 76, 78, 79, 80, 81, 83, 84, 85, 88, 89, 90, 91, 92, 93, 98, 99, 100, 51, 52, 77, 54, 55, 59, 40, 82, 153, 48, 49, 41, 96, 97].includes(n) ? '已完成' : '未开始'
    if (tr.cells[tr.cells.length - 1] !== expectedStatus) {
      errors.push(`全新生成的 ${tr.cells[0]} 默认状态应为 ${expectedStatus}，实际 ${tr.cells[tr.cells.length - 1]}`)
    }
  }

  if (opts.json) {
    fs.mkdirSync(path.dirname(opts.json), { recursive: true })
    fs.writeFileSync(opts.json, JSON.stringify({ meta, rows: audited }, null, 2) + '\n')
  }

  if (opts.check) {
    if (!fs.existsSync(opts.out)) errors.push(`计划文件不存在：${path.relative(repo, opts.out)}`)
    if (existingText) {
      checkPlanTableAgainstAudit(existingText, audited, '磁盘计划', errors)
      checkRenderedInvariants(existingText, '磁盘计划')
      let expectedText = null
      try {
        expectedText = renderPlan(audited, meta, { existingText })
      } catch (e) {
        errors.push(`按计划状态回写渲染失败：${e.message}`)
      }
      if (expectedText !== null && expectedText !== existingText) {
        const aLines = existingText.split('\n')
        const bLines = expectedText.split('\n')
        const maxLen = Math.max(aLines.length, bLines.length)
        const diffs = []
        for (let i = 0; i < maxLen; i++) {
          if (aLines[i] !== bLines[i]) diffs.push(i + 1)
        }
        errors.push(
          `计划文件与当前审计生成结果不一致（共 ${diffs.length} 行不同，首行号：${diffs.slice(0, 10).join(', ')}）。请运行 pnpm contract:plan 重新生成后复核。`,
        )
      }
    }
    if (errors.length) {
      console.error('[component-contract-plan] --check 未通过：')
      for (const e of [...new Set(errors)]) console.error(`  - ${e}`)
      process.exitCode = 1
      return
    }
    const normalCount = BATCH_DEFS.filter((b) => b.kind === 'normal').length
    const heavyCount = BATCH_DEFS.filter((b) => b.kind === 'heavy').length
    const unitCount = collectUnitGroups(audited).length
    console.log(`[component-contract-plan] --check 通过：155 项完整（S7/M60/L40/XL48），执行表 155 行 ID/type/批次/链接/状态合法且无遗漏，共 ${BATCH_DEFS.length} 个批次（常规批 ${normalCount} 个均 4–12 单元、重型批 ${heavyCount} 个均 1–3 单元），CC-06 顺序与 canonical 单元完整性通过；Checklist 完整（${BATCH_DEFS.length} 批×${CHECKLIST_DIMS.length} 项、${unitCount} 个单元最终验收覆盖 155 个 CCP ID 各一次、无非法/重复 ID、状态↔勾选一致）；计划文件与实时审计一致；漂移守卫通过（found canonical ${driftResult.stats.canonicalCount} 个、内建专用面板类型 ${driftResult.stats.panelTypeCount} 个、属性/样式/事件 ${driftResult.stats.propertyCount}/${driftResult.stats.styleCount}/${driftResult.stats.eventCount} 项，运行时挂载待核 ${driftResult.pending.length} 项）。`)
    for (const item of driftResult.pending) console.log(`  ${item}`)
    return
  }

  if (errors.length) {
    console.error('[component-contract-plan] 结构完整性校验失败，未写出计划：')
    for (const e of errors) console.error(`  - ${e}`)
    process.exitCode = 1
    return
  }

  const outText = renderPlan(audited, meta, { existingText })
  fs.mkdirSync(path.dirname(opts.out), { recursive: true })
  fs.writeFileSync(opts.out, outText, 'utf8')
  console.log(`[component-contract-plan] 已写出计划：${path.relative(repo, opts.out)}`)
  console.log(`[component-contract-plan] 审计摘要：155 项；契约 found ${audited.filter((r) => r.contractFound).length} 行；事件来源 contract/legacy/generic = ${audited.filter((r) => r.eventSource === 'contract').length}/${audited.filter((r) => r.eventSource === 'legacy').length}/${audited.filter((r) => r.eventSource === 'generic').length}；专用面板 ${audited.filter((r) => r.hasDedicatedPanel).length} 行；运行时样式挂载 ${audited.filter((r) => r.styleMounted).length} 行（renderers .vue 共 ${meta.rendererVueFilesTotal} 个，挂载 ${meta.renderersMountedFiles} 个）；批次 ${BATCH_DEFS.length} 个。`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('[component-contract-plan] 执行失败：', err)
    process.exitCode = 1
  })
}
