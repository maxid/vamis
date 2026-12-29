---
title: TransferPicker 穿梭选择器
outline: deep
---

# TransferPicker 穿梭选择器

::: warning 实现进度 80% · 进行中
弹层草稿确认/取消丢弃、结果标签盒（标签关闭直接提交）、pencil、pickerSize/borderMode、`maxTagCount` + `overflowTagPopover`（宽度/上限折叠、浮层标题/剩余标签/浮层内删除）、动态 `source` 变量/API 预加载（结果框初始即显示标签）、focus/blur/change、clear/reset/setValue；桌面弹层默认 500 / `pickerSize` 尺寸与 Amis 对齐，弹层内复用 Transfer 全模式（list/table/tree/chained/associated、search/sortable/defer）；移动 `env.mobileUI` 切无边框结果框（右箭头、无 pencil）+ `VamisPopUp` 400（取消/确认 60px 顶栏、Transfer 纵向滚动布局）。桌面 5 示例双站逐章一致、375 移动几何/流程一致、SDK compare 桌面/移动 **5/5**。
:::

`transfer-picker` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

在[穿梭器（Transfer）](./transfer)的基础上扩充了弹窗选择模式，展示值用的是简单的 input 框，但是编辑的操作是弹窗个穿梭框来完成。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "label": "组合穿梭器",
      "type": "transfer-picker",
      "name": "a",
      "sortable": true,
      "selectMode": "tree",
      "searchable": true,
      "options": [
        {
          "label": "法师",
          "children": [
            {
              "label": "诸葛亮",
              "value": "zhugeliang"
            }
          ]
        },
        {
          "label": "战士",
          "children": [
            {
              "label": "曹操",
              "value": "caocao"
            },
            {
              "label": "钟无艳",
              "value": "zhongwuyan"
            }
          ]
        },
        {
          "label": "打野",
          "children": [
            {
              "label": "李白",
              "value": "libai"
            },
            {
              "label": "韩信",
              "value": "hanxin"
            },
            {
              "label": "云中君",
              "value": "yunzhongjun"
            }
          ]
        }
      ]
    }
  ]
}
```

## 自定义选项展示

```schema: scope="body"
{
  "type": "form",
  "body": [
    {
      "label": "默认",
      "type": "transfer-picker",
      "name": "transfer",
      "menuTpl": "<div class='flex justify-between'><span>${label}</span><span class='text-muted m-r text-sm'>${tag}</span></div>",
      "valueTpl": "${label}(${value})",
      "options": [
        {
          "label": "诸葛亮",
          "value": "zhugeliang",
          "tag": "法师"
        },
        {
          "label": "曹操",
          "value": "caocao",
          "tag": "战士"
        },
        {
          "label": "钟无艳",
          "value": "zhongwuyan",
          "tag": "战士"
        },
        {
          "label": "李白",
          "value": "libai",
          "tag": "打野"
        },
        {
          "label": "韩信",
          "value": "hanxin",
          "tag": "打野"
        },
        {
          "label": "云中君",
          "value": "yunzhongjun",
          "tag": "打野"
        }
      ]
    }
  ]
}
```

## 属性表

下面属性为`transfer-picker`独占属性，更多属性用法，参考[穿梭器（Transfer）](./transfer)

| 属性名     | 类型                             | 默认值 | 说明                                                           |
| ---------- | -------------------------------- | ------ | -------------------------------------------------------------- |
| borderMode | `'full'` \| `'half'` \| `'none'` |        | 边框模式，`'full'`为全边框，`'half'`为半边框，`'none'`为没边框 |
| pickerSize | string                           |        | 弹窗大小，支持: xs、sm、md、lg、xl、full                       |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                                                                                  | 说明                             |
| -------- | ----------------------------------------------------------------------------------------- | -------------------------------- |
| change   | `[name]: string` 组件的值<br/>`items: object[]`选项集合 为`options`） | picker 弹窗确认提交时触发        |
| focus    | `[name]: string` 组件的值                                                                 | 输入框获取焦点(非内嵌模式)时触发 |
| blur     | `[name]: string` 组件的值                                                                 | 输入框失去焦点(非内嵌模式)时触发 |

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                               | 说明                                                                                    |
| -------- | -------------------------------------- | --------------------------------------------------------------------------------------- |
| clear    | -                                      | 清空                                                                                    |
| reset    | -                                      | 将值重置为初始值。否则为`resetValue`                                        |
| setValue | `value: string` \| `string[]` 更新的值 | 更新数据，开启`multiple`支持设置多项，开启`joinValues`时，多值用`,`分隔，否则多值用数组 |

### clear

```schema: scope="body"
{
  "type": "form",
  "debug": true,
  "body": [
    {
      "label": "默认",
      "type": "transfer-picker",
      "name": "transfer",
      "value": "zhugeliang",
      "options": [
        {
          "label": "诸葛亮",
          "value": "zhugeliang"
        },
        {
          "label": "曹操",
          "value": "caocao"
        },
        {
          "label": "钟无艳",
          "value": "zhongwuyan"
        },
        {
          "label": "李白",
          "value": "libai"
        },
        {
          "label": "韩信",
          "value": "hanxin"
        },
        {
          "label": "云中君",
          "value": "yunzhongjun"
        }
      ],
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
      "label": "默认",
      "type": "transfer-picker",
      "name": "transfer",
      "value": "zhugeliang",
      "options": [
        {
          "label": "诸葛亮",
          "value": "zhugeliang"
        },
        {
          "label": "曹操",
          "value": "caocao"
        },
        {
          "label": "钟无艳",
          "value": "zhongwuyan"
        },
        {
          "label": "李白",
          "value": "libai"
        },
        {
          "label": "韩信",
          "value": "hanxin"
        },
        {
          "label": "云中君",
          "value": "yunzhongjun"
        }
      ],
      "id": "reset_text"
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
      "label": "默认",
      "type": "transfer-picker",
      "name": "transfer",
      "value": "zhugeliang",
      "options": [
        {
          "label": "诸葛亮",
          "value": "zhugeliang"
        },
        {
          "label": "曹操",
          "value": "caocao"
        },
        {
          "label": "钟无艳",
          "value": "zhongwuyan"
        },
        {
          "label": "李白",
          "value": "libai"
        },
        {
          "label": "韩信",
          "value": "hanxin"
        },
        {
          "label": "云中君",
          "value": "yunzhongjun"
        }
      ],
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
                "value": "yunzhongjun"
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
- 当前实现（80%）：弹层草稿隔离（确认才写、取消丢）、结果框 chips/placeholder/标签关闭、pencil、pickerSize/borderMode、`maxTagCount` 宽度+上限折叠与 `overflowTagPopover` 浮层（标题、剩余标签、浮层/触发器删除）、动态 `source`（变量/API 预加载，初始结果框即显示标签，弹层复用已加载 options 不重复拉取）、focus/blur/change、clear/reset/setValue 动作；弹层内复用 Transfer 的 list/table/tree/chained/associated、search/sortable/defer。
- 桌面：5 个文档示例（基本 tree 选诸葛亮、custom `menuTpl`/`valueTpl` 结果 `诸葛亮(zhugeliang)`、clear/reset/setValue）双站逐章值一致；弹层默认 500×544（custom 500×444）与 Amis 一致，`pickerSize` 尺寸生效；树面板 6px 行距、标题 40/搜索 10/tree padding 4×12 对齐后弹层/选择区/结果区尺寸一致。
- 移动：`env.mobileUI` 切无边框结果框（右箭头、隐藏 pencil、`maxTagCount` 按上限换行）+ `VamisPopUp` 400（60px 取消/确认顶栏），两站实测弹层 375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、按钮 52×32；选诸葛亮确认、重开改选取消保持值一致；弹层内树节点 x14 w347 h32。
- 与 Amis 6.13.0 的差异：① 移动触发器宽度跟随 Vamis 移动表单值区（223.9 vs 180.7）与宿主面板；② 桌面弹层内 Transfer 两栏宽 221 vs 220 且 gap 8 vs 10（1–2px 网格差）；③ 移动弹层内树首行 y 偏约 3.5px（标题/搜索行高微差）；④ 深色弹层/控件背景走 Vamis 深色 token（`rgb(24,34,48)` vs Amis `rgb(7,13,20)`，文字一致）；⑤ `borderMode` half/none 映射 Vamis 边框 token；⑥ `themeCss`/`wrapperCustomStyle` 归全局 CustomStyle 管道未接；`dialog` 头部关闭按钮文案/图标为 Vamis 原语。
- 验证规格：[2026-12-29 TransferPicker 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-transfer-picker-completion-verify.md)；前置批次证据 `.gstack/combo-input-verify-2026-12-23/`。