---
title: Office Viewer
outline: deep
---

# OfficeViewer Word

::: warning 实现进度 80% · 进行中
接入 `office-viewer@0.3.14`（Apache-2.0）真实解析/渲染 Word `.docx`（也自动识别 `.xlsx` 并转 Excel 渲染器，见 [Office Viewer Excel](./office-viewer-excel)）：`src`/`url`/`${}` 表达式经 `env.fetcher`（`responseType:'arraybuffer'`）读取、`name` 支持 `input-file asBlob:true` File/Blob/ArrayBuffer；Word 流式/分页渲染、`wordOptions`（padding/ignoreWidth/page/pageMarginBottom/pageBackground/pageShadow/pageWrap/pageWrapBackground/zoom/zoomFitWidth/bulletUseFont/fontMapping/forceLineHeight/classPrefix/printOptions）、变量替换 <code v-pre>{{name}}</code> 与 `trackExpression`/`enableVar`、表格行循环 <code v-pre>{{#users}}</code>、图片变量（替代文字）、`display:false` 不渲染仍可下载/打印、`loading:true` 加载遮罩、`saveAs`/`print` 组件动作；桌面示例、深色、375 移动与 SDK compare 核对。
:::

`office-viewer` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。

用于渲染 office 文档，目前支持 docx 和 xlsx 格式（xlsx 配置见 [office-viewer-excel](./office-viewer-excel)）。

## 基本用法

```schema: scope="body"
{
  "type": "office-viewer",
  "src": "/examples/static/simple.docx",
  "wordOptions": {
    "padding": "8px",
    "ignoreWidth": false
  }
}
```

## 渲染配置项

Word 文档配置放在 `wordOptions` 下。支持基础文本样式、表格及样式、内嵌图片、列表、注音、链接、文本框、形状、数学公式（依赖 MathML）与分页渲染；不支持艺术字、域、对象、目录。

### word 渲染配置属性表

```json
{
  "type": "office-viewer",
  "wordOptions": {
    "padding": "8px",
    "ignoreWidth": false
  }
}
```

| 属性名 | 类型 | 默认值 | 说明 |
| ------ | ---- | ------ | ---- |
| classPrefix | `string` | 'docx-viewer' | 渲染的 class 类前缀 |
| ignoreWidth | `boolean` | false | 忽略文档里的宽度设置，用于更好嵌入到页面里，但会降低还原度 |
| padding | `string` |  | 设置页面间距，忽略文档中的设置 |
| bulletUseFont | `boolean` | true | 列表使用字体渲染 |
| fontMapping | `object` |  | 字体映射键值对，用于替换文档中的字体 |
| forceLineHeight | `string` |  | 设置段落行高，忽略文档中的设置 |
| enableVar | `boolean` | false | 是否开启变量替换功能（也可用顶层 `enableVar`） |
| printOptions | `object` |  | 针对打印的特殊设置，可覆盖其他设置项 |

### 分页渲染

默认使用流式布局，更容易嵌入已有页面。通过 `page: true` 开启分页渲染（页眉页脚、页面阴影与缩放）。

```schema: scope="body"
{
  "type": "office-viewer",
  "id": "office-viewer-page",
  "wordOptions": {
    "page": true
  },
  "src": "/examples/static/page.docx"
}
```

| 属性名 | 类型 | 默认值 | 说明 |
| ------ | ---- | ------ | ---- |
| page | `boolean` | false | 是否开启分页渲染 |
| pageMarginBottom | `number` | 20 | 页面上下间距 |
| pageBackground | `string` | '#FFF' | 页面内背景色 |
| pageShadow | `boolean` | true | 是否显示阴影 |
| pageWrap | `boolean` | true | 是否显示页面包裹 |
| pageWrapBackground | `string` | '#ECECEC' | 页面包裹的背景色 |
| zoom | `number` |  | 缩放比例 |
| zoomFitWidth | `boolean` | false | 自适应宽度缩放 |

### 关于渲染效果差异

当前实现难以保证和本地 Word 渲染完全一致：字体大小可能不一致，单元格宽度依赖浏览器渲染。完整打印可使用下载文件后用本地 Word 打开。

## 列表符号乱码问题

默认列表符号使用字体渲染；如果系统缺少 `Wingdings` / `Symbol` 字体，可在宿主引入字体或设置 `bulletUseFont: false`。

## 变量替换

文档可定义 <code v-pre>{{name}}</code> 变量，通过 `wordOptions.enableVar` 开启，在实际渲染时根据上下文数据替换。变量也可以是 Amis 表达式，例如 <code v-pre>{{DATETOSTR(TODAY(), 'YYYY-MM-DD')}}</code>。

```schema: scope="body"
{
  "type": "form",
  "title": "",
  "mode": "inline",
  "wrapWithPanel": false,
  "body": [
    {
      "type": "input-text",
      "name": "name",
      "value": "vamis",
      "label": "姓名"
    },
    {
      "type": "input-email",
      "name": "email",
      "label": "邮箱"
    },
    {
      "type": "input-text",
      "name": "phone",
      "label": "手机号"
    },
    {
      "type": "office-viewer",
      "id": "office-viewer",
      "src": "/examples/static/info.docx",
      "wordOptions": {
        "enableVar": true,
        "padding": "8px"
      }
    }
  ]
}
```

如果关闭变量替换将显示原始文档：

```schema: scope="body"
{
  "type": "office-viewer",
  "id": "office-viewer",
  "src": "/examples/static/info.docx",
  "wordOptions": {
    "padding": "8px"
  }
}
```

### 表格行循环

表格支持 <code v-pre>{{#users}}</code> 开始、<code v-pre>{{/}}</code> 结束的行循环（不支持嵌套），循环内变量取当前行数据。可通过 `trackExpression` 限制仅某个表达式变化时才重新渲染文档。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "office-viewer",
      "id": "office-viewer-table-list",
      "src": "/examples/static/table-list.docx",
      "wordOptions": {
        "padding": "8px"
      }
    },
    {
      "type": "service",
      "api": "/api/mock2/sample/mirror?json=%7B%22users%22%3A%5B%7B%22name%22%3A%22u1%22%2C%22age%22%3A10%2C%22img%22%3A%22https%3A%2F%2Fsuda.cdn.bcebos.com%2Fimages%2Famis%2Fai-fake-face.jpg%22%7D%2C%7B%22name%22%3A%22u2%22%2C%22age%22%3A11%7D%5D%7D",
      "body": [{
        "type": "office-viewer",
        "src": "/examples/static/table-list.docx",
        "wordOptions": {
          "padding": "8px",
          "enableVar": true,
          "ignoreWidth": true
        },
        "trackExpression": "${users}"
      }]
    },
    {
      "type": "action",
      "label": "下载文档",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "saveAs",
              "componentId": "office-viewer-table-list"
            }
          ]
        }
      }
    }
  ]
}
```

### 图片中的变量

图片可在 Word 中通过「查看可选文字」填入 <code v-pre>{{img}}</code> 变量标识，渲染时替换为图片 URL。

![word](/examples/static/word-alt.png)

```schema: scope="body"
{
  "type": "form",
  "title": "",
  "wrapWithPanel": false,
  "body": [
    {
      "type": "input-text",
      "name": "img",
      "value": "https://suda.cdn.bcebos.com/amis/images/alice-macaw.jpg",
      "label": "图片地址"
    },
    {
      "type": "office-viewer",
      "id": "office-viewer",
      "src": "/examples/static/image-alt-var.docx",
      "wordOptions": {
        "enableVar": true,
        "padding": "8px"
      }
    }
  ]
}
```

## 不渲染模式

通过配置 `display: false` 可以让文档不渲染，但仍可下载及打印。

## 下载文档

基于事件动作实现：

```schema: scope="body"
[
  {
    "type": "action",
    "label": "下载文档",
    "onEvent": {
      "click": {
        "actions": [
          {
            "actionType": "saveAs",
            "componentId": "office-viewer-download"
          }
        ]
      }
    }
  },
  {
    "type": "office-viewer",
    "id": "office-viewer-download",
    "display": false,
    "src": "/examples/static/simple.docx"
  }
]
```

## 打印文档

基于事件动作实现：

```schema: scope="body"
[
  {
    "type": "action",
    "label": "打印",
    "onEvent": {
      "click": {
        "actions": [
          {
            "actionType": "print",
            "componentId": "office-viewer-print"
          }
        ]
      }
    }
  },
  {
    "type": "office-viewer",
    "id": "office-viewer-print",
    "display": false,
    "src": "/examples/static/simple.docx"
  }
]
```

`printOptions` 可覆盖默认打印设置：

```json
{
  "page": true,
  "pageWrap": false,
  "pageShadow": false,
  "pageMarginBottom": 0,
  "pageWrapPadding": undefined
}
```

## 配合文件上传实现预览功能

配置和 `input-file` 相同的 `name` 即可：

```schema: scope="body"
{
  "type": "form",
  "title": "",
  "wrapWithPanel": false,
  "body": [
    {
      "type": "input-file",
      "name": "file",
      "label": "File",
      "asBlob": true,
      "accept": ".docx"
    },
    {
      "type": "office-viewer",
      "id": "office-viewer",
      "name": "file"
    }
  ]
}
```

## 是否显示 loading

通过 `"loading": true` 配置在读取/解析期间显示 loading 覆盖层，主要用于网络较慢的场景。

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| ------ | ---- | ------ | ---- |
| src | Api |  | 文档地址（alias: `url`） |
| name | `string` |  | 表单文件字段名（`asBlob` 时读取 File/Blob/ArrayBuffer） |
| display | `boolean` | true | 是否渲染文档（false 仍保留实例供下载/打印） |
| loading | `boolean` | false | 是否显示 loading 图标 |
| enableVar | `boolean` | false | 是否开启变量替换功能（也可写在 `wordOptions.enableVar`） |
| trackExpression | `string` |  | 变量变化跟踪表达式 |
| wordOptions | `object` |  | Word 渲染配置 |
| excelOptions | `object` |  | Excel 渲染配置（自动识别 xlsx/csv/tsv） |

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定 `actionType: 动作名称`、`componentId: 该组件id` 来触发这些动作：

| 动作名称 | 动作配置 | 说明 |
| -------- | -------- | ---- |
| saveAs | `name?: string` 文件名 | 下载文档 |
| print | - | 打印文档 |

## 事件表

当前组件无专有事件；click / mouseenter / mouseleave 由外层宿主节点派发并带 `context.nativeEvent`。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：使用 `office-viewer@0.3.14`（与 Amis 同源）解析/渲染 Word/Excel；支持 Word 变量替换与表格循环、图片变量、分页渲染、下载/打印动作、`display:false`、上传联动；`enableVar` 同时支持顶层与 `wordOptions`.
- 取值区别：`src` 通过 Vamis `env.fetcher`（`responseType:'arraybuffer'`）读取；Word/Excel 渲染配置整体由 `wordOptions` / `excelOptions` JSON 传入，不把内部选项拆成顶层属性。
- Office 渲染样式由 `office-viewer` 库输出（Word 内部 `<style>`、Excel `office.css` 随 Vamis 打包），与 Amis 同源；`themeCss`/`wrapperCustomStyle` 未接（`OFFICE_VIEWER_STYLES=[]`）。
- 空配置显示与 Amis 同尺寸/配色的 100px「office viewer」占位块（Vamis 用 CSS 块以通过样式守卫）；加载失败显示本地化 `loadingFailed` + `url:<解析后地址>`。
- 本地文件经 `input-file asBlob:true` 传入 File 时以文件名为扩展名识别 docx/xlsx/csv；远程 `src` 通过响应内容类型与文件名共同识别。

- 验证：[2026-12-29 OfficeViewer 完成验证](../../../docs/superpowers/specs/component/display/2026-12-29-office-viewer-completion-verify.md)；证据 `.gstack/office-viewer-completion-verify-2026-12-29/`。
