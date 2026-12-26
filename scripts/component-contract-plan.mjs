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
import { evaluateContractDrift, collectPropertyFieldNames } from './component-contract-drift.mjs'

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
    focus: 'core、组件契约与 vamis-editor 外壳/共享控件/嵌套 SchemaRenderer 遵循同一 i18n 标准，分阶段收口：G3D-a 统一语言包注册/翻译器/响应式 env + 主壳公共页签；G3D-b 共享弹窗、通知、主题/事件/API/remark 等公共控件；G3D-c 硬编码存量守卫与双实例全工作区验收。组件专有 legacy 面板文案仍归各 CCP 批迁移，本批 0 组件行且不预勾整批完成项。',
  },
  {
    id: 'P-ACT', kind: 'pilot', stage: 'Button/Action试点',
    title: 'P-ACT Button/Action 组件试点收口（action/button 同一 canonical 单元）',
    rows: [16, 18], pre: ['G3D'], lanes: '1（同一 canonical 单元不拆 lane）',
    focus: '在 G0–G3 平台阶段与 G3D 设计器一致性 i18n 验收后收口 Button 组件单元：迁移 tooltip、badge、二次确认（confirmText/位置/类型）等剩余复杂属性，核运行时内置文案接入与 CC-05 完整样式契约，八项 DoD 全过后 #16/#18 才一起改为已完成。',
  },
  {
    id: 'P-DIV', kind: 'pilot', stage: '轻/中试点',
    title: '轻/中试点：Divider',
    rows: [4], pre: ['G3D'], lanes: '1',
    focus: 'M 级非表单项验证通用属性适配与 G2 样式构建器在已有 useCustomStyle 挂载组件上的全闭环，实测非 Button 组件边际 AI 分钟。',
  },
  {
    id: 'P-IT', kind: 'pilot', stage: 'InputText XL 试点',
    title: 'InputText XL 试点（含 canonical 别名行 input-password，CC-06 第 1 步）',
    rows: [84, 67], pre: ['P-DIV'], lanes: '1（同 canonical input-text 单元 2 行必须同 lane）',
    focus: 'input-text 与 alias input-password 共享 canonical `input-text` 契约并做场景 overlay；完成 CC-06 第 1 步 input-text 事件契约（厘清 INPUT_TEXT_EVENTS 中 review/encrypt 的真实归属），沉淀 FormItem 共享需求供 G4 抽取。',
  },
  {
    id: 'G4', kind: 'shared-contract', stage: '共享契约',
    title: '共享 FormItem / Options 契约（含 Control 包裹契约）',
    rows: [29, 31, 30], pre: ['P-IT'], lanes: '1–2（FormItem 与 Options 两族可并行，共享 schema 值片段串行）',
    focus: '在平台 G0–G3、设计器一致性 G3D 与试点 P-ACT/P-IT 验证后抽取共享契约：formitem 外壳/校验/布局契约、options 值序列化/选项/搜索/source 契约、control 包裹契约；对 P-IT 的 input-text 做 FormItem 复用回归。广泛表单项必须在本阶段之后。',
  },
  {
    id: 'B-L01', kind: 'normal', stage: '布局/功能',
    title: '布局：基础容器与盒布局',
    rows: [2, 5, 6, 7, 8, 13, 15, 11], pre: ['G4'], lanes: '2–3',
    focus: 'container/panel 与 flex/grid/grid-2d/hbox/wrapper/switch-container；注意 grid 列、switch-container 等嵌套样式与区域 className 挂载，区分容器 children 子 Schema 为 custom/readonly。',
  },
  {
    id: 'B-L02', kind: 'normal', stage: '布局/功能',
    title: '布局：折叠/页签/门户/分页',
    rows: [3, 12, 14, 9, 10], pre: ['G4'], lanes: '2',
    focus: 'collapse/collapse-group 一行含两个 canonical type（共享折叠族但分别建契约键或明确关联）；tabs 含 panelControlClassName 等子项样式；pagination 与 pagination-wrapper 分页属性对齐。',
  },
  {
    id: 'B-F01', kind: 'normal', stage: '布局/功能',
    title: '功能：按钮组/工具栏/面包屑/自定义/下拉/导航/浮层提示',
    rows: [19, 33, 20, 21, 22, 24, 25, 26, 27], pre: ['G4'], lanes: '2–3',
    focus: 'button-group 与 button-toolbar 共享按钮组片段；dropdown-button 复用按钮契约注意 alias/宿主覆盖；nav/breadcrumb/anchor-nav 树形 items 用 custom；tooltip-wrapper/popOver 浮层属性与宿主 DOM 核对；custom 的脚本属性走 readonly/custom 与 trusted 边界。',
  },
  {
    id: 'B-FormCore', kind: 'heavy', stage: '基础表单',
    title: '基础表单枢纽：Form / FieldSet / Group（CC-06 第 2 步）',
    rows: [28, 53, 57], pre: ['G4'], lanes: '1–2（Form 契约与布局子件分组串行）',
    focus: 'form 为表单枢纽，同步完成 CC-06 第 2 步 form 事件契约（11 个 legacy 事件逐一核对真实派发与 payload 后删 TYPE_EVENTS.form）；fieldset/group 复用 FormItem 组布局片段。',
  },
  {
    id: 'B-FormB1', kind: 'normal', stage: '基础表单',
    title: '基础表单：隐藏/UUID/多行/数字/开关/勾选/单选/静态/颜色',
    rows: [58, 63, 85, 66, 80, 36, 71, 81, 39], pre: ['G4'], lanes: '2–3',
    focus: '广泛表单项第一批，全面复用 G4 FormItem 契约（label/remark/校验/状态组）；switch/checkbox/radio 的 trueValue/falseValue 与 accepts 哨兵；static 静态展示与 FormItem staticSchema 联动；input-number 精度/单位字符串处理。',
  },
  {
    id: 'B-FormB2', kind: 'normal', stage: '基础表单',
    title: '基础表单：数组/公式/评分/滑块/频率/签名/验证码/子表单/输入组合',
    rows: [32, 56, 50, 74, 75, 76, 98, 99, 79, 60], pre: ['B-FormCore'], lanes: '2–3',
    focus: 'input-formula/formula 公式编辑器走 custom 控件；input-range 单/双滑块值类型；input-sub-form 与 input-group 的子 Schema/Form 嵌套用 custom 或路径条件显隐，不字符串化。',
  },
  {
    id: 'B-Opt1', kind: 'normal', stage: 'Options 家族',
    title: 'Options：Select/复选/单选/按钮点选/列表/图表单选/标签/矩阵勾选',
    rows: [78, 37, 72, 34, 61, 73, 83, 64], pre: ['G4'], lanes: '2–3',
    focus: '全面复用 G4 Options 契约（options/source/valueField/labelField/multiple/joinValues/searchApi 等共享片段）+ FormItem 契约；选项编辑器 list-items 保留专用控件，事件迁移需逐组件核运行时派发（generic 不算已迁）。',
  },
  {
    id: 'B-Opt2', kind: 'normal', stage: 'Options 家族',
    title: 'Options 延伸：Picker/城市/树选择/级联/嵌套选择/地理位置',
    rows: [68, 38, 92, 93, 65, 35, 62], pre: ['B-Opt1'], lanes: '2–3',
    focus: 'tree-select/input-tree/nested-select/chained-select 的树与路径值序列化差异；picker 弹窗内嵌 CRUD 是 Schema 嵌套使用（CRUD 面板契约在 B-CRUD 迁）；input-city/location-picker 数据格式对象边界。',
  },
  {
    id: 'B-Opt3', kind: 'normal', stage: 'Options 家族',
    title: 'Options：穿梭器家族（Transfer / Picker / TabsTransfer）',
    rows: [88, 89, 90, 91], pre: ['B-Opt1'], lanes: '2',
    focus: '4 个穿梭器共享穿梭/面板/分页/检索契约片段；Transfer 族与 Options 值契约叠加；picker 型穿梭保留弹层配置 custom 分组。',
  },
  {
    id: 'B-Date1', kind: 'normal', stage: '日期家族',
    title: '日期：单日期核心（含 datetime/time alias）与月/季/年',
    rows: [42, 43, 86, 44, 69, 94], pre: ['G4'], lanes: '1–2（input-date canonical 组同 lane，月/季/年可第二 lane 串行共享片段）',
    focus: '42/43/86 三行共享 canonical `input-date` 契约（datetime/time 为 alias + 格式场景 overlay）；44/69/94 各自独立 canonical type 但共用 InputDate.vue，复用日期属性片段；核对 format/valueFormat/日期边界值。',
  },
  {
    id: 'B-Date2', kind: 'normal', stage: '日期家族',
    title: '日期：范围核心（含 datetime-range alias）与月/季/年/时间范围',
    rows: [45, 46, 47, 70, 87, 95], pre: ['B-Date1'], lanes: '1–2',
    focus: '45/46 共享 canonical `input-date-range`；其余 4 个独立 canonical 共用 DateRange.vue；数组区间值 format/separator/范围限制与 joins 行为逐字段实测。',
  },
  {
    id: 'B-DispText', kind: 'normal', stage: '展示',
    title: '展示：模板(含 html alias)/代码/JSON/Markdown/日期展示/链接/映射/标记/搜索框',
    rows: [138, 113, 109, 119, 125, 111, 120, 123, 134, 135], pre: ['G4'], lanes: '2–3',
    focus: '138/113 共享 canonical `tpl` 契约（html 为 alias，禁止另建 html 契约键）；111 一行含 date/datetime/time/month 四 type 同 SFC 合并审计；code/markdown/json 的转义与 trusted 边界；mapping 的映射表 object custom。',
  },
  {
    id: 'B-DispBadge', kind: 'normal', stage: '展示',
    title: '展示：颜色/数字/图标/二维码/条码/标签/状态/进度',
    rows: [110, 124, 114, 132, 133, 139, 137, 129], pre: ['G4'], lanes: '2–3',
    focus: '110 color 与 124 number 共用 rest/StaticValue.vue（与日期展示同 SFC 不同 canonical，复用格式化片段）；icon/tag/status/progress 的状态色与主题 token 样式契约。',
  },
  {
    id: 'B-DispChart', kind: 'normal', stage: '展示',
    title: '展示：图表/迷你图/步骤/属性表/时间线/形状/滑动展示/日历',
    rows: [108, 136, 130, 131, 141, 142, 143, 104], pre: ['G4'], lanes: '2–3',
    focus: 'chart 的 echarts option 为 object custom（不自动字符串化），click/mouseover 事件按真实派发核 dataSchema；steps/timeline 的 steps/items 数组 custom；calendar 日程源与视图属性。',
  },
  {
    id: 'B-DispCard', kind: 'normal', stage: '展示',
    title: '展示：卡片/卡片组/列表/轮播/循环/宫格导航',
    rows: [105, 106, 121, 107, 112, 118], pre: ['G4'], lanes: '2',
    focus: 'card 与 cards 共享卡片项/header/footer 契约片段；list 项模板与分页 source；carousel 轮播项；each 循环项模板；卡片/列表动作按钮与 title 属性区分 custom/schema。',
  },
  {
    id: 'B-DispMedia', kind: 'normal', stage: '展示',
    title: '展示：图片/图片集/视频/iframe/实时日志/Office(双行)/PDF 预览',
    rows: [116, 117, 140, 115, 122, 126, 127, 128], pre: ['G4'], lanes: '2',
    focus: '126/127 两行 type 均为 office-viewer，必须同一实施单元同一 contract.type（Word/Excel 差异按场景字段，不可双契约键冲突）；office/pdf 的 src/类型标识核对；log 实时日志 source 轮询属性。',
  },
  {
    id: 'B-Feed1', kind: 'normal', stage: '反馈/其他',
    title: '反馈与其他：Alert/Spinner/Toast/角标/头像',
    rows: [144, 147, 148, 152, 149], pre: ['G4'], lanes: '2',
    focus: 'toast 经 env.notify/ToastHost 全局宿主呈现（非普通 renderers 内 useCustomStyle 挂载，按 Host 与动作属性核）；badge 为跨组件角标包装（BadgeHost）需核 schema.badge 契约归属；alert/spinner/avatar 轻量属性。',
  },
  {
    id: 'B-Feed2', kind: 'normal', stage: '反馈/其他',
    title: '其他：音频/任务操作/自定义元素/Schema 内嵌(amis)',
    rows: [150, 151, 154, 155], pre: ['G4'], lanes: '2',
    focus: 'audio 播放属性与事件真实派发；tasks 按钮/接口集合数组 custom；web-component 标签与属性透传；amis(type vamis 的 alias) 内嵌 Schema/数据透传与 contract.type 归属。',
  },
  {
    id: 'B-Overlay', kind: 'heavy', stage: '反馈/其他',
    title: '重型弹层容器：Dialog / Drawer',
    rows: [145, 146], pre: ['G4'], lanes: '1–2（共享 Overlay 片段先串行抽取）',
    focus: 'Dialog/Drawer 弹层尺寸/位置/遮罩/关闭动作/区域 actions/body 子 Schema 契约；外观 themeCss/wrapperCustomStyle 挂载现状核源码后补真实消费再入契约；事件（cancel/confirm 等）以运行时派发为准。',
  },
  {
    id: 'B-PageSvc', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '页面/服务/应用枢纽：Page / Service / App（CC-06 第 3 步）',
    rows: [1, 23, 17], pre: ['B-FormCore'], lanes: '2（page 单 lane；service/app 第二 lane，共享页面区域片段串行）',
    focus: 'CC-06 第 3 步 page 事件契约（必须在 form 之后、crud 之前，完成 init/inited/pullRefresh 对齐后删 TYPE_EVENTS.page）；page 区域（aside/toolbar/header/body）与 PagePlugin 插件面板核对；service/app 数据域与生命周期属性。',
  },
  {
    id: 'B-TABLE', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '表格族：Table / Table2 / TableView',
    rows: [101, 102, 103], pre: ['G4', 'B-FormCore'], lanes: '2（共享列模型契约先串行，table/table2 与视图分 lane）',
    focus: 'Table 与 Table2 共享列配置契约（columns 数组 custom 编辑器 + 列字段能力片段）与分页/筛选/选择契约；table-view 复用表格列视图配置；与 TableColumnPlugin 列面板职责分界。',
  },
  {
    id: 'B-CRUD', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: 'CRUD 枢纽（CC-06 第 4 步收口）',
    rows: [100], pre: ['B-TABLE', 'B-PageSvc'], lanes: '1–2（同一 CRUD 单元内按能力垂直切片串行）',
    focus: 'CC-06 第 4 步 crud 事件契约（在 page 之后；CRUD_EVENTS 8 项 + 动作面板核真实派发/payload），删除 TYPE_EVENTS.crud 并同步清理别名键 TYPE_EVENTS.crud2、回归 crud2；常规/接口/外观/事件/其他五页签手写清单收敛到契约引用。',
  },
  {
    id: 'B-Editor', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型编辑器：代码编辑器 / Diff 编辑器 / 富文本',
    rows: [52, 51, 77], pre: ['G4', 'B-FormCore'], lanes: '2（editor 与 diff-editor 共享 Monaco 片段串行，富文本另 lane）',
    focus: 'Monaco 语言/主题/options 对象与富文本工具栏配置走 custom 或明确边界；editorDidMount 等事件按真实回调 payload 核契约；复用 FormItem 契约。',
  },
  {
    id: 'B-Upload', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型上传：文件 / 图片 / Excel 解析',
    rows: [55, 59, 54], pre: ['G4'], lanes: '2（input-file/input-image 共享上传片段串行，excel 另 lane）',
    focus: 'input-file 与 input-image 各自独立 canonical type 但共用 InputFile.vue，契约引用共享上传片段并按 type 隔离专有字段；receiver/api/accept/maxSize/拖拽/裁剪属性核真实消费；upload 进度/成功/失败事件 payload。',
  },
  {
    id: 'B-Combo', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型组合与向导：Combo / InputTable / Wizard',
    rows: [40, 82, 153], pre: ['B-FormCore', 'B-TABLE'], lanes: '2–3（各自独立 canonical 单元，共享嵌套行片段先抽）',
    focus: 'combo 子表单行域、条件增删/拖拽/标签页/唯一性配置；input-table 行内编辑/列配置/分页；wizard 步骤 steps 与分页/完成状态；三者共享嵌套 FormItem/校验属性片段，事件逐一核真实派发（generic 不算）。',
  },
  {
    id: 'B-KV', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '重型键值：InputKV / InputKVS',
    rows: [48, 49], pre: ['B-FormCore'], lanes: '1（共享键值契约片段集中建设）',
    focus: 'input-kv（数组结构）与 input-kvs（对象结构）键/值字段配置、默认值、校验、拖拽与样式契约；值序列化结构与 Form 值域联动实测。',
  },
  {
    id: 'B-Builder', kind: 'heavy', stage: '重型表格/CRUD/编辑器/枢纽',
    title: '条件与 JSON Schema 构建器：ConditionBuilder / JsonSchema / JsonSchemaEditor',
    rows: [41, 96, 97], pre: ['G4', 'B-FormCore'], lanes: '2（condition-builder 单 lane，json-schema 两行共享片段另 lane）',
    focus: '消费 G1 的 object/array/schema 适配边界（复杂规则/schema 值 custom 专用编辑器）；condition-builder 字段/运算符/嵌套条件；json-schema 与 json-schema-editor 各自 canonical 区分字段。',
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

    const canonicalFiles = [...new Set(
      RENDERER_DEFS.filter((d) => d.type.toLowerCase() === canonicalLower).map((d) => d.file),
    )]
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
    const eventCheckTypes = [...new Set([contract.type, ...indexTypes.filter((type) => pm.hasDedicatedPanel(type))])]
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
          eventSourceLabel = `${src} ${count}(${names})`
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

// 平台批 G0–G3 已有证据的预勾文本：组件级 N/A 项写明原因与平台侧已验证范围，不冒充 Button/组件全量验收。
// G3D 提供分阶段说明文本但不预勾（defaultChecked=false），即使 G3D-a 子切片已交付也不预勾整批 DoD。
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
    props: '**属性与状态保真（G3D-a/b/c 未收口，不预勾）**：G3D-a 统一 translator/env 下切语言不改 Schema、Manager、选中、rightTab、undo 与未提交输入的基座验证随本刀落地，但 G3D-b 公共控件与 G3D-c 全工作区验收未完成，整批不预勾。',
    events: '**事件面板与公共事件控件（G3D-b 未收口，不预勾）**：G3D-a 仅保证事件翻译器来源统一与既有事件面板 i18n 回归；事件菜单、动作描述、`dataSchema` 变量提示与事件弹窗公共控件的全量双语及真实 payload 回归归 G3D-b/c，本项不预勾。',
    styles: '**外观/主题公共控件（G3D-b 未收口，不预勾）**：样式契约本地化机制已存在，但主题/样式构建器公共控件（ThemeColor/BoxModel/Shadow/Font 等）的外壳硬编码文案与公共按钮尚未收口（G3D-b），本项不预勾。',
    i18n: '**统一词包/翻译器与主壳公共页签（仅 G3D-a 子切片，不预勾整批）**：G3D-a 交付 core `registerLocalePack` 统一去重注册、`useEditorTranslate` 唯一翻译器来源、响应式 `editorPanelEnv` 与 `SchemaControls` 继承祖先 env，及主壳左标题/右页签/预览编辑翻译；G3D-b（共享弹窗/通知/主题/事件/API/remark 公共控件与剩余公共组）与 G3D-c（硬编码存量守卫与双实例全工作区验收）未完成，本项不预勾。',
    upgrade: '**组件专有面板升级边界（G3D-c 未收口，不预勾）**：本批只统一外壳/公共控件翻译机制；组件专有 legacy 面板文案仍由各 CCP 批迁移，A/B 升级下编辑器公共文案与组件专有文案分层保真在 G3D-c 验收，本项不预勾。',
    cleanup: '**私有翻译器与初始化中文 env 清理（部分完成，整批不预勾）**：G3D-a 清理 `VamisEditor` 平行 translator 与 `SchemaControls` 默认中文 env 覆盖；其余共享弹窗/公共控件残留私有翻译器、默认 env 覆盖和硬编码中文存量清单收敛归 G3D-b/c，本项不预勾。',
    gates: '**定向/根 test / typecheck / 计划校验（G3D 整批未收口）**：G3D-a 已跑 core/editor 定向、无排除 editor 全量 505/505、根 `pnpm test` 3117/3117、`pnpm typecheck` 0 与 `pnpm contract:plan:check`；整批收口仍须 G3D-b/c 完成后重跑全部门禁，本项不预勾。',
    writeback: '**阶段与证据回写（G3D 分 a/b/c 阶段）**：G3D-a 作为子切片交付并在规格/CONTEXT 记录，但 G3D 整批在 a/b/c 三阶段全部验收前不标完成、§7.3 不填整批收口日期、本 Checklist 不预勾，本项不预勾。',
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
  'P-ACT': {
    props: '**属性真实写回 / undo（未收口，不可预勾）**：当前仅 `block`/`label`/`level`/`size` 入契约；仍须完成 tooltip、`badge`、二次确认（`confirmText`/位置/类型）等剩余复杂属性迁移，并按 §5.1 第 1 项对 Button 全量属性实测写回/undo 与 `custom` 边界。G1/G2 平台通过不代替本项。',
    events: '**事件真实 payload（已有完整证据，预勾）**：`click`/`mouseenter`/`mouseleave` 已由 `action` 契约接管（`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无 action/button 手写清单，`submit`/`reset` 回退保留），插件/Manager 与无 Manager 路径不叠加兜底（`plugin-events.test.ts`、`event-contract-source.test.ts`）；真实 Button 交互派发 3 事件且 `context.nativeEvent` 字段与 `dataSchema` 一致（`packages/vamis-sdk/__tests__/button-events-contract-ui.test.ts`），B→A→B 中 `mouseenter` 真实触发一次（`contract-upgrade-roundtrip.test.ts`）。',
    styles: '**样式真实计算值（未收口，不可因 G2 pilot 预勾）**：完成 CC-05 全量 `styles`（`iconClassName` 与完整区域、`default`/`hover`/`active` 等状态与 selectors）并在真实浏览器核对 `getComputedStyle` 与状态切换、undo 清理；当前仅有 `className` 最小 pilot。',
    i18n: '**zh-CN / en-US 与宿主覆盖（Button 全量未收口）**：`Action.runtime.failed` 与现有属性/事件词包已双语验证，但仍须源码核对 Button 其余内置运行时文案（若有）接入运行时 locale 并回归 `env.translate`/宿主覆盖优先；未核完前不预勾。',
    upgrade: '**A/B 或等效升级 + B→A→B 保真（全量合并未收口）**：已有属性/事件局部升级与 `mouseenter` roundtrip 测试；须在 P-ACT 全部属性+样式+词包合并后做一次完整 A/B（或注明理由的等效证明）与含新复杂属性的 B→A→B 保真回归。',
    cleanup: '**旧清单删除（未收口）**：P-ACT 新迁入的复杂属性对应手写控件/`typeProps` 重复项全部删除并改 `contract-property` 引用（当前仅基础 4 属性与 className 样式组完成清理），复核 alias/`submit`/`reset` 回退无误伤。',
    gates: '**根 test / typecheck / 计划校验（须在 P-ACT 变更后重跑）**：G3 基线的根 test 3082/3082 与 typecheck 0 只是开工基线；P-ACT 收口须重跑定向测试、根 `pnpm test` 全绿、`pnpm typecheck` 0、`pnpm contract:plan:check` 与 `git diff --check`，并按可见面板变化做双站验证。',
    writeback: '**状态与 AI 分钟 / 证据回写（未收口）**：#16 与 #18 同步改 `已完成` 且同一笔编辑勾 `unit:action` 最终验收（§7.4.2），§7.3 P-ACT 行填入实际 AI 分钟与证据，跑 `pnpm contract:plan` + `--check` 通过并回写 CONTEXT。',
  },
  'P-IT': {
    cleanup: `**旧清单删除（含 CC-06 第 1 步）**：除标准属性手写项清理外，必须删除 \`TYPE_EVENTS['input-text']\` 与 \`BUILTIN_PLUGIN_EVENTS['input-text']\`，泛化 \`event-actions.ts\` 写死 button/action 的 canonical 继承并按场景区分 input-password（\`review\`/\`encrypt\` 归属核清），保留 \`submit\`/\`reset\` 回退不复活已删项。`,
  },
  'B-FormCore': {
    cleanup: '**旧清单删除（含 CC-06 第 2 步）**：`form` 11 个 legacy 事件逐一核真实派发与 payload 后删除 `TYPE_EVENTS.form` 与 `BUILTIN_PLUGIN_EVENTS.form`；fieldset/group 及 form 手写属性面板重复字段清理为契约引用，不误删宿主显式覆盖。',
  },
  'B-PageSvc': {
    cleanup: '**旧清单删除（含 CC-06 第 3 步）**：完成 `page` 事件契约（init/inited/pullRefresh 对齐）后删除 `TYPE_EVENTS.page` 与 `BUILTIN_PLUGIN_EVENTS.page`；PagePlugin `pagePanel` 与契约引用合并不重复。',
  },
  'B-CRUD': {
    cleanup: '**旧清单删除（含 CC-06 第 4 步）**：CRUD_EVENTS 与动作面板核对后删除 `TYPE_EVENTS.crud`、别名键 `TYPE_EVENTS.crud2` 与 `BUILTIN_PLUGIN_EVENTS.crud`，收敛手写常规/接口/外观/事件/其他五页签重复清单，回归 `crud2` 渲染与编辑器面板。',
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
    const defaultChecked = (batch.kind === 'platform' && batch.id !== 'G3D') || (batch.id === 'P-ACT' && dim === 'events')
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
      false,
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
    1: 'PagePlugin 插件面板（pagePanel）需与契约引用合并核对，页面区域 body/aside/toolbar/header 走子 Schema 边界',
    3: '单行含 collapse/collapse-group 两个规范 type，对应 Collapse.vue 与 CollapseGroup.vue 两份渲染文件，分别建契约或明确引用关系',
    16: '已完成事件 3 项契约化/i18n、属性 block/label/level/size（CC-04a/b 部分）、G2 className 样式区域 pilot（契S1）及 G3 平台运行时兜底 Action.runtime.failed（setup 自注册、zh/en 切换与宿主优先已验证）；iconClassName 样式区域/图标选择器、其余 CC-05 全量样式、剩余 CC-04b 复杂属性与 Button 完整运行时文案收口仍留 P-ACT，行保持进行中',
    18: '与 #16 action 共享 canonical action 契约（button 为 RENDERER_DEFS alias），className 样式区域已随 G2 pilot 入契约（契S1），G3 平台 Action.runtime.failed 兜底双语已验证；iconClassName 与全量样式、剩余复杂属性未迁，整体随 P-ACT 单元收口后才标完成',
    27: 'type 为 popOver（大写 O），未直接出现在 RENDERER_DEFS type/alias；浮层经宿主机制承载，事件与样式挂载按真实 DOM 核',
    29: 'kernel 表单项外壳契约（非 RENDERER_DEFS 注册业务 type），样式扫描参考 FormItem.vue（含 descriptionClassName 与 wrapperCustomStyle）',
    43: '在 RENDERER_DEFS 是 input-date 的静态 alias（canonical input-date），但 PANEL_ALIASES 未映射该键，PANEL_BUILDERS 直查为非专——须实测右栏是否经插件/规范类型回退拿到日期面板',
    46: '在 RENDERER_DEFS 是 input-date-range 的静态 alias，PANEL_ALIASES 未含该键（非专/待核），与 #45 同 canonical 单元一起收口并验证别名右栏一致',
    67: '在 RENDERER_DEFS 是 input-text 的 alias（同 canonical input-text），但 PANEL_BUILDERS 有独立 input-password 构建器（含 revealPassword 等 22 字段）且事件走 generic 3 而 input-text 走 legacy 5——必须同批同 lane 处理事件继承与属性场景差异',
    84: '当前事件为 legacy 5（含密码相关 review/encrypt），而 alias input-password 仅 generic 3；CC-06 第 1 步须核运行时真实派发，把密码专属事件/字段与 input-text 本体在共享契约上用场景策略分清',
    86: '在 RENDERER_DEFS 是 input-date 的静态 alias（canonical input-date），PANEL_ALIASES 未含 time 映射（非专/待核），与 #42/#43 同单元验证 time 格式 overlay',
    30: '表单项包裹基础控件，与 G4 FormItem 外壳契约协同验证，不复制 FormItem 字段清单',
    31: 'kernel 选择器共享契约（非独立业务 type，核心为 optionsControl.ts + options.ts 无独立 SFC），样式在各 Options 控件自身 SFC 消费',
    111: '单行含 date/datetime/time/month 四个 type，均映射 rest/StaticValue.vue；每个 token 是独立 canonical，契约入口按 type 场景格式化',
    126: '与 #127 同为 type `office-viewer`，共用同一 contract.type，禁止建两个同名契约对象互相覆盖索引',
    127: 'Excel 渲染场景行：与 #126 同一 canonical `office-viewer` 实施单元，场景差异用 overlay/字段条件表达',
    148: 'toast 属全局通知（ToastHost.vue 承载，schema type toast 非普通注册渲染器）；事件/样式契约需按真实 Host 与通知动作路径验收',
    152: 'badge 常作跨组件角标属性由 BadgeHost.vue 消费，独立 type 入口与包装属性入口需在设计文档中核清边界',
    155: 'type `amis` 是 Vamis 注册表内 `vamis`（rest/VamisEmbed.vue）的 alias，契约规范 type 用 vamis，面板保持 type 字段原值不改写',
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
      if (statuses.has(r.n) && (r.n === 16 || r.n === 18)) {
        ok(statuses.get(r.n) !== '未开始', `Button/Action（#${r.n}）状态不可回退为「未开始」`)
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
    const status = statusFromDisk.get(row.n) || (row.n === 16 || row.n === 18 ? '进行中' : '未开始')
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
    `- 状态：**执行真源（G0–G3 平台前置已验收；G3D 设计器一致性/i18n 验收后继续推进组件批，当前 P-ACT 保持进行中）**；契约迁移范围覆盖组件 TODO 侧栏 **155** 项，不上调任何组件完成度`,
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
    `| \`@maxid-open/vamis/contracts\` 的 \`getComponentContract\` | Vite SSR \`ssrLoadModule\` 执行真实查询（纯入口无副作用） | **真实组件契约**：本基线仅 \`action\`（规范契约 \`action\`，实时审计属性数 ${contractFoundRows[0]?.contractPropCount ?? 0}（CC-04b 基础属性与 P-ACT 复杂属性，详见 §6 契P 列）、\`click/mouseenter/mouseleave\` 3 事件，\`styles\` 当前为 ${contractFoundRows[0]?.contractStyleCount ?? 0}（G2 仅 className 最小 pilot））与别名 \`button\` 返回 \`found\`。其余行标 \`契P— / 契S—\`，表示**契约尚未接管**，不代表组件没有这些能力。 |`,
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
    `| 组件契约已接管 | **${contractFoundRows.length} / ${audited.length}** 行（${contractFoundRows.map((r) => `#${r.n} ${r.type}→canonical ${r.contractCanonical}`).join('；')}） | 仅 Action.meta.ts 一个真实契约文件；` +
      `契约 properties = ${contractFoundRows[0]?.contractPropCount ?? 0}（实时契约属性数），events = 3（click/mouseenter/mouseleave），styles = ${contractFoundRows[0]?.contractStyleCount ?? 0}，专有 actions 未声明。其余 ${audited.length - contractFoundRows.length} 行全部 ` +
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
    '- **状态**：**已完成（通用样式框架与 Action `className` pilot）**；Button 全量样式（含 `iconClassName`）仍在 P-ACT，#16/#18 行保持 `进行中`，组件 TODO 百分比不上调。',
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
    '- **G3D-a（基座 + 主壳公共页签，本刀子切片）**：core `registerLocalePack` 统一去重注册，`registerComponentRuntimeLocales` 与 `registerComponentContractLocales` 委托同一实现；editor `registerEditorLocales`（`Editor.*` 词包走同一 core API）、唯一 computed `editorTranslate` 与 `useEditorTranslate`（`EditorEventTranslateKey` 保留兼容 alias），`editorPanelEnv.translate`/`locale` 响应式同步；`SchemaControls`（及小范围同类 `MobileDeviceToolbar`/`EventSchemaForm`）不再无条件 provide 初始化中文 env；主壳左面板标题（组件/视图结构/源码/全局变量）、右侧普通 `properties/appearance/events` 与 CRUD `general/api/other` 页签显示、预览/编辑及公共组展示副本翻译。G3D-a 只是 G3D 的一个子切片，不预勾 G3D 批次 Checklist 或宣称 G3D 完成。',
    '- **G3D-b（公共控件收口）**：共享弹窗（含 `ContextDataDialog`/`EditorScaffoldDialog`/动作弹窗等确认取消与标题）、通知、主题/样式构建器公共控件（ThemeColor/BoxModel/Shadow/Font 等）、事件/动作公共控件与 `dataSchema` 变量提示、API 配置、remark 提示开关等公共控件文案，以及 `EditorPaletteItem` 预览 env、`MiniEditor` 等公共入口；组件专有 legacy 面板字段不在 G3D 一把全翻，仍归各 CCP 批迁移。',
    '- **G3D-c（守卫与全工作区验收）**：设计器硬编码中文/私有 translator/默认 env 覆盖存量守卫（上限只减不增）与并排双实例不同 locale 全工作区验收（外壳+公共控件+已迁契约组件面板+画布），确保状态/Schema/undo/未提交输入保真。',
    '- **Checklist 与状态**：§7.4.1 `G3D:*` 8 项在本计划新增时全部默认 `[ ]`（不预勾），§7.3 G3D 行在 a/b/c 三阶段全部验收前保持 `待填`；P-ACT 行状态与已勾项由重生成原样保留。',
    '',
    '### 3.6 P-ACT / P-DIV / P-IT：平台之后的三组组件试点（G0–G3 与 G3D 验收后才允许启动/继续）',
    '',
    '- **P-ACT（#16 `action` + #18 `button`，同一 canonical `action` 单元，2 行 1 单元，当前状态 `进行中`）**：G0–G3 与 G3D 验收之后继续收口 Button 组件自身范围：',
    '  1. **CC-04b 复杂属性收尾（原误列平台必需项，现归入 P-ACT）**：迁移 tooltip、badge、二次确认（confirmText/位置/类型）等剩余复杂属性；复用 G1 通用适配，需专用布局的用 `contract-property` 引用并删手写重复清单。',
    '  2. **运行时 i18n 与样式全量收口**：G3 通用运行时 i18n 机制与 `Action.runtime.failed` 兜底已在 VamisRoot/SDK/lazy/双实例/VamisEditor 验证；P-ACT 核对 Button 是否还有其余内置运行时文案需接入并回归 G3 机制，完成 CC-05 全量 `styles`（`iconClassName` 与完整 `styles`、default/hover/active 等真实状态与 selectors，保持 `themeCss`/`wrapperCustomStyle` 形状）。G2/G3 平台验证不等于 Button 收口。',
    '  - **验收**：Button 单元八项 DoD（§5.1）全部通过；此前 #16/#18 始终保持 `进行中`。',
    '- **P-DIV（#4 `divider`，1 实施单元）**：轻/中 M 级非表单项试点。`Divider.vue` 已有 `useCustomStyle` 挂载，验证 G2 通用样式构建器在非 Button 组件上的落地、无 legacy 事件（generic 起步）情况下按 Amis 核对真实事件，以及基线外观面板与契约面板合并去重。实测并记录实际 AI 分钟。',
    '- **P-IT（#84 `input-text` + #67 `input-password`，同一 canonical `input-text` 单元，2 行 1 单元）**：',
    '  - `input-password` 在 `RENDERER_DEFS` 是 `input-text` 的静态 alias，两行共享 `contract.type = \'input-text\'` 规范契约；`input-password` 专有 `revealPassword` 等属性与 `review`/`encrypt` 事件用场景 overlay/请求 type 策略限定，不污染普通 `input-text`。',
    '  - 完成 **CC-06 第 1 步 `input-text` 事件契约**：核 `change/focus/blur` 与 `INPUT_TEXT_EVENTS` 中 `review/encrypt` 的真实派发与 payload，补齐真实支持的事件，删除 `TYPE_EVENTS[\'input-text\']` 与 `BUILTIN_PLUGIN_EVENTS[\'input-text\']`，泛化 `event-actions.ts` 写死 `button`/`action` 的 canonical 继承并保留 `submit`/`reset` 回退。',
    '  - 沉淀 FormItem 共享需求（label/description/remark/required/validations/labelWidth/horizontal/size/disabled 等）作为 G4 输入；广泛表单项推广一律等 G4。',
    '- **组件推广放行闸门**：P-IT 验证完成后才执行 **G4 共享 FormItem/Options/Control 契约**；G4 全绿并回归 InputText 后，才允许启动 `B-*` 批量推广。',
    '',
    '### 3.7 G4：共享 FormItem / Options / Control 契约（#29 formitem、#31 options、#30 control）',
    '',
    '- **`formitem`（#29）**：声明 FormItem 外壳共享属性片段/契约工厂（`name/label/placeholder/description/labelRemark/remark/required/disabled/readonly/visibleOn/disabledOn/validateApi/validateOnChange/size/horizontal/labelWidth/labelAlign` 等，以运行时 `FormItem.vue`/`formContext.ts` 与 Amis FormItem 逐项核对后定稿）；表单项控件的规范契约通过共享片段组装自身 `properties`（每个组件契约仍是完整自包含的 `properties` 数组或经确定性纯函数展开），面板合并公共组按稳定 `__editorId` 去重。`static` 与 `validations` 复杂对象走 `custom`/`readonly`。',
    '- **`options`（#31）**：抽取 Options 共享属性片段（`options`/`source`/`labelField`/`valueField`/`multiple`/`joinValues`/`extractValue`/`delimiter`/`searchable`/`searchApi`/`filterOption`/`clearable` 等，以 `optionsControl.ts`/`options.ts` 与各控件差异核实），形成可被 Select/Checkboxes/Picker/Tree/Transfer 契约复用的纯函数，不建全局可变共享数组引用。',
    '- **`control`（#30）**：表单项包裹控件契约，复用 FormItem 片段并核专属包裹字段。',
    '- **验收**：共享片段在 InputText（P-IT 回归）+ 至少 2 个差异较大的选择器/输入组件夹具上验证无字段重复、无交叉污染；`object`/`array` Options 配置走已验证 `custom` 或只读边界；通过后才放行 `B-*` 批次。',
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
    '0. **用户确定的优先级调序：平台 G0–G3 与设计器一致性 G3D 先于一切组件批继续推进，Button 剩余复杂属性移出平台必需项**：先完成 G0（审计/协议/locale/冲突校验）、G1（number 通用属性适配）、G2（通用样式构建，Action 仅最小 styles pilot）、G3（通用运行时 i18n 与漂移守卫）四个 0 组件行平台批，并在 G3 与 P-ACT 之间插入 G3D（Designer consistency / i18n，0 组件行平台批，分 a/b/c 三阶段验收）；G3D 验收后再继续推进 P-ACT（action/button 同一单元，当前保持 `进行中`）、P-DIV、P-IT；`P-IT` 之后才进入共享 FormItem/Options/Control（G4，名称保持共享 FormItem/Options，避免与平台 G3 重号）。`--check` 断言批次总数 36、平台批为前五批（G0/G1/G2/G3/G3D）且 `rows` 为空、P-ACT 与所有后续非平台批均在 G3D 之后、推广批均在 G4 之后。',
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
    '- **初始状态与预勾**：除 `action`（#16）与 `button`（#18）为 **`进行中`** 外，其余 153 行全部为 **`未开始`**。§7.4.1 中 G0–G3 平台批 8 项已按既有证据预勾 `[x]`（组件级 N/A 项写明原因，不冒充组件验收）；G3D 虽属 `platform`，但因按 G3D-a/b/c 三阶段分步收口，其 8 项 Checklist **全部不预勾 `[ ]`**（即使 G3D-a 子切片交付也不预勾整批项）；P-ACT 仅 `events`（事件真实 payload）证据完整预勾，属性/样式/i18n 全量/升级/清理/门禁/回写均不勾；其余批次全 `[ ]`，§7.4.2 所有单元最终验收全 `[ ]`。',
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
    '  4. **事件来源与 legacy 去重**：对 canonical `contract.type` 本体与 `indexTypes` 中 `hasDedicatedPanel(type)` 为真的已迁专用面板类型，`resolveEditorEvents({ includeGeneric: true })` 来源必须为 `contract`（不得回退 `legacy`/`generic` 提供新增能力），解析事件名无重复且集合与契约 `events` 完全一致；`eventsForType` 菜单项无重复且无 legacy/generic 额外混入；`Manager.getPluginEvents` 事件集合与契约一致。`legacyFieldsForPanel`、`typeProps`、`fieldsForType` 键无重复。',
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
    '> 填写说明：`实际 AI 分钟` 记录该批次从开工到全部 DoD 门禁全绿的有效 AI 执行总耗时（多 lane 并行时同时记录墙钟分钟与合计 AI 分钟，格式如 `合计 320（墙钟 95，3 lanes）`）；G0–G3 与 G3D 平台批同样在「实际 AI 分钟」列标记实测分钟数，「AI 耗时估算口径」列保持「审计后待测 / 按批次记录实际 AI 分钟」，不预填日历工期单位（G3D 在 a/b/c 三阶段全部验收前保持 `待填`）。重生成按批次 ID 对齐保留各行已填记录。',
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
    '7. **编辑器现有兼容快照与外壳分阶段翻译**：主规格 §8/§13 明确 `typeProps`/`fieldsForType` 标签仍是中文兼容快照，编辑器外壳/公共控件/嵌套 SchemaRenderer 与 core、组件契约遵循同一 i18n 标准并按 G3D-a/b/c 分阶段收口（G3D-a 仅覆盖统一基座与主壳公共页签/公共组首个切片），`dataSchema` 尚未被事件 UI 全量用于变量提示，组件专有 `actions` 与组件专有 legacy 面板字段归各 CCP 批迁移。各刀验收范围以主规格与 G3D 阶段边界为准，不把「G3D-a 子切片已交付」夸大为「编辑器全外壳已双语」或「事件变量提示已完成」。',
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
    const expectedStatus = n === 16 || n === 18 ? '进行中' : '未开始'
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
