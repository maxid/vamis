# 反馈与其他余项补齐与双站验收规格

> 日期：2026-12-24 · 任务：`t-mxukpw2k-g2un9h`（35｜反馈与其他余项：Alert 关闭事件、Audio、Tasks、Wizard、WebComponent 与 Amis 内嵌）
> 基准：Amis **6.13.0**（`../amis`）`Alert.tsx` / `Audio.tsx` / `Tasks.tsx` / `Wizard.tsx` / `WebComponent.tsx` / `AMIS.tsx` 及对应 `amis-ui` SCSS
> Vamis：`http://127.0.0.1:5173/components/<type>`；Amis：`http://127.0.0.1:8888/zh-CN/components/<type>`
> 证据目录（本地不提交）：`.gstack/feedback-verify-2026-12-24/`

## 1. 实现契约与落点

| 能力 | Vamis 落点 | Amis 6.13.0 依据 |
|---|---|---|
| Alert 关闭事件：点关闭先 dispatch `close`，`preventDefault` 阻止隐藏；默认隐藏本地条 | `Alert.vue` `useRendererApi().dispatch('close', {})` | `Alert2.tsx` close → `onClose` prop（Renderer 未接事件总线，属 Vamis 兼容扩展） |
| Alert 默认图标四档彩色 SVG | `Alert.vue` 默认 `<VamisIcon :name="\`alert-${level}\`" />`（VAMIS_ICONS 与 Amis `alert-*.svg` 同路径） | `Alert2.tsx` `<Icon icon={icon \|\| \`alert-${level}\`} />` |
| Audio 皮肤：50px 高、1px #dee2e6 边框、10px 间距、40px 倍速块、16px 图标、6px 轨道 / 14px 滑块、音量展开 110px | `styles.css` `.vamis-audio*`；`Audio.vue` DOM 结构与 `controls` 按数组顺序渲染 | `_audio.scss` / `_properties.scss` `--Audio-*`；`Audio.tsx` `renderRates/renderPlay/renderTime/renderProcess/renderVolume` |
| Audio 直播流：`duration === Infinity` 用 `seekable.end` 显示时长，seek 同基准避免 NaN；`canplay`/isReady、`src` 切换重置、`progressInterval / rate` 轮询 | `Audio.vue` `seekableEnd/syncDuration/tick/watch(src)`；core `audioDurationSeconds/audioProgressInterval` | `Audio.tsx` `getDuration` Infinity 分支、`progress`、`componentDidUpdate`、`onCanPlay` |
| Audio `controls: []` 不渲染（此前误当默认五件套） | core `audioControls` | `Audio.tsx` `controls.map` + defaultProps 只对 undefined 生效 |
| Tasks `checkApi`：挂载强制拉、仅 loadingStatusCode 存在时按 `interval`（默认 3000）轮询、返回非数组 alert、错误行 | `Tasks.vue` `tick/loadCheck/handleLoaded`；`requestApi` | `Tasks.tsx` `tick/handleLoaded/componentDidMount` |
| Tasks `submitApi`/`reSubmitApi`：行置 loading、请求数据合并 item、数组整体替换 / 对象按 key 合并（`replaceData`）、无 data 4ms 重查、失败置 errorStatusCode + remark | `Tasks.vue` `submitTask` | `Tasks.tsx` `submitTask` |
| Tasks loading spinner 32×32、字号 12/18、按钮 32px 高 / 14px 字、行高 55/60、备注 HTML/Schema、`statusLabelMap` | `Tasks.vue` + `styles.css` `.vamis-tasks*`；core `taskStatusClass/taskStatusCodes/taskInterval` | `Tasks.tsx` `Spinner icon="reload"`、raw `<table>`、`render(remark)`、`statusLabelMap` |
| Tasks mock `/api/mock2/task` + 文档 submitApi 活示例 | `playground/src/mock/extras.ts` | `../amis/mock/cfc/mock/task.js` |
| Wizard 独立 Scope + Form 数据回流（validate/validateAsync/getData/setErrors/setData/reset/clear） | `register.ts` `wizard scope:'self'`；`wizardGate.ts`；`Form.vue` 注册 controller + store.data 变化 `notifyValues` | `Wizard.tsx` `isolateScope + ServiceStore`、Form `onChange` 回流 |
| Wizard `initApi`（initFetch/initFetchOn、响应 `step` 跳步、`inited` 事件）；step `api` 分步提交与最终 `api`；默认 POST、成功/失败消息与 `stepSubmitSucc/Fail`、`finished`、`submitSucc/Fail` | `Wizard.vue` `runInit/submitStep/finalSubmit/apiSuccessMessage/apiFailMessage` | `Wizard.tsx` `componentDidMount`、`handleSubmit`、`finalSubmit`；`ServiceStore.fetchInitData/saveRemote` |
| Wizard 自定义 actions 接线：next/prev/goto-step/step-submit/submit/reset/reload/setValue 自动接当前 Wizard；prev 不可跳转 / saving 时 disabled；`actionClassName` 追加 | `Wizard.vue` `actionSchema/doAction/wizardApiBase` | `Wizard.tsx` `renderActions/handleAction` |
| Wizard 事件 `inited/stepChange/change/stepSubmitSucc/stepSubmitFail/finished/submitSucc/submitFail`（stepChange/change/finished 可 preventDefault）；`redirect/reload/target`；`wrapWithPanel` Panel 外观 | `Wizard.vue` `dispatchWizardEvent/submitStep/finalSubmit/afterFinish` | `Wizard.tsx` `gotoStep/handleChange/finalSubmit/dispatchEvent`；`_wizard.scss` |
| Wizard 步骤条复用 Vamis Steps（cxd Steps 几何）：flex 3 等宽 + 尾部自适应、margin 14 0、stepContent padding 12、footer padding 8 12 + 上边框、Panel 1px/4px/阴影/margin-bottom 20 | `Wizard.vue` 模板 + `styles.css` `.vamis-wizard*` | `_wizard.scss` + `Steps` 组件；实测 `.cxd-Panel.cxd-Wizard` 计算样式 |
| WebComponent 宿主生命周期：属性在插入文档前写入 attribute（指令 `created`），`prefix` 等 Node 同名属性不再被 Vue 当只读 property 丢掉 → `connectedCallback` 可读；卸载清监听/属性 → `disconnectedCallback` | `WebComponent.vue` `v-wc-attrs` 指令、`applyAttributes` | `WebComponent.tsx` props 透传；Vue runtime `shouldSetAsProp` 根因 |
| WebComponent 自定义事件回写：`onEvent` 同名 `CustomEvent` 桥接到 Vamis 事件（`detail` 载荷）；`name`（Vamis 扩展）监听 `change` 写回字段 | `WebComponent.vue` `syncListeners/detailValue/payloadOf/writeBack` | Amis 源码无事件桥接（扩展，见差异表） |
| WebComponent 文档宿主示例元素 `vamis-doc-probe` | `playground/src/docs/demo-elements.ts` + `main.ts` | 文档演示用，不属运行时 |
| Amis 内嵌取值顺序 `value → name → defaultValue → schema/body`、`name` 路径 / 纯变量、falsy 回落 schema | core `resolveAmisEmbed/readNamed` + `AmisEmbed.vue` | `AMIS.tsx` `getPropValue(props) \|\| schema`、`resolveValueByName` |
| Amis 内嵌同 name 实时编辑（form + editor，250ms lazy 提交后重渲染） | `AmisEmbed.vue` computed 随 `props.data`；`Editor.vue` `useFieldValue` | 文档「通过 name 绑定动态数据」示例；`AMIS.tsx` render 直接吃 props data |
| Amis 内嵌非法 JSON 诊断：`console.warn`（英文提示）+ `env.onDiagnostic`（type renderer、path、detail.raw/name、error），内层不渲染 | `AmisEmbed.vue` watch error（immediate）+ core `resolveAmisEmbed` | `AMIS.tsx` `console.warn('amis value must be json string', e)`；Vamis D8 扩展 |
| `requestApi` mockResponse 嵌套响应判定修正：data 自身含 `status`（Tasks 行）不再被误判为响应信封 | core `requestApi` `('data' in inner \|\| 'msg' in inner \|\| 'ok' in inner)` | `api.ts` 既有兼容分支；新增 core api 回归 |
| 文档 / 示例 / 属性 / 事件 / 动作表 / 差异表 / 设计文档 / TODO / CONTEXT | website 六页 + 六篇设计文档 + 索引 + TODO + CONTEXT | Amis docs 主路径示例逐项对应；Vamis 额外示例标注为扩展 |

## 2. 文档与示例对标

- Amis 文档主路径示例与 Vamis 文档活示例逐项对应（heading 对齐）：
  - `alert`：基本使用 / 图标 / level 支持表达式 / 显示关闭按钮 / 操作区域 5 例一致；新增「关闭事件」Vamis 扩展例（`onEvent.close` toast）。
  - `audio`：Amis 仅「基本使用」1 例；Vamis 基本使用同结构（Amis 示例带 CDN `src`，Vamis 为避免外网依赖不带 src，差异已记）；保留倍速 / 只要时间 / 块级示例，「倍速」改用本地 `/audio/demo.wav` 以真实打开倍速面板（Playwright 实测）。
  - `tasks`：Amis 基本用法 + 末尾无标题 checkApi 示例；Vamis 基本用法（含 HTML 备注链接）+「checkApi 轮询」（同 Amis 数组与说明文案）对应；新增状态 / submitApi·reSubmitApi（`mockResponse` 演示） / 列名示例。
  - `wizard`：Amis 基本使用（initApi 2s）、自定义按钮、初始化到某一步、限制跳转 4 例与 Vamis 同标题示例逐字段一致；Vamis 另留 startStep / 文案 / 竖排 / api 提交与事件扩展示例；属性/事件/动作表按 Amis 文档表 + 源码补齐。
  - `web-component`：Amis 2 例（基本用法、属性支持变量）与 Vamis 一致；Vamis 新增「宿主生命周期与自定义事件回写」文档宿主示例 `vamis-doc-probe`；Amis 文档该页无 `schema` 活示例，双站视觉对比用同 schema 注入（见 §4）。
  - `amis`：基本使用 / 通过 name 绑定动态数据 / 向下传递 props 3 例与 Amis 文档结构一致（`name` 值按 Vamis 品牌守卫改为 `vamis`，文案 Vamis 化）；新增非法 JSON 诊断扩展例；属性表补 `defaultValue` 与 `name` 路径说明。

## 3. 回归与门禁

| 项 | 结果 |
|---|---|
| `pnpm typecheck` | **0** |
| core `alert/audio/tasks/wizard/web-component/amis-embed` | 19/19 通过（新增 close 事件守卫、Audio 空 controls/直播流时长与 interval、Tasks statusLabelMap/状态码/interval、Amis 优先序与解析诊断） |
| core `api.test.ts` | 新增 mockResponse 嵌套 status 数据回归通过 |
| core `mock-brand.test.ts` / `doc-progress.test.ts` | 20/20 通过（Vamis 文档围栏改名 `vamis`，不出现 Amis 品牌名/URL） |
| SDK `feedback-misc-ui.test.ts` | **16/16** 新增：Alert close + preventDefault、Audio 皮肤结构/顺序/倍速/静音/直播 seekable、Tasks 轮询停止/提交合并/重试失败/checkApi 错误行、Wizard initApi 跳步/校验/step api/final api/事件/自定义 actions、WebComponent connected 属性时机/事件回写/卸载、Amis 同 name 实时更新与非法 JSON 诊断 |
| 真实浏览器 | 见 §4（Vamis pageerror/console error = 0；Amis 既有 `findDOMNode` warning 属 Amis 自身基线） |

## 4. 真实浏览器双站证据

方法：Playwright Chromium；两站文档页按 Amis 文档 main path 示例配对，mock 同一份固定数据（`/api/mock2/task` loading 行、`/api/mock2/initWizard` step 2、`/api/mock2/form/saveForm` `{id:1}`）；截图 + 计算样式/盒模型 JSON；桌面 Vamis 预览宽统一 790px（内容 788 = Amis 预览 788），移动文档壳宽不同时统一组件根宽 320px 后再比内部盒模型。

| 配置 | 覆盖 | 证据 |
|---|---|---|
| desktop-light 1440×1000 | alert 5 对 + audio 1 + tasks 2 + wizard 4 + amis 3 = 15 对（30 张），Vamis 扩展示例 12 张（共 42） | `.gstack/feedback-verify-2026-12-24/desktop-light/`（`metrics.json` + PNG） |
| desktop-dark 1440×1000 | 15 对（30 张）；Amis `dark-` 前缀由采集器自动适配 | `desktop-dark/` |
| mobile-light 375 文档模式 | 15 对（30 张）+ Vamis 扩展 12 张（共 42）；Vamis 共享移动 frame 逐例居中/隔离切换 | `mobile-light/` |
| mobile-dark | 代表例 5 对（alert/audio/tasks/wizard/amis 各 1，共 10 张） | `mobile-dark/` |
| 交互 | Alert 关闭双站；Vamis close 事件 toast；Audio 倍速 x2.0/静音/音量展开；Tasks checkApi 双站 + Vamis submit/retry；Wizard 校验 + 自定义 Next/Prev 双站；Amis 内嵌双向实时编辑；非法 JSON warn | `interactions/report.json` |
| WebComponent 注入 | Amis 文档无 live schema：两站 `/components/tpl` 用各自文档 Schema 编辑器注入同一 web-component schema，`addInitScript` 定义宿主自定义元素 `vamis-dual-probe`；截图 + 点击前后 | `web-component/report.json` + 4 PNG |

### 4.1 桌面浅色 / 深色盒模型结果

- **alert**：5 对全部 8/10/1/2/2 个 Alert 根（含 actions 两个）与 icon/content/title/desc/close/svg 的 rect 宽高 0 差异；字号/行高/内边距/圆角/边框/背景色一致（文字色见差异表）。
- **audio**：根 288×50，controls 276×50、play 16×50、svg 16×16、times 75×50、process 129×50（range 129×6）、volume 16×50 全部 0 差异。
- **tasks**：根 764×209/214；表头 44、行 55/55/55（checkApi 首行 60）；按钮 54×32；spinner 32×32；td 字号 12/18、padding 11/10；label 45.34×18.39 全等。
- **wizard**：根 764×273（无按钮示例 188）；Steps 三列 332.5 / 332.52 / 96.98×24，x 相对根 1px；form 738 宽；inputs 716×23；default/custom buttons 68×32 / 54×32 / 55.3×32；footer 位置、Panel 背景/边框/阴影/margin 均对齐。
- **amis**：基本使用与 props 示例 scope 宽 790 vs 788（1px 文档边框），内层高度一致；「同 name」例 scope 高 406 vs 356，差 50px 来自共享 Editor 渲染器（差异表 #5），内嵌按钮由共享 Button 原语渲染；取值/实时更新行为一致。
- 深色：几何与浅色一致；颜色差为全局主题 token 架构差（差异表 #2），Vamis pageerror/console error 0。

### 4.2 移动 375（文档模式）

- 统一根宽 320 后：Alert 4 档/图标/关闭/actions 宽高与桌面一致；Wizard Steps 三列 110.5/110.52/96.98×24、按钮 68×32 一致；Audio 除 times 文本 75 vs 76.5（1.5px）导致 process 161 vs 159.5 外几何一致；Tasks 除首行 remark 行高 58 vs 64 外列宽/按钮/spinner 一致。
- 移动差来自 Amis 文档移动壳全局字号 16/24 vs Vamis 14/21（Vamis 无 mobile 字号叠加），属全局移动排版 token（差异表 #3），不是组件属性/布局缺口。
- Amis 移动 iframe innerWidth 365 vs Vamis 375（壳宽差）已通过统一根宽 320px 归一；未归一的文档壳高度/宽度差不计入组件。

### 4.3 交互结果（`interactions/report.json`）

- `alert-close-vamis` / `alert-close-amis`：关闭按钮点击前 2 条 → 1 条一致；`alert-close-event-vamis`：Vamis 扩展例关闭后 toast「已关闭提示」出现、本提示隐藏。
- `audio-interactions-vamis`：点开倍速显示 x1.5/x2.0，选 x2.0 → 标签 x2.0、`audio.playbackRate === 2`；音量 hover 展开控件、点击静音 `audio.muted === true`。
- `tasks-checkApi-*`：双站 `/api/mock2/task` 请求均发出，3 行任务渲染；`tasks-submit-vamis`：上线 → 已完成「上线成功」；`tasks-retry-vamis`：重试 → 「重试成功」。
- `wizard-basic-validation-*`：必填未填时双站点下一步都停在第一步；`wizard-custom-actions-*`：自定义 Next/Prev 双站由第一步到第二步再返回第一步。
- `amis-live-edit-*`：双站编辑 Monaco 内容为 `{"type":"tpl","tpl":"live-updated"}` 后内嵌预览均变为 `live-updated`；Vamis 非法 JSON 例 `previewText` 空 + console warning 计数 1。
- WebComponent：两站注入同 schema 渲染 `vamis-dual-probe`（Shadow DOM `probe:Vamis选择`，根 113.81×16）：Vamis 点击后「回写 probe=picked-ok」且 toast 可见；Amis 点击后回写仍为空、无 toast（Amis 源码无事件桥接，差异表 #7）。

## 5. 差异表（均带 Amis 源码依据或明确未接项）

| # | 现象 / 度量 | Amis 6.13.0 依据 | 判定 / 处理 |
|---|---|---|---|
| 1 | Alert 关闭事件：Amis 无 `onEvent.close` 派发；仅 `Alert2` 调 `onClose` prop | `Alert.tsx` 未接 `dispatchEvent`；`Alert2.tsx` `handleClick → props.onClose` | Vamis 按 TODO 走共享 `rendererApi.dispatch('close')` + `preventDefault`，文档/测试已记；默认视觉与隐藏行为不变 |
| 2 | 深色 / 浅色全局文字与主题色：Vamis 浅色正文 `rgb(11,10,34)` vs Amis `rgb(21,27,38)`；深色 Vamis 用 `.dark` + `data-theme="cxd"` brand（Alert info 底 `#e6f0ff`）vs Amis `dark-` 主题（`#0040bf`）；Tasks 深色按钮 `rgb(120,133,149)/rgb(32,43,58)` vs Amis `rgb(184,187,191)/rgb(21,28,38)`；Wizard Panel bg `#182230` vs `#070d14`、按钮 primary `#2468f2` vs `#1677ff` | Amis `themes/_dark-variables.scss` / `dark-` 主题；Vamis `themes.css` `.dark` + accent pack 设计（全局任务决策） | 全局主题 token 差异，不属本任务组件字段；几何/字号/行高/边框/阴影一致，颜色差写入本表；`themeCss` / `wrapperCustomStyle` 走全局 CustomStyle 管道 |
| 3 | 375px 移动：Amis 文档移动模式基础字 16/24 vs Vamis 14/21，导致 Tasks 备注行高 58 vs 64、Wizard 输入宽 211.67 vs 201.7、Audio times 76.5 vs 75 | Amis `examples/mobile.html` 移动 `is-mobile` 全局字号；Vamis 移动预览未叠加字号 | 全局移动排版 token 差异，已写差异表；根宽统一 320px 后列宽/按钮/步骤条几何一致 |
| 4 | Audio：Amis 文档基本示例带 CDN mp3；Vamis 示例不依赖外网（倍速例用本地 `/audio/demo.wav`）；Vamis 新增 `progressInterval` 属性（Amis defaultProps 有、文档表未列）；直播流 seek 用 `seekable.end`，Amis 用 `duration * played` 在 Infinity 时写 NaN | Amis `Audio.tsx` defaultProps `progressInterval:1000`、`getDuration` seekable 分支、`onSeekMouseUp`；文档 audio.md | URL/示例差异品牌化并记录；seek 修复为有意改进（Amis 源码 Infinity 时 NaN），已在 audio.md 差异说明 |
| 5 | Amis 内嵌同 name 示例 scope 高 406 vs 356（差 50px）：共享 Editor 渲染器 Vamis 固定 md 250px vs Amis Editor 自动按行高 | Amis `Form/Editor.tsx` 286–290 自动算高；Vamis `code-highlight.ts EDITOR_HEIGHT.md = 250` | 非 amis 内嵌组件；Editor 共享渲染器差异记入本表（其自带任务范围），内嵌行为/实时更新双站实测一致 |
| 6 | Amis 内嵌基本示例文案/名字：Amis `amis render` / name `amis`，Vamis 品牌文案 `内嵌渲染` / name `vamis`；`value` 优先于 `name`（Vamis 已对齐） | Amis `AMIS.tsx` `getPropValue(props) \|\| schema`、`getPropValue` `value ?? name ?? defaultValue` | 品牌文案差异可留；优先序按源码对齐并补 core 回归 |
| 7 | WebComponent：Amis `WebComponent.tsx` 只透传 `props`/`body`（React 设置 attribute），无事件桥接/写回；Amis React 把 boolean `true` 设为 attribute `"true"`，Vamis 为 HTML boolean 空串 attribute | `WebComponent.tsx` 全文；React 属性规则 | 事件桥接与 `name` 回写为 Vamis 扩展（已文档化）；`flag` 属性值表示差异不影响读取，记录；Amis 文档该页无 live schema → 同 schema 注入对照 |
| 8 | Tasks：Amis raw `<table>` + `Spinner`（32×32）、Button `size-md` 54×32、备注为 Tpl Field；Vamis 复用共享 Table 原语但用 `.vamis-tasks` 对齐行高 55/60、字号 12/18、spinner 32×32、按钮 54×32、备注 SchemaRenderer HTML | `Tasks.tsx` `Table-content/Table-table`、`Spinner show icon="reload"`、`render(remark)`、`Button--size-md` | 几何已对齐；共享 Table 原语结构差异不影响视觉；Vamis 扩展 `name` 回落数据域 |
| 9 | Wizard：面板外观/Steps 几何按 Amis cxd 对齐；Vamis 额外接受数字 `startStep`；`initFetchOn` 按文档表消费而 Amis 源码只读 `initFetch`；`target` 用 `scoped.reload` 近似 `send`；`reload` 仅 currentStep===1 调 initApi 与 Amis 一致；垂直模式沿用 Vamis Steps 垂直 token | `Wizard.tsx` `componentDidMount`（只传 initFetch）、`reload` `currentStep===1`、`submitToTarget → scoped.send`；`_wizard.scss` | 以源码/文档差异记入 wizard.md；主路径 4 例双站一致 |
| 10 | Alert 默认图标字形：此前 Vamis lucide 线性图标 vs Amis `alert-<level>` 实心彩色 SVG；本次改为 VAMIS_ICONS `alert-*`（与 Amis 同路径） | `Alert2.tsx` `<Icon icon={icon \|\| \`alert-${level}\`}>`；`amis-ui/src/icons/alert-*.svg` | 已修复，桌面/移动浅深双站截图一致 |
| 11 | `requestApi.mockResponse` 嵌套响应判定：data 自身含 `status` 字段（Tasks 行）此前被误判为 `{status,data}` 信封导致 `ok:false` | `api.ts` `finalize` 仅认 status===200 / status===0；旧兼容分支只看 `'status' in inner` | 修正为同时含 data/msg/ok 才当信封，新增 core api 回归；文档 submitApi `mockResponse` 实测上线/重试成功 |
| 12 | Amis 文档页 console：`findDOMNode is deprecated` React 警告属 Amis 6.13 自身；Vamis 页面 pageerror/console error 0 | Amis docs 运行时 | 基线差异，不计入本任务 |

## 6. 证据索引

- 桌面浅：`.gstack/feedback-verify-2026-12-24/desktop-light/metrics.json` + 42 PNG
- 桌面深：`.gstack/feedback-verify-2026-12-24/desktop-dark/metrics.json` + 30 PNG
- 移动浅：`.gstack/feedback-verify-2026-12-24/mobile-light/metrics.json` + 42 PNG
- 移动深：`.gstack/feedback-verify-2026-12-24/mobile-dark/metrics.json` + 10 PNG
- 交互：`.gstack/feedback-verify-2026-12-24/interactions/report.json`
- WebComponent 注入：`.gstack/feedback-verify-2026-12-24/web-component/report.json` + 4 PNG
- 脚本：`verify.mjs`、`interactions.mjs`、`inject-wc.mjs`、`analyze.py`（本地 `.gstack`，不提交）
- 回归：`packages/vamis-core/__tests__/{alert,audio,tasks,wizard,web-component,amis-embed,api}.test.ts`、`packages/vamis-sdk/__tests__/feedback-misc-ui.test.ts`
- 提交：本地 commit 哈希记入 kanban `kanban_execution_report` 与评论（不推送远端）
