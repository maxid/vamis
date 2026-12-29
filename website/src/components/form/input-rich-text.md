---
title: InputRichText 富文本
outline: deep
---

# InputRichText 富文本

::: warning 实现进度 80% · 进行中
按需动态接入 `tinymce@6.8.6` / `froala-editor@3.1.1`（独立 JS/CSS chunk）：`vendor` 支持 `tinymce`（默认）/`froala`（存在 `env.richTextToken` 时默认），`options`/`buttons` JSON 透传；`receiver`/`videoReceiver`/`fileReceiver` 经 `env.fetcher` form-data 上传（支持 URL 表达式与 data 字段映射）、`fileField` 字段名、`receiver: ''` 自动 base64、`env.loadTinymcePlugin` 扩展插件；`change` 事件（`value` payload，可 `preventDefault` 阻止写值）、`borderMode` 三档、`readOnly`/禁用、静态 HTML 安全过滤展示、加载遮罩与本地化加载失败；桌面 6 示例双站、深色、375 移动与 SDK compare 桌面/移动 6/6 已核。
:::

`input-rich-text` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

目前富文本编辑器基于两个库：[froala](https://froala.com/) 和 [tinymce](https://github.com/tinymce/tinymce)，默认使用 tinymce。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-rich-text",
      "name": "rich",
      "label": "Rich Text"
    }
  ]
}
```

## 图片上传

通过设置 `receiver` 来支持文件上传，如果是 tinymce，它会将图片放在 `file` 字段中

>可以通过 fileField 字段修改

它的返回值类似如下：

```json
{
  "link": "https://xxx.png"
}
```

也可以是

```json
{
  "status": 0,
  "data": {
    "link": "https://xxx.png"
  }
}
```

下面是个示例，但不会真正上传，每次都返回同一张图片

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "type": "input-rich-text",
      "receiver": "/api/mock2/sample/mirror?json={%22link%22:%22/vamis/static/logo_c812f54.png%22}",
      "name": "rich",
      "label": "Rich Text"
    }
  ]
}
```

## tinymce 自定义配置

可以设置 options 属性来自定义编辑器的展现，详细配置项请参考[官方文档](https://www.tiny.cloud/docs/tinymce/6/basic-setup/)。

>升级到了 tinymce 6，导致 plugins 的写法有变化

注意在下面的编辑器里修改 JSON 配置后不会实时生效。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-rich-text",
      "name": "rich",
      "options": {
        "menubar": false,
        "height": 200,
        "plugins": [
          "advlist",
          "autolink",
          "link",
          "image",
          "lists",
          "charmap",
          "preview",
          "anchor",
          "pagebreak",
          "searchreplace",
          "wordcount",
          "visualblocks",
          "visualchars",
          "code",
          "fullscreen",
          "insertdatetime",
          "media",
          "nonbreaking",
          "table",
          "emoticons",
          "template",
          "help"
        ],
        "toolbar": "undo redo | formatselect | bold italic backcolor  | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | removeformat | help"
      }
    }
  ]
}
```

## 关于 tinymce 粘贴 word 的问题

因为 Vamis 中使用的是开源版本 tinymce，没有商业版本功能，导致比如从 Word 中粘贴表格会看不到边框，解决方法是自己

```json
{
  "type": "input-rich-text",
  "name": "rich",
  "options": {
    "content_css": "/xxx.css"
  }
}
```

比如下面的示例

```css
.mce-item-table th {
  font-weight: bold;
}
.mce-item-table th,
.mce-item-table td {
  padding: 6px 13px;
  border: 1px solid #ddd;
}
.mce-item-table tr {
  border-top: 1px solid #ccc;
}
```

但最终页面渲染的时候，这个 class 没有了，得改成 table

```css
table th {
  font-weight: bold;
}
table th,
table td {
  padding: 6px 13px;
  border: 1px solid #ddd;
}
table tr {
  border-top: 1px solid #ccc;
}
```

## 图片保存为 base64

当使用 tinymce 编辑器的时候，如果配置文件接收器为空，当选择图片的时候，会自动转成 base64 格式存储

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-rich-text",
      "name": "rich",
      "label": "Rich Text",
      "receiver": ""
    }
  ]
}
```

## 扩充 tinymce 插件

需要在调用 Vamis 的时候，通过 `env.loadTinymcePlugin` 来加载自定义插件，可以参考 `examples/components/SchemaRender.jsx` 文件中的示例。

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "debug": true,
    "body": [
      {
        "type": "input-rich-text",
        "name": "rich",
        "label": "Rich Text",
        "options": {
          "menubar": false,
          "height": 200,
          "plugins": [
            "example"
          ],
          "toolbar": "undo redo | example"
        }
      }
    ]
  }
}
```

## 使用 froala 编辑器

只需要加一行 `"vendor": "froala"` 配置就行，froala 是付费产品，需要设置 [richTextToken](../../start/getting-started#richtexttoken-string) 才能去掉水印。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-rich-text",
      "vendor": "froala",
      "name": "rich",
      "label": "Rich Text"
    }
  ]
}
```

### froala buttons 配置项

froala 可以通过设置 buttons 参数来控制显示哪些按钮，默认是这些：

```json
[
  "undo",
  "redo",
  "paragraphFormat",
  "textColor",
  "backgroundColor",
  "bold",
  "underline",
  "strikeThrough",
  "formatOL",
  "formatUL",
  "align",
  "quote",
  "insertLink",
  "insertImage",
  "insertEmotion",
  "insertTable",
  "html"
]
```

## 属性表

当做选择器表单项使用时，除了支持 [普通表单项属性表](./formitem#属性表) 中的配置以外，还支持下面一些配置

| 属性名        | 类型                           | 默认值 | 说明                                                                                                                                                    |
| ------------- | ------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| vendor        | `'tinymce' \| 'froala'`        | 自动（`env.richTextToken` 存在为 froala，否则 tinymce） | 编辑器类型 |
| saveAsUbb     | `boolean`                      |        | Amis 6.13 文档列出但运行时源码未消费（Vamis 原值透传，不进入属性契约）                                                                                 |
| receiver      | [API](/types/api)              | `/api/upload/image` | 默认的图片保存 API（TinyMCE 图片 / Froala 图片；置空串 `""` 时转 base64） |
| videoReceiver | [API](/types/api)              | `/api/upload/video` | 默认的视频保存 API（TinyMCE 媒体 / Froala 视频；仅 froala 内建视频上传使用 videoUploadURL） |
| fileReceiver  | [API](/types/api)              | 回退 `receiver` | 文件上传 API（Amis 源码支持，文档表未列；未配置时回退图片 receiver） |
| fileField     | string                         | `file` | 上传文件时的字段名（TinyMCE 图片/媒体/文件上传与 `fileReceiver` 共用）                                                                                 |
| borderMode    | `'full' \| 'half' \| 'none'`   |        | 外边框模式（对齐 Amis RichTextControl border 类） |
| readOnly      | `boolean`                      | false  | 只读：编辑器禁用且不写值 |
| size          | `string`                       |        | 框的大小，可设置为 `md` 或者 `lg`                                                                                                                       |
| options       | `object`                       |        | 需要参考 [tinymce](https://www.tiny.cloud/docs/configure/integration-and-setup/) 或 [froala](https://www.froala.com/wysiwyg-editor/docs/options) 的文档（JSON 编辑，变更后重建编辑器） |
| buttons       | `Array<string>`                |        | froala 专用，配置显示的按钮；tinymce 可以通过 options 设置 [toolbar](https://www.tiny.cloud/docs/demo/custom-toolbar-button/) 字符串 |
| loadingConfig | `object`                       |        | 复用 FormItem/Spinner 配置（Vamis 加载遮罩由组件内 SpinnerMark 呈现） |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。
> | 事件名称 | 事件参数 | 说明 |
> | -------- | ------------------------------------- | ------------------------------------------- |
> | change | `[value]: string` 富文本组件的值 | 富文本值改变时触发（TinyMCE/Froala 内容变化，无 `nativeEvent`；`preventDefault()` 可阻止写回表单值） |
>
> 宿主通用鼠标事件 `click` / `mouseenter` / `mouseleave` 按既有机制由外层 `.vamis-node` 派发（带 `context.nativeEvent`）。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：真实接入 `tinymce@6.8.6` 与 `froala-editor@3.1.1`（与 Amis 同源依赖；按需动态 chunk，首屏不加载编辑器代码）；TinyMCE 预装 Amis 默认 24 个插件与默认工具栏/菜单，中文界面用内置常用词典（状态栏/部分菜单文案较 Amis 内置词典更完整，如「按 ⌥0 获取帮助」）；Froala 使用中文语言包与默认 buttons；两者均支持 `options` / `buttons` 覆盖、图片/媒体/文件上传（`env.fetcher` form-data，支持 receiver API 对象/URL 表达式与 data 字段映射）、`receiver: ''` base64、`change` 事件与 `preventDefault` 阻断写值、只读/禁用、静态 HTML 过滤展示、`borderMode` 三档与 loading/加载失败本地化。
- 差异：① Amis 文档页仅渲染首个 playground，Vamis 文档渲染全部 6 个活示例；② Vamis 将 TinyMCE oxide skin 与 Froala CSS 打进各自动态 chunk（Amis 在全局 SCSS `_thirds` 引入），编辑器外框 `min-height:200px`/边框 1px #e8e9eb/圆角 0 对齐；矮内容时 TinyMCE 高度 163、Froala 238.6 对齐，深色下编辑器内部仍为浅色皮肤（同 Amis）；③ `env.richTextToken` 决定默认 vendor，Froala 传入 `key`/`attribution:false`（去水印仍需有效 token，遵循 Froala 许可）；④ `env.loadTinymcePlugin` 在 TinyMCE 初始化前调用（Playground 文档已注册 `example` 插件示例）；⑤ `saveAsUbb` 属 Amis 文档遗留字段，Amis 6.13 源码未消费，Vamis 留在 NON_PROPERTY 原值透传；⑥ `themeCss`/`wrapperCustomStyle` 未接（`styles: []`）；⑦ TinyMCE 在非 standards mode 文档下显示本地化加载失败而非控制台抛错；⑧ 上传失败/加载失败使用 `InputRichText.runtime.uploadFailed` / `loadFailed` 双语（宿主 `registerLocale`/`VamisRoot translate` 可覆盖）；⑨ document 之外的普通 `textarea` 回退不再提供，依赖编辑器模块按需加载。

- 验证规格：[2026-12-29 InputRichText 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-input-rich-text-completion-verify.md)；证据 `.gstack/input-rich-text-completion-verify-2026-12-29/`。
