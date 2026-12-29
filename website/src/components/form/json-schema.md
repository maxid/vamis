---
title: JsonSchema
outline: deep
---

# JsonSchema

::: warning 实现进度 80% · 进行中
递归 JSON Schema 表单：对象属性、required 星号/静态标签、提示式键编辑（additionalProperties 默认输入框，`false` 时筛选 Select）、新增/改名/删除与 additionalProperties 控制、嵌套 object/array 折叠展开、数组 items 增删与 minContains/maxContains、string/number/integer/boolean switch/enum/null/default 写值；`formula` 字段级公式输入组（InputFormula input-group、变量/函数/运行、数字类型转换与数字 placeholder）；远程 `schema` URL 经 `requestApi` 加载，JSON 字符串/表达式 schema 支持；非法键经 `validateControl` 返回 `JSONSchema.key_invalid`。桌面 4 文档示例/提交值双站逐章一致，深色与 375 移动核对，SDK compare 桌面/移动 **4/4**。
:::

`json-schema` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

这个组件可以基于 JSON Schema 生成表单项，方便对接类似 OpenAPI/Swagger Specification 的接口规范，可基于接口定义自动生成 Vamis 表单项。

> 此组件还在实验阶段，很多 json-schema 属性没有对应实现，使用前请先确认你要的功能满足了需求

基于 json-schema 定义生成表单输入项。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "json-schema",
      "name": "value",
      "label": "字段值",
      "schema": {
        "type": "object",
        "properties": {
          "id": {
            "type": "number",
            "title": "ID"
          },
          "name": {
            "type": "string",
            "title": "名称"
          },
          "description": {
            "type": "string",
            "title": "描述"
          }
        }
      }
    }
  ]
}
```

## 复杂 case

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "json-schema",
      "name": "value",
      "label": "字段值",
      "schema": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "id",
          "name"
        ],
        "properties": {
          "id": {
            "type": "number",
            "title": "ID"
          },
          "name": {
            "type": "string",
            "title": "名称"
          },
          "description": {
            "type": "string",
            "title": "描述"
          },
          "date": {
            "type": "object",
            "title": "日期",
            "additionalProperties": false,
            "required": [
              "year",
              "month",
              "day"
            ],
            "properties": {
              "year": {
                "type": "number",
                "title": "年"
              },
              "month": {
                "type": "number",
                "title": "月"
              },
              "day": {
                "type": "number",
                "title": "日"
              }
            }
          },
          "tag": {
            "type": "array",
            "title": "个人标签",
            "items": {
              "type": "string"
            },
            "minContains": 2,
            "maxContains": 10
          }
        }
      }
    }
  ]
}
```

## 搭配公式使用

通过配置 `formula` 属性，可以配合公式使用。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "debug": true,
  "body": [
    {
      "type": "json-schema",
      "name": "value",
      "label": "字段值",
      "schema": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "id",
          "name"
        ],
        "properties": {
          "id": {
            "type": "number",
            "title": "ID"
          },
          "name": {
            "type": "string",
            "title": "名称"
          },
          "description": {
            "type": "string",
            "title": "描述"
          },
          "date": {
            "type": "object",
            "title": "日期",
            "additionalProperties": false,
            "required": [
              "year",
              "month",
              "day"
            ],
            "properties": {
              "year": {
                "type": "number",
                "title": "年"
              },
              "month": {
                "type": "number",
                "title": "月"
              },
              "day": {
                "type": "number",
                "title": "日"
              }
            }
          },
          "tag": {
            "type": "array",
            "title": "个人标签",
            "items": {
              "type": "string"
            },
            "minContains": 2,
            "maxContains": 10
          }
        }
      },
      "formula": {
        "mode": "input-group",
        "mixedMode": true,
        "variables": [
          {
            "label": "表单字段",
            "children": [
              {
                "label": "文章名",
                "value": "name",
                "tag": "文本"
              },
              {
                "label": "作者",
                "value": "author",
                "tag": "文本"
              },
              {
                "label": "售价",
                "value": "price",
                "tag": "数字"
              },
              {
                "label": "出版时间",
                "value": "time",
                "tag": "时间"
              },
              {
                "label": "版本号",
                "value": "version",
                "tag": "数字"
              },
              {
                "label": "出版社",
                "value": "publisher",
                "tag": "文本"
              }
            ]
          },
          {
            "label": "流程字段",
            "children": [
              {
                "label": "联系电话",
                "value": "telphone"
              },
              {
                "label": "地址",
                "value": "addr"
              }
            ]
          },
          {
            "label": "长文本测试分类长文本测试分类长文本测试分类长文本测试分类",
            "children": [
              {
                "label": "这是一段测试长文本这是一段测试长文本这是一段测试长文本",
                "value": "longtext",
                "tag": "文本"
              }
            ]
          }
        ]
      }
    }
  ]
}
```

## 远程获取 schema

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "type": "json-schema",
      "name": "value",
      "label": "字段值",
      "schema": "/api/mock2/json-schema"
    }
  ]
}
```

## 属性表

| 属性名 | 类型                 | 默认值 | 说明             |
| ------ | -------------------- | ------ | ---------------- |
| schema | `object` \| `string` |        | 指定 json-schema；支持对象、JSON 字符串、表达式或远程 URL |
| formula | `object` |        | 标量字段使用 InputFormula 公式输入组（mode/mixedMode/variables/functions/inputSettings） |

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 当前实现覆盖文档 4 个示例（基本用法 / 复杂 case / 搭配公式使用 / 远程获取 schema）及 Amis 源码 `InputJSONSchemaItem` 的主路径：object/array/string/number/integer/boolean、required 静态标签、additionalProperties、items/minContains/maxContains、`formula`、远程 schema；事件仅宿主 `click` / `mouseenter` / `mouseleave`（Amis 同，无组件专有事件/动作）。
- 属性表补充 `formula`（Amis 源码 `AMISJsonSchemaSchema.formula`，文档章节说明但属性表未列）与远程/JSON 字符串 schema 行为；Vamis 额外保留 `jsonSchema` 兼容别名与 `value` 默认值。

## 与 Amis 的差异

- 键编辑：默认 `additionalProperties !== false` 时展示标题（失焦）/字段名（聚焦）的提示式输入框 + 本地下拉建议（对齐 Amis `InputBoxWithSuggestion` 模糊/聚焦外观）；`additionalProperties: false` 时用筛选后的原生 Select（对齐 Amis Select 语义，视觉为原生下拉）；Amis 默认输入框外层 150×32、内层边框输入 128×22，Vamis 直接 150×32 输入框。
- 公式字段：Amis 用 `FormulaPicker mode="input-group"`（数字字段内部 NumberInput、文本字段 CodeMirror 单行）与 Amis 公式弹窗；Vamis 复用 `InputFormula` input-group（原生 input + `fx` toggler）与 Vamis `FormulaEditor` 弹窗（弹窗几何 1100×604 @(125,60) 一致，函数/变量分组与运行/源码开关），数字字段传 `inputSettings.type=number` + 数字 placeholder 并把纯数字输入写为 number（`5` 而非 `"5"`），`${...}` 表达式保留字符串。
- 远程 schema：Amis `withRemoteConfig`；Vamis `requestApi` GET 拉取（`data-loading` 标记）并支持 `schema` 为 JSON 字符串/表达式/对象；错误/空响应回退空对象 schema；不显示远程加载 spinner/错误条。
- 校验：Amis `InputJSONSchemaObject.validate()` 对非法/重复/空键返回 `JSONSchema.key_invalid`；Vamis 通过 `JsonSchema.vue` 组件 `validateControl()` + 递归 `ObjectField` 上报非法键数返回本地化 `JSONSchema.key_invalid`（`字段名格式错误` / `Invalid field name`），并在键输入/Select 上标红；与 Amis 一样不实现深层 required 运行时校验。
- 校验/扩展：Amis 输入类型仅 string/number/integer/boolean/object/array（无 enum 分支），Vamis 额外支持 enum 原生 Select 与 null 占位；非文档 React render-prop/扩展字段（`renderKey` / `renderValue` / `autoCreateMembers` / `addButtonText` / `popOverContainer`）不消费；`themeCss` / `wrapperCustomStyle` 未接。
- 几何/深色：桌面宿主宽 Vamis 736 vs Amis 738、移动宿主值区 223.9 vs 239.8（全局）；成员高 32/33、键宽 150、删除按钮 32×32（边框+圆角）、添加按钮 56×22 对齐；深色输入框使用 Vamis token（Amis 深色输入透明底/浅边框）；移动公式字段通过嵌套 FormItem 清零 padding 保持 33 高；表单 debug JSON 头部排版属全局差异（`{0 项}` vs `{}` `0 items`）。
- 验证：[2026-12-29 JsonSchema 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-json-schema-completion-verify.md)；证据 `.gstack/json-schema-completion-verify-2026-12-29/`。
