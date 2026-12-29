---
title: 事件动作
outline: deep
---

# 事件动作

::: info 实现进度 95% · 进行中
文档章节与示例顺序已对齐 Amis「事件动作」。事件上下文、请求、组件校验与状态、控制流、广播、自定义 JS、浏览器与打印、组件数据公式、监听器去抖与埋点、动作日志均可运行；Vamis 另补 `setState` 兼容别名。JSON 与 YAML 同等有效。
:::

上一节我们介绍了如何实现联动，是比较基础和局限的，而事件动作是更简单、更灵活、更高级的用法，可以解决复杂的 UI 交互场景，支持渲染器事件监听和响应设计，无需关心组件层级关系。例如：

- http 请求：发送 http 请求
- 弹窗提示：执行弹窗、抽屉打开和 toast 提示
- 页面跳转：页面链接跳转
- 浏览器相关：回退、前进、后退、刷新
- 刷新组件：联动刷新表单数据，即数据重新加载
- 组件状态：控制指定组件的显示/隐藏、启用/禁用、展示态/编辑态
- 组件特性动作：执行指定组件的专有动作，例如执行表单的提交动作
- 组件数据：更新指定组件的数据域
- 广播：多个组件监听同一个事件做出不同响应
- JS 脚本：通过编写 JS 代码片段实现所需逻辑，同时支持 JS 代码内执行动作
- 逻辑编排：条件、循环、排他、并行

## 基本使用

### onEvent

通过`onEvent`属性实现渲染器事件与响应动作的绑定。`onEvent`内配置事件和动作映射关系，`actions`是事件对应的响应动作的集合。

```javascript
{
  "type": "button",
  "label": "尝试点击、鼠标移入/移出",
  "level": "primary",
  "onEvent": {
    "click": { // 监听点击事件
      "actions": [ // 执行的动作列表
        {
          "actionType": "toast", // 执行toast提示动作
          "args": { // 动作参数
            "msgType": "info",
            "msg": "派发点击事件"
          }
        }
      ]
    },
    "mouseenter": { // 监听鼠标移入事件
      "actions": [
        {
          "actionType": "toast",
          "args": {
            "msgType": "info",
            "msg": "派发鼠标移入事件"
          }
        }
      ]
    },
    "mouseleave": { // 监听鼠标移出事件
      "actions": [
        {
          "actionType": "toast",
          "args": {
            "msgType": "info",
            "msg": "派发鼠标移出事件"
          }
        }
      ]
    }
  }
}
```

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "尝试点击、鼠标移入/移出",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "派发点击事件"
              }
            }
          ]
        },
        "mouseenter": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "派发鼠标移入事件"
              }
            }
          ]
        },
        "mouseleave": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "派发鼠标移出事件"
              }
            }
          ]
        }
      }
    }
  ]
}
```

### 上下文

执行动作时，可以通过`${event.data}`获取事件对象的数据、通过`${__rendererData}`获取组件当前数据域，例如：

```schema
{
  "type": "page",
  "data": {
    "p1": "p1"
  },
  "body": {
    "type": "form",
    "debug": true,
    "api": {
      "url": "/api/mock2/form/saveForm",
      "method": "post",
      "data": {
        "&": "$$",
        "job": "coder"
      }
    },
    "data": {
      "job": "hr"
    },
    "body": [
      {
        "type": "alert",
        "body": "监听姓名值变化，执行动作时读取输入的内容；监听年龄值变化，执行动作时读取input-text组件当前数据域（表单数据）",
        "level": "info",
        "className": "mb-1"
      },
      {
        "type": "input-text",
        "name": "name",
        "label": "姓名：",
        "onEvent": {
          "change": {
            "actions": [
              {
                "actionType": "toast",
                "args": {
                  "msg": "${name}"
                }
              }
            ]
          }
        }
      },
      {
        "type": "input-text",
        "name": "age",
        "label": "年龄：",
        "onEvent": {
          "change": {
            "actions": [
              {
                "actionType": "toast",
                "args": {
                  "msg": "${__rendererData|json:2}"
                }
              }
            ]
          }
        }
      }
    ],
    "onEvent": {
      "submitSucc": {
        "actions": [
          {
            "actionType": "toast",
            "args": {
              "msg": "${event.data|json:2}"
            }
          },
          {
            "actionType": "toast",
            "args": {
              "msg": "${__rendererData|json:2}"
            }
          }
        ]
      }
    }
  }
}
```

### 运行日志

默认不输出动作日志。与 Amis 一样，可以用下面三种方式开启：

```javascript
// 1. 当前嵌入实例的 env
vamis.embed('#root', schema, {}, { enableVamisDebug: true })

// 2. 当前页面全局开启
window.enableVamisDebug = true

// 3. 或在 URL 上临时加 ?vamisDebug=1
```

Vamis 也保留 `env.debug: true` 作为简写。日志按动作分组，只包含求值后的参数、公开数据和结束事件；不展开完整 schema 或 Scope 内部字段，没有实际处理器的普通 Button 空动作不会记日志。

注意：表单上的 `schema.debug: true` 只显示**表单数据域**，不会开启动作日志。

```
[vamis] run action ajax
  [ajax] action args, data {api: {…}, …}, {…}
  [ajax] action end event {type: 'click', prevented: false, stopped: false, …}
```

事件对象里的数据可以作为后续动作参数；日志只用于调试，不要把生产环境中的敏感数据交给 `env.debug`。

## 分类

事件包含`渲染器事件`和`广播事件`。

- 渲染器事件，由具体的渲染器组件提供，每个渲染器组件暴露的事件可以查看具体的[组件文档的事件表](/components/page#事件表)；
- 广播事件，即自定义事件，可以自定义派发的事件名称`eventName`，其他渲染器可以监听该自定义事件并配置响应动作。

动作包含`通用动作`、`组件动作`、`广播动作`、`自定义动作`，可以通过配置`actionType`来指定具体执行什么动作。

## 发送 http 请求

通过配置`actionType: 'ajax'`实现 http 请求发送，该动作需实现 `env.fetcher` 请求器。

```schema
{
  "type": "page",
  "data": {
    "name": "lll"
  },
  "body": [
    {
      "type": "button",
      "id": "b_001",
      "label": "发送 Ajax 请求",
      "level": "primary",
      "confirmText": "确认要发出这个请求？",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "ajax",
              "api": {
                "url": "/api/mock2/form/saveForm?name=${name}",
                "method": "post",
                "responseData": {
                  "resId": "${id}"
                },
                "messages": {
                  "success": "成功了！欧耶",
                  "failed": "失败了呢。。"
                }
              },
              "data": {
                "age": 18
              }
            },
            {
              "actionType": "toast",
              "expression": "${event.data.responseResult.responseStatus === 0}",
              "args": {
                "msg": "${event.data.responseResult|json:2}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

### 静默模式


当配置`silent: true`时，请求完成后不会弹出提示信息。

```schema
{
  "type": "page",
  "data": {
    "name": "lll"
  },
  "body": [
    {
      "type": "button",
      "id": "b_001",
      "label": "发送 Ajax 请求（静默模式）",
      "level": "primary",
      "confirmText": "确认要发出这个请求？",
      "className": "m",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "ajax",
              "api": {
                "url": "/api/amis-mock/initData",
                "method": "post",
                "messages": {
                  "success": "成功了！欧耶",
                  "failed": "失败了呢。。"
                },
                "silent": true
              },
              "data": {
                "age": 18
              }
            },
            {
              "actionType": "toast",
              "expression": "${event.data.responseResult.responseStatus === 0}",
              "args": {
                "msg": "${event.data.responseResult|json:2}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

### 可读取的数据


请求配置中可读取的数据包含事件源所在数据域和动作执行产生的数据。可以通过`api.data`配置数据映射来读取所需数据。例如：

- 取所在数据域的数据：通过`"name": "${name}", "email": "${email}"`来映射表单校验数据（只适用于事件源在表单内的情况）
- 取动作产生的数据：通过`"name": "${event.data.validateResult.payload.name}", "email": "${event.data.validateResult.payload.email}"`来映射表单校验数据，这种是获取前面表单校验动作的校验结果数据。通过`"&": "${event.data.validateResult.payload}"`展开表单校验数据，结果相同，这是一个数据映射小技巧

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "表单外的校验按钮",
      "className": "mb-2",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "form_validate",
              "outputVar": "validateResult",
              "actionType": "validate"
            },
            {
              "outputVar": "responseResult",
              "actionType": "ajax",
              "api": {
                "method": "post",
                "url": "/api/mock2/form/saveForm",
                "data": {
                  "name": "${name}",
                  "email": "${email}"
                }
              }
            }
          ]
        }
      },
      "id": "u:bd7adb583ec8"
    },
    {
      "type": "form",
      "id": "form_validate",
      "body": [
        {
          "type": "input-text",
          "name": "name",
          "label": "姓名：",
          "required": true,
          "id": "u:fbbc02500df6"
        },
        {
          "name": "email",
          "type": "input-text",
          "label": "邮箱：",
          "required": true,
          "validations": {
            "isEmail": true
          },
          "id": "u:830d0bad3e6a"
        }
      ],
      "actions": [
        {
          "type": "button",
          "label": "表单内的校验按钮",
          "level": "primary",
          "onEvent": {
            "click": {
              "actions": [
                {
                  "componentId": "form_validate",
                  "outputVar": "validateResult",
                  "actionType": "validate"
                },
                {
                  "outputVar": "responseResult",
                  "actionType": "ajax",
                  "api": {
                    "method": "post",
                    "url": "/api/mock2/form/saveForm",
                    "data": {
                      "name": "${name}",
                      "email": "${email}"
                    }
                  }
                }
              ]
            }
          },
          "id": "u:bd7adb583ec8"
        }
      ]
    }
  ],
  "id": "u:d79af3431de1"
}
```

**动作属性**

| 属性名   | 类型                                | 默认值 | 说明                      |
| -------- | ----------------------------------- | ------ | ------------------------- |
| api      | [API](/types/api)      | -      | 接口配置                  |
| options  | `object`                            | -      | 其他配置                  |
| messages | `{success: string, failed: string}` | -      | 请求成功/失败后的提示信息 |

**其他属性**

| 属性名    | 类型     | 默认值 | 说明                                                                          |
| --------- | -------- | ------ | ----------------------------------------------------------------------------- |
| outputVar | `string` | -      | 请求响应结果缓存在`${event.data.responseResult}`或`${event.data.{outputVar}}` |

请求响应结果的结构如下：

```javascript
{
  // 状态码
  "responseStatus": 0,
  // 响应数据
  "responseData": {
    "xxx": "xxx"
  },
  // 响应消息
  "responseMsg": "ok"
}
```


### outputVar 通用说明（所有动作可用）

不仅 `ajax` 和弹窗动作，任意动作节点都可以写 `outputVar` 把本步结果存到事件数据上下文供后续动作读取（`event.data.{outputVar}`）：

- 若动作自身未写入 `outputVar`，则写入该动作的返回结果；动作无显式返回值时写入 `true` 表示已执行。不写 `outputVar` 时不会额外添加任何变量。
- 已有专用输出的动作保持原默认值与格式不变：`ajax`（默认 `responseResult`）、`validate`（`validateResult`）、`submit`（`submitResult`）、`validateFormItem`（`validateFormItemResult`）、`dialog`（`dialogResponse`）、`drawer`（`drawerResponse`）。例如 `dialog` 开启 `waitForAction` 后写 `outputVar: "myDlg"`，得到的就是 `{ confirmed, value }`，不会被其它默认值覆盖。

## 弹窗

### 打开弹窗（模态）

通过配置`actionType: 'dialog'`实现 Dialog 弹窗。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "className": "ml-2",
      "label": "打开弹窗（模态）",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "dialog",
              "dialog": {
                "type": "dialog",
                "title": "模态弹窗",
                "id": "dialog_001",
                "data": {
                  "myage": "22"
                },
                "body": [
                  {
                    "type": "tpl",
                    "tpl": "<p>对，你打开了模态弹窗</p>",
                    "inline": false
                  },
                  {
                    "type": "input-text",
                    "name": "myname",
                    "mode": "horizontal",
                    "onEvent": {
                      "change": {
                        "actions": [
                          {
                            "actionType": "confirm",
                            "componentId": "dialog_001"
                          }
                        ]
                      }
                    }
                  }
                ],
                "onEvent": {
                  "confirm": {
                    "actions": [
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "confirm"
                        }
                      }
                    ]
                  },
                  "cancel": {
                    "actions": [
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "cancel"
                        }
                      }
                    ]
                  }
                }
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性**

| 属性名        | 类型                    | 默认值 | 说明                                                                                                 |
| ------------- | ----------------------- | ------ | ---------------------------------------------------------------------------------------------------- |
| dialog        | `string`/`DialogObject` | -      | 指定弹框内容，格式可参考[Dialog](/components/dialog)                                            |
| waitForAction | `boolean`               | -      | 是否等待弹窗响应，开启后将等待弹窗操作                                                               |
| outputVar     | `string`                | -      | 输出数据变量名, 输出数据格式为 `{confirmed: boolean; value: any[]}`，当 `waitForAction` 开启时才有用 |

### 关闭弹窗（模态）

通过配置`actionType: 'closeDialog'`实现关闭当前弹窗；附加配置`componentId`可以实现关闭指定弹窗。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "id": "b_003",
      "label": "打开弹窗（模态）",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "dialog",
              "dialog": {
                "type": "dialog",
                "id": "dialog_002",
                "title": "模态弹窗",
                "body": [
                  {
                    "type": "button",
                    "label": "打开子弹窗，然后关闭它的父亲",
                    "onEvent": {
                      "click": {
                        "actions": [
                          {
                            "actionType": "dialog",
                            "dialog": {
                              "type": "dialog",
                              "title": "模态子弹窗",
                              "body": [
                                {
                                  "type": "button",
                                  "label": "关闭指定弹窗（关闭父弹窗）",
                                  "onEvent": {
                                    "click": {
                                      "actions": [
                                        {
                                          "actionType": "closeDialog",
                                          "componentId": "dialog_002"
                                        }
                                      ]
                                    }
                                  }
                                }
                              ]
                            }
                          }
                        ]
                      }
                    }
                  },
                  {
                    "type": "button",
                    "label": "关闭当前弹窗",
                    "className": "ml-2",
                    "onEvent": {
                      "click": {
                        "actions": [
                          {
                            "actionType": "closeDialog"
                          }
                        ]
                      }
                    }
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

**其他属性**

| 属性名      | 类型     | 默认值 | 说明            |
| ----------- | -------- | ------ | --------------- |
| componentId | `string` | -      | 指定弹框组件 id |

### 打开抽屉（模态）

通过配置`actionType: 'drawer'`实现 Drawer 抽屉打开。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "id": "b_004",
      "level": "primary",
      "label": "打开抽屉（模态）",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "drawer",
              "drawer": {
                "type": "drawer",
                "title": "模态抽屉",
                "body": [
                  {
                    "type": "tpl",
                    "tpl": "<p>对，你打开了模态抽屉</p>",
                    "inline": false
                  }
                ],
                "onEvent": {
                  "confirm": {
                    "actions": [
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "confirm"
                        }
                      }
                    ]
                  },
                  "cancel": {
                    "actions": [
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "cancel"
                        }
                      }
                    ]
                  }
                }
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性**

| 属性名        | 类型                    | 默认值 | 说明                                                                                                 |
| ------------- | ----------------------- | ------ | ---------------------------------------------------------------------------------------------------- |
| drawer        | `string`/`DrawerObject` | -      | 指定弹框内容，格式可参考[Drawer](/components/drawer)                                            |
| waitForAction | `boolean`               | -      | 是否等待弹窗响应，开启后将等待弹窗操作                                                               |
| outputVar     | `string`                | -      | 输出数据变量名, 输出数据格式为 `{confirmed: boolean; value: any[]}`，当 `waitForAction` 开启时才有用 |

### 关闭抽屉（模态）

通过配置`actionType: 'closeDrawer'`实现关闭当前抽屉；附加配置`componentId`可以实现关闭指定抽屉。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "打开抽屉（模态）",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "drawer",
              "drawer": {
                "type": "drawer",
                "id": "drawer_1",
                "title": "模态抽屉",
                "body": [
                  {
                    "type": "button",
                    "label": "打开子抽屉，然后关闭它的父亲",
                    "onEvent": {
                      "click": {
                        "actions": [
                          {
                            "actionType": "drawer",
                            "drawer": {
                              "type": "drawer",
                              "title": "模态子抽屉",
                              "body": [
                                {
                                  "type": "button",
                                  "label": "关闭指定抽屉(关闭父抽屉)",
                                  "onEvent": {
                                    "click": {
                                      "actions": [
                                        {
                                          "actionType": "closeDrawer",
                                          "componentId": "drawer_1"
                                        }
                                      ]
                                    }
                                  }
                                }
                              ]
                            }
                          }
                        ]
                      }
                    }
                  },
                  {
                    "type": "button",
                    "label": "关闭当前抽屉",
                    "className": "ml-2",
                    "onEvent": {
                      "click": {
                        "actions": [
                          {
                            "actionType": "closeDrawer"
                          }
                        ]
                      }
                    }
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

**其他属性**

| 属性名      | 类型     | 默认值 | 说明            |
| ----------- | -------- | ------ | --------------- |
| componentId | `string` | -      | 指定抽屉组件 id |

### 打开确认弹窗

通过配置`actionType: 'confirmDialog'`打开确认对话框。确认对话框弹出后，如果选择取消操作，将不会执行该动作后面的动作。如下面的例子，点击确认之后将弹出`toast`提示，点击取消则不会提示。

**普通文本内容**

动作需要实现 env.confirm: (msg: string, title?: string) => boolean | Promise&lt;boolean&gt;。

```schema
{
  "type": "page",
  "data": {
    "title": "操作确认",
    "msg": "要删除它吗？"
  },
  "body": [
    {
      "type": "button",
      "label": "确认对话框（模态）",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "confirmDialog",
              "dialog": {
                "title": "${title}",
                "msg": "<span style=\"color:red\">${msg}</span>"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msg": "确认ok啦！"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**自定义弹窗内容**

可以通过`body`像配置弹窗一样配置确认弹窗的内容。

```schema
{
  "type": "page",
  "data": {
    "title": "操作确认",
    "msg": "确认提交吗？"
  },
  "body": [
    {
      "type": "button",
      "label": "自定义确认对话框（模态）",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "confirmDialog",
              "dialog": {
                "type": "dialog",
                "title": "${title}",
                "confirmText": "确认",
                "cancelText": "取消",
                "confirmBtnLevel": "primary",
                "data": {
                  "&": "$$",
                  "title": "确认"
                },
                "body": [
                  {
                    "type": "form",
                    "initApi": "/api/mock2/form/initData",
                    "title": "编辑用户信息",
                    "body": [
                      {
                        "type": "input-text",
                        "name": "name",
                        "label": "姓名"
                      },
                      {
                        "type": "input-text",
                        "name": "email",
                        "label": "邮箱"
                      },
                      {
                        "type": "tpl",
                        "tpl": "${msg}"
                      }
                    ]
                  }
                ]
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msg": "确认ok啦！"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性**

| 属性名 | 类型                          | 默认值 | 说明                                                                |
| ------ | ----------------------------- | ------ | ------------------------------------------------------------------- |
| dialog | {msg:`string`}/`DialogObject` | -      | 指定弹框内容。自定义弹窗内容可参考[Dialog](/components/dialog) |

### 提示对话框

通过配置`actionType: 'alert'`打开提示对话框，该对话框只有确认按钮。该动作需要实现 env.alert: (msg: string) => void。

```schema
{
  "type": "page",
  "data": {
    "msg": "去吃饭了"
  },
  "body": [
    {
      "type": "button",
      "label": "提示对话框（模态）",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "alert",
              "dialog": {
                "title": "提示",
                "msg": "<a href=\"http://www.baidu.com\" target=\"_blank\">${msg}~</a>"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性**

| 属性名 | 类型                             | 默认值                       | 说明       |
| ------ | -------------------------------- | ---------------------------- | ---------- |
| dialog | {title:`string`<br>msg:`string`} | {title: '系统提示', msg: ''} | 对话框配置 |

### toast 提示

通过配置`actionType: 'toast'`实现弹出 toast 提示，该动作需实现 env.notify(type: ToastLevel, msg: string, conf?: ToastConf) => void 方法。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "警告",
      "level": "warning",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "warning",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "top-right"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "成功",
      "level": "success",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "success",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "top-right"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "错误",
      "level": "danger",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "error",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "top-right"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "提示",
      "level": "info",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "top-right"
              }
            }
          ]
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "<br>"
    },
    {
      "type": "button",
      "label": "左上",
      "className": "mr-2 mt-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "top-left"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "中上",
      "className": "mr-2 mt-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "top-center"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "右上",
      "className": "mt-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "top-right"
              }
            }
          ]
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "<br>"
    },
    {
      "type": "button",
      "label": "屏幕的中央",
      "className": "ml-10 mt-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "center"
              }
            }
          ]
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "<br>"
    },
    {
      "type": "button",
      "label": "左下",
      "className": "mr-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "bottom-left"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "中下",
      "className": "mr-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "bottom-center"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "右下",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "我是全局警告消息，可以配置不同类型和弹出位置~",
                "position": "bottom-right"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名      | 类型      | 默认值                                  | 说明                                                                                             |
| ----------- | --------- | --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| msgType     | `string`  | `"info"`                                | 消息类型 `info\|success\|error\|warning`                                                         |
| msg         | `string`  | -                                       | 消息内容                                                                                         |
| position    | `string`  | `top-center（移动端为center）`          | 提示显示位置 `top-right\|top-center\|top-left\|bottom-center\|bottom-left\|bottom-right\|center` |
| closeButton | `boolean` | `false`                                 | 是否展示关闭按钮                                                                                 |
| showIcon    | `boolean` | `true`                                  | 是否展示图标                                                                                     |
| timeout     | `number`  | `5000（error类型为6000，移动端为3000）` | 持续时间                                                                                         |

## 跳转链接

通过配置`actionType: 'url'`或`actionType: 'link'`实现链接跳转，该动作需实现 env.jumpTo(to: string, action?: any) => void 方法。

### 打开页面

```schema
{
  "type": "page",
  "data": {
    "myname": "lvxj",
    "myjon": "player"
  },
  "body": [
    {
      "type": "button",
      "label": "百度一下",
      "level": "primary",
      "className": "ml-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "url",
              "args": {
                "url": "http://www.baidu.com",
                "blank": true,
                "params": {
                  "name": "jack",
                  "jon": "${myjon}"
                },
                "name": "${myname}",
                "age": 18
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名 | 类型      | 默认值  | 说明                                                       |
| ------ | --------- | ------- | ---------------------------------------------------------- |
| url    | `string`  | -       | 按钮点击后，会打开指定页面。可用 `${xxx}` 取值             |
| blank  | `boolean` | `false` | 如果为 `true` 将在新 tab 页面打开                          |
| params | `object`  | -       | 页面参数`{key:value}`，支持数据映射，`>` |

### 打开单页

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "跳转至「表达式」",
      "level": "primary",
      "className": "ml-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "link",
              "args": {
                "link": "./expression"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名     | 类型     | 默认值 | 说明                                                                                                                          |
| ---------- | -------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| link       | `string` | `link` | 用来指定跳转地址，跟 url 不同的是，这是单页跳转方式，不会渲染浏览器，请指定 Vamis 平台内的页面。可用 `${xxx}` 取值             |
| params     | `object` | -      | 页面参数`{key:value}`，支持数据映射，`>`                                                                     |
| targetType | `string` | `page` | 默认为内容区打开`page`，可设置为新窗口打开`blank`，当前页签打开`self`，`blank\|self` 方式会重新渲染浏览器`>` |

## 浏览器

### 浏览器回退

通过配置`actionType: 'goBack'`实现页面回退。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "回退",
      "level": "primary",
      "className": "ml-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "goBack"
            }
          ]
        }
      }
    }
  ]
}
```

### 前进/后退到指定页面

通过配置`actionType: 'goPage'`实现浏览器页面的前进/后退。只有当历史记录中存在目标页面时才会生效。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "后退到上上个页面",
      "level": "primary",
      "className": "ml-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "goPage",
              "args": {
                "delta": -2
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名 | 类型     | 默认值 | 说明 |
| ------ | -------- | ------ | ---- |
| delta  | `string` | `0`    | 位置 |

### 浏览器刷新

通过配置`actionType: 'refresh'`实现浏览器刷新。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "刷新页面",
      "level": "primary",
      "className": "ml-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "refresh"
            }
          ]
        }
      }
    }
  ]
}
```

## 复制

通过配置`actionType: 'copy'`和复制属性实现文本的复制操作，该动作需实现 env.copy(contents: string, options?: any) => void 方法。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "复制一段文本",
      "level": "primary",
      "className": "mr-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "copy",
              "args": {
                "content": "http://www.baidu.com"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "复制一段富文本",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "copy",
              "args": {
                "copyFormat": "text/html",
                "content": "<a href='http://www.baidu.com'>link</a> <b>bold</b>"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名     | 类型                                 | 默认值 | 说明                               |
| ---------- | ------------------------------------ | ------ | ---------------------------------- |
| copyFormat | `string`                             | -      | 复制格式                           |
| content    | [模板](/concepts/template) | -      | 指定复制的内容。可用 `${xxx}` 取值 |

## 打印

打印页面中的某个组件，对应的组件需要配置 `id`，如果要打印多个，可以使用 `"ids": ["x", "y"]` 来打印多个组件，只支持主要是容器类组件 `crud`、`crud2`、`form`、`table`、`wrapper`、`container`、`flex`、`grid`、`grid2d`、`tableview`

> breaking：在 6.2.0 版本中配置是 testid，但这个配置会导致性能问题，所以新版使用 id 作为标识。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "打印",
      "level": "primary",
      "className": "mr-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "print",
              "args": {
                "id": "mycrud"
              }
            }
          ]
        }
      }
    },
    {
      "type": "crud",
      "api": "/api/mock2/sample",
      "id": "mycrud",
      "syncLocation": false,
      "columns": [
        {
          "name": "id",
          "label": "ID"
        },
        {
          "name": "engine",
          "label": "Rendering engine"
        },
        {
          "name": "browser",
          "label": "Browser"
        },
        {
          "name": "platform",
          "label": "Platform(s)"
        },
        {
          "name": "version",
          "label": "Engine version"
        },
        {
          "name": "grade",
          "label": "CSS grade"
        }
      ]
    }
  ]
}
```

| 属性名  | 类型       | 默认值 | 说明              |
| ------- | ---------- | ------ | ----------------- |
| testid  | `string`   |        | 组件的 testid     |
| testids | `string[]` | -      | 多个组件的 testid |

## 发送邮件

通过配置`actionType: 'email'`和邮件属性实现发送邮件操作。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "发送邮件",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "email",
              "args": {
                "to": "vamis@example.com",
                "cc": "baidu@baidu.com",
                "subject": "这是邮件主题",
                "body": "这是邮件正文"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名  | 类型     | 默认值 | 说明                           |
| ------- | -------- | ------ | ------------------------------ |
| to      | `string` | -      | 收件人邮箱，可用 ${xxx} 取值   |
| cc      | `string` | -      | 抄送邮箱，可用 ${xxx} 取值     |
| bcc     | `string` | -      | 匿名抄送邮箱，可用 ${xxx} 取值 |
| subject | `string` | -      | 邮件主题，可用 ${xxx} 取值     |
| body    | `string` | -      | 邮件正文，可用 ${xxx} 取值     |

## 更新事件上下文数据

修改 `event.data` 对象中的数据，修改后，后续的动作中可以引用，及时生效，不像更新组件上下文数据是个异步操作。可以用来临时存储数据。

```schema
{
  "type": "page",
  "title": "获取页面标题并弹出",
  "body": [
    {
      "type": "button",
      "className": "ml-2",
      "label": "toast 页面标题",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setEventData",
              "args": {
                "key": "title",
                "value": "页面标题：${window:document[title]}"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msg": "${title}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 等待

通过配置`actionType: 'wait'`，等待指定时间（`args.time` 毫秒数）后执行后续动作。

```schema
{
  "type": "page",
  "title": "3 秒后 toast 页面标题",
  "body": [
    {
      "type": "button",
      "className": "ml-2",
      "label": "toast 页面标题",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "wait",
              "args": {
                "time": 3000
              }
            },
            {
              "actionType": "setEventData",
              "args": {
                "key": "title",
                "value": "页面标题：${window:document[title]}"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msg": "${title}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名 | 类型     | 默认值 | 说明                 |
| ------ | -------- | ------ | -------------------- |
| time   | `number` | -      | 等待时间，单位是毫秒 |

## 自定义 JS

通过配置`actionType: 'custom'`实现自定义 JS。字符串脚本仅在 `env.trusted: true` 时执行，文档预览默认开启，正式 SDK 默认关闭。JS 中可以访问以下对象和方法：

- context，渲染器上下文
- doAction() 动作执行方法，用于调用任何 actionType 指定的动作
- event，事件对象，可以调用 setData()、stopPropagation()、preventDefault()分别实现事件上下文设置、动作干预、事件干预，可以通过 event.data 获取事件上下文

自定义函数签名： `script:(context,doAction,event)=>{}`

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "发送一个 http 请求",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "custom",
              "script": "doAction({actionType: 'ajax', args: {api: '/api/mock2/form/saveForm'}});\n //event.stopPropagation();"
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性**

| 属性名 | 类型                | 默认值 | 说明                                                                                                                                            |
| ------ | ------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| script | `string`/`function` | -      | 自定义 JS 脚本代码，代码内可以通过调用`doAction`执行任何[动作](/concepts/event-action#动作) ，通过事件对象`event`可以实现事件动作干预 |

### 支持异步


- 方式一：通过返回 Promise 实例的方式

```schema
{
  "type": "page",
  "body": [
    {
      "type": "form",
      "title": "表单",
      "body": [
        {
          "label": "编号",
          "type": "input-text",
          "name": "pId",
          "id": "u:e47e2c8e6be8",
          "mode": "horizontal",
          "addOn": {
            "label": "自动获取",
            "type": "button",
            "onEvent": {
              "click": {
                "actions": [
                  {
                    "componentId": "u:52cd013e120f",
                    "actionType": "disabled"
                  },
                  {
                    "script": "return new Promise((resolve, reject) => {setTimeout(() => {event.setData({...event.data, pId: '01027359'});resolve();}, 3000)})",
                    "actionType": "custom"
                  },
                  {
                    "componentId": "u:e47e2c8e6be8",
                    "args": {
                      "value": "${pId}"
                    },
                    "actionType": "setValue"
                  },
                  {
                    "componentId": "u:52cd013e120f",
                    "actionType": "enabled"
                  }
                ],
                "weight": 0
              }
            },
            "id": "u:52cd013e120f"
          }
        }
      ],
      "apiFromAPICenter": false,
      "id": "u:76203156676b"
    }
  ]
}
```

- 方式二：通过返回 Thunk 的方式

```schema
{
  "type": "page",
  "body": [
    {
      "type": "form",
      "title": "表单",
      "body": [
        {
          "label": "编号",
          "type": "input-text",
          "name": "pId",
          "id": "u:e47e2c8e6be7",
          "mode": "horizontal",
          "addOn": {
            "label": "自动获取",
            "type": "button",
            "onEvent": {
              "click": {
                "actions": [
                  {
                    "componentId": "u:52cd013e120e",
                    "actionType": "disabled"
                  },
                  {
                    "script": "return (callback) => { setTimeout(() => {event.setData({...event.data, pId: '01027359' });callback();}, 3000) };",
                    "actionType": "custom"
                  },
                  {
                    "componentId": "u:e47e2c8e6be7",
                    "args": {
                      "value": "${pId}"
                    },
                    "actionType": "setValue"
                  },
                  {
                    "componentId": "u:52cd013e120e",
                    "actionType": "enabled"
                  }
                ],
                "weight": 0
              }
            },
            "id": "u:52cd013e120e"
          }
        }
      ],
      "apiFromAPICenter": false,
      "id": "u:76203156676a"
    }
  ]
}
```

### 存储数据

有时在执行自定义 JS 的时候，希望该过程中产生的数据可以分享给后面的动作使用，此时可以通过`event.setData()`来实现事件上下文的设置，这样后面动作都可以通过事件上下文来获取共享的数据。

> 注意：直接调用`event.setData()`将修改事件的原有上下文，如果不希望覆盖可以通过`event.setData({...event.data, ...{xxx: xxx}})`来进行数据的合并。

## 触发指定组件动作

通过配置`componentId`或`componentName`来触发指定组件的动作（不配置将调用当前组件自己的动作），组件动作配置通过`args`传入`(>)`，动作参数请查看对应的组件的[动作表](/components/form/index#动作表)，更多示例请查看[组件事件动作示例](../../../examples/event/form)。

### 更新组件数据

更新数据即更新指定组件数据域中的数据（data），通过配置`actionType: 'setValue'`实现组件`数据域变量更新`，通过它可以实现`组件间联动更新`、`数据回填`，更多示例请查看[更新数据示例](../../../examples/action/setdata/form)。

**注意事项**

- 这个动作是异步的，所以不能直接通过`${xxx}`来获取更新后的数据，如果需要请更新事件上下文数据，然后通过`${event.data.xxx}`来获取。
- 数据类型支持范围：`基础类型`、`对象类型`、`数组类型`，数据类型取决于目标组件所需数据值类型
- 目标组件支持范围：`form`、`dialog`、`drawer`、`wizard`、`service`、`page`、`app`、`chart`，以及数据`输入类`组件
- < 2.3.2 及以下版本，虽然更新数据可以实现对组件数据域的更新，但如果更新数据动作的数据值来自前面的异步动作（例如 发送 http 请求、自定义 JS（异步）），则后面的动作只能通过事件变量`${event.data.xxx}`来获取异步动作产生的数据，无法通过当前数据域`${xxx}`直接获取更新后的数据。
- 它的值通常都是对象形式，比如 form 传递的值应该是类似 `{"user": "vamis"}`，这时就会更新表单里的 `user` 字段值为 `@maxid-open/vamis`

```schema
{
  "type": "page",
  "title": "更新表单数据",
  "data": {
    "globalData": {
      "myrole": "法官",
      "mymsg": "该吃饭了!"
    }
  },
  "body": [
    {
      "type": "button",
      "label": "更新",
      "level": "primary",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "form_data",
              "args": {
                "value": "${globalData}"
              }
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "id": "form_data",
      "title": "表单",
      "debug": true,
      "data": {
        "myrole": "预言家",
        "age": "18"
      },
      "initApi": "/api/mock2/form/initData",
      "body": [
        {
          "type": "input-text",
          "label": "角色",
          "name": "myrole",
          "disabled": false,
          "mode": "horizontal"
        },
        {
          "type": "input-text",
          "label": "年龄",
          "name": "age",
          "disabled": false,
          "mode": "horizontal"
        }
      ]
    }
  ]
}
```

### 刷新组件请求

通过配置`actionType: 'reload'`刷新指定组件的数据请求，支持数据容器类组件（`form`、`wizard`、`service`、`page`、`app`、`chart`、`crud`）以及支持动态数据的`输入类`组件，详见组件的`动作表`。更多示例请查看[刷新示例](../../../examples/action/reload/form)。

#### 刷新输入类组件

针对支持远程数据的输入类组件，支持刷新目标组件的数据请求。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "刷新下拉框",
      "className": "mb-2",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "reload",
              "componentId": "select-reload"
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "title": "表单",
      "body": [
        {
          "type": "select",
          "id": "select-reload",
          "name": "select",
          "label": "选项",
          "source": "/api/mock2/form/getOptions?waitSeconds=1"
        }
      ]
    }
  ]
}
```

#### 刷新 CRUD

刷新 CRUD 时，如果配置了`data`，将发送`data`给目标 CRUD 组件，并将该数据合并到目标 CRUD 组件的数据域中，然后触发目标组件的刷新操作，即 CRUD 数据拉取接口将自动追加`data`参数到请求中，更多示例可以查看[CRUD reload](/components/crud#reload)。

```schema
{
  "type": "page",
  "data": {
    "name": "vamis",
    "age": 18,
    "date": "2023-6-6"
  },
  "body": [
    {
      "type": "button",
      "label": "刷新CRUD数据加载请求，同时追加参数",
      "level": "primary",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "crud_reload",
              "actionType": "reload",
              "data": {
                "author": "${author}"
              }
            }
          ]
        }
      }
    },
    {
      "type": "crud",
      "api": "/api/mock2/sample",
      "id": "crud_reload",
      "syncLocation": false,
      "columns": [
        {
          "name": "id",
          "label": "ID"
        },
        {
          "name": "engine",
          "label": "Rendering engine"
        },
        {
          "name": "browser",
          "label": "Browser"
        },
        {
          "name": "platform",
          "label": "Platform(s)"
        },
        {
          "name": "version",
          "label": "Engine version"
        },
        {
          "name": "grade",
          "label": "CSS grade"
        },
        {
          "type": "operation",
          "label": "操作",
          "buttons": [
            {
              "label": "详情",
              "type": "button",
              "level": "link",
              "actionType": "dialog",
              "dialog": {
                "title": "查看详情",
                "body": {
                  "type": "form",
                  "body": [
                    {
                      "type": "input-text",
                      "name": "engine",
                      "label": "Engine"
                    },
                    {
                      "type": "input-text",
                      "name": "browser",
                      "label": "Browser"
                    },
                    {
                      "type": "input-text",
                      "name": "platform",
                      "label": "platform"
                    },
                    {
                      "type": "input-text",
                      "name": "version",
                      "label": "version"
                    },
                    {
                      "type": "control",
                      "label": "grade",
                      "body": {
                        "type": "tag",
                        "label": "${grade}",
                        "displayMode": "normal",
                        "color": "active"
                      }
                    }
                  ]
                }
              }
            },
            {
              "label": "删除",
              "type": "button",
              "level": "link",
              "className": "text-danger",
              "disabledOn": "this.grade === 'A'"
            }
          ]
        }
      ]
    }
  ]
}
```

#### 刷新其他数据容器类组件

刷新容器类组件（`form`、`wizard`、`service`、`page`、`app`、`chart`）时，如果配置了`data`，将发送`data`给目标组件，并将该数据合并到目标组件的数据域中。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "刷新Service数据加载请求，同时把年龄更新为18",
      "level": "primary",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "service_reload",
              "actionType": "reload",
              "data": {
                "age": "18"
              }
            }
          ]
        }
      }
    },
    {
      "type": "service",
      "api": "/api/mock2/form/initData",
      "body": [
        {
          "type": "tpl",
          "tpl": "我的名字：${name}, 我的年龄：${age|default:'-'}",
          "wrapperComponent": "",
          "inline": false
        }
      ],
      "id": "service_reload"
    }
  ]
}
```

#### 获得刷新后的结果

通过配置 outputVar 可以拿到刷新后的结果，例如以下示例，点击按钮后，会串行按顺序刷新 service 1 和 service2， 同时 service2 可以拿到 service1 的返回值。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "刷新Service数据",
      "level": "primary",
      "className": "mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "service_reload",
              "actionType": "reload",
              "outputVar": "service1"
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "service 的数据返回为： ${service1|json:2}"
              }
            },
            {
              "componentId": "service_reload2",
              "actionType": "reload",
              "data": {
                "date": "${service1.date}"
              }
            }
          ]
        }
      }
    },
    {
      "type": "service",
      "api": {
        "method": "get",
        "url": "/api/mock2/form/initData",
        "trackExpression": "none"
      },
      "body": [],
      "initFetch": false,
      "id": "service_reload"
    },
    {
      "type": "service",
      "api": {
        "method": "get",
        "url": "/api/mock2/form/initData?date=${date}",
        "trackExpression": "none"
      },
      "body": [],
      "initFetch": false,
      "id": "service_reload2"
    }
  ]
}
```

**动作属性**

| 属性名    | 类型      | 默认值 | 说明                                                               |
| --------- | --------- | ------ | ------------------------------------------------------------------ |
| resetPage | `boolean` | true   | 当目标组件为 `crud` 时，可以控制是否重置页码，`>` |

**其他属性**

| 属性名      | 类型     | 默认值 | 说明                  |
| ----------- | -------- | ------ | --------------------- |
| componentId | `string` | -      | 指定刷新的目标组件 id |

### 修改组件状态


通过配置`actionType: 'show'`或`'hidden'`或`'enabled'`或`'disabled'`或`'static'`或`'nonstatic'`实现对指定组件的显示、隐藏、启用、禁用，仅支持实现了对应状态控制功能的数据`输入类`组件。

#### 显示与隐藏

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "显示表单",
      "level": "primary",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "show",
              "componentId": "form_hidden"
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "隐藏表单",
      "level": "primary",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "hidden",
              "componentId": "form_hidden"
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "id": "form_hidden",
      "title": "表单",
      "body": [
        {
          "type": "input-text",
          "name": "text",
          "label": "输入框",
          "mode": "horizontal",
          "value": "text"
        }
      ]
    }
  ]
}
```

#### 启用与禁用

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "id": "b_dis",
      "label": "禁用表单",
      "level": "primary",
      "className": "mr-2 mb-2",
      "disabled": true,
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "disabled",
              "componentId": "form_disable"
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "启用表单",
      "level": "primary",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "enabled",
              "componentId": "form_disable"
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "id": "form_disable",
      "title": "表单",
      "body": [
        {
          "type": "input-text",
          "name": "text",
          "label": "输入框",
          "mode": "horizontal",
          "value": "text"
        },
        {
          "type": "group",
          "body": [
            {
              "type": "button",
              "className": "ml-2",
              "label": "禁用【禁用】",
              "level": "primary",
              "onEvent": {
                "click": {
                  "actions": [
                    {
                      "actionType": "disabled",
                      "componentId": "b_dis"
                    }
                  ]
                }
              }
            },
            {
              "type": "button",
              "className": "ml-2",
              "label": "启用【禁用】",
              "level": "primary",
              "onEvent": {
                "click": {
                  "actions": [
                    {
                      "actionType": "enabled",
                      "componentId": "b_dis"
                    }
                  ]
                }
              }
            }
          ]
        }
      ]
    }
  ]
}
```

#### 静态展示与编辑态

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "静态展示表单",
      "level": "primary",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "static",
              "componentId": "form_static"
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "非静态展示表单",
      "level": "primary",
      "className": "mr-2 mb-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "nonstatic",
              "componentId": "form_static"
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "id": "form_static",
      "title": "表单",
      "body": [
        {
          "type": "input-text",
          "name": "text",
          "label": "输入框",
          "mode": "horizontal",
          "value": "text"
        }
      ]
    }
  ]
}
```

**其他属性**

| 属性名      | 类型     | 默认值 | 说明                                 |
| ----------- | -------- | ------ | ------------------------------------ |
| componentId | `string` | -      | 指定启用/禁用/显示/隐藏的目标组件 id |

### 执行目标组件的动作

例如，点击按钮后，切换选项卡。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "选中选项卡2",
      "level": "primary",
      "className": "mr-3 mb-3",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "changeActiveKey",
              "componentId": "tabs-change-receiver",
              "args": {
                "activeKey": 2
              }
            }
          ]
        }
      }
    },
    {
      "id": "tabs-change-receiver",
      "type": "tabs",
      "mode": "line",
      "tabs": [
        {
          "title": "选项卡1",
          "body": "选项卡内容1"
        },
        {
          "title": "选项卡2",
          "body": "选项卡内容2"
        },
        {
          "title": "选项卡3",
          "body": "选项卡内容3"
        }
      ]
    }
  ]
}
```

## 触发广播

通过配置`actionType: 'broadcast'`实现触发一个广播。监听器按 `weight` 从大到小执行；每个 `VamisRoot` 使用独立总线。

```schema
{
  "type": "page",
  "body": [
    {
      "name": "role",
      "type": "select",
      "label": "广播一下",
      "mode": "row",
      "options": [
        {
          "label": "海贼王的男人",
          "value": "路飞"
        },
        {
          "label": "海上华佗",
          "value": "乔巴"
        },
        {
          "label": "海上食神",
          "value": "山治"
        }
      ],
      "onEvent": {
        "change": {
          "actions": [
            {
              "actionType": "broadcast",
              "args": {
                "eventName": "broadcast_1"
              },
              "data": {
                "myrole": "${role}",
                "age": 18
              }
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "id": "form_001",
      "title": "表单1（优先级低）",
      "name": "sub-form1",
      "body": [
        {
          "type": "input-text",
          "label": "昵称",
          "name": "myname",
          "disabled": false,
          "mode": "horizontal"
        }
      ],
      "onEvent": {
        "broadcast_1": {
          "actions": [
            {
              "actionType": "reload",
              "componentId": "form_001",
              "data": {
                "myname": "${myrole}"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "表单1刷新完成"
              }
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "name": "form2",
      "id": "form_002",
      "title": "表单2（优先级中）",
      "body": [
        {
          "type": "input-text",
          "label": "角色",
          "name": "myrole",
          "disabled": false,
          "mode": "horizontal"
        },
        {
          "type": "input-text",
          "label": "年龄",
          "name": "age",
          "disabled": false,
          "mode": "horizontal"
        }
      ],
      "onEvent": {
        "broadcast_1": {
          "weight": 2,
          "actions": [
            {
              "actionType": "reload",
              "componentId": "form_002",
              "data": {
                "myrole": "${myrole}",
                "age": "${age}"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "表单2刷新完成"
              }
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "name": "form3",
      "id": "form_003",
      "title": "表单3（优先级高）",
      "body": [
        {
          "type": "input-text",
          "id": "form_003_text_01",
          "label": "职业",
          "name": "job",
          "disabled": false,
          "mode": "horizontal"
        }
      ],
      "api": "/api/form/form3",
      "onEvent": {
        "broadcast_1": {
          "weight": 3,
          "actions": [
            {
              "actionType": "reload",
              "componentId": "form_003",
              "data": {
                "job": "${myrole}"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "表单3刷新完成"
              }
            }
          ]
        }
      }
    }
  ]
}
```

**动作属性（args）**

> `< 2.3.2 及以下版本`，以下属性与 args 同级。

| 属性名    | 类型     | 默认值 | 说明                                             |
| --------- | -------- | ------ | ------------------------------------------------ |
| eventName | `string` | -      | 广播动作对应的自定义事件名称，用于广播事件的监听 |

**其他属性**

| 属性名 | 类型     | 默认值 | 说明                                                     |
| ------ | -------- | ------ | -------------------------------------------------------- |
| weight | `number` | 0      | 可以通过配置动作执行优先级来控制所有监听者的动作执行顺序 |

## 注册自定义动作

除了内置动作，还可以通过同一张注册表扩展动作。处理器接收动作与当前上下文，无需模拟 Amis 的 React 类接口。

```javascript
import { registerAction } from '@maxid-open/vamis-core'

registerAction('my-action', async (action, ctx) => {
  const { param1, param2 } = action.args || {}
  ctx.env.notify('info', `${param1} ${param2}`)
})
```

### 从外部触发

JS SDK 的 `doAction` 走同一张动作表：

```javascript
const scoped = vamis.embed('#root', schema)
scoped.doAction({ actionType: 'toast', msg: '外部触发' })
```

# 编排动作

通过配置不同的逻辑动作实现动作编排，支持嵌套。

## 条件

通过配置`expression: 表达式或ConditionBuilder组合条件`来实现条件逻辑。

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "data": {
      "expression": "okk",
      "name": "vamis",
      "features": [
        "flexible",
        "powerful"
      ],
      "tool": "vamis-editor",
      "platform": "vamis",
      "detail": {
        "version": "2.8.0",
        "github": "https://github.com/maxid/vamis"
      }
    },
    "body": [
      {
        "type": "button",
        "label": "符合条件的执行",
        "level": "primary",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "toast",
                "args": {
                  "msgType": "success",
                  "msg": "expression表达式 ok~"
                },
                "expression": "expression === \"okk\""
              },
              {
                "actionType": "toast",
                "args": {
                  "msg": "1"
                },
                "expression": "expression === \"nono\""
              },
              {
                "actionType": "toast",
                "args": {
                  "msgType": "success",
                  "msg": "conditin-builder条件组合 也ok~"
                },
                "expression": {
                  "id": "b6434ead40cc",
                  "conjunction": "and",
                  "children": [
                    {
                      "id": "e92b93840f37",
                      "left": {
                        "type": "field",
                        "field": "name"
                      },
                      "op": "equal",
                      "right": "vamis"
                    },
                    {
                      "id": "3779845521db",
                      "left": {
                        "type": "field",
                        "field": "features"
                      },
                      "op": "select_any_in",
                      "right": "${[LAST(features)]}"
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
}
```

**其他属性**

| 属性名     | 类型                                        | 默认值 | 说明                         |
| ---------- | ------------------------------------------- | ------ | ---------------------------- |
| expression | `boolean`\|[表达式](../concepts/expression) | -      | 执行条件，不设置表示默认执行 |

## 循环

通过配置`actionType: 'loop'`实现循环逻辑。

### 单层循环

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "data": {
      "loopName": "loopData",
      "loopData": [
        {
          "name": "lv",
          "age": "19"
        },
        {
          "name": "xj",
          "age": "21"
        }
      ]
    },
    "body": [
      {
        "type": "button",
        "label": "循环发送两次请求，且每次携带了循环的数据",
        "level": "primary",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "loop",
                "args": {
                  "loopName": "${loopName}"
                },
                "children": [
                  {
                    "actionType": "ajax",
                    "args": {
                      "api": "/api/mock2/form/saveForm?name=${name}&age=${age}"
                    }
                  }
                ]
              }
            ]
          }
        }
      }
    ]
  }
}
```

### 嵌套循环

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "data": {
      "loopName": "loopData",
      "loopData": [
        {
          "name": "lv",
          "age": "19"
        },
        {
          "name": "xj",
          "age": "21"
        }
      ]
    },
    "body": [
      {
        "type": "button",
        "label": "循环",
        "className": "m-2",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "loop",
                "preventDefault": false,
                "stopPropagation": false,
                "args": {
                  "loopName": "${loopName}"
                },
                "children": [
                  {
                    "actionType": "toast",
                    "args": {
                      "msg": "第1层循环动作1${name}"
                    },
                    "preventDefault": false,
                    "stopPropagation": false
                  },
                  {
                    "actionType": "toast",
                    "args": {
                      "msg": "第1层循环动作2${name}"
                    }
                  },
                  {
                    "actionType": "loop",
                    "args": {
                      "loopName": "${loopName}"
                    },
                    "children": [
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "第2层循环动作1${name}"
                        }
                      },
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "第2层循环动作2${name}"
                        },
                        "preventDefault": false,
                        "stopPropagation": false
                      },
                      {
                        "actionType": "continue"
                      },
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "第2层循环动作3${name}"
                        }
                      }
                    ]
                  }
                ]
              }
            ]
          }
        }
      }
    ]
  }
}
```

**动作属性（args）**

> `< 1.8.0 及以下版本`，以下属性与 args 同级。

| 属性名   | 类型     | 默认值 | 说明         |
| -------- | -------- | ------ | ------------ |
| loopName | `string` | -      | 循环变量名称 |

**其他属性**

> `< 2.3.2 及以下版本`，以下属性与 args 同级。

| 属性名   | 类型                                                 | 默认值 | 说明                                  |
| -------- | ---------------------------------------------------- | ------ | ------------------------------------- |
| children | Array<[动作](/concepts/event-action#动作)> | -      | 子动作，可以通过`break动作`来跳出循环 |

### Break 动作

通过配置`actionType: 'loop'`和`actionType: 'break'`实现循环跳出。

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "data": {
      "loopName": "loopData",
      "loopData": [
        {
          "name": "lv",
          "age": "19"
        },
        {
          "name": "xj",
          "age": "21"
        }
      ]
    },
    "body": [
      {
        "type": "button",
        "label": "只执行了第一个动作就跳出了循环",
        "level": "primary",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "loop",
                "args": {
                  "loopName": "${loopName}"
                },
                "children": [
                  {
                    "actionType": "toast",
                    "args": {
                      "msgType": "success",
                      "msg": "第 1 个动作",
                      "position": "top-right"
                    }
                  },
                  {
                    "actionType": "break"
                  },
                  {
                    "actionType": "toast",
                    "args": {
                      "msgType": "success",
                      "msg": "第 2 个动作",
                      "position": "top-right"
                    }
                  }
                ]
              }
            ]
          }
        }
      }
    ]
  }
}
```

### Continue 动作

通过配置`actionType: 'loop'`和`actionType: 'continue'`实现循环跳过。

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "data": {
      "loopName": "loopData",
      "loopData": [
        {
          "name": "lv",
          "age": "19"
        },
        {
          "name": "xj",
          "age": "21"
        }
      ]
    },
    "body": [
      {
        "type": "button",
        "label": "只循环执行第一个动作",
        "level": "primary",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "loop",
                "args": {
                  "loopName": "${loopName}",
                  "level": 3
                },
                "children": [
                  {
                    "actionType": "toast",
                    "args": {
                      "msgType": "success",
                      "msg": "第 1 个动作",
                      "position": "top-right"
                    }
                  },
                  {
                    "actionType": "continue"
                  },
                  {
                    "actionType": "toast",
                    "args": {
                      "msgType": "success",
                      "msg": "最后的动作",
                      "position": "top-right"
                    }
                  }
                ]
              }
            ]
          }
        }
      }
    ]
  }
}
```

## 排他（switch）

通过配置`actionType: 'switch'`实现排他逻辑。

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "data": {
      "branchCont": 18
    },
    "body": [
      {
        "type": "button",
        "label": "只执行动作2",
        "level": "primary",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "switch",
                "children": [
                  {
                    "actionType": "toast",
                    "args": {
                      "msgType": "info",
                      "msg": "动作1",
                      "position": "top-right"
                    },
                    "expression": "this.branchCont > 19",
                    "stopPropagation": true
                  },
                  {
                    "actionType": "toast",
                    "args": {
                      "msgType": "info",
                      "msg": "动作2",
                      "position": "top-right"
                    },
                    "expression": "this.branchCont > 17"
                  },
                  {
                    "actionType": "toast",
                    "args": {
                      "msgType": "info",
                      "msg": "动作3",
                      "position": "top-right"
                    },
                    "expression": "this.branchCont > 16"
                  }
                ]
              }
            ]
          }
        }
      }
    ]
  }
}
```

**其他属性**

| 属性名   | 类型                                                 | 默认值 | 说明                                                   |
| -------- | ---------------------------------------------------- | ------ | ------------------------------------------------------ |
| children | Array<[动作](/concepts/event-action#动作)> | -      | 子动作，每个子动作可以通过配置`expression`来匹配的条件 |

## 并行

通过配置`actionType: 'parallel'`实现并行执逻辑。

```schema
{
  "type": "page",
  "body": {
    "type": "form",
    "wrapWithPanel": false,
    "data": {
      "name": "lvxj",
      "age": "kkkk"
    },
    "body": [
      {
        "type": "button",
        "label": "同时发送两个ajax请求，并显示请求返回",
        "level": "primary",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "parallel",
                "children": [
                  {
                    "actionType": "ajax",
                    "args": {
                      "api": {
                        "url": "/api/mock2/form/initData?name=${name}",
                        "method": "get"
                      },
                      "messages": {
                        "success": "请求1成功了！欧耶",
                        "failed": "失败了呢。。"
                      }
                    },
                    "outputVar": "var1"
                  },
                  {
                    "actionType": "ajax",
                    "args": {
                      "api": {
                        "url": "/api/mock2/form/saveForm?name=${name}",
                        "method": "get"
                      },
                      "messages": {
                        "success": "请求2成功了！欧耶",
                        "failed": "失败了呢。。"
                      }
                    },
                    "outputVar": "var2"
                  },
                  {
                    "actionType": "ajax",
                    "args": {
                      "api": {
                        "url": "/api/mock2/form/saveForm?name=${name}",
                        "method": "get"
                      },
                      "messages": {
                        "success": "请求3成功了！欧耶",
                        "failed": "失败了呢。。"
                      }
                    },
                    "outputVar": "var3"
                  }
                ]
              },
              {
                "actionType": "toast",
                "args": {
                  "msg": "var1:${event.data.var1|json:2}, var2:${event.data.var2|json:2}, var3:${event.data.var3|json:2}"
                }
              }
            ]
          }
        }
      }
    ]
  }
}
```

**其他属性**

| 属性名   | 类型                                                 | 默认值 | 说明   |
| -------- | ---------------------------------------------------- | ------ | ------ |
| children | Array<[动作](/concepts/event-action#动作)> | -      | 子动作 |

## 串行序列（sequence）与失败分支

`actionType: 'sequence'` 用于把多个动作组成一条**严格串行**的执行链（前一个异步动作完成后再执行下一个），典型用于「先调接口拿票据/公钥 → 按上一步结果条件分流 → 连续完成多步请求」等多步流程。它不依赖 `event.stopped` 判断跳过与失败，而是按每个子动作的内部执行结局（`ok` / `skipped` / `failed`）决定走向。

```schema
{
  "type": "page",
  "body": {
    "type": "button",
    "label": "分两步串行请求",
    "onEvent": {
      "click": {
        "actions": [
          {
            "actionType": "sequence",
            "children": [
              {
                "actionType": "ajax",
                "api": "/api/mock2/form/initData",
                "outputVar": "first"
              },
              {
                "actionType": "ajax",
                "expression": "first.responseStatus === 0",
                "api": {
                  "url": "/api/mock2/form/saveForm",
                  "method": "post",
                  "data": {
                    "fromFirst": "${first.responseData.name}"
                  }
                }
              }
            ],
            "onError": [
              {
                "actionType": "toast",
                "msg": "流程中止：${errorInfo.message}"
              }
            ]
          }
        ]
      }
    }
  }
}
```

**规则说明**

- `children` 为子动作数组（未写 `children` 时可回退使用别名 `actions`，两者同时存在时以 `children` 为准）；空数组视为成功空操作。
- 子动作结局为 `skipped`（如 `expression` 条件不满足）或 `ok` 时继续下一个；`ajax` 业务失败（**即使配置了 `silent: true`**，只要该子节点未写 `ignoreError: true`）、动作抛异常、`required`/`validate` 校验失败均记为 `failed`。
- `stopOnError` 默认为 `true`：`failed` 时立即停止后续子动作；设为 `false` 时继续后续子动作，后续节点可通过 `errorInfo` 或失败节点的 `outputVar` 写 `expression` 做条件分支。
- 用户确认取消（`confirmText`/`confirmDialog` 取消）或子动作显式 `stop`/`break` 会终止序列，但不会被当作业务失败处理。
- **失败提示只收口一次**：序列内子动作失败时不会各自弹错误 toast、也不打印多余的 `console.error`。序列失败时：若声明了 `onError`（动作数组），执行 `onError` 子链替代默认错误提示（由 `onError` 自行决定提示、恢复或 `stop`）；否则在 `notifyOnError !== false`（默认）时统一调用一次 `env.notify('error', errorInfo.message)`；`notifyOnError: false` 则完全静默。嵌套 `sequence` 或 `switch` 内的 `sequence` 失败不会重复叠加错误 toast。最外层 `sequence` 未由 `onError` 接管的失败会置 `event.stopped`，使外层后续动作不再继续。
- **`errorInfo` 结构**：失败时写入 `event.data.errorInfo`（含 `message` 可展示错误消息，以及可选的 `status` 业务状态码、`httpStatus`、`businessCode` 业务码、`errorCategory` 错误分类、`data` 响应 `data` 副本），可在后续或 `onError` 动作中用 `errorInfo.businessCode === 409` 等表达式精确分支；不附带请求原文。
- `sequence` 自身支持 `expression`、`visible` 等通用属性，声明 `outputVar` 时写入 `{ ok, outcome, errorInfo? }` 摘要。
- 与 `switch`、`parallel` 组合：可直接用 `switch` 的分支项写 `{ "actionType": "sequence", "expression": "...", "children": [...] }`（各分支项需带 `expression`），未命中分支因条件跳过不会触发 `switch` 提前 `break`，命中分支只执行其自身多步链；`sequence` 内嵌 `parallel` 会等待并发组所有子任务完成后才继续后续串行步骤（`parallel` 内部子任务的失败提示与 `event.stopped` 保持其原有语义）。
- 不在 `sequence` 内的存量 `actions` 行为完全不变（例如 `ajax` 的 `silent: true` 失败仍保持静默返回且不阻断后续动作）。

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| children | Array | - | 串行子动作数组（优先于 `actions` 别名） |
| stopOnError | boolean | true | 子动作失败时是否立即停止后续子动作 |
| notifyOnError | boolean | true | 无 `onError` 时是否统一弹出一次错误提示；设 false 完全静默 |
| onError | Array | - | 失败时执行的自定义动作数组，可通过 `errorInfo` 读取失败详情 |

## 调用宿主命名处理函数（invoke）

需要在动作链中间做一步宿主提供的计算（如加密、格式转换、生成业务参数）时，用 `actionType: 'invoke'` 调用**预先在代码中注册的命名函数**，Schema 里只写函数名字符串，不会把字符串编译成代码执行（不需要 `env.trusted`）。

先在宿主代码中注册函数（二选一，可同时用；`env.actionHandlers` 实例级优先）：

```ts
import { registerActionHandler, unregisterActionHandler } from '@maxid-open/vamis-core'

// 方式一：全局注册表（跨实例共享）
registerActionHandler('formatLabel', (input) => {
  return `${input.prefix ?? ''}-${input.text}`
})
// 不需要时注销：unregisterActionHandler('formatLabel')

// 方式二：实例级注册（推荐多实例隔离场景，支持普通对象或 Map）
const env = {
  actionHandlers: {
    formatLabel: (input, ctx) => `${input.prefix ?? ''}-${input.text}`,
  },
}
```

然后在 Schema 中调用并声明 `outputVar` 接收结果：

```schema
{
  "type": "page",
  "body": {
    "type": "button",
    "label": "调用宿主函数",
    "data": {
      "text": "demo"
    },
    "onEvent": {
      "click": {
        "actions": [
          {
            "actionType": "invoke",
            "handler": "formatLabel",
            "input": {
              "prefix": "P",
              "text": "${text}"
            },
            "outputVar": "computed"
          },
          {
            "actionType": "toast",
            "msg": "计算结果：${computed.value}"
          }
        ]
      }
    }
  }
}
```

**规则说明**

- `handler` 支持模板插值（如 `"ns.${fnName}"`），解析后必须是普通字符串且仅作为查表键。查找顺序：先查当前实例 `env.actionHandlers`（支持 `Record` 或 `Map`），再查全局 `registerActionHandler` 注册表。
- `input` 默认 `{}`，经数据映射后传给处理函数；处理函数第二参 `{ env, data, signal? }` 中 `data` 为剔除 `__` 开头内部字段的公开数据域副本。
- `outputVar` 中写入的结构固定为：
  - 处理函数返回普通值（非带布尔 `ok` 字段的对象）：`{ ok: true, value: 返回值, msg: '' }`；
  - 处理函数返回 `{ ok: true, data: 结果, msg?: '...' }` 信封：`value` 取 `value`（若有）否则取 `data`；
  - 处理函数返回 `{ ok: false, msg: '原因', errorInfo?: {...} }`、抛出异常、或 `handler` 未注册/无效：写 `{ ok: false, value: undefined, msg, errorInfo }`（其中 `errorInfo.message` 必有值），该 `invoke` 动作内部结局记为 `failed`；未注册 `handler` 的提示只包含 `handler` 名称，不包含 `input` 内容。
- 未声明 `outputVar` 时不会向 `event.data` 额外写入变量。
- 放在 `sequence` 内时，失败自动接入 `sequence` 的 `stopOnError` / `onError` / `notifyOnError` 统一收口（不会在 `invoke` 层单独弹 toast）；不在 `sequence` 内时失败会停止后续同批动作（声明 `ignoreError: true` 除外）。

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| handler | string | - | 已注册的处理函数名（支持模板字符串，仅作查表键） |
| input | Object | {} | 传给处理函数的参数对象（经 `dataMapping` 解析） |
| outputVar | string | - | 结果写入的事件数据变量名，值为上述 `{ ok, value, msg[, errorInfo] }` 信封 |

# 动作间数据传递

从事件触发开始，整个数据流包含事件本身产生的事件数据和动作产生的动作数据，事件源头产生的数据在 AMIS 事件动作机制底层已经自动加入渲染器数据域，可以通过`xxx`直接获取（`< 2.3.2 及以下版本 为 event.data.xxx`），而部分动作产生的数据如何流动需要交互设计者进行介入，对于数据流动可以通过数据映射，将上一个动作产生的数据作为动作参数写入下一个动作。

#### 传递数据

通过 `data` 指定输入的参数数据（`< 2.3.2 及以下版本`通过`args`传递数据），它是一个键值对。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "id": "b_001",
      "label": "发一个广播，携带动作参数",
      "className": "mb-2",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "broadcast",
              "args": {
                "eventName": "broadcast_1"
              },
              "data": {
                "name": "lvxj",
                "age": 18
              },
              "description": "一个按钮的点击事件"
            }
          ]
        }
      }
    },
    {
      "type": "form",
      "name": "form1",
      "id": "form_001",
      "title": "接收广播事件的参数",
      "debug": true,
      "body": [
        {
          "type": "input-text",
          "id": "form_001_text_01",
          "label": "年龄",
          "name": "age",
          "disabled": false,
          "mode": "horizontal"
        }
      ],
      "data": {
        "name": "vamis"
      },
      "onEvent": {
        "broadcast_1": {
          "actions": [
            {
              "actionType": "reload",
              "data": {
                "age": "${age}",
                "name": "${name}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

#### 引用 http 请求返回的数据

http 请求动作执行结束后，后面的动作可以通过 `${responseResult}`或<code v-pre>${{outputVar}}</code>来获取请求响应结果，响应结果的结构定义参考[发送 http 请求](/concepts/event-action#发送-http-请求)。

> `< 2.3.2 及以下版本 需要通过 ${event.data.{xxx}}`来获取以上信息，例如：${event.data.responseResult}

```schema
{
  "type": "page",
  "body": [
    {
      "type": "button",
      "label": "发送Ajax请求，并把返回数据传给弹窗",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "ajax",
              "args": {
                "api": "/api/mock2/form/saveForm"
              }
            },
            {
              "actionType": "dialog",
              "data": {
                "id": "${event.data.responseResult.responseData.id}"
              },
              "dialog": {
                "type": "dialog",
                "id": "dialog_005",
                "title": "弹框标题1",
                "data": {
                  "id": "${id}"
                },
                "body": [
                  {
                    "type": "form",
                    "body": [
                      {
                        "type": "tpl",
                        "tpl": "<p>请求返回的数据：id=${id}</p>",
                        "inline": false
                      }
                    ]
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

#### 获取组件相关数据


可以通过表达式函数`GETRENDERERDATA(id, path)`和`GETRENDERERPROP(id, path)`分别获取指定组件的数据和属性。

```schema
{
  "type": "page",
  "body": [
    {
      "type": "form",
      "id": "form_get_render",
      "wrapWithPanel": false,
      "data": {
        "name": "vamis",
        "age": "18"
      },
      "body": [
        {
          "type": "input-text",
          "name": "name",
          "label": "name"
        },
        {
          "type": "input-text",
          "name": "age",
          "label": "age"
        }
      ],
      "className": "mb-2"
    },
    {
      "type": "button",
      "className": "mt-2",
      "label": "获取表单相关数据",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msg": "name:${GETRENDERERDATA(\"form_get_render\", \"name\")},type:${GETRENDERERPROP(\"form_get_render\", \"type\")}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

该函数参数说明如下：

| 参数名 | 说明                          |
| ------ | ----------------------------- |
| id     | 组件 ID，即组件的 id 属性的值 |
| path   | 数据路径，即数据变量的路径    |

# 干预动作执行

事件动作干预是指执行完当前动作后，干预所监听事件默认处理逻辑和后续其他动作的执行。通过`preventDefault`、`stopPropagation`分别阻止监听事件默认行为和停止下一个动作执行。

## 阻止事件默认行为

有些组件内置了一些逻辑来帮助用户降低配置成本，但可能这些逻辑并不符合设计者的业务需求，这时可以通过`onEvent`来监听对应的事件，并通过`preventDefault`来阻止那些默认处理逻辑来达到想要的最终效果。更多示例请查看[阻止组件默认行为示例](../../../examples/action/prevent/form)。

```schema
{
  "type": "page",
  "title": "弹窗确认后执行其他动作并阻止默认关闭",
  "body": [
    {
      "type": "button",
      "className": "ml-2",
      "label": "打开弹窗",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "dialog",
              "dialog": {
                "type": "dialog",
                "title": "提示",
                "id": "dialog_001",
                "data": {
                  "myage": "22"
                },
                "body": [
                  {
                    "type": "alert",
                    "body": "输入Do not close，确认后将不关闭弹窗",
                    "level": "warning"
                  },
                  {
                    "type": "input-text",
                    "name": "command"
                  }
                ],
                "onEvent": {
                  "confirm": {
                    "actions": [
                      {
                        "actionType": "toast",
                        "args": {
                          "msg": "不关闭"
                        },
                        "preventDefault": "command === \"Do not close\""
                      }
                    ]
                  }
                }
              }
            }
          ]
        }
      }
    }
  ]
}
```

> 支持

或者直接通过动作来阻止

```json
{
  "actionType": "preventDefault",
  "expression": "${command === 'Do not close'}"
}
```

```schema
{
  "type": "page",
  "title": "弹窗确认后执行其他动作并阻止默认关闭",
  "body": [
    {
      "type": "button",
      "className": "ml-2",
      "label": "打开弹窗",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "dialog",
              "dialog": {
                "type": "dialog",
                "title": "提示",
                "id": "dialog_001",
                "data": {
                  "myage": "22"
                },
                "body": [
                  {
                    "type": "alert",
                    "body": "输入Do not close，确认后将不关闭弹窗",
                    "level": "warning"
                  },
                  {
                    "type": "input-text",
                    "name": "command"
                  }
                ],
                "onEvent": {
                  "confirm": {
                    "actions": [
                      {
                        "actionType": "preventDefault",
                        "expression": "${command === 'Do not close'}"
                      }
                    ]
                  }
                }
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 停止后续动作执行

通过`onEvent`可以对监听的事件配置一组动作，这些动作是顺序执行的，有时间设计者希望执行某个/些动作后就停止继续执行后面的动作，这时候可以通过`stopPropagation`来停止执行后面配置的所有动作。

```schema
{
  "type": "page",
  "title": "只执行3个动作中的前两个动作",
  "body": [
    {
      "type": "button",
      "label": "弹出2个提示",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "动作1"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "动作2"
              },
              "stopPropagation": true
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "动作3",
                "position": "top-right"
              }
            }
          ]
        }
      }
    }
  ]
}
```

> 支持

或者直接通过动作来跳过后续逻辑

```json
{
  "actionType": "stopPropagation",
  "expression": "${command === 'Do not close'}"
}
```

```schema
{
  "type": "page",
  "title": "只执行第一个动作",
  "body": [
    {
      "type": "button",
      "label": "弹出一个提示",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "后续的动作将不会执行"
              }
            },
            {
              "actionType": "stopPropagation",
              "expression": "${true}"
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "动作2"
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "info",
                "msg": "动作3"
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 忽略动作报错继续执行

默认情况下，尝试执行一个不存在的目标组件动作、JS 脚本执行错误等程序错误都会导致动作执行终止，可以通过`ignoreError: true`来忽略动作报错继续执行后面的动作。

```schema
{
  "type": "page",
  "title": "第一个按钮发生错误直接阻塞执行，第二个按钮发生错误后仍然执行",
  "body": [
    {
      "type": "button",
      "label": "无法弹出提示",
      "level": "primary",
      "className": "mr-2",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "reload",
              "componentId": "notfound"
            },
            {
              "actionType": "toast",
              "args": {
                "msg": "okk"
              }
            }
          ]
        }
      }
    },
    {
      "type": "button",
      "label": "可以弹出提示",
      "level": "primary",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "reload",
              "componentId": "notfound",
              "ignoreError": true
            },
            {
              "actionType": "toast",
              "args": {
                "msg": "okk"
              }
            }
          ]
        }
      }
    }
  ]
}
```

# 监听器高级配置

`onEvent` 的每个监听器都可以配置 `debounce` 和 `track`。去抖默认 `wait: 100`、`leading: false`、`trailing: true`、`maxWait: 10000`；连续输入时只执行最后一次动作，同时每次事件都会调用 `env.tracker`。

```schema: scope="body"
{
  "type": "input-text",
  "name": "keyword",
  "label": "搜索关键字",
  "onEvent": {
    "change": {
      "debounce": { "wait": 300, "maxWait": 1000 },
      "track": { "id": "search", "name": "搜索输入" },
      "actions": [
        { "actionType": "toast", "args": { "msg": "当前输入：${keyword}" } }
      ]
    }
  }
}
```

`track.id` / `track.name` 会以 `eventData.trackId` / `eventData.trackName` 发给 `env.tracker({ eventType, eventData })`。

组件动作 `setState` 是 `setData` 的兼容别名：用 `componentId` / `componentName` / `target` 定位，把 `args.value` 合并到目标组件数据域。

# 自定义组件接入事件动作

需求场景主要是想要自定义组件的内部事件暴露出去，能够通过对事件的监听来执行所需动作，并希望自定义组件自身的动作能够被其他组件调用。接入方法是通过`props.dispatchEvent`派发自身的各种事件，使其具备更灵活的交互设计能力；通过实现`doAction`方法实现其他组件对其专属动作的调用，需要注意的是，此处依赖内部的 `Scoped Context`来实现自身的注册，可以参考 [组件间通信](/extend/custom-react#组件间通信)。

# 属性表

| 属性名          | 类型                                                                                                     | 默认值  | 说明                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------- |
| actionType      | `string`                                                                                                 | -       | 动作名称                                                                                                      |
| args            | `object`                                                                                                 | -       | 动作属性`{key:value}`，支持数据映射                                                                           |
| data            | `object`                                                                                                 | -       | 追加数据`{key:value}`，支持数据映射，如果是触发其他组件的动作，则该数据会传递给目标组件，`>` |
| dataMergeMode   | `string`                                                                                                 | 'merge' | 当配置了 data 的时候，可以控制数据追加方式，支持合并(`merge`)和覆盖(`override`)两种模式，`>` |
| preventDefault  | `boolean`\|[表达式](../concepts/expression)\|[ConditionBuilder](/components/form/condition-builder) | false   | 阻止事件默认行为，`>支持表达式，>支持ConditionBuilder`                     |
| stopPropagation | `boolean`\|[表达式](../concepts/expression)\|[ConditionBuilder](/components/form/condition-builder) | false   | 停止后续动作执行，`>支持表达式，>支持ConditionBuilder`                     |
| expression      | `boolean`\|[表达式](../concepts/expression)\|[ConditionBuilder](/components/form/condition-builder) | -       | 执行条件，不设置表示默认执行，`>支持表达式，>支持ConditionBuilder`         |
| outputVar       | `string`                                                                                                 | -       | 输出数据变量名                                                                                                |
| ignoreError     | `boolean`                                                                                                | false   | 当动作执行出错后，是否忽略错误继续执行。支持`                                                |
