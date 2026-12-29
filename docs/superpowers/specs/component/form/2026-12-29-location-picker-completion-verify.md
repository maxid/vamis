# LocationPicker 真实地图 / 静态内嵌 / 移动 PopUp 80% 收口验证规格

> 日期：2026-12-29 · 类型：`location-picker`（接续 [2026-12-23 重型输入控件验证](./2026-12-23-heavy-input-todo-verify.md) 的 40% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/LocationPicker.tsx`、`amis-ui/src/components/{LocationPicker,BaiduMapPicker}.tsx`、`amis-ui/scss/components/form/_location.scss`、文档 `location-picker.md`）
> Vamis：`http://127.0.0.1:5173/components/form/location-picker`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/location-picker`
> 证据目录：`.gstack/location-picker-completion-verify-2026-12-29/`（`report.json`、`dark-mobile/report.json`、桌面/深色/移动截图、脚本与日志，gitignored）

## 1. 本批实现

- `packages/vamis/src/renderers/form/location-picker/bmap.ts`（新增）：百度地图 JS API v3 单例加载器；已有 `window.BMap` 直接复用，无 ak 立即拒绝；按 ak 复用 loading Promise，`https://api.map.baidu.com/api?v=3.0&ak=...&callback=...` 注入 script；全局 callback 成功返回 `BMap`，失败清理并回滚 Promise 以便重试。
- `packages/vamis/src/renderers/form/location-picker/LocationPickerMap.vue`（新增）：
  - 初始化 `new BMap.Map(el,{enableMapClick:false})`，默认中心 (116.404, 39.915) zoom 15，有值按 `value.lng/lat/zoom` 居中并落 marker；`gcj02` 初始值经 `BMap.Convertor` 3→5 转 BD09 再展示。
  - 导航控件：`hideViewControl` 不挂 `BMap.NavigationControl`；定位控件 `BMap.GeolocationControl` 仅 `showGeoLoc` 挂载，监听 `locationSuccess` 调 `getLocations(point, autoSelectCurrentLoc)`；空值且 `autoSelectCurrentLoc/onlySelectCurrentLoc` 时调用定位（geolocation control 或 navigator fallback），基础空值不主动弹权限。
  - 地图点击（`onlySelectCurrentLoc` 忽略）：`getLocations(point, true)` 清覆盖物、加 marker、panTo、`BMap.Geocoder.getLocation` 组装「当前位置 + surroundingPois」写入结果列表（locIndex=0），`selectCurrentLoc` 时触发 `emitLocation`。
  - 搜索：隐藏 input 接 `BMap.Autocomplete`（onSearchComplete 收集 `province city district street business` 拼串），可见输入 250ms 防抖；`onlySelectCurrentLoc` 隐藏搜索；联想列表点击后 `BMap.LocalSearch.getPoi(0)` 更新输入为 POI title、`getLocations(poi.point, true)`。
  - 结果列表：搜索联想时隐藏地图/结果；`showSug:false` 静态模式隐藏搜索与结果；`onlySelectCurrentLoc` 只列第 1 条当前位置；结果项显示 title/address，选中勾 `VamisIcon success`。
  - 值写回对象 `{ address: (address||title).trim(), lat, lng, city? }`；`gcj02` 输出经 `BMap.Convertor` 5→3 转换；外部 value 变化（props watch）重新居中/落 marker；卸载清理 autocomplete/hiddenInput/localSearch/map。
  - 加载/失败状态覆盖层（`地图加载中...` / `地图加载失败`）；`mapStyle` 支持 width/height/min/max 数字自动 px。
- `packages/vamis/src/renderers/form/LocationPicker.vue`（重写）：
  - 值归一化（字符串→仅地址；对象保留原字段/兼容缺 lng/lat）；壳地址/placeholder（`onlySelectCurrentLoc` 用 `getLocationPlaceholder`）、`clearable`、focused/active/disabled、空格切换；根壳 ref `triggerEl` 开启弹层时记录 `offsetWidth`。
  - 桌面弹层改用共享 `VamisOverlay` Teleport 到 `overlayContainer`（`popOverContainerSelector`/env 容器），`show=open&&!isMobile`、`target=triggerEl`、`layer-class="vamis-overlay--popover"`、默认 4px gap，避免 Form/卡片 `overflow:hidden` 裁剪；弹层内嵌 `LocationPickerMap` 或不支持提示；点击根壳开关，无 rootClose（对齐 Amis）。
  - 移动 `env.mobileUI` / ≤768px（`overlayIsMobile`）：`VamisPopUp` `height=460`、`panel-class-name="vamis-location-picker__popup"`，地图/提示在滚动内容区；`draft` 保存打开时初值，地图变化只写 draft，确认调 `commit` 后关闭，取消/遮罩丢弃。
  - 静态：`static:true` 时非 embed 仍由 FormItem 输出地址（已有特殊判断）；`staticSchema.embed:true` 通过 `formItemSchema` 临时关闭 static 并自渲染 `.vamis-form-static` + 地址 8px 间距 + `LocationPickerMap`（`onlySelectCurrentLoc=true`、`showSug=false`、`autoSelectCurrentLoc=false`、`showGeoLoc`/`mapStyle`/`hideViewControl` 透传），空值显示 `staticPlaceholder` 或 `-`。
  - 事件：`emitChange(next)` payload `{...data, value:next, [name]: next}` + `createVamisEvent('change')` + `runOnEvent`；`commit` 先派发，prevented 不写值；地图/搜索/清除/移动确认均走此路径；对象值附 `vendor`。`clear` 按钮 stopPropagation + preventDefault。
  - 动作：`clear` 写 `''`；`reset` 优先 `resetValue` 否则初始 `pristine`；`setValue` 取 `args.value ?? value`；`setData` 同时接受 `{value}`、`{[name]}` 与 Amis 内置 setValue 将对象值拆成字段对象（含 address/lng/lat）写入；`doAction/setData` 不派 `change`；scoped api 同时注册 `schema.id` 与 `name`。
  - `ak` 经 `filterTpl(schema.ak, data)` 支持 `${}`，空值回退 `env.locationPickerAK`；`vendor` 默认 baidu，非 baidu 显示 runtime 提示 `{{vendor}} 地图控件不支持`。
- `LocationPicker.meta.ts` / `LocationPicker.locale.ts`：
  - 新增契约属性 `vendor`（string default baidu options baidu/gaode）、`ak`、`coordinatesType`（string default bd09 options bd09/gcj02）、`autoSelectCurrentLoc`、`hideViewControl`；属性 41→**46**（auto 30→35、custom 11），从 NON_PROPERTY 移除 ak/coordinatesType/autoSelectCurrentLoc，更新 change 事件描述与 optionCommonNonPropertyFields 文案；
  - 新增 `LOCATION_PICKER_RUNTIME_LOCALES` 双语 4 键（unsupportedVendor/currentLocation/loading/loadFailed）；`LOCATION_PICKER_LOCALES` 增补属性/选项/分组中文与英文（键集一致，118 键/语言）；`core locale.ts` 将 `MapPicker.searchPlaceholder` 中文改为 Amis 的「搜索地点」并补 en-US「Search location」。
- `packages/vamis-editor/src/panel-metadata.ts`：`buildLocationPickerPanel` 新增地图配置组（vendor/ak/coordinatesType/autoSelectCurrentLoc/hideViewControl，`LocationPicker.group.map`）；`onlySelectCurrentLoc` 保持由 autoCollect 呈现（不手写 ref，保持 A/B 过滤契约）。
- `packages/vamis-ui/src/styles.css`：替换 LocationPicker 段落：壳/清空/toggler、桌面弹层（card/radius4/shadow 0 8 16 rgba(0,0,0,.15)/z-popover）、不支持 alert 34 高 + 16 底距、地图搜索 42（5×10/内盒 32 边框圆角/input 23）、地图 200、联想 24（1.5×10/14-21/hover menu token）、结果 item（padding10/上边框/title14/desc12/右20 success 勾）、静态地址 8px、移动 PopUp 内容 padding 0 16/搜索 37（padding 0 10 5、去上/左右边框、margin-bottom 16）。
- `packages/vamis-sdk/embed-case.html`：compare 探针把 `location-picker` 加入 FormItem 外壳兜底（`[data-amis-name]/[data-name]`）并加入表单值读取（`formData[name]` / schemaValue），修复带 `id` 示例在 Amis 端因 id 不落 DOM 误报 `rendered:false`。

## 2. 自动化与门禁

- 新增 `packages/vamis-sdk/__tests__/location-picker-map-ui.test.ts` **8 条**（700+ 行 BMap stub 覆盖 Map/Point/Marker/Geocoder/Convertor/NavigationControl/GeolocationControl/Autocomplete/LocalSearch）：
  1. 地图弹层首次打开才加载、默认搜索占位/导航控件 1 个、地图点击写 `{address,lat,lng,city,vendor}`/结果 2 项/change 无 nativeEvent、结果项点击、preventDefault 阻止写值但结果仍展示、清除按钮 stopPropagation 保留弹层且 change 为空串、再次点击根壳关闭/卸载；
  2. Autocomplete 联想 2 项、LocalSearch POI 选择写值并保留 vendor、输入回填 POI title、联想清空；
  3. `gcj02` 初始值 3→5 中心转换、地图点击 5→3 写回（浮点 closeTo）；
  4. `autoSelectCurrentLoc` 定位成功自动写值、`onlySelectCurrentLoc` 隐藏搜索/拦地图点击/仅当前结果点选、`hideViewControl` 不挂导航控件；
  5. 非 baidu 厂商仅渲染 `gaode 地图控件不支持`、不创建地图；
  6. 文档按钮 `setValue`（args.value 为位置对象）经 `setData` 写入并显示地址；
  7. 静态展示：普通静态地址经 FormItem、内嵌地址 + mapStyle 300/80% + 地图中心/value zoom 12 + marker + geolocation/nav 控件 + 无搜索/结果、`showAddress:false` 隐藏地址；
  8. 移动 `VamisPopUp` 460：地图选择只改 draft 不写表单、确认写值/change、等待关闭后重开改选取消丢弃、gaode 移动提示。
- SDK 定向：新增 8 + `location-picker-contract-runtime` 3 + `heavy-input-batch-ui` 22 = **33/33**。
- 编辑器定向：`location-picker-contract` 1 + `location-picker-panel` 1 + `b-opt2-pure-locales` 2 + `b-opt2-event-dataschema` 1 + `b-opt2-i18n-editor` 2 + `b-opt2-host-override` 1 + `b-opt2-roundtrip-a` 4 + `b-opt2-roundtrip-b` 3 + `b-opt2-editor-writeback` 1 = **16/16**（属性 46/auto35/custom11，7 canonical 总属性 460→465）。
- SDK 全量：**294 文件 1854 测试全部通过**；但 `playground-examples-ui.test.ts` 环境 teardown 后 Monaco `RemoteAuthorities.setPreferredWebSchema` 异步报 3 个 `Cannot read properties of undefined (reading 'href')` unhandled errors（与本组件无关，导致 vitest exit 1；日志 `lp-sdk-full-test.log`）。本组件相关 33 条通过（`/tmp/lp-sdk-targeted.log`）。
- `pnpm typecheck` **0**（最终复核）；`pnpm contract:plan` / `pnpm contract:plan:check` 通过（属性/样式/事件 4866/54/671，found canonical 152、专用面板 162、运行时挂载待核 0）；`node scripts/editor-i18n-guard.mjs` exit 0。
- `pnpm sdk:build` → 通过（`/tmp/lp-sdk-build2.log`）；`pnpm compare --page location-picker` → **7/7 · pass 7 · fail 0 · p0-fail 0**；`--mobile` → **7/7 · pass 7 · fail 0 · p0-fail 0**（`/tmp/lp-compare-desktop.log`、`/tmp/lp-compare-mobile.log`）。

## 3. 桌面浅色双站 7 示例（1350×1000，`report.json`）

Amis 本轮页面级错误为自身百度 geolocation 控件触发 `Uncaught TypeError: Cannot read properties of null (reading 'longitude')`（2 次）；Vamis **errors: []**。其余逐章一致：

| 示例 | 双站实测 | 结论 |
|---|---|---|
| 基本用法 | 初始两站均「请选择位置」；Vamis 壳 736×32 / Amis 738×32（宿主 2px）；点击后地图弹层 Amis 738×242、Vamis 736×242（搜索 42 + 地图 200），搜索占位「搜索地点」；输入「天安门」两站均 10 条联想（首条「北京市 东城区 天安门广场」）、联想行高 24、弹层高 282；地图点击后两站均 4 条结果且文本完全相同（当前位置 北京市东城区中华路甲10号 / 天安门 / 外金水桥 / 天安门-前石狮子），两站写值均「北京市东城区中华路甲10号」，再次点击根壳关闭（popover count 0） | 一致（Vamis 在视口底部展开联想时浮层自适应上翻：itemBox y 461.9 vs Amis 542.6；见差异 3） |
| 静态展示 | 普通静态地址两站均「北京市西城区复兴门内大街97号」；内嵌静态地图两站地址+地图均存在，Vamis 内嵌 736×200 / Amis 738×200，`hasTiles:true`（真实瓦片），静态 FormItem 块高 32 + 240 一致 | 一致 |
| 高德地图（暂不支持） | 点击后两站弹层均 50 高、alert 34 高（738×50 / 736×50），文本均 `gaode 地图控件不支持` | 一致 |
| change 事件 | 地图选点后两站 `change` toast 输出同一 JSON 对象（address 中华路甲10号 / lat 39.915000154076886 / lng 116.40400000000265 / city 北京市 / vendor baidu），选择值均「北京市东城区中华路甲10号」；Vamis toast 紧凑 JSON vs Amis 美化换行 | 值一致 |
| clear 动作 | 点击「清空」两站值清空、占位恢复「请选择位置」、debug `location:""` | 一致 |
| reset 动作 | 先经地图点选改值到「北京市西城区大木仓胡同39号」，关闭弹层后点击「重置」两站均回「北京市西城区府右街131号」，popover 已关（0） | 一致 |
| setValue 动作 | 点击「赋值」两站均显示「北京市西城区府右街131号」、debug 恢复 5 项 | 一致 |

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**（`dark-mobile/report.json`，7 示例，两站初始加载 `errors: []`）：Vamis 壳/静态/地图/地址与占位全部正常，深色 7 例 0 error；打开 ex0 地图弹层 Vamis 仍 0 error，Amis 自身 geolocation 报 `null.longitude` 1 次。弹层均 242 高（738/736 宽）；背景 Amis `rgb(7,13,20)` / 描边 `rgb(92,96,102)` vs Vamis `rgb(24,34,48)` / `rgb(70,83,106)`（全局深色 token 差，弹层阴影同 `0 8 16 rgba(0,0,0,.15)`）。
- **375 移动**（两站 iframe，`errors` 初始/选点后：Vamis 0，Amis 初始 0 / 选点后 1 条 geolocation longitude 异常）：两站 7 示例均无横向溢出（scrollW == innerWidth），初始文案/占位/静态地图一致。iframe 宽 Amis 365 / Vamis 375：壳宽 239.8 vs 223.9、高均 32；静态地图 239.8×200 vs 223.9×200。ex0 点击弹层：Amis 365×460 y30 / Vamis 375×460 y352（贴底），搜索均 37 高、相对弹层 +61，地图均 200 高、相对弹层 +114，宽 331 vs 341（宿主宽差 10）；地图点选后确认两站均显示 `北京市东城区`；ex2 gaode 提示文本一致；其余 clear/reset/setValue 示例移动外壳/值正常。
- **SDK compare**：`pnpm sdk:build` 通过后 `pnpm compare --page location-picker` 桌面 **7/7**、`--mobile` **7/7**（pass 7 fail 0 p0-fail 0）。

## 5. 与 Amis 的差异（可数）

1. `vendor: gaode` / 非 baidu：与 Amis 6.13 UI 一样只显示「`{{vendor}}` 地图控件不支持」；Amis 源码中的 `GaodeMapPicker` 未启用。
2. 外网地图加载失败时 Vamis 显示「地图加载失败」（Amis 空白）；空值打开时 Vamis 只在 `autoSelectCurrentLoc` / `onlySelectCurrentLoc` 请求定位，避免无意义权限弹窗；Amis 初始化总会调用 geolocation control 且桌面/移动实测出现 `null.longitude` pageerror。
3. 桌面弹层走 `VamisOverlay` Teleport 自动定位：搜索联想增高超出视口时自适应翻到上方（ex0 搜索时 itemBox y 461.9 vs Amis 542.6）；初始弹层位置/尺寸 736×242 与 Amis 738×242 一致（宿主宽 2px 差）。
4. 未接 `themeCss` / `wrapperCustomStyle` 自定义样式管道；`popOverContainer` 对象 prop 未接（支持 `popOverContainerSelector`）；`showSug` 仅静态内嵌 false 使用，无独立文档属性。
5. 全局深色 token（壳底/描边/浮层底色）、移动宿主页面宽 375 vs 365（弹层/静态地图宽差 10px）、Form debug JSON 排版差。
6. 表单值/地图中心由百度服务返回，网络/配额波动可能造成逆地理地址文字细微差异；本次双站 4 条结果文字完全一致。

## 6. 结论与进度

- **40% → 80%**：文档 7 示例全部有真实地图/静态/事件动作能力（真实 BMap 弹层 738×242、搜索 10 联想、地图选点 4 结果、gcj02 转换、only/auto/hideView、静态内嵌、gaode 提示、移动 PopUp 460 草稿确认/取消），桌面/深色/375 移动双站核对，SDK compare 桌面/移动 **7/7**；新增 SDK 8 条 + 相关 SDK 33 条 + 编辑器 B-Opt2 16 条通过；剩余可数差异如上。
- 进度统计：TODO ≥80 **150→151**、数据输入 ≥80 **70→71**、均值 **86.5%→86.8%**（86.5419→86.7999，数据输入分类均 86.6389→87.1944 显示 87%）、已完成仍 17。

## 7. 最终门禁记录

- `pnpm typecheck`：**0**。
- `pnpm contract:plan` / `pnpm contract:plan:check`：通过（location-picker 属性 46；7 canonical 总属性 465；全仓属性/样式/事件 4866/54/671，found canonical 152、专用面板 162、运行时挂载待核 0）。
- `node scripts/editor-i18n-guard.mjs`：exit 0。
- SDK 定向（新增+contract+heavy）：**3 文件 33/33**。
- 编辑器 B-Opt2 定向：**9 文件 16/16**。
- SDK 全量：**294 文件 1854 测试全部通过**；3 个 teardown 后 monaco async errors（`playground-examples-ui.test.ts`，`RemoteAuthorities` href）使 vitest exit 1，与本组件无关。
- `git diff --check`：通过。
- 证据同步：`.gstack/location-picker-completion-verify-2026-12-29/`（`report.json`、`dark-mobile/report.json`、桌面/深色/移动截图、脚本与日志）。
