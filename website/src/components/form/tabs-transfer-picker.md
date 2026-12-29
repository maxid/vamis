---
title: TabsTransferPicker
outline: deep
---

# TabsTransferPicker

::: warning 实现进度 80% · 进行中
独立渲染器弹层编辑 TabsTransfer 与草稿确认；schema.source 预加载、maxTagCount/overflowTagPopover 折叠浮层、桌面 pickerSize 与移动 PopUp 400 对齐 Amis
:::

`tabs-transfer-picker` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据输入**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

在[TabsTransfer 组合穿梭器](./tabs-transfer)的基础上扩充了弹窗选择模式，展示值用的是简单的 input 框，但是编辑的操作是弹窗个穿梭框来完成。

适合用来做复杂选人组件。

```schema: scope="body"
{
  "type": "form",
  "api": "/api/mock2/form/saveForm",
  "body": [
    {
      "label": "选人",
      "type": "tabs-transfer-picker",
      "name": "a",
      "sortable": true,
      "selectMode": "tree",
      "pickerSize": "md",
      "menuTpl": "<div class='flex justify-between'><span>${label}</span>${email ? `<div class='text-muted m-r-xs text-sm text-right'>${email}<br />${phone}</div>`: ''}</div>",
      "valueTpl": "${label}(${value})",
      "options": [
        {
          "label": "成员",
          "selectMode": "tree",
          "searchable": true,
          "children": [
            {
              "label": "法师",
              "children": [
                {
                  "label": "诸葛亮",
                  "value": "zhugeliang",
                  "email": "zhugeliang@timi.com",
                  "phone": 13111111111
                }
              ]
            },
            {
              "label": "战士",
              "children": [
                {
                  "label": "曹操",
                  "value": "caocao",
                  "email": "caocao@timi.com",
                  "phone": 13111111111
                },
                {
                  "label": "钟无艳",
                  "value": "zhongwuyan",
                  "email": "zhongwuyan@timi.com",
                  "phone": 13111111111
                }
              ]
            },
            {
              "label": "打野",
              "children": [
                {
                  "label": "李白",
                  "value": "libai",
                  "email": "libai@timi.com",
                  "phone": 13111111111
                },
                {
                  "label": "韩信",
                  "value": "hanxin",
                  "email": "hanxin@timi.com",
                  "phone": 13111111111
                },
                {
                  "label": "云中君",
                  "value": "yunzhongjun",
                  "email": "yunzhongjun@timi.com",
                  "phone": 13111111111
                }
              ]
            }
          ]
        },
        {
          "label": "角色",
          "selectMode": "list",
          "children": [
            {
              "label": "角色 1",
              "value": "role1"
            },
            {
              "label": "角色 2",
              "value": "role2"
            },
            {
              "label": "角色 3",
              "value": "role3"
            },
            {
              "label": "角色 4",
              "value": "role4"
            }
          ]
        },
        {
          "label": "部门",
          "selectMode": "tree",
          "children": [
            {
              "label": "总部",
              "value": "dep0",
              "children": [
                {
                  "label": "部门 1",
                  "value": "dep1",
                  "children": [
                    {
                      "label": "部门 4",
                      "value": "dep4"
                    },
                    {
                      "label": "部门 5",
                      "value": "dep5"
                    }
                  ]
                },
                {
                  "label": "部门 2",
                  "value": "dep2"
                },
                {
                  "label": "部门 3",
                  "value": "dep3"
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

## 属性表

更多配置请参考[TabsTransfer 组合穿梭器](./tabs-transfer)。

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                                                 | 说明                      |
| -------- | -------------------------------------------------------- | ------------------------- |
| change   | `[name]: string` 组件的值<br/>`items: object[]` 选项集合 | picker 弹窗确认提交时触发 |
| focus    | `[name]: string` 组件的值                                | 获取焦点(非内嵌模式)      |
| blur     | `[name]: string` 组件的值                                | 失去焦点(非内嵌模式)      |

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
      "label": "穿梭选择器",
      "type": "tabs-transfer-picker",
      "name": "a",
      "sortable": true,
      "selectMode": "tree",
      "options": [
        {
          "label": "成员",
          "selectMode": "tree",
          "searchable": true,
          "children": [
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
        },
        {
          "label": "用户",
          "selectMode": "chained",
          "children": [
            {
              "label": "法师",
              "children": [
                {
                  "label": "诸葛亮",
                  "value": "zhugeliang2"
                }
              ]
            },
            {
              "label": "战士",
              "children": [
                {
                  "label": "曹操",
                  "value": "caocao2"
                },
                {
                  "label": "钟无艳",
                  "value": "zhongwuyan2"
                }
              ]
            },
            {
              "label": "打野",
              "children": [
                {
                  "label": "李白",
                  "value": "libai2"
                },
                {
                  "label": "韩信",
                  "value": "hanxin2"
                },
                {
                  "label": "云中君",
                  "value": "yunzhongjun2"
                }
              ]
            }
          ]
        }
      ],
      "value": "zhugeliang",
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
      "label": "穿梭选择器",
      "type": "tabs-transfer-picker",
      "name": "a",
      "sortable": true,
      "selectMode": "tree",
      "options": [
        {
          "label": "成员",
          "selectMode": "tree",
          "searchable": true,
          "children": [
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
        },
        {
          "label": "用户",
          "selectMode": "chained",
          "children": [
            {
              "label": "法师",
              "children": [
                {
                  "label": "诸葛亮",
                  "value": "zhugeliang2"
                }
              ]
            },
            {
              "label": "战士",
              "children": [
                {
                  "label": "曹操",
                  "value": "caocao2"
                },
                {
                  "label": "钟无艳",
                  "value": "zhongwuyan2"
                }
              ]
            },
            {
              "label": "打野",
              "children": [
                {
                  "label": "李白",
                  "value": "libai2"
                },
                {
                  "label": "韩信",
                  "value": "hanxin2"
                },
                {
                  "label": "云中君",
                  "value": "yunzhongjun2"
                }
              ]
            }
          ]
        }
      ],
      "value": "zhugeliang",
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
      "label": "穿梭选择器",
      "type": "tabs-transfer-picker",
      "name": "a",
      "sortable": true,
      "selectMode": "tree",
      "options": [
        {
          "label": "成员",
          "selectMode": "tree",
          "searchable": true,
          "children": [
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
        },
        {
          "label": "用户",
          "selectMode": "chained",
          "children": [
            {
              "label": "法师",
              "children": [
                {
                  "label": "诸葛亮",
                  "value": "zhugeliang2"
                }
              ]
            },
            {
              "label": "战士",
              "children": [
                {
                  "label": "曹操",
                  "value": "caocao2"
                },
                {
                  "label": "钟无艳",
                  "value": "zhongwuyan2"
                }
              ]
            },
            {
              "label": "打野",
              "children": [
                {
                  "label": "李白",
                  "value": "libai2"
                },
                {
                  "label": "韩信",
                  "value": "hanxin2"
                },
                {
                  "label": "云中君",
                  "value": "yunzhongjun2"
                }
              ]
            }
          ]
        }
      ],
      "value": "zhugeliang",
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
                "value": "yunzhongjun2"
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
- 当前实现（80%）：薄包装 `TransferPicker tabs` 复用外层能力——弹层草稿内 TabsTransfer（Tab 配置/切换/搜索/选择，tree/list/chained）、确认提交/取消丢弃、结果框 chips/placeholder/标签关闭（直接提交 + change）/叶子选项解析（不带宽路径前缀）、pencil、`pickerSize`（`md` 弹层 800 生效）/`borderMode`、`maxTagCount` 宽度+上限折叠 + `overflowTagPopover` 浮层（标题/剩余标签/浮层与触发器删除）、`source` 变量/API 预加载（初始结果框即显示叶子标签、弹层复用不重复请求）、focus/blur/change、clear/reset/setValue。
- 桌面：4 个文档示例（基本 `pickerSize: md` 弹层 800×544、成员/角色/部门页签 x321/368/431 y132 h31，切换角色显示角色 1–4；选诸葛亮结果区 `诸葛亮(zhugeliang)`、确认后触发器 `诸葛亮`；clear → 请选择 / `""`；reset 保持；setValue → `云中君` / `yunzhongjun2`）双站逐章一致；标题左对齐、页签字号 14 / 间距 / 选中态对齐 Amis；树行距/弹层内边距沿用 TransferPicker 对齐。
- 移动：`env.mobileUI` 切无边框结果框（右箭头、隐藏 pencil、`maxTagCount` 按上限换行）+ `VamisPopUp` 400（60px 取消/确认顶栏），两站实测弹层 375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、页签 x22/69/132 y482 h31、按钮 52×32；切换角色页签、选诸葛亮确认后触发器 `诸葛亮`，重开切角色选「角色 1」点取消保持值；弹层内确认/取消/遮罩草稿语义与 prevented 保持打开由单测覆盖。
- 与 Amis 6.13.0 的差异：① 移动触发器宽度跟随 Vamis 移动表单值区（223.9 vs 180.7）与宿主面板；② 桌面弹层内两栏 371 vs 370（1px 网格差）；③ 页签按钮自身盒宽 44/60/44 vs Amis li 47/63/47（外距与文本起点 x321/368/431 一致，差在 margin 计入 li）；④ 移动树首行 y 569 vs 570（约 1px）；⑤ 深色弹层背景走 Vamis 深色 token（`rgb(24,34,48)` vs Amis `rgb(7,13,20)`，文字一致）；⑥ `borderMode` half/none 映射 Vamis 边框 token；⑦ `themeCss`/`wrapperCustomStyle` 归全局 CustomStyle 管道未接，`modalMode`/`drawer`/`pickerSchema`/`embed` 未接（meta 说明）；Dialog 关闭按钮为 Vamis 原语。
- 验证规格：[2026-12-29 TabsTransferPicker 完成验证](../../../docs/superpowers/specs/component/form/2026-12-29-tabs-transfer-picker-completion-verify.md)；前置批次证据 `.gstack/combo-input-verify-2026-12-23/`。