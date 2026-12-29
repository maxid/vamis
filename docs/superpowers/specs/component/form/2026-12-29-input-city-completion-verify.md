# InputCity 移动 CityArea / 宽度 / 静态展示 80% 收口验证规格

> 日期：2026-12-29 · 类型：`input-city`（接续 [2026-12-23 重型输入批](./2026-12-23-heavy-input-todo-verify.md) 的 70% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/InputCity.tsx`、`amis-ui/src/components/CityArea.tsx`、`amis-ui/src/components/CityDB.ts`、文档 `input-city.md`）
> Vamis：`http://127.0.0.1:5173/components/form/input-city`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/input-city`
> 证据目录：`.gstack/input-city-completion-verify-2026-12-29/`（`report.json` / `light/` / `dark/` / `mobile-*.png` / compare 日志，gitignored）

## 1. 本批实现

### 1.1 共享城市数据工具
- 新增 `packages/vamis/src/renderers/form/city/city.ts`：`getCityFromCode`（对齐 Amis `InputCity.tsx` 的同名解析：编码 / 对象 / `code,street` → 省市区街道 + 名称）、`formatCityDisplay`（静态展示 `省,市,区,街道`）、`cityProvinceOptions` / `cityChildren` / `districtChildren`（含 `district` 为数组的港澳兜底）、`CITY_AREA_DEFAULT_CODE = 110101`、`emptyCityState`。`InputCity.vue` 桌面解析与静态展示改用该工具，删除重复映射逻辑。

### 1.2 桌面补齐
- **`itemClassName`**：`CitySelect.vue` 将 `itemClassName`（经 `resolveClassName` 支持表达式）落到选择器根节点 `.vamis-city-select`（对齐 Amis `Select className={itemClassName}`），不再挂在每个选项 `.vamis-select__item` 上；根节点不再写死 `min-width:84px`，改为输入控件 `min-width:84px` + `width:100%`，使用户 `min-w-xs` 等宽度类真正生效。
- **弹层宽度**：打开时测量触发器宽度，弹层 inline `width = max(triggerWidth, 120px)`（对齐 Amis `.Select-popover` 的 `width: target.offsetWidth` + `min-width:120px`）；resize 时同步。基础示例弹层 120px，`itemClassName:min-w-xs` 示例弹层 320px、搜索框 280px。
- **搜索**：保留过滤；新增关键词清空按钮（`VamisClose`，`aria-label` 走 `Select.clearSearch`）。
- **静态展示**：`FormItem.vue` 新增 `staticDisplay?: string` 覆盖静态文本；`InputCity.vue` 传入 `formatCityDisplay(rawValue, delimiter)`，`static:true` 时显示 `北京市,北京市市辖区,朝阳区`（含街道时 `浙江省|杭州市|西湖区|文三路`），不再原样输出编码。
- **setValue 动作**：`InputCity.vue` 的 scoped API 补 `setData(values)`（内置 `setValue` 动作经 `setData` 写 `fieldApi`），修复文档「赋值」示例点击后表单值停留在 `110000` 的问题。

### 1.3 移动端 CityArea
- 新增 `packages/vamis/src/renderers/form/city/CityAreaMobile.vue`：`overlayIsMobile(schema, env)` 命中（`env.mobileUI` / 窄屏）时替代桌面三级 Select：
  - 结果框：无边框透明底、右箭头 10px、占位 `Select.placeholder`、已确认名称按 delimiter 连接、disabled 态；
  - `VamisPopUp` 高 280、取消/确认顶栏，内置 `CalendarWheel`（itemHeight 40、5 行 = 200px）+ `PickerFade` 渐变 + `.vamis-popup__frame` 居中框；
  - 列：省（34 项）/市（按省）/区（按省市）；`allowCity:false` → 1 列，`allowDistrict:false` → 2 列，`allowCity:false && allowDistrict:true` 按 Amis 只显示省列；
  - 默认定位：空值打开按 Amis 回退 110101（北京市/北京市市辖区/东城区），确认写 `110101`；初始值按 Amis `getPropsValue` 规则拆分（含省市同码、`code%100` 县级市）；
  - 级联：滚轮改省自动带出默认市/区，改市自动带出默认区；确认取 `allowDistrict && district ? district : allowCity && city ? city : province`，写字符串编码或 `extractValue:false` 对象，并在确认时派发 `change`（prevented 不写表单域）；取消/遮罩关闭不提交、保留上次确认值；
  - `allowStreet`：移动端结果框下渲染街道输入（保持可编辑，见 §5 差异），失焦走既有 `syncOut` 追加 `,street`；
  - `InputCity.vue` 桌面/移动分支共用 `FormItem`、`change` 事件、`clear/reset/setValue`。

### 1.4 对照探针（SDK compare）
- `packages/vamis-sdk/embed-case.html`：`findNodeEl` 为 `input-city` 增加 FormItem 外壳定位（`[data-amis-name]` / `[data-name]`）；`readNodeValue` 对 `input-city` 取表单域或 schemaValue，不再把外壳文本当值。修复 compare 中「带 id 示例只有 Vamis 命中 id → rendered false/true 与 value 文本差」的误报；未改其它 type 行为。

## 2. 自动化回归

- 新增 `packages/vamis-sdk/__tests__/input-city-mobile-ui.test.ts` **7/7**：
  1. `itemClassName` 落根节点、弹层 `width:320px`（触发 320）、选项不带该类；
  2. 静态展示：`110105` → `北京市,北京市市辖区,朝阳区`；对象 `{code:330106,street:'文三路'}` + delimiter `|` → `浙江省|杭州市|西湖区|文三路`；
  3. 内置 `setValue` 按钮动作经 `setData` 把 `110000` 改成 `110100`，下拉显示 `北京市 / 北京市市辖区 / 请选择`；
  4. 移动 `CityArea`：空值打开默认三列 `北京市/北京市市辖区/东城区`，改选广东省级联 `广东省/广州市/广州市市辖区`，确认写 `440101`、触发器名称与 change 事件（仅 1 次、含 city 键），重开改省后取消保持 `440101` 且无新事件；
  5. 空值直接确认写 `110101`；change `preventDefault` 不写表单域；
  6. `allowCity:false + allowDistrict:false` 1 列写 `330000`、`allowDistrict:false` 2 列写 `330100`、`extractValue:false` 对象 8 字段（`code/provinceCode/province/cityCode/city/districtCode/district/street`）；
  7. `allowStreet:true` 移动显示街道输入，输入 `文三路` 失焦写 `330106,文三路`。
- 既有 `input-city-contract-runtime.test.ts` **3/3**、`heavy-input-batch-ui.test.ts` **22/22** 全过（含桌面三级联动、extractValue:false、en-US 本地化、静态 LocationPicker）。
- `pnpm typecheck` **0**；`node scripts/editor-i18n-guard.mjs`、`git diff --check` 通过。
- SDK 全量：`pnpm --filter @maxid-open/vamis-sdk test` → **267 文件 1650 测试全过**（`extension-m3-source-guard` 同步检查 `InputCity.vue → city/city.ts → ../../../data/cityData` 纯本地数据与零 `requestApi`）；`pnpm typecheck` 0；`contract:plan` / `contract:plan:check`、`node scripts/editor-i18n-guard.mjs`、`git diff --check` 通过。

## 3. 桌面 8 个文档示例双站逐章（1350×1000 浅色）

`report.json` 记录两站每例交互后下拉标签、调试值、弹层尺寸；两站 `pageErrors: []`。

| 章节 / 示例（序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法 / searchable（0） | 占位「请选择」；弹层 120×302，搜索框 + 34 省；搜索「浙江」高亮选项；选浙江省 → 标签 `浙江省 / 请选择`，值 `330000` | 占位同上；弹层 120×300，搜索框 + 34 省；搜索「浙江」过滤为 `浙江省`（无高亮拆字）；选后标签/值同上 | 一致（§5 差异） |
| 配置选择级别 allowCity:false + allowDistrict:false（1） | 1 个下拉；选浙江省 → `浙江省`，值 `330000` | 同 | 一致 |
| extractValue:false（2） | 依次选浙江省/杭州市/西湖区 → 三级标签一致，调试对象 8 项 | 同标签，对象 8 字段由单测逐字段核对 | 一致 |
| itemClassName:min-w-xs + searchable（3） | 根 `.cxd-Select--searchable min-w-xs` 320×32；弹层 320×302；搜索框 280；选广东省 → `广东省 / 请选择` | 根 `.vamis-city-select min-w-xs` 320×32；弹层 320×300；搜索框 280；选后标签一致 | 一致（§5 弹层高 2px） |
| change 事件（4） | 选浙江省 → toast `"330000"`；标签 `浙江省 / 请选择`；值 `330000` | toast `"330000"`（同）；标签/值同 | 一致 |
| clear（5） | 初始 `北京市 / 请选择`（`110000`）；点清空 → `请选择`；值 `""` | 同 | 一致 |
| reset（6） | 初始 `北京市 / 请选择`；点重置 → 保持 `北京市 / 请选择`，值 `110000` | 同 | 一致 |
| setValue（7） | 初始 `北京市 / 请选择`；点赋值 `110100` → `北京市 / 北京市市辖区 / 请选择`，值 `110100` | 同（本批补 `setData` 后修复） | 一致 |

属性表：`allowCity` / `allowDistrict` / `searchable` / `extractValue` 与源码扩展 `allowStreet` / `joinValues` / `delimiter` / `itemClassName` 全部消费；`static` / `staticPlaceholder` / `disabled` 已接；`provinceField` / `cityField` 在 Amis 6.13.0 `InputCity.tsx` schema 不存在，不实现。

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**：两站 0 pageerror；首例弹层均 120px、34 省，深色背景分别为 Amis `rgb(7,13,20)`（`dark-*` 前缀）与 Vamis `rgb(24,34,48)`（Vamis 深色 token），文字均 `rgb(247,248,250)`；`itemClassName` 例选择后标签 `北京市 / 请选择` 一致；8 个示例全部渲染。
- **375 移动同流程（同步骤双站）**：
  - 初始触发器：Amis `.cxd-CityArea-Input`（文本「请选择」，高 24、区域高 28，位置 132.3/180.7 随宿主），Vamis `.vamis-city-area__trigger`（同文本、高 24、区域高 28，位置 119.1/223.9 随宿主）；两站 `bodyW=375` 无横向溢出。
  - 打开弹层：两站 PopUp **375×280 位于 y=532**；三列滚轮每列 **124.3×200**；默认选中 `北京市 / 北京市市辖区 / 东城区`；顶栏 `取消 / 确认`；居中框 **x17 y673 w341 h40**。
  - 第一列点「广东省」：两站级联为 `广东省`(34) / `广州市`(21) / `广州市市辖区`(12)。
  - 点确认：两站触发器文本 `广东省,广州市,广州市市辖区`，表单值 `440101`（调试区 `"city":"440101"` 同）。
  - 重开改列后取消：两站保持 `广东省,广州市,广州市市辖区` 与 `440101`。
- **SDK 对照（批次档）**：`pnpm sdk:build` 后
  - `pnpm compare --page input-city` → **8/8 · pass 8 · fail 0 · p0-fail 0**（`vamis-city-compare-desktop.log`）
  - `pnpm compare --page input-city --mobile` → **8/8 · pass 8 · fail 0 · p0-fail 0**（`vamis-city-compare-mobile.log`）
  - 注：`docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（末次为 input-city 移动 8/8）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **移动端触发器宽度/位置**：跟随 Vamis 移动表单值区（223.9 vs Amis 180.7，x 119.1 vs 132.3）与宿主面板尺寸，属全局移动表单布局差；触发器高度 24、区域高 28 一致。
2. **滚轮交互**：Vamis `CalendarWheel` 支持触摸拖动吸附与点击选择，无 Amis `PickerColumn` 惯性动量；鼠标滚轮仅阻止页面滚动（同 Amis 不改值）。
3. **桌面弹层高**：120px 宽时 300 vs Amis 302（边框盒模型差 2px）；列表项 34 省一致。
4. **搜索**：过滤结果一致，Vamis 不高亮拆分关键词（Amis 把「浙江」包高亮标签，textContent 出现换行）。
5. **移动街道输入**：Amis `CityArea` 的街道输入为 `readOnly` 且无值来源（实际不可输入）；Vamis 保持可编辑，失焦以 `code,street` 提交，属可用性增强。
6. **深色/主题**：弹层背景走 Vamis 深色 token（`rgb(24,34,48)`）vs Amis cxd dark（`rgb(7,13,20)`）；`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道。
7. **未接/不适用**：`provinceField` / `cityField` 在 Amis 6.13.0 schema 不存在；移动端 `allowCity:false && allowDistrict:true` 的 Amis 行为保持省列，极端初始 district 值的 Amis 边界行为不额外复刻。

## 6. 结论与进度

- `input-city` **70% → 80%**：文档全部章节（4 个属性示例 + change 事件 + clear/reset/setValue）桌面双站逐章核对一致；移动端 `CityArea` 滚轮完整复刻核心几何与交互（PopUp 375×280、滚轮 124.3×200、默认 110101、级联、确认/取消）；`itemClassName`、静态名称展示、setValue 已补齐；SDK compare 桌面/移动均 **8/8** 通过；新增 7 条 SDK 回归全过。剩余仅为上述可数差异，不宣称 100%。
- 同步：TODO `input-city` 70→80；全表均值 **85.7% → 85.8%**、数据输入均 85% 不变；≥80 **140 → 141**、数据输入 ≥80 **60 → 61**。
