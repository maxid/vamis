# Vamis 组件 P0 TODO（amis 文档对齐）

- 日期：2026-10-21（进度核对：2026-12-25；155 行主表重算）
- 状态：对照清单（进度 + 依赖优先级；不改分类）
- 优先级：阶段 **P0**；实施顺序按依赖链拓扑 + 解锁分 U + 综合分；**全表**按构建依赖补边后重算（见文末「依赖与优先级」）；「全量顺序」与「实现复杂度评估」的「侧栏」列同步站点左侧导航 P0 / P1 / P2
- 设计口径：[运行时语义设计](./2026-10-20-vamis-runtime-semantics-design.md)
- 视觉口径：[样式系统（Amis 水标 × shadcn）](./2026-10-21-vamis-style-system.md) — 渲染器走 token / Button·Input·Table·Card variants；不搬 `cxd-` 前缀，能力尽量像素级转写
- 覆盖数字（只比 type 名）：[同步状态](./2026-10-20-amis-sync-status.md)
- 文档侧栏：`../amis/examples/components/Components.tsx`（布局 / 功能 / 数据输入 / 数据展示 / 反馈 / 其他）
- 文档正文：`../amis/docs/zh-CN/components`
- 注册核对：`packages/vamis/src/register.ts` 与 `extras/*.ts` 的 `registerRenderer`
- 最近核对：2026-12-23（重型输入控件批后汇总 **73%**、≥80% **88**、≥50 **123**；已完成 17；测试 **2342**（2339 通过，3 条既有：spec-layout / input-table-highlight / i18n，本批新增 SDK 22 条）（其中 1 条既有 `spec-layout.test.ts` GLOBAL_SPECS 白名单缺根目录评估 spec；长尾批 1 新增 core 16 / SDK 12 全过）、`typecheck` **0**；`tabs` 100%（swipeable / chrome 耳朵 SVG / 单项 unmountOnExit / reload / onSelect 字符串双站核验，见 [Tabs 验证规格](./component/layout/2026-12-23-tabs-dual-site-verify.md)）；D7 RendererApi 注入与 editor / diff-editor / collapse 组件动作已接（见 [D7 验证规格](./2026-12-23-renderer-api-d7-verify.md)）；`page` 100%，对照桌面 / 移动 **20/20**（P0 0）；`checkboxes` **70%**；`mapping` / `link` / `service` 100%；Form **95%**；FormItem **95%**；Static 100%，对照桌面 / 移动 **6/6**（P0 0）；InputNumber 桌面 / 移动 **11/12**（P0 0）；Panel 桌面 / 移动 **8/8**（P0 0）；InputTree 桌面 / 移动 **26/31**、TreeSelect **14/16**、Options **38/39**、Select **26/31**、Transfer **17/20**、Picker 桌面 / 移动 **8/9**、Spinner **7/7**；Alert **5/5**；Dialog **22/23**、CRUD 桌面 **72/93** / 移动 **72/93**、Form 桌面 / 移动 **43/62**、Json **8/9**、InputPassword **2/2**、InputText **24/24**、Textarea / InputImage **各 8/8 / 15/15**，均 P0 0；flex 桌面 / 移动 **35/35**、grid 桌面 / 移动 **56/56**、grid-2d 桌面 / 移动 **5/5**、hbox 桌面 / 移动 **6/6**、wrapper 桌面 / 移动 **5/5**、switch-container 桌面 / 移动 **3/3**、button-toolbar 桌面 / 移动 **1/1**、button-group-select 桌面 / 移动 **6/10**（P0 0；4 条动作示例 Amis 未渲染）、input-array 桌面 / 移动 **2/2**、control 桌面 / 移动 **1/1**（均 P0 0）；nav **95%**（overflow / collapsed / searchable / draggable / itemActions / itemBadge / float / panel / URL active / disabledTip 双站核验；对照桌面 / 移动 **21/23**、P0 0，2 条 Amis 侧 `rendered:false` 探针噪声，见 [Nav 验证规格](./component/functional/2026-12-23-nav-dual-site-verify.md)）；Picker 余 1 条 `${selectedValue}` 对比器读数差；Combo 桌面 **23/32** / 移动 **23/32**、InputTable 桌面 / 移动 **8/48**、InputFile 桌面 / 移动 **10/10**、NestedSelect **12/16**、Table2 **64/73**、Breadcrumb **5/5**，均 P0 0）；长尾批 1 双站核：`collapse` 85%（mountOnEnter/unmountOnExit、0.2s 过渡、FieldSet 像素级；对照 12/12 桌面 / 移动）、`divider` 80%（窄屏 scaleY、线型 / 间距；对照 5/5）、`flex` 90%（整树 envOverwrite；对照 35/35）、`anchor-nav` 85%（滚动自动高亮 / sticky 布局；对照 4/4），见 [批 1 验证规格](./component/layout/2026-12-23-longtail-collapse-divider-verify.md)；2026-12-23 输入控件中段收口（t-mxukpfaa-5kphaq）：InputArray / ButtonGroupSelect / ChainedSelect / Checkboxes / FieldSet / InputKV·KVS / InputColor / ListSelect / InputText / InputFile / UUID / Control 13 行核销（均值 70→71、≥80 82→88），见 [输入控件中段验证规格](./component/form/2026-12-23-input-mid-todo-verify.md)）；2026-12-24 组合与穿梭输入批（t-mxukpw05-3pbcf6）：Radios 55→85、ChartRadios 35→80、InputRating 55→85、InputRange 50→88、InputTag 50→85、InputRepeat 40→80、InputSubForm 45→82、TransferPicker 45→75、TabsTransfer 40→80、TabsTransferPicker 35→70（展开明细与差异见正文行；重新汇总后全表约 **75%**、≥80% **96**、≥50 **128**，已完成仍 17；SDK 新增 combo-input-batch-ui 18 条；typecheck 0；真实双站 4 配置 35 场景 + 8 交互见 [验证规格](./component/form/2026-12-24-combo-input-batch-verify.md)）；2026-12-24 table2 72→**86%**（全表 ≥80 计数 +1，按上一批 96 基线为 **97**；≥50 **128** 与已完成数不变；证据见 [Table2 验证规格](./component/display/2026-12-24-table2-completion-verify.md)）；2026-12-24 chart 65→**88%**（t-mxukpw15-l5zite）：对照 Amis 6.13.0 `Chart.tsx` 与文档 21 示例补齐 `mapURL`/`mapName`、`dataFilter`、`initFetch`、`init`/`mouseover`/`legendselectchanged`/`finished`、config 数据映射/trackExpression/function 字符串、`reload`/`setValue` 本地数据域与 ECharts dispatchAction、cxd chartTheme/深色默认/themeCss/wrapperCustomStyle、ResizeObserver；core 5 + SDK UI 9 条新增回归、typecheck 0；桌面浅/深 21 例、375 浅 21 例 + 深 6 例双站实测（除 `loadBaiduMap` 外画布 19/19 像素一致，交互 init/finished/legendselectchanged/reload/setValue 实测见 [Chart 验证规格](./component/display/2026-12-24-chart-dual-site-verify.md)）；未接 loadBaiduMap 与 echarts 扩展包。
- 最近核对（本批 2026-12-29，`dev`）：`location-picker` 40→**80%**：真实接入百度地图 JS API v3（打开弹层时按 `ak` 动态加载，单例/失败可重试），地图点击 `BMap.Geocoder` 逆地理当前位置+周边 POI、`BMap.Autocomplete` 250ms 联想 + `BMap.LocalSearch` 选中、结果列表勾选，`coordinatesType` bd09/gcj02 经 `BMap.Convertor` 双向转换；`autoSelectCurrentLoc` / `onlySelectCurrentLoc`（隐藏搜索、禁点图、仅当前结果）/ `hideViewControl` / `showGeoLoc`；`staticSchema.embed` 内嵌静态地图（`showAddress` / `showGeoLoc` / `mapStyle`），非百度厂商提示「`{{vendor}}` 地图控件不支持」（对齐 Amis 6.13 仅 baidu 分支）；桌面 `VamisOverlay` Teleport 弹层（宽跟输入框、4px 间距、搜索 42/地图 200/联想 24/结果项、738×242 对齐 Amis）与移动 `VamisPopUp` 460（搜索 37、草稿确认/取消/遮罩）；`change` 地图/搜索/清除/移动确认 payload 含 vendor、preventDefault 阻写，`clear/reset/setValue`（对象值）/`setData` 直写；修复内置 setValue 对象值拆字段经 setData 写入。契约 41→46（新增 vendor/ak/coordinatesType/autoSelectCurrentLoc/hideViewControl、移除对应 NON_PROPERTY）、locale 118+runtime 4、编辑器 Map 配置面板同步；新增 SDK `location-picker-map-ui.test.ts` 8 条，相关 SDK 33 条 + 编辑器 B-Opt2 16 条通过；compare 探针补 location-picker FormItem 外壳/表单值读取。桌面 7 示例双站逐章一致（ex0 地图 738×242/联想 10/选点 4 结果、ex1 静态内嵌、ex2 gaode 738×50、ex3 change toast JSON、ex4 clear、ex5 地图改值后 reset、ex6 setValue 对象）、深色/375 移动（弹层 375×460、地图 200、选点确认均 `北京市东城区`、无溢出）核对；`pnpm sdk:build` 后 `pnpm compare --page location-picker` 桌面/移动均 **7/7**；≥80 **150→151**、数据输入 ≥80 **70→71**、均值 **86.5%→86.8%**；见 [完成验证规格](./component/form/2026-12-29-location-picker-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`json-schema-editor` 55→**80%**：实现 `enableAdvancedSetting` + `advancedSettings` 高级设置弹窗（新增 `SchemaEditorAdvancedDialog`：500px Modal、字段名*/是否必填/名称/描述/默认值 + SchemaRenderer 自定义字段、隔离 quick draft、确认写回/空值删除）、`mini` 紧凑模式（行信息+类型、全宽添加 300/216×30、添加/编辑详情弹窗含字段类型 Select、重复/空键校验、子项不展开）、`placeholder` key/title/description/default/empty 合并（显式空串保留）；类型变更修复子成员默认可改、definitions 预设类型（$ref+合并）、disabledTypes 过滤与根类型切换数组；契约 40→44（+mini/enableAdvancedSetting/advancedSettings/placeholder）、locale 110、编辑器面板/测试同步。桌面 6 示例双站（ex0 必填 id 提交、ex1 根切数组提交、ex2 选项含用户并选用户 6 行、ex3 高级弹窗 maxLength 回填 10、ex4 mini 添加 fieldB/字段B、ex5 自定义占位与空默认占位）、深色/375 移动 0 error；新增 SDK `json-schema-editor-enhancements-ui.test.ts` 3 条；SDK compare 桌面/移动 **6/6**；≥80 **149→150**、数据输入 ≥80 **69→70**、均值 **86.4%→86.5%**；见 [完成验证规格](./component/form/2026-12-29-json-schema-editor-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`json-schema` 60→**80%**：`schema` 远程 URL 经 `requestApi` 加载 + JSON 字符串/表达式解析；新增 `formula` 契约属性与 `JsonSchemaFormulaField`（隔离 quick draft 承载 InputFormula input-group，复用 FormulaEditor 1100×604、变量/函数/运行，数字字段 type=number/请输入数字并写 number，移动嵌套 FormItem padding 清零）；键编辑对齐提示式输入（失焦标题/聚焦字段名/本地下拉建议）与 additionalProperties:false 筛选 Select；递归非法键校验上下文 + `validateControl()` 返回 `JSONSchema.key_invalid`；删除 32×32/添加 22/建议浮层/错误边框样式对齐。桌面 4 示例提交值双站一致（基本 `{id:12,name:"Vamis",description:"描述值"}` + extra/删除、复杂 date `{2024,2025,2026}` + tag 2→3、公式 `{id:5,name:"hello"}` + 3 picker/弹窗 1100×604、远程 3 成员），深色/375 移动核对；新增 SDK `json-schema-enhancements-ui.test.ts` 4 条、编辑器 B-Builder 测试计数/面板同步；SDK compare 桌面/移动 **4/4**；≥80 **148→149**、数据输入 ≥80 **68→69**、均值 **86.3%→86.4%**；见 [完成验证规格](./component/form/2026-12-29-json-schema-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`input-signature` 65→**80%**：内嵌弹窗重做为 Amis Modal-full（1290×940、画布 1240×580、footer x1143/1223 y913 72×32、遮罩 0.7、弹内全屏 row-reverse+旋转工具栏 32×850/footer 隐藏/右侧取消确认）；`uploadApi`（form-data file signature.png、成功回写 value/url/data、失败空串+alert、预览 spinner）、全部按钮图标覆盖（默认 close/undo-normal/full-screen/fa-pen）、移动 UA <768 自动全屏、全屏确认 -90° 旋转导出、根透明/按钮 12px 内边距/14px 图标/40×32 几何对齐；新增 SDK `input-signature-enhancements-ui.test.ts` 5 条、编辑器面板补图标/uploadApi 字段；桌面 5 示例/深色/375 移动/移动 UA 双站或 SDK live 核对，SDK compare **5/5** 桌面与移动；SDK 全量 **282 文件 1767 测试**通过（含并行工作区新增）；≥80 **147→148**、数据输入 ≥80 **67→68**、均值 **86.2%→86.3%**；见 [完成验证规格](./component/form/2026-12-29-input-signature-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`diff-editor` 65→**80%**：补齐文档 8 示例双站逐章（disabledOn 开关禁用右侧输入拦截、YAML/JSON 数据域变量 diffValue/language 模板、clear/reset/focus/setValue 动作只改右侧、focus 状态）、深色与 375 移动并排布局核验；新增 `editor-diff-actions-ui.test.ts` 1 条（disabledOn 响应式 readOnly、`language` `${}` 变量 setModelLanguage、`diffValue` 模板更新 original model）；compare 探针补 `diff-editor` FormItem 外壳定位与 formData/schemaValue 读取，修复 4 个 action/禁用示例 rendered 误报。SDK 全量 **275 文件 1682 测试**通过（含并行工作区新增测试）、SDK compare `--page diff-editor` 桌面/移动均 **5/5**；≥80 **146→147**、数据输入 ≥80 **66→67**、均值 **86.1%→86.2%**；见 [完成验证规格](./component/form/2026-12-29-diff-editor-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`input-formula` 65→**80%**：重写为 Amis 同构三栏式编辑弹层（1100×604，左函数 190/中编辑 528/右变量 332，450 高），内置 `getFunctionsDoc` 全量分组（8 组折叠/搜索/自定义合并）+ 函数文档 hover 面板；补 `variableMode` list/tree/tabs 与搜索、`header`/`btnSize`/`icon`/`borderMode`/`variableClassName`/`functionClassName` 契约属性与词条、button 模式无 icon 对齐 Amis、运行/源码模式开关与上下文 JSON 运行面板、移动 `VamisPopUp` 580 三栏横向滚动工作区；core `isFormValueExpr` 解转义 `\${...}` 表单默认值使模板/混合示例初值一致；compare 探针补 input-formula shell 定位/编辑器值读取（含 Amis 懒加载降级解转义）。新增 `input-formula-enhancements-ui.test.ts` 4 条 + core form-item 1 条；更新既有 contract/heavy 测试选择器；桌面 7 示例双站逐章一致（弹层/三栏/函数/变量列表/树展开/tabs/插入确认值）、深色 0 error、375 移动 PopUp 几何与校验/取消确认一致；`pnpm sdk:build` 后 `pnpm compare --page input-formula` **7/7** 与 `--mobile` **7/7** 均 pass 0 fail 0 P0；SDK 全量 **272 文件 1670 测试**通过、typecheck 0、contract:plan:check 通过（属性 4849）。≥80 **145→146**、数据输入 ≥80 **65→66**、均值 **86.0%→86.1%**；见 [完成验证规格](./component/form/2026-12-29-input-formula-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`input-excel` 70→**80%**：修单文件 `parseImage` 值为 `{data, images}`（原只返回 data 丢图片），补真实图片 xlsx 的 data URI/裸 base64/allSheets 每 sheet images 回归；多文件 `maxLength` 截断/列表/删除、`plainText:false` 富文本/公式/超链接/错误值、`includeEmpty`、`autoFill` `${filename}` 与共享表单 `autoFill.api` 管线回归；多文件列表项盒模型对齐 Amis（高 29、fill-8、root 167/列表 66）；core `evalExpression` 补裸 `data.xxx` 表达式入口（`visibleOn: "data.excel"`，`${data.xxx}` 仍保持公式域语义）使文档 input-table 联动示例生效；compare 探针补 input-excel 外壳定位/值读取，重复 action 示例误报清零。新增 SDK `input-excel-enhancements-ui.test.ts` 4 条 + core formula 1 条；桌面 11 示例逐章上传/动作双站一致、注入场景 10 组值相等、深色 0 error、375 移动流程一致；`pnpm sdk:build` 后 `pnpm compare --page input-excel` **11/11** 与 `--mobile` **11/11** 均 pass 0 fail 0 P0；SDK 全量 271 文件 1666 测试通过、typecheck 0、contract:plan:check 通过。≥80 **144→145**、数据输入 ≥80 **64→65**、均值 **85.9%→86.0%**；见 [完成验证规格](./component/form/2026-12-29-input-excel-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`tabs-transfer-picker` 70→**80%**：独立薄包装 `TransferPicker tabs` 复用外层 source 预加载（变量/API、初始叶子标签、弹层不重复请求）、`maxTagCount`/`overflowTagPopover` 折叠浮层/标签关闭、桌面 `pickerSize: md` 弹层 800×544 与移动 `VamisPopUp` 400；meta 放行 `source`/`overflowTagPopover` 并更新 modalMode 说明；共享 CSS 修弹层标题左对齐与页签字号 14/间距/选中态对齐 Amis。新增 `tabs-transfer-picker-enhancements-ui.test.ts` 2 条；桌面 4 示例（基本 `md` 选诸葛亮结果 `诸葛亮(zhugeliang)`、clear/reset/setValue）双站逐章一致，深色 0 error；375 移动两站弹层 375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、页签 x22/69/132 y482 h31、按钮 52×32，选诸葛亮确认/切角色取消值一致；`pnpm sdk:build` 后 `pnpm compare --page tabs-transfer-picker` **4/4** 与 `--mobile` **4/4** 均 pass 0 fail 0 P0。≥80 **143→144**、数据输入 ≥80 **63→64**、均值 **85.9%**；见 [完成验证规格](./component/form/2026-12-29-tabs-transfer-picker-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`transfer-picker` 75→**80%**：补动态 `source` 预加载（变量/API、URL 插值 data 变更重拉；弹层 draftSchema 复用已加载 options 且 `source: undefined` 不重复请求）、结果标签关闭按钮（直接 commit + change）、`overflowTagPopover` 宽度/上限折叠浮层（标题/剩余标签/浮层与触发器删除，移动按上限换行）、桌面弹层 padding/header/body/footer/树行距/搜索/标题对齐 Amis 并移除固定 max-width 使 `pickerSize` 生效、移动 `env.mobileUI` 切 ResultBox 式无边框结果框（右箭头，无铅笔）+ `VamisPopUp` 400（默认 60 取消/确认顶栏、Transfer 纵向滚动铺开、草稿确认/取消/遮罩丢弃）；compare 探针补 transfer-picker/tabs-transfer-picker 外壳定位与值读取。新增 `transfer-picker-enhancements-ui.test.ts` 4 条；桌面 5 个文档示例（基本选诸葛亮、menuTpl/valueTpl 结果 `诸葛亮(zhugeliang)`、clear/reset/setValue）双站值一致，弹层 500×544 / custom 500×444 与 Amis 一致，深色 0 error；375 移动两站弹层 375×400 y412、内容 373×338、选择区 373×400、已选区 373×74、按钮 52×32，选诸葛亮确认/改选取消值一致；`pnpm sdk:build` 后 `pnpm compare --page transfer-picker` **5/5** 与 `--mobile` **5/5** 均 pass 0 fail 0 P0。≥80 **142→143**、数据输入 ≥80 **62→63**、均值 **85.8%**；见 [完成验证规格](./component/form/2026-12-29-transfer-picker-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`nested-select` 75→**80%**：桌面补 `maxTagCount` / `overflowTagPopover`（宽度测量 + 上限折叠，溢出 chip hover 显示标题与剩余标签、浮层/触发器可删除；移动端按 maxTagCount 换行展示），修 `onlyLeaf` 多选父节点点击无选中；新增移动 `NestedSelectCascader`（结果框 + VamisPopUp 340 + 取消/确认 + 260px Cascader 多列/占位列、单选/多选/onlyLeaf/withChildren/onlyChildren/cascade、初始选中路径展开、确认提交/取消与遮罩丢弃）；元数据补 maxTagCount/overflowTagPopover 属性，compare 探针补 nested-select 外壳定位/值读取。新增 `nested-select-mobile-maxtag-ui.test.ts` 6 条；桌面 16 个文档示例（基本/动态 source×2/onlyLeaf 单多选/cascade/withChildren/onlyChildren/隐藏路径/搜索/maxTagCount/change/clear/reset/reload/setValue）双站值一致，深色 0 error，375 移动基础流程两站一致（PopUp 375×340 y472、Cascader x1 y473 w373 h338、tabs 353×260、按钮 52×32、确认 b-2/取消保留）；`pnpm sdk:build` 后 `pnpm compare --page nestedselect` **16/16** 与 `--mobile` **16/16** 均 pass 0 fail 0 P0。≥80 **141→142**、数据输入 ≥80 **61→62**、均值 **85.8%**；见 [完成验证规格](./component/form/2026-12-29-nested-select-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`input-city` 70→**80%**：补移动端 `CityArea`（结果框、280px 底部 PopUp、三列 40px×5 滚轮、默认 110101、省级联默认市/区、确认写编码/对象、取消丢弃、allowCity/allowDistrict/allowStreet、extractValue:false 对象形态、change 事件阻止写域）；桌面 `itemClassName` 改为作用在选择器根节点并让弹层宽度对齐触发器（含 120px 下限）、新增搜索清空按钮、内置 `setValue` 经 `setData` 写入、FormItem 新增 `staticDisplay` 让静态展示输出省市区街道名称；抽 `city.ts` 共享解析/数据；compare 探针补 input-city 外壳定位与值读取。新增 `input-city-mobile-ui.test.ts` 7 条，既有 input-city/heavy-input 回归全过；`pnpm typecheck` 0；桌面 8 示例（基本/级别/extractValue/itemClassName/change toast/clear/reset/setValue）双站值一致，深色 0 error，375 移动默认打开→选广东省→确认 440101→改选取消保持原值两站一致（PopUp 280、滚轮 124.3×200、框 x17/y673/w341/h40 一致）；`pnpm sdk:build` 后 `pnpm compare --page input-city` **8/8** 与 `--mobile` **8/8** 均 pass 0 fail 0 P0。≥80 **140→141**、数据输入 ≥80 **60→61**、均值约 **85.8%**，见 [完成验证规格](./component/form/2026-12-29-input-city-completion-verify.md)。
- 最近核对（本批 2026-12-29，`dev`）：`condition-builder` 75→**80%**：补 `type: 'custom'` 字段自定义值组件（`field.value` 单值 `ConditionCustomValue` 经隔离 `provideQuickEditDraft` 渲染 SchemaNode + 操作符 `values` 多组件对象值 `{name: value}`；无 operators 隐藏操作符/值）、树形可选分组节点（带 type+name 的 `Folder A` 可选中 + 独立 caret 展开）、`formula.inputSettings` 类型化输入（text/number/boolean/select 单选多选/date/time/datetime + `min/max/step/precision/options/multiple/trueLabel/falseLabel/defaultValue`；`${...}` 表达式回退文本）；新增 `FormulaInput.True/False` 双语；新增 SDK `condition-builder-custom-formula-ui.test.ts` 6 条 + modes 树形分组 1 条，既有 condition 回归 36 条全过，`pnpm typecheck` 0；桌面 21 个文档示例/交互双站逐章（`report.json`/`amis-extra.json` 0 pageerror，custom 8/9、tree、chained、simple、非内嵌、formula、showIf、source 全过），深色 + 375 移动注入组合 Schema 核对；`pnpm sdk:build` 后 `pnpm compare --page condition-builder` **21/21** 与 `--mobile` **21/21** 均 pass 0 fail 0 P0（自动报告更新为移动 21/21），见 [完成验证规格](./component/form/2026-12-29-condition-builder-completion-verify.md)。≥80 **139→140**、数据输入 ≥80 **59→60**、均值 **85.7%** 不变。
- 最近核对（本批 2026-12-29，`dev`）：`matrix-checkboxes` 70→**80%**：表格 CSS 对齐 Amis Table（collapse separate、th/td 11px 纵 padding 与首末列 12/16 边距、checkbox 24×21 + `margin 5.5px 8px 0 0`、表头 nowrap + 白色右分隔 + 上圆角）；`source` 按插值 URL 变化重拉、序号防竞态、`value` 合并新 rows/columns 附加属性；单选 radio 点击已选不再反选；新增 `setData` 使文档 `setValue` 动作示例生效。桌面浅色 12 个文档示例/动作双站核对逐项一致（clear/reset/setValue/change，th 44 / 全选 49.5 / td 49.5），深色与 375 移动完成截图/度量（0 pageerror）；新增 SDK `matrix-checkboxes-ui.test.ts` 3 条，既有 contract runtime/heavy-input 25 条全过，`pnpm typecheck` 0；余全局深色 token、移动宿主 Page padding/移动字阶、json 紧凑排版、reset 与 Amis 文档示例差异（Vamis 按文档回到初始值）、Spinner 遮罩与 `themeCss` 管道，见 [验证规格](./component/form/2026-12-29-matrix-checkboxes-dual-site-verify.md)。全表均值 85.6→**85.7%**、≥80 **138→139**、数据输入 ≥80 **58→59**。
- 最近核对（本批 2026-12-29，`dev`）：`input-verification-code` 75→**80%**：文档 `finish`/`change` 示例无 `name` 时补组件内部 `innerValue` 状态（逐格输入保留、focus 自动前进、事件 toast 正常；`clear`/`reset`/`setValue` 同步支持无 name）；禁用格底色在 `styles.css` 无层规则对齐 `--control-disabled-bg`。文档全部章节（基本 / 密码 / 自定义分隔符 / 状态 / 属性表 / finish・change 事件）桌面浅 / 深与 375 移动双站核过（格数/类型/值/分隔符/交互 0 pageerror；余全局文字色、禁用色、深色 Input 皮肤与移动字阶差），见 [验证规格](./component/form/2026-12-29-input-verification-code-completion-verify.md)。SDK 新增 3 条回归、既有 contract runtime/heavy-input 26 条全过，`pnpm typecheck` 0；≥80 **138**、数据输入 ≥80 57→58。
- 最近核对（本批 2026-12-29，`dev`）：`condition-builder` 60→**75%**：远程 fields `source`（API/纯变量/loading/URL 插值重拉）、字段级 `select.source` 动态选项、`builderMode: simple` + `showANDOR`、`selectMode: list/tree/chained`、非内嵌 Modal（`embed:false` / `title` / `pickerIcon` / 草稿确认取消 / 清空）、`showIf` / `formulaForIf`（写 `rule.if` 并保留）、`uniqueFields`（core `conditionUsedFields` + 选项禁用）；core 新增 1 条 / SDK 新增 9 条回归，既有折叠/i18n/重型输入 29 条全过，`pnpm typecheck` 0；双站实测 11 场景（source / tree / chained / chained source / simple+showANDOR / 非内嵌 / showIf / 动态选项）0 pageerror，证据见 [验证规格](./component/form/2026-12-29-condition-builder-source-modes-verify.md)。全表均值 85.5→**85.6%**、数据输入 84→**85%**、≥80 **137** / ≥50 **150** / 已完成 **17** 不变；未接 `type: custom` 自定义值组件与 `formula.inputSettings`，不标 80%。
- 最近核对（本批 2026-12-24，`t-mxukpw1j-ncdx0x`）：数据展示高覆盖余项 9 行核销 —— List 90→**95%**、Image 90→**95%**、Images 58→**85%**、Calendar 88→**95%**、Json 50→**80%**、Progress 85→**95%**、TableView 65→**80%**、Icon 90→**96%**、Status 80→**95%**；按同一主表口径均值 **76.5→77.4%**、≥80 **96→99**、≥50 **125** 不变、已完成 **17** 不变；`typecheck` 0，core 新增 10 / SDK 新增 13 / editor 新增 2 条回归；双站桌面浅/深 9 页 55+ 例 metrics + 截图、375 移动 iframe 代表例、注入交互 6 组（Calendar 点选/setValue、Progress 4 向 gapPosition、Icon registerIcon/iconfont/iconContent、Json mutable、CRUD 图集、Images full 拖动）实测，差异与 Amis 源码依据见 [验证规格](./component/display/2026-12-24-display-highcoverage-verify.md)。

- 最近核对（本批 2026-12-24，`t-mxukpw1z-dae8m0`）：数据展示低覆盖 18 行收口 —— Carousel 45→**88%**、Video 45→**80%**、Color 50→**92%**、Shape 40→**95%**、Slider 45→**90%**、Sparkline 45→**92%**、Date 60→**90%**、Number 60→**95%**、Property 50→**95%**、Steps 55→**88%**、Timeline 50→**88%**、GridNav 50→**90%**、Iframe 55→**90%**、Log 25→**85%**、Markdown 45→**88%**、SearchBox 50→**88%**、QRCode 45→**90%**、Barcode 45→**88%**；全表均值 77.4→约 **82.3%**、≥80 99→**117**、≥50 125→**134**、已完成仍 17；`typecheck` 0；新增 core 11 条（展示 10 + API mockResponse 1）+ SDK UI 21 条回归，SDK 918 pass / 2 既有、core 1321 pass / 1 既有 spec-layout、formula 185、editor 25；双站实测（桌面浅色 123 例×2、深色 123 例×2、375px 移动 iframe 33 例×2）与差异/Amis 源码依据见 [验证规格](./component/display/2026-12-24-display-lowcoverage-verify.md)。
- 最近核对（本批 2026-12-24，`t-mxukpw2k-g2un9h`）：反馈与其他余项 6 行收口 —— Alert 70→**80%**、Audio 50→**80%**、Tasks 45→**80%**、Wizard 50→**80%**、WebComponent 35→**80%**、Amis 内嵌 40→**80%**；全表均值约 82.3→**83.5%**、≥80 117→**123**、≥50 134→**136**、已完成仍 **17**；`typecheck` 0，新增 core / SDK 回归，双站核（桌面 / 375 × 浅 / 深）证据与差异见 [验证规格](./component/other/2026-12-24-feedback-misc-verify.md)。
- 最近核对（本批 2026-12-24，`t-mxukqn01-7amdeh`）：`group` 75→**85%**（全表均值约 83.5→**83.6%**、≥80 123→**124**、≥50 **136**、已完成 **17** 不变）；对照 Amis 6.13.0 `Group.tsx` / `_group.scss` / `_properties.scss` / 文档补齐 `gap` xs/sm/normal 三档（10 / 16 / 16px gutter，vertical 不输出，<768 不生效）与 `label` FormItemWrap 包装（label:false / '' 也保留包装；模板、normal/horizontal/inline/row、static 子项静态）；<768 修正 `columnRatio` 不再压窄列盒，并补移动端列 / no-label value / label 包装子项 padding 规则；新增 core 2 + SDK UI 7 条回归，`pnpm typecheck` 0，文档 5 例语义一致 + 新增「间距」活示例，真实双站桌面 / 375 × 浅 / 深 6 场景截图与计算样式；差异与 Amis 源码依据见 [Group 验证规格](./component/form/2026-12-24-group-gap-label-verify.md)。
- 最近核对（本批 2026-12-24，`t-mxukqn0g-b5ka1t`）：`editor` 85% 保持（`editorDidMount` 补齐：Amis `Editor.tsx:255-275` 函数值 / 字符串 `(editor, monaco)`，返回函数清理；Vamis 函数值直通、字符串函数体仅 `env.trusted: true` 编译（否则跳过并 `env.onDiagnostic`），卸载 / 重建先于 Monaco dispose 清理一次，回调异常隔离诊断）；`diff-editor` schema 层按 Amis 6.13.0 `DiffEditor.tsx:228-240` 不声明 / 不透传（非缺口），共享 `mountDiffEditor` 支持低层回调；core 4 / SDK 11 条新增回归，`pnpm typecheck` 0，双站桌面 / 375 × 浅 / 深实测与差异见 [验证规格](./component/form/2026-12-24-editor-did-mount-verify.md)。
- 最近核对（本批 2026-12-24，`t-mxukqn2y-ca1d19`）：`custom` 15→**90%**（对齐 Amis 6.13.0 `Custom.tsx` + 文档：`html` / `inline` / `wrapperComponent` / 根 `id` / `className` / `style`、`onMount(dom,value,onChange,props)` / `onUpdate(dom,data,prevData,props)` / `onUnmount(props)`、表单 `name` / `value` / `onChange`、`props.onAction` / `env.notify`；字符串函数体仅 `env.trusted: true`，错误诊断隔离；`wrap: false` 去掉 `.vamis-node` 外层）。core 8 + SDK 5 条新增回归；双站桌面 / 375 × 浅 / 深截图、盒模型与计算样式见 [验证规格](./component/functional/2026-12-24-custom-dual-site-verify.md)。余 `props.render` / `renderChild` 等 Amis React 内部接口（非文档契约）。
## 怎么读

1. **一行一个侧栏条目**，不是一行一个内部别名。`button` 是 `action` 的别名，仍单列，因为文档有独立页。
2. **已注册 ≠ 语义完成**。进度看的是是否满足「实现标准」：组件能力与文档均对标或超越 amis 对等内容，不是 `registerRenderer` 有没有调用。
3. **状态**
   - `未开始`：未注册，且没有等价能力（属性级能力也算）。
   - `进行中`：已注册或有部分能力，但未达到「实现标准」：占位 / 精简 / 缺 amis 已有能力或文档章节 / 被 P0 kernel（D1–D8）挡住。
   - `已完成`：满足「实现标准」：组件与文档均对标或超越 amis 对等内容。当前 **17 项**（`container` / `hidden` / `toast` / `dialog` / `spinner` / `select` / `tree-select` / `input-tree` / `transfer` / `input-number` / `static` / `mapping` / `link` / `service` / `page` / `action` / `tabs`）。
4. **进度**是渲染器深度，不是 type 覆盖率（覆盖率 100.0%（189/189）见同步状态）。档位：
   | 进度 | 含义 |
   |------|------|
   | 0% | 未开始 |
   | 10–15% | 占位（明确未接入、html 直通、空壳） |
   | 20–35% | 精简（能绑值渲染，缺真实能力：Monaco / 地图 / 城市库 / Excel 解析 / 实时日志等） |
   | 40–70% | 主路径可交互，缺文档高级项、对照未齐、或未逐章节两站核完 |
   | 80–90% | 接近实现标准：**必须**双站逐章节核过，剩余只是可数的差异 / 增强。禁止用「文档主路径已对齐 + 缺 themeCss」进这档 |
   | 100% | 满足实现标准（组件 + 文档对标或超越 amis） |
5. 本清单不另起分类。侧栏未收录但 `docs/zh-CN` 有独立页的，在对应类末尾用脚注标出。
6. **文档地址**：`vamis 文档` 是相对 `http://localhost:5173` 的路径，`amis 文档` 是相对 `http://localhost:8888` 的路径。例如 `table-view`：vamis `/components/table-view`（完整 `http://localhost:5173/components/table-view`），amis `/zh-CN/components/table-view`（完整 `http://localhost:8888/zh-CN/components/table-view`）。`—` 表示没有独立文档页。
7. **依赖与优先级**：全表按构建依赖进图（默认包裹 / 渲染器 import / 文档专章 / Amis 示例主路径），不是只改 Action。拓扑图只画主干；每个 type 看 [分 type 依赖图](./2026-10-20-vamis-component-deps.md) 的**开工前置闭包**（全部祖先，禁止只看直接依赖）；154 个 type 看文末「全量顺序」。拓扑约束下先比解锁分 U、再比综合分 S。chrome（`icon` / `badge` / `tooltip-wrapper` / `remark` / `spinner`）排在 FormItem / Action 前面。无人依赖叶子后置。完整顺序见文末「依赖与优先级」。
8. **深色浮层回归**：不往主表加列（155 行里大量占位没有浮层）。已推进过的项见下文「深色浮层回归」。对照不切 `.dark`、不探 hover，不能替代这份手核。

## 实现标准（强制，2026-10-28）

**总要求：vamis 每个组件及其文档，必须对标或超越 amis 同名组件的对等内容；只做到“能渲染”不算完成。**

### 对标范围

1. **组件能力**：amis 同名文档的「属性表 / 事件表 / 动作表 / 数据域 / API / 子节点或插槽 / 移动端行为」逐项有对应实现；不能只覆盖主路径示例。
2. **文档**：vamis 组件文档的章节必须覆盖 amis 对等文档（基本用法、属性、事件、动作、示例、注意事项、差异）；可以增补，不可删减。每个属性 / 事件 / 动作都要有说明。
3. **示例**：amis 文档主路径的每个场景至少有一份 vamis 活示例（可合并，但不能缺）；示例必须可运行。
4. **差异**：允许 vamis 新增字段 / 增强（超越）；但 amis 已有能力缺失时，必须逐条写入组件页「与 Amis 的差异」和 TODO 行「缺 …」。差异不得用“设计不同 / 非目标”掩盖。
5. **验证**：组件 / 示例改动按 `.cursor/rules/compare.mdc` 跑 `pnpm compare --page <type>`；文档改动至少通过 `pnpm docs:build` 或生成器校验；未验证不得标 100%。
6. **数据域名单**：type 在「具备数据域的组件」里（App / Page / Cards / Chart / CRUD / CRUD2 / Dialog / Drawer / List / Form / PaginationWrapper / Service / Wizard / Combo / InputArray / Table / Table2，以及 `card`）。接上独立 Scope 或行 / 浮层数据链后，当轮回写 [运行时语义 D1 实现表](./2026-10-20-vamis-runtime-semantics-design.md#d1-scope-table)，并按缺口重算概念页数据域 banner。

### 判定

- **对标**：amis 对等内容全部可用，且 vamis 文档覆盖对等章节。
- **超越**：在对标基础上增加 vamis 能力，且不破坏 amis 兼容；新增能力必须文档化。
- **未达标**：缺任一属性 / 事件 / 动作 / 文档章节 / 示例，或用增强替代缺失。

### 完成门槛（100% / 已完成）

- [ ] 属性表、事件表、动作表逐项核对，无 amis 已有能力缺失；
- [ ] 文档章节对标或更全，差异表已填写；
- [ ] 主路径活示例齐全；
- [ ] 对照 / 构建验证通过（纯文档任务至少生成器或构建通过）；
- [ ] 无该组件的回归。

以上缺一不得标 `100%` / `已完成`。已完成的项若复审不达标，必须降为 `进行中` 并写明缺口。

## 分类汇总

| 分类 | 已完成 / 总数 | 进行中 | 未开始 | 平均进度 | ≥50%（主路径可用） | ≥80%（接近标准） |
|------|---------------|--------|--------|----------|-------------------|------------------|
| 布局 | 3 / 15 | 12 | 0 | 87% | 15 | 15 |
| 功能 | 2 / 12 | 10 | 0 | 92% | 12 | 12 |
| 数据输入 | 7 / 72 | 65 | 0 | 87% | 71 | 71 |
| 数据展示 | 2 / 44 | 42 | 0 | 84% | 41 | 41 |
| 反馈 | 3 / 5 | 2 | 0 | 95% | 5 | 5 |
| 其他 | 0 / 7 | 7 | 0 | 84% | 7 | 7 |
| **合计** | **17 / 155** | **138** | **0** | **86.8%** | **151** | **151** |

侧栏已无未开始项。当前已完成 `container`、`hidden`、`toast`、`dialog`、`spinner`、`select`、`tree-select`、`input-tree`、`transfer`、`input-number`、`static`、`mapping`、`link`、`service`、`page`、`action`、`tabs`。2026-11-16 把「主路径 + 缺 themeCss」顶到 80%+ 的一批打回 40–70%（布局壳、包装器、对照大面积失败）。≥80 只留给双站核过、剩余缺口可数的项。

执行顺序见文末「依赖与优先级」：先解锁主干 #1–#10（`icon`、`badge`、`tpl`、`tooltip-wrapper`、`remark`、FormItem、`toast`、`action`…），`form` #27、`dialog` #43、`crud` #46、`page` #65，零被依赖从 #66 起，`app` #154 最后。`spinner` 已齐；继续补 badge / tooltip-wrapper / remark，避免把剩余选择器依赖当成已解锁。

## 深色浮层回归（已推进组件）

口径：Playground 切「深色」，打开该页 tooltip / 下拉 / PopOver / Dialog / Toast。过了对照 ≠ 已核。`themeCss` 余项不挡打勾。收工把「未核」改成「已核」并写日期。

> 2026-12-24 收口：剩余项逐项切深色手开浮层并双站 Amis 6.13.0 对标（桌面 / 375 × 浅 / 深），见 [验证规格](./component/other/2026-12-24-dark-overlay-regression-verify.md)。顺手修两处共享 token：breadcrumb 末项/下拉项误用浅色专用 `--image-hover-ink` → `--colors-neutral-text-2`、下拉项底 `--colors-neutral-text-11`（对齐 Amis `_breadcrumb.scss`，末项对比 1.11 → 15.0）；`:root --white` 被 `afc028cd` 误改成自引用 `var(--white)` → 恢复 `#ffffff`（浅色 `tooltip--dark` / mobile Toast / badge 字色；新增 `dark-overlay.test.ts` 6 条守卫）。唯一保留未核：`html` 文档活示例根 schema 缺 `type`，Vamis 落未知类型占位（Amis 渲染为 Page），待文档/根 schema 默认对齐后补核；渲染器同 `tpl` 已核。

范围：主表进度 **≥80%**（主路径对齐过），外加对照跑过、带浮层但不足 80% 的（`form` / `table2` / `card` / `cards` / `image` / Options）。占位 / 精简（&lt;50%）不进。

### 有独立浮层（优先）

| type | 浮层 | 深色 | 备注 |
|------|------|------|------|
| `select` | 下拉 + tag tooltip + `+N` 溢出 | 已核 | 2026-11-07。溢出走 `--select-menu-*`，tooltip 走 `--tooltip-*` |
| `tooltip-wrapper` | Tooltip | 已核 | 2026-11-16。基本配置 hover 浮层：升高面 / 文字 / 边框都走深色 token，Teleport 正常 |
| `remark` | Tooltip | 已核 2026-12-24 | 深色手开 110×39：底 `#0f151e` / 字 `#f7f8fa` / 边 `#334155`；双站桌面/375 浅深见 [验证规格](./component/other/2026-12-24-dark-overlay-regression-verify.md) |
| `action` / `button` | tooltip / disabledTip；confirm Dialog | 已核 2026-12-24 | tooltip 110×39；confirm 500×164、dialog 500×165 底 `#182230` / 边 `#334155`，遮罩 rgba(0,0,0,.7)；双站核 |
| `dropdown-button` | 下拉菜单 | 已核 2026-12-24 | 深色手开 160×106 底 `#182230` / 边 `#334155` / 圆角 2px，项 hover 暗底；双站核 |
| `input-text` | 选择器建议下拉 | 已核 2026-12-24 | 深色手开 `.vamis-text-control__popover`：选择器 826×42 / 自动补全 826×170，底 `#182230`；双站核 |
| `input-password` | 同 input-text | 已核 2026-12-24 | 默认 `revealPassword` 深色可点（字 `#f7f8fa`），切明文正常；双站核 |
| `input-date` / `input-datetime` / `calendar` | 日期 PopOver | 已核 2026-11-07 | `--cal-*` alias `--select-menu-*`，`.dark` 覆盖格子 hover / 非本月 |
| `dialog` | Modal | 已核 | 2026-11-20。盒模型、0.7 遮罩、Spinner overlay、拖拽与 375px 均分按钮已复核 |
| `drawer` | 抽屉 | 已核 2026-12-22 | 双站浅/深 × 桌面/375 实拍：遮罩 rgba(0,0,0,.6)、面板/header/body/footer/关闭钮盒模型、四向与多级递减均已核；差异表见验证规格 |
| `toast` | 轻提示 | 已核 2026-12-24 | 深色手开 400×34 底 `#182230` / 字 `#f7f8fa`；四类型与 Schema 节点（400×62）均暗底；双站核 |
| `popOver` | 字段弹出 | 已核 | 2026-11-10。浅 320 白底 / 深 `--popover-layer-bg: #182230`，表格列 `center` 盖整格 td，`--z-popover` 1400 |
| `breadcrumb` | 文档记缺 tooltip 浮层 | 已核 2026-12-24 | 深色下拉 70×81 底 `#182230`；修复末项/下拉项误用 `--image-hover-ink` → `--colors-neutral-text-2`（对比 1.11 → 15.0），项底 `--colors-neutral-text-11`；双站核 |
| `page` | remark / spinner overlay | 已核 2026-12-24 | spinner overlay 876×200 rgba(255,255,255,.1) 与 Amis 一致；Page remark 复用 Remark（同 remark 行） |
| `form` / FormItem / Options | labelRemark；Options 下拉 | 已核 2026-12-24 | labelRemark tooltip 110×39 底 `#0f151e`；select popover 826×106 底 `#182230`；双站核 |
| `table2` | 表头/筛选等浮层 | 已核 2026-12-24 | 表头 remark tooltip 82×39；列 popOver 320×47 底 `#182230`；quickEdit select 弹层暗底；双站核 |
| `card` / `cards` | 卡片操作/弹出 | 已核 2026-12-24 | 卡片操作 / 按钮卡片 dialog 500×165 底 `#182230`；cards quickEdit popover 底 `#182230`（Amis 无同页 quickEdit 示例） |
| `image` | 预览 | 已核 | 2026-11-10。放大层永远黑底白字，不跟 `.dark` 换肤 |
| `alert` | 关闭事件 | 已核 | `close` 事件 + `preventDefault`（2026-12-24） |
| `spinner` | overlay | 已核 | 2026-11-21。桌面 / 移动、深色和 375px 已核 |
| `badge` | 角标宿主 | 已核 2026-12-24 | 深色默认皮随共享 Badge token，无白底；双站核 |
| `avatar` | badge | 已核 2026-12-24 | 深色默认皮 + 角标无白底；白字 on `#d1d5db` 与 Amis dark 一致（Amis 无角标活示例） |
| `nav` | overflow / itemBadge | 已核 | 2026-12-23：popup / swipe / 项收纳、collapsed、searchable、draggable、itemActions / itemBadge、float / panel、URL active、disabledTip，桌面 / 375px × 浅 / 深双站实测，差异见 [Nav 验证规格](./component/functional/2026-12-23-nav-dual-site-verify.md) |
| `wizard` | 步骤里的 form/dialog | 已核 2026-12-24 | 深色步骤表单（Panel `#182230`）正常；dialog 为共享 Dialog（已核），Amis wizard 文档无 dialog 示例 |
| `picker` | 弹层多选 | 默认弹框 / drawer / 宽度折叠 / 树表已核 | 99%，trigger 满宽、按真实宽度折叠、完整已选对象跨页保留、默认 CRUD list、modalMode、overflowConfig 全部主字段、已选栏、staticItemClick、strictMode、table/list/cards 桥接与 table `children` 行树已对齐；树表 375 / 深色已核 |
| `input-number` | 单位下拉 | 已核 | 2026-11-26。桌面 Overlay / 375px PopUp、深色菜单与单位按钮均核过；复用 `--select-menu-*` |

### 已推进、无独立浮层（切深色看默认皮）

| type | 进度 | 深色 | 备注 |
|------|------|------|------|
| `container` | 100% | 已核 2026-12-24 | 深色默认皮无白盒；双站核 |
| `icon` `tpl` `html` | 96% / 92–94% | icon / tpl 已核 2026-12-24；html 未核 | 深色默认皮 icon / tpl 无白盒（双站核）；**html 文档活示例根 schema 缺 `type`，Vamis 文档容器渲染「未知类型」占位**（Amis 同例能渲染为 Page）→ 待文档 / 根 schema 默认对齐后补手核（渲染器是 tpl 别名） |
| `checkbox` | 90% | 已核 | 2026-11-07。无独立浮层；浅+深默认皮（16 盒 / 按钮模式 / 禁用灰底） |
| `switch` | 93% | 已核 | 2026-11-26。无独立浮层；浅 `#d4d6d9` / 深 `#84878c`，滑块 16 白 / 深 `#f7f8fa`，选中走 `--primary`；原生 checkbox 键盘焦点把共享 focus ring 画在 44×20 轨道，375px 已核；`change` 示例的 toast 属全局 |
| `hidden` | 100% | 无需核 | 2026-11-12。`wrap: false` 不落 DOM，无可视默认皮与浮层 |
| `input-image` | 92% | 已核 | 2026-12-03。cropperjs 1.x 裁剪与 `fixedSize` 占位宽度已接；余 `themeCss` |
| `textarea` | 92% | 已核 | 2026-11-26。桌面 counter / readOnly / clear / reset 焦点、375px 无边框 16/24 与深色已核；无独立浮层 |
| `editor` `code` `diff-editor` | 85% / 92% / 65% | editor / diff-editor 已核 2026-12-24；code 已核 2026-12-24 | Monaco 有自己的 vs-dark（深色 `#1e1e1e`）；editor / diff-editor 双站桌面 / 375 × 浅 / 深截图、盒模型与计算样式见 [editorDidMount 验证规格](./component/form/2026-12-24-editor-did-mount-verify.md)；深色壳差按全局 token、Amis DiffEditor 默认 `editorTheme: 'vs'` 源码依据记录；Amis `code` 用 Prism `<code>`（Vamis 用只读 Monaco，见 code 文档既有差异） |
| `collapse` / `tabs` / `portlet` | 85% / 100% / 85% | collapse / tabs / portlet 均已核（2026-12-23） | 2026-11-13 / 2026-12-23。`showTip` 深色 tooltip 底 `#182230` / 字 `#f7f8fa`，不写死白盒。tabs / collapse / portlet 双站实测见验证规格 |
| `panel` `wrapper` `flex` `grid` `grid-2d` `hbox` | panel / flex / grid / grid-2d / hbox / wrapper 80% | panel 已核 2026-12-22；flex / grid / grid-2d / hbox / wrapper 已核 2026-12-07 | panel 色档走 `--primary` 等 token，深色标题栏跟品牌色，深浅色差走全局 token；hbox / wrapper 无自有配色 |
| `divider` `pagination` `pagination-wrapper` `switch-container` | 80% / 98% / 80% / 80% | pagination / switch-container 已核；divider / pagination-wrapper 已核 2026-12-23 | switch-container `themeCss` / `wrapperCustomStyle` 已接共享管道（2026-12-20） |
| `button-group` | 92% | 已核 | 邻钮 1px 负缝打在 `.vamis-node`，hover 抬 wrapper；无独立浮层 |
| `table-view` | 80% | 已核 2026-12-24 | 深色默认皮无白盒；示例行白底来自 schema 的 `background: #F7F7F7`（Amis 同） |
| `app` `anchor-nav` `service` | 55% / 85% / 100% | service 已核 2026-12-20；anchor-nav 已核 2026-12-23；app 已核 2026-12-24 | `service` `dataProvider` / `ws` / jsonp / `js:` 已接；深色 Page heading / 面板 fill-11，不是白盒；app 深色活示例无白盒（Amis app 文档无活示例，不双站）。 |
| `audio` | 80% | 已核 2026-12-24 | 皮肤 / 直播流 / 交互双站核，见验证规格 |

---

## 布局（3/15，均 87%）

侧栏 14 项 + 文档有页但未进侧栏的 `switch-container`。

| type | 文档 | vamis 文档 | amis 文档 | 状态 | 进度 | 原因 | P |
|------|------|------|------|------|------|------|------|
| `page` | Page 页面 | `/components/page` | `/zh-CN/components/page` | 已完成 | 100% | 主路径对齐：独立 Scope（子域写值不反冒泡）、URL 查询种子、initApi overlay（GET 不把数据域拼进 query）、根级 `ajax` Action 请求期间同一 Page overlay（feedback 打开前撤罩）、`silentPolling` 只隐藏轮询遮罩（首次/手动 reload 仍显示）、reload/setValue、完整事件对象；无标题时 toolbar 吃满上级；根/header/aside 用 div 组装。移动端 `pullRefresh` 已接：仅 `mobileUI` 且 `disabled` 非真时包 PullRefresh；28px 阈值/两段 ease/方向锁；`contentText` 文案与 `loading`/`loadingDuration`/`successDuration`/Spinner；释放先派 `pullRefresh` 事件（可 preventDefault）再 `reload()`；桌面与默认禁用不渲染包裹层。2026-12-22 双站（375px / 桌面 × 浅 / 深）注入 32 次、行为与位移一致，差异见验证规格 | P0 |
| `container` | Container 容器 | `/components/container` | `/zh-CN/components/container` | 已完成 | 100% | 主路径对齐：`wrapperBody` 默认包一层（flex 也包，同级子项换行）、`style` / `wrapperComponent` / `bodyClassName`、click/mouseenter/mouseleave。沿用父 Scope。`themeCss` / `wrapperCustomStyle` 经共享 CustomStyle 管道接入（2026-12-20）。`draggable` 非运行时主路径 | P0 |
| `collapse` / `collapse-group` | Collapse 折叠器 | `/components/collapse` | `/zh-CN/components/collapse` | 进行中 | 85% | 逐章节双站核过（2026-12-23，桌面 / 375 × 浅 / 深）：`activeKey` / 手风琴 / 禁用 / `showArrow` / 自定义与右侧图标 / 嵌套 / `change`+`expand`/`collapse` 事件、D7 `expand`/`collapse` 动作、`mountOnEnter` / `unmountOnExit` 与 0.2s 高度过渡、`enableFieldSetStyle` 表达式与 Form 内 FieldSet 皮肤。cxd 盒子对齐：header 53 / 16px / fill-10、content 16 / 12px / 18 / fill-11、箭头 16×16 内 10×10、圆角 4（dark 2）、组首尾圆角、hover fill-9、disabled、移动端 `is-mobile` + `<=767px` hairline / margin-bottom 16。montOnEnter / unmountOnExit 为源码依据补齐（文档无示例）；余 `themeCss`（全局）与源码未文档化的 `size` / `headerPosition` / `collapseHeader`；全局深色色阶 / 0.5px 图标基线取整差异见 [验证规格](./component/layout/2026-12-23-longtail-collapse-divider-verify.md) | P0 |
| `divider` | Divider 分割线 | `/components/divider` | `/zh-CN/components/divider` | 进行中 | 80% | 逐章节双站核过（2026-12-23，桌面 / 375 × 浅 / 深）：`lineStyle` solid/dashed、`direction` horizontal/vertical、`title` SchemaNode / 模板、`titlePosition` left/center/right、`color`（含 linear-gradient）、`rotate`、margin 12/0、标题 16px 间距 / 14px / 400 / 行高 1、深色 token。窄屏 `@media (max-width:767px)` 根 `scaleY(0.5)` 已接（行内 rotate 覆盖同 Amis）。`themeCss` 已接共享 CustomStyle 管道（2026-12-20）不重复；余全局深色色阶；Vamis 额外垂直 / 颜色旋转活示例（Amis 文档无示例，源码属性表有）已登记 [验证规格](./component/layout/2026-12-23-longtail-collapse-divider-verify.md) | P0 |
| `flex` | Flex 布局 | `/components/flex` | `/zh-CN/components/flex` | 进行中 | 90% | 全部章节双站已核：默认 `center` / `stretch` / `center` / `row` 与 Amis defaultProps 一致，`justify` 六档、`alignItems` 三档、`direction` row/column、`mobile` 窄屏合并、`items` / `body` 与子节点样式；桌面 / 移动对照 **35/35**（P0 0）；深色 / 浅色 / 375 已核。整树 `envOverwrite` 已接共享内核 `applySchemaEnv`（根 `VamisRoot` + Service schemaApi + App api；任意节点 `mobile` / `locale` 覆盖，locale 优先，视口 `<=768px` 判定；Vamis 根监听 media change 实时重算）；`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20）。余全局深色 / 移动字号色阶与文档壳宽差，见 [验证规格](./component/layout/2026-12-23-longtail-collapse-divider-verify.md) | P0 |
| `grid` | Grid 水平分栏 | `/components/grid` | `/zh-CN/components/grid` | 进行中 | 80% | 全部章节双站已核：均分列、`md`/`xs`/`sm`/`lg` 1–12 与 `auto`、`gap` 六档（Amis 16px gutter 折半 padding + 负 margin）、`align` / `valign`、列 `valign`、`columnClassName` / `style`。列 `mode` / `horizontal` 已接：按列提供表单上下文，列内未写同名属性的表单项继承（新增 core / SDK 回归与活示例）。`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20；根 + 列，列 wrapper 类按 Amis 以列 themeCss 判定，默认栅格规则权重对齐后单类可覆盖 gap padding）。对照桌面 / 移动 **56/56**（P0 0）；深色 / 浅色已核 | P0 |
| `grid-2d` | Grid 2D 布局 | `/components/grid-2d` | `/zh-CN/components/grid-2d` | 进行中 | 80% | 全部章节双站已核：`x/y/w/h`、`cols`、列宽/行高（含 `height: auto`）、`gap` / `gapRow`（`rowGap` 别名）、`align` / `valign`、`visible` 过滤与 `body` 子 schema；文档重复章节 / 顺序 / 损坏示意图已修，基本用法补齐 4 格。对照桌面 / 移动 **5/5**（P0 0）；余 `themeCss` | P0 |
| `hbox` | HBox 布局 | `/components/hbox` | `/zh-CN/components/hbox` | 进行中 | 80% | 全部章节双站已核：列均分、`width` / `auto` / 数字、默认 `gap: xs` 六档（负 margin + 半 padding）、`align` / `valign`、`columnClassName` / `style`、ListItem 字段模式。列 `mode` / `horizontal` 与根 `subFormMode` / `subFormHorizontal` 已接：每列经共享 `ColumnFormScope` 覆盖表单上下文并回落外层 Form（新增 core / SDK 回归与活示例）。Amis HBox 源码无 `themeCss`；字符串列 Vamis 渲染文本为增强。对照桌面 / 移动 **6/6**（P0 0）；深色 / 浅色 / 375 已核 | P0 |
| `pagination` | Pagination 分页 | `/components/pagination` | `/zh-CN/components/pagination` | 进行中 | 98% | 主路径与双站已核：layout / mode / size / buttonType、total·perPage、省略号与跳页上限、change 的 setValue / reload 联动；mobileUI 使用箭头 + 输入，支持方向键 / 回车。perPage 复用 Vamis Select，盒模型 / 文字 / 色号已核；缺 `themeCss` | P0 |
| `pagination-wrapper` | PaginationWrapper 分页容器 | `/components/pagination-wrapper` | `/zh-CN/components/pagination-wrapper` | 进行中 | 80% | 逐章节双站核过（2026-12-23）：`inputName` / `outputName` 客户端切片、`perPage`（变化不重置 page）、`position` top/bottom/none、内嵌 pagination、`currentPage` / `lastPage` 下发；去掉旧的非 Amis `page` 夹取（Amis `PaginationStore.switchTo` 只写 page/perPage，数据缩短后 slice 可空），补 SDK UI 回归 3 条。`showPageInput` / `maxButtons` 按文档透传（Amis 6.13 源码未传，记差异）。`themeCss` 归全局；CRUD `loadDataOnce` 现状已确认：Vamis CRUD.vue 已实现一次性全量 `allItems`、前端过滤/排序/分页、`loadDataOnceFetchOnFilter` / 导出全量，非本组件缺口。余：Pagination 原语根盒高 24 vs Amis 33（下游原语既有差）与各站 mock `/api/mock2/crud/table` 条数差（Amis 57 / Vamis 1710），见 [验证规格](./component/layout/2026-12-23-longtail-batch2-verify.md) | P0 |
| `panel` | Panel 面板 | `/components/panel` | `/zh-CN/components/panel` | 进行中 | 80% | 全部章节双站已核（2026-12-22；[验证规格](component/layout/2026-12-22-panel-dual-site-verify.md)）：`title` / `header` / `body`（展开始终有 body 盒）/ `footer`（空数组也渲染）/ `actions`、`affixFooter`（truthy sticky）、`collapsible`、区域 `*ClassName` 替换默认皮肤类（`.vamis-panel-heading/body/footer`）、Amis 控制区类名、`subFormMode` / `subFormHorizontal`（独立 Panel 与 Form 内）、`Panel--default/primary/success/info/warning/danger`、`themeCss` / `wrapperCustomStyle`（根 + header/title/body/footer）。真实双站（桌面 / 375px × 浅 / 深）36 对比较、UNEXPLAINED 0；`pnpm compare --page panel` 桌面 / 移动 **8/8**（P0 0）。余可数差异：深色全局 token（`--primary` / 面 / 边线 / 字色）、375px 全局字号、Button 默认皮肤、宿主预览宽度与 Amis 文档 Play `affixFooter:false`、零宽边框 preflight 计算值，均见验证规格差异表 | P0 |
| `tabs` | Tabs 选项卡 | `/components/tabs` | `/zh-CN/components/tabs` | 已完成 | 100% | 文档主路径已对齐：`tabs[].body` / `tab`、`source`、`activeKey` / `defaultKey`、`disabled`、九种 `tabsMode`（`mode` 别名）、工具栏、图标、`showTip`、表单及独立数据域 `name`（已有值选中标签、切换写回）、增删改拖（Sortable 250ms，拖完按对象重绑选中）、折叠「更多」/`collapseBtnLabel`、默认按容器溢出（不用写字段）、地址栏 `#hash` 来回同步、sidebar 内侧竖线、`change` / `delete`、`changeActiveKey` / `deleteTab`。2026-12-23 补齐 `swipeable` 移动端手势切换（`env.mobileUI` 下触摸速度阈值 0.25）、chrome 两侧耳朵 SVG（8px 上圆角、hover/active 底色与内容区边框）、单项 `tabs[x].unmountOnExit` / `tabs[x].reload`（`reload` 布尔 > 单项 > 组件级；`mountOnEnter=false` 预挂）、`onSelect` 字符串（参数 `key` / `props`，仅 `env.trusted` 编译；点当前项也触发）；真实双站（桌面 / 375px × 浅 / 深）截图与计算样式实测，差异均附 Amis 源码依据，见 [验证规格](component/layout/2026-12-23-tabs-dual-site-verify.md)。line 切页下划线滑动（优化，非 Amis）。`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20；tab 的 panelControlClassName 同时挂链接与 pane，titleControlClassName 权重按 Vamis `> button` 结构适配） | P0 |
| `wrapper` | Wrapper 包裹容器 | `/components/wrapper` | `/zh-CN/components/wrapper` | 进行中 | 80% | 全部章节双站已核：`body`、默认 `size: md` 内边距、`xs`–`xl` / `none`（Amis CSS 有 `Wrapper--xl`，文档表只写到 `lg`）、`style` 对象与 `${style}`、`wrap: false` 扁平化、`disabled` 透传（SchemaRenderer 接受父级 disabled，嵌套 wrapper 递归生效）、`className` 宿主 / `innerClassName` 内层。根样式只留 Amis 的 `min-width` / `min-height`，去掉会改变 flex 宽度的 `width: 100%`。Amis Wrapper 源码无 `themeCss`。对照桌面 / 移动 **5/5**（P0 0）；深色 / 375 已核 | P0 |
| `portlet` | Portlet 门户栏目 | `/components/portlet` | `/zh-CN/components/portlet` | 进行中 | 85% | 逐章双站核过（2026-12-23，7 个主路径示例 × 桌面/375 × 浅/深）：按 Amis Portlet → Tabs 重写结构与皮肤，复用共享 Tabs CSS；补 `tabsMode`（line/card/radio/vertical/tiled，Amis 源码字段，SDK 测 5 模式）与 tab 图标（Font Awesome / URL / class / SVG、`iconPosition`，14×14 桌面 / 16×16 移动、间距 12px）；逐 tab `reload` 布尔 > `unmountOnExit` > 全局，SDK 测；`style` 落根（新增通用 `styleToComponent` 渲染器选项，`borderColor` 同 Amis）。工具栏按 Amis 6.13 实测紧邻 tabs（非右侧），按钮 4px 间距，181.28 vs 180.28 1px；desc 21 高、单 tab / hideHeader / `divider:false`（Vamis 隐藏底线、Amis 6.13 选择器失配仍显示，差异表）、`change` 可阻止。`scrollable`：Amis `Tabs.tsx:186` 仅废弃声明未消费，Vamis 同无额外语义；多 tab 自动溢出箭头未接。余：`themeCss` 全局、`className` 仍宿主、`activeKey:1` 文档示例 Amis 停在首项 vs Vamis 按源码选第二、深色 / 移动全局色阶字号；规格见 [批 3](./component/layout/2026-12-23-longtail-batch3-verify.md) | P0 |
| `switch-container` | switch-container 状态容器 | `/components/switch-container` | `/zh-CN/components/switch-container` | 进行中 | 80% | 文档章节与源码字段双站已核：`items[].body` / `visibleOn` 取首个命中、无命中不渲染、多命中取首个、`style`、宿主 click / mouseenter / mouseleave、`disabled` 透传（SchemaRenderer 父级入参传给当前状态 body）。新增 SDK 回归与「禁用内容」活示例。`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20）；`switchTo(index)` 是 Amis 内部 React 方法、无 `doAction`，不复制。对照桌面 / 移动 **3/3**（P0 0）；深色 / 375 已核。侧栏未收录，docs 有独立页 | P0 |

---

## 功能（2/12，均 92%）

| type | 文档 | vamis 文档 | amis 文档 | 状态 | 进度 | 原因 | P |
|------|------|------|------|------|------|------|------|
| `action` | Action 行为按钮 | `/components/action` | `/zh-CN/components/action` | 已完成 | 100% | 文档主路径已对齐：`actionType`、`level` / `primary`、`size`、`icon` / 空 label 正方形 `iconOnly`（默认 32×32，xs/sm/md/lg 跟档位，`level: link` 除外；`level: link` 无下划线、`--link-color`）、`confirmText` / `confirmTitle`（Amis `Alert.confirm` Modal：默认标题「系统消息」、无 X、Esc/点遮罩不关、确认 danger）、dialog / drawer / ajax（`redirect` / `feedback`）/ toast / copy（`copyFormat`）/ link / url（`blank`）/ email / download / saveAs、`countDown` / `hotKey`、Action 当容器（`tooltip` 走 `VamisOverlay` `--z-tooltip` 1600，不裁切）、`tooltip` / `disabledTip`（字符串或 TooltipObject：title/content/theme/arrow/delay/trigger/offset，不含 type/body/wrapperComponent/className/inline）/ `tooltipPlacement`、click / mouseenter / mouseleave 事件活示例、`loading` / `loadingOn`、`active` / `activeLevel`、`clear` / `clear-and-submit` / `reset-and-submit`。`secondary` 实心中灰白字、`dark` 实心炭灰、`light` 浅底深字；尺寸 xs/sm/md/lg = 22/30/32/38px（cxd）。主题/尺寸活示例并排。控制流 `switch` / `loop` / `parallel` 已接；按名字关祖先 Dialog / Drawer（`close: 'name1,name2'`，共享 `ScopedContext.close`，混合嵌套一并关）、`nextCondition` + CRUD 操作并下一个（`next` / `prev` 重开弹框、`type: submit` 先提交）、Action 触发 input-table 增行（`add` / `addItem`，同层 / Form footer / Dialog 浮层 / 行作用域 / `componentId` 跨层已回归）已补齐并双站实测，见验证规格 | P0 |
| `app` | App 多页应用 | `/components/app` | `/zh-CN/components/app` | 进行中 | 85% | 功能收口（2026-12-23）：`pages` 分组 / 相对 url / 无 url 生成 `/page-N`；`schemaApi` 单页远程（默认 post + `_replace=1`、envOverwrite/replaceText、loading/error）、`api` 拉 `data.pages`（替换树、失败保留本地、api 变化重拉）；hash 路由 `#/path` + pathname 兼容、hashchange/popstate、`:param` 匹配与 `${params.id}`、redirect（更新 hash / 外链 jumpTo / 12 跳防环）、rewrite（不改地址、按原路径高亮、目标缺失 404）；未知 hash → isDefaultPage 或页面不存在，无 hash 回退首页（文档兼容；多 App 预览隔离）；AppBcn 面包屑默认显示（30/30/12/padding 16/1px 与 Amis 注入同 schema 实测全等）及 `showBreadcrumb*`；icon IconMark、logo URL、四槽位；init/prevented、reload/setValue（scope 注册 + defineExpose）。新增 core 3 / SDK 7 条；Vamis 文档 4 配置实点 + hash 返回（desktop light/dark、mobile iframe），Amis 文档无 live schema → 运行时注入同 schema 对照（`verify-app.mjs`、`metrics/app-verify.json`、`shots/app-*.png`）。余：Amis Layout/AsideNav 整页深色 admin 壳与 Vamis 自定义 shadcn 卡片壳的像素差（已在差异表按 Amis Layout/AsideNav 源码记录，未克隆；85% 不标 100）、SVG logo、`keepPageHistory`（Amis 6.13 无字段）、深色 Amis 注入未跑、themeCss 全局；见 [批 3 §4](./component/layout/2026-12-23-longtail-batch3-verify.md) | P0 |
| `button` | Button 按钮 | `/components/button` | `/zh-CN/components/button` | 进行中 | 96% | `action` 别名，同一渲染器。文档主路径已对齐 `level` / `size` / `block`、`loading` / `loadingOn`、`tooltip` / `disabledTip` / `tooltipPlacement`。`secondary` / `dark` / `light` 与尺寸阶梯按 cxd 转写；空 label + icon 默认 32×32。复杂行为见 Action（随 Action 补齐 nextCondition / 关闭祖先浮层 / input-table 增行；button 页自身未逐章节复核，维持 96%） | P0 |
| `button-group` | ButtonGroup 按钮组 | `/components/button-group` | `/zh-CN/components/button-group` | 进行中 | 92% | `buttons` / `body`、`vertical`、`tiled`、`btnLevel`；相邻 `.vamis-node` 1px 负缝 + 首尾圆角；hover/focus 抬 wrapper 避免缺边。`btnActiveLevel` 归 ButtonGroupSelect。对照桌面 **4/4**、移动 **4/4**（P0 0） | P0 |
| `breadcrumb` | Breadcrumb 面包屑 | `/components/breadcrumb` | `/zh-CN/components/breadcrumb` | 进行中 | 85% | 逐章双站核过（2026-12-23，5 示例 × 4 配置）：`items`/`source`、分隔符/类、非末项 href `<a>`、末项 `<span>`、中间项 `labelMaxLength` + 真实 Tooltip（hover/focus、300ms、四向 `tooltipPosition`、`removeHTMLTag` 后截断，body padding 8/12，桌面 240×60 全等）、Font Awesome / URL/SVG 图标（14×14 桌面 / 16×16 移动、间距 2px）、dropdown 仅 caret 展开 / `<ul><li>` 菜单（宽 70×81、相对 item [0,22]、li 68×37/34、padding 8 10 8 12、浅色底/边/圆角/阴影全等；`dropdownClassName` / `dropdownItemClassName`、href 走 env.jumpTo）、`style` 落根（styleToComponent）。余：`className` 仍宿主、深色全局 token（菜单底/边、tooltip 深底）、移动全局字阶差（tooltip 16/24 vs 14/21）、移动 tooltip 翻转保持可见（Amis 顶部负坐标被裁）；见 [批 3](./component/layout/2026-12-23-longtail-batch3-verify.md) | P0 |
| `custom` | Custom 自定义组件 | `/components/custom` | `/zh-CN/components/custom` | 进行中 | 90% | 文档主路径已对齐 Amis 6.13.0 `Custom.tsx`：`html` / `inline` / `wrapperComponent` / 根 `id` / `className` / `style`（`wrap: false`，无 `.vamis-node` / `vamis-html` 额外 DOM/皮肤）、`onMount(dom,value,onChange,props)` / `onUpdate(dom,data,prevData,props)` / `onUnmount(props)`、表单 `name` / `value` / `onChange` 写值、`props.onAction` / `env.notify`、`onEvent` click / mouseenter / mouseleave。函数值直通；字符串函数体仅 `env.trusted === true` 编译，未受信任 / 语法错误跳过并写 `env.onDiagnostic`，钩子异常隔离。`body` 保留为 Vamis 扩展（`html` 优先）。余：Amis React 专用 `props.render` / `renderChild` 未复制（不在文档契约），全局 preflight / 深色 token 对裸 HTML 控件的影响按差异表记录，见 [验证规格](./component/functional/2026-12-24-custom-dual-site-verify.md) | P0 |
| `dropdown-button` | DropDownButton 下拉按钮 | `/components/dropdown-button` | `/zh-CN/components/dropdown-button` | 进行中 | 90% | 双站 4 配置 × 9 个文档示例核过（2026-12-23）：`buttons` / `body`、分组 `children`（含 `visible:false` / divider）、`closeOnClick` / `closeOnOutside`、`trigger: hover`、`hideCaret` / `iconOnly`、`defaultIsOpened`、`align`、`tooltip` / `placement` / `disabledTip`、mouseenter/mouseleave。菜单 `ul>li` 160×106、项 32 行/10px 内边距、4px 圆角（dark 2px）、阴影与边框；按钮 100×32 补齐 4px 上下 padding、4px caret margin（Button gap 4 + margin 4 = Amis 8）；`fa fa-*` 图标改自然字形宽（rightIcon 差 11.5→1px）。**「菜单进出动画」核实 Amis 6.13.0 无**（`DropDownButton.tsx` 无 Transition、`_dropdown.scss` 仅 caret transform transition；实测两站菜单 `animationName: none` / transition 0s，caret 同 rotate 270° 0.2s），Vamis 不新增；差异已写入文档。余：全局深色菜单/禁用色阶与移动字号差、`themeCss` 全局任务；附加动作表/差异节 | P0 |
| `service` | Service 功能型容器 | `/components/service` | `/zh-CN/components/service` | 已完成 | 100% | 主路径已对齐：独立 Scope（私有值不写回 Page）、静态 `data`、`api` 拉数、`schemaApi` 子 schema（含 `controls` 表单项）、`initFetch` / `initFetchSchema`、`reload` / `rebuild` / `setValue`、接口联动（`isApiOutdated` 只比父域，请求 `{ ...store, ...props.data }` 父域后写）、`interval` 轮询 / `silentPolling` / `stopAutoRefreshWhen`、顶部错误 Alert、`init` / `fetchInited` / `fetchSchemaInited`、`dataProvider`（字符串仅 `env.trusted`；`inited` 与首次请求并行，`onApiFetched` / `onSchemaApiFetched` 不跟轮询）。已接 `jsonp:`（script `_callback` / `callback` 回调、失败清理）与 `js:` schemaApi（GET 源码后 `new Function('api', source)`，仅 `env.trusted`，未开跳过）、`ws` / `env.wsFetcher` 默认实现与 `onWsFetched`、`rebuild` args 上下文。Spinner overlay 绝对定位，不改已渲染盒模型。双站已核（H2 同序；事件集合三条 `p` 竖排；深色面板 fill-11；新增 jsonp / js 活示例桌面 / 375、浅 / 深实测）。对照桌面 **11/17**、移动 **11/17**（P0 0；既有动态表单项 rendered / reload named） | P0 |
| `nav` | Nav 导航 | `/components/nav` | `/zh-CN/components/nav` | 进行中 | 95% | 主路径、数据源、事件动作与进阶能力已接：`links` / `source`（Api / 纯变量）、`defer` / `deferApi`、`defaultOpenLevel` / `level` / `accordion`、`indentSize`、`expandIcon` / `expandPosition`、分隔线 / 分组、`label` Schema、`click` / `toggled` / `change` / `loaded` / `collapsed`、`updateItems` / `reset` / `collapse`；`overflow`（popup / swipe / maxVisibleCount / overflowLabel / overflowIndicator / overflowClassName / overflowPopoverClassName / wrapperComponent / style / overflowSuffix / 项收纳一次性展开）、`collapsed` 缩起与气泡、`searchable` / `searchConfig`（matchFunc / mini / enhance / clearable / searchImediately）、`draggable` / `dragOnSameLevel` / `saveOrderApi`、`itemActions` / `itemBadge` / `badge`、`mode: float / panel`、URL active（activeOn location + level 边界）、`disabledTip` 气泡。2026-12-23 桌面 / 375px × 浅 / 深双站实测（差异与 Amis 源码依据见 [Nav 验证规格](./component/functional/2026-12-23-nav-dual-site-verify.md)）；余 `themeCss` 全局任务、`themeColor` / `overflow.itemWidth` 等小项与已知行盒差异 | P0 |
| `anchor-nav` | AnchorNav 锚点导航 | `/components/anchor-nav` | `/zh-CN/components/anchor-nav` | 进行中 | 85% | 逐章节双站核过（2026-12-23，桌面 / 375 × 浅 / 深）：`links` / `children` 展平（子项 `父游标-index` key、`is-child` 缩进 16）、`direction` vertical/horizontal、`active` href / 索引、点击平滑滚动与 300ms 选择保护、IntersectionObserver 滚动自动高亮、初始 active 定位；布局对齐 Amis `AnchorNav`（flex min-height 400、垂直 140px 侧栏 border-left 2px #d3dae0 sticky、horizontal 下划线 tab sticky、section-wrap scroll-behavior smooth / padding 12 / scroll-margin）。Amis 文档 4 个示例（含子节点与长表单）已逐字段对齐。余 `themeCss`（全局）、`--affix-offset-top` 文档宿主差（Amis 70 vs Vamis 0）、子区块裸 input-text 的 FormItem 高度下游差、全局深色色阶；详见 [验证规格](./component/layout/2026-12-23-longtail-collapse-divider-verify.md) | P0 |
| `tooltip-wrapper` | TooltipWrapper 文字提示容器 | `/components/tooltip` | `/zh-CN/components/tooltip-wrapper` | 进行中 | 92% | 文档主路径已对齐：`content` / `title`、`trigger` hover/click/focus、`placement`、`tooltipTheme`、`offset`、`showArrow`、`inline`、`wrapperComponent`。活示例对标 Amis（图标十字布局 / trash / 长文本省略）。浮层 `VamisOverlay` Teleport、`--z-tooltip` 1600、盒 240 / 8×12 / 圆角 8 / 8×4 箭头。`placement` 主轴放不下翻对面（箭头跟边）。缺 `themeCss` | P0 |
| `popOver` | PopOver 弹出提示 | `/components/popover` | `/zh-CN/components/popover` | 进行中 | 95% | 不是独立 type。双站核过（2026-12-23，4 示例 × 4 配置）：基本配置 CRUD 截断 + 精简写法、在其它组件里 form static / service list hbox / service cards、更多配置 `trigger:hover` / `position:left-top` / `showIcon:false` / `title` / body、`popOverEnableOn`（仅 id==1 行有按钮；桌面 / 移动 + SDK）。浅色浮层 320×47 / 带标题 320×82、title 318×35（fill-10 底 / text-3 / 14/18）、body 12 padding、line-9 描边、圆角 4 / 阴影 / hover 500ms / 外点关全等；修复 CRUD 默认表头（44 高 / padding 11 10 / 首末列 12 / 1px fill-11 底边 / fill-10 底 / 14 400 21；移动 hairline）；list 5 项 / card 5 项 host 已核（首项 list 37.88 高、card 首项宽高差 0.5/0.88px）；新增 SDK 5 条。余：全局 dark token（浮层 / 标题底）、全局移动字阶（320×50/85 vs 47/82、16×24 vs 14×21）、列宽差 2px（宿主 762 vs 764）、static 按钮 5.6px 宿主 panel 差、`className` 宿主与 themeCss 全局；见 [批 3](./component/layout/2026-12-23-longtail-batch3-verify.md) | P0 |

---

## 数据输入（7/72，均 87%）

Form / FormItem / Options 是契约页，不是业务 type，但挡住所有表单项（D6），必须进清单。

| type | 文档 | vamis 文档 | amis 文档 | 状态 | 进度 | 原因 | P |
|------|------|------|------|------|------|------|------|
| `form` | Form 表单 | `/components/form` | `/zh-CN/components/form` | 进行中 | 95% | 主路径已对齐：`initApi` / 提交 API / 校验 / 重置 / 调试、`initApiFinished` / `inited` / `change` / `validateSucc` / `validateError` / `submit` / `submitSucc` / `submitFail` / `formItemValidate*` 事件、`rules` 组合校验（`data.x` 表达式 + `name` 高亮）、`submitOnInit` / `submitOnChange`、`resetAfterSubmit`、`redirect`、`messages`、`trimValues`、`persistData` / `persistDataKeys` / `clearPersistDataAfterSubmit`、`preventEnterSubmit`、`autoFocus`、`static` 切换、`target` / `reload`、`debug`（顶部 `type: json`、`debugConfig`、轻量 JSON 树语法着色）、`canAccessSuperData`（默认 true，只映射同名表单项，父域其它字段不进本域）、`clearValueOnHidden` 同步清理 store / Scope 并记 `hide`、Definitions `$ref` 默认值收集、`horizontal` 比例 / `leftFixed` / `justify` / `labelAlign` / `labelWidth`（表单项 > 表单，horizontal / inline / row）、`columnCount`。文档按 Amis `form/index` 全章节改写。成功提示按非空 `msg` → `messages.saveSuccess` → `defaultMsg`，空 msg 保持静默，避免 feedback 外层 `initData` 多弹 toast。`submitText: ""` 去默认提交；body 已有 `submit`/`button`/`reset`/`toolbar` 也不注入底栏；`type: submit` 无 `primary` 是描边。`wrapWithPanel: false` 时 title/actions 失效。桌面 heading **35px**（12/400/1.5 + 8×12 / text-3）/ footerWrap > toolbar 8×12 右对齐，对齐 Amis Panel。水平必填星贴文案（内层 relative span）。对照桌面 / 移动 **44/61**（P0 0）。`validate` / `validateFormItem` / `clearError` 与 `outputVar` 已接（Amis 形状：`error` 空串为成功、失败带 `errors` 数组）。`interval` / `silentPolling` / `stopAutoRefreshWhen`、`initAsyncApi` / `asyncApi` / `asyncApiFinished` 已接（`until()` 默认 5000；轮询提交走 `/form/asyncCheck`，`asyncApiFinished` 事件示例跟 Amis `mockResponse`）。`initApiFinished` payload 是当前 store + 非枚举 `__trigger`。`affixFooter` 已接（Form 底栏 sticky，对齐 Panel-fixedBottom）。`promptPageLeave` 已接（`beforeunload` + `env.blockRouting`，脏检测深比较，init 才刷 pristine）。`inheritData` 已接（默认独立本域；`false` 摊上层公开字段）。`closeDialogOnSubmit` 已接（Dialog 内提交默认关层，`false` 保持打开；Drawer 不读）。Combo 行 NestedFormScope / 通用 scaffold / 行内校验 / 子项 api / 跨页拖拽 / `lazyLoad` / Tabs 全量挂载 / unique 远程已接，并已逐章节双站核完。FormItem `validate` / Form `onValidate` 走 `validateAsync`（`validate()` 仍同步 boolean）。不进 100%：InputTable 行内校验（Combo 文档已逐章节双站核完） | P0 |
| （契约） | FormItem 表单项通用 | `/components/form/formitem` | `/zh-CN/components/form/formitem` | 进行中 | 95% | 路径值 `a.b`、`requiredOn`、`validateOnChange`、`submitOnChange`、`clearValueOnHidden`、labelRemark、`static`/`staticOn`/`staticSchema`（选择器 `limit` → `tags`/`words`；脱离 Form 也读当前数据链）、事件动作 `static`/`nonstatic`（status-store 按 id/name）、禁用/显隐、默认间距 24px、`mode: inline`（项并排、项内左右）、默认 `normal` 标签在上（窄屏 ≤767 改 28% 同行）、未写 label 仍占标签列、`button-toolbar` 包 FormItem、`validateApi`、提交 `errors` 与 Combo/Table 路径级报错、`autoFill`（映射/`api`+`fillMapping`/`showSuggestion` 族/`silent`）、`staticClassName`/`staticLabelClassName`/`staticInputClassName`、form `debug`、label HTML、description HTML、`validations`/`validationErrors`（对象/字符串/`$1`/`isUrl.schemes`/默认 `validate.*` key）。属性表四列 +「支持静态展示的表单项」。Combo 行内必填 / 行 `autoFill.api` / `validateApi` 已接到 NestedFormScope；表单项 `validate`（wrapControl 钩子，可 Promise）已接。余 `themeCss`/`wrapperCustomStyle`（全局管道任务）。2026-12-23：`inline` 仅给 Form-control 挂 `.is-inline`，表单项排版改由 `mode` 决定（对齐 Amis `Item.tsx`）。 | P0 |
| `control` | Control 表单项包裹 | `/components/form/control` | `/zh-CN/components/form/control` | 进行中 | 85% | `body` 对象 / 数组、`control` 别名、`name` 从数据链取值并以子节点 `value` props/受控覆盖传入（不注册为表单字段；2026-12-23 去除数据域 `${value}` 注入，命名子表单项显示/编辑回写）、`disabled` 透传子节点、label / description / static 随 FormItem。新增 SDK 回归；双站注入实测值与编辑回写。余 `themeCss` / `wrapperCustomStyle`（全局皮肤）；FormItem 内嵌横向表单项宽度见验证规格差异表 | P0 |
| （契约） | Options 选择器表单项 | `/components/form/options` | `/zh-CN/components/form/options` | 进行中 | 95% | 统一 Options 契约：规范化、source 数据域/远程、joinValues/extractValue/delimiter、multiple/checkAll/selectFirst、labelField/valueField、clearable/searchable/creatable、editable/editControls/editApi/editDialog、removable/deleteApi/deleteConfirmText、选项 autoFill、`itemActions`、树节点路径值。Select 新增 / 编辑按 Amis 打开 Dialog；`addConfirm` / `editConfirm` / `deleteConfirm` 已接，先于本地变更与 CUD API；InputTree 已接相同确认顺序及 deferApi/deferField 懒加载、子树合并与 deferLoadFinished。`itemActions` 由共享 TreeBranch 覆盖 InputTree / TreeSelect / Select tree，节点 option 作为 extraData 且操作点击不选行。`enableNodePath` / `pathSeparator` 由 core 路径值工具覆盖 InputTree / TreeSelect，输入拆叶子、输出按父链回写，defer 只加载路径父链。虚拟列表已接 Select 桌面平铺 / 分组菜单、InputTree / TreeSelect 共享树窗口、Transfer list/table/tree 窗口；Picker 无直接虚拟属性。Amis 没有通用远程 option 响应缓存字段，不计伪缺口 | P0 |
| `input-array` | InputArray 数组输入框 | `/components/form/input-array` | `/zh-CN/components/form/input-array` | 进行中 | 80% | 对齐 Amis：`input-array` 为 `flat` / `multiple` / `multiLine:false` 的 Combo 别名，复用 `draggable` / `draggableTip`、add/remove、min/max、scaffold、flat 值转换与 `inline`；items 仅取首项（Amis 6.13 源码同）。新增 SDK 回归；双站桌面/375 × 浅/深注入核验（inline 下 combo 宽、add/del/drag 盒对齐）。余 `themeCss`（全局）与 FormItem 横向标签差异 | P0 |
| `button-toolbar` | ButtonToolbar 按钮工具栏 | `/components/form/button-toolbar` | `/zh-CN/components/form/button-toolbar` | 进行中 | 80% | `buttons` / `body` 别名、FormItem 标签、`inline-flex` + 换行 + 垂直居中 + 左对齐、4px 负 margin / 子项 4px 间距、submit / reset / dialog、空数组不崩。桌面 / 移动对照 **1/1**（P0 0）。余 `className` / `style` 落宿主而非工具条自身；Amis 无对齐 / 等宽 / 溢出 / themeCss 属性，不列缺口 | P0 |
| `button-group-select` | ButtonGroupSelect 按钮点选 | `/components/form/button-group-select` | `/zh-CN/components/form/button-group-select` | 进行中 | 85% | `options` / `source`、单选/多选与 `joinValues` / `extractValue` / `delimiter`、`labelField` / `valueField`、`autoFill`、`change` 与 `clear` / `reset` / `reload` / `setValue`；`buttons` 动作组按 Button schema 渲染并按 Badge/className 合并、`btnClassName` / `btnActiveClassName` 按 Amis `getLevelFromClassName` 推导 level 并挂 active 类、option `icon`（FontAwesome/URL/SVG）与模板 label。连体按钮叠边/圆角对齐。双站核 basic/vertical/tiled/levels/buttons/icon。余 `themeCss` 全局 | P0 |
| `chained-select` | ChainedSelect 链式下拉框 | `/components/form/chain-select` | `/zh-CN/components/form/chain-select` | 进行中 | 80% | `source` 按 `level` / `parentId` 逐级请求，当前级可检索、`autoComplete` 远程检索、窄屏底栏 PopUp + CalendarWheel、`reload` / `setValue` / `clear` / `reset`。双站桌面/375 × 浅/深注入核验（底栏 PopUp 与 autoComplete 交互）。余 `themeCss` 全局；`loadMore` 远程自动选中在 Amis 6.13 仅文档字段、无主路径 | P0 |
| `checkbox` | Checkbox 勾选框 | `/components/form/checkbox` | `/zh-CN/components/form/checkbox` | 进行中 | 90% | `trueValue`/`falseValue`、`option` 与 `label` 分工、`optionType: button`、禁用/只读/静态、`change`、`clear`/`reset`/`setValue`、`badge` 已接。盒模型 `--checkbox-*`（16×16 / 圆角 2）。缺 themeCss 皮肤变量 | P0 |
| `checkboxes` | Checkboxes 复选框 | `/components/form/checkboxes` | `/zh-CN/components/form/checkboxes` | 进行中 | 80% | 默认 `joinValues` 拼字符串、`joinValues:false` 数组；`checkAll`（部分选中半选）、`optionType: button`、`inline`、`columnsCount` 数字/数组（对齐 Amis Grid 16px gutter：负 margin + 8px padding、项 margin-top 5.5）、分组 `children`（组标签 / 组内分列 / 全选）、`menuTpl`（option 作 extraData）、`creatable` 新增选项走共享 Options 对话框、`itemClassName` / `labelClassName`。双站注入核 root/item/button/group/add 盒尺寸一致。余 `themeCss` 全局 | P0 |
| `input-city` | InputCity 城市选择器 | `/components/form/input-city` | `/zh-CN/components/form/input-city` | 进行中 | 80% | 移植 Amis 6.13.0 `amis-ui CityDB.ts` 全国省市区数据（3950 行，省/市/区/街道编码）；桌面省/市/区三级 Select、`searchable`（过滤 + 清空按钮）、`itemClassName` 落在选择器根节点且弹层按触发器宽度（min 120px）、`allowCity` / `allowDistrict` / `allowStreet`、`extractValue` / `joinValues` / `delimiter` 字符串编码或完整对象值、change 事件、clear/reset/setValue（内置 setValue 经 `setData`）、静态展示省市区街道名称；移动端 `env.mobileUI` / 窄屏切 `CityArea`（结果框 + 280px 底部 PopUp + 省/市/区三列滚轮 40×5、默认 110101 定位、切省级联默认市/区、取消不写值、确认写编码/对象、allowStreet 可编辑补全）。2026-12-29 桌面 8 个文档示例/事件/动作逐章双站核过、深色与 375 移动同流程核对、SDK compare 桌面 & 移动均 **8/8**，见 [完成验证规格](./component/form/2026-12-29-input-city-completion-verify.md)。余差异：移动端触发器宽度随 Vamis 移动表单宿主（223.9 vs Amis 180.7）与滚轮无惯性动效、窗口高 280 内滚轮区 200 对齐而桌面弹层 300 vs 302、搜索不做 Amis 高亮拆字、移动街道输入保持可编辑（Amis CityArea 为 readOnly）、深色 token 归全局。 | P0 |
| `input-color` | InputColor 颜色选择器 | `/components/form/input-color` | `/zh-CN/components/form/input-color` | 进行中 | 80% | 触发器结构/盒模型对齐 Amis（16px 预览、输入、清除、箭头、padding 4×10）；react-color SketchPicker DOM/内联样式与尺寸（220×~290/304）对齐，空值默认黑、精确 HSV 保持 RGB 不漂移、字段 content-box、Amis `.sketch-picker` 阴影覆盖；移动端 VamisPopUp 草稿确认/取消。双站核 basic/presets/rgba/hexa/375。余 `themeCss` 全局；字段拖拽等 react-color 非主路径交互未复刻 | P0 |
| `combo` | Combo 组合 | `/components/form/combo` | `/zh-CN/components/form/combo` | 进行中 | 80% | Amis 6.13 Combo 文档全部章节逐章双站核过（基本 / 多行 / 多选 / 限制个数 / 值格式 / 打平值 / 增加层级 / 唯一验证 / 拖拽 / 分页 / 条件分支 / Tabs / 父级数据 / syncFields / 序号 / 自定义增删 / 四类事件 / 动作表 setValue 五例）：桌面 / 375 × 浅 / 深双站截图与盒模型 / 计算样式实测，差异表见 [验证规格](./component/form/2026-12-22-combo-dual-site-verify.md)。默认 `multiple: false`、内嵌 `mode: row`；`addattop`、`nullable`（清空 + 校验跳过）、`subFormMode` / `subFormHorizontal`、`formClassName` / `itemClassName` / `itemsWrapperClassName` / `addButtonClassName`、`draggableTip`、条件分支 `dropdown-button` 新增、单值初始化默认 `{}`、add 事件新增前值 / preventDefault、tabsChange preventDefault、动态 componentId 的 visibility 已补齐。每行独立 ScopedContext / 行数据，行内 componentName 只命中本行，componentId 仍跨域；dialog / drawer 继承发起 scope，嵌套 InputTable 修改弹框可带入并回写当前行。组件动作 addItem / clear / reset / setValue 已接；setValue 支持整体替换、动态 index 与条件匹配。对照桌面 **23/32**、移动 **23/32**（P0 0；9 条为 Amis 侧 rendered/value/toast 探针噪声）。余差异均为全局深色 token / 移动字号 / Button 原语 / 文档宿主边框 / Form debug JSON 树等已记录项，不构成 Combo 字段缺口 | P0 |
| `condition-builder` | ConditionBuilder 条件组合 | `/components/form/condition-builder` | `/zh-CN/components/form/condition-builder` | 进行中 | 80% | Amis 值格式 `{conjunction, not?, children:[{left:{type:"field",field},op,right} 或 group]}`、任意嵌套组、且/或/非、按字段类型过滤操作符（文本/数字/日期/时间/日期时间/下拉/布尔/custom）、数字/范围/原生日期时间/多选下拉/布尔开关控件、增删规则/组、`addBtnVisibleOn` / `addGroupBtnVisibleOn`、基础公式值编辑器与 `formula.inputSettings` 类型化输入（number/boolean/select/date/time/datetime，min/max/step/precision/options/multiple/trueLabel/falseLabel/defaultValue）、clear/reset/setValue、空组占位、且/或悬停、行悬停显示删除与拖拽柄、`searchable` 字段搜索、远程 fields `source`（API / 纯变量、loading 禁用、URL 插值变化重拉）、字段级 `select.source` 动态选项、`showIf` / `formulaForIf` 规则启动条件（写 `rule.if` 并保留）、`builderMode: simple` + `showANDOR`、`selectMode: list/tree/chained`（树形可选分组节点 + caret 展开）、非内嵌 Modal（`embed:false` / `title` / `pickerIcon` / 占位 / 已配置徽标 / 清空 / 草稿确认取消）、`uniqueFields` 已用字段禁用、拖拽排序、`type: custom` 字段自定义值组件（`field.value` 单值 + 操作符 `values` 多组件对象值）。2026-12-29 桌面 21 个文档示例逐章双站核过、深色/375 移动核对、SDK compare desktop & mobile 均 **21/21** 通过，见 [完成验证规格](./component/form/2026-12-29-condition-builder-completion-verify.md)。余差异/未接：公式编辑器为 textarea 非 CodeMirror/FuncList、日期为原生 input 非 DatePicker、`showIf` 弹窗标题与 Amis 不同、`funcs`/`config` 非文档源码扩展字段未消费、custom 多值宽度与全局 token/themeCss 管道。 | P0 |
| `input-date` | InputDate 日期选择器 | `/components/form/input-date` | `/zh-CN/components/form/input-date` | 98% | 桌面日/月/季/年视图、日期时间/时间弹层与 confirm 草稿、窄屏默认滚轮与 `mobileCalendarMode: calendar`、底部 shortcuts、`schedules`（按 Amis 源码仅 embed）、min/max/disabledDate、timeConstraints、popOverContainerSelector、事件动作已接；桌面/375×浅深双站核（差异表见验证规格）。 | 日历点选、format/inputFormat、相对值、minDate/maxDate（日 + 年/月面板都禁范围外）、shortcuts、utc/embed、change/focus/blur、clear/reset/setValue 已接。弹层 Teleport 到 body（z-index 1000 / popOverContainerSelector）；Amis auto 翻转（下左→下右→上左→上右）；日历层 240×290，popover padding 0。与 calendar 共用 DateCalendarPanel。弹层 `--cal-*`（深色 alias Select 菜单 `#182230`）。窄屏默认滚轮 PopUp（320px / 年/月/日 / 取消确认；PopUp height 进出动画）。缺 `mobileCalendarMode: calendar`、schedules | P0 |
| `input-datetime` | InputDatetime 日期时间 | `/components/form/input-datetime` | `/zh-CN/components/form/input-datetime` | 96% | 复用 InputDate：桌面日历+时分秒列、confirm 草稿、窄屏滚轮与 calendar+时间轮播、timeConstraints；双站核。 | `input-date` 别名，已接日期+时分秒与窄屏滚轮；时分秒约束与 `mobileCalendarMode: calendar` 未齐 | P0 |
| `input-month` | InputMonth 月份选择器 | `/components/form/input-month` | `/zh-CN/components/form/input-month` | 96% | 复用 InputDate：桌面月面板、YYYY-MM、年/月导航、Picker 月/年列、窄屏滚动月历；双站核。 | DatePart 精简 | P0 |
| `input-date-range` | InputDateRange 日期范围 | `/components/form/input-date-range` | `/zh-CN/components/form/input-date-range` | 98% | 复用 DateRange 全量：六类范围/单活面板、日期区间高亮、cancel/confirm、animation 游标、popOverContainerSelector、confirm 草稿、embed、min/maxDuration、shortcuts/ranges、timeConstraints、窄屏 CalendarMobile 日/月/季与时间轮播、fallback；双站桌面/375×浅深核，余全局 token/themeCss 差异见差异表。 | 主路径已对齐：双输入框 + 左右双月历、区间高亮只打当月格子、快捷条居中、桌面取消/确认、点年/月标题进面板、左右不同月（内侧箭头隐藏 + `clampApart`）、`valueFormat` / `displayFormat` / `delimiter`、默认值 / 相对值 / 公式、`shortcuts`、`embed`、`extraName`、`minDuration` / `maxDuration`、`timeFormat` 对齐、`transform`（trusted）；`change` / `focus` / `blur`、`clear` / `reset` / `setValue`。文档按 Amis 章节改写。对照桌面 **11/13**、移动 **11/13**（P0 0；#4/#5 公式 value Amis 仍是模板串、Vamis 已求值）。余项：`animation` 游标、`popOverContainerSelector`、窄屏 CalendarMobile | P0 |
| `input-datetime-range` | InputDatetimeRange 日期时间范围 | `/components/form/input-datetime-range` | `/zh-CN/components/form/input-datetime-range` | 96% | 复用 DateRange：桌面单活日历+时间列、窄屏 CalendarMobile 范围+时间轮播、confirm 草稿、animation、popOverContainerSelector、timeConstraints；双站核。 | `input-date-range` 别名 | P0 |
| `input-month-range` | InputMonthRange 月份范围 | `/components/form/input-month-range` | `/zh-CN/components/form/input-month-range` | 96% | 复用 DateRange：双月面板、YYYY-MM、shortcuts/ranges、禁用约束、窄屏 CalendarMobile 月范围；双站核。 | DatePartRange 精简 | P0 |
| `input-kv` | InputKV 键值对 | `/components/form/input-kv` | `/zh-CN/components/form/input-kv` | 进行中 | 85% | 文档各节已对过：数字 value、value/key 下拉、关闭拖拽、占位符、重复 Key「当前值不唯一」；add/delete 事件载荷（add 前值、delete key/item/value 与 preventDefault）与 Amis 一致。双站注入核 add/del 盒与事件。余 `themeCss` 全局 | P0 |
| `input-kvs` | InputKVS 键值对象 | `/components/form/input-kvs` | `/zh-CN/components/form/input-kvs` | 进行中 | 85% | 文档各节已对过：竖排 Combo、水平、嵌套、`_value` 扁平、valueIsArray、重复字段名「当前值不唯一」；add/delete 事件载荷与 Amis 一致，单行不挂 `is-draggable`（对齐 Amis）。双站注入核盒模型。余 `themeCss` 全局 | P0 |
| `input-formula` | InputFormula 公式编辑器 | `/components/form/input-formula` | `/zh-CN/components/form/input-formula` | 进行中 | 80% | 独立 `InputFormula` 渲染器对齐 Amis 6.13.0 FormulaPicker/Editor 三栏弹层：桌面 Dialog 1100×604（左函数列表 190 / 中编辑区 528 / 右变量面板 332、设置区 450、头部 30）、函数列表内置 `getFunctionsDoc` 全量分组（8 组折叠/搜索/自定义 functions 合并去重）+ 悬停函数文档面板（高 225 对齐）、变量列表 `variableMode` list（分组标签+行 32+tag）/tree（展开全部开关+折叠/缩进）/tabs（页签+搜索）与搜索过滤、插入语义（evalMode false 模板变量 `${}` 包裹、函数 `name()` 光标入参内）、`header`/`title`/`label` 优先级、`inputMode` button/input-button/input-group（button 仅配置 icon 时显示图标 + active 品牌色、btnSize/level、input-group toggler 14×21）、`borderMode` full/half/none、`variableClassName`/`functionClassName`、`placeholder` 默认 `请输入`、allowInput、运行面板（源码模式/运行开关、上下文 JSON、结果）与源码模式开关、源码编辑器 textarea 语法校验与 prevented 语义、移动 `env.mobileUI` 切 `VamisPopUp` 580（三栏 1050 横向滚动工作区、确认/取消/遮罩草稿）；core Form 默认值解转义 `\${...}` 对齐示例混合模式初值。2026-12-29 桌面 7 个文档示例/事件/动作逐章双站一致（基本列表/tree/button/input-group/tabs/模板/混合，弹层 1100×604、三栏 190/528/332×452、函数分组与文档 hover、树展开、tabs 切换/插入 `SUM(name)`/`${telphone}`、模板/混合确认值一致），深色 0 error；375 移动 PopUp 375×580 y232、工具栏 60、编辑器 341×450 几何与草稿确认/取消/校验覆盖；SDK compare 桌面/移动均 **7/7**，见 [完成验证规格](./component/form/2026-12-29-input-formula-completion-verify.md)。余差异：编辑区/触发器为原生 textarea/input 非 CodeMirror（无变量标签自动映射与语法高亮、行号；触发器显示原始表达式而 Amis 显示 `人员对象.ID`/`文章名` 标签），移动端三栏保持桌面宽度横向滚动（Amis 移动把左右面板压至 178、编辑区宽 0），函数文档面板无参数表 tooltip，移动 PopUp 内编辑器 y 偏 2px，深色 token/主题，themeCss/wrapperCustomStyle 未接，selfVariableName/inputSettings/clearable 未接（meta 说明）。 | P0 |
| `diff-editor` | DiffEditor 对比编辑器 | `/components/form/diff-editor` | `/zh-CN/components/form/diff-editor` | 进行中 | 80% | Monaco Diff：左侧 `diffValue` 只读（模板变量实时同步）、右侧绑 `name`/`value` 修改值；`language`（含 `${}` 变量）、`editorTheme`、`size` 高度档、`options`（默认合并 + 动态更新）、`disabled`/`disabledOn` 右侧只读实时切换、外部 setValue 同步 model、JSON 推断格式化、dark 跟随；事件 change/focus/blur + 宿主三鼠标；动作 clear / reset / focus / setValue（只改右侧，left diffValue 不变），`target`/`componentName` 兼容；低层 `mountDiffEditor` 支持 `editorDidMount(editor, monaco)` 与清理（schema 层按 Amis 6.13.0 不透传）；移动左右并排（`useInlineViewWhenSpaceIsLimited:false`）。2026-12-29 桌面 8 个 Vamis 文档示例（基本、disabledOn 开关禁用右侧、YAML/JSON 数据域变量、clear/reset/focus/setValue）与 Amis 7 示例逐章双站一致（初始/类型输入/动作结果、左右文本、禁用后输入拦截、focus 状态）；深色 0 error；375 移动左右并排布局与文本一致；SDK compare 桌面/移动均 **5/5**（探针补 diff-editor FormItem 外壳定位/值读取），见 [完成验证规格](./component/form/2026-12-29-diff-editor-completion-verify.md)。余差异：默认高度 Vamis `size:md` 250 vs Amis 无 `size` 时基础 202（`size` 显式档可对）、圆角 6px/背景 token vs Amis 方角透明底、深色未写 `editorTheme` 时 Vamis 自动 `vs-dark` 而 Amis 6.13.0 `defaultProps.editorTheme:'vs'` 固定浅底（源码依据）、2px 宿主宽（移动 223.9 vs 180.7）、themeCss/wrapperCustomStyle 未接、`readOnly` 小写/`theme`/`intellisense` 非文档字段不消费（meta 说明）。 | P0 |
| `editor` | Editor 代码编辑器 | `/components/form/editor` | `/zh-CN/components/form/editor` | 进行中 | 85% | Monaco 编辑器：`hideButtons`、`size: full`、`intellisense: schema`（`registerRenderer` 自述即感知；按组件树定位 type，JSON Schema `$defs`+`if/then`）。文档「编辑 Schema」只消费。D7 组件动作 `clear` / `reset` / `focus` / `setValue` 已接（共享 RendererApi + 统一动作入口）；`editorDidMount` 已接：函数值直接调用，字符串函数体仅 `env.trusted === true` 编译（`editor`, `monaco`），返回清理函数在卸载 / 重建时先于 Monaco dispose 调用一次，异常写 `env.onDiagnostic` | P0 |
| `fieldset` | FieldSet 表单项集合 | `/components/form/fieldset` | `/zh-CN/components/form/fieldset` | 进行中 | 80% | 默认不折叠（`collapsable:true` 才可折）。`mode` / `subFormMode` 传给内部表单项，`collapsed`、`collapseTitle`（展开态显示，对齐 Amis）、`titlePosition:bottom` 已接；2026-12-23 补 `mountOnEnter` / `unmountOnExit`、`expandIcon` / `showArrow`、`title` SchemaNode，legend 蓝条/间距/行高与 bottom 标题 140×53 对齐。双站核 basic/collapsable/bottom/mount-icon × 4 配置。余 `themeCss` 全局 | P0 |
| `input-excel` | InputExcel Excel 解析 | `/components/form/input-excel` | `/zh-CN/components/form/input-excel` | 进行中 | 80% | 通过已安装 `exceljs` 真实解析 `.xlsx`：对象/二维数组、`allSheets`（跳过隐藏 sheet）、`includeEmpty`、`plainText`（富文本/公式/超链接/错误值）、`parseImage`/`imageDataURI`（单文件值 `{data, images}`、allSheets 每 sheet images、data URI/裸 base64）、`multiple`/`maxLength`（按上限截断、多文件 `{fileName,data}` 列表、删除文件重算）、非 api `autoFill` `${filename}` 与共享表单 `autoFill.api` 管线、`change` 事件与 clear/reset/setValue；dropzone 与多文件列表盒模型对齐 Amis（列表项高 29、fill-8 背景、root 高 167 与列表 66）；配套 core 表达式补纯 JS `data.xxx` 兼容入口使文档 `input-table visibleOn: "data.excel"` 联动作生效。2026-12-29 桌面 11 个文档示例逐章双站一致（对象/数组/全 sheet/多文件/图片/富文本/autoFill/clear/reset/setValue），注入场景 10 组值逐项相等（含 parseImage `{data, images}`、imageDataURI:false、multiple、includeEmpty、autoFill.api），深色 0 error，375 移动上传流程与几何一致；SDK compare 桌面/移动均 **11/11**，见 [完成验证规格](./component/form/2026-12-29-input-excel-completion-verify.md)。余差异：`.xls` 需 SheetJS 依赖未引入并显式报错、无效文件在单文件 dropzone 显示明确错误文案（Amis 静默保持占位）、多文件列表项保留 Vamis 16px 文件图标（Amis 文档图标字体 0 宽）、错误态进度块、`maxLength` tooltip 未接、深色 token、themeCss/wrapperCustomStyle。 | P0 |
| `input-file` | InputFile 文件上传 | `/components/form/input-file` | `/zh-CN/components/form/input-file` | 进行中 | 95% | 主路径已对齐：receiver POST form-data、默认 autoUpload、accept/maxSize、多选 joinValues、asBlob/asBase64、拖拽、分片 start/chunk/finish、change/success/fail/remove、clear。Form submit pending validator 等待队列并失败阻止提交；2026-12-23 补独立 `validateFormItem` 动作 await 组件 `validateControl`（等待/检查上传队列、失败文案回传）。双站核 UI。余 `themeCss` 全局 | P0 |
| `formula` | Formula 公式 | `/components/form/formula` | `/zh-CN/components/form/formula` | 进行中 | 90% | 逐章节双站已核：基本用法 / 自动应用 / 手动应用 / 条件应用 / 新表达式语法。D2 统一表达式层（`core/src/expr.ts`）已接：`${}` 整串返回原类型、混合模板字符串、默认转义 / `|raw`、语法 / 运行时诊断写 `env.onDiagnostic`（含 path / expression / phase）；`initSet` 失败保留初值、`autoSet` / `doAction` 失败按 Amis 清空，可见 UI 无错误块。手动应用 `target` 已修：无 `actionType` 按钮也触发重算、`formula` 自身隐藏。Formula 写值记 `__changeReason.type = formula`。对照桌面 / 移动 **4/5**（P0 0；空值示例 Amis 隐藏公式值 `''` 为探针噪声）。余 Amis `addHook('init')` 表单初始化钩子与模板 condition `__prev` 差异比较；input-formula 编辑器归该 type 另项 | P0 |
| `group` | Group 表单项组 | `/components/form/group` | `/zh-CN/components/form/group` | 进行中 | 85% | ≥768 横排 `Form-groupColumn` 均分，`mode` / `subFormMode` 传给未写 mode 的子项；`columnRatio` 按 12 等分控制宽度，<768 与 Amis 同不压窄列盒；`gap` 支持 xs / sm / normal（xs gutter 10px，sm / normal 16px，vertical 不输出）；`label` 按 Amis `FormItemWrap` 包装（normal / horizontal / inline / row、`label:false` / `''` 保留包装、模板 label、static 不折纯文本）。文档 5 例对齐 + 新增「间距」活示例；双站桌面浅 / 深、375 浅 / 深 6 场景实测（4 配置 errors=0）。差异：深色横向 label 宽 98 vs Amis dark 2/12=123、标签色 #d4dae3 vs #e8e9eb（全局 FormItem / 主题）；移动端沿用全局 FormItem / InputText 移动皮肤（InputText 高 23 vs 21）；未接源码未文档化 `subFormHorizontal` / `columnRatio:'auto'` / `columnClassName` 与 themeCss | P0 |
| `hidden` | Hidden 隐藏字段 | `/components/form/hidden` | `/zh-CN/components/form/hidden` | 已完成 | 100% | 与 Amis 一致：渲染 null、`wrap: false`（SchemaRenderer 直接挂组件，不落 `.vamis-node`）、值随表单初始化/提交、`name` 支持 `a.b[0]` 路径、`value` 支持 `${}` 表达式；文档覆盖基本用法 / 属性 / 事件 / 动作表。对照桌面 **1/1**、移动 **1/1**（P0 0） | P0 |
| `input-image` | InputImage 图片 | `/components/form/input-image` | `/zh-CN/components/form/input-image` | 进行中 | 92% | 主路径已对齐：复用 InputFile 上传管线（receiver POST form-data、`data.value`/`data.url` 回填）、`autoUpload` / 手动上传 / `hideUploadButton`、`multiple` / `joinValues` / `extractValue` / `delimiter`、`accept` / `capture`、`maxSize` / `maxLength`、`limit` 尺寸校验、`frameImage` / `fixedSize`（按占位图宽高比换算宽度）、`crop` / `dropCrop` / `initCrop` / `cropFormat` / `cropQuality` / `reCropable`（cropperjs 1.x）、`uploadBtnText`（字符串 / Schema）、`imageClassName`、`autoFill` / `initAutoFill`、`draggable` 排序、`change` / `remove` / `success` / `fail`、`clear`；待上传文件由 Form pending validator 等待，裁剪开着时先确认再上传。缩略图点击走共享 ImageGallery（多图切换 / 键盘 / 移动 / 深色）。Amis 6.13 `allowInput` 仅接口声明、源码未消费，不计缺口。对照桌面 / 移动 **15/15**（P0 0）。缺 `themeCss` | P0 |
| `input-group` | InputGroup 输入框组合 | `/components/form/input-group` | `/zh-CN/components/form/input-group` | 进行中 | 80% | 拼缝与校验已对过。默认 `full` 整组红边，文案 `(序号)标签`；`partial` 只标出错子项 | P0 |
| `list-select` | ListSelect 选择器 | `/components/form/list-select` | `/zh-CN/components/form/list-select` | 进行中 | 85% | 文档主路径与静态展示已对过：已选项卡片无角标、`itemSchema` 去外框、选项 `body` 留在卡片里；补 `submitOnDBClick` 双击切换后 submit、`activeItemSchema` 仅在 `itemSchema` 存在时生效（对齐 Amis 源码）、`itemClassName`。新增 SDK 回归；双站核 basic/image/active/dbl。余 `themeCss` 全局 | P0 |
| `location-picker` | LocationPicker 地理位置 | `/components/form/location-picker` | `/zh-CN/components/form/location-picker` | 进行中 | 80% | 对齐 Amis 6.13.0 `LocationPicker`：单输入框壳（focus/active/disabled/clearable/空格切换）+ 按需加载百度地图 JS API v3 弹层（`ak` 支持 `${}`/env 回退、地图 200 高、导航控件 `hideViewControl`）；地图点击 `BMap.Geocoder` 逆地理当前位置+周边 POI、`BMap.Autocomplete` 250ms 联想 + `BMap.LocalSearch` 选中、结果列表（`当前位置`/POI/勾选）；`coordinatesType` bd09/gcj02 经 `BMap.Convertor` 双向转换；`autoSelectCurrentLoc` 定位成功自动写值、`onlySelectCurrentLoc` 隐藏搜索/禁点图/仅当前结果、`getLocationPlaceholder`、`showGeoLoc`（静态）；`staticSchema.embed` 内嵌静态地图（`showAddress`/`showGeoLoc`/`mapStyle`）；`gaode` 等按 Amis 6.13 UI 显示「地图控件不支持」；桌面 `VamisOverlay` Teleport 弹层（宽跟输入框 738×242、gap4）与移动 `VamisPopUp` 460（草稿确认/取消/遮罩）；`change`（地图/搜索/清除/移动确认，对象带 vendor，preventDefault 阻写）与 `clear`/`reset`/`setValue` 对象值/`setData`。桌面 7 示例、深色、375 移动双站逐章核对，SDK compare 桌面/移动 **7/7**；契约 41→46（新增 vendor/ak/coordinatesType/autoSelectCurrentLoc/hideViewControl）、locale 118+runtime4、编辑器面板同步；新增 SDK 8 条；见 [完成验证规格](./component/form/2026-12-29-location-picker-completion-verify.md)。余差异：`gaode` 不支持（对齐 Amis 6.13 UI）、加载失败提示/空值不自动定位（Amis 自身 longitude 异常）、Vamis 浮层近底自适应上翻、`themeCss`/`wrapperCustomStyle`/`popOverContainer` 对象 prop 未接、宿主/深色 token 差。 | P0 |
| `uuid` | UUID 随机 ID | `/components/form/uuid` | `/zh-CN/components/form/uuid` | 进行中 | 80% | 对齐 Amis：不渲染可见输入（render null）；mounted 生成 UUID v4、`length` 截断、嵌套路径写入对象（不再扁平 name）、清空后重新生成。SDK 回归；双站注入核格式 / 长度 / 嵌套数据与无输入 DOM | P0 |
| `matrix-checkboxes` | MatrixCheckboxes 矩阵勾选 | `/components/form/matrix-checkboxes` | `/zh-CN/components/form/matrix-checkboxes` | 进行中 | 80% | 对齐 Amis 6.13.0 二维值 `matrix[列][行] = {...column,...row,checked}`（不再是 `row-col` 字符串）；`multiple`、`singleSelectMode: cell/row/column`（radio 不可反选）、`xCheckAll`/`yCheckAll` 及列/行半选、`rowLabel`/行描述、`source` 远程 rows/columns（URL 插值变化重拉、value 按 rows/columns 合并、reload API）、change 事件、clear/reset/setValue（`setData` 写回）/reload 动作。2026-12-29 双站逐章核过（桌面浅/深 + 375 移动，见 [验证规格](./component/form/2026-12-29-matrix-checkboxes-dual-site-verify.md)）：表格盒模型对齐 Amis（th 44 / 全选 49.5 / td 49.5、首末列 padding 12/10、16/10、checkbox 24×21 margin 5.5×8）；余全局深色 token、移动宿主 Page padding/移动字阶、json 排版、Spinner 加载遮罩与 themeCss 管道。 | P0 |
| `nested-select` | NestedSelect 级联选择器 | `/components/form/nestedselect` | `/zh-CN/components/form/nestedselect` | 进行中 | 80% | 多列级联单选/多选、`source` 数据域与远程（含 reload）、`searchable` 过滤、`onlyLeaf` / `withChildren` / `onlyChildren` / `cascade`、`checkAll`、`hideNodePathLabel`、`clearable`、change/focus/blur、clear/reset/reload/setValue；`cascader-select` 同渲染器；桌面多列宽度按 Amis `width/treeDepth`；`maxTagCount` + `overflowTagPopover`（桌面按宽度上限同时折叠、移动按 maxTagCount 换行铺开；溢出 chip 浮层含标题与剩余标签，支持浮层内删除）；移动端 `env.mobileUI`/窄屏切 PopUp 340 + Cascader（取消/确认 60px 顶栏 + 260px 三列/占位 tab、单选/多选/唯一叶子/父子聚合、勾选草稿确认提交、取消/遮罩丢弃）。2026-12-29 桌面 16 个文档示例/事件/动作双站逐章核对，深色 0 error，375 移动基础流程与 PopUp 几何（375×340、Cascader 373×338、tabs 353×260、tab 176.5×260、选项 174.5×33）和 Amis 一致；SDK compare 桌面 & 移动均 **16/16**，见 [完成验证规格](./component/form/2026-12-29-nested-select-completion-verify.md)。余差异：移动触发器宽度随 Vamis 移动表单宿主（223.9 vs Amis 180.7）、溢出浮层高度 177 vs 157（Vamis tooltip 内边距）、移动多选 maxTagCount 换行行数随宿主宽、移动滚动多列无惯性、深色 token 归全局。 | P0 |
| `input-number` | InputNumber 数字输入 | `/components/form/input-number` | `/zh-CN/components/form/input-number` | 已完成 | 100% | Amis 6.13 文档主路径已对齐：步进/精度/min-max、前后缀与千分位、单位、enhance、大数、resetValue / clearValueOnEmpty、native-number、change/blur/focus、clear/reset/setValue。单位桌面 Overlay / 移动 `VamisPopUp`，深色与 375px 已核；单位弹层键盘 / 整组焦点 glow、聚焦保留 `$111,111%`、enhance 24×32 / 12px、表单域 250ms 去抖已接。对照桌面 / 移动 **11/12**（P0 0，余 Amis 展示串探针）。`themeCss` 是工厂 CustomStyle，本页属性表未列，不挡 100% | P1 |
| `input-password` | InputPassword 密码 | `/components/form/input-password` | `/zh-CN/components/form/input-password` | 进行中 | 94% | `input-text` 别名；默认 `revealPassword` 显隐钮，`false` 关掉；`review` / `encrypt` 同时支持事件和组件动作，事件 `prevented` / `stopped` 均阻止切换。`readOnly` 落原生 readonly 与 `is-disabled` 皮，保留显隐钮、去掉清除钮；IME 合成结束才写表单。显隐钮 `20×14` / 图标 14 / 横内边距 3，输入内盒 `4×10` / native 23 与 Amis 实测一致。桌面 / 移动 **2/2**、深色 / 375px 已核。缺 `themeCss` | P0 |
| `picker` | Picker 列表选择器 | `/components/form/picker` | `/zh-CN/components/form/picker` | 进行中 | 99% | 默认 trigger 对齐 Amis 单输入框：tag 内嵌 × / label 点击 itemClick / picker icon，`size` 不锁宽，trigger 满值列。默认弹框按 Amis `Picker.buildSchema()` 生成 CRUD `mode: list`：500px 内容、42.5 行高、brand-10 / brand-4 选中行、15px 列表右缩；`value + primaryField` 回填已有选中，分页切换不覆盖完整 option，source 后到时会用完整 option pool 把 `{id}` 描述符 enrich 成 label；无 bulkActions 不显示普通计数，多选另显示 `Crud-selection`。`modalMode: drawer` 桌面 500px / header 54 / footer 57，375px 全宽；`overflowConfig.maxTagCount` / `displayPosition` / `overflowTagPopover` / `overflowTagPopoverInCRUD`、`itemClearable`、`strictMode`、`staticItemClick` 已接。`pickerSchema` 注入 checkOnItemClick / pickerMode / keepItemSelectionOnPageChange，完整 selectedItems 写回；`change` 写值前派发。CRUD `mode: table/list/cards` 均可通过 same selectedItems 桥接；`table` 的 `children` 行树默认折叠、单分支展开、多选级联，树表 375 / 深色已核；文档主 TOC、内嵌模式、visibleOn 与 maxTagCount 两节均已挂 live schema，mock `/api/mock2/crud/tree` 返回树行；sample 无 perPage 返回全量。对照桌面 / 移动 **8/9**（P0 0；余 1 为 Amis `${selectedValue}` 对比器读数差）。 | P0 |
| `input-quarter` | InputQuarter 季度 | `/components/form/input-quarter` | `/zh-CN/components/form/input-quarter` | 96% | 复用 InputDate：季度面板、YYYY [Q]Q（Q 格式化/解析/转义）、Picker 年列 ±100、窄屏季度日历；双站核。 | DatePart 精简 | P0 |
| `input-quarter-range` | InputQuarterRange 季度范围 | `/components/form/input-quarter-range` | `/zh-CN/components/form/input-quarter-range` | 96% | 复用 DateRange：双季度面板、YYYY [Q]Q、季度 ago/later 预设、禁用约束、窄屏 CalendarMobile 季度范围；双站核。 | DatePartRange 精简 | P0 |
| `radio` | Radio 单选框 | `/components/form/radio` | `/zh-CN/components/form/radio` | 进行中 | 92% | 主路径已对齐：Combo / input-table 整列互斥、trueValue/falseValue、option、change、clear/reset/setValue。圆点 16/内点 8/内缝 8/选项右缝 8；视觉隐藏的原生 radio 保留同名字段、Tab / 方向键语义与 `:focus-visible` 焦点环。`labelClassName` 落选项文案 span，required 错误走 FormItem level；桌面 / 深色 / 375px 已核。仅缺继承 FormItem 的 themeCss | P0 |
| `radios` | Radios 单选框 | `/components/form/radios` | `/zh-CN/components/radios` | 进行中 | 85% | options / source（变量与 API）/ selectFirst / autoFill / labelField / valueField / inline / columnsCount（数字与数组）/ optionType: button / 分组 / option.disabled+description+disabledTip / 静态展示 / change 事件 / clear·reset·reload·setValue 动作；themeCss（radiosControlClassName 等 6 组权重）与 wrapperCustomStyle 已接。 差异：disabledTip 走原生 title 提示；Amis 为 TooltipWrapper 悬浮气泡。；optionType: button 复用 Vamis 既有 Checkbox button 皮肤；Amis Radios 源码已把 level/btnActiveLevel 按钮分支注释，不新增映射。；columnsCount 行布局用 CSS Grid 行 + 单元 padding 对齐 Amis Grid（`_checks.scss` 的 `.RadiosControl .Checkbox` 竖向 6px 间距 / inline 16px 右距）；computed display 为 grid（Amis 为 flex），行/选项盒模型实测一致（仅文档宿主宽 2px 差）。 | P0 |
| `chart-radios` | ChartRadios 图表单选框 | `/components/form/chart-radios` | `/zh-CN/components/form/chart-radios` | 进行中 | 80% | 真 ECharts 饼图：dataset dimensions `[labelField, chartValueField || valueField]`、cxd chartTheme 调色板、legend top 10 / series pie top 30，点击扇区写值并走 OptionsControl change 事件；选中高亮 dispatchAction highlight/downplay，showTooltipOnHighlight 追加 showTip；静态显示 `标签：占比%`（两位小数）。 差异：ECharts 5.6.0（Amis 文档站锁 5.5.1），只移植 cxd 主题的饼图调色板；深色下未切独立图表底色/坐标轴主题 token。；Amis ChartRadios 无 themeCss / registerTheme 字段；不适用自定义皮肤表。 | P0 |
| `input-rating` | InputRating 评分 | `/components/form/input-rating` | `/zh-CN/components/form/input-rating` | 进行中 | 85% | 半星按星宽左右半判定、allowClear 再次点击清除、colors/texts 按界限分段着色与提示、char 自定义字符、inactiveColor、textPosition left/right、readOnly/disabled、count 表达式与 100 上限、允许清除/clear/reset/setValue 动作；补键盘 Arrow/Home/End/Enter·Space 与 aria radiogroup/radio。 差异：默认颜色用 Vamis 色阶 token（level2/3/5 = neutral-text-6/5 + warning-5），近似 Amis cxd 字面量 `#abadb1/#787b81/#ffa900`；inactive 用 neutral-text-8（`#e8e9eb` vs Amis `#e7e7e8`）。；默认字符用 VamisIcon star；Amis 用内联 SVG icon。；tipFormatter / onHoverChange 为函数型 React prop，JSON schema 无对应字段。 | P0 |
| `input-range` | InputRange 滑块 | `/components/form/input-range` | `/zh-CN/components/form/input-range` | 进行中 | 88% | 单/双滑块同轨（pointer 点击/拖拽、键盘方向/Home/End）、min/max/step 表达式、小数精度、parts（数字/数组）与 showSteps 节点、marks（百分比键/样式对象/SchemaNode）、tooltipVisible/tooltipPlacement、showInput/showInputUnit、clearable、unit、joinValues/extractValue 风格（数组 / 字符串 / 对象）、extraName、focus/blur/change、clear/reset/setValue。 差异：tipFormatter 仅函数 prop；JSON 只走 tooltipVisible 布尔。tooltipPlacement: auto 固定按 top 放置。；Amis onAfterChange 是组件 prop 回调而非 schema 事件，Vamis 同不新增事件名。 | P0 |
| `input-repeat` | InputRepeat 重复频率 | `/components/form/input-repeat` | `/zh-CN/components/form/input-repeat` | 进行中 | 80% | options 频率串（默认 hourly,daily,weekly,monthly）/ placeholder、频率到范围映射（secondly/minutely 1..60 step5、hourly 1..24、daily 1..30、weekly/monthly 1..12、yearly 1..20）、写值 `freq:count`、change、clear/reset/setValue；select 占位样式与 caret。 差异：下拉用原生 select + 样式化 caret，选项菜单为浏览器原生（Amis 是 amis-ui Select ListMenu / 搜索）；宽度/高度/字体实测对齐 Amis。；移动端未切 Amis PopUp；LANG 中文标签与 Amis 源码一致硬编码。 | P0 |
| `input-rich-text` | InputRichText 富文本 | `/components/form/input-rich-text` | `/zh-CN/components/form/input-rich-text` | 进行中 | 25% | **精简**：多行文本，未接 TinyMCE/Froala（设计非目标） | P0 |
| `select` | Select 下拉框 | `/components/form/select` | `/zh-CN/components/form/select` | 已完成 | 100% | 主路径已对齐：分组 Transfer 检索框 / 小复选框 / 多选 tag hover tooltip / 按宽度 `+ N ...`、溢出标签表格、`menuTpl`、`searchable` / `filterOption` / `searchApi`、`overlay`（含移动端 `height` 默认 320）、全选、`autoComplete` mock、focus/blur；`searchable` 或 `autoComplete` 时各模式及移动端统一延迟聚焦检索框，下拉仍打开时 blur 恢复，`searchApi` 单独存在不抢焦点。移动端 `VamisPopUp` 底部滑入（普通单选才滚轮 itemHeight 40 + `menuTpl` slot 居中；普通多选右侧勾不是左侧 Checkbox，行高 37px 内层 `content-box` 1px 以免 100% 缩放丢线；`searchable` 在上方；`selectMode: group` 组头 12 / 子项 24；确认才写入；箭头朝右不翻转）。桌面平铺选项虚拟列表已接（`virtualThreshold` 默认 100 / `itemHeight` 默认 32，视口 266；分组菜单已按统一行序列虚拟化）；TransferDropDown 选择内容区统一 `350px` 上限。`creatable` 新增入口固定在 Popover 顶部，候选列表单独滚动（Vamis 有意差异）。各 mode multiple 复选框共用 14×14 / icon 12 / 2px 圆角；checkbox 到 label 的间距统一以级联多选为基准固定 8px；Amis 各结构原值不同，这是 Vamis 的显式一致性优化。`selectMode: tree` 通过共享 `useTreeState` + `SelectTreePane` 复用 `TreeBranch`，支持单选 / 多选 / 搜索 / 全选 / `onlyChildren` / 移动草稿 / 节点 `deferApi` 与 `deferLoadFinished`，不挂完整 TreeSelect。`selectMode: table` 使用独立 `SelectTablePane` 复用 Table / Checkbox 原语，支持 columns、单选、多选、禁用行、表头全选、移动草稿、单一滚动宿主和行窗口虚拟化；列 schema 可走 SchemaRenderer，已选行不受 `hideSelected` 裁掉。`selectMode: chained` 使用独立 `SelectChainedPane` 走三列索引路径，父节点只展开、叶子才写值，多选全选只取叶子，列窗口虚拟化已接；已补 `children: []` 分支、`subTitle` / 单列 placeholder、`option.className` / `optionClassName` 与 label + tip；deferred 父列、加载态与单节点 Spinner 已接，级联已知功能缺口清零；`showInvalidMatch`、`mobileClassName`、事件 / 动作、值序列化矩阵和关联 source lifecycle 已逐项验收；剩余对照差异均为已核实的 Amis 空渲染 / 探针项，P0 0。`defaultSelectedIndex` 属 TabsTransfer option，Amis Select 未透传，不计 Select 缺口。`selectMode: associated` 使用 `SelectAssociatedPane`，左栏 list/tree 本地值、`leftDefaultValue`、`options[].ref` 匹配、左右树 deferred 回写、人员 source + 右栏列表 deferred、右栏 table/tree/chained/list 分派、200px 栏高及两项空态、右根树回写父层、默认列表 multiple 复选框和重开恢复 `leftDefaultValue` / 默认树展开已接；总公司 / 部门 A/B/C / 子部门全部 `ref/dep` 路径已核。`searchResultMode` / `searchResultColumns` 已接搜索结果面板覆盖与恢复。Select 新增 / 编辑打开 Dialog；`addConfirm` / `editConfirm` / `deleteConfirm` 已接，payload 与 Amis 对齐，事件先于本地写入和 CUD API，`preventDefault()` 可完整阻断；source 无 `addApi` 保留临时选项，source 成功 CUD 后重载并同步值。 | P0 |
| `input-sub-form` | InputSubForm 子表单 | `/components/form/input-sub-form` | `/zh-CN/components/form/input-sub-form` | 进行中 | 82% | 单/多值 ResultBox 值项、弹层表单编辑（overlay dialog 草稿、确认/取消）、add/edit/remove、minLength/maxLength、addable/removable、draggable（SortableJS）、addButtonText/addButtonClassName/itemClassName/itemsClassName、labelField、btnLabel 模板、placeholder、draggableTip（显式配置才显示）、静态显示、clear/reset/setValue。 差异：移动端仍用 Dialog 而非 Amis PopUp 底部弹层；showErrorMsg 通过 overlay dialog 状态展示。；Amis 源码 scaffold 字段不在文档属性表，Vamis 未实现；弹层编辑走 Vamis overlay dialog，与 Amis render(modal) 等价但 DOM 根不同。；修复 Form inheritData:false 父域同步把表单自有字段覆盖回旧值的根因（syncInheritedParentData 跳过 ownNames），否则弹层 confirm 前输入会回退。 | P0 |
| `switch` | Switch 开关 | `/components/form/switch` | `/zh-CN/components/form/switch` | 进行中 | 93% | 主路径已对齐：`trueValue` / `falseValue`（宽松相等，默认 true/false）、`option` 右侧说明、`onText` / `offText`（字符串 / IconSchema / SchemaCollection）、`size` sm/md（44×20 / 28×16，滑块 16/12 + 2px 边、30 圆角，`--switch-*`）、`loading` / `loadingOn`（不可操作，转圈画在滑块位）、`change`、`clear` / `reset` / `setValue`（`componentId` 按 id 跨数据域，form 外按钮可点 form 内；`componentName` 沿父链）、静态态。原生 checkbox 的 `:focus-visible` 把共享 focus ring 画在开关轨道；深色 / 375px 已核。文档按 Amis 章节改写（含 `id` + `componentId` 动作示例、`loadingOn` + ajax 异步链），属性 / 事件 / 动作表齐全。对照桌面 **14/14**、移动 **14/14**（P0 0）。缺 `themeCss` | P0 |
| `static` | Static 静态展示 | `/components/form/static` | `/zh-CN/components/form/static` | 已完成 | 100% | 主路径已对齐：`value` / `name` 数据域映射、`text` / `tpl`、`static-xxx` 泛型、`copyable`、`popOver` 右侧、`quickEdit`（共享 `QuickEditHost`：默认 PopOver 铅笔、`type` / `mode: inline` / `saveImmediately.api`；文档 `number` → `input-number`）、`borderMode`、空值 `-`。文档按 Amis 章节改写。`themeCss` 是工厂级 HOC，不计本页缺口。复制走共享 `CopyableHost`（Amis `HocCopyable`：默认 copy SVG + `Copyable.tip`）；Table / CRUD 单元格已同接 `QuickEditHost` / `CopyableHost`，不再有私有编辑器 | P1 |
| `input-table` | InputTable 表格 | `/components/form/input-table` | `/zh-CN/components/form/input-table` | 进行中 | 80% | 能行内编辑，单元格 `radio` 支持整列互斥；无 type 列按 quickEdit 推断；`addable` / `removable` / `editable` 与显式 operation 列合并。`needConfirm` 对新增和已有行都走草稿，确认才写表单；`addApi` / `updateApi` / `deleteApi` 失败不 persist。行内校验、min/max、列 unique、稳定行 key 已接。公开动作 `add` / `addItem` / `deleteItem` / `clear` / `reset` / `initDrag` / `cancelDrag` 已接。`perPage` 分页与扁平拖拽已接。内层套 `.vamis-table-wrap`：默认列宽拖拽（thead 不建 stacking、序号 50px + resizer、拖后保持 auto + col min-width）、`copyable` / `showIndex` / 前端过滤排序、`childrenAddable` / 嵌套兄弟拖拽、`rowClick` 家族与 Table `deferApi` 子行懒加载已接。Combo 单元格走 Combo / FormItem 自己的盒模型吃满剩余列宽，内层输入保留 `--form-item-gap`，不再给表格写一套 Combo CSS。确认态无 type 列走 PlainField（空值 `-`），不再用 FormItem static 撑高行。桌面 / 移动 **8/48**（P0 0，40 条为探针噪声）；逐章节双站已核，剩余为全局 helper 色差（`bg-success` 走 `--success`） | P0 |
| `input-tag` | InputTag 标签选择器 | `/components/form/input-tag` | `/zh-CN/components/form/input-tag` | 进行中 | 85% | options/source、optionsTip、默认下拉建议（focus + 过滤）、dropdown:false 静态建议、回车/分隔符添加、Backspace 删末项、blur 提交草稿、enableBatchAdd + separator、max/maxTagLength 校验、maxTagCount 按宽度折叠 + overflow 浮层、clearable；joinValues/extractValue/delimiter、focus/blur/change、clear/reset/reload/setValue。 差异：折叠数量按容器宽度与输入框 28% 预留估算（Amis AutoFoldedList 逐项 DOM 实测 + ResizeSensor 动态增减）；字体加载/窄容器时可见标签数可差 1–2 个（本次桌面实测 Vamis 8 个、Amis 9–10 个）。；overflowTagPopover 只做固定 hover 浮层，未消费全部 TooltipWrapper 属性；移动端未切 Amis PopUp 底部弹层。；建议项未做键盘上下高亮选择（Amis Downshift）；onInputValidateFailed 是函数 prop，不在 JSON schema。；自动折叠只对 maxTagCount>0 生效（对齐 Amis ResultBox），普通多标签仍自动换行。 | P0 |
| `input-text` | InputText 输入框 | `/components/form/input-text` | `/zh-CN/components/form/input-text` | 进行中 | 95% | 主路径已齐（addOn/清值/计数/边框/事件动作）；hover 走 `--primary`、half 保留圆角、addOn 1px 竖缝；focus 3px glow 包整组；选择器 CONTAINS 排序+高亮，贴输入框 `VamisOverlay`（窄屏也是）；`creatable:false` 单选聚焦仍显示 `TextControl-value`（draft 为空或未输入时，2026-12-23 双站注入核 value 盒 51.36×21 对齐）；多选 tag 小叉 `VamisClose`、label 60px 才省略；`revealPassword` / `review` / `encrypt`、`readOnly`、IME 合成态与 Amis 内盒对齐；`source` reload Spinner。桌面 / 移动 **24/24**。余 `themeCss` 全局 | P0 |
| `textarea` | Textarea 多行输入框 | `/components/form/textarea` | `/zh-CN/components/form/textarea` | 进行中 | 92% | 主路径已对齐：`minRows` / `maxRows` 自适应高度（默认 3/20）、`trimContents` 失焦裁剪、`readOnly`、`showCounter` / `maxLength`、`clearable` / `resetValue`、`borderMode`、静态 `multiline-text`；`change` / `focus` / `blur`、`clear` / `reset` / `focus` / `setValue`。桌面 counter 为整条底部覆盖层，textarea 计数态底 padding 23；readOnly 使用 disabled 皮并保留 clearable；reset 后聚焦；375px 无边框、card 底、16/24。清空高度 0.2s 过渡，Ctrl/⌘+Z 撤销（Vamis 增强）。对照桌面 / 移动 **8/8**（P0 0）。仅缺 `themeCss` | P0 |
| `input-time` | InputTime 时间 | `/components/form/input-time` | `/zh-CN/components/form/input-time` | 96% | 复用 InputDate：桌面时间列自适应 HH:mm/HH:mm:ss、confirm、timeConstraints、窄屏轮播；双站核。 | `input-date` 别名，已接时间面板与窄屏滚轮；桌面仍是下拉，时间约束未齐 | P0 |
| `input-time-range` | InputTimeRange 时间范围 | `/components/form/input-time-range` | `/zh-CN/components/form/input-time-range` | 96% | 复用 DateRange：桌面双时间列、窄屏 fallback、timeConstraints、结束早于开始禁用确认、animation、popOverContainerSelector；双站核。 | 已注册 | P0 |
| `transfer` | Transfer 穿梭器 | `/components/form/transfer` | `/zh-CN/components/form/transfer` | 已完成 | 100% | `selectMode` 的 list/table/tree/chained/associated 已接，`mode` 为兼容别名；基础 list 按 Amis `GroupedSelection + ResultList` 对齐双栏、固定 300px / 上限 400px、统计、header checkbox、分组、option checkbox、checked 保留、清除和单项移除。table 复用 `SelectTablePane`，消费 `columns`、行 checkbox 与虚拟窗口；tree 复用 `SelectTreePane`，节点 checkbox、展开、query、虚拟窗口和 `initiallyOpen` / `autoCheckChildren` / `onlyChildren` 已接。`searchApi` 按 term debounce 请求并支持搜索分页；`searchResultMode` 覆盖 list/table/tree/chained，table 使用 `searchResultColumns`，远程搜索清空后恢复基础选项。`resultSearchable` 按 label / value 过滤；结果树只搜已选叶子、保留祖先并支持 clear。`resultListModeFollowSelect` 的 table 结果使用共享表格原语和 columns，tree 无 defer 时使用独立结果树并过滤未选分支。chained / associated 复用共享 pane，支持 source 信封；可选项统计与全选按 Amis 过滤 disabled / `valueField === undefined` 的组描述符，关联 defer 占位不再写 `undefined`。文档示例与 Amis 章节重排，编辑器补全与属性表列全 `AMISTransferSchemaBase`。`change` / `selectAll` 与五项动作已接。`showArrow`、`menuTpl` / `valueTpl`、`showInvalidMatch`、与 Cards / Tabs 共用的 SortableJS 结果拖拽、API / 数据域变量分页已接；`perpage` 通过受控 Select 显示和切换每页条数。未匹配已选值保留并可按配置标红，完整 option 值会还原 label。list / table / tree 实际滚动宿主在内容溢出时使用应用层 `VamisScrollbar`。375px 双栏换成堆叠、间距 0、pane 去固定最小高，搜索框对齐 Amis 无外框下划线。对照桌面 / 移动 **17/20**（P0 0；余 3 为 Amis `rendered:false` 探针） | P0 |
| `transfer-picker` | TransferPicker 穿梭选择器 | `/components/form/transfer-picker` | `/zh-CN/components/form/transfer-picker` | 进行中 | 80% | 弹层草稿隔离（确认才写、取消丢弃）、结果框 chips/placeholder/关闭标签、pencil、pickerSize / borderMode、maxTagCount 宽度+上限折叠 + `overflowTagPopover` 浮层（标题/剩余标签/浮层内删除）、focus/blur/change、clear/reset/setValue、动态 `source`（变量/API 预加载，初始结果框即显示标签，弹层复用已加载 options 不重复请求）；弹层内复用 Transfer 全模式（list/table/tree/chained/associated、search/sortable/defer）；移动 `env.mobileUI` 切无边框结果框（右箭头、无 pencil）+ `VamisPopUp` 400（60px 取消/确认顶栏、Transfer 纵向滚动布局、确认/取消/遮罩草稿语义）。2026-12-29 桌面 5 个文档示例/事件/动作双站逐章一致（弹层 500×544 / custom 500×444、pickerSize 生效），深色 0 error，375 移动两站弹层几何（375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、取消/确认 52×32）与流程一致；SDK compare 桌面/移动均 **5/5**，见 [完成验证规格](./component/form/2026-12-29-transfer-picker-completion-verify.md)。余差异：移动触发器宽度随 Vamis 移动表单宿主（223.9 vs 180.7）、弹层内树首行 y 偏约 3.5px/面板宽 1px、深色 token、全局主题。 | P0 |
| `tabs-transfer` | TabsTransfer 组合穿梭器 | `/components/form/tabs-transfer` | `/zh-CN/components/form/tabs-transfer` | 进行中 | 80% | 顶层 tabs（label/title、visible:false、children、selectMode/searchable/columns/onlyChildren/autoCheckChildren/initiallyOpen/defaultSelectedIndex/leftMode）、Amis line Tabs 头部皮肤、每 tab 独立 Transfer 复用、跨 tab 值合并、tab-change 事件（可 preventDefault）、左右标题/清空/统计关闭（statistics:false）、静态显示。 差异：基础树态左/右面板高度约小 18–21px（复用既有 Transfer 树/列表行密度差异；其余 tab 标题 40px、清空文案、tabs 背景 #f7f8fa、搜索边距 8px 已对齐 Amis _transfer.scss）。；切 tab 会 remount 当前 Transfer（重置该 tab 局部搜索/滚动）；顶层 source 不走外层拉取（文档懒加载走 children deferApi）。；TabsTransfer 不输出左侧「可选项」标题与统计（对齐 Amis content 直接替换 renderSelect）；移动端沿用桌面布局。 | P0 |
| `tabs-transfer-picker` | TabsTransferPicker | `/components/form/tabs-transfer-picker` | `/zh-CN/components/form/tabs-transfer-picker` | 进行中 | 80% | 独立 TabsTransferPicker 渲染器（薄包装 `TransferPicker tabs`）：弹层草稿内复用 TabsTransfer（Tab 配置/切换/搜索/选择；tree/list/chained），确认提交、取消丢弃，结果框 chips/placeholder/关闭标签/叶子解析（不带宽路径前缀）、pencil、pickerSize（`md` 弹层 800 生效）、borderMode、`maxTagCount`/`overflowTagPopover`（宽度+上限折叠、浮层标题/剩余标签/删除）、`source` 变量/API 预加载（初始框显示叶子标签、弹层不重复请求）、focus/blur/change、clear/reset/setValue；弹层标题左对齐、页签字号 14/间距/选中态对齐 Amis；移动 `env.mobileUI` 切无边框结果框（右箭头、无 pencil）+ `VamisPopUp` 400（60px 取消/确认顶栏、TabsTransfer 纵向滚动、页签切换、草稿确认/取消/遮罩）。2026-12-29 桌面 4 个文档示例/事件/动作双站逐章一致（`pickerSize: md` 弹层 800×544、成员/角色/部门页签切换、选诸葛亮结果 `诸葛亮(zhugeliang)`、clear/reset/setValue），深色 0 error；375 移动两站弹层几何（375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、页签 x22/69/132 y482 h31、按钮 52×32）与跨页签确认/取消流程一致；SDK compare 桌面/移动均 **4/4**，见 [完成验证规格](./component/form/2026-12-29-tabs-transfer-picker-completion-verify.md)。余差异：移动触发器宽度随 Vamis 移动表单宿主（223.9 vs 180.7）、弹层内两栏 1px 网格差、页签按钮盒宽差 3px（外距一致）、移动树首行 y 偏约 1px、深色 token、全局主题。 | P0 |
| `input-tree` | InputTree 树形选择框 | `/components/form/input-tree` | `/zh-CN/components/form/input-tree` | 已完成 | 100% | Amis InputTree 6.13 属性 / 事件 / 动作表逐项核完。多选 / 半选、SearchBox、内联与 Dialog CUD、勾选矩阵、defer、节点路径、itemActions、虚拟列表、`change` / `itemClick` / `staticItemClick` / CUD / `deferLoadFinished`、完整动作表、根节点、长度限制、空态、heightAuto / className / highlightTxt / collapsed / unfolded 已接；inline CUD 输入按 24px 控件 + 上下 4px 收进 32px 树行，focus glow 不外溢。Amis 源码未消费 `toolbar`，也未透传 `draggable` / `itemHeight`，不计缺口。对照桌面 / 移动 **26/31**（P0 0，余 Amis 空渲染探针） | P0 |
| `tree-select` | TreeSelect 树形选择器 | `/components/form/treeselect` | `/zh-CN/components/form/treeselect` | 已完成 | 100% | Amis TreeSelect 6.13 属性 / 事件 / 动作表逐项核完。下拉走 `VamisOverlay`，移动端 `VamisPopUp`；复用 InputTree 面板；`searchable` 在 ResultBox 触发器内；`source` / `autoComplete`、`menuTpl` / `iconField`、节点路径、`itemActions`、虚拟列表、`hideRoot` / `rootLabel` / `rootValue`、`minLength` / `maxLength`、`optionsPlaceholder` 已接；事件含 `change` / `focus` / `blur` / `itemClick` / `staticItemClick` / `addConfirm` / `editConfirm` / `deleteConfirm` / `deferLoadFinished`；动作 `clear` / `reset` / `reload` / `setValue` / `add` / `edit` / `delete` 已接。`reset` 按 Amis 源码优先 pristine，`clear` 使用 `resetValue`；`heightAuto` / `itemHeight` 在 6.13 未实际透传，不计缺口。对照桌面 / 移动 **14/16**（P0 0，余 Amis 空渲染探针） | P0 |
| `input-year` | InputYear 年输入 | `/components/form/input-year` | `/zh-CN/components/form/input-year` | 96% | 复用 InputDate：年面板、YYYY、Picker、窄屏年历；双站核。 | DatePart 精简 | P0 |
| `input-year-range` | InputYearRange 年份范围 | `/components/form/input-year-range` | `/zh-CN/components/form/input-year-range` | 96% | 复用 DateRange：双年面板、YYYY、本地化 decade 标题、shortcuts/ranges、窄屏 fallback；双站核。 | DatePartRange 精简 | P0 |
| `json-schema` | JsonSchema | `/components/form/json-schema` | `/zh-CN/components/form/json-schema` | 进行中 | 80% | 递归 JSON Schema 表单：object/required 星号与静态标签、提示式键输入（失焦标题/聚焦字段名 + 本地下拉建议；`additionalProperties:false` 筛选 Select）、新增/改名/删除、additionalProperties、嵌套 object/array 折叠、items 增删与 minContains/maxContains、string/number/integer/boolean switch/enum/null/default 写值；`schema` 支持对象/JSON 字符串/`${}` 表达式/远程 URL（`requestApi` GET + loading 标记 + 竞态丢弃）；`formula` 契约属性与标量字段 InputFormula input-group（复用 FormulaEditor 1100×604、变量/函数/运行、数字 placeholder 与 number 写回）；非法键经递归校验上下文 + 组件 `validateControl()` 返回 `JSONSchema.key_invalid`；删除按钮 32×32、添加 22 高、建议浮层/Formula 移动 padding 清零对齐 Amis；编辑器专用面板 Schema 组含 formula JSON 控件。2026-12-29 桌面 4 示例（基本/复杂/公式/远程）提交值双站逐章一致、深色 0 error、375 移动无溢出、SDK compare 桌面/移动 **4/4**；见 [完成验证规格](./component/form/2026-12-29-json-schema-completion-verify.md)。余差异：键提示输入单层 150×32 vs Amis 外层+内层 128×22、`additionalProperties:false` 原生 Select vs Amis 自定义 Select、formula 原生 input vs Amis NumberInput/CodeMirror 单行、远程无 spinner/错误条、深层 required 运行时不校验（Amis 同）、非文档 React 扩展 props 未接、`themeCss`/`wrapperCustomStyle` 未接、宿主/深色 token 与 debug 排版全局差。 | P1 |
| `json-schema-editor` | JsonSchema Editor | `/components/form/json-schema-editor` | `/zh-CN/components/form/json-schema-editor` | 进行中 | 80% | 独立 `JsonSchemaEditor` 渲染器：object/array/标量结构化编辑（key/title/type/required 增删改、properties 嵌套、array items 递归、definitions 预设类型 `$ref` 展开、disabledTypes 默认禁 null、rootTypeMutable/showRootInfo）；`enableAdvancedSetting` + `advancedSettings` 高级设置弹窗（500px Modal 对齐 Amis：字段名*/是否必填/名称/描述/默认值 + 按类型 SchemaRenderer 自定义字段，隔离 draft 写回/空值删除）；`mini` 紧凑模式（行信息标题+类型、全宽添加 300/216×30、添加/编辑详情弹窗含字段类型 Select、重复/空键校验、移动/深色）；`placeholder` 五占位合并（显式空串保留）；契约属性 40→44、locale 110、编辑器专用面板同步。2026-12-29 桌面 6 示例/提交值双站逐章、深色 0 error、375 移动无溢出、SDK compare 桌面/移动 **6/6**；见 [完成验证规格](./component/form/2026-12-29-json-schema-editor-completion-verify.md)。余差异：原生 select vs Amis 自定义 Select、弹窗高度少约 8.5px/标签星号位置/关闭 sr-only、Mini 高级字段 Amis 自动探针未落库（Vamis 写入）、formMode/renderExtraProps 等非文档扩展不接、themeCss/wrapperCustomStyle 未接、宿主/深色 token 与 debug 排版全局差。 | P2 |
| `input-signature` | InputSignature 签名面板 | `/components/form/input-signature` | `/zh-CN/components/form/input-signature` | 进行中 | 80% | Canvas 签名面板：Pointer + DPR 坐标缩放、二次曲线平滑笔画、撤销/清空/确认；`width`/`height`/`color`/`bgColor`/`readOnly`；按钮文案与 Amis 源码全部图标覆盖字段（`clearBtnIcon`/`undoBtnIcon`/`confirmBtnIcon`/`embedConfirmIcon`/`ebmedCancelIcon`/`embedBtnIcon`，默认 `close`/`undo-normal`/`full-screen`/`fas fa-pen`）；内嵌 `embed` 按钮/预览/删除 + 全尺寸 Modal（1290×940、画布 1240×580、footer/overlay 对齐 Amis）与弹内全屏切换（row-reverse+旋转工具栏、footer 隐藏、右侧取消/确认）；`uploadApi` 以上传 PNG 的 form-data `file` 字段并回写 `value||url||data`，loading spinner，失败写 `''` + `env.alert`；移动 UA `<768px` 内嵌自动全屏、普通 375 弹窗 30px inset/footer 44px；全屏确认 -90° 旋转导出；`change`（payload dataURL/上传结果，prevented 阻断写值）+ 3 宿主鼠标事件。2026-12-29 桌面 5 示例与 Amis 5 示例逐章双站一致、深色 0 error、375 移动与移动 UA 核对；SDK compare 桌面/移动 **5/5**；见 [完成验证规格](./component/form/2026-12-29-input-signature-completion-verify.md)。余差异：smooth-signature vs 自实现二次曲线（dataURL 字节略差）、非内嵌全屏 Vamis 固定浮层 vs Amis 容器 row-reverse 且 ResizeSensor 高度自增循环（不复刻）、宿主 2px 宽/画布边框 token/画布 200 vs 201.5 高、弹窗 sr-only 标题、`embedBtnLabel` 作者文案优先 vs Amis JSX 优先级、`themeCss`/`wrapperCustomStyle` 未接、`readOnly` Vamis 扩展。 | P0 |
| `input-verification-code` | InputVerificationCode 验证码 | `/components/form/input-verification-code` | `/zh-CN/components/form/input-verification-code` | 进行中 | 80% | 对齐 Amis 6.13.0 `VerificationCode`：`length`（默认 6）、`masked` 密码、`separator` 表达式（index/character，支持 null 跳过）、单格输入、粘贴从当前格填充、Backspace 删除前移、单击首空聚焦、填满自动失焦并派 `finish`、`change` 事件、readOnly/disabled、clear/reset/setValue；分格输入盒 35×31 对齐。2026-12-29 修复无 `name`（文档 `finish`/`change` 事件示例）时无内部状态导致逐格输入不保留与事件不触发，禁用格底色对齐 Amis；文档全部章节桌面浅/深与 375 移动双站核过，见 [验证规格](./component/form/2026-12-29-input-verification-code-completion-verify.md)。余全局文字色 / 禁用色 / 深色 Input 皮肤 / 移动字阶差与 `themeCss` 管道。 | P0 |

---

## 数据展示（2/44，均 84%）

| type | 文档 | vamis 文档 | amis 文档 | 状态 | 进度 | 原因 | P |
|------|------|------|------|------|------|------|------|
| `crud` | CRUD 增删改查 | `/components/crud` | `/zh-CN/components/crud` | 进行中 | 80% | 文档基本用法对标 Amis：`api` + sample 列（engine/browser/…）+ operation 详情/删除。operation 按钮逐项进入 `SchemaRenderer`，共用 `visibleOn` / `hiddenOn` / `disabledOn` 与 `runAction`，不再由手写 `runColumnAction` 绕过动作传播；AJAX 默认刷新内部 `crudTarget`。桌面 **72/93** / 移动 **72/93**（P0 0，21 条既有对照失败基线）。`mode: cards` 的 headerToolbar 注入 Cards-toolbar（默认 bulkActions）。补 `mode: list` 的 Amis ListItem 行盒模型、`pickerMode` single/multiple 整行选择、`value + primaryField` 选中回填、多选 `Crud-selection`（已选统计 / 标签删除 / 清空 / 收纳浮层）、`getData().selectedItems`、无 API 本地分页与远程 API 翻页都保留完整 selected option，不把旧标签退化为 id/value。`footerToolbar` 支持 statistics / pagination / 自定义节点，保留作者 `layout` 与 `showPageInput`。`mode: table` 的 `children` 行树按 Amis 默认折叠、单分支展开、父/子级联选择，并复用 core `tableBuildRows/tableFlattenRows`。`columns-toggler` 支持显式工具栏节点和 `columnsTogglable` auto 注入。底栏 40px float+clearfix；切页表格区 `Spinner overlay`。toolbar 高走 `--crud-toolbar-h`（紧凑 30 / 舒适 36）。补 `loadDataOnce` / `syncLocation` / quickEdit / 表达式 matchFunc；2026-12-22：补 `env.trusted` 下的 JS 函数 `matchFunc` + `matchSorter` 兼容子集 + 默认列过滤回退、`quickSaveApi` 批量与 `quickSaveItemApi` 即时保存（未提交栏 / 失败回滚 / 刷新目标 / 事件取消）、table 模式 `headerToolbar` / `footerToolbar` 全部内置关键字（bulkActions、statistics、pagination、switch-per-page、load-more、filter-toggler、export-csv、export-excel、reload、columns-toggler）与 `CrudPerPageSelect`；双站实测见 [verify spec](../specs/component/display/2026-12-22-crud-match-quicksave-toolbar-verify.md)。2026-12-22：单元格接共享 `CopyableHost`（`col.copyable` 默认 `${name | raw}`、`content` / `tooltip` 模板）并与 `QuickEditHost` 同格（快编外、复制内）；列复制活示例与 Amis table.md 同 schema；见 [Host/值管线 verify spec](../specs/component/display/2026-12-22-table-crud-hosts-pipe-verify.md)。仍缺 `autoGenerateFilter`、列拖拽排序（`drag-toggler`）、列头 searchable/filterable 弹层、cards/list 工具栏关键字扩展与 Table 自身 quickSaveApi | P0 |
| `table` | Table 表格 | `/components/table` | `/zh-CN/components/table` | 进行中 | 95% | 2026-12-20：补 `reUseRow`（默认按位置复用 / `false` 强制重置 / `match` 按 `__id`，对齐 Amis `TableStore.replaceRow`）与 Table / CRUD 工具栏 `export-excel` / `export-excel-template`（exceljs 按需加载；columns / exportColumns / rowSlice / api / filename / 模板；修正 Amis 模板下拉列偏移）。按 TODO 对 Table 逐章节做浅色 / 深色双站核对并留证据（见 [verify spec](../specs/component/display/2026-12-20-table-reuse-export-dark-verify.md)）；对照桌面 **65/65**（2026-12-20，P0 0）。2026-12-22：`TableCellBody` 私有 input/select/textarea 与复制 link 迁到共享 `QuickEditHost` / `CopyableHost`（`vamis-table__edit*` 删除；`mode: inline` + discard 后重挂 draft；`saveImmediately: true` 不进修改栏；见 [Host/值管线 verify spec](../specs/component/display/2026-12-22-table-crud-hosts-pipe-verify.md)）。仍缺 `quickSaveApi`、`persistKey` 列顺序恢复、虚拟窗口 + 固定列 + Footable 组合专项；未到 100% | P0 |
| `table2` | Table2 表格 | `/components/table2` | `/zh-CN/components/table2` | 进行中 | 86% | 2026-12-24 对照 Amis 6.13.0 `renderers/Table2` + `amis-ui Table` + 文档 77 示例补齐：rowSelection（selectedRowKeysExpr/menu/maxKeep/disableOn/树级联）、expandable（四种 position/expand 动作/展开行类名）、树形行（childrenColumnName/indentSize）、多级表头（任意层级 rowSpan/colSpan/fixed 继承）、rowSpanExpr/colSpanExpr 合并、scroll.x/y + sticky、同层拖拽排序（orderChange/放弃快照）、headSummary/footSummary（多行/colSpan/fixed）、resizable、columnsTogglable auto（顶层列阈值）+ 自定义 icon、排序/筛选/搜索及事件、copyable/popOver/remark/itemBadge/itemActions、quickEdit 弹层/内联/多字段/批量 quickSaveApi/即时 quickSaveItemApi/失败保留/quickSaveSubmitted、动作 select/selectAll/clearAll/setValue/expand 与 setData。复用 TableCellBody/TableHeadSearch/TableHeadFilter/ColumnToggler/BadgeHost 与 core table.ts/table2.ts 纯函数。`pnpm typecheck` 0；core table2 20 条、SDK table2-ui 14 条；真实双站桌面浅 22 例 + 深 16 例 + 375 浅 11 例截图/计算样式，差异表见 [验证规格](./component/display/2026-12-24-table2-completion-verify.md)。余：Property 依赖组件形态、scroll.x/y 列宽分配差（Amis 源依据）、全局深色色阶、itemCheckableOn/checkOnItemClick/autoFillHeight/lazyRenderAfter/persistKey/filterable.source/themeCss | P2 |
| `table-view` | Table View 表格视图 | `/components/table-view` | `/zh-CN/components/table-view` | 进行中 | 80% | 对照 7 例盒模型已齐：边框/内边距 token、colspan/rowspan（缺省不再写成 0）、caption 居中。2026-12-24 编辑器已支持 trs[].tds[].body 节点树与空单元格占位拖入（验证见验证规格）；不复制 Amis editor 单元格 resize/拆分 | P0 |
| `calendar` | Calendar 日历日程 | `/components/calendar` | `/zh-CN/components/calendar` | 进行中 | 95% | 周一 7 列紧凑月历，与 input-date 共用 DateCalendarPanel。SVG 箭头；点年/月切换（窄屏 取消/确认）；点击日程点弹出内容（默认 dialog，可 scheduleAction）。largeMode 跨日连条；后一天透明占位可点，payload 是当天重叠日程。面板 `--cal-*`（深色跟 Select 菜单）。2026-12-24 已补 change/click/mouseenter/mouseleave 与 setValue/clear/reset（写回 valueFormat||format||X）；余 2px 宽、largeMode 高度/条数与全局主题差，见验证规格 | P0 |
| `card` | Card 卡片 | `/components/card` | `/zh-CN/components/card` | 进行中 | 80% | 主路径可交互：header/body/actions、href 优先于 itemAction、media、toolbar、标签/按钮/文本/单元格、配置工具栏、属性表四列。actions 走 Card-action `<a>`，dropdown 跟 `--primary`；副标题 text-6。逐章节双站已核（含点击弹框、href 打开、dropdown 菜单）；Card 字段 QuickEdit 盒模型与 Amis 对齐（桌面字段 98/77、卡片 246，移动 45/45、卡片 161；≤767 卡内 FormItem/Static 去 padding/底线）。Amis Card 源码无 `themeCss`（不计缺口）；**阻塞：`media.isLive`** 依赖 `mpegts.js`（FLV）/ `hls.js`（HLS）直播播放栈与 `video` 渲染器，当前不生效也不伪造，文档已写明；Cards 拖拽排序属 cards | P0 |
| `cards` | Cards 卡片组 | `/components/cards` | `/zh-CN/components/cards` | 进行中 | 80% | 逐章节双站已核：基本用法、CRUD 勾选/Cards-toolbar 注入 bulkActions/顶栏+底栏全选/`checkOnItemClick`、瀑布流 `h-stretch`/`cover`、属性表、事件表 selectedChange/selected/rowClick/orderChange/quickEditSubmit、动作表 select/selectAll/clearAll/initDrag/setValue/submitQuickEdit（含指定行 `index`/`condition` 与「修改了内容」未保存条）。`submitQuickEdit` 走 `quickEditSubmit`（rows/rowsDiff/rowsOrigin/indexes/unModifiedItems，可 preventDefault），无修改不动作。`itemClassName` 默认 `Grid-col--xs12 sm6 md4 lg3`、自定义/`columnsCount` 覆盖、瀑布流列数映射均按 Amis `Cards.tsx`/`_cards.scss` 像素级对齐（双站桌面/移动 × 浅/深实测）。`title` / toolbar 全选左缘 / 选中 fieldLabel / 拖拽未保存条已跟 `_cards.scss`；拖动手柄 `stroke`。`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20）。对照桌面/移动 6/13（P0 0；7 条为 Amis 侧 `rendered:false` 探针噪声）。缺 `affixHeader` / `affixFooter` / `itemCheckableOn` / `itemDraggableOn` | P0 |
| `carousel` | Carousel 轮播图 | `/components/carousel` | `/zh-CN/components/carousel` | 进行中 | 88% | 2026-12-24 低覆盖批：对齐 Carousel.tsx/_carousel.scss（options/value/name、auto/interval/duration/loop、fade/slide/slideRight/marquee、dots/arrows/controlsTheme/alwaysShowArrow/icons、multiple.count 窗口+loading、horizontal/vertical、itemSchema/image/html/item、mouseEvent 滑动、hover 暂停、change 事件、next/prev/goto-image 组件动作）；双站 8 例结构与盒一致 | P0 |
| `chart` | Chart 图表 | `/components/chart` | `/zh-CN/components/chart` | 进行中 | 88% | 2026-12-24 对照 Amis 6.13.0 `Chart.tsx` 与文档 21 示例补齐：`mapURL`/`mapName`（GeoJSON → `echarts.registerMap`，mapName 表达式、mapURL 过期重载）、`dataFilter(config, echarts, data)`（映射前、异常仅 warn）、`initFetch`（false 与 `init` preventDefault 跳过初始拉取）、config 数据映射 + function 字符串恢复 + `disableDataMapping`、schema `trackExpression`、`init`/`click`/`mouseover`/`legendselectchanged`/`finished`（Amis pick 参数、finished 非枚举 echarts）、`reload`/`setValue` Chart 本地数据域（merge/override）与 ECharts `dispatchAction`（showTip 等）、cxd chartTheme 浅色 / dark 默认、`chartTheme`/`themeCss`/`wrapperCustomStyle`、ResizeObserver、LazyComponent。文档 21 个 schema 示例与 Amis JSON 解析后一致；core 5 + SDK UI 9 条回归；`pnpm typecheck` 0；真实双站桌面浅/深 21 例、375 浅 21 例 + 深 6 例（除 loadBaiduMap 外画布 19/19 像素一致，交互 init/finished/legendselectchanged/reload/setValue 实测；grid 父级宽度与全局暗色文字色差记录在验证规格）见 [验证规格](./component/display/2026-12-24-chart-dual-site-verify.md)。余：`loadBaiduMap` 与 echarts-stat/dataTool/bmap/wordcloud/loadChartExtends（Amis Chart.tsx 388–435，差异表有据）；ECharts 5.6.0 vs Amis 5.5.1 | P0 |
| `code` | Code 代码高亮 | `/components/code` | `/zh-CN/components/code` | 进行中 | 92% | 只读 monaco 展示（无编辑光标）；行号/折叠/感知默认关；wordWrap 按容器宽度折行。不收 `options`。customLang inherit 共享主题，滚动不丢高亮。YAML 多行 `value` 用 `\|` | P0 |
| `color` | Color 颜色 | `/components/color` | `/zh-CN/components/color` | 进行中 | 92% | 2026-12-24 低覆盖批：对齐 `Color.tsx` ColorField（16px 色块+阴影+10px 值文本、`defaultColor`/`showValue`/`value`/`name`/`className`/`style`）；双站桌面浅色 3 例一致（remains Table 12 vs 14 字号） | P0 |
| `date` / `datetime` / `time` / `month` | Date 日期时间 | `/components/date` | `/zh-CN/components/date` | 进行中 | 90% | 2026-12-24 低覆盖批：对齐 `Date.tsx` DateField（format/displayFormat/valueFormat、日期时间/时间/月默认格式、fromNow+updateFrequency+title、displayTimeZone、placeholder/无效值、className/style）；双站桌面浅色 7 例一致；strict 解析 quirk 与时区 mockResponse 兼容入差异表 | P0 |
| `each` | Each 循环渲染器 | `/components/each` | `/zh-CN/components/each` | 进行中 | 90% | 文档主路径已对标 Amis：基本 / 对象数组 / 嵌套 / Table 列 / Form 静态 / source 映射 / 动态表单项。取值 `value` > `source` > `name`；空数组占位「暂无数据」；`items` 数组拆开渲染。对照桌面 **7/7**、移动 **7/7**（P0 0）。`themeCss` 已接共享 CustomStyle 管道（2026-12-20；baseControlClassName；Amis Each 不挂 wrapper 类） | P0 |
| `html` | Html | `/components/html` | `/zh-CN/components/html` | 进行中 | 90% | `tpl` 别名。文档主路径已对齐：渲染 HTML。`maxLine` / `showNativeTitle` / 事件同 Tpl。其余过滤器仍 P1 | P0 |
| `icon` | Icon 图标 | `/components/icon` | `/zh-CN/components/icon` | 进行中 | 96% | 文档主路径已对齐：FA v4 名称、颜色/字号、URL、FA v5/v6 `vendor: ""`、click / mouseenter / mouseleave。2026-12-24 已补 Amis iconfont 字体 / 796 图标类、registerIcon 107 名→103 SVG 组件表、iconContent CSS content 通道；余全局 text-info 色与 themeCss，见验证规格 | P0 |
| `iframe` | iFrame | `/components/iframe` | `/zh-CN/components/iframe` | 进行中 | 90% | 2026-12-24 低覆盖批：对齐 IFrame.tsx（模板 src/URL 对象/base64、非法 scheme 文案、width/height 100%、name/allow/sandbox/referrerpolicy/frameBorder/class/style；postMessage init/update/receive/resize、window message onEvent+events、reload/receive scoped）；双站 2 例一致+SDK 回归 | P0 |
| `image` | Image 图片 | `/components/image` | `/zh-CN/components/image` | 进行中 | 95% | `src`/`name`、标题/说明、默认 110px 缩略图、`thumbMode`/`thumbRatio`、高宽、`imageMode: original`、`enlargeAble` 放大层、`originalSrc`、`href`、`clickAction`、click/mouseenter/mouseleave、`preview`/`zoom`、放大工具栏（白底 40px SVG + 关闭钮左滑 tooltip）。`h-stretch` 吃满父级（包装层不再 inline-block）。`static-image` 走 FormItem。2026-12-24 已补 `hoverMode`（Amis _images.scss 蒙层文字效果）与 CRUD/Table 跨行 `enlargeWithGallary` 聚合；余全局 themeCss / 色盘 / 文档壳差，见验证规格 | P0 |
| `images` | Images 图片集 | `/components/images` | `/zh-CN/components/images` | 进行中 | 85% | 缩略图平铺复用 `Image`（`item.image` / `originalSrc`）；`enlargeAble` 放大走共享 ImageGallery，整组 list 进底栏缩略图条（`enlargeWithGallary` 可关）。2026-12-24 已补 displayMode:full 拖动/触摸轮播、8 种 sortType + even-R-C、hoverMode（默认 text-style-4）；Amis 6.13.0 源码无删除/排序交互（依据入差异表）；余 themeCss 与基础排版差，见验证规格 | P0 |
| `grid-nav` | GridNav 宫格导航 | `/components/grid-nav` | `/zh-CN/components/grid-nav` | 进行中 | 90% | 2026-12-24 低覆盖批：对齐 GridNav.tsx/UI（source/name/options、columnNum 4、square/gutter/center/border hairline/iconRatio/direction/reverse、item/content class、BadgeHost、link+blank→url/link action、clickAction）；双站 9 例逐格一致 | P0 |
| `json` | Json | `/components/json` | `/zh-CN/components/json` | 进行中 | 80% | 轻量递归树：JSON.parse / levelExpand / displayDataTypes / sortKeys / enableClipboard / quotesOnKeys / ellipsisThreshold；折叠、`{ N items` 摘要、闭合括号、每级 20px 嵌套缩进和 key / string / integer / boolean / null 色号对齐 `react-json-view rjv-default`，使用方形 `+/-`。Form debug 复用本渲染器；2026-12-24 已补 mutable 编辑（RJV 门控/提交语义）、searchable 搜索、enablePathCopy / enableClipboard 节点复制与大对象虚拟化；jsonTheme 与基础排版差入差异表，见验证规格 | P0 |
| `link` | Link 链接 | `/components/link` | `/zh-CN/components/link` | 已完成 | 100% | 主路径已对齐：`href` 插值 / `body` 与 SchemaNode、`blank`（默认 true）/ `htmlTarget`、`title`、`disabled`（`--link-disabled-color` `#b8babf`，无下划线）、`icon` / `rightIcon`、`badge`、`className` / `style`、`static-link`；点击 `env.tracker`（`eventType: url`，`url`/`label` 用 schema 原值）。文档按 Amis 章节改写。对照桌面 / 移动 **5/5**（P0 0）。双站已核 | P0 |
| `list` | List 列表 | `/components/list` | `/zh-CN/components/list` | 进行中 | 95% | 文档主路径已对齐：Service `source`、选择 / `itemAction`、字母索引条、`itemClick`、`select` / `selectAll` / `clearAll` / `initDrag` / `setValue`。行 flex 垂直居中；勾选与 Table2 共用 Checkbox / `.vamis-radio-dot`；点行可选；索引条 sticky 随页面滚动并自动定位（不要 400px 内部滚动）；`initDrag` 整行可拖。对照桌面 **20/20**、移动 **20/20**（P0 0，含 typography list-style；字母索引条已收割）。2026-12-24 已补 list-item-field quickEdit / 未提交栏 / `submitQuickEdit` 动作，CRUD list 有 listItem 时走 List 并接回 quickSaveApi；余 CRUD listItem 分支的选择态同步，见验证规格 | P0 |
| `log` | Log 实时日志 | `/components/log` | `/zh-CN/components/log` | 进行中 | 85% | 2026-12-24 低覆盖批：对齐 Log.tsx（变量/数组/API source、流式 reader+encoding、height 500、autoScroll、maxLength、rowHeight 虚拟窗口、operation stop/restart/showLineNumber/clear/filter、ANSI 前景/背景/90、placeholder/无 source 文案）；双站 1 例（轮询 mock）一致+SDK 操作回归 | P0 |
| `mapping` | Mapping 映射 | `/components/mapping` | `/zh-CN/components/mapping` | 已完成 | 100% | 主路径已对齐：`map` 的 k-v / 单 key 对象数组 / 多 key 对象数组（`valueField` / `labelField`）、`source`（纯变量 / 远程字典，远程默认缓存 30 秒，`cache` 可覆盖）、字符串 / HTML 模板、schema 组件值、`itemSchema`（字符串 / SchemaNode）、数组多值、布尔 `1` / `0`、`placeholder`；文档按 Amis 章节改写。HTML `.label-*` 走 `--label-*`（success `#30bf13`，`line-height:1`，表格 `td` 内 90%）；`type: tag` 走 `.vamis-tag`（rounded `#4096ff` 描边）。远程 `/api/mapping` 对齐 Amis `mapping.json`。对照桌面 **14/14**、移动 **14/14**（P0 0）。双站已核 | P0 |
| `number` | Number 展示 | `/components/number` | `/zh-CN/components/number` | 进行中 | 95% | 2026-12-24 低覆盖批：对齐 `Number.tsx`（precision round-half-up、percent 小数位、kilobitSeparator、prefix/suffix/affix、unitOptions、非法值/placeholder）；双站 5 例一致（余文档 inputNumber static 示例编排差） | P0 |
| `markdown` | Markdown 渲染 | `/components/markdown` | `/zh-CN/components/markdown` | 进行中 | 88% | 2026-12-24 低覆盖批：改用同款 markdown-it@14 + html5 media video/audio 规则（options html/breaks/linkify、src/name、katex hook）；双站 5 例 HTML 输出逐字符一致；内置 Amis 文档站 markdown-body 浅色排版（16/24、h1 32/40+h2 24/30+pt35/mb35），katex 需宿主引入（Amis 同）；深色 markdown-body 差记差异表 | P0 |
| `office-viewer` | OfficeViewer Word 渲染 | `/components/office-viewer` | `/zh-CN/components/office-viewer` | 进行中 | 10% | **占位**：ViewerStub「未接入预览」（设计非目标） | P0 |
| `office-viewer` | OfficeViewer Excel 渲染 | `/components/office-viewer-excel` | `/zh-CN/components/office-viewer-excel` | 进行中 | 10% | **占位**：同一 type + `excelOptions`，同样未接入 | P0 |
| `pdf-viewer` | PDFViewer 渲染 | `/components/pdf-viewer` | `/zh-CN/components/pdf-viewer` | 进行中 | 10% | **占位**：ViewerStub | P0 |
| `progress` | Progress 进度条 | `/components/progress` | `/zh-CN/components/progress` | 进行中 | 95% | `mode` line/circle/dashboard、`value`、`map`（单色/数组/阈值对象，档位对齐 Amis `getLevelColor`；line `bg-*` 走 helper `$colors`）、`strokeWidth`、`gapDegree`、`showLabel`/`valueTpl`、`stripe`/`animate`、`reset`/`setValue`。Form `static-progress` 包装层拉满才画得出条。对照桌面 **10/11**（P0 0；#8 static-progress 探针）。line `threshold` 已接；2026-12-24 圆/仪表盘按 rc-progress 精确弧线与 gapPosition 四向 / round cap / 0% opacity / 圆轴线宽 / 标签 12px；threshold 仅 line 为 Amis 源码语义（圆/仪表盘不画刻度），见验证规格 | P0 |
| `steps` | Steps 步骤条 | `/components/steps` | `/zh-CN/components/steps` | 进行中 | 88% | 2026-12-24 低覆盖批：对齐 Steps.tsx/UI（steps/source API|变量、value 数字或 value 字符串、status 字符串|对象、check/close 图标、horizontal/vertical/simple、labelPlacement、progressDot、iconPosition、className 族）；双站 12 例一致（余 themeCss/壳差） | P0 |
| `property` | Property 属性表 | `/components/property` | `/zh-CN/components/property` | 进行中 | 95% | 2026-12-24 低覆盖批：对齐 Property.tsx（prepareRows 跨列/换行、table/simple、column 3、separator、title/label/contentStyle、visibleOn/hiddenOn、SchemaNode label/content、source）；双站 9 例一致 | P0 |
| `qrcode` | QRCode 二维码 | `/components/qrcode` | `/zh-CN/components/qrcode` | 进行中 | 90% | 2026-12-24 低覆盖批：接入 qrcodegen+qrcode-react-next 路径（L/M/Q/H、minVersion 2+boostLevel、canvas 默认/SVG、128、padding 7px 0、眼/点类型与大小/随机、imageSettings 坐标/等比/挖空、placeholder/2953、saveAs SVG/PNG）；双站 10 例尺寸/类/盒一致 | P0 |
| `barcode` | BarCode 条形码 | `/components/barcode` | `/zh-CN/components/barcode` | 进行中 | 88% | 2026-12-24 低覆盖批：按 JsBarcode 默认（width 2/height 100/fontSize 20/textMargin 2/margin 10/#000/#fff/monospace）与 CODE128 auto(B/C)/CODE39/pharmacode 生成 SVG data URL `<img>` 居中；双站 2 例 116×82 与公式一致；未移植全 symbology | P0 |
| `remark` | Remark 标记 | `/components/remark` | `/zh-CN/components/remark` | 进行中 | 92% | 文档主路径已对齐：content 文本 / `{ title, body }`、shape、变量、placement。浮层走 `VamisOverlay`（`--z-tooltip` 1600），徽标转写 `_remark.scss`（`--remark-*`）。自定义 icon / `mobileUI` Dialog 已接；fragment 宿主声明 disabled + inheritAttrs:false，不再产生 fallthrough 警告。缺 `themeCss` | P0 |
| `search-box` | SearchBox 搜索框 | `/components/search-box` | `/zh-CN/components/search-box` | 进行中 | 88% | 2026-12-24 低覆盖批：对齐 SearchBox.tsx/UI（mini/enhance/clearable/searchImediately 250ms/clearAndSubmit/loading+loadingOn/disabled/mobileUI、change/search/focus/blur 事件、clear/setValue 动作、Page/Service SearchQueryKey+CRUD 查询宿主、history 扩展）；双站 16 例盒型一致（余 ${&|json} 内部键） | P0 |
| `sparkline` | Sparkline 走势图 | `/components/sparkline` | `/zh-CN/components/sparkline` | 进行中 | 92% | 2026-12-24 低覆盖批：对齐 SparkLine.tsx/UI（100×50 默认、value/{value,label}/name、折线+面积 d、placeholder<空>、clickAction/onEvent）；双站 3 例 d 逐字符一致，面积色用 color-mix 10%--info | P0 |
| `status` | Status 状态 | `/components/status` | `/zh-CN/components/status` | 进行中 | 95% | 逐章节双站已核：默认状态列表已按 Amis 还原为 value / label / icon / 状态四列表格（0/1、success、pending、queue、schedule、fail 图标与文案一致）；`map` / `labelMap`、`source` 自定义（label / icon / color / className）、`placeholder`、动态 `name` + `schema.data` 均已核。表格 mapping 单元格的嵌套 schema 现在会补当前 key，status 图标不再退化为 `-`。对照桌面 / 移动 **6/6**（P0 0）。2026-12-24 默认图标改 Amis registerIcon 同源 SVG + pending 30×10 双点动画，label 12px/4px、图标 14px 与配色对齐；不再依赖宿主字体，见验证规格 | P0 |
| `tpl` | Tpl 模板 | `/components/tpl` | `/zh-CN/components/tpl` | 进行中 | 92% | 对齐 Amis：始终 HTML 插入，插值默认转义，raw 才插入变量 HTML。`showNativeTitle`、`maxLine`、click / mouseenter / mouseleave 已接。P0 过滤器可用。其余过滤器仍 P1 | P0 |
| `tag` | Tag 标签 | `/components/tag` | `/zh-CN/components/tag` | 进行中 | 90% | 文档主路径已对齐：三种 `displayMode`、预设 / 自定义 `color`、`icon` / `closeIcon`、`closable`、click / mouseenter / mouseleave / close。status 默认圆点 SVG；关闭不隐藏。预设色 alias `--colors-*`（云舍 / 仿 AntD / ang / dark）。对照桌面 **8/8**、移动 **8/8**（P0 0）。余项：Amis 源码有 `checkable` 但文档与 UI 未接（Vamis 保留为增强）；`themeCss` | P0 |
| `video` | Video 视频 | `/components/video` | `/zh-CN/components/video` | 进行中 | 80% | 2026-12-24 低覆盖批：对齐 Video.tsx schema 契约（src raw:/模板、poster/autoPlay/muted/loop/aspectRatio 16:9 56.25%、rates、frames 网格/光标/jumpFrame/jumpBufferDuration/stopOnNextFrame、splitPoster/minPosterDimension/minVideoDuration、play/pause/ended 事件、isLive flv/hls 动态 import）；原生 video+自研控制栏，初始态与 video-react 像素一致（90×45 大按钮、player 764×429.75、40px 帧标签）；启动后控制栏图标/样式差异记依据 | P0 |
| `timeline` | Timeline 时间轴 | `/components/timeline` | `/zh-CN/components/timeline` | 进行中 | 88% | 2026-12-24 低覆盖批：对齐 Timeline.tsx/UI（items/source API|变量|对象映射、direction/mode 5 种、reverse、align、dotSize/hideDot、color 档位+hex、backgroundColor/lineColor、icon/iconClassName、title/detail/time class 覆盖、itemTitleSchema/cardSchema）；双站 19 例结构与排版一致（余 themeCss） | P0 |
| `shape` | Shape 形状 | `/components/shape` | `/zh-CN/components/shape` | 进行中 | 95% | 2026-12-24 低覆盖批：搬运 SvgPathGenerator 23 型+custom paths+radius 内凹/圆角+stroke line/dash/dot+color+scale+click；shape 注册 wrap:false 内联排列；双站 8 例（含 22 形）几何一致（Amis 命令数组逗号分隔等价） | P0 |
| `slider` | Slider 滑动条 | `/components/slider` | `/zh-CN/components/slider` | 进行中 | 90% | 2026-12-24 低覆盖批：对齐 Slider.tsx/UI（桌面 Body→Left→Right 60%+flex:1；移动 Left→Body→Right 0↔20% 过渡、10px 拖动、外点收起、leftShow/Hide/rightShow/Hide；canSwitch/bodyWidth/SchemaNode）；双站 1 例盒模型一致+SDK 滑动回归 | P0 |

---

## 反馈（3/5，均 95%）

| type | 文档 | vamis 文档 | amis 文档 | 状态 | 进度 | 原因 | P |
|------|------|------|------|------|------|------|------|
| `alert` | Alert 提示 | `/components/alert` | `/zh-CN/components/alert` | 进行中 | 80% | 2026-12-24 反馈余项批：主路径（level/title/body/showIcon/showCloseButton/actions/表达式）已双站核过；补齐关闭事件——点击关闭先走共享 `rendererApi.dispatch('close')`，`preventDefault` 可阻止隐藏；文档新增 close 事件表与活示例。字号/盒模型/图标/四态背景与 Amis 5/5 对齐（桌面 / 375 × 浅 / 深），深色全局 token 与 `themeCss` 归全局皮肤管道；见 [验证规格](./component/other/2026-12-24-feedback-misc-verify.md) | P0 |
| `dialog` | Dialog 对话框 | `/components/dialog` | `/zh-CN/components/dialog` | 已完成 | 100% | Amis 同名章节与示例已对齐：尺寸 xs–full/custom、数据映射、多级 30px 错位、close 当前层 / 指定 name 整栈、动作按钮、表单提交 / AJAX / `close: false`、feedback / skip、confirm / cancel 事件、confirm / cancel / setValue 动作、Esc / 外点。弹层表单确认先提交，失败不关；Dialog body 有 Form 时，AJAX / confirm 由 Form 宿主显示 body overlay，并同时保留 footer `Dialog-info` 小 Spinner；无 Form 时才只有 info。Form body Spinner 跟请求结束，Dialog-info 跟完整 action Promise，二级 feedback 未关闭前不撤第一层 info。遮罩按宿主而非 Action 数量生成，footer actions 在忙时禁用。盒模型对齐 flex column、24px 纵向 content padding、21px header/title、16/24 body margin、24px 横向 padding、6px 圆角、0.7 遮罩；关闭钮只有 1 枚且位于 header，16×22 / 16px 图标，无标题时保留空 header。保留 Vamis 3px focus glow。拖拽使用绝对视口坐标、10px 安全边距、resize 回夹，去掉 shadcn enter/zoom/transition 后 1:1 跟手。桌面 / 移动对照 22/23，P0 0；余 1 条 CRUD 列内 Action 的 schema-tree 定位假阴性 | P0 |
| `drawer` | Drawer 抽屉 | `/components/drawer` | `/zh-CN/components/drawer` | 进行中 | 95% | 逐章节双站核并收口：`actionType: drawer`、`position` 默认 right、`size` xs–xl（未写取 Amis `Drawer.defaultProps.size='md'` 桌面 500px，显式 `size: ''` 落 400px）、`width` 仅 left/right、`height` 仅 top/bottom、`overlay` 默认 true、`showCloseButton` 默认 true（12×16 关闭字形，无 Tooltip）、`closeOnEsc`/`closeOnOutside` 默认 false、默认取消（`close`）+确认（`confirm`）、`actions` 自定义/`[]`/单按钮、`close: true` 动作后关闭当前层、`close: "<name>"` 关外层、`confirm`/`cancel` 事件（可 preventDefault）、顶层栈事件与外点/Esc 仅顶层响应。多级抽屉全部按栈渲染，≥576px 从第 2 层起每层宽度/高度减 20px（desktop 500/480/460），<576px 铺满。cxd 盒模型对齐 `_drawer.scss`/`_components.scss`：四向定位/边框/阴影、header 54、title 14/500/21、body 24 顶距 + 24 边距、footer 57 + side 特定按钮间距、遮罩 rgba(0,0,0,.6)；浅/深 × 桌面/375 双站截图与计算样式实测，差异表见验证规格。body 是 form 时默认横排、无面板、无默认「提交」。仍缺：`resizable` 未接（不渲染 `.Drawer-resizeCtrl`、不可拖拽，文档明确标注）；抽屉内 form 的 confirm 自动校验提交 / `close:false` 未接；`className` 系列与 `themeCss`/`wrapperCustomStyle` 未接。深色/移动字号全局 token 差见验证规格 | P0 |
| `spinner` | Spinner 加载中 | `/components/spinner` | `/zh-CN/components/spinner` | 已完成 | 100% | 文档主路径已对齐：默认中心对称菱形 SVG（`--primary`，2.7s 无限循环，Amis 六边形是明确不采用的产品化差异）、`show` / `showOn`、`size` sm \| lg \| 空、`icon`（`reload` / fa / URL）、`tip` / `tipPlacement`、`delay`、`body` 容器、`overlay`（源码默认 false）、根 className / 16px / 24px 字体 / disabled / 深色背景识别、父子 loading 互斥、`loadingConfig.root`（非法 / 延迟 selector 安全回退与重定位）。Page / Service / CRUD 表格区、Form submit、Dialog AJAX / Form-info、Select trigger / 显式 overlay、InputText / InputTree / TreeSelect 已统一复用。桌面 / 移动 **7/7**（P0 0）；共享宿主无 Spinner P0 回归。对照报告剩余 page-body 字体盘是全局正文基线，不是 Spinner 结点 | P0 |
| （动作 `toast`） | Toast 轻提示 | `/components/toast` | `/zh-CN/components/toast` | 已完成 | 100% | 文档主路径已对齐：`toast.items` / `body` / `title`（字符串或 SchemaNode）、`level`、`position`（含 `center`）、`timeout`、`closeButton` / `showIcon`、`allowHtml`。桌面 400px 白底 bounce、状态色图标、可叠多条、点击关闭、hover 暂停。`isMobile()` = `max-width: 768px` 暗底居中、40px 图标、一次一条、3000ms。有 `type` 的 `title`/`body` 走 `SchemaRenderer`，点击当时 data 快照 | P0 |

---

## 其他（0/7，均 84%）

| type | 文档 | vamis 文档 | amis 文档 | 状态 | 进度 | 原因 | P |
|------|------|------|------|------|------|------|------|
| `avatar` | Avatar 头像 | `/components/avatar` | `/zh-CN/components/avatar` | 进行中 | 90% | 文档主路径已对齐：src 真图 > text > icon（默认 fa fa-user）、$var 降级、shape/size/fit、gap 像素缩放、onError（trusted）、draggable、badge 含 ribbon。对照 **13/13**。其它 fa-* 需宿主字体 | P0 |
| `audio` | Audio 音频 | `/components/audio` | `/zh-CN/components/audio` | 进行中 | 80% | 2026-12-24 反馈余项批：按 Amis cxd `_audio.scss` / `_properties.scss` 重写皮肤（50px 高 / 1px #dee2e6 边框 / 10px 间距 / 40px 倍速块 / 16px 图标 / 6px 轨道 + 14px 滑块），`controls` 按数组序渲染且显式 `[]` 不渲染、`rates` 选中、悬停音量与静音、进度拖动、`canplay` / `src` 切换重置、`progressInterval / rate` 轮询；直播流 `duration === Infinity` 用 `seekable.end` 显示时长并安全 seek。双站核（桌面 / 375 × 浅 / 深）；差异见 [验证规格](./component/other/2026-12-24-feedback-misc-verify.md) | P0 |
| `tasks` | Tasks 任务操作集合 | `/components/tasks` | `/zh-CN/components/tasks` | 进行中 | 80% | 2026-12-24 反馈余项批：按 Amis `Tasks.tsx` 补 `checkApi` 初始拉取 + 有进行中任务时 `interval`（默认 3000）轮询、`submitApi` / `reSubmitApi` 提交（行合并 / 数组替换 / `replaceData` / 4ms 重查）、loading spinner、`errorStatusCode` 与错误行、`checkApi` / `submitApi` 未配置提示、`remark` HTML / Schema、`statusLabelMap` 与自定义状态码；新增 mock `/api/mock2/task` 与文档活示例；双站核（桌面 / 375 × 浅 / 深），共享 Table 原语行高差异见验证规格 | P0 |
| `badge` | Badge 角标 | `/components/badge` | `/zh-CN/components/badge` | 进行中 | 95% | 不是独立 type。文档主路径已对齐：dot/text/ribbon、position、offset、overflowCount、visibleOn、size、level、animation、style。盒模型转写 `_badge.scss`（`--badge-*`）。缺 `themeCss` | P0 |
| `wizard` | Wizard 向导 | `/components/wizard` | `/zh-CN/components/wizard` | 进行中 | 80% | 2026-12-24 反馈余项批：按 Amis `Wizard.tsx` 补独立 Scope、`initApi`（initFetch / initFetchOn / step 跳步 / inited）、step `api` 分步提交与最终 `api`（默认 POST、stepSubmitSucc / Fail、finished、submitSucc / Fail）、自定义 actions 的 next / prev / goto-step / step-submit / submit / reset / reload / setValue 接线与 disabled 规则、`redirect` / `reload` / `target`、stepChange / change、步骤条 jumpableOn 与 currentStep；文档活示例 + 属性 / 事件 / 动作表；双站核（桌面 / 375 × 浅 / 深），步骤条视觉走 Vamis token | P0 |
| `web-component` | Web Component | `/components/web-component` | `/zh-CN/components/web-component` | 进行中 | 80% | 2026-12-24 反馈余项批：`tag` / `props` / `body` 对齐 Amis；补宿主 `customElements.define` 生命周期——属性通过指令在插入前写入（`prefix` 等与 Node 属性同名也走 attribute，`connectedCallback` 可读）、卸载清理与 `disconnectedCallback`；`onEvent` 同名监听 DOM CustomEvent（detail 载荷）、`name` 回写 change detail；文档加宿主示例元素（`vamis-doc-probe`）与活示例；双站核（桌面 / 375 × 浅 / 深） | P0 |
| `amis` | Schema 内嵌渲染器 | `/components/amis` | `/zh-CN/components/amis` | 进行中 | 80% | 2026-12-24 反馈余项批：按 Amis `AMIS.tsx` / `getPropValue` 对齐取值顺序 value→name→defaultValue→schema/body、路径 / 纯变量 name；`form` + `editor` 同 name 实时编辑活示例；非法 JSON `console.warn('amis value must be json string')` + `env.onDiagnostic`（renderer 级、path / raw / error）不渲染内层；props 合并；双站核（桌面 / 375 × 浅 / 深） | P0 |

---

## 依赖与优先级（基于 amis）

- 口径：边 `A → B` 表示 A 的**构建依赖**——默认包裹、渲染器 import、文档专章、或 Amis 示例主路径把 B 当契约。任意 `body` / `scheduleAction` 嵌套仍不统计。不要把默认包裹当成「可选装饰」。全表按此补边，不是只改 Action。
- **示例核对**：`scripts/audit-amis-examples.mjs` 收割 `../amis/docs/zh-CN` ```schema` 与 `examples/` export default（JSON + 对象字面量）。只把「专章或主路径示例反复出现」的 chrome / 契约写成边；page 壳包着 `spinner.md` 示例不算 `page → spinner`（那条边来自 Page 渲染器 import Spinner）。
- **已计入的构建依赖**：`withBadge` 宿主以 badge.md 首例为准（`action` / `tpl` / `link` / `avatar` / `icon`）；`nav.itemBadge`；`FormItem.labelRemark` → `remark` → `tooltip-wrapper`；Page 属性表 `remark`；Form `wrapWithPanel` → `panel`；`Spinner` 宿主（`page` / `service` / `dialog` / `drawer` / `crud` / `select` / `form`）；Table / Table2 `itemBadge`（勾选是 `selectable` UI，不是 `type: checkbox`）；popover.md 的 list 列 / cards 字段；timeline 卡片展示；`input-text` 选择器 + `addOn`；transfer / input-tree 的 `options`；`calendar` extends `input-date`；`dropdown-button` 的 icon / TooltipWrapper。
- **示例删掉的边**：checkbox / radio 的 `withBadge`（HOC 有，badge.md 与示例主路径没有）；`table → checkbox`。
- **互开不成环**：`actionType: dialog|drawer` 与弹层页脚 `action`；`icon` 的 `withBadge` 与 `badge → icon`；`popOver` mode dialog。Kahn 只留一边。`calendar.scheduleAction` 当任意嵌套，不写 dialog。
- **依赖链**：Kahn 拓扑——B 未排完则 A 不能开工（先做被依赖的节点）。
- **树深度**：叶子高度 `H = 0`，沿依赖向上递增；`深度 = maxH − H`（当前 maxH = 12）。深度大 = 更靠近叶子、更基础。
- **被依赖**：有多少个本表节点的构建依赖直接列出该 type。
- **综合分** `S = 被依赖 × 13 + 深度`（13 = max深度 + 1）。多 1 次被依赖就超过整段深度差，避免 `pdf-viewer` 这类无人依赖的叶子排在 `action` / `form` 前面。
- **解锁分** `U(n) = max(S(n), max U(依赖 n 的节点))`。就绪集先比 U 再比 S，避免 `tooltip-wrapper`（被依赖少、S 低）堵住 `action`（被依赖多、S 高）。同分再按深度降序、原文档序。
- 优先级 `#1` 最先做，`#154` 最后做。分类表 `P` 列仍是项目阶段（全表 P0）。侧栏把速览四段收成 **P0 / P1 / P2**（解锁主干 / 主路径容器 / 零被依赖+`app`）；全量顺序的「侧栏」列与站点左侧导航同口径（`playground/src/docs/component-priority.ts` 的 `STAGE_RANK_MAX`）；**执行顺序看全量顺序**。
- `FormItem` / `Options` 是契约节点；`toast` 是动作；`badge` / `popOver` 是属性型节点，均按组件计入。
- `office-viewer` 的 Word/Excel 两行共用一个 type，只列一次；主表 155 行对应 154 个 type 节点。
- 跳过 Custom 与 office/pdf；「下一批」跳过已完成和进度 ≥90% 的主干余项。当前建议下一批：`panel`（#18，80%）、`card`（#39，80%）、`cards`（#45，80%）、`crud`（#46，80%）、`chart`（#49，88%）、`grid`（#53，80%）、`radios`（#58，85%）、`input-kv`（#62，85%）。
- 示例：`icon → badge → tpl → tooltip-wrapper → remark → FormItem`；`action → {icon, tpl, tooltip-wrapper, badge, toast}`；`form → panel / spinner / FormItem / Options + input-*`；`calendar → input-date`。
- 重算：`node scripts/component-priority.mjs`（读分类主表状态 / 进度与本表依赖列，回写本节 + [分 type 依赖图](./2026-10-20-vamis-component-deps.md)）。拓扑图只画主干；分 type 图是开工前置闭包（全部祖先，不是只有直接依赖）；全表看「全量顺序」。

### 速览

| 段 | 序号 | 侧栏 | 代表 |
|----|------|------|------|
| 解锁主干 | #1–#10 | **P0** | `icon`、`badge`、`tpl`、`tooltip-wrapper`、`remark`、FormItem、`toast`、`action`、`container`、Options |
| 主路径容器 | #11–#65 | **P1** | #16 `image`、#31 `service`、#37 `table`、#33 `list`、#27 `form`、#43 `dialog`、#46 `crud`、#65 `page` |
| 零被依赖 | #66–#153 | **P2** | 展示叶子与其余组合件（含 Custom / office / pdf，实施时跳过） |
| 最后 | #154 | **P2** | `app` |

`#` 是**拓扑就绪后**按解锁分 U 再按 S 的序，不是全局 S 序：例如 `action` 的 S 高于 `tooltip-wrapper`，但必须等 tooltip chrome 做完才能开工。

```mermaid
flowchart LR
  FormItem --> Options
  FormItem --> inputText["input-text"]
  Options --> select
  icon --> badge
  badge --> tpl
  tpl --> tooltipWrapper["tooltip-wrapper"]
  tooltipWrapper --> remark
  remark --> FormItem
  icon --> action
  tpl --> container
  tooltipWrapper --> action
  badge --> action
  toast --> action
  action --> form
  panel --> form
  spinner --> form
  inputDate["input-date"] --> calendar
  FormItem --> form
  select --> form
  form --> dialog
  form --> crud
  table --> crud
  crud --> page
  page --> app
```

每个 type 的开工前置闭包（全部祖先，不是只有直接依赖）：[分 type 依赖图](./2026-10-20-vamis-component-deps.md)。

### 分层

高度仍描述依赖树形状；序号不再按层切成连续区间（同层里被依赖多的会插到更浅、但已就绪的节点之前）。

| 依赖高度 H | 深度 | 数量 | 最早 / 最晚 | 代表 |
|-----------|------|------|-------------|------|
| 0 | 12 | 29 | #1–#87 | 叶子：无组件依赖 |
| 1 | 11 | 3 | #2–#88 | badge、status、images |
| 2 | 10 | 3 | #3–#38 | tpl、link、avatar |
| 3 | 9 | 12 | #4–#94 | tooltip-wrapper、toast、container、spinner |
| 4 | 8 | 9 | #5–#99 | remark、action、flex、grid |
| 5 | 7 | 15 | #6–#104 | FormItem、panel、service、list |
| 6 | 6 | 27 | #10–#118 | Options、checkbox、input-date、input-file |
| 7 | 5 | 18 | #11–#125 | input-text、select、input-date-range、transfer |
| 8 | 4 | 23 | #27–#144 | form、input-kv、json-schema、tabs-transfer |
| 9 | 3 | 9 | #43–#151 | dialog、drawer、input-kvs、input-array |
| 10 | 2 | 1 | #46–#46 | CRUD / 组合容器 |
| 11 | 1 | 2 | #47–#65 | 页面 |
| 12 | 0 | 3 | #152–#154 | 应用 |

### 全量顺序

| # | type | 依赖 | 深度 | 被依赖 | S | U | 侧栏 | 状态 | 进度 |
|---|------|------|------|--------|---|---|------|------|------|
| 1 | `icon` | — | 12 | 17 | 233 | 501 | P0 | 进行中 | 96% |
| 2 | `badge` | `icon` | 11 | 7 | 102 | 501 | P0 | 进行中 | 95% |
| 3 | `tpl` | `badge` | 10 | 29 | 387 | 501 | P0 | 进行中 | 92% |
| 4 | `tooltip-wrapper` | `tpl` | 9 | 3 | 48 | 501 | P0 | 进行中 | 92% |
| 5 | `remark` | `tooltip-wrapper`、`icon`、`tpl` | 8 | 2 | 34 | 501 | P0 | 进行中 | 92% |
| 6 | FormItem（契约） | `remark` | 7 | 38 | 501 | 501 | P0 | 进行中 | 95% |
| 7 | `toast`（动作） | `icon`、`tpl` | 9 | 1 | 22 | 437 | P0 | 已完成 | 100% |
| 8 | `action` | `icon`、`tpl`、`tooltip-wrapper`、`badge`、`toast` | 8 | 33 | 437 | 437 | P0 | 已完成 | 100% |
| 9 | `container` | `tpl` | 9 | 23 | 308 | 308 | P0 | 已完成 | 100% |
| 10 | Options（契约） | FormItem | 6 | 9 | 123 | 161 | P0 | 进行中 | 95% |
| 11 | `input-text` | FormItem、Options、`action` | 5 | 12 | 161 | 161 | P1 | 进行中 | 95% |
| 12 | `spinner` | `tpl` | 9 | 7 | 100 | 135 | P1 | 已完成 | 100% |
| 13 | `select` | FormItem、Options、`spinner` | 5 | 10 | 135 | 135 | P1 | 已完成 | 100% |
| 14 | `checkbox` | FormItem | 6 | 8 | 110 | 134 | P1 | 进行中 | 90% |
| 15 | `input-date` | FormItem | 6 | 8 | 110 | 134 | P1 | 进行中 | 98% |
| 16 | `image` | — | 12 | 5 | 77 | 134 | P1 | 进行中 | 95% |
| 17 | `popOver` | `tpl` | 9 | 5 | 74 | 134 | P1 | 进行中 | 95% |
| 18 | `panel` | `container`、`action`、`tpl` | 7 | 3 | 46 | 134 | P1 | 进行中 | 80% |
| 19 | `input-file` | FormItem | 6 | 2 | 32 | 134 | P1 | 进行中 | 95% |
| 20 | `input-number` | FormItem | 6 | 2 | 32 | 134 | P1 | 已完成 | 100% |
| 21 | `radio` | FormItem | 6 | 2 | 32 | 134 | P1 | 进行中 | 92% |
| 22 | `switch` | FormItem | 6 | 2 | 32 | 134 | P1 | 进行中 | 93% |
| 23 | `hidden` | FormItem | 6 | 1 | 19 | 134 | P1 | 已完成 | 100% |
| 24 | `input-image` | FormItem、`image` | 6 | 1 | 19 | 134 | P1 | 进行中 | 92% |
| 25 | `textarea` | FormItem | 6 | 1 | 19 | 134 | P1 | 进行中 | 92% |
| 26 | `static` | FormItem、`popOver`、`tpl` | 6 | 1 | 19 | 134 | P1 | 已完成 | 100% |
| 27 | `form` | FormItem、Options、`action`、`container`、`input-text`、`textarea`、`input-number`、`select`、`checkbox`、`radio`、`switch`、`hidden`、`static`、`input-date`、`input-file`、`input-image`、`panel`、`spinner` | 4 | 10 | 134 | 134 | P1 | 进行中 | 95% |
| 28 | `mapping` | — | 12 | 5 | 77 | 77 | P1 | 已完成 | 100% |
| 29 | `input-date-range` | `input-date`、FormItem | 5 | 5 | 70 | 70 | P1 | 进行中 | 98% |
| 30 | `link` | `icon`、`badge` | 10 | 4 | 62 | 62 | P1 | 已完成 | 100% |
| 31 | `service` | `container`、`action`、`tpl`、`spinner` | 7 | 4 | 59 | 59 | P1 | 已完成 | 100% |
| 32 | `each` | `tpl` | 9 | 1 | 22 | 59 | P1 | 进行中 | 90% |
| 33 | `list` | `each`、`tpl`、`action`、`popOver` | 7 | 4 | 59 | 59 | P1 | 进行中 | 95% |
| 34 | `tag` | — | 12 | 3 | 51 | 51 | P1 | 进行中 | 90% |
| 35 | `tabs` | `container`、`action`、`tpl` | 7 | 3 | 46 | 46 | P1 | 已完成 | 100% |
| 36 | `pagination` | `action` | 7 | 2 | 33 | 33 | P1 | 进行中 | 98% |
| 37 | `table` | `tpl`、`mapping`、`action`、`popOver`、`badge` | 7 | 2 | 33 | 33 | P1 | 进行中 | 95% |
| 38 | `avatar` | `image`、`icon`、`badge` | 10 | 1 | 23 | 33 | P1 | 进行中 | 90% |
| 39 | `card` | `image`、`avatar`、`action`、`tag`、`tpl` | 7 | 2 | 33 | 33 | P1 | 进行中 | 80% |
| 40 | `button` | `action` | 7 | 1 | 20 | 32 | P1 | 进行中 | 96% |
| 41 | `button-group` | `action`、`button` | 6 | 2 | 32 | 32 | P1 | 进行中 | 92% |
| 42 | `transfer` | `list`、`checkbox`、Options | 5 | 2 | 31 | 31 | P1 | 已完成 | 100% |
| 43 | `dialog` | `action`、`form`、`container`、`tpl`、`spinner` | 3 | 2 | 29 | 29 | P1 | 已完成 | 100% |
| 44 | `drawer` | `action`、`form`、`container`、`tpl`、`spinner` | 3 | 2 | 29 | 29 | P1 | 进行中 | 95% |
| 45 | `cards` | `card`、`list`、`popOver` | 6 | 1 | 19 | 28 | P1 | 进行中 | 80% |
| 46 | `crud` | `form`、`table`、`pagination`、`action`、`dialog`、`drawer`、`service`、`mapping`、`tpl`、`cards`、`spinner` | 2 | 2 | 28 | 28 | P1 | 进行中 | 80% |
| 47 | `picker` | `crud`、`list` | 1 | 2 | 27 | 27 | P1 | 进行中 | 99% |
| 48 | `formula` | — | 12 | 1 | 25 | 25 | P1 | 进行中 | 90% |
| 49 | `chart` | — | 12 | 1 | 25 | 25 | P1 | 进行中 | 88% |
| 50 | `progress` | — | 12 | 1 | 25 | 25 | P1 | 进行中 | 95% |
| 51 | `status` | `icon` | 11 | 1 | 24 | 24 | P1 | 进行中 | 95% |
| 52 | `flex` | `container` | 8 | 1 | 21 | 21 | P1 | 进行中 | 90% |
| 53 | `grid` | `container` | 8 | 1 | 21 | 21 | P1 | 进行中 | 80% |
| 54 | `nav` | `icon`、`action`、`tpl`、`link`、`badge` | 7 | 1 | 20 | 20 | P1 | 进行中 | 95% |
| 55 | `input-datetime` | `input-date` | 5 | 1 | 18 | 18 | P1 | 进行中 | 96% |
| 56 | `input-month` | `input-date` | 5 | 1 | 18 | 18 | P1 | 进行中 | 96% |
| 57 | `input-quarter` | `input-date` | 5 | 1 | 18 | 18 | P1 | 进行中 | 96% |
| 58 | `radios` | `radio`、Options | 5 | 1 | 18 | 18 | P1 | 进行中 | 85% |
| 59 | `input-time` | `input-date` | 5 | 1 | 18 | 18 | P1 | 进行中 | 96% |
| 60 | `input-tree` | FormItem、`checkbox`、Options | 5 | 1 | 18 | 18 | P1 | 已完成 | 100% |
| 61 | `input-year` | `input-date` | 5 | 1 | 18 | 18 | P1 | 进行中 | 96% |
| 62 | `input-kv` | FormItem、`input-text`、`action` | 4 | 1 | 17 | 17 | P1 | 进行中 | 85% |
| 63 | `json-schema` | FormItem、`input-text`、`input-number`、`checkbox`、`switch`、`select` | 4 | 1 | 17 | 17 | P1 | 进行中 | 80% |
| 64 | `tabs-transfer` | `transfer`、`tabs` | 4 | 1 | 17 | 17 | P1 | 进行中 | 80% |
| 65 | `page` | `container`、`panel`、`flex`、`grid`、`tabs`、`action`、`service`、`dialog`、`drawer`、`crud`、`form`、`tpl`、`spinner`、`remark` | 1 | 1 | 14 | 14 | P1 | 已完成 | 100% |
| 66 | `divider` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 80% |
| 67 | `custom` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 90% |
| 68 | `code` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 92% |
| 69 | `color` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 92% |
| 70 | `date` / `datetime` / `time` / `month` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 90% |
| 71 | `html` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 90% |
| 72 | `iframe` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 90% |
| 73 | `json` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 80% |
| 74 | `log` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 85% |
| 75 | `number` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 95% |
| 76 | `markdown` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 88% |
| 77 | `office-viewer`（Word/Excel） | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 10% |
| 78 | `pdf-viewer` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 10% |
| 79 | `qrcode` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 90% |
| 80 | `barcode` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 88% |
| 81 | `sparkline` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 92% |
| 82 | `video` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 80% |
| 83 | `shape` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 95% |
| 84 | `slider` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 90% |
| 85 | `audio` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 80% |
| 86 | `web-component` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 80% |
| 87 | `amis` | — | 12 | 0 | 12 | 12 | P2 | 进行中 | 80% |
| 88 | `images` | `image` | 11 | 0 | 11 | 11 | P2 | 进行中 | 85% |
| 89 | `table-view` | `tpl`、`mapping`、`tag` | 9 | 0 | 9 | 9 | P2 | 进行中 | 80% |
| 90 | `steps` | `icon`、`tpl` | 9 | 0 | 9 | 9 | P2 | 进行中 | 88% |
| 91 | `property` | `tpl`、`mapping` | 9 | 0 | 9 | 9 | P2 | 进行中 | 95% |
| 92 | `breadcrumb` | `link`、`icon` | 9 | 0 | 9 | 9 | P2 | 进行中 | 85% |
| 93 | `anchor-nav` | `link`、`icon` | 9 | 0 | 9 | 9 | P2 | 进行中 | 85% |
| 94 | `grid-nav` | `icon`、`link`、`tpl` | 9 | 0 | 9 | 9 | P2 | 进行中 | 90% |
| 95 | `collapse` / `collapse-group` | `container`、`tpl` | 8 | 0 | 8 | 8 | P2 | 进行中 | 85% |
| 96 | `grid-2d` | `container` | 8 | 0 | 8 | 8 | P2 | 进行中 | 80% |
| 97 | `hbox` | `container` | 8 | 0 | 8 | 8 | P2 | 进行中 | 80% |
| 98 | `wrapper` | `container` | 8 | 0 | 8 | 8 | P2 | 进行中 | 80% |
| 99 | `switch-container` | `container` | 8 | 0 | 8 | 8 | P2 | 进行中 | 80% |
| 100 | `button-toolbar` | `action`、`container` | 7 | 0 | 7 | 7 | P2 | 进行中 | 80% |
| 101 | `carousel` | `image`、`tpl`、`action` | 7 | 0 | 7 | 7 | P2 | 进行中 | 88% |
| 102 | `search-box` | `action`、`icon` | 7 | 0 | 7 | 7 | P2 | 进行中 | 88% |
| 103 | `alert` | `action`、`icon` | 7 | 0 | 7 | 7 | P2 | 进行中 | 80% |
| 104 | `tasks` | `action`、`progress`、`status` | 7 | 0 | 7 | 7 | P2 | 进行中 | 80% |
| 105 | `timeline` | `icon`、`tpl`、`card` | 6 | 0 | 6 | 6 | P2 | 进行中 | 88% |
| 106 | `control` | FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 85% |
| 107 | `input-color` | FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 80% |
| 108 | `input-formula` | `formula`、FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 80% |
| 109 | `diff-editor` | FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 80% |
| 110 | `editor` | FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 85% |
| 111 | `input-rating` | FormItem、`icon` | 6 | 0 | 6 | 6 | P2 | 进行中 | 85% |
| 112 | `input-range` | FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 88% |
| 113 | `input-rich-text` | FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 25% |
| 114 | `input-signature` | FormItem | 6 | 0 | 6 | 6 | P2 | 进行中 | 80% |
| 115 | `fieldset` | FormItem、`container` | 6 | 0 | 6 | 6 | P2 | 进行中 | 80% |
| 116 | `group` | FormItem、`container` | 6 | 0 | 6 | 6 | P2 | 进行中 | 85% |
| 117 | `pagination-wrapper` | `pagination`、`container` | 6 | 0 | 6 | 6 | P2 | 进行中 | 80% |
| 118 | `portlet` | `tabs`、`action`、`container` | 6 | 0 | 6 | 6 | P2 | 进行中 | 85% |
| 119 | `checkboxes` | `checkbox`、Options、FormItem | 5 | 0 | 5 | 5 | P2 | 进行中 | 80% |
| 120 | `input-excel` | FormItem、`input-file` | 5 | 0 | 5 | 5 | P2 | 进行中 | 80% |
| 121 | `matrix-checkboxes` | `checkbox` | 5 | 0 | 5 | 5 | P2 | 进行中 | 80% |
| 122 | `table2` | `tpl`、`action`、`checkbox`、`popOver`、`badge`、`mapping` | 5 | 0 | 5 | 5 | P2 | 进行中 | 86% |
| 123 | `dropdown-button` | `action`、`button-group`、`tooltip-wrapper`、`icon` | 5 | 0 | 5 | 5 | P2 | 进行中 | 90% |
| 124 | `button-group-select` | Options、FormItem、`button-group` | 5 | 0 | 5 | 5 | P2 | 进行中 | 85% |
| 125 | `calendar` | `input-date`、`tpl` | 5 | 0 | 5 | 5 | P2 | 进行中 | 95% |
| 126 | `input-group` | `container`、`input-text` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 127 | `location-picker` | FormItem、`input-text` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 128 | `uuid` | FormItem、`input-text` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 129 | `input-password` | `input-text` | 4 | 0 | 4 | 4 | P2 | 进行中 | 94% |
| 130 | `input-repeat` | FormItem、`input-text` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 131 | `input-verification-code` | FormItem、`input-text` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 132 | `chained-select` | `select` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 133 | `input-city` | FormItem、`select` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 134 | `condition-builder` | FormItem、Options、`select`、`input-text`、`action` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 135 | `input-datetime-range` | `input-datetime`、`input-date-range` | 4 | 0 | 4 | 4 | P2 | 进行中 | 96% |
| 136 | `input-month-range` | `input-month`、`input-date-range` | 4 | 0 | 4 | 4 | P2 | 进行中 | 96% |
| 137 | `nested-select` | `select` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 138 | `input-quarter-range` | `input-quarter`、`input-date-range` | 4 | 0 | 4 | 4 | P2 | 进行中 | 96% |
| 139 | `chart-radios` | `radios`、`chart` | 4 | 0 | 4 | 4 | P2 | 进行中 | 80% |
| 140 | `input-tag` | `select`、`tag` | 4 | 0 | 4 | 4 | P2 | 进行中 | 85% |
| 141 | `input-time-range` | `input-time`、`input-date-range` | 4 | 0 | 4 | 4 | P2 | 进行中 | 96% |
| 142 | `tree-select` | `select`、`input-tree` | 4 | 0 | 4 | 4 | P2 | 已完成 | 100% |
| 143 | `input-year-range` | `input-year`、`input-date-range` | 4 | 0 | 4 | 4 | P2 | 进行中 | 96% |
| 144 | `list-select` | `select`、`list` | 4 | 0 | 4 | 4 | P2 | 进行中 | 85% |
| 145 | `input-kvs` | `input-kv`、`action` | 3 | 0 | 3 | 3 | P2 | 进行中 | 85% |
| 146 | `input-array` | `form`、`action`、`input-text`、`container` | 3 | 0 | 3 | 3 | P2 | 进行中 | 80% |
| 147 | `combo` | `form`、`action`、`container` | 3 | 0 | 3 | 3 | P2 | 进行中 | 80% |
| 148 | `input-sub-form` | `form`、`action`、`service`、`container` | 3 | 0 | 3 | 3 | P2 | 进行中 | 82% |
| 149 | `input-table` | `form`、`table`、`action`、`input-text`、`select`、`checkbox` | 3 | 0 | 3 | 3 | P2 | 进行中 | 80% |
| 150 | `json-schema-editor` | `json-schema`、`form`、`action` | 3 | 0 | 3 | 3 | P2 | 进行中 | 80% |
| 151 | `wizard` | `form`、`action`、`panel` | 3 | 0 | 3 | 3 | P2 | 进行中 | 80% |
| 152 | `transfer-picker` | `transfer`、`picker` | 0 | 0 | 0 | 0 | P2 | 进行中 | 80% |
| 153 | `tabs-transfer-picker` | `tabs-transfer`、`picker` | 0 | 0 | 0 | 0 | P2 | 进行中 | 80% |
| 154 | `app` | `page`、`nav`、`service` | 0 | 0 | 0 | 0 | P2 | 进行中 | 85% |


## 附录：侧栏没有、Vamis 已注册

不计入分类总数，避免和文档侧栏冲突。实现深度同样按「已注册 ≠ 完成」计。

| type | 归入 | 备注 | 进度 | vamis 文档 | amis 文档 |
|------|------|------|------|------|------|
| `vbox` | 布局 | 文档无独立页 | 50% | — | — |
| `crud2` | 数据展示 | 文档无独立页 | 35% | — | — |
| `card2` | 数据展示 | 文档无独立页 | 35% | — | — |
| `words` | 数据展示 | 文档无独立页；limit / 展开 / inTag 已接 | 65% | — | — |
| `operation` / `column-toggler` | 数据展示 | CRUD 配套 | 50% | `/components/table2` | `/zh-CN/components/table2` |
| `cell` / `table-cell` / `field` / `list-item-field` | 数据展示 | 含 `card-item-field` / `cell-field` 别名 | 40% | `/components/table2` | `/zh-CN/components/table2` |
| `list-item` / `flex-item` | 布局/展示 | 子节点 type | 40% | `/components/list、/components/flex` | `/zh-CN/components/list、/zh-CN/components/flex` |
| `users-select` | 数据输入 | **精简**：内置 3 个用户 | 25% | — | — |
| `icon-picker` / `icon-select` | 数据输入 | **精简**：8 个字符图标 | 25% | — | — |
| `input-email` / `input-url` / `text` / `native-*` | 数据输入 | `input-text` 别名 | 94% | `/components/form/input-text` | `/zh-CN/components/form/input-text` |
| `multi-select` | 数据输入 | `select` 别名 | 100% | `/components/form/select` | `/zh-CN/components/form/select` |
| `qr-code` | 数据展示 | `qrcode` 别名 | 45% | `/components/qrcode` | `/zh-CN/components/qrcode` |
| `static-json` / `static-table` | 数据展示 | json/table 别名 | 50% | `/components/json、/components/table` | `/zh-CN/components/json、/zh-CN/components/table` |
| `password` / `multiline-text` / `date-range` | 数据展示 | StaticValue | 50% | `/components/form/input-password、/components/form/input-text、/components/date` | `/zh-CN/components/form/input-password、/zh-CN/components/form/input-text、/zh-CN/components/date` |
| `tooltip` | 功能 | `tooltip-wrapper` 别名 | 92% | `/components/tooltip` | `/zh-CN/components/tooltip-wrapper` |
| `fieldSet` | 数据输入 | `fieldset` 别名 | 55% | `/components/form/fieldset` | `/zh-CN/components/form/fieldset` |
| `tags` | 数据展示 | 已注册为 Words（`inTag`），不是 `tag` 别名 | 55% | `/components/tag` | `/zh-CN/components/tag` |
| editor 语言族（`javascript-editor` 等） | 数据输入 | 全部指向 Monaco Editor（含 `js-editor` / `ts-editor`）；`yaml-editor`/`json-editor` 可开 schema 感知 | 85% | `/components/form/editor` | `/zh-CN/components/form/editor` |

同步状态里的 4 项遗漏已补齐（2026-12-20）：`cascader-select`、`card-item-field`、`cell-field`、`navigation`→nav。`map` 已并入 `mapping`、`pager` 已并入 `pagination` 别名；`js-editor` / `ts-editor` 已并入 `editor` 别名。

---

## 进度核对（更新至 2026-11-19）

- 范围：本清单 155 个侧栏条目；附录 17 项只登记别名/子节点，不参与百分比。
- 核对内容：
  - 150 个有 type 的行均能在 `register.ts` / `extras/*` 解析到渲染器文件；5 个特殊行（FormItem / Options 契约、`toast` 动作、`badge` / `popOver` 属性）按文档页核对。
  - amis 文档主路径（`../amis/docs/zh-CN/components`）与 vamis 文档页（`website/src/components`）逐项对应；
  - 30 个在 TODO 行最后更新后有渲染器提交的组件，按行内「缺 …」抽查对应渲染器；未发现已实现但仍标缺失的项，百分比维持。
- 本轮修正：
  - 汇总表与分类标题未随逐项更新：数据输入 47% → 48%，数据展示 54% → 55%，反馈 82% → 84%，合计 55% → 59%，≥50% 106 → 108。
  - `form/static`（55% → 65%）、`table`（50% → 55%）生成页滞后，已按 TODO 重新生成。
  - 文档地址两列导致 `website/scripts/gen-component-pages.mjs` 的 `parseTodo` 失配；已改为按 8 列解析并跳过 `（契约）`/`（动作 …）` 行。
  - 新增「实现标准」后复审：`page` 的 `pullRefresh` 未接，状态由「已完成」降为「进行中」；已完成 2 → 1、进行中 153 → 154。
- 优先级重算（2026-10-28）：原「先按深度分层、层内再按被依赖」会把 `pdf-viewer` 等无人依赖叶子排在 `action` 前面。改为 Kahn 拓扑 + 综合分 `S = 被依赖 × 8 + 深度`（脚本 `scripts/component-priority.mjs`）。当时 `action` #5、`form` #49；依赖列仍把 tooltip/badge/toast 当装饰。
- 优先级重算（2026-11-04）：**全表**按构建依赖补边，不是只改 Action。补 `withBadge` 宿主、`FormItem.labelRemark`→`remark`→`tooltip-wrapper`、Form `wrapWithPanel`→`panel`、Spinner 宿主、Table `itemBadge`、`input-text` 选择器+`addOn`、`calendar` extends `input-date`。互开（action↔dialog、icon↔badge、popOver↔dialog）不写回边。就绪集先比解锁分 U。
- 优先级重算（2026-11-04 示例核对）：`scripts/audit-amis-examples.mjs` 收割 Amis 文档 ```schema **1882** 份（失败 2）+ examples 112。按专章/主路径示例修正：加 `nav.itemBadge`、`page.remark`、list/cards `popOver`、timeline→`card`、transfer/input-tree→Options、`dropdown-button`→icon；删 checkbox/radio `withBadge`（badge.md 未列）、`table → checkbox`（`selectable` 不是 `type: checkbox`）。主干序号未变：`icon` #1 → `badge` #2 → `tpl` #3 → `tooltip-wrapper` #4 → `remark` #5 → FormItem #6 → `action` #8；`spinner` #12、`form` #27、`dialog` #44、`crud` #64、`page` #65。百分比未改。
- 同步（2026-11-15）：按 155 行重算汇总为 **3 已完成 / 152 进行中 / 0 未开始，平均 67%，≥50% 114**；分类均：布局 91%、功能 82%、数据输入 58%、数据展示 64%、反馈 90%、其他 84%。同步优先级表 3 行（FormItem 88→90、select 90→92、chart 60→62）与 4 个页面 banner（input-datetime / group / input-time / chart）。
- 打回（2026-11-16）：禁止「主路径 + 缺 themeCss」进 80%。布局壳 / 包装器 / 对照大面积失败从 80–90 打回 40–70。汇总 **67% → 62%**，≥80% **47**，≥50% **111**。分类均：布局 73%、功能 72%、数据输入 57%、数据展示 62%、反馈 86%、其他 58%。
- 同步（2026-11-17）：优先级表 `form` 72→75、`collapse` 85→70；汇总维持 **62% / ≥80% 47 / ≥50% 111**。测试 **1030**、`typecheck` 0；type 覆盖 **185/189**。
- 推进（2026-11-17）：InputTree 50→55，Options 保持 88%；测试 **1031**、`typecheck` 0；汇总仍 **62% / ≥80% 47 / ≥50% 111**。
- 树盒模型对齐（2026-11-17）：InputTree 55→60；测试 **1032**、`typecheck` 0；汇总仍 **62% / ≥80% 47 / ≥50% 111**。
- 推进（2026-11-18）：InputTree / TreeSelect 70→75（sm 复选框 / SearchBox / 内联 CUD）；测试 **1047**、`typecheck` 0；汇总仍 **62% / ≥80% 47 / ≥50% 111**。
- 推进（2026-11-18）：InputTree / TreeSelect 75→78（`addControls` / `editControls` Dialog）；汇总仍 **62% / ≥80% 47 / ≥50% 111**。
- 勾选语义与文档复核（2026-11-18）：InputTree / TreeSelect 保持 78%；测试 **1052**、`typecheck` 0。修正数据输入分类标题、深色回归表与附录别名进度；主表 / 全量顺序 / 页面 banner 一致，依赖图由 `component-priority.mjs` 重生。
- 复杂度盘点与设计文档（2026-11-18）：155 项按 Amis 入口源码 LOC + 依赖 + 集成面分为 S 轻 7 / M 中 60 / L 重 40 / XL 特重 48，新增 155 篇 [组件设计文档](../../design/component/README.md) 与本文件「实现复杂度评估」表；汇总仍 **62% / ≥80% 47 / ≥50% 111**，测试 **1062**、`typecheck` 0。
- 概念章节收口（2026-11-18）：Action 控制流已接，进度保持 95%；Chart 接 click / `clickAction`，62→65。同步主表、全量顺序、组件设计文档与依赖图。
- 状态同步（2026-11-18）：重跑覆盖与测试，type **185/189**、测试 **1128**、`typecheck` 0。主表 / 全量顺序 / 组件页 banner 一致，未重生依赖图，百分比不改（155 行均值 62.6%，公布汇总仍 **62%** / ≥80% 47 / ≥50% 111）。
- 侧栏优先级同步（2026-11-19）：站点左侧导航栏的 P0 / P1 / P2 写入「全量顺序」新增「侧栏」列（`component-priority.mjs` 生成，与 `playground/src/docs/component-priority.ts` 的 `STAGE_RANK_MAX` 同口径）与「实现复杂度评估」新增「侧栏」列；155 行全部映射，优先级分档与百分比不变。依赖图随脚本重生（`pagination` 进度同步为 98%）。
- Options 虚拟列表（2026-11-19）：`optionsControlConfig` 新增 `virtualThreshold`（默认 100）/ `itemHeight`（默认 32）；Select 桌面平铺选项按 266 视口切片、固定行高滚动，搜索回落整表并回顶部。Amis 实测同为 32 行高 / 266 视口 / 200 项滚动高 6400。Options 保持 88%（分组菜单、Picker/Transfer/树未复用，远程缓存未接），Select 保持 92%；对照 Options 页 **38/39**（既有 `selectFirst` 值差，非本刀），测试 **1153**、`typecheck` 0。
- 状态同步（2026-11-19）：重跑覆盖、全量单测、typecheck 与构建；type **185/189**、测试 **1177**、`typecheck` 0、静态路由 **242**。155 行均值 **62.7%**，公布汇总仍 **62% / ≥80% 47 / ≥50% 111**，百分比不改。
- Dialog（2026-11-20）：事件、feedback、close:name、Spinner overlay、盒模型、连续拖拽 / resize 回夹和文档示例对齐。进度 88%→100%；测试 **1194**、`typecheck` 0；桌面 / 移动各 **22/23**（P0 0，余 1 条 schema-tree 定位假阴性）。
- 节点路径模式（2026-11-22）：InputTree / TreeSelect 79→80。core 对齐 Amis `normalizeNodePath` 与五档 `transform2NodePath` 值矩阵；路径输入按叶子勾选，输出按完整父链回写；defer 只串行加载路径父链，共享父节点 in-flight 去重，兄弟不请求。文档路径示例真实浏览器核过；InputTree 桌面 / 移动 **26/31**、TreeSelect **14/16**（均 P0 0）；测试 **1313**、`typecheck` 0。汇总 **62% / ≥80% 49 / ≥50% 111**。
- TreeSelect searchable / 浮层盒模型（2026-11-22）：Amis TreeSelect 的检索输入属于 ResultBox 触发器，不在 Popover。Vamis 把输入移回触发器并即时过滤；Popup / Popover 不再重复 SearchBox。根宽度 resize 与 Select 同规则，Overlay gap 4；外层 Popover 透明，内层 Tree 对齐 `1px` 边框、`4px 10px` padding、`-1px` 上移和 `400px` 最大高度。TreeSelect 保持 80%，对照 **14/16**（P0 0）；测试 **1315**、`typecheck` 0。
- TreeSelect 搜索选项 / 自定义节点（2026-11-22）：`source` 初始化树，`autoComplete` 按 `term` 远程替换并恢复 source；URL 内 `$term` 按 Amis tokenize 插值。共享 TreeBranch 支持 `menuTpl` 与 `iconField`，自定义图标走 `resolveIcon`。TreeSelect 80→82，搜索选项与自定义选项渲染示例浏览器核过；测试 **1318**、`typecheck` 0，对照桌面 / 移动 **14/16**（P0 0）。
- TreeSelect 事件与动作（2026-11-23）：`focus → change → blur` 顺序、change preventDefault、pristine reset、reload source 与 setValue 已接；TreeSelect 82→85。测试 **1320**、`typecheck` 0，对照桌面 / 移动 **14/16**（P0 0）。余 `add/edit/delete` 组件动作与虚拟列表。
- TreeSelect CUD 动作（2026-11-23）：`add/edit/delete` 复用 `*Confirm`、CUD API 和树更新，支持 parentValue / originValue 定位。TreeSelect 85→87；测试 **1321**、`typecheck` 0，对照桌面 / 移动 **14/16**（P0 0）。余虚拟列表、nodeBehavior、标签溢出与 heightAuto。
- TreeSelect 节点行为与标签溢出（2026-11-23）：`nodeBehavior` check/unfold 与空行为、`maxTagCount` / `overflowTagPopover` 已接；heightAuto 在 Amis TreeSelect 未透传，不计缺口。TreeSelect 87→89；测试 **1324**、`typecheck` 0，对照桌面 / 移动 **14/16**（P0 0）。余虚拟列表。
- 树虚拟列表（2026-11-23）：共享 `TreeBranch` 按 Amis Tree 的 `virtualThreshold` 对可见行窗口化；首行实测行高、实际滚动视口优先、上下 spacer 补总高，检索缩表回顶部，后部窗口仍按完整树绝对索引写值。InputTree 80→82、TreeSelect 89→92；测试 **1329**、`typecheck` 0，对照桌面 / 移动 InputTree **26/31**、TreeSelect **14/16**（均 P0 0）。真实浏览器核过 160px 视口 / 8 行窗口 / 416px 总高与滚动换窗。
- TreeSelect 100% 收口（2026-11-23）：补齐 `itemClick`、`staticItemClick`、`minLength` / `maxLength` 选中数量限制与 Amis 专用校验文案、`hideRoot` / `rootLabel` / `rootValue` 根节点、`optionsPlaceholder` 空态和 `deferLoadFinished` 回归；`reset` / `clear` 按 Amis 源码分别使用 pristine / resetValue。TreeSelect 92→100、InputTree 82→85；测试 **1339**、`typecheck` 0，对照桌面 / 移动 TreeSelect **14/16**、InputTree **26/31**（均 P0 0）。
- Options 默认删除确认（2026-11-23）：对齐 OptionsControl 默认 `deleteConfirmText = 'deleteConfirm'`，Select / InputTree / TreeSelect 未配置时也弹「确认要删除？」；显式 `false` / `null` / 空串关闭。修正旧回归“未配置不确认”。测试 **1341**、`typecheck` 0。
- Transfer list/table 虚拟化（2026-11-23）：左右栏各自按 `virtualThreshold`（默认 100）/ `itemHeight`（默认 38）切片，实际视口优先、上下 spacer 补总高；table 表头 sticky，搜索缩表回顶，后部行仍按完整值移除。Transfer 65→70；测试 **1346**、`typecheck` 0。
- InputTree 100% 收口（2026-11-23）：补齐 `change`（preventDefault）、完整 scoped 动作、heightAuto / className / highlightTxt、collapsed / unfolded、删除已选节点 change，并核 Amis 源码未消费 toolbar / draggable / itemHeight。InputTree 85→100；测试 **1356**、`typecheck` 0，对照桌面 / 移动 **26/31**（P0 0）。
- 结论：逐行状态与进度以本清单为准；旧汇总与生成页已按行值校正。


## 实现复杂度评估（2026-11-18）

口径：**Amis 源码复杂度优先**。入口 `@Renderer` / `@FormItem` / `OptionsControl` 源文件行数（不含 Amis UI 内部实现）+ TODO 全量顺序表的依赖数 + Vamis 源码实际出现的集成面（表单/数据域/浮层/API/动作/子 Schema）。Vamis 当前 LOC 只作实现现状参考，**不因为它已写得少而降级**。逐组件设计见 [docs/design/component](../../design/component/README.md)。「侧栏」列 = 站点左侧导航栏优先级（P0 / P1 / P2），口径与「全量顺序」及 `playground/src/docs/component-priority.ts` 一致，用于按导航档位筛复杂度；不参与分级。

汇总：**155** 项 · S 轻 **7** · M 中 **60** · L 重 **40** · XL 特重 **48**。

分级：S ≤120 行且无/单依赖且无数据域/浮层/API；M 120–399 行或 2–4 依赖或有单一集成；L 400–799 行或 ≥5 依赖或 Amis 250+ 且带数据域/浮层；XL ≥800 行或 ≥8 依赖或表单/表格/CRUD/页面/编辑器等枢纽。

| # | 分类 | 组件 | type | 侧栏 | 等级 | Amis LOC | Vamis LOC | 依赖 | 集成面 | 设计 |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | 布局 | Page 页面 | `page` | P1 | XL 特重 | 1329 | 355 | 14 | 数据域/浮层/API/动作/子 Schema | [设计](../../design/component/layout/page.md) |
| 2 | 布局 | Container 容器 | `container` | P0 | L 重 | 275 | 54 | 1 | 数据域/子 Schema | [设计](../../design/component/layout/container.md) |
| 3 | 布局 | Collapse 折叠器 | `collapse/collapse-group` | P2 | L 重 | 537 | 264 | 2 | 数据域/浮层/动作/子 Schema | [设计](../../design/component/layout/collapse.md) |
| 4 | 布局 | Divider 分割线 | `divider` | P2 | M 中 | 194 | 57 | 1 | 数据域/子 Schema | [设计](../../design/component/layout/divider.md) |
| 5 | 布局 | Flex 布局 | `flex` | P1 | M 中 | 252 | 45 | 1 | 子 Schema | [设计](../../design/component/layout/flex.md) |
| 6 | 布局 | Grid 水平分栏 | `grid` | P1 | L 重 | 333 | 58 | 1 | 数据域/子 Schema | [设计](../../design/component/layout/grid.md) |
| 7 | 布局 | Grid 2D 布局 | `grid-2d` | P2 | M 中 | 232 | 34 | 1 | 数据域/子 Schema | [设计](../../design/component/layout/grid-2d.md) |
| 8 | 布局 | HBox 布局 | `hbox` | P2 | M 中 | 226 | 94 | 1 | 数据域/子 Schema | [设计](../../design/component/layout/hbox.md) |
| 9 | 布局 | Pagination 分页 | `pagination` | P1 | M 中 | 143 | 235 | 1 | 数据域/浮层/动作 | [设计](../../design/component/layout/pagination.md) |
| 10 | 布局 | PaginationWrapper 分页容器 | `pagination-wrapper` | P2 | M 中 | 143 | 78 | 2 | 数据域/子 Schema | [设计](../../design/component/layout/pagination-wrapper.md) |
| 11 | 布局 | Panel 面板 | `panel` | P1 | L 重 | 435 | 99 | 3 | 数据域/子 Schema | [设计](../../design/component/layout/panel.md) |
| 12 | 布局 | Tabs 选项卡 | `tabs` | P1 | XL 特重 | 1182 | 780 | 3 | 数据域/浮层/动作/子 Schema | [设计](../../design/component/layout/tabs.md) |
| 13 | 布局 | Wrapper 包裹容器 | `wrapper` | P2 | M 中 | 84 | 35 | 1 | 数据域/子 Schema | [设计](../../design/component/layout/wrapper.md) |
| 14 | 布局 | Portlet 门户栏目 | `portlet` | P2 | L 重 | 424 | 180 | 3 | 数据域/浮层/动作/子 Schema | [设计](../../design/component/layout/portlet.md) |
| 15 | 布局 | switch-container 状态容器 | `switch-container` | P2 | M 中 | 200 | 25 | 1 | 数据域/子 Schema | [设计](../../design/component/layout/switch-container.md) |
| 16 | 功能 | Action 行为按钮 | `action` | P0 | XL 特重 | 781 | 391 | 5 | 数据域/浮层/动作/子 Schema | [设计](../../design/component/functional/action.md) |
| 17 | 功能 | App 多页应用 | `app` | P2 | L 重 | 582 | 95 | 3 | 数据域/子 Schema | [设计](../../design/component/functional/app.md) |
| 18 | 功能 | Button 按钮 | `button` | P1 | XL 特重 | 1005 | 391 | 1 | 数据域/浮层/动作/子 Schema | [设计](../../design/component/functional/button.md) |
| 19 | 功能 | ButtonGroup 按钮组 | `button-group` | P1 | M 中 | 94 | 29 | 2 | 子 Schema | [设计](../../design/component/functional/button-group.md) |
| 20 | 功能 | Breadcrumb 面包屑 | `breadcrumb` | P2 | M 中 | 168 | 121 | 2 | 数据域 | [设计](../../design/component/functional/breadcrumb.md) |
| 21 | 功能 | Custom 自定义组件 | `custom` | P2 | M 中 | 235 | 252 | 1 | 子 Schema | [设计](../../design/component/functional/custom.md) |
| 22 | 功能 | DropDownButton 下拉按钮 | `dropdown-button` | P2 | L 重 | 608 | 251 | 4 | 数据域/浮层/子 Schema | [设计](../../design/component/functional/dropdown-button.md) |
| 23 | 功能 | Service 功能型容器 | `service` | P1 | XL 特重 | 932 | 303 | 4 | 数据域/浮层/API/动作/子 Schema | [设计](../../design/component/functional/service.md) |
| 24 | 功能 | Nav 导航 | `nav` | P1 | XL 特重 | 1688 | 80 | 5 | 数据域 | [设计](../../design/component/functional/nav.md) |
| 25 | 功能 | AnchorNav 锚点导航 | `anchor-nav` | P2 | L 重 | 252 | 65 | 2 | 数据域/子 Schema | [设计](../../design/component/functional/anchor-nav.md) |
| 26 | 功能 | TooltipWrapper 文字提示容器 | `tooltip-wrapper` | P0 | L 重 | 338 | 146 | 1 | 数据域/浮层/子 Schema | [设计](../../design/component/functional/tooltip.md) |
| 27 | 功能 | PopOver 弹出提示 | `popOver` | P1 | L 重 | 356 | 448 | 1 | 数据域/浮层/子 Schema | [设计](../../design/component/functional/popover.md) |
| 28 | 数据输入 | Form 表单 | `form` | P1 | XL 特重 | 2657 | 761 | 18 | 数据域/浮层/API/动作/子 Schema | [设计](../../design/component/form/form.md) |
| 29 | 数据输入 | FormItem 表单项通用 | `formitem` | P0 | XL 特重 | 2438 | 196 | 0 | 表单/数据域/子 Schema | [设计](../../design/component/form/formitem.md) |
| 30 | 数据输入 | Control 表单项包裹 | `control` | P2 | S 轻 | 53 | 29 | 1 | 子 Schema | [设计](../../design/component/form/control.md) |
| 31 | 数据输入 | Options 选择器表单项 | `options` | P0 | XL 特重 | 1487 | 791 | 0 | 表单/数据域/浮层/API/动作/子 Schema | [设计](../../design/component/form/options.md) |
| 32 | 数据输入 | InputArray 数组输入框 | `input-array` | P2 | M 中 | 70 | 97 | 4 | 表单/子 Schema | [设计](../../design/component/form/input-array.md) |
| 33 | 数据输入 | ButtonToolbar 按钮工具栏 | `button-toolbar` | P2 | M 中 | 72 | 19 | 2 | 子 Schema | [设计](../../design/component/form/button-toolbar.md) |
| 34 | 数据输入 | ButtonGroupSelect 按钮点选 | `button-group-select` | P2 | M 中 | 219 | 96 | 3 | 表单 | [设计](../../design/component/form/button-group-select.md) |
| 35 | 数据输入 | ChainedSelect 链式下拉框 | `chained-select` | P2 | L 重 | 491 | 93 | 1 | 表单 | [设计](../../design/component/form/chain-select.md) |
| 36 | 数据输入 | Checkbox 勾选框 | `checkbox` | P1 | L 重 | 316 | 219 | 1 | 表单/数据域/浮层/动作/子 Schema | [设计](../../design/component/form/checkbox.md) |
| 37 | 数据输入 | Checkboxes 复选框 | `checkboxes` | P2 | L 重 | 544 | 52 | 3 | 表单 | [设计](../../design/component/form/checkboxes.md) |
| 38 | 数据输入 | InputCity 城市选择器 | `input-city` | P2 | L 重 | 633 | 50 | 2 | 表单 | [设计](../../design/component/form/input-city.md) |
| 39 | 数据输入 | InputColor 颜色选择器 | `input-color` | P2 | M 中 | 118 | 48 | 1 | 表单 | [设计](../../design/component/form/input-color.md) |
| 40 | 数据输入 | Combo 组合 | `combo` | P2 | XL 特重 | 2154 | 829 | 3 | 表单/子 Schema | [设计](../../design/component/form/combo.md) |
| 41 | 数据输入 | ConditionBuilder 条件组合 | `condition-builder` | P2 | XL 特重 | 257 | 121 | 5 | 表单 | [设计](../../design/component/form/condition-builder.md) |
| 42 | 数据输入 | InputDate 日期选择器 | `input-date` | P1 | XL 特重 | 824 | 552 | 1 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/input-date.md) |
| 43 | 数据输入 | InputDatetime 日期时间 | `input-datetime` | P1 | XL 特重 | 824 | 552 | 1 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/input-datetime.md) |
| 44 | 数据输入 | InputMonth 月份选择器 | `input-month` | P1 | XL 特重 | 824 | 77 | 1 | 表单 | [设计](../../design/component/form/input-month.md) |
| 45 | 数据输入 | InputDateRange 日期范围 | `input-date-range` | P1 | L 重 | 408 | 711 | 2 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/input-date-range.md) |
| 46 | 数据输入 | InputDatetimeRange 日期时间范围 | `input-datetime-range` | P2 | L 重 | 408 | 711 | 2 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/input-datetime-range.md) |
| 47 | 数据输入 | InputMonthRange 月份范围 | `input-month-range` | P2 | M 中 | 95 | 116 | 2 | 表单 | [设计](../../design/component/form/input-month-range.md) |
| 48 | 数据输入 | InputKV 键值对 | `input-kv` | P1 | XL 特重 | 2154 | 57 | 3 | 表单 | [设计](../../design/component/form/input-kv.md) |
| 49 | 数据输入 | InputKVS 键值对象 | `input-kvs` | P2 | XL 特重 | 2154 | 31 | 2 | 表单 | [设计](../../design/component/form/input-kvs.md) |
| 50 | 数据输入 | InputFormula 公式编辑器 | `input-formula` | P2 | L 重 | 257 | 79 | 2 | 表单/数据域/动作 | [设计](../../design/component/form/input-formula.md) |
| 51 | 数据输入 | DiffEditor 对比编辑器 | `diff-editor` | P2 | XL 特重 | 265 | 207 | 1 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/diff-editor.md) |
| 52 | 数据输入 | Editor 代码编辑器 | `editor` | P2 | XL 特重 | 455 | 283 | 1 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/editor.md) |
| 53 | 数据输入 | FieldSet 表单项集合 | `fieldset` | P2 | M 中 | 164 | 30 | 2 | 表单/子 Schema | [设计](../../design/component/form/fieldset.md) |
| 54 | 数据输入 | InputExcel Excel 解析 | `input-excel` | P2 | XL 特重 | 975 | 22 | 2 | 表单 | [设计](../../design/component/form/input-excel.md) |
| 55 | 数据输入 | InputFile 文件上传 | `input-file` | P1 | XL 特重 | 1657 | 938 | 1 | 表单/数据域/浮层/API/动作 | [设计](../../design/component/form/input-file.md) |
| 56 | 数据输入 | Formula 公式 | `formula` | P1 | M 中 | 181 | 79 | 1 | 表单/数据域/动作 | [设计](../../design/component/form/formula.md) |
| 57 | 数据输入 | Group 表单项组 | `group` | P2 | M 中 | 277 | 43 | 2 | 表单/子 Schema | [设计](../../design/component/form/group.md) |
| 58 | 数据输入 | Hidden 隐藏字段 | `hidden` | P1 | M 中 | 35 | 9 | 1 | 表单 | [设计](../../design/component/form/hidden.md) |
| 59 | 数据输入 | InputImage 图片 | `input-image` | P1 | XL 特重 | 2187 | 938 | 2 | 表单/数据域/浮层/API/动作 | [设计](../../design/component/form/input-image.md) |
| 60 | 数据输入 | InputGroup 输入框组合 | `input-group` | P2 | M 中 | 297 | 30 | 2 | 表单/子 Schema | [设计](../../design/component/form/input-group.md) |
| 61 | 数据输入 | ListSelect 选择器 | `list-select` | P2 | M 中 | 272 | 45 | 2 | 表单 | [设计](../../design/component/form/list-select.md) |
| 62 | 数据输入 | LocationPicker 地理位置 | `location-picker` | P2 | L 重 | 216 | 923 | 2 | 表单 | [设计](../../design/component/form/location-picker.md) |
| 63 | 数据输入 | UUID 随机 ID | `uuid` | P2 | M 中 | 54 | 24 | 2 | 表单 | [设计](../../design/component/form/uuid.md) |
| 64 | 数据输入 | MatrixCheckboxes 矩阵勾选 | `matrix-checkboxes` | P2 | L 重 | 587 | 54 | 1 | 表单 | [设计](../../design/component/form/matrix-checkboxes.md) |
| 65 | 数据输入 | NestedSelect 级联选择器 | `nested-select` | P2 | XL 特重 | 1120 | 81 | 1 | 表单 | [设计](../../design/component/form/nestedselect.md) |
| 66 | 数据输入 | InputNumber 数字输入 | `input-number` | P1 | L 重 | 703 | 549 | 1 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/input-number.md) |
| 67 | 数据输入 | InputPassword 密码 | `input-password` | P2 | XL 特重 | 1387 | 656 | 1 | 表单/数据域/浮层/API/动作/子 Schema | [设计](../../design/component/form/input-password.md) |
| 68 | 数据输入 | Picker 列表选择器 | `picker` | P1 | XL 特重 | 911 | 280 | 2 | 表单/数据域/浮层/API/子 Schema | [设计](../../design/component/form/picker.md) |
| 69 | 数据输入 | InputQuarter 季度 | `input-quarter` | P1 | XL 特重 | 824 | 77 | 1 | 表单 | [设计](../../design/component/form/input-quarter.md) |
| 70 | 数据输入 | InputQuarterRange 季度范围 | `input-quarter-range` | P2 | M 中 | 93 | 116 | 2 | 表单 | [设计](../../design/component/form/input-quarter-range.md) |
| 71 | 数据输入 | Radio 单选框 | `radio` | P1 | M 中 | 186 | 219 | 1 | 表单/数据域/浮层/动作/子 Schema | [设计](../../design/component/form/radio.md) |
| 72 | 数据输入 | Radios 单选框 | `radios` | P1 | L 重 | 300 | 49 | 2 | 表单/数据域 | [设计](../../design/component/form/radios.md) |
| 73 | 数据输入 | ChartRadios 图表单选框 | `chart-radios` | P2 | L 重 | 183 | 10 | 2 | 表单 | [设计](../../design/component/form/chart-radios.md) |
| 74 | 数据输入 | InputRating 评分 | `input-rating` | P2 | M 中 | 240 | 36 | 2 | 表单 | [设计](../../design/component/form/input-rating.md) |
| 75 | 数据输入 | InputRange 滑块 | `input-range` | P2 | XL 特重 | 803 | 93 | 1 | 表单 | [设计](../../design/component/form/input-range.md) |
| 76 | 数据输入 | InputRepeat 重复频率 | `input-repeat` | P2 | M 中 | 252 | 32 | 2 | 表单 | [设计](../../design/component/form/input-repeat.md) |
| 77 | 数据输入 | InputRichText 富文本 | `input-rich-text` | P2 | XL 特重 | 464 | 27 | 1 | 表单 | [设计](../../design/component/form/input-rich-text.md) |
| 78 | 数据输入 | Select 下拉框 | `select` | P1 | XL 特重 | 812 | 832 | 3 | 表单/数据域/浮层/子 Schema | [设计](../../design/component/form/select.md) |
| 79 | 数据输入 | InputSubForm 子表单 | `input-sub-form` | P2 | L 重 | 648 | 71 | 4 | 表单/子 Schema | [设计](../../design/component/form/input-sub-form.md) |
| 80 | 数据输入 | Switch 开关 | `switch` | P1 | M 中 | 207 | 260 | 1 | 表单/数据域/浮层/动作/子 Schema | [设计](../../design/component/form/switch.md) |
| 81 | 数据输入 | Static 静态展示 | `static` | P1 | M 中 | 236 | 139 | 3 | 表单/数据域/浮层/子 Schema | [设计](../../design/component/form/static.md) |
| 82 | 数据输入 | InputTable 表格 | `input-table` | P2 | XL 特重 | 2412 | 392 | 6 | 表单/子 Schema | [设计](../../design/component/form/input-table.md) |
| 83 | 数据输入 | InputTag 标签选择器 | `input-tag` | P2 | L 重 | 786 | 91 | 2 | 表单 | [设计](../../design/component/form/input-tag.md) |
| 84 | 数据输入 | InputText 输入框 | `input-text` | P1 | XL 特重 | 1387 | 656 | 3 | 表单/数据域/浮层/API/动作/子 Schema | [设计](../../design/component/form/input-text.md) |
| 85 | 数据输入 | Textarea 多行输入框 | `textarea` | P1 | L 重 | 258 | 320 | 1 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/textarea.md) |
| 86 | 数据输入 | InputTime 时间 | `input-time` | P1 | XL 特重 | 824 | 552 | 1 | 表单/数据域/浮层/动作 | [设计](../../design/component/form/input-time.md) |
| 87 | 数据输入 | InputTimeRange 时间范围 | `input-time-range` | P2 | L 重 | 408 | 25 | 2 | 表单 | [设计](../../design/component/form/input-time-range.md) |
| 88 | 数据输入 | Transfer 穿梭器 | `transfer` | P1 | XL 特重 | 773 | 204 | 3 | 表单/API | [设计](../../design/component/form/transfer.md) |
| 89 | 数据输入 | TransferPicker 穿梭选择器 | `transfer-picker` | P2 | L 重 | 230 | 26 | 2 | 表单/浮层 | [设计](../../design/component/form/transfer-picker.md) |
| 90 | 数据输入 | TabsTransfer 组合穿梭器 | `tabs-transfer` | P1 | L 重 | 377 | 30 | 2 | 表单 | [设计](../../design/component/form/tabs-transfer.md) |
| 91 | 数据输入 | TabsTransferPicker | `tabs-transfer-picker` | P2 | L 重 | 177 | 30 | 2 | 表单 | [设计](../../design/component/form/tabs-transfer-picker.md) |
| 92 | 数据输入 | InputTree 树形选择框 | `input-tree` | P1 | XL 特重 | 744 | 64 | 3 | 表单 | [设计](../../design/component/form/input-tree.md) |
| 93 | 数据输入 | TreeSelect 树形选择器 | `tree-select` | P2 | XL 特重 | 970 | 260 | 2 | 表单/浮层 | [设计](../../design/component/form/treeselect.md) |
| 94 | 数据输入 | InputYear 年输入 | `input-year` | P1 | XL 特重 | 824 | 77 | 1 | 表单 | [设计](../../design/component/form/input-year.md) |
| 95 | 数据输入 | InputYearRange 年份范围 | `input-year-range` | P2 | M 中 | 91 | 116 | 2 | 表单 | [设计](../../design/component/form/input-year-range.md) |
| 96 | 数据输入 | JsonSchema | `json-schema` | P1 | L 重 | 77 | 43 | 6 | 表单 | [设计](../../design/component/form/json-schema.md) |
| 97 | 数据输入 | JsonSchema Editor | `json-schema-editor` | P2 | M 中 | 156 | 43 | 3 | 表单 | [设计](../../design/component/form/json-schema-editor.md) |
| 98 | 数据输入 | InputSignature 签名面板 | `input-signature` | P2 | M 中 | 219 | 68 | 1 | 表单 | [设计](../../design/component/form/input-signature.md) |
| 99 | 数据输入 | InputVerificationCode 验证码 | `input-verification-code` | P2 | M 中 | 103 | 37 | 2 | 表单 | [设计](../../design/component/form/input-verification-code.md) |
| 100 | 数据展示 | CRUD 增删改查 | `crud` | P1 | XL 特重 | 3359 | 692 | 11 | 浮层/API/动作/子 Schema | [设计](../../design/component/display/crud.md) |
| 101 | 数据展示 | Table 表格 | `table` | P1 | XL 特重 | 3223 | 2074 | 5 | 浮层/API/动作/子 Schema | [设计](../../design/component/display/table.md) |
| 102 | 数据展示 | Table2 表格 | `table2` | P2 | XL 特重 | 2352 | 387 | 6 | 子 Schema | [设计](../../design/component/display/table2.md) |
| 103 | 数据展示 | Table View 表格视图 | `table-view` | P2 | M 中 | 352 | 59 | 3 | 子 Schema | [设计](../../design/component/display/table-view.md) |
| 104 | 数据展示 | Calendar 日历日程 | `calendar` | P2 | M 中 | 59 | 188 | 2 | 数据域/浮层 | [设计](../../design/component/display/calendar.md) |
| 105 | 数据展示 | Card 卡片 | `card` | P1 | XL 特重 | 940 | 319 | 5 | 浮层/子 Schema | [设计](../../design/component/display/card.md) |
| 106 | 数据展示 | Cards 卡片组 | `cards` | P1 | XL 特重 | 1318 | 500 | 3 | 动作/子 Schema | [设计](../../design/component/display/cards.md) |
| 107 | 数据展示 | Carousel 轮播图 | `carousel` | P2 | XL 特重 | 976 | 127 | 3 | 子 Schema | [设计](../../design/component/display/carousel.md) |
| 108 | 数据展示 | Chart 图表 | `chart` | P1 | XL 特重 | 935 | 164 | 1 | API/动作 | [设计](../../design/component/display/chart.md) |
| 109 | 数据展示 | Code 代码高亮 | `code` | P2 | M 中 | 377 | 159 | 1 | — | [设计](../../design/component/display/code.md) |
| 110 | 数据展示 | Color 颜色 | `color` | P2 | S 轻 | 71 | 51 | 1 | — | [设计](../../design/component/display/color.md) |
| 111 | 数据展示 | Date 日期时间 | `date/datetime/time/month` | P2 | M 中 | 250 | 51 | 1 | — | [设计](../../design/component/display/date.md) |
| 112 | 数据展示 | Each 循环渲染器 | `each` | P1 | M 中 | 193 | 43 | 1 | 子 Schema | [设计](../../design/component/display/each.md) |
| 113 | 数据展示 | Html | `html` | P2 | L 重 | 284 | 74 | 1 | 浮层 | [设计](../../design/component/display/html.md) |
| 114 | 数据展示 | Icon 图标 | `icon` | P0 | M 中 | 129 | 33 | 1 | 数据域 | [设计](../../design/component/display/icon.md) |
| 115 | 数据展示 | iFrame | `iframe` | P2 | M 中 | 329 | 40 | 1 | — | [设计](../../design/component/display/iframe.md) |
| 116 | 数据展示 | Image 图片 | `image` | P1 | L 重 | 798 | 212 | 1 | 数据域/浮层/动作 | [设计](../../design/component/display/image.md) |
| 117 | 数据展示 | Images 图片集 | `images` | P2 | XL 特重 | 998 | 32 | 1 | — | [设计](../../design/component/display/images.md) |
| 118 | 数据展示 | GridNav 宫格导航 | `grid-nav` | P2 | M 中 | 224 | 76 | 3 | — | [设计](../../design/component/display/grid-nav.md) |
| 119 | 数据展示 | Json | `json` | P2 | M 中 | 199 | 54 | 1 | — | [设计](../../design/component/display/json.md) |
| 120 | 数据展示 | Link 链接 | `link` | P1 | M 中 | 131 | 76 | 2 | 子 Schema | [设计](../../design/component/display/link.md) |
| 121 | 数据展示 | List 列表 | `list` | P1 | XL 特重 | 1882 | 504 | 4 | 浮层/动作/子 Schema | [设计](../../design/component/display/list.md) |
| 122 | 数据展示 | Log 实时日志 | `log` | P2 | L 重 | 555 | 20 | 1 | — | [设计](../../design/component/display/log.md) |
| 123 | 数据展示 | Mapping 映射 | `mapping` | P1 | M 中 | 362 | 195 | 1 | API/子 Schema | [设计](../../design/component/display/mapping.md) |
| 124 | 数据展示 | Number 展示 | `number` | P2 | M 中 | 163 | 51 | 1 | — | [设计](../../design/component/display/number.md) |
| 125 | 数据展示 | Markdown 渲染 | `markdown` | P2 | M 中 | 118 | 43 | 1 | API | [设计](../../design/component/display/markdown.md) |
| 126 | 数据展示 | OfficeViewer Word 渲染 | `office-viewer` | P2 | M 中 | 396 | 14 | 1 | — | [设计](../../design/component/display/office-viewer.md) |
| 127 | 数据展示 | OfficeViewer Excel 渲染 | `office-viewer` | P2 | M 中 | 396 | 14 | 1 | — | [设计](../../design/component/display/office-viewer-excel.md) |
| 128 | 数据展示 | PDFViewer 渲染 | `pdf-viewer` | P2 | M 中 | 315 | 14 | 1 | — | [设计](../../design/component/display/pdf-viewer.md) |
| 129 | 数据展示 | Progress 进度条 | `progress` | P1 | L 重 | 263 | 135 | 1 | 数据域/动作 | [设计](../../design/component/display/progress.md) |
| 130 | 数据展示 | Steps 步骤条 | `steps` | P2 | L 重 | 493 | 22 | 2 | — | [设计](../../design/component/display/steps.md) |
| 131 | 数据展示 | Property 属性表 | `property` | P2 | M 中 | 253 | 31 | 2 | — | [设计](../../design/component/display/property.md) |
| 132 | 数据展示 | QRCode 二维码 | `qrcode` | P2 | M 中 | 318 | 58 | 1 | — | [设计](../../design/component/display/qrcode.md) |
| 133 | 数据展示 | BarCode 条形码 | `barcode` | P2 | S 轻 | 73 | 29 | 1 | — | [设计](../../design/component/display/barcode.md) |
| 134 | 数据展示 | Remark 标记 | `remark` | P0 | M 中 | 182 | 179 | 3 | 数据域/浮层 | [设计](../../design/component/display/remark.md) |
| 135 | 数据展示 | SearchBox 搜索框 | `search-box` | P2 | M 中 | 255 | 47 | 2 | — | [设计](../../design/component/display/search-box.md) |
| 136 | 数据展示 | Sparkline 走势图 | `sparkline` | P2 | M 中 | 134 | 56 | 1 | — | [设计](../../design/component/display/sparkline.md) |
| 137 | 数据展示 | Status 状态 | `status` | P1 | M 中 | 239 | 85 | 1 | — | [设计](../../design/component/display/status.md) |
| 138 | 数据展示 | Tpl 模板 | `tpl` | P0 | L 重 | 284 | 74 | 1 | 浮层 | [设计](../../design/component/display/tpl.md) |
| 139 | 数据展示 | Tag 标签 | `tag` | P1 | M 中 | 205 | 152 | 1 | 动作 | [设计](../../design/component/display/tag.md) |
| 140 | 数据展示 | Video 视频 | `video` | P2 | XL 特重 | 863 | 25 | 1 | — | [设计](../../design/component/display/video.md) |
| 141 | 数据展示 | Timeline 时间轴 | `timeline` | P2 | M 中 | 312 | 68 | 3 | 子 Schema | [设计](../../design/component/display/timeline.md) |
| 142 | 数据展示 | Shape 形状 | `shape` | P2 | S 轻 | 92 | 15 | 1 | — | [设计](../../design/component/display/shape.md) |
| 143 | 数据展示 | Slider 滑动条 | `slider` | P2 | S 轻 | 106 | 35 | 1 | 子 Schema | [设计](../../design/component/display/slider.md) |
| 144 | 反馈 | Alert 提示 | `alert` | P2 | M 中 | 109 | 82 | 2 | 数据域/子 Schema | [设计](../../design/component/feedback/alert.md) |
| 145 | 反馈 | Dialog 对话框 | `dialog` | P1 | XL 特重 | 1226 | 34 | 5 | 浮层/子 Schema | [设计](../../design/component/feedback/dialog.md) |
| 146 | 反馈 | Drawer 抽屉 | `drawer` | P1 | XL 特重 | 1059 | 34 | 5 | 浮层/子 Schema | [设计](../../design/component/feedback/drawer.md) |
| 147 | 反馈 | Spinner 加载中 | `spinner` | P1 | M 中 | 96 | 190 | 1 | 数据域/浮层/子 Schema | [设计](../../design/component/feedback/spinner.md) |
| 148 | 反馈 | Toast 轻提示 | `toast` | P0 | L 重 | 433 | 133 | 2 | — | [设计](../../design/component/feedback/toast.md) |
| 149 | 其他 | Avatar 头像 | `avatar` | P1 | M 中 | 194 | 150 | 3 | 数据域 | [设计](../../design/component/other/avatar.md) |
| 150 | 其他 | Audio 音频 | `audio` | P2 | L 重 | 510 | 172 | 1 | 数据域 | [设计](../../design/component/other/audio.md) |
| 151 | 其他 | Tasks 任务操作集合 | `tasks` | P2 | L 重 | 480 | 82 | 3 | 数据域 | [设计](../../design/component/other/tasks.md) |
| 152 | 其他 | Badge 角标 | `badge` | P0 | L 重 | 253 | 100 | 1 | 数据域 | [设计](../../design/component/other/badge.md) |
| 153 | 其他 | Wizard 向导 | `wizard` | P2 | XL 特重 | 1369 | 120 | 3 | 数据域/子 Schema | [设计](../../design/component/other/wizard.md) |
| 154 | 其他 | Web Component | `web-component` | P2 | S 轻 | 71 | 34 | 1 | 子 Schema | [设计](../../design/component/other/web-component.md) |
| 155 | 其他 | Schema 内嵌渲染器 | `amis` | P2 | S 轻 | 58 | 11 | 1 | 子 Schema | [设计](../../design/component/other/amis.md) |

> 自动盘点的局限：Amis 入口文件 LOC 会包含共享基类/变体；`office-viewer` 等 HOC/占位按注册与源码量评估，不等同于运行能力。逐项人工复核时请同步本表与设计文档。

---

## 与设计文档的关系

组件进度被 kernel P0 卡住的典型项（不要在组件里各写一套）：

| 组件 | 挡住它的决策 |
|------|----------------|
| `service` / `form` / `crud` / `wizard` / `combo` | D1：Service / Form / CRUD 独立 Scope 已接；Wizard 只下发当前步骤；Combo 行 NestedFormScope / scaffold / 行内校验 / 子项 api 已接 |
| `tpl` / `html` / Date/Number 展示 | D2 P0 已接；其余过滤器仍 P1 |
| `service` / `form` / `crud` / `action` ajax | D3 API 管线 |
| `action` / `button` / `toast` / `dialog` | D4/D5 事件与目标 |
| 所有表单项 + FormItem/Options | D6 路径值与校验 |
| `crud` / `table` | D10（设计标 P1，本清单仍 P0）。`pagination-wrapper` 客户端切片已对齐，不挡文档主路径 |

逐组件设计文档见 [docs/design/component](../../design/component/README.md)；复杂度评估见「实现复杂度评估」。

更新规则：改渲染器深度时只改本文件的状态/进度/原因；不要改侧栏分类。覆盖率数字仍只写在 [同步状态](./2026-10-20-amis-sync-status.md)。**百分比或状态变了**才改本文件；CONTEXT 每刀只改「最近交付」一句和「后续计划」一条（见 `AGENTS.md` / `.cursor/rules/update-progress.mdc`）。组件约定见 `.cursor/rules/component.mdc`。
