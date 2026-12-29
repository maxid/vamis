# LocationPicker 地理位置 · `location-picker` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/location-picker) · Amis：`/zh-CN/components/form/location-picker`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

对齐 Amis 6.13.0 `LocationPicker`（外层 `Form/LocationPicker.tsx` + UI `LocationPicker.tsx` / `BaiduMapPicker.tsx`）：单输入框壳、焦点/空格切换、按需加载百度地图 JS API v3 弹层（`ak`）、搜索联想（Autocomplete/LocalSearch）、地图点击逆地理当前位置与周边 POI 列表、`coordinatesType` 双向转换、`autoSelectCurrentLoc` / `onlySelectCurrentLoc` / `hideViewControl`、`staticSchema.embed` 内嵌静态地图、非百度厂商不支持提示；移动端走 `VamisPopUp` 460 草稿确认/取消。桌面 7 示例交互、深色、375 移动流程与 SDK compare 桌面/移动 **7/7** 均已核。

## 1. 边界与优先级（先读）

### 1.1 不可破坏边界

1. **值格式**：对象 `{address,lng,lat,city?,vendor}`；旧字符串兼容为仅地址；无 name 不写表单（仍可改草稿/本地显示）。
2. **坐标精度**：坐标按 BMap 数值透传；`gcj02` 才经 `BMap.Convertor` 在 GCJ02(3) ↔ BD09(5) 转换；非法/缺失坐标保持空，不擅自转字符串或四舍五入。
3. **真实地图**：依赖浏览器外网加载 `https://api.map.baidu.com/api?v=3.0&ak=...`；无 ak/加载失败显示「地图加载失败」，不伪造地图或地址结果；`gaode`/`tenxun` 按 Amis 6.13 仅显示「{{vendor}} 地图控件不支持」。
4. **事件/动作**：UI 选择经 `commit → emitChange` 派发 `change`（含 vendor；preventDefault 阻止写值）；`doAction clear/reset/setValue` 与 `setData` 直接写值不派 `change`；清除按钮 stopPropagation 不冒泡根壳点击。
5. **包边界**：无 `<style>`、无核心 fetch；第三方地图脚本只在打开地图时由 `location-picker/bmap.ts` 按需注入；样式在 `packages/vamis-ui/src/styles.css`。
6. **移动草稿**：`env.mobileUI` / ≤768px 切 `VamisPopUp` 460，确认才写表单，取消/遮罩丢弃。

### 1.2 边界用例

- 空值 / 字符串 / 对象 / 缺 lng/lat / 非法坐标 / 禁用 / 静态地址 / 静态内嵌无值
- 打开/关闭弹层、点击地图选点、结果列表选择、搜索联想/LocalSearch 选中、清除按钮、空格打开
- `onlySelectCurrentLoc` 禁地图点击、隐藏搜索、仅当前位置结果；`autoSelectCurrentLoc` 地理成功自动写值；`hideViewControl` 不挂导航控件
- `coordinatesType: 'gcj02'` 初始定位与选点写回转换
- `change` payload/vendor/preventDefault；`clear` / `reset`（`resetValue` 优先）/`setValue` 对象值/`setData`
- `mobileUI` 确认/取消/遮罩；供应商非 baidu 提示；深色 / 375 无横向溢出

## 2. 复杂度

- 等级：**L 重**（Amis `LocationPicker.tsx` 216 + UI `LocationPicker.tsx` ~300 + `BaiduMapPicker.tsx` ~520 行；Vamis `LocationPicker.vue` 393 + `location-picker/LocationPickerMap.vue` 483 + `location-picker/bmap.ts` 47 行 + `styles.css` 对齐段）。
- 依赖：`FormItem`、`VamisOverlay`、`VamisPopUp`、`VamisIcon`/`VamisClear`、外部百度地图 JS API（按需）。风险：外网可用性/ak 权限/逆地理异步竞态/移动草稿与弹层卸载清理。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 字段名 / 位置对象或字符串初值 | 已接 |
| `vendor` / `ak` | 地图厂商（默认 baidu）/ 百度 ak（支持 `${}`、env 回退） | 已接 |
| `coordinatesType` | bd09（默认）/ gcj02，BMap.Convertor 双向转换 | 已接 |
| `autoSelectCurrentLoc` | 定位成功后自动选中当前地址 | 已接 |
| `onlySelectCurrentLoc` / `getLocationPlaceholder` | 仅当前位置模式（隐藏搜索、禁点图）/ 定位占位 | 已接 |
| `hideViewControl` | 隐藏地图导航控件 | 已接 |
| `clearable` / `placeholder` | 清空按钮 / 搜索占位（`搜索地点`） | 已接 |
| `static` / `staticSchema` | 地址静态展示；`embed` / `showAddress` / `showGeoLoc` / `mapStyle` 内嵌地图 | 已接 |
| `change` 事件 | 地图选点/搜索结果/清除/移动确认；payload `value/[name]` 对象带 vendor、无 nativeEvent | 已接 |
| 宿主鼠标事件 | click / mouseenter / mouseleave | SchemaRenderer 宿主派发 |
| `clear` / `reset` / `setValue` / `setData` | 直写不派 change；reset 优先 resetValue | 已接 |
| `themeCss` / `wrapperCustomStyle` | 全局 CustomStyle 管道 | 未接（STYLES=[]） |
| `popOverContainer` / `showSug` | 非文档 React 扩展 | 不消费（支持 `popOverContainerSelector`；`showSug` 仅静态内嵌 false） |

契约：`LOCATION_PICKER_PROPERTIES` **46** 项（G4 FormItem 36 + Options 1 + 自有 9：value/resetValue/vendor/ak/coordinatesType/autoSelectCurrentLoc/onlySelectCurrentLoc/getLocationPlaceholder/hideViewControl，其中自有 6 项为百度地图补齐；`ak/coordinatesType/autoSelectCurrentLoc` 已从 NON_PROPERTY 移入）；locale **118** 键 + runtime 4 键；事件 4（change + 3 宿主）；样式 0。编辑器 `buildLocationPickerPanel` Schema 组含 vendor/ak/coordinatesType/autoSelectCurrentLoc/hideViewControl，位置组 clearable/getLocationPlaceholder（onlySelectCurrentLoc 由 autoCollect 呈现）。

## 4. 架构

- [`form/LocationPicker.vue`](../../../../packages/vamis/src/renderers/form/LocationPicker.vue)：值归一化、单输入框壳、打开/关闭、桌面 `VamisOverlay` Teleport 弹层（宽度跟触发器、4px 间距、z-popover）、移动 `VamisPopUp` 460 草稿、静态地址/静态内嵌、非百度提示、事件与动作/scoped api。
- [`form/location-picker/LocationPickerMap.vue`](../../../../packages/vamis/src/renderers/form/location-picker/LocationPickerMap.vue)：BMap 地图实例、导航/定位控件、点击反查当前位置+周边 POI、Autocomplete 250ms 防抖联想、LocalSearch 选中、结果列表、marker/pan、`coordinatesType` 转换、加载/失败状态与卸载清理。
- [`form/location-picker/bmap.ts`](../../../../packages/vamis/src/renderers/form/location-picker/bmap.ts)：百度地图 JS API v3 单例动态加载（复用已有 `window.BMap`、按 ak 复用 Promise、失败回滚可重试）。
- [`ui/styles.css`](../../../../packages/vamis-ui/src/styles.css)：`.vamis-location-picker*` 输入框/弹层/不支持提示、`.vamis-location-map-picker*` 搜索 42 / 地图 200 / 联想 24 行高 / 结果 item、移动 PopUp 搜索 37、静态地址 8px 间距。
- [`panel-metadata.ts`](../../../../packages/vamis-editor/src/panel-metadata.ts)：`buildLocationPickerPanel` 地图配置组。
- [`LocationPicker.meta.ts`](../../../../packages/vamis/src/renderers/form/LocationPicker.meta.ts) / [`LocationPicker.locale.ts`](../../../../packages/vamis/src/renderers/form/LocationPicker.locale.ts)：契约 46 属性、4 事件、zh/en 同键集 + runtime 4 键。

### 数据流

```text
rawValue (string | {address,lng,lat,city?,vendor?})
  ├─ 桌面点击壳 → open → VamisOverlay(width=triggerW, gap4) → LocationPickerMap
  │    ├─ BMap click → Geocoder.getLocation → locs(当前位置+周边POI) → emit change(loc)
  │    ├─ Autocomplete.search → 联想列表 → LocalSearch.getPoi(0) → Geocoder → emit change
  │    └─ gcj02 → BMap.Convertor(3↔5) → address/lat/lng/city → commit → runOnEvent(change) → field.setValue
  ├─ 移动点击壳 → VamisPopUp 460 → draft(tempValue) → 确认 commit / 取消丢弃
  ├─ 清除按钮 stopPropagation → commit('') → change
  └─ doAction clear/reset/setValue / setData → field.setValue（不派 change）
静态：static 地址走 FormItem；staticSchema.embed → 自己的 .vamis-form-static + LocationPickerMap(onlySelectCurrentLoc, showSug=false)
```

## 5. 样式 / 盒模型

- 输入框壳 32 高、1px 边框、圆角 4、padding 4×10、字号 14/21、toggler 14 图标 22 高；focus/active 走 `--control-focus-border` + glow；disabled 禁用色；移动 `.is-mobile` 去边框。
- 桌面弹层：背景 `var(--card)`、圆角 4、阴影 `0 8px 16px rgba(0,0,0,.15)`、宽度触发器（min 320）、`z-index: var(--z-popover,1400)`（Teleport 到 overlay container，4px gap）；搜索 42 高（padding 5×10，内盒 32 高/边框/圆角/内边距 10、input 23 高）；地图 200 高；搜索联想行 24 高（1.5×10、14/21、hover menu token）；不支持提示 34 高（padding 4×16、字号 12、行高 24、底 margin 16 → 弹层 50）。
- 结果 item：padding 10、上边框 `var(--border)`、标题 14 / 描述 12、右侧 20px 成功勾 16×16。静态内嵌地址 8px 下间距。
- 移动 PopUp 460；内容 padding 0 16；搜索 37 高（padding 0 10 5）、去上/左右边框、底部 1 边框、下间距 16；地图 200 高（Amis/Vamis 相对弹层位置一致，宽度随宿主 10px 差：331 vs 341）。

## 6. 当前状态与差异

- **已验证**：桌面浅色 7 示例双站逐章：ex0 弹层 738×242（搜索 42/地图 200、相对 y +36）、10 条联想首项一致、地图点击结果 4 项一致（当前位置 `北京市东城区中华路甲10号` + 天安门/外金水桥/前石狮子）、写值一致；ex1 静态地址 + 内嵌地图 200（`showAddress`/`mapStyle` 支持）；ex2 `gaode 地图控件不支持` 弹层 738×50 alert 738×34 一致；ex3 地图选点 change toast JSON 值（含 vendor）一致；ex4 清除为空串/占位；ex5 地图改值 `大木仓胡同39号` 后 reset 回 `府右街131号` 一致；ex6 setValue 对象值写入 `府右街131号` 一致。Vamis 全程 0 error；Amis 打开地图偶发自身 `null.longitude` geolocation 异常（非 Vamis 复现）。
- 深色：7 示例 Vamis 0 error；弹层 242、地图 200、背景 `rgb(24,34,48)`/shadow 与 Amis 同样式结构（深色 token 差：壳底/描边见在线文档差异）。375 移动（iframe）：7 示例 0 error、无横向溢出；弹层 375×460 y352 贴底、搜索 37/地图 200 相对位置一致；地图选点 → 确认两站值均 `北京市东城区`；取消路径单测覆盖草稿丢弃；gaode 提示一致。
- 自动化：新增 SDK `location-picker-map-ui.test.ts` 8 条（地图打开/点击选点/结果项/change preventDefault/清除、Autocomplete+LocalSearch、gcj02 转换、auto/only/hideViewControl、gaode 提示、静态内嵌、移动草稿确认取消/gaode、文档 setValue 对象值）；既有 contract runtime 3 条与重型输入批 22 条通过；编辑器 B-Opt2 相关 16 条通过（属性 46 / auto 35 / custom 11、locale 118+runtime4、totalP 465）；SDK compare 桌面/移动 **7/7**（probe 为 location-picker 补 FormItem 外壳兜底与表单值读取）。
- **可数差异**：① `gaode` 与 Amis 6.13 一样不支持（仅提示）；② Vamis 加载失败提示「地图加载失败」，空值不自动请求定位（避免权限弹窗/Amis 自身 longitude 异常）；③ 桌面浮层 Teleport 自适应会在视口底部翻到上方保持可见（Amis 固定向下）；④ 未接 `themeCss`/`wrapperCustomStyle`、`popOverContainer` 对象 prop；⑤ 宿主宽 736 vs 738、移动宿主 375 vs 365（弹层宽差 10）、深色全局 token 差。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-location-picker-completion-verify.md)；证据 `.gstack/location-picker-completion-verify-2026-12-29/`。

## 7. 验收

- 地图弹层打开/点击选点/搜索结果/逆地理 POI/changed vendor、搜索联想与 LocalSearch、gcj02 转换、auto/only/hideViewControl、静态嵌入、移动草稿确认取消、gaode 提示、动作 clear/reset/setValue/setData；深色/375 移动；SDK compare 桌面/移动。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（7 示例；LocationPicker.tsx / UI LocationPicker.tsx / BaiduMapPicker.tsx）
- [x] Vamis LocationPicker / LocationPickerMap / bmap / styles / 编辑器面板已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（41→46：新增 vendor/ak/coordinatesType/autoSelectCurrentLoc/hideViewControl）
- [x] 事件 / 动作逐项核对（change + 3 宿主；clear/reset/setValue 对象值；setData）
- [x] 边界用例逐项核对（空/字符串/对象/非法坐标/禁用/静态/移动/防重复写）
- [x] 组件页活示例运行、无 console error（浅/深/375，7 示例）
- [x] `pnpm test`（新增 SDK 8 条 + 相关 SDK 33 条 + 编辑器 B-Opt2 16 条通过；SDK 全量见验证规格）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page location-picker` 桌面 7/7
- [x] `pnpm compare --page location-picker --mobile` 移动 7/7
- [x] 深色 / 375px 窄屏核对

## 8. 后续

- 可选：接 `themeCss`/`wrapperCustomStyle` 管道、`popOverContainer` 对象/元素容器、`showGeoLoc` 交互态非文档能力、真实地图深色底图样式；富文本/Office/PDF 占位行另属外部库非目标项。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 25%→40%。重写为 Amis 6.13.0 `LocationPicker` 单输入框壳：地址值/placeholder、`clearable`、焦点与空格交互、change 事件、clear/reset/setValue、FormItem 静态地址展示（`staticSchema` 地图嵌入未做）；值仍保持 `{address,lng,lat,vendor?}` 对象/旧字符串兼容。 验证与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
>
> 2026-12-29 收口 40%→80%：按需加载百度地图 JS API v3 弹层（`ak`）、Autocomplete/LocalSearch 搜索、地图点击逆地理当前位置+周边 POI、`coordinatesType` 双向转换、`autoSelectCurrentLoc`/`onlySelectCurrentLoc`/`hideViewControl`、`staticSchema.embed` 内嵌静态地图、非百度厂商提示、桌面 `VamisOverlay` Teleport 弹层、移动 `VamisPopUp` 460 草稿确认/取消；契约 41→46、locale 118+runtime4、编辑器面板/测试同步；新增 SDK 8 条、桌面 7 示例/深色/375 移动双站核对、compare 桌面/移动 7/7；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-location-picker-completion-verify.md)。
