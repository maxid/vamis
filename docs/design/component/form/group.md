# Group 表单项组 · `group` 设计

> 状态：**进行中 85%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/group) · Amis：`/zh-CN/components/form/group`
> 盘点日期：2026-12-24（gap / 组标签双站核后更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Group 是**表单项横向/纵向分组**：body/controls、direction、columnRatio 12 等分、mode 继承；已补 Amis Group 的 `gap` 三档（xs / sm / normal）与 `label` FormItemWrap 包装（normal / horizontal / inline / row、label:false / ''、模板 label、static 表单不折纯文本）。85%：文档 5 例 + 新增「间距」活示例、双站 4 配置均核；余全局深色/移动 FormItem 皮肤差异与源码未文档化字段。

## 1. 边界与优先级（先读）

1. **方向**：vertical 竖排；hor 横排，列等分/gutter；缺省 horizontal。
2. **columnRatio**：1–12 → `flex: 0 0 n/12` / max-width / width；只在 ≥768 由列盒消费，<768 与 Amis 一致不压窄（列 block 100%）。
3. **gap**：只 horizontal 输出 `--xs` / `--sm` / `--normal`；xs=10px gutter，sm/normal=16px（Amis 源里 sm 与 normal 都走 `--gap-md`）；vertical 不输出 gap 类；<768 不生效。
4. **label**：`typeof label !== 'undefined'` 就包 FormItem（`label:false` / `''` 也包）；label 模板用数据域；layout 走 schema.mode || form 模式；static 表单只有子项折静态，Group 包装层不折成文本。
5. **子项**：groupChildSchema 继承 mode（`subFormMode || mode || formMode`）；inline / hidden / formula 跳过列盒。
6. **包边界**：无 `<style>`、无 fetch；form-group token。

### 边界用例

- 空/单/多子项/vertical/hor
- columnRatio 1/8/12/非法/混合；375px 不压窄
- 子项 skip col/mode 继承
- gap xs/sm/normal / 非法 / vertical 不输出
- label 缺省 / false / '' / 模板 / 各 mode / static 表单
- 窄屏 / 深色（全局主题差异见验证规格）

### 优先级

1. 方向/列；2. columnRatio；3. gap/组标签；4. 子项/mode；5. 样式。

## 2. 复杂度

- 等级：**M 中**（Amis `Group.tsx` 277 行；Vamis `Group.vue` 约 90 行 + core 纯函数）；依赖 FormItem。
- 风险：列比例/窄屏 gutter；label 包装复用 FormItem 的 static/mode/labelWidth 语义。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| body/controls | 子项 | 已接 |
| direction | 方向（缺省 horizontal） | 已接 |
| columnRatio | 12 等分；≥768 inline flex/max-width/width；<768 不压窄 | 已接 |
| gap | horizontal：xs / sm / normal；xs=10px，sm/normal=16px；vertical 不输出 | 已接 |
| label | 定义即 FormItemWrap；label:false/'' 也包；模板；normal/horizontal/inline/row | 已接 |
| mode / subFormMode | 根类 + 未写 mode 的子项继承 | 已接 |
| subFormHorizontal | Amis 源码字段，文档未列 | 未接（记差异表） |

## 4. 架构

- `form/Group.vue`：body/vertical/ratio/child；有 label 时用 `FormItem container` 包装，输出 `vamis-form-group--{hor|ver} --{mode} --{gap}`。
- `FormItem.vue`：新增 `container` prop，只复用布局，不把 form static 折成纯文本。
- `form-group.ts`：`groupGapTier`（xs/sm/normal；md/lg 不在 schema 类型）、`groupHasLabelWrapper`、child/mode/skip。

## 5. 样式

- `--form-group-gutter[-xs|-sm]`、`--form-input-margin-bottom: 4px`、`--form-input-padding-x: 10px`；无 `<style>`；gap 规则只在 `@media (min-width:768px)`；<768 移动块压过：columnRatio 列宽 100% / 列 margin-bottom 0 / no-label value 100% / label 包装子项 padding-bottom 10px。
- 有 label 且横向/inline 时 group 在 `.vamis-form-item__value` 内，底距对齐 Amis `.Form-value > .Form-group` = `Form-input-marginBottom` 4px；normal / row 无 Form-value，末尾 group 清零（wrapper 高度与 Amis 一致：横向 36、normal 90、移动 labelled 100）。

## 6. 缺口

1. 全局深色：Amis `themes/cxd.ts` 让 `form.horizontal.leftFixed=true`，dark 主题未覆写 → 横向 label 2/12=123px；Vamis 深色沿用 cxd 98px。Amis dark 标签色 `#e8e9eb` vs Vamis `--text-secondary` `#d4dae3`（全局 FormItem/主题差）。
2. 全局移动皮肤：Amis `_form.scss` 移动块把 InputText 压到 21px 高、无边框下划线；Vamis 全局 InputText 移动仍 23px。Group 已对齐列宽 100%、列底距、no-label 满宽、label 包装子项 padding（wrapper 高度对齐）；剩余输入内部差记差异表。
3. 全局 FormItem 表达：normal label Amis `margin-bottom:8` / Vamis grid gap 8；horizontal label 盒高 Amis 36 / Vamis 26.5，文本盒 21 与 wrapper 高 36 一致；DOM 上 Vamis 多一层 `.vamis-control--fluid` 而 Amis 在 group 根加 `.Form-control`，盒子等价。
4. 源码未文档化：`subFormHorizontal`、`columnRatio:'auto'`、`columnClassName`；`gap` 的 SCSS `md/lg` 类不在 `AMISGroupSchema` 类型内，Vamis 只接受 xs/sm/normal。`themeCss` / `wrapperCustomStyle` 未接（全局 FormItem 管道）。

## 7. 验收

- 方向/比例/gap/标签/子项/窄屏/深色；差异已入验证规格。

### 验收清单（2026-12-24：10 / 12；批次 compare 未跑，已用双站文档实测）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（gap 三档、label、mode/subFormMode、columnRatio、direction）
- [x] 事件 / 动作逐项核对（Amis Group 自身无文档事件/动作，无遗漏）
- [x] 边界用例逐项核对（label 缺省/false/''/模板/static、vertical、非法 gap、375px）
- [x] 组件页活示例运行、无 console error（双站 4 配置 errors=0）
- [x] `pnpm test`（core form-item + SDK group-gaps-ui）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page <type>` 桌面
- [ ] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对（截图 + 计算样式，差异表见验证规格）

## 8. 后续

后续：全局深色横向 label 宽度/标签色与全局移动 InputText 皮肤；`themeCss`/`wrapperCustomStyle` 全局管道；源码未文档化字段 `subFormHorizontal` / `columnRatio:'auto'` / `columnClassName` 暂不扩大范围。

---

返回 [组件设计索引](../README.md)
