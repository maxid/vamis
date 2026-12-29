---
title: JsonSchema Editor
outline: deep
---

# JsonSchema Editor

::: warning 实现进度 80% · 进行中
独立 `JsonSchemaEditor` 渲染器：对象/数组/标量结构化编辑，key/title/type/required 增删改、object properties 嵌套、array items 类型递归、definitions 预设类型选项（`$ref` + 合并定义）、`disabledTypes`、`rootTypeMutable` / `showRootInfo` 默认隐藏根类型；`enableAdvancedSetting` + `advancedSettings` 高级设置弹窗（编辑详情：key/required/名称/描述/默认值 + 按类型渲染的自定义 Schema 字段，500px Modal 对齐 Amis）；`mini` 紧凑行 + 全宽添加按钮 + 添加/编辑详情弹窗（字段类型 Select + 校验重复键）；`placeholder` 自定义 key/title/description/default/empty 占位（支持显式空字符串）。桌面 6 示例交互/提交值、深色、375 移动核对，SDK compare 桌面/移动 **6/6**。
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
| placeholder | `SchemaEditorItemPlaceholder` | `{key: "字段名", title: "名称", description: "描述", default: "默认值", empty: "<空>",}` | 属性输入控件的占位提示文本（合并默认值，显式 `""` 保留为空占位） |
| enableAdvancedSetting | `boolean` | false | 开启每字段高级设置按钮与编辑详情弹窗 |
| advancedSettings | `object` |  | 按字段类型配置高级设置弹窗附加表单字段 |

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
- 当前实现覆盖文档 6 个示例（基本用法 / 顶级类型可配置 / 预设类型 / 开启高级配置 / Mini 版本 / 占位提示）及属性表全部属性：`rootTypeMutable`、`showRootInfo`、`disabledTypes`、`definitions`、`enableAdvancedSetting`、`advancedSettings`、`mini`、`placeholder`；表单值可写标准 JSON Schema（对象 properties/required、数组 items、definitions `$ref` 展开）。
- 属性表补充 `enableAdvancedSetting` / `advancedSettings`（Amis 源码 `AMISJsonSchemaEditorSchema` 字段，文档示例说明但属性表未列）；事件仅宿主 `click` / `mouseenter` / `mouseleave`（Amis 同，无组件专有事件/动作）。

## 与 Amis 的差异

- 类型选择：Vamis 用原生 `<select>`（选项同 Amis，含 definitions 预设标题与 disabledTypes 过滤，默认禁用 null）；Amis 用自定义 Select；根信息行/行内类型下拉视觉不同但选项、值、切换结果一致（顶级选数组 → `{type:"array",items:{type:"string"}}` 两站提交一致）。
- 高级设置弹窗：两站 Modal 均为 500px 宽、x425 y60、字段顺序/占位一致（字段名*/是否必填/名称/描述/默认值/按类型的 advancedSettings 字段）；Vamis 高度 661 vs Amis 669.5（间距约 8.5px 差），标签星号位置 `* 字段名` vs `字段名 *`，关闭按钮保留 `sr-only` 文案；自定义高级字段经 Vamis SchemaRenderer 渲染到隔离草稿，确认后写回 schema（Amis 经内嵌 Form）。
- Mini 模式：Vamis 初始空态/占位文本、全宽 216（移动）/300（桌面）×30 添加按钮、紧凑行标题+类型、编辑/删除按钮与 Amis 对齐；Mini 添加弹窗 500px @425,60，字段字段名*/是否必填/字段类型*/名称/描述/默认值/高级字段；Vamis 高度 746 vs Amis 754.5；重复键在弹窗内校验并提示“字段名已经存在”；Amis 删除按钮图标简化为垃圾桶语义一致。
- 非文档扩展：`formMode` 子表单分栏、`renderExtraProps`/`addButtonText`/`popOverContainer` 不消费；`themeCss`/`wrapperCustomStyle` 未接（编辑器样式 `JSON_SCHEMA_EDITOR_STYLES=[]`）；校验方面仅保留 schema 结构编辑（无 Amis 未来扩展）。
- 几何/深色：桌面宿主宽 Vamis 736 vs Amis 738、移动全局值区差（Vamis 223.9 vs Amis 239.8）；深色按钮/卡片使用 Vamis token（mini 添加按钮 Vamis 透明底 vs Amis 深色 `rgb(7,13,20)`），其余添加按钮 56×22、mini 216×30 一致；表单 debug JSON 头部排版属全局差异。
- 验证：[2026-12-29 JsonSchemaEditor 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-json-schema-editor-completion-verify.md)；证据 `.gstack/json-schema-editor-completion-verify-2026-12-29/`。
