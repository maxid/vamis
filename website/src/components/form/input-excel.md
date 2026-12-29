---
title: InputExcel Excel 解析
outline: deep
---

# InputExcel Excel 解析

::: warning 实现进度 80% · 进行中
通过已安装 `exceljs` 真实解析 `.xlsx`：对象/二维数组、`allSheets`（跳过隐藏 sheet）、`includeEmpty`、`plainText`（富文本/公式/超链接/错误值）、`parseImage`/`imageDataURI`（单文件 `{data, images}`、allSheets 每 sheet images）、`multiple`/`maxLength`（多文件 `{fileName,data}` 列表与删除）、`autoFill`（`${filename}` 与共享表单 `autoFill.api`）、change 事件与 clear/reset/setValue；dropzone 与多文件列表盒模型对齐 Amis，文档 input-table 联动示例生效。
:::

`input-excel` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

这个组件是通过前端对 Excel 进行解析，将结果作为表单项，使用它有两个好处：

1. 节省后端开发成本，无需再次解析 Excel
2. 可以前端实时预览效果，比如配合 input-table 组件进行二次修改

>支持 xls 文件格式，2.9.0 及以下版本只支持 xlsx

## 基本使用

默认情况下只解析第一个 sheet 的内容，下面的例子中，选择上传文件后，就能知道最终会解析成什么数据

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "label": "上传 Excel"
    }
  ]
}
```

默认模式是解析成对象数组，将第一行作为对象里的键，可以上传一个类似这样的 Excel 内容试试

```
|名称|网址|
|vamis|https://github.com/maxid/vamis|
|百度|https://www.baidu.com|
```

解析后的数据格式将会是

```json
[
  {
    "名称": "vamis",
    "网址": "https://github.com/maxid/vamis"
  },
  {
    "名称": "百度",
    "网址": "https://www.baidu.com"
  }
]
```

可以配合 `input-table` 来实现上传后二次编辑

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "label": "上传 Excel",
      "placeholder": "请拖拽Excel文件到当前区域"
    },
    {
      "type": "input-table",
      "name": "excel",
      "visibleOn": "data.excel",
      "columns": [
        {
          "name": "名称",
          "label": "名称",
          "type": "input-text"
        },
        {
          "name": "网址",
          "label": "网址",
          "type": "input-text"
        }
      ]
    }
  ]
}
```

需要保证 `input-table` 的 `name` 和 `input-excel` 一致，同时 `columns` 中的 `name` 也需要和 Excel 的列名一致。

## 二维数组模式

除了默认配置的对象数组格式，还可以使用二维数组方式，方法是设置 `"parseMode": "array"`

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "parseMode": "array",
      "label": "上传 Excel"
    }
  ]
}
```

如果是前面的例子，解析结果将会是

```json
[
  ["名称", "网址"],
  ["vamis", "https://github.com/maxid/vamis"],
  ["百度", "https://www.baidu.com"]
]
```

## 解析多个 sheet

默认配置只解析第一个 sheet，如果要解析多个 sheet，可以通过 `"allSheets": true` 开启多个 sheet 的读取，这时的数据会增加一个层级。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "allSheets": true,
      "label": "上传 Excel"
    }
  ]
}
```

如果按之前的例子，结果将会是

```json
[
  {
    "sheetName": "Sheet1",
    "data": [
      {
        "名称": "vamis",
        "网址": "https://github.com/maxid/vamis"
      },
      {
        "名称": "百度",
        "网址": "https://www.baidu.com"
      }
    ]
  }
]
```

## 解析多个文件

可以配置"multiple": true，来开启多文件解析功能，通过"maxLength": 5，来限制最多上传5个文件。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "allSheets": true,
      "label": "上传 Excel",
      "multiple": true,
      "maxLength": 5
    }
  ]
}
```

## 解析图片

通过配置 `parseImage` 来支持解析 excel 里的图片

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "parseImage": true,
      "label": "上传 Excel"
    }
  ]
}
```

默认情况下解析结果是 data URI 格式，如果不想要这个前缀可以通过 `"imageDataURI": false` 关闭

## 富文本模式

默认情况下 Excel 内容将会解析为纯文本，如果要使用富文本格式，可以通过 `plainText` 属性控制

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "plainText": false,
      "label": "上传 Excel"
    }
  ]
}
```

开启这个模式后，对于富文本的内容会解析成对象的形式，有以下几种

- 富文本，内容放在 richText 属性下

  ```
  {
    "richText": [
      {text: 'This is '},
      {font: {italic: true}, text: 'italic'}
    ]
  }
  ```

- 出错

  ```
  { error: '#N/A' }
  ```

- 公式

  ```
  { formula: 'A1+A2', result: 7 };
  ```

- 超链接

  ```
  {
    text: 'www.mylink.com',
    hyperlink: 'http://www.mylink.com',
    tooltip: 'www.mylink.com'
  }
  ```

## 解析文件名称

文件解析成功后，可以使用`autoFill`属性，在当前组件所在的数据域中填充值，`input-excel`组件特有的保留字段请查看下方定义，`InputExcelData`中的字段可以用变量获取。通常可以利用这个属性为`input-excel`所在的表单追加文件名称。

```typescript
interface InputExcelData {
  /* 文件名称 */
  filename: string;
}
```

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "label": "上传 Excel",
      "autoFill": {
        "operator": "vamis",
        "time": "${DATETOSTR(NOW(), 'YYYY-MM-DD HH:mm:ss')}",
        "fileName": "${filename}"
      }
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| ------------ | ------------------------ | ------------------------------- | ------------------ |
| allSheets | `boolean` | false | 是否解析所有 sheet |
| parseMode | `'array'` 或 `'object'` | 'object' | 解析模式 |
| includeEmpty | `boolean` | true | 是否包含空值 |
| plainText | `boolean` | true | 是否解析为纯文本 |
| placeholder | `string` | `"拖拽 Excel 到这，或点击上传"` | 占位文本提示 |
| autoFill | `Record<string, string>` |  | 自动填充 |
| multiple | `boolean` |  | 解析多个文件 |
| maxLength | `number` |  | 解析文件最大数 |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                                               | 说明                     |
| -------- | ------------------------------------------------------ | ------------------------ |
| change   | `[name]: Array<object>` 组件的值（excel 解析后的数据） | excel 上传解析完成后触发 |

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                                       | 说明                                             |
| -------- | ---------------------------------------------- | ------------------------------------------------ |
| clear    | -                                              | 清空                                             |
| reset    | -                                              | 将值重置为初始值。否则为`resetValue` |
| setValue | `value: Array<object>` 更新的 excel 解析后数据 | 更新数据                                         |

### clear

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "label": "上传 Excel",
      "id": "clear_text"
    },
    {
      "type": "button",
      "label": "清空",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "clear",
              "componentId": "clear_text"
            }
          ]
        }
      }
    }
  ]
}
```

### reset

如果配置了`resetValue`，则重置时使用`resetValue`的值，否则使用初始值。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "label": "上传 Excel",
      "id": "reset_text",
      "value": [
        {
          "ID": "1",
          "NAME": "vamis"
        }
      ]
    },
    {
      "type": "button",
      "label": "重置",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "reset",
              "componentId": "reset_text"
            }
          ]
        }
      }
    }
  ]
}
```

### setValue

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "input-excel",
      "name": "excel",
      "label": "上传 Excel",
      "id": "setvalue_text"
    },
    {
      "type": "button",
      "label": "赋值",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "setvalue_text",
              "args": {
                "value": [
                  {
                    "ID": "1",
                    "NAME": "vamis"
                  }
                ]
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现（80%）：通过已安装 `exceljs` 真实解析 `.xlsx`——`parseMode: object | array`、`allSheets`（跳过 hidden）、`includeEmpty`、`plainText`（富文本/公式/超链接/错误值转换）、`parseImage` / `imageDataURI`（单文件值 `{data, images}`，`allSheets` 时每 sheet 带 `images`，data URI 或裸 base64）、`multiple` / `maxLength`（截断并输出 `{fileName, data}` 列表、删除文件重算）、`autoFill`（单文件 `${filename}` 与共享表单 `autoFill.api` 管线）、`change` 事件（preventDefault 阻止写回）与 clear/reset/setValue；单文件 dropzone 与多文件列表（项高 29、fill-8 背景、列表高 66）对齐 Amis；配套 core 公式补纯 JS `data.xxx` 兼容入口，文档 `input-table` 的 `visibleOn: "data.excel"` 联动生效。
- 桌面：11 个文档示例逐章双站一致（基本对象/对象+input-table 二次编辑/二维数组/allSheets/多文件/解析图片/富文本 `plainText:false`/autoFill/clear/reset/setValue）；注入 10 组场景值逐项相等（basic、array+allSheets、plainText true/false、parseImage dataURI/裸 base64、multiple、autoFill、includeEmpty true/false），autoFill 后 `operator/time/fileName` 字段两站语义一致（品牌值按站点 `vamis` vs `amis`）。
- 移动/深色：375 移动上传 basic.xlsx 两站 0 error、文本 `已解析 basic.xlsx` 一致；深色多文件列表盒模型 85/29/167 一致，颜色走 Vamis 深色 token。
- 与 Amis 6.13.0 的差异：① `.xls` 旧格式需要 SheetJS `xlsx` 转换库，当前仓库未引入，Vamis 仅支持 `.xlsx` 并在 `.xls` 上明确显示「.xls 暂不支持（需要 xlsx 转换库）」，Amis 源码 `InputExcel.tsx` 动态 import `xlsx` 后转 `.xlsx`；② 无效文件/解析失败 Vamis 在单文件 dropzone 显示明确错误文案，Amis 单文件视图静默保持占位；③ 多文件列表项 Vamis 保留 16px 文件 SVG 图标（文本起点右移 16px），Amis 文档 `file-excel` 图标字体未加载为 0 宽，行高/背景/根高度一致；④ 多文件错误态 Vamis 在列表项下显示错误进度块，Amis 仅 tooltip；⑤ `maxLength` 超限提示 tooltip 未接；⑥ 移动端宽度跟随 Vamis 移动表单值区（223.9 vs Amis 180.7）与全局移动字阶；⑦ 深色背景走 Vamis 深色 token；⑧ `themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道未接；`accept` / `fileField` 非消费属性（meta 说明）。
- 验证规格：[2026-12-29 InputExcel 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-input-excel-completion-verify.md)；前置批次证据 `.gstack/heavy-input-verify-2026-12-23/`。
