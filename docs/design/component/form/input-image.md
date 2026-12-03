# InputImage 图片上传 · `input-image` 设计

> 状态：**进行中 92%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/input-image) · Amis：`/zh-CN/components/form/input-image`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

InputImage **没有独立渲染器**：`InputFile.vue` 通过 `type: input-image` 切换图片模式；复用上传管线、缩略图、拖拽排序、limit/fixedSize 和 shared ImageGallery。Form pending validator 已共用；crop 走 cropperjs 1.x，`fixedSize` 按占位图换算宽度。剩余缺口是 `themeCss`。

## 1. 边界与优先级（先读）

1. **共享 InputFile**：改图片模式只改 InputFile/工具；不要复制上传。
2. **图片专用**：accept/capture/frameImage/fixedSize/limit、缩略图 120、拖拽排序。
3. **值**：同 InputFile（url/value/多选/asBase64）；图片预览用 displaySrc。
4. **上传**：receiver/autoUpload/手动上传/hideUploadButton；pending 提交已接。
5. **crop / fixedSize**：crop 用 cropperjs 1.x（`ImageCropper.vue`）；fixedSize 按 `frameImage` 宽高比换算宽度。`allowInput` 在 Amis 6.13 只有接口声明、源码未消费，不计 Vamis 缺口。
6. **包边界**：无 `<style>`、无直接 fetch；image token。

### 边界用例

- 空/单/多图/非法类型/超 size/limit
- 手动上传/隐藏按钮/拖拽排序/删除
- crop / fixedSize 实际尺寸
- 窄屏/深色

### 优先级

1. 共享/值；2. 上传/缩略图；3. 拖拽/limit；4. crop/画廊。

## 2. 复杂度

- 等级：**L 重**（Amis 2187 行；Vamis 复用 InputFile 938 行）；依赖 input-file/image。
- 风险：图片模式分支/crop。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| multiple/joinValues | 值 | 继承 InputFile |
| accept/capture/frameImage/fixedSize | 图片 | 已接 |
| limit/autoUpload/拖拽 | 交互 | 已接 |
| crop | 裁剪（cropperjs 1.x） | 已接 |
| Gallery / uploadBtnText Schema / imageClassName | 预览与桥接 | 已接 |

## 4. 架构

- [`form/InputFile.vue`](../../../../packages/vamis/src/renderers/form/InputFile.vue)：imageMode 分支。
- [`form/ImageCropper.vue`](../../../../packages/vamis/src/renderers/form/ImageCropper.vue)：cropperjs 1.x 包装。
- [`utils/input-image.ts`](../../../../packages/vamis-core/src/utils/input-image.ts)：`buildImageCrop` / `frameImageWidthFrom`。
- [`image`](../display/image.md)：预览组件（非上传）。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label/校验。

## 5. 样式

- 缩略图/上传按钮/拖拽 token；Gallery 复用共享浮层；无 `<style>`；375px/深色已核。

## 6. 缺口

themeCss。`allowInput` 不计缺口。

## 7. 验收

- 单/多/上传/拖拽/limit/裁剪确认/fixedSize 宽度/窄屏。

### 验收清单（文档核对：3 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [ ] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-image` 桌面
- [x] `pnpm compare --page input-image --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

余 `themeCss`；保持上传、裁剪与 Gallery 复用。

---

返回 [组件设计索引](../README.md)
