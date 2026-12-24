---
title: Drawer 抽屉
outline: deep
---

# Drawer 抽屉

::: info 实现进度 95% · 进行中
文档主路径已对齐：`actionType: drawer` 打开 overlay、`title` / `body`、`position` 默认 right、`size` xs–xl（**未写时按 Amis `Drawer.defaultProps.size = 'md'` 为 500px**；显式 `size: ''` 落 400px 基准）、`width` / `height`、`showCloseButton` / `overlay` 默认 true、`closeOnEsc` / `closeOnOutside` 默认 false、未写 `actions` 则取消+确认、`actions` 自定义 / 空数组 / 单按钮、`close: true` / `close: name` 动作后关闭、`confirm` / `cancel` 事件。多级抽屉按栈渲染：**≥576px 从第 2 层起每层宽度 / 高度递减 20px（`Modal--Nth` 同款），<576px 铺满视口**。body 是 form 时默认横排、无面板、无默认「提交」。关闭按钮为 12×12 关闭字形（无 Tooltip，与 Amis Drawer 一致）。**`resizable` 未接**（不渲染拖拽手柄、不可拖拽）；抽屉内表单提交 / 自动关闭未接，不写成已支持。
:::

Drawer 主要由 [Action](./action) 的 `actionType: drawer` 触发。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **反馈**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

也可以把 `type: drawer` 写进树里当内嵌预览，真正的侧栏走 `OverlayHost`。`position` 默认 **right**。`showCloseButton` / `overlay` 源码默认 **true**。没写 `actions` 时底部是「取消」（`actionType: close`）+「确认」。未写 `size` 时是 Amis UI 默认档 `md`（桌面 500px），和显式 `size: ''` 的 400px 基准不同。

## 基本用法

```schema: scope="body"
label: 弹出
type: button
actionType: drawer
drawer:
  title: 抽屉标题
  body: 这是一个抽屉
```

## 指定弹出方向

`position` 可选 `left` / `right` / `top` / `bottom`，默认 `right`。

```schema: scope="body"
type: button-toolbar
buttons:
  - type: button
    label: 左侧弹出
    actionType: drawer
    drawer:
      position: left
      title: 提示
      body: 这是一个从左侧弹出的抽屉
  - type: button
    label: 右侧弹出
    actionType: drawer
    drawer:
      position: right
      title: 提示
      body: 这是一个从右侧弹出的抽屉
  - type: button
    label: 顶部弹出
    actionType: drawer
    drawer:
      position: top
      title: 提示
      body: 这是一个从顶部弹出的抽屉
  - type: button
    label: 底部弹出
    actionType: drawer
    drawer:
      position: bottom
      title: 提示
      body: 这是一个从底部弹出的抽屉
```

## 抽屉尺寸

`size` 可选 `xs` / `sm` / `md` / `lg` / `xl`。**未写 `size` 时取 Amis UI 默认 `md` = 500px；显式写 `size: ''` 才落 `--Drawer-widthBase` = 400px**。左右弹是宽度，上下弹是高度；尺寸档位只在视口 ≥576px 生效，<576px 铺满视口。多级抽屉从第 2 层起每层再减 20px。

```schema: scope="body"
type: button-toolbar
buttons:
  - type: button
    label: 极小框
    actionType: drawer
    drawer:
      size: xs
      title: 提示
      body: 这是一个极小的抽屉
  - type: button
    label: 小框
    actionType: drawer
    drawer:
      size: sm
      title: 提示
      body: 这是一个小抽屉
  - type: button
    label: 中框
    actionType: drawer
    drawer:
      size: md
      title: 提示
      body: 这是一个标准的抽屉
  - type: button
    label: 大框
    actionType: drawer
    drawer:
      size: lg
      title: 提示
      body: 这是一个大抽屉
  - type: button
    label: 超大框
    actionType: drawer
    drawer:
      size: xl
      title: 提示
      body: 这是一个超大的抽屉
```

## 自定义宽高

```schema: scope="body"
type: button-toolbar
buttons:
  - type: button
    label: 自定义宽度
    actionType: drawer
    drawer:
      position: right
      width: 300
      title: 提示
      body: 自定义宽度
  - type: button
    label: 自定义高度
    actionType: drawer
    drawer:
      position: bottom
      height: 300
      title: 提示
      body: 这是一个自定义 300px 高度的抽屉
```

## 多级抽屉

再开一层会压栈渲染，关当前层回到上一层。桌面（≥576px）下每一层的宽度 / 高度按 Amis `.Drawer--Modal--Nth` 规则从上往下每层递减 20px：默认 `md` 三层依次是 **500 / 480 / 460px**；`width` / `height` 内联值不参与递减。窄屏（<576px）所有层铺满视口。三层完整示例见「多级弹框」。

```schema: scope="body"
type: button
label: 多级抽屉
actionType: drawer
drawer:
  title: 提示
  body: 这是个简单的抽屉
  actions:
    - type: button
      actionType: confirm
      label: 关上提示
      primary: true
    - type: button
      actionType: drawer
      label: 再弹一个
      drawer:
        title: 抽屉中的抽屉
        body: 如果你想，可以继续弹下去
        actions:
          - type: button
            actionType: confirm
            label: 关闭
            primary: true
```

## 关闭与蒙层

`showCloseButton: false` 隐藏右上角。`overlay: false` 不画遮罩。`closeOnEsc` / `closeOnOutside` 要显式 `true`。

```schema: scope="body"
type: button-toolbar
buttons:
  - type: button
    label: 无右上关闭
    actionType: drawer
    drawer:
      title: 无右上抽屉标题
      body: 没有右上角关闭
      showCloseButton: false
  - type: button
    label: 无蒙层
    actionType: drawer
    drawer:
      title: 提示
      body: 没有蒙层
      overlay: false
```

## 动作后关闭抽屉

在抽屉内按钮或其他动作上配置 `close`，动作成功完成后关闭抽屉：

- `close: true`：关闭**当前**抽屉（例如 `ajax` 请求成功后）。
- `close: "<name>"`：关闭外层指定 `name` 的抽屉（连同它上面的层一起关）。
- 只写 `actionType: close` / `cancel` 会立即关闭当前层；`confirm` 会先派发 `confirm` 事件再关闭。

```schema: scope="body"
type: button
label: 打开
actionType: drawer
drawer:
  title: 提示
  body:
    - type: button-toolbar
      buttons:
        - type: button
          label: 默认的 ajax 请求
          actionType: ajax
          api: /api/mock2/form/saveForm?waitSeconds=1
        - type: button
          label: ajax 请求成功后关闭抽屉
          actionType: ajax
          api: /api/mock2/form/saveForm?waitSeconds=1
          close: true
```

关外层抽屉：给外层抽屉写 `name`，内层按钮写 `close: "drawer_1"`。

```schema: scope="body"
type: button
label: 多级抽屉
actionType: drawer
drawer:
  title: 提示
  body: 这是个简单的抽屉
  name: drawer_1
  actions:
    - type: button
      actionType: confirm
      label: 确认
      primary: true
    - type: button
      actionType: drawer
      label: 再弹一个
      drawer:
        title: 抽屉中的抽屉
        body: 关闭当前抽屉时，将外层抽屉一并关闭
        actions:
          - type: button
            label: 关闭所有
            level: info
            close: drawer_1
```

> 说明：`actionType: close` / `cancel` 触发 `cancel` 事件；`close: true` / `close: name` 是动作完成后的收尾。抽屉里的 `type: form` 当前不会随 `confirm` 自动校验提交并关闭（`close: false` 表单边界未接），不要按 Amis 的表单提交语义使用。

## 配置抽屉的按钮

默认抽屉自动生成「取消 + 确认」两个按钮；写 `actions` 后完全按配置渲染，`actions: []` 隐藏整个底栏，只写一个按钮也可以。弹层内表单默认无面板、无默认「提交」钮：

```schema: scope="body"
type: button-toolbar
buttons:
  - type: button
    label: 无按钮
    actionType: drawer
    drawer:
      title: 提示
      body: 这是一个没有按钮的抽屉
      actions: []
  - type: button
    label: 一个按钮
    actionType: drawer
    drawer:
      title: 提示
      body: 只有一个 OK 的抽屉
      actions:
        - type: button
          actionType: confirm
          label: OK
          primary: true
```

## 可拖拽抽屉大小

Amis 6.13 Drawer 的 `resizable: true` 会渲染 `.Drawer-resizeCtrl` 拖拽手柄（左右/上下拖动改宽高）；**Vamis 当前未接**：`resizable: true` 不渲染手柄，也不支持拖拽改变尺寸，本页不放伪造的拖拽活示例。需要指定尺寸请用 `size`、`width` / `height` 或直接写 `style`。

## 多级弹框

可以嵌套使用。

```schema: scope="body"
{
  "type": "button",
  "label": "多级抽屉",
  "actionType": "drawer",
  "drawer": {
    "title": "提示",
    "body": "这是个简单的抽屉",
    "actions": [
      {
        "type": "button",
        "actionType": "confirm",
        "label": "确认",
        "primary": true
      },
      {
        "type": "button",
        "actionType": "drawer",
        "label": "再弹一个",
        "drawer": {
          "title": "抽屉中的抽屉",
          "body": "如果你想，可以继续弹下去",
          "actions": [
            {
              "type": "button",
              "actionType": "drawer",
              "label": "来吧",
              "level": "info",
              "drawer": {
                "title": "抽屉中的抽屉",
                "body": "如果你想，可以无限弹下去",
                "actions": [
                  {
                    "type": "button",
                    "actionType": "confirm",
                    "label": "不弹了",
                    "primary": true
                  }
                ]
              }
            }
          ]
        }
      }
    ]
  }
}
```

## 自定义抽屉尺寸

通过设置 `width`（`position` 为 `left` 或 `right` 时生效）和 `height`（`position` 为 `top` 或 `bottom` 时生效）来控制抽屉的尺寸。

值如果是数字类型，单位默认使用 `px`, 如果是字符串类型，可以使用自定义 css 宽度变量，如：`%`、`vw`、`px` 等。

```schema: scope="body"
{
  "type": "button-toolbar",
  "buttons": [
    {
      "type": "button",
      "label": "自定义宽度",
      "actionType": "drawer",
      "drawer": {
        "position": "right",
        "width": 300,
        "title": "提示",
        "body": "这是一个自定义 300px 宽度的抽屉"
      }
    },
    {
      "type": "button",
      "label": "自定义高度",
      "actionType": "drawer",
      "drawer": {
        "position": "bottom",
        "height": 300,
        "title": "提示",
        "body": "这是一个自定义 300px 高度的抽屉"
      }
    }
  ]
}
```

## 是否展示关闭按钮

配置 `"showCloseButton": false`，可以隐藏关闭按钮。

```schema: scope="body"
{
  "type": "button",
  "label": "无关闭按钮",
  "actionType": "drawer",
  "drawer": {
    "title": "提示",
    "body": "这是一个没有关闭按钮的抽屉",
    "showCloseButton": false
  }
}
```

## 蒙层显示

通过配置 `overlay`，来控制是否显示蒙层。默认为 `true`。

```schema: scope="body"
{
  "type": "button-toolbar",
  "buttons": [
    {
      "type": "button",
      "label": "默认",
      "actionType": "drawer",
      "drawer": {
        "overlay": true,
        "title": "提示",
        "body": "这是一个有蒙层的抽屉"
      }
    },
    {
      "type": "button",
      "label": "不显示",
      "actionType": "drawer",
      "drawer": {
        "overlay": false,
        "title": "提示",
        "body": "这是一个没有蒙层的抽屉"
      }
    }
  ]
}
```

## 关闭方式

通过配置 `closeOnOutside`，即可在点击抽屉外部时，直接关闭抽屉。

同时可以配置 `closeOnEsc`，让抽屉支持 <kbd>Esc</kbd> 键关闭。

```schema: scope="body"
{
  "type": "button-toolbar",
  "buttons": [
    {
      "type": "button",
      "label": "点击抽屉外自动关闭（有蒙层）",
      "actionType": "drawer",
      "drawer": {
        "closeOnOutside": true,
        "title": "提示",
        "body": "这是一个简单的抽屉"
      }
    },
    {
      "type": "button",
      "label": "点击抽屉外自动关闭（无蒙层）",
      "actionType": "drawer",
      "drawer": {
        "overlay": false,
        "closeOnOutside": true,
        "title": "提示",
        "body": "这是一个简单的抽屉"
      }
    },
    {
      "type": "button",
      "label": "按键关闭",
      "actionType": "drawer",
      "drawer": {
        "closeOnEsc": true,
        "title": "提示",
        "body": "试试按下 Esc"
      }
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `type` | `string` | | 内嵌预览才写 `"drawer"`。侧栏用 Action 的 `actionType: drawer` |
| `title` | `SchemaNode` | | 标题，可模板 |
| `body` | `SchemaNode` | | 内容 |
| `position` | `string` | `right` | `left` / `right` / `top` / `bottom` |
| `size` | `string` | `md`（未写时） | `xs` / `sm` / `md` / `lg` / `xl`；未写取 Amis `Drawer.defaultProps.size = 'md'` 桌面 500px，显式 `''` 落 400px 基准；<576px 铺满 |
| `width` | `number \| string` | | 自定义宽度，仅 `position: left \| right` 生效 |
| `height` | `number \| string` | | 自定义高度，仅 `position: top \| bottom` 生效 |
| `overlay` | `boolean` | `true` | 是否显示遮罩 |
| `showCloseButton` | `boolean` | `true` | 右上角关闭 |
| `closeOnEsc` | `boolean` | `false` | Esc 关闭 |
| `closeOnOutside` | `boolean` | `false` | 点外面关闭 |
| `actions` | `Array<Action>` | 取消 + 确认 | 自定义后完全覆盖默认；`[]` 隐藏底栏 |
| `resizable` | `boolean` | `false` | Amis 可拖拽调整大小；**Vamis 未接**，不渲染手柄、不可拖拽 |
| `name` | `string` | | 抽屉名称，供 `close: "<name>"` 指定关闭外层抽屉 |
| `data` | `object` | | 抽屉数据域 |

## 事件表

当前组件会对外派发以下事件，可以通过 `onEvent` 来监听这些事件，并通过 `actions` 来配置执行的动作，在 `actions` 中可以通过 `${事件参数名}` 或 `${event.data.[事件参数名]}` 来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

`confirm` 由「确认」动作触发；`cancel` 由「取消 / close」动作与右上角关闭、Esc、点外侧关闭触发。事件回调里 `preventDefault` 可阻止本次关闭。抽屉内的 `confirm` 只派发事件并关闭当前层，不会自动提交 body 里的表单（见「与 Amis 的差异」）。

| 事件名称 | 事件参数                                                                 | 说明               |
| -------- | ------------------------------------------------------------------------ | ------------------ |
| confirm  | `event.data: object` 抽屉数据<br/>`[name]: any` 当前数据域中指定字段的值 | 点击确认提交时触发 |
| cancel   | `event.data: object` 抽屉数据<br/>`[name]: any` 当前数据域中指定字段的值 | 点击取消时触发     |

### confirm

```schema: scope="body"
[
  {
    "label": "打开",
    "type": "button",
    "onEvent": {
      "click": {
        "actions": [
          {
            "actionType": "drawer",
            "drawer": {
              "title": "标题",
              "body": "这是一个抽屉",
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
                }
              }
            }
          }
        ]
      }
    }
  }
]
```

### cancel

```schema: scope="body"
[
  {
    "label": "打开",
    "type": "button",
    "onEvent": {
      "click": {
        "actions": [
          {
            "actionType": "drawer",
            "drawer": {
              "title": "标题",
              "body": "这是一个抽屉",
              "onEvent": {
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
```

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定 `actionType: 动作名称`、`componentId: 该组件id` 来触发这些动作，动作配置可以通过 `args: {动作配置项名称: xxx}` 来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                   | 说明         |
| -------- | -------------------------- | ------------ |
| confirm  | -                          | 派发 `confirm` 事件后关闭当前抽屉（不提交 body 表单） |
| cancel   | -                          | 派发 `cancel` 事件后关闭当前抽屉 |
| setValue | `value: object` 更新的数据 | 更新数据     |

### confirm 动作

```schema: scope="body"
{
  "type": "button",
  "label": "弹个表单",
  "actionType": "drawer",
  "drawer": {
    "title": "在抽屉中的表单",
    "id": "drawer_confirm",
    "body": {
      "type": "form",
      "api": "/api/mock2/form/saveForm?waitSeconds=2",
      "body": [
        {
          "type": "input-text",
          "name": "username",
          "required": true,
          "placeholder": "请输入用户名",
          "label": "用户名"
        },
        {
          "type": "input-password",
          "name": "password",
          "label": "密码",
          "required": true,
          "placeholder": "请输入密码"
        },
        {
          "type": "checkbox",
          "name": "rememberMe",
          "label": "记住登录"
        }
      ]
    },
    "actions": [
      {
        "type": "button",
        "label": "触发确认",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "confirm",
                "componentId": "drawer_confirm"
              }
            ]
          }
        }
      }
    ]
  }
}
```

### cancel 动作

```schema: scope="body"
{
  "type": "button",
  "label": "弹个表单",
  "actionType": "drawer",
  "drawer": {
    "title": "在抽屉中的表单",
    "id": "drawer_cancel",
    "body": {
      "type": "form",
      "api": "/api/mock2/form/saveForm?waitSeconds=2",
      "body": [
        {
          "type": "input-text",
          "name": "username",
          "required": true,
          "placeholder": "请输入用户名",
          "label": "用户名"
        },
        {
          "type": "input-password",
          "name": "password",
          "label": "密码",
          "required": true,
          "placeholder": "请输入密码"
        },
        {
          "type": "checkbox",
          "name": "rememberMe",
          "label": "记住登录"
        }
      ]
    },
    "actions": [
      {
        "type": "button",
        "label": "触发取消",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "cancel",
                "componentId": "drawer_cancel"
              }
            ]
          }
        }
      }
    ]
  }
}
```

### setValue 动作

通过 `setValue` 更新指定抽屉的数据。

#### 合并数据

默认 `setValue` 会将新数据与目标组件数据进行合并。

```schema: scope="body"
{
  "type": "button",
  "label": "弹个表单",
  "actionType": "drawer",
  "drawer": {
    "title": "在抽屉中的表单",
    "id": "drawer_setvalue",
    "data": {
      "username": "vamis",
      "password": "vamis@example.com"
    },
    "body": [
      {
        "type": "alert",
        "body": "初始化时，抽屉的数据 data 为 {username: 'vamis', password: 'vamis'}，表单内或者表单外都可以读取这些数据，当点击【更新抽屉数据】按钮后，抽屉的数据被更新为 {username: 'vamis', password: 'vamis@example.com'}"
      },
      {
        "type": "input-text",
        "label": "表单外的密码",
        "name": "password"
      },
      {
        "type": "form",
        "debug": true,
        "api": "/api/mock2/form/saveForm?waitSeconds=2",
        "body": [
          {
            "type": "input-text",
            "name": "username",
            "required": true,
            "placeholder": "请输入用户名",
            "label": "用户名"
          },
          {
            "type": "input-password",
            "name": "password",
            "label": "密码",
            "required": true,
            "placeholder": "请输入密码"
          }
        ]
      }
    ],
    "actions": [
      {
        "type": "button",
        "label": "更新抽屉数据",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "setValue",
                "componentId": "drawer_setvalue",
                "args": {
                  "value": {
                    "username": "vamis",
                    "password": "vamis@example.com"
                  }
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

#### 覆盖数据

可以通过 `"dataMergeMode": "override"` 来覆盖目标组件数据。

```schema: scope="body"
{
  "type": "button",
  "label": "弹个表单",
  "actionType": "drawer",
  "drawer": {
    "title": "在抽屉中的表单",
    "id": "drawer_setvalue2",
    "data": {
      "username": "vamis",
      "password": "vamis@example.com"
    },
    "body": [
      {
        "type": "alert",
        "body": "初始化时，抽屉的数据 data 为 {username: 'vamis', password: 'vamis'}，表单内或者表单外都可以读取这些数据，当点击【更新抽屉数据】按钮后，抽屉的数据被更新为 {username: 'vamis'}，即 password 将被删除"
      },
      {
        "type": "input-text",
        "label": "表单外的密码",
        "name": "password"
      },
      {
        "type": "form",
        "debug": true,
        "api": "/api/mock2/form/saveForm?waitSeconds=2",
        "body": [
          {
            "type": "input-text",
            "name": "username",
            "required": true,
            "placeholder": "请输入用户名",
            "label": "用户名"
          },
          {
            "type": "input-password",
            "name": "password",
            "label": "密码",
            "required": true,
            "placeholder": "请输入密码"
          }
        ]
      }
    ],
    "actions": [
      {
        "type": "button",
        "label": "更新抽屉数据",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "setValue",
                "componentId": "drawer_setvalue2",
                "args": {
                  "value": {
                    "username": "vamis"
                  }
                },
                "dataMergeMode": "override"
              }
            ]
          }
        }
      }
    ]
  }
}
```

## 和 Amis 文档的差异
- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 嵌套抽屉按栈渲染；≥576px 从第 2 层起每层宽度 / 高度递减 20px（同 Amis `.Drawer--Modal--Nth` / `_drawer.scss`），<576px 铺满视口。
- 动作后关闭：`close: true` 关闭当前层、`close: "<name>"` 关闭指定外层，`actions` 默认 / 自定义 / `[]` / 单按钮均已接；`ajax` 等动作完成后关闭与 Amis 对齐。
- `resizable` **未接**（不渲染 `.Drawer-resizeCtrl`、不可拖拽）；抽屉内表单的 `confirm` 不自动校验提交，`close: false` 表单边界未接。
- 关闭按钮是 Amis 同款 12×12 图标与位置，不带 Tooltip（Amis 6.13 Drawer 源码无 `data-tooltip`）；`showCloseButton: false` 时 `closeOnOutside` 仍默认 `false`（不因隐藏关闭钮自动开启）。
- 视觉按 Amis 6.13 cxd `_drawer.scss` / `_components.scss` 的盒子、间距、行高、边框、阴影与关闭钮尺寸转写到 `Sheet` 原语 + Vamis token，不搬 `cxd-` 前缀；深色全局色阶与移动端根字号沿用 Vamis 既有主题 token，与 Amis dark 包的逐值差异见验证规格。
- `themeCss` / `wrapperCustomStyle` 尚未接到浮层 Drawer（`OverlayHost` 不走 `SchemaRenderer` 皮肤管道），本页不声称支持。
