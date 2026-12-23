---
title: SearchBox 搜索框
outline: deep
---

# SearchBox 搜索框

::: warning 实现进度 88% · 进行中
SearchBox mini/enhance/clearable/立即搜索/loading/事件/动作/查询宿主/history
:::

`search-box` 对齐 Amis 同名 schema。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

用于展示一个简单搜索框，通常需要搭配其他组件使用。比如 page 配置 `initApi` 后，可以用来实现简单数据过滤查找，`name` keywords 会作为参数传递给 page 的 `initApi`。

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords"
    },
    {
      "type": "tpl",
      "tpl": "<p>关键字：${keywords}</p><p>返回结果：${&|json}</p>"
    }
  ]
}
```

## 禁用样式

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "flex",
      "direction": "column",
      "justify": "flex-start",
      "alignItems": "flex-start",
      "items": [
        {
          "type": "search-box",
          "name": "keywords",
          "disabled": true,
          "style": {
            "marginBottom": "10px"
          }
        },
        {
          "type": "search-box",
          "name": "keywords",
          "mini": true,
          "disabled": true
        }
      ]
    }
  ]
}
```

## 加载状态

设置`"loading": true`, 标识开关操作的异步任务仍在执行中。另外`loadingOn`支持表达式，配合`ajax`动作，实现搜索操作时的loading状态。

```schema
{
  "type": "page",
  "id": "demo-page",
  "data": {
    "isFetching": false,
    "fetched": false
  },
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "clearable": true,
      "loadingOn": "${isFetching}",
      "className": "mb-2",
      "onEvent": {
        "search": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "demo-page",
              "args": {
                "value": {
                  "isFetching": true
                }
              }
            },
            {
              "actionType": "toast",
              "args": {
                "msgType": "warning",
                "msg": "开始检索..."
              }
            },
            {
              "actionType": "ajax",
              "api": {
                "url": "/api/mock2/sample?perPage=5&waitSeconds=2&keywords=${keywords}",
                "method": "get",
                "messages": {
                  "success": "检索完成",
                  "failed": "检索失败"
                }
              }
            },
            {
              "actionType": "setValue",
              "componentId": "demo-page",
              "args": {
                "value": {
                  "isFetching": false,
                  "fetched": true,
                  "total": "${event.data.responseResult.count}",
                  "datasource": "${event.data.responseResult.rows}"
                }
              }
            }
          ]
        }
      }
    },
    {
      "type": "flex",
      "visibleOn": "${fetched && !isFetching}",
      "justify": "flex-start",
      "alignItems": "flex-start",
      "direction": "column",
      "items": [
        {
          "type": "flex",
          "className": "mb-2",
          "alignItems": "self-end",
          "items": [
            {
              "type": "status",
              "value": "success",
              "className": "mr-2",
              "labelMap": {
                "success": "检索成功："
              }
            },
            {
              "type": "tpl",
              "tpl": "总计${total}条，当前仅展示5条"
            }
          ]
        },
        {
          "type": "list",
          "source": "${datasource}",
          "listItem": {
            "body": [
              {
                "type": "hbox",
                "columns": [
                  {
                    "label": "Engine",
                    "name": "engine"
                  },
                  {
                    "name": "version",
                    "label": "Version"
                  }
                ]
              }
            ]
          }
        }
      ]
    }
  ]
}
```

## 加强样式

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "enhance": true
    },
    {
      "type": "tpl",
      "tpl": "<p>关键字：${keywords}</p><p>返回结果：${&|json}</p>"
    }
  ]
}
```

## 可清除

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "clearable": true
    },
    {
      "type": "tpl",
      "tpl": "<p>关键字：${keywords}</p><p>返回结果：${&|json}</p>"
    }
  ]
}
```

### 清除后立即搜索

设置`"clearAndSubmit": true`后，清空搜索框内容后立即执行搜索，与`searchImediately`不同的是，`clearAndSubmit`仅作用于清空输入框的动作，而`searchImediately`会影响所有搜索动作。

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "clearable": true,
      "clearAndSubmit": true
    },
    {
      "type": "tpl",
      "tpl": "<p>关键字：${keywords}</p><p>返回结果：${&|json}</p>"
    }
  ]
}
```

## mini 版本

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "mini": true
    },
    {
      "type": "tpl",
      "tpl": "<p>关键字：${keywords}</p><p>返回结果：${&|json}</p>"
    }
  ]
}
```

## 与 CRUD 搭配

```schema: scope="body"
{
  "type": "crud",
  "api": "/api/mock2/sample",
  "syncLocation": false,
  "headerToolbar": [
    {
      "type": "search-box",
      "name": "keywords",
      "align": "right",
      "placeholder": "关键字检索"
    }
  ],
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
```

## 与 Service 搭配

```schema
{
  "type": "page",
  "body": [
    {
      "type": "service",
      "api": "/api/mock2/page/initData?keywords=${keywords}",
      "body": [
        {
          "type": "search-box",
          "name": "keywords"
        },
        {
          "type": "tpl",
          "tpl": "<p>关键字：${keywords}</p><p>返回结果：${&|json}</p>"
        }
      ]
    }
  ]
}
```

## 立刻搜索模式

设置 `"searchImediately": true` 实现输入时即搜索

```schema
{
  "type": "page",
  "body": [
    {
      "type": "service",
      "api": "/api/mock2/page/initData?keywords=${keywords}",
      "body": [
        {
          "type": "search-box",
          "name": "keywords",
          "searchImediately": true
        },
        {
          "type": "tpl",
          "tpl": "<p>关键字：${keywords}</p><p>返回结果：${&|json}</p>"
        }
      ]
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
| ---------------- | --------- | ------ | ---------------------------- |
| type | `string` |  | `search-box` |
| className | `string` |  | 外层 CSS 类名 |
| mini | `boolean` |  | 是否为 mini 模式 |
| searchImediately | `boolean` |  | 是否立即搜索 |
| clearAndSubmit | `boolean` |  | 清空搜索框内容后立即执行搜索 |
| disabled | `boolean` | `false` | 是否为禁用状态 |
| loading | `boolean` | `false` | 是否处于加载状态 |

## 事件表

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

> `[name]`表示当前组件绑定的名称，即`name`属性，如果没有配置`name`属性，则通过`value`取值。

| 事件名称 | 事件参数                  | 说明                 |
| -------- | ------------------------- | -------------------- |
| search   | `[name]: string` 组件的值 | 点击搜索图标时触发   |
| change   | `[name]: string` 组件的值 | 输入框值变化时触发   |
| focus    | `[name]: string` 组件的值 | 输入框获取焦点时触发 |
| blur     | `[name]: string` 组件的值 | 输入框失去焦点时触发 |

### search

```schema
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "onEvent": {
        "search": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msg": "${keywords}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

### change

```schema: scope="body"
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "onEvent": {
        "change": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msg": "${keywords}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

### focus

```schema: scope="body"
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "onEvent": {
        "focus": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msg": "${keywords}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

### blur

```schema: scope="body"
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "onEvent": {
        "blur": {
          "actions": [
            {
              "actionType": "toast",
              "args": {
                "msg": "${keywords}"
              }
            }
          ]
        }
      }
    }
  ]
}
```

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

| 动作名称 | 动作配置                 | 说明     |
| -------- | ------------------------ | -------- |
| clear    | -                        | 清空     |
| setValue | `value: string` 更新的值 | 更新数据 |

### clear

```schema: scope="body"
{
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "id": "s01"
    },
    {
      "type": "button",
      "label": "清除",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "clear",
              "componentId": "s01"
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
  "type": "page",
  "initApi": "/api/mock2/page/initData?keywords=${keywords}",
  "body": [
    {
      "type": "search-box",
      "name": "keywords",
      "id": "s02"
    },
    {
      "type": "button",
      "label": "设置关键字",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "s02",
              "args": {
                "value": "vamis"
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
- 当前实现：对齐 Amis 6.13.0 `SearchBox.tsx` + `Amis UI SearchBox`：`name` 默认 keywords、`placeholder`、`mini`（折叠图标→展开输入+取消）、`enhance`、`clearable`、`searchImediately`（250ms 防抖）、`clearAndSubmit`、`loading`/`loadingOn`、`disabled`、`className`/`style`、`mobileUI`；`change`/`search`/`focus`/`blur` 事件（可 preventDefault）；Enter 搜索、ESC 无、清除按钮；动作 `clear` / `setValue`（componentId）；输入值与 `name` 写回 Form/CRUD/Page/Service 查询宿主（Page/Service 新 provide SearchQueryKey，CRUD reload；Page initApi 示例可刷新）；可选 `history`（localStorage key `amis:search_history`、limit 5、标签选择/单删/清空，Amis 6.13 renderer 未透传 history，Vamis 作为显式扩展）。

- 双站桌面浅色 16 例：根 150×32（mini 30×32）、padding-left 8、14/21 字号行高、搜索按钮 34×31、图标 14×14 top 2px、enhance 主色按钮 34×32、输入 padding 0 2px、禁用底色 `#f7f8fa`/图标 `#b8babf`、placeholder `#b8babf` 全等；默认展开/禁用/加载/增强/清除/mini/CRUD/Service/立即搜索示例结构文案一致。
- Vamis 文档基础/CRUD 示例的 `${&|json}` 输出包含 `__super/__prev` 内部域键（Amis 响应无内部键），属 Tpl debug 数据序列化差非 SearchBox 盒模型；CRUD/Service 与 Page initApi 查询均已接线。`themeCss` 走全局。