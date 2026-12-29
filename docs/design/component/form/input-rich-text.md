# InputRichText 富文本 · `input-rich-text` 设计

> 状态：**进行中 80%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/form/input-rich-text) · Amis：`/zh-CN/components/form/input-rich-text`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

真实按需接入 `tinymce@6.8.6`（Amis 默认）与 `froala-editor@3.1.1`（`vendor: 'froala'` 或 `env.richTextToken` 默认），两个 vendor 各自独立动态 JS/CSS chunk（TinyMCE ~2.23MB / Froala ~720KB，均不进首屏）：`options`/`buttons` 透传、TinyMCE 24 插件默认工具栏/菜单与中文词典、Froala 中文包与默认 buttons、`env.loadTinymcePlugin` 扩展插件；`receiver`/`videoReceiver`/`fileReceiver` 经 `env.fetcher` form-data 上传（`fileField` 字段、URL/data 表达式映射、`receiver:''` 转 base64、失败本地化）；`change` 事件带 `value` payload 且 `preventDefault` 阻断写值；`borderMode` 三档、`readOnly`/disabled、静态 HTML 过滤展示、加载遮罩/本地化失败、销毁与重建；桌面 6 示例双站一致、深色 0 error、375 移动无溢出、SDK compare 桌面/移动 **6/6** 已核。

## 1. 边界与优先级（先读）

1. **值形态**：字段值保持字符串（HTML/纯文本）；`name` 走 `useFieldValue` 读写，无 `name` 时读 `schema.value`。`change` 事件 `value` payload 含当前数据域 + `value` + `name` 键；`preventDefault()` 阻止 `setValue`（编辑器内容不回滚，与 Amis 一致）。
2. **vendor**：`schema.vendor === 'froala'` → Froala；`'tinymce'` → TinyMCE；否则有 `env.richTextToken` 默认 Froala、无则 TinyMCE；每次 vendor/locale/placeholder/options/buttons/fileField/disabled/readOnly/token 变化销毁并重建编辑器（对齐 Amis `componentDidUpdate` 重建策略），数据值变化仅 `setContent` 同步。
3. **TinyMCE 配置**：默认 24 plugins（advlist/autolink/autoresize/link/image/lists/charmap/preview/anchor/pagebreak/searchreplace/wordcount/visualblocks/visualchars/code/fullscreen/insertdatetime/media/nonbreaking/table/emoticons/template/help/quickbars）+ 默认 toolbar/menu/quickbars/paste_data_images/content_style；`options` 在默认之后展开可覆盖（如 `height:200` / `menubar:false` / 自定义 `plugins`/`toolbar`）；`skin:false` + 打包 oxide skin CSS；`content_css:false`；`language` zh-CN→`zh_CN`（内置常用中文词典）否则 `en`；`branding:false`/`promotion:false`；`images_upload_handler` 调 `uploadFile(blob, filename, 'image')` 返回 link；`file_picker_callback` 创建隐藏 file input 按 `meta.filetype` 接受类型并上传 image/media/file；`setup` 内 init 时 setContent、监听 `change keyup setcontent` 比对当前值派发 change、`focus/blur` 维护外框 is-focused；disabled→`disabled:true, readonly:true`；非 standards mode（`document.compatMode !== 'CSS1Compat'`）直接抛错走加载失败态，避免 TinyMCE 控制台异常。
4. **Froala 配置**：导入核心 + 30 个插件（align/colors/char_counter/code_view/draggable/entities/font_family/font_size/forms/fullscreen/help/image/inline_class/inline_style/line_breaker/line_height/link/lists/paragraph_format/paragraph_style/print/quick_insert/quote/save/special_characters/table/url/video/word_paste）+ zh_cn 语言包 + pkgd/editor CSS；自定义 `VIDEO_PROVIDERS` 泛匹配支持上传视频；默认 `imageAllowedTypes:['jpeg','jpg','png','gif']`、`imageDefaultAlign:'left'`、`imageEditButtons`（imageReplace/imageAlign/imageRemove/.../imageSize）、`key: env.richTextToken || undefined`、`attribution:false`；`imageUploadURL`/`videoUploadURL` 来自解析后的 receiver/videoReceiver URL，`imageUploadParams`/`videoUploadParams` = `{from:'rich-text', ...data}`；`options` 覆盖默认，`placeholderText` 用翻译后的 placeholder；`language: zh_cn`（zh-CN）否则默认英文；`buttons` 覆盖 `toolbarButtons`；`events.initialized` 设置初始内容、disabled 时 `editor.edit.off()`，`contentChanged` 比对派发 change，`focus/blur` 维护 focused。
5. **上传**：`uploadFile(blob, filename, mediaType)`：
   - 选择 API：mediaType `file` → `fileReceiver || receiver`；`media` → `videoReceiver`（默认 `/api/upload/video`）；`image` → `receiver`（默认 `/api/upload/image`）；未显式配置按 Amis defaultProps 取默认；`receiver:''` 或 API 对象空 URL → FileReader `readAsDataURL` 返回 base64 link + meta。
   - 有 URL：构造 `{...api, method:'post', dataType: base.dataType || 'form-data', data: {...base.data, [fileField]: File}}`，经 core `requestApi`（`env.fetcher`，reason `action`）发送；URL/data 表达式由 normalizeApi/dataMapping 解析；`File` 包一层保留 filename/type；响应读取 `link/url/value`（含嵌套 `data.*`），失败抛 `payload.msg` 或本地化 `InputRichText.runtime.uploadFailed`；返回 meta `{alt,text,title,...响应字段,type,size}`。
   - 不在组件内直接 fetch。
6. **静态/只读/禁用**：`formItemStatic` 为真且无 `staticSchema` 时进入自定义静态态：以 `sanitizeRichHtml` 过滤后 `v-html` 渲染（移除 script/style/iframe/object/embed/link/meta/base/form、`on*` 属性、`srcdoc`、`javascript:` URL）；有 `staticSchema` 时沿用 FormItem 静态管道。`disabled` 或 `readOnly` → 编辑器禁用且 wrapper 带 `is-disabled`（`is-readonly`）；不再写入 form 值。
7. **包边界**：SFC 无 `<style>`、无直接 fetch；`tinymce`/`froala-editor` 为 `packages/vamis` 依赖；CSS 在 vendor 动态模块中以 `import '...css'` 由 Vite 拆成独立 chunk；`className`/`style` 仍走 SchemaRenderer 外层；`themeCss`/`wrapperCustomStyle` 未接（styles=[]）。

## 2. 复杂度

- 等级：**XL 特重**（Amis `InputRichText.tsx` 464 行 + Tinymce/RichText UI 组件 + tinymce/froala 依赖；Vamis `InputRichText.vue` 455 行 + `rich-text-editor.ts` 137 + `rich-text-tinymce.ts` 198 + `rich-text-tinymce-zh.ts` 176 + `rich-text-froala.ts` 170 + `rich-text-html.ts` 45）。
- 依赖：`tinymce@6.8.6`、`froala-editor@3.1.1`（`packages/vamis`，与 Amis 6.13 lock 同版本）、`@maxid-open/vamis-ui`（VamisSpinnerMark）、core `requestApi/normalizeApi/dataMapping/formItemStatic/runOnEvent` 等；样式在 `packages/vamis-ui/src/styles.css`。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `value` | 富文本字符串值/文档初始值 | 已接 |
| `vendor` | `'tinymce' \| 'froala'`（缺省按 env token） | 已接 |
| `receiver` | 图片上传 API（字符串或 API 对象，默认 `/api/upload/image`；空串 base64） | 已接 |
| `videoReceiver` | 视频/媒体上传 API（默认 `/api/upload/video`） | 已接 |
| `fileReceiver` | 文件上传 API（Amis 源码支持，缺省回退 receiver） | 已接 |
| `fileField` | 上传文件字段名（默认 `file`） | 已接 |
| `borderMode` | `'full' \| 'half' \| 'none'` 外框边框模式 | 已接 |
| `options` | TinyMCE/Froala 配置对象 JSON（整体透传，变更重建） | 已接 |
| `buttons` | Froala toolbarButtons 数组 JSON | 已接 |
| `readOnly` | 只读禁用编辑器且不写值 | 已接 |
| `placeholder`（FormItem） | 翻译占位（默认 `placeholder.enter`）；Froala `placeholderText` | 已接 |
| `change` 事件 | 编辑器内容变化派发 `{value}`；preventDefault 阻断写值 | 已接 |
| 宿主鼠标事件 | click/mouseenter/mouseleave 由 `.vamis-node` 派发 | SchemaRenderer |
| 静态展示 | 过滤 HTML `v-html`（无 staticSchema 时） | 已接 |
| `saveAsUbb` | Amis 文档列出但源码未消费 | 不声明（NON_PROPERTY 原值透传） |
| `themeCss` / `wrapperCustomStyle` | 无 CustomStyle 区域 | 未接（styles=[]） |
| `className` / `style` | 外层 `.vamis-node` | SchemaRenderer |

契约：`INPUT_RICH_TEXT_PROPERTIES` **46** 项（FormItem 36 + `value`/`vendor`/`receiver`/`videoReceiver`/`fileReceiver`/`fileField`/`borderMode`/`options`/`buttons`/`readOnly`；auto 32 / custom 14）；事件 **4**（change + 3 宿主鼠标，change dataSchema value 无 nativeEvent）；styles 0；locale **91** 键/语言（zh/en 对齐）; 编辑器面板分组 basic(placeholder/FormItem basics)、content(value/readOnly)、editor(vendor/borderMode/fileField/options JSON/buttons JSON)、upload(receiver/videoReceiver/fileReceiver api-config-control)、state、validation；`saveAsUbb` 与 `options.*` 入 NON_PROPERTY。

## 4. 架构

- [`form/InputRichText.vue`](../../../../packages/vamis/src/renderers/form/InputRichText.vue)：value/name/formItem static、vendor/placeholder/options/upload API 解析、上传（requestApi/base64）、change 派发与 preventDefault、动态创建/销毁/重建编辑器、locale 切换重建、错误/加载态、静态过滤 HTML。
- [`form/rich-text-editor.ts`](../../../../packages/vamis/src/renderers/form/rich-text-editor.ts)：vendor 类型、默认 buttons/plugins/toolbar/menu/content_style、`createRichTextEditor` 按 vendor 动态 import 分模块。
- [`form/rich-text-tinymce.ts`](../../../../packages/vamis/src/renderers/form/rich-text-tinymce.ts) + [`rich-text-tinymce-zh.ts`](../../../../packages/vamis/src/renderers/form/rich-text-tinymce-zh.ts)：TinyMCE 24 插件/icons/theme/model/help keynav + oxide skin CSS 静态引入（仅动态 chunk），配置/上传回调/初始化/销毁；内置常用中文词典。
- [`form/rich-text-froala.ts`](../../../../packages/vamis/src/renderers/form/rich-text-froala.ts)：Froala 核心/30 插件/zh_cn 语言包/CSS 动态 chunk，动态 VIDEO_PROVIDERS，config/events/init/销毁。
- [`form/rich-text-html.ts`](../../../../packages/vamis/src/renderers/form/rich-text-html.ts)：`sanitizeRichHtml` 静态展示 XSS 过滤。
- [`form/InputRichText.meta.ts`](../../../../packages/vamis/src/renderers/form/InputRichText.meta.ts) / [`InputRichText.locale.ts`](../../../../packages/vamis/src/renderers/form/InputRichText.locale.ts)：46 属性/4 事件/NON_PROPERTY/双语文案（property/vendor/border options/event/runtime loadFailed/uploadFailed）。
- [`ui/styles.css`](../../../../packages/vamis-ui/src/styles.css)：`.vamis-rich-text-control*` 外框规则（min-height 200、1px input、radius 0、focus/half/none/disabled、TinyMCE 去边框、Froala wrapper 高度、静态块、loading/error、`.fr-popup` z-index）。
- [`panel-metadata.ts`](../../../../packages/vamis-editor/src/panel-metadata.ts)：`buildInputRichTextPanel` 新分组/字段。
- `packages/vamis-sdk/embed-case.html`：FormItem `data-name` 定位 + input-rich-text 值读取（formData/schemaValue）。
- `playground/src/tinymce-example-plugin.ts` + `SchemaPreview.vue`/`PreviewFrame.vue`/`PlaygroundView.vue`：文档 host `env.loadTinymcePlugin` 注册 `example` 插件（对齐 Amis Play.jsx）。
- `packages/vamis/src/vite-env.d.ts` + `rich-text-env.d.ts`：froala module 声明 + `RendererEnv` 增补 `richTextToken?`/`loadTinymcePlugin?`。

### 数据流

```text
schema(name/value/options/receiver/vendor...) + data
  ├─ fieldApi.getValue(name) / schema.value → displayValue
  ├─ watch configKey(vendor/locale/placeholder/disabled/fileField/options/buttons/token) → destroy + createRichTextEditor
  │    ├─ vendor tinymce → rich-text-tinymce (plugins/skin CSS/zh_CN) → tinymce.init(config)
  │    │    ├─ images_upload_handler → uploadFile(blob, filename, 'image')
  │    │    └─ file_picker_callback → file input → uploadFile(file, name, meta.filetype)
  │    └─ vendor froala → rich-text-froala (plugins/CSS/zh_cn) → new FroalaEditor(textarea, config)
  ├─ editor change → handleEditorChange(value): runOnEvent('change',{value}) → !prevented && fieldApi.setValue(name,value,'input')
  ├─ uploadFile: chosen api (file/media/image fallback) → blank url? FileReader dataURL : requestApi(form-data {[fileField]:File,...})
  ├─ displayValue change → handle.setContent(value)
  └─ static → sanitizeRichHtml(value) → v-html
```

## 5. 样式 / 盒模型

- 外框 `.vamis-rich-text-control`：`position:relative; width:100%; min-height:200px; border:1px solid var(--input); border-radius:var(--borders-radius-1)`，透明底（同 Amis）；`:focus-within` 不改造，由 `.is-focused` 将边框设为 `var(--control-focus-border)`；`.is-disabled` 仅类标记（编辑器 readonly），不额外改底（同 Amis）。
- 边框模式：`--border-half` 透明上/左/右，`--border-none` 全透明（同 Amis input-border）。
- TinyMCE：`.vamis-rich-text-control .tox-tinymce { border: 0; width: 100% }` 压过 oxide skin 2px #eee 边框（高度 163 对齐 Amis；选项 height 200 时 200）；菜单栏/工具栏/状态栏高度与 Amis 计算值一致（header 88、sidebar-wrap 50、status 25）。
- Froala：`.fr-toolbar.fr-top` 去阴影/边框；`.fr-box.fr-basic.fr-top:not(.fr-fullscreen) .fr-wrapper` min-height 150 / max-height 400 / 去边框阴影滚动；`.fr-box.fr-basic .fr-element` min-height 150；`fr-sticky-dummy` 绝对；`.fr-popup` z-index 2000。
- 加载遮罩 `.vamis-rich-text__loading` 绝对铺满居中 32px spinner；错误 `.vamis-rich-text__error` padding 16、base 字号、`var(--destructive)`；静态块 `.vamis-rich-text-control__static` padding 8 12、base 字号/行高。
- 移动 375：Vamis 文档 iframe 中外框 223.9×204（TinyMCE 222×202；选项例 311×202；Froala 223.9×384.6 因工具栏换行）无横向溢出（scrollW=375）；深色外框 border rgb(70,83,106) 来自全局 `--input`，编辑器内部保持浅色（同 Amis），外框透明底与 Amis 一致。

## 6. 当前状态与差异

- **已验证**（`.gstack/input-rich-text-completion-verify-2026-12-29/report.json`）：
  - 桌面 Vamis 浅色 6 个文档示例全部渲染，0 pageerror / 0 console error；外框 200（默认/图片上传/base64）或 202（自定义 options height 200/plugin debug）或 Froala 240.6，宽度 736（Amis SDK 注入 746，仅宿主宽度差）；TinyMCE 高 163 / options 200、Froala 238.6 与 Amis 一致；深色 6 例 0 error/0 console error；Amis 注入 6 例 0 error/0 console error。
  - 交互：basic 输入 `hello vamis` 提交 POST `{"rich":"<p>hello vamis</p>"}`；图片上传示例调用真实 `images_upload_handler` 返回 `/vamis/static/logo_c812f54.png`；options 示例 menubar 0、tox 高 200、toolbar 仅自定义按钮；base64 示例返回 `data:image/png;base64,...`；plugin 示例 `My button` 打开 Example plugin 弹窗输入 `demo` 保存后编辑器内容 `Title: demo`（0 404）；Froala 示例输入 `froala work` 提交 POST `{"rich":"<p>froala work</p>"}`。
  - 375 移动：Vamis 6 例全部渲染、`scrollW=375` 无横向溢出（TinyMCE 外框 223.9/311、Froala 223.9×384.6 内部换行不撑破）；Amis 移动文档 iframe 1 例外框 239.8×204。
  - 自动化：新增 SDK `input-rich-text-ui.test.ts` 5 条（默认/环境 token/强制 vendor、change/预防/外部同步、配置重建/border/readOnly/静态 HTML 过滤、上传 API/映射/回退/base64/错误、加载失败/卸载销毁）；更新 `b-editor-runtime-contract.test.ts` / `b-editor-runtime-i18n.test.ts`（mock editor 验证 change 事件、focus/blur 不派发、占位翻译与 loadFailed 宿主覆盖/根 translate）；编辑器 B-Editor 6 文件 14 条通过（contracts 46 属性/4 事件、writeback 全字段、pure locales、roundtrip 46 属性）。
  - `pnpm typecheck` 0；i18n guard 0；contract plan/check 通过（属性/样式/事件 4882/54/672，待核 0）；SDK compare `--page input-rich-text` 桌面 **6/6**、移动 **6/6**；`pnpm sdk:build` 通过（rich-text-tinymce 2.23MB / rich-text-froala 720KB 动态 chunk）。
- **可数差异**：① Amis 文档页只注入首个 playground，Vamis 文档渲染全部 6 例；② Vamis TinyMCE 中文词典更全（状态栏「按 ⌥0 获取帮助」vs Amis 英文残留、Paragraph 译「正文」vs Amis「段落」）；③ TinyMCE skin / Froala CSS 拆为动态 chunk（Amis 全局 SCSS），首屏不加载；④ 深色外框 border 色跟随 Vamis 全局 `--input`（rgb(70,83,106)）vs Amis `rgb(92,96,102)`；⑤ Froala 去水印依赖 `env.richTextToken` 合法 key（沿用 Froala 许可，`attribution:false`）；⑥ `saveAsUbb` 文档字段未实现（Amis 6.13 源码同样未消费，NON_PROPERTY）；⑦ `themeCss`/`wrapperCustomStyle` 未接（styles=[]）；⑧ `options` 内函数/自定义插件仍需宿主 `loadTinymcePlugin`/`options` 提供；⑨ Froala 上传参数固定 `from:'rich-text'`（同 Amis），TinyMCE 上传不附加 `from`；⑩ Amis `editorClass` 未在契约中暴露（Vamis config 未接 editorClass 选项）；⑪ 非 standards mode 文档显示加载失败而非控制台异常；⑫ 加载失败/上传失败字符串走双语 runtime 词包，Amis 部分为英文/硬编码。
- 对照：TODO **80%**；规格见 [完成验证规格](../../../superpowers/specs/2026-12-29-input-rich-text-completion-verify.md)；证据 `.gstack/input-rich-text-completion-verify-2026-12-29/`。

## 7. 验收

- 真实 TinyMCE/Froala 渲染、options/buttons/vendor、change + preventDefault、上传（receiver API form-data/映射/回退/base64/错误）、静态过滤、borderMode/readOnly、locale 重建与加载失败、桌面 6 示例双站、深色、375 移动、compare 桌面/移动 6/6。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（InputRichText.tsx + Tinymce/RichText.tsx + 6 文档示例）
- [x] Vamis InputRichText / 4 个 vendor 模块 / styles / 编辑器面板 / playground plugin hook 已定位
- [x] 复杂度、依赖、集成面已盘点（tinymce 6.8.6 / froala-editor 3.1.1）
- [x] schema 属性 / 默认值逐项核对（37→46，+vendor/receiver/videoReceiver/fileReceiver/fileField/borderMode/options/buttons/readOnly）
- [x] 事件 / 动作逐项核对（change + 3 宿主鼠标；saveAsUbb 非属性）
- [x] 边界用例逐项核对（空/外部值/disabled/readOnly/static XSS/上传 receiver/回退/base64/失败/vendor/token）
- [x] 组件页活示例运行、无 console error（浅/深/375，6 示例 + Amis 注入 6 例）
- [x] `pnpm test`（新增 SDK 5 条 + 相关 SDK 6 条 + 编辑器 14 条通过；全量见验证规格）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-rich-text` 桌面 6/6
- [x] `pnpm compare --page input-rich-text --mobile` 移动 6/6
- [x] 深色 / 375px 窄屏核对

## 8. 后续

- 可选：`themeCss`/`wrapperCustomStyle` 管道、`editorClass`、Chunk 按插件再拆分/懒加载、Froala 商业功能与 token 文档、TinyMCE 语言包更完整、上传进度/失败提示 UI 细化。

---

返回 [组件设计索引](../README.md)

> 2026-12-29 收口 25%→80%：按需动态接入 TinyMCE 6.8.6 / Froala 3.1.1（vendor/options/buttons/上传/receiver/base64/plugin hook/change 事件/borderMode/readOnly/静态过滤/加载失败双语），文档 6 示例、深色与 375 移动双站核对，compare 桌面/移动 6/6；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-rich-text-completion-verify.md)。
