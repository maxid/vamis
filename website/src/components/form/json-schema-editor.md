---
title: JsonSchema Editor
outline: deep
---

# JsonSchema Editor

::: warning 实现进度 55% · 进行中
独立 `JsonSchemaEditor` 渲染器（已从 json-schema 别名拆出并注册）：对象/数组/标量结构化编辑，key/title/type/required 增删改、object properties 嵌套、array items 类型递归、definitions 预设类型选项、disabledTypes、`rootTypeMutable` / `showRootInfo` 默认隐藏根类型（对齐 Amis）。
:::

`json-schema-editor` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "json-schema-editor",
      "name": "schema",
      "label": "字段类型"
    }
  ]
}
```

## 顶级类型可配置

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "type": "json-schema-editor",
      "name": "schema",
      "label": "字段类型",
      "rootTypeMutable": true,
      "showRootInfo": true
    }
  ]
}
```

## 预设类型

通过设置 definitions 属性可以提供一些默认类型，可以减少类型的定义成本。

```schema: scope="form-item"
{
  "label": "JSON Schema Editor",
  "name": "schema",
  "type": "json-schema-editor",
  "disabledTypes": [
    "null",
    "interger",
    "boolean"
  ],
  "definitions": {
    "user": {
      "type": "object",
      "title": "用户",
      "properties": {
        "name": {
          "type": "string",
          "title": "用户名",
          "description": "用户名信息"
        },
        "id": {
          "type": "interger",
          "title": "用户ID"
        },
        "email": {
          "type": "string",
          "title": "用户邮箱"
        },
        "displayName": {
          "type": "string",
          "title": "用户昵称"
        }
      }
    }
  }
}
```

## 开启高级配置

通过 `enableAdvancedSetting` 可以开启高级配置，同时通过 `advancedSettings` 可以定制弹窗中的配置面板。

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "json-schema-editor",
      "name": "schema",
      "label": "字段类型",
      "enableAdvancedSetting": true,
      "advancedSettings": {
        "string": [
          {
            "type": "input-text",
            "name": "maxLength",
            "label": "Max Length"
          }
        ],
        "number": [
          {
            "type": "input-number",
            "name": "max",
            "label": "Max"
          }
        ]
      }
    }
  ]
}
```

## Mini 版本

通过设置 `mini` 属性可以开启 mini 版本，适用于宽度窄的情况。同时通过 `advancedSettings` 可以定制弹窗中的配置面板。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "json-schema-editor",
      "name": "schema",
      "label": "字段类型",
      "mini": true,
      "style": {
        "width": 300
      },
      "advancedSettings": {
        "string": [
          {
            "type": "input-text",
            "name": "maxLength",
            "label": "Max Length"
          }
        ],
        "number": [
          {
            "type": "input-number",
            "name": "max",
            "label": "Max"
          }
        ]
      }
    }
  ]
}
```

## 占位提示

设置`placeholder`属性，可以修改属性控件的默认占位提示文本，当前属性值会和默认值做合并

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "json-schema-editor",
      "name": "schema",
      "label": "字段类型",
      "enableAdvancedSetting": true,
      "placeholder": {
        "key": "请输入字段名称",
        "title": "请输入名称",
        "description": "请输入描述信息",
        "default": "",
        "empty": "暂无字段"
      }
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --------------- | ----------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| rootTypeMutable | `boolean` | false | 顶级类型是否可配置 |
| showRootInfo | `boolean` | false | 是否显示顶级类型信息 |
| disabledTypes | `Array<string>` |  | 用来禁用默认数据类型，默认类型有：string、number、interger、object、number、array、boolean、null |
| definitions | `object` |  | 用来配置预设类型 |
| mini | `boolean` |  | 用来开启迷你模式，适应于边栏面板，宽度较低的情况 |
| placeholder | `SchemaEditorItemPlaceholder` | `{key: "字段名", title: "名称", description: "描述", default: "默认值", empty: "<空>",}` | 属性输入控件的占位提示文本 |

### SchemaEditorItemPlaceholder

```typescript
interface SchemaEditorItemPlaceholder {
  /* 字段名称输入框占位文本 */
  key?: string;
  /* 名称输入框占位文本 */
  title?: string;
  /* 描述信息输入框占位文本 */
  description?: string;
  /* 默认值输入框占位文本 */
  default?: string;
  /* 默认值输入框占位文本 */
  empty?: string;
}
```

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现：`json-schema` 别名，无 schema 编辑器。属性 / 事件 / 动作表按 Amis 主路径列出，运行时尚未接上的字段预览可能无对应行为。

## 与 Amis 的差异

- 双站切换第二个属性 required 后均输出 `required:["id","name"]`，编辑 title / type / add property 后 schema JSON 结构一致；桌面工具行/字段盒（key 200×32、title 200×32、type 70×32）与 Amis 逐目标近似。
- 差异/未接：未实现 `enableAdvancedSetting` 高级配置弹窗、`mini` 迷你模式、`formMode` / 子表单、`placeholder` 自定义占位、description/default 行内编辑（Amis 默认行也没有，需高级设置）；definitions 仅用于类型下拉与合并，未实现完整 $ref 编辑器；删除按钮图标简化为垃圾桶字形。
