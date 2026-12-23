# InputFile 文件上传 · `input-file` 设计

> 状态：**进行中 95%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/input-file) · Amis：`/zh-CN/components/form/input-file`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

InputFile 是**上传管线**（938 行）：receiver POST、autoUpload、多选、asBlob/asBase64、accept/maxSize/maxLength、拖拽、分片 start/chunk/finish、change/success/fail/remove、clear。主路径成熟；提交等待 pending 上传已接；深色 / 窄屏与浏览器属性已按 Amis 核过，缺口 themeCss。

## 1. 边界与优先级（先读）

1. **选择/校验**：accept/maxSize/maxLength；非法文件不加入；错误提示。
2. **上传管线**：receiver POST form-data；autoUpload false 需手动；分片 start/chunk/finish；失败保留 item/错误。
3. **值**：joinValues/multiple/asBlob/asBase64/extractValue；上传成功写 url/value。
4. **拖拽**：drag 才接收；拖拽态/leave 清理。
5. **提交**：pending 上传未完成时自动开传并等待，失败阻止提交。
6. **包边界**：无 `<style>`、无 fetch 直接调用（receiver 走 requestApi）；file token。

### 边界用例

- 空/单/多/非法类型/超 size/超数量
- autoUpload true/false、分片成功/失败、删除/重试
- asBlob/asBase64/joinValues/extractValue
- 拖拽进入/离开/放下；提交 pending
- 窄屏/深色

### 优先级

1. 选择/校验；2. 上传/分片；3. 值/拖拽；4. 提交/样式。

## 2. 复杂度

- 等级：**L 重**（Amis 1657 行；Vamis 938 行）；依赖 input-image/requestApi。
- 风险：上传状态/分片/值形态。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| receiver/autoUpload | 上传 | 已接 |
| accept/maxSize/maxLength | 校验 | 已接 |
| multiple/asBlob/asBase64 | 值 | 已接 |
| 分片 start/chunk/finish | 大文件 | 已接 |
| 拖拽/删除/重试 | 交互 | 已接 |
| pending 提交 | 自动开传、等待完成、失败阻止 | 已接 |
| themeCss | 皮肤变量 | 未接 |

## 4. 架构

- [`form/InputFile.vue`](../../../../packages/vamis/src/renderers/form/InputFile.vue)：选择/上传/分片/值/拖拽。
- [`input-file.ts`](../../../../packages/vamis-core/src/utils/input-file.ts)：accept/size/值/分片。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label/校验。

## 5. 样式

- `--file-*` token 对齐 Amis `_file.scss`：行 `2px 4px`（高 28）、图标缝 4、hover 圆角 2；拖拽区 180 / `1px dashed neutral-line-8` / 文案 `text-3` / 图标 `fill-8` / 间距 8；进度条轨道浅色 `#ebebeb`、深色走 `neutral-fill-9`。
- 选择按钮 `4px 12px` + 14px 图标（92×32），共享 Button 补 `cursor-pointer`。
- 文件项 tooltip 走共享 `data-tooltip`：light 皮肤 + 箭头 + 内容 12 / 1.5，错误态 danger；外框圆角跟 Amis `.Tooltip` 的 `var(--borderRadius)`，深色浮层底走画布色 `--background`；箭头 1px 描边走 `--tooltip-border-color`（Vamis 优化，浅 / 深各自边框 token；Amis 默认无描边）。
- 深色只保留进度条轨道一条覆盖，其余颜色跟 Amis neutral token 角色；375px 宽度与桌面一致，控件自身无横向溢出。

## 6. 缺口

themeCss；外部独立 validate 动作仍只做同步规则校验。

## 7. 验收

- 选择/校验/上传/分片/值/拖拽/删除/窄屏；缺口不误标。

### 验收清单（文档核对：8 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [ ] schema 属性 / 默认值逐项核对
- [ ] 事件 / 动作逐项核对
- [ ] 边界用例逐项核对
- [ ] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

补 themeCss；独立 validate 动作若需等待上传另做异步动作契约。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 输入控件中段收口：状态 95%。改动、双站截图/计算样式证据与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-input-mid-todo-verify.md)。
