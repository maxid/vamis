---
title: Json
outline: deep
---

# Json

::: info 实现进度 80% · 进行中
递归树：JSON.parse / levelExpand / displayDataTypes / sortKeys / enableClipboard / quotesOnKeys / ellipsisThreshold；折叠、`{ N items` 摘要、闭合括号、每级 20px 嵌套缩进和 key / string / integer / boolean / null 色号对齐 `react-json-view rjv-default`，使用方形 `+/-`。2026-12-24 补 `mutable` 编辑（悬停编辑 / 删除 / 对象加键 modal / Ctrl·Cmd+Enter 解析提交，对齐 react-json-view `onEdit/onDelete/onAdd` 与 `name && mutable` 门控）、搜索（Vamis 扩展 `searchable`）、每节点复制值与路径副本（`enablePathCopy`）和大对象虚拟化（扁平容器 ≥200 项窗口渲染）。Form debug 复用本渲染器。
:::

`json` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

JSON 展示组件

## 基本用法

可以配置 `value` 展示 `json` 格式数据

```schema
{
  "type": "page",
  "body": {
    "type": "json",
    "value": {
      "a": "a",
      "b": "b",
      "c": {
        "d": "d"
      }
    }
  }
}
```

## 获取数据链值

也可以通过配置 `source` 获取数据链中的值

```schema
{
  "type": "page",
  "data": {
    "json": {
      "a": "a",
      "b": {
        "c": "c"
      }
    }
  },
  "body": {
    "type": "json",
    "source": "${json}"
  }
}
```

## 用作 Field 时

当用在 Table 的列配置 Column、List 的内容、Card 卡片的内容和表单的 Static-XXX 中时，可以设置`name`属性，映射同名变量

### Table 中的列类型

```schema: scope="body"
{
  "type": "table",
  "data": {
    "items": [
      {
        "id": "1",
        "json": {
          "a": "a1",
          "b": {
            "c": "c1"
          }
        }
      },
      {
        "id": "2",
        "json": {
          "a": "a2",
          "b": {
            "c": "c2"
          }
        }
      },
      {
        "id": "3",
        "json": {
          "a": "a3",
          "b": {
            "c": "c3"
          }
        }
      }
    ]
  },
  "columns": [
    {
      "name": "id",
      "label": "Id"
    },
    {
      "name": "json",
      "label": "颜色",
      "type": "json"
    }
  ]
}
```

List 的内容、Card 卡片的内容配置同上

### Form 中静态展示

```schema: scope="body"
{
  "type": "form",
  "data": {
    "json": {
      "a": "a",
      "b": {
        "c": "c"
      }
    }
  },
  "body": [
    {
      "type": "control",
      "name": "json",
      "label": "Json",
      "body": {
        "type": "json"
      }
    }
  ]
}
```

## 主题

可配置`jsonTheme`，指定显示主题，可选`twilight`和`eighties`，默认为`twilight`。

```schema: scope="body"
[
  {
    "type": "json",
    "value": {
      "a": "a",
      "b": "b",
      "c": {
        "d": "d"
      }
    }
  },
  {
    "type": "divider"
  },
  {
    "type": "json",
    "jsonTheme": "eighties",
    "value": {
      "a": "a",
      "b": "b",
      "c": {
        "d": "d"
      }
    }
  }
]
```

## 配置默认展开层级

```schema
{
  "type": "page",
  "body": {
    "type": "json",
    "levelExpand": 0,
    "value": {
      "a": "a",
      "b": "b",
      "c": {
        "d": "d"
      }
    }
  }
}
```

如上，`levelExpand`配置为`0`，则默认不展开。

## 开启 json 修改

可配置`mutable` 为 true，展示 json 的同时支持修改。记得配置 name 属性。

```schema: scope="body"
[
  {
    "type": "json",
    "name": "json",
    "mutable": true,
    "value": {
      "a": "a",
      "b": "b",
      "c": {
        "d": "d"
      }
    }
  }
]
```

## 显示数据类型显示

还可以使用 `displayDataTypes` 开启数据类型显示

```schema
{
  "type": "page",
  "body": {
    "type": "json",
    "displayDataTypes": true,
    "value": {
      "a": 1,
      "b": "b",
      "c": {
        "d": "d"
      }
    }
  }
}
```

## 文本过长自动处理

设置`ellipsisThreshold`可以设置字符串的最大展示长度，点击字符串可以切换全量/部分展示方式，默认展示全量字符串。

```schema
{
  "type": "page",
  "body": {
    "type": "json",
    "ellipsisThreshold": 80,
    "value": {
      "text": "Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry's standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum."
    }
  }
}
```

## Vamis 扩展：搜索、路径复制与大对象虚拟化

Amis 6.13.0 使用的 react-json-view 1.x 没有搜索与路径复制，也没有虚拟化；以下字段是 Vamis 扩展，不改变默认只读展示。

```schema: scope="body"
type: json
searchable: true
enablePathCopy: true
enableClipboard: true
value:
  name: Vamis
  items: [a, b, c]
```

- `searchable: true`：右上搜索框按 key / 标量值大小写不敏感过滤，命中节点高亮并自动展开祖先，右侧显示命中数。
- `enableClipboard: true`：每个节点悬停显示复制值图标（Amis enableClipboard 同样复制值）。
- `enablePathCopy: true`：每个节点额外显示 `$.a.b[0]` 形式路径复制图标。
- `virtualThreshold: 200`：扁平对象 / 数组条目达到阈值后在 240px 视口内按 24px 行高开窗（只渲染可见区，保留上下占位高度）；设为 `false` 关闭，嵌套容器仍按普通递归渲染。

## 属性表

| 属性名            | 类型              | 默认值     | 说明                                                                                 |
| ----------------- | ----------------- | ---------- | ------------------------------------------------------------------------------------ |
| type              | `string`          |            | 如果在 Table、Card 和 List 中，为`"json"`；在 Form 中用作静态展示，为`"static-json"` |
| className         | `string`          |            | 外层 CSS 类名                                                                        |
| value             | `object`/`string` |            | json 值，如果是 string 会自动 parse                                                  |
| source            | `string`          | `''`       | 通过数据映射获取数据链中的值                                                         |
| placeholder       | `string`          | `-`        | 占位文本                                                                             |
| levelExpand       | `number`          | `1`        | 默认展开的层级                                                                       |
| jsonTheme         | `string`          | `twilight` | 主题，可选`twilight`和`eighties`                                                     |
| mutable           | `boolean`         | `false`    | 是否可修改                                                                           |
| displayDataTypes  | `boolean`         | `false`    | 是否显示数据类型                                                                     |
| ellipsisThreshold | `number`          | `false`    | 设置字符串的最大展示长度，点击字符串可以切换全量/部分展示方式，默认展示全量字符串    |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 编辑对齐 Amis 6.13.0 `Json.tsx` → react-json-view：只有 `name && mutable` 显示编辑钮，勾选提交输入原文（字符串）、Ctrl/Cmd+Enter 按 JSON 解析提交，对象加键 modal 默认值 null；Vamis 图标用内置 chrome SVG，Amis 用 react-icons，样式与键 modal 几何近似。
- 搜索 / 路径复制 / 大对象虚拟化是 Vamis 扩展：Amis 6.13.0 的 react-json-view 1.x 没有搜索与路径复制，也无虚拟化（仅在数组 >100 时按 100 分组）。字段 `searchable` / `enablePathCopy` / `virtualThreshold`（默认 200，扁平容器才开窗）为新增字段。
- 仍余：`jsonTheme` 的 `twilight` / `eighties` 未切主题；基础排版（Vamis 12px 等宽行、`: ` 间距与 Amis 继承 14px 的 react-json-view）不同，见验证规格差异表。
