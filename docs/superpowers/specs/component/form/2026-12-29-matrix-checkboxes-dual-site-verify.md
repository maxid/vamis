# MatrixCheckboxes 文档逐章双站验证规格

> 日期：2026-12-29 · 类型：`matrix-checkboxes`
> 基准：Amis **6.13.0**（`../amis`：`amis/src/renderers/Form/MatrixCheckboxes.tsx`、`amis-ui/scss/components/_table.scss`、`docs/zh-CN/components/form/matrix-checkboxes.md`）
> Vamis：`http://127.0.0.1:5173/components/form/matrix-checkboxes`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/matrix-checkboxes`
> 证据目录：`.gstack/matrix-checkboxes-verify-2026-12-29/`（`report.json` / `dark-mobile.json` + 双站截图，gitignored）

## 1. 本批修复

1. **表格度量对齐 Amis Table**（`styles.css`）：
   - `border-collapse: separate; border-spacing: 0`（原 `collapse` 让表头高 43.5 而非 44）。
   - `thead th` padding `11px 10px`，首列左 12 / 末列右 12；`tbody td` padding `11px 10px`，首列左 16 / 末列右 16；去掉原所有列统一 `16px 10px` 与 `15px` 纵向 padding。
   - `.vamis-matrix .vamis-checkbox` 对齐 Amis Checkbox：外盒 24×21、`margin: 5.5px 8px 0 0`（原 margin 0 使行高 46 vs 49.5）、`font-size: 14 / line-height: 21`；去掉对 th/td 的 `margin: 0` 覆盖。
   - 表头 `white-space: nowrap`、`th:not(:last-child)` 白色右分隔线、首末 th `border-top-*-radius: var(--radius)`。
2. **`source` 数据变化重拉 + value 合并**：新增 `sourceKey` 计算（字符串/对象 URL 经 `filterTpl(data)`，`autoRefresh:false` 用静态 key），仅在插值 URL 变化时 reload（普通 data 变化不重拉）；`reload` 加序号防竞态；返回 `data.value` 按 Amis `mergeValue` 先合并新 `columns[x]` / `rows[y]` 再写回，避免值丢失列/行附加属性。`reload` 组件 API 可直接调用。
3. **单选 radio 语义**：`multiple:false` 时点击已选中单元格不再取消（Amis 用 `Checkbox type=radio` 无法反选；原 Vamis 会清空选中）。
4. **`setValue` 组件动作**：新增 scoped API `setData({ value })`，文档动作示例 `setValue`（`componentId` + `args.value`）走 `applySetValue → component.setData` 可正确写入矩阵（原无 `setData` 时静默无效）。

新增回归：`packages/vamis-sdk/__tests__/matrix-checkboxes-ui.test.ts` 3 条（source 插值 URL 变化重拉 + value 合并 + reload 动作、静态 URL 不因其它 data 重拉、单选重复点击保持 + onEvent setValue）；既有 `matrix-checkboxes-contract-runtime.test.ts`（3）与 `heavy-input-batch-ui.test.ts`（22）保持通过；`pnpm typecheck` **0**。

## 2. 文档章节逐章核对（桌面 1350×1000 浅色）

| 章节 / 示例（播放序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（0） | 3 列×2 行，th 高 44，td 高 49.5，th/td 首末列 padding `12/10`、`16/10`，复选框 4 | 同（th 44 / td 49.5 / padding一致 / checkbox 4）；表格宽 736 vs 738（宿主 2px） | 一致 |
| 全选 `xCheckAll/yCheckAll`（1） | 8 复选框（2 列头 + 2 行头 + 4 单元），th/td 高 49.5，点击列头 0 后 col0 两格选中、行头半选（class `--partial checked`） | 同 8 复选框、49.5 高；列头点击后单元 `checked`、行头 `aria-checked=mixed` | 一致（半选表示方式不同：class vs aria） |
| 单选模式（2） | `multiple:false` 默认 column，无头复选框，4 格 radio 样式，列内容居中 | 同 | 一致 |
| 动态选项 `source`（3） | 等待接口后 5 列×6 行（6 列 th / 30 复选框），th 44 / td 49.5 | 同 5 列×6 行 / 30 复选框 | 一致 |
| column 模式（4） | 点 (0,0) 选中；再点同一格保持选中（radio 不可反选） | 同（修复后保持选中） | 一致 |
| cell 模式（5） | 点 (0,0) 后点 (1,1)：仅 (1,1) 选中 | 同 | 一致 |
| row 模式（6） | 点 (0,0) 后点 (1,0)（同一行不同列）：仅后者选中 | 同 | 一致 |
| 事件 change（7） | 点击单元 toast 显示 `event.data.value|json`，值为 2×2 checked 矩阵 | 同值（toast 文本 JSON 紧凑排版 vs Amis 2 空格缩进，见差异） | 语义一致 |
| 动作 clear（8） | 初始 col1-row1 / col2-row2 选中；点击「清空」后全部未选 | 同 | 一致 |
| 动作 reset（9） | 初始同上；改选后点「重置」：Amis 文档示例保持修改后状态（pristine 未命中） | 按文档说明回到初始值（col1-row1 / col2-row2） | Vamis 按文档语义；记录差异 |
| 动作 reload（10） | Amis 文档示例误写为 `list-select`（无 matrix 示例） | 组件 `reload` API 与 source 重拉由单测覆盖；无关本组件页面 | 非缺口（文档文档错误） |
| 动作 setValue（11） | 初始全未选；点击「赋值」后 [col1: true,true; col2: false,true]（DOM 四格 `checked, unchecked, checked, checked`） | 修复 `setData` 后同 Amis | 一致 |
| 属性表（8 项） | columns / rows / rowLabel / source / multiple / singleSelectMode / textAlign / yCheckAll / xCheckAll | 全部消费；textAlign 默认 multiple ? left : center，单选 center，与实测一致 | 一致 |

## 3. 深色 & 375 移动

- **深色桌面**：基本/全选/动态选项三个示例两站均 0 pageerror；表格几何（th 44 / 全选 49.5 / td 49.5，列宽差仅来自 2px 宿主差）一致；深色色值走各自主题 token：Amis th bg `rgb(21,28,38)` / border `rgb(7,13,20)`，Vamis th bg `rgb(32,43,58)` / border `rgb(24,34,48)`；td border Amis `rgb(92,96,102)` vs Vamis `rgb(70,83,106)`；checkbox bg/border 亦为全局深色 token 差，圆角已对齐（th 上圆角）。
- **375 移动**：双方注入同一组合 Schema（基本 / 全选 / 单选 cell / 4 列宽表）到文档首例；表格数量 4 一致，cell/checkbox 度量 24×21 一致；Amis 文档移动 frame 内容宽 365 无 Page 内边距 → 矩阵控制区 262.8；Vamis 手机预览 `Page` 左右 16px 内边距 → 控制区 223.9（全局移动宿主壳差）。受该宽度影响：Vamis 全选示例无 `rowLabel` 时首列宽 73 导致行标签「行1」换成两行（td 高 67.5 vs Amis 47）；4 列宽表 Vamis 表格最小内容宽 274 触发 `.vamis-matrix-control` 横向滚动，Amis 压到 262.8 内换行。基础/单选示例布局与交互正常，0 pageerror；截图 `amis-mobile-combined.png` / `vamis-mobile-combined.png`。移动端固定字阶/宿主 padding 与 Amis 16px 字阶差为全局问题。

## 4. 差异与剩余项（可数）

1. 宿主宽 2px（桌面 738 vs 736 / 764 vs 762）；半选表示 Amis class `checked + --partial` vs Vamis `aria-checked=mixed`（视觉一致）。
2. 深色 token：th/td 背景、边框、checkbox 皮肤、边框色走 Vamis 深色色阶（全局）。
3. 375 移动：Vamis 预览 `Page` 16px 内边距 → 控制区窄 38.9px，导致窄表行标签换行/宽表横向滚动（全局移动壳差）；Vamis 检查框字号/行高桌面已对齐 14/21，移动 Amis td 高 47 / Vamis 49.5 同属全局移动字阶差。
4. `reset` 动作：Vamis 按文档「未配置 resetValue 用初始值」回到初始矩阵；Amis 6.13 文档示例实测保持修改后状态（其 `formStore.pristine` 未命中），Vamis 为文档一致行为（增强/差异记录）。
5. change 事件 toast 的 `|json` 文本排版：Amis 2 空格缩进，Vamis 默认 tabSize 0 紧凑（core `json` filter 全局差异；值完全相同）。
6. `source` 加载中无 Amis `Spinner overlay` 遮罩（功能不受影响，加载中禁用/失败提示已接）；`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道。

## 5. 结论与进度

- `matrix-checkboxes` **70% → 80%**：文档全部章节（基本 / 全选 / 单选 / 动态选项与 column·cell·row / 属性表 / change 事件 / clear·reset·setValue 动作）桌面浅色双站逐项对齐；深色与 375 移动完成双站截图/度量核对；修复表格度量、source 重拉与 value 合并、radio 不可反选、setValue 组件动作四个真实缺陷并补 3 条回归。剩余仅全局 token / 移动宿主 padding / json 排版 / Spinner 遮罩等可数差异，符合 80% 档。
