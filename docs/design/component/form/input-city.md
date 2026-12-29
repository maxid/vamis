# InputCity 城市选择器 · `input-city` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/input-city) · Amis：`/zh-CN/components/form/input-city`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

InputCity 已按 Amis 6.13.0 `InputCity.tsx` + `CityArea.tsx` + `CityDB.ts` 对齐：内置全国省市区街道数据（3950 行）；桌面省/市/区三级 Select + `searchable` + `itemClassName`（根节点 + 弹层宽度对齐触发器）；移动端 `env.mobileUI` / 窄屏切 `CityArea` 三列滚轮 PopUp；`allowCity` / `allowDistrict` / `allowStreet`、`extractValue` / `joinValues` / `delimiter`、change 事件、clear/reset/setValue、静态展示省市区街道名称。文档 8 个示例桌面逐章双站核过、375 移动同流程与 SDK compare 桌面/移动 **8/8**，TODO **80%**；剩余为可数差异（见 §6）。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **值格式**：`extractValue !== false`（缺省随 `joinValues !== false`）写 6 位编码字符串；`extractValue:false` 写 `{code, provinceCode, province, cityCode, city, districtCode, district, street}`；`allowStreet` 且有街道时字符串为 `code + delimiter + street`（默认 `,`）。字段名不改写。
2. **数据边界**：`packages/vamis/src/data/cityData.ts` 与 Amis `CityDB.ts` 同源（Apache-2.0 数据）；`city.ts` 提供编码解析/名称/下级列表，不在组件内复制映射。
3. **桌面联动**：选省清市/区/街道并写省级编码；选市（或县级市编码）写市/区；选区写区；街道失焦提交。`allowCity:false` 隐藏市，`allowDistrict:false` 隐藏区。
4. **移动 CityArea**：结果框显示已确认名称（delimiter 连接）；空值打开默认定位 110101，确认写值、取消丢弃；切省自动带出默认市/区；`allowCity` / `allowDistrict` / `allowStreet`、`extractValue:false` 对象形态与桌面一致；`change` 事件先派发，`preventDefault` 阻止写表单域。
5. **包边界**：无 `<style>`、无 fetch；样式在 `packages/vamis-ui/src/styles.css`（`.vamis-city-*` / `.vamis-city-area*`），数据/控件不跨包依赖。

### 1.2 边界用例

- 空值 / 编码字符串 / 对象值 / 非法编码 / `code,街道` 反弹
- 切换省清下级；只选省不选市；allowCity/allowDistrict/allowStreet 组合
- extractValue true/false、joinValues/delimiter
- disabled / static 展示（省市区街道名称而非编码）
- 移动三列/两列/一列滚轮、默认 110101、取消保留旧值、change prevented
- 深色 / 375px 窄屏

### 1.3 优先级

1. 数据与值格式（完成）
2. 桌面三级 Select / 搜索 / itemClassName（完成）
3. 移动 CityArea 滚轮 PopUp（完成）
4. 静态展示 / 事件 / 动作 / 深色窄屏（完成）

## 2. 复杂度

- 等级：**L 重**（Amis `Form/InputCity.tsx` 633 行 + `CityArea.tsx` 247 行 + `CityDB.ts` 数据；Vamis `InputCity.vue` + `CityAreaMobile.vue` + `CitySelect.vue` + `city.ts`）
- 依赖：`FormItem`、自绘 `CitySelect`（桌面 shadcn Select 样式 token）、`VamisPopUp` / `CalendarWheel` / `PickerFade`（移动滚轮）
- 风险：移动弹层高度/列宽/首列默认定位与桌面弹层宽度容易漂移；值对象字段必须与 Amis 同构

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'input-city'`
- Amis 渲染器：`packages/amis/src/renderers/Form/InputCity.tsx`（LocationControl / CityPicker）、`packages/amis-ui/src/components/CityArea.tsx`、`CityDB.ts`
- 在线文档：[Vamis `/components/form/input-city`](/components/form/input-city)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 编码字符串或对象 | 已接（含内置 setValue 经 `setData`） |
| `allowCity` / `allowDistrict` / `allowStreet` | 选择级别 / 街道 | 已接（桌面 + 移动） |
| `searchable` | 搜索框 | 已接（过滤 + 清空） |
| `extractValue` / `joinValues` / `delimiter` | 值格式 | 已接 |
| `itemClassName` | 选择器根 className | 已接（根节点 + 弹层宽度，min 120px） |
| `static` / `staticPlaceholder` | 静态展示 | 已接（省市区街道名称；FormItem `staticDisplay`） |
| `disabled` | 禁用 | 已接（桌面/移动） |
| `provinceField` / `cityField` | 对象字段名 | Amis 6.13.0 schema 无此字段，不实现 |

### 3.3 事件/动作

- 事件：`change`（值变化；移动在确认时派发；payload 含 value 与 `[name]`，context 无 nativeEvent，preventDefault 阻止写表单域）；另有宿主 click/mouseenter/mouseleave。
- 动作：`clear`（写空串）、`reset`（`resetValue ?? 初始值`）、`setValue`（内置动作经组件 `setData` 写值）。动作不派发 change。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`InputCity.vue`](../../../../packages/vamis/src/renderers/form/InputCity.vue) | 值状态同步 / 桌面三级 CitySelect / 移动 CityArea 分支 / change 事件与 clear/reset/setValue / staticDisplay |
| [`city/city.ts`](../../../../packages/vamis/src/renderers/form/city/city.ts) | 编码解析 `getCityFromCode`、名称/下级列表、`formatCityDisplay`、默认 110101 |
| [`city/CitySelect.vue`](../../../../packages/vamis/src/renderers/form/city/CitySelect.vue) | 桌面单级 Select：searchable 过滤/清空、itemClassName 根节点、弹层宽度对齐触发器（min 120px） |
| [`city/CityAreaMobile.vue`](../../../../packages/vamis/src/renderers/form/city/CityAreaMobile.vue) | 移动 CityArea：结果框、VamisPopUp 280、CalendarWheel 三列 40×5、滚轮级联、确认/取消、街道输入 |
| [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue) | 新增 `staticDisplay` prop，供 input-city 输出名称静态展示 |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-city-picker*` / `.vamis-city-select*` / `.vamis-city-area*`（无组件内 `<style>`） |
| `packages/vamis/src/data/cityData.ts` | Amis CityDB 全国数据（省/市/区/街道编码 + 名称） |

### 4.2 状态

```text
field value（编码 / 对象 / code,street）
  → normalize getCityFromCode → state {code, provinceCode, cityCode, districtCode, names, street}
桌面：省 -> 市/区联级；每次选择 emitChange → 写 form
移动：modelValue → CityArea values（空值打开定位 110101）
      滚轮改省/市 -> 自动补默认下级；确认 → 编码/对象 emitCommit → change → 写 form；取消 → 关闭不写
静态：formatCityDisplay(rawValue, delimiter) → FormItem staticDisplay
```

- 动作写值经 `fieldApi.setValue(name)` 或移动/桌面 commit；无 `name` 时按 schema.value 初始展示。
- `VamisPopUp` 高度 280，滚轮区 200（40×5），居中框 40px；与 Amis CityArea 几何对齐。

## 5. 样式与边界

- 桌面 `CitySelect` 根节点宽度自适应 + 输入 min-width 84px；`itemClassName`（如 `min-w-xs`）落根节点，弹层宽度 `max(triggerWidth, 120px)`。
- 移动结果框无边框透明底、右箭头 10px，行高与移动表单一致；PopUp 复用 VamisPopUp 边框/遮罩/顶栏（取消/确认）并走主题 token。
- 无横向溢出（375：`bodyW=375`）；深色弹层走 `--select-menu-bg` / `--select-option-color` tokens。

## 6. 当前状态与缺口

- 已接：全国数据、桌面三级 Select + searchable + itemClassName、移动 CityArea 滚轮 PopUp、allow*、extractValue/joinValues/delimiter、change/clear/reset/setValue、静态名称展示。
- 已核：桌面 8 个文档示例/事件/动作双站逐章；深色 0 pageerror；375 移动默认/级联/确认/取消两站一致；SDK compare 桌面 **8/8**、移动 **8/8**；新增 SDK 回归 7 条 + 既有 input-city/heavy-input 回归全过；`pnpm typecheck` 0。
- 可数差异：① 移动端触发器宽度随 Vamis 移动表单值区（223.9 vs Amis 180.7）；② 滚轮无惯性动量（支持触摸拖动吸附/点击）；③ 桌面弹层高 300 vs Amis 302；④ 搜索不高亮拆字；⑤ 移动端街道输入保持可编辑（Amis CityArea 为 readOnly）；⑥ 深色 token 随 Vamis 主题。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-city-completion-verify.md)。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis InputCity / CitySelect / CityArea / city.ts 已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（change toast + clear/reset/setValue）
- [x] 边界用例逐项核对（值格式、allow*、静态、prevented）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（input-city-mobile-ui 7 + contract runtime 3 + heavy-input 22）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-city` 桌面 8/8
- [x] `pnpm compare --page input-city --mobile` 移动 8/8
- [x] 深色 / 375px 窄屏

### 验收重点

- 编码/对象/街道值格式与 Amis 同构
- 桌面 itemClassName 弹层宽度
- 移动 CityArea 默认 110101、级联、取消/确认、change prevented
- 静态展示省市区街道名称

## 8. 后续

1. 保持 80%；如后续统一滚轮惯性动效、搜索高亮或移动表单宿主宽度，可回补差异。
2. 深色 token / 移动字号归全局视觉任务；`provinceField`/`cityField` 按 Amis 6.13 schema 不实现。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：25%→70%（全国数据、三级 Select、事件/动作、静态展示）。
> 2026-12-29 收口批：70%→80%（移动 CityArea 滚轮、itemClassName 弹层宽度、静态名称、setValue setData、compare 探针修正），见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-city-completion-verify.md)。
