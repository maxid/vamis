---
title: Service 功能型容器
outline: deep
---

# Service 功能型容器

::: tip 实现进度 100% · 已完成
主路径全部对齐：独立 Scope、`api` / `schemaApi`、接口联动、轮询、错误 Alert、`reload` / `rebuild` / `setValue`、`dataProvider`、`jsonp:` / `js:` schemaApi、`ws` / `env.wsFetcher` 与 `onWsFetched`。`js:` 与字符串函数需 `env.trusted: true`。双站已核。
:::

部分展示组件自己不会拉接口，要用 `source` 从数据链取数。例如 [Table](./table)、[Cards](./cards)、[List](./list)。`Service` 负责配置初始化接口、写入本域，子组件再按数据链取值。

Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **功能**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽宽度。

`className` / `style` 打在宿主 `div.vamis-node`。

## 基本使用

最基本的用法是配初始化接口 `api`，把返回数据写入自身数据域，子组件再按 [数据链](/concepts/datascope-and-datachain) 取值。

```schema: scope="body"
type: service
api: /api/mock2/page/initData
body:
  type: panel
  title: $title
  body: 现在是：${date}
```

接口返回结构：

```json
{
  "status": 0,
  "msg": "",
  "data": {
    "title": "Test Page Component",
    "date": "2026-12-04 10:01:23"
  }
}
```

子组件里就可以用 `${title}` 和 `${date}`。活接口每次返回当前 `YYYY-MM-DD HH:mm:ss`（Amis 仓是静态 `2017-10-13`），轮询才看得出刷新。静态 `data` 同样进本域，不必先打接口。

## 展示列表

常见组合是 Service + Table：接口里的列表用 `source: $rows` 交给表格。

```schema: scope="body"
{
  "type": "service",
  "api": "/api/mock2/crud/table?perPage=5",
  "body": [
    {
      "type": "table",
      "title": "表格1",
      "source": "$rows",
      "columns": [
        { "name": "engine", "label": "Engine" },
        { "name": "version", "label": "Version" }
      ]
    },
    {
      "type": "table",
      "source": "$rows",
      "columns": [
        { "name": "engine", "label": "Engine" },
        { "name": "version", "label": "Version" }
      ]
    }
  ]
}
```

`table` 配 `source: $rows` 即可拿到接口 `data.rows`。

## 动态渲染页面

`schemaApi` 把接口 `data` 当成子 schema 渲染（有 `type` 就整棵画）。

```schema: scope="body"
type: service
schemaApi: /api/mock2/service/schema?type=tabs
```

接口 `data` 类似：

```json
{
  "status": 0,
  "msg": "",
  "data": {
    "type": "tabs",
    "tabs": [
      { "title": "TabA", "body": "卡片A内容" },
      { "title": "TabB", "body": "卡片B内容" }
    ]
  }
}
```

### jsonp 请求

`schemaApi` 支持 `jsonp:`（或对象 `method: "jsonp"`）：通过动态 `<script>` 加载，自动追加 `_` 与 `_callback` 参数，默认回调名是 `axiosJsonpCallback` + 时间戳；也可以用 `callback` 参数或 `query.callback` 指定全局回调名。脚本加载失败或未触发回调时走 Service 错误提示。

```schema: scope="body"
type: service
schemaApi: jsonp:/api/mock2/service/jsonp
```

接口返回的是立即执行的 JS，通过 `callback` 或 `_callback` 调函数名：

```javascript
(function () {
  window.axiosJsonpCallbackxxxx &&
    window.axiosJsonpCallbackxxxx({
      status: 0,
      msg: '',
      data: {
        type: 'page',
        title: 'jsonp 示例',
        body: 'this is tpl from jsonp'
      }
    });
})();
```

### js 请求

`schemaApi` 支持 `js:`（或对象 `method: "js"`）：先经统一 `env.fetcher` 以 GET 下载一段 JS 源码，再用 `new Function('api', source)(api)` 执行，把返回值当接口 `data`。**只在 `env.trusted: true` 时运行**（Playground 与文档预览默认开启；SDK 默认关闭）；未开启时跳过下载与执行。

```schema: scope="body"
type: service
schemaApi: js:/api/mock2/service/jsschema
```

期望返回一段 JavaScript，例如：

```javascript
return {
  type: 'button',
  label: '按钮修改',
  onClick: (e, props) => {
    alert('消息通知');
  }
};
```

代码里可以通过 `api` 变量拿到当前请求配置，例如 `api.url`。

## 动态渲染表单项

默认 `schemaApi` 渲染页面节点。若要在表单里动态出表单项，接口可以返回 `controls` / `body` 数组（无 `type` 时按表单项落下）：

```json
{
  "status": 0,
  "msg": "",
  "data": {
    "type": "container",
    "body": [
      {
        "type": "input-text",
        "name": "text",
        "label": "文本输入"
      }
    ]
  }
}
```

例如下例（表单槽里的 Service）：

```schema: scope="form-item2"
{
  "type": "service",
  "schemaApi": "/api/mock2/service/schema?type=controls"
}
```

`schemaApi` 也可以同时带回表单数据：接口 `data.data` 会写入当前表单域。

```json
{
  "status": 0,
  "msg": "",
  "data": {
    "data": {
      "a": "b"
    },
    "body": [
      {
        "type": "select",
        "name": "a",
        "label": "选项",
        "options": [
          {"label": "A", "value": "a"},
          {"label": "B", "value": "b"}
        ]
      }
    ]
  }
}
```

## 接口联动

`api` 和 `schemaApi` 都支持 [接口联动](/concepts/linkage)：url 里的 `${tpl}` 随表单域变化会重拉。

```schema: scope="body"
{
    "title": "",
    "type": "form",
    "api": "/api/mock2/form/saveForm?waitSeconds=1",
    "mode": "horizontal",
    "body": [
        {
        "label": "数据模板",
        "type": "select",
        "name": "tpl",
        "value": "tpl1",
        "size": "sm",
        "options": [
            {
            "label": "模板1",
            "value": "tpl1"
            },
            {
            "label": "模板2",
            "value": "tpl2"
            },
            {
            "label": "模板3",
            "value": "tpl3"
            }
        ],
        "description": "<span class=\"text-danger\">请修改该下拉选择器查看效果</span>"
        },
        {
        "type": "service",
        "api": "/api/mock2/form/initData?tpl=${tpl}",
        "body": [
            {
            "label": "名称",
            "type": "input-text",
            "name": "name"
            },
            {
            "label": "作者",
            "type": "input-text",
            "name": "author"
            },
            {
            "label": "请求时间",
            "type": "input-datetime",
            "name": "date"
            }
        ]
        }
    ],
    "actions": []
}
```

变更**数据模板**会触发 Service 重拉，并更新当前数据域。

## 定时轮询刷新

设置 `interval`（ms，最低 1000）会定时重拉 `api` / `schemaApi`；`stopAutoRefreshWhen` 命中表达式时停止。轮询时的 Spinner 遮罩是绝对定位，不会改已渲染内容的盒模型。

```schema: scope="body"
type: service
api: /api/mock2/number/random?waitSeconds=1
interval: 2000
stopAutoRefreshWhen: this.random === 6
body:
  type: panel
  title: 随机数字
  body: 现在是：${random}
```

### 静默轮询

`silentPolling: true` 时轮询不显示 loading（仅配 `interval` 生效）：

```schema: scope="body"
type: service
api: /api/mock2/number/random?waitSeconds=1
interval: 2000
silentPolling: true
stopAutoRefreshWhen: this.random === 6
body:
  type: panel
  title: 随机数字
  body: 现在是：${random}
```

## 通过 WebSocket 实时获取数据

Service 支持通过 WebSocket 获取数据：设置 `ws`（字符串地址，或 `{ url, data, responseKey }` 对象），消息合并进本域并触发 `fetchInited` 与 `dataProvider.onWsFetched`（无示例服务，与 Amis 文档一样不能在线演示）。

可以只设 `ws` 拿实时数据，也可以同时设 `api` 拉全量、`ws` 推增量。默认实现走 `env.wsFetcher(ws, onMessage, onError)`：标准 WebSocket，建连后把 `body`（由对象 `data` 映射而来）JSON 发送，消息 JSON 解析后写入，非 JSON 文本按 `responseKey`（默认 `data`）包装成对象；`ws` 更换或组件卸载时关闭连接。返回体带 `status` / `data` 时按接口格式处理，`status !== 0` 用 `messages.failed` 或 `msg` 报错。

```json
{
  "type": "service",
  "ws": "ws://localhost:8777",
  "body": {
    "type": "panel",
    "title": "$title",
    "body": "随机数：${random}"
  }
}
```

对象形式可在建连时发送初始 `data`：

```json
{
  "type": "service",
  "ws": {
    "url": "ws://localhost:8777?name=${name}",
    "data": {
      "name": "${name}"
    }
  },
  "body": {
    "label": "名称",
    "type": "static",
    "name": "name"
  }
}
```

定制协议（如 socket.io）可以覆盖 `env.wsFetcher`，返回 `{ close }` 供 Service 清理。

## 调用外部函数获取数据

更复杂的取数可以用 `dataProvider`：支持字符串和函数。字符串函数体只在 `env.trusted` 下编译（文档预览 / Playground 默认开；SDK 默认关）。参数是 `data`、`setData`，以及 `env`。

```schema: scope="body"
{
    "type": "service",
    "dataProvider": "setData({ now: new Date().toString() })",
    "body": {
        "type": "tpl",
        "tpl": "现在是：${now}"
    }
}
```

`data` 是当前 Service 数据域，`setData` 写回本域。函数可以返回清理函数，组件销毁时执行：

```schema: scope="body"
{
    "type": "service",
    "dataProvider": "const timer = setInterval(() => { setData({date: new Date().toString()}) }, 1000); return () => { clearInterval(timer) }",
    "body": {
        "type": "tpl",
        "tpl": "现在是：${date}"
    }
}
```

函数类型只能在 JS SDK 或 Vue 宿主里传，不能写进 JSON：

```javascript
{
    "type": "service",
    "dataProvider": (data, setData) => {
      const timer = setInterval(() => {
        setData({date: new Date().toString()})
      }, 1000);
      return () => { clearInterval(timer) }
    },
    "body": {
        "type": "tpl",
        "tpl": "现在是：${date}"
    }
}
```

第三个参数是 `env`，例如 `env.notify`：

```javascript
{
    "type": "service",
    "dataProvider": "env.notify('info', 'msg')"
}
```

### 函数触发事件

字符串也可以按事件挂：`inited`（默认）、`onApiFetched`、`onSchemaApiFetched`、`onWsFetched`。`inited` 不跟接口完成，和 Amis 一样与首次请求并行；`onApiFetched` / `onSchemaApiFetched` 只在挂载那一次 `initFetch` 后跑，轮询和动作 `reload` 不再跑。

```schema: scope="body"
{
    "type": "service",
    "api": "/api/mock2/page/initData",
    "dataProvider": {
        "inited": "setData({ addedNumber: data.number + 1  })",
        "onApiFetched": "setData({ year: new Date(data.date).getFullYear(),  })"
    },
    "data": {
        "number": 8887
    },
    "body": {
        "type": "panel",
        "title": "$title",
        "body": [
            {
                "type": "tpl",
                "wrapperComponent": "p",
                "tpl": "静态数字为：<strong>${addedNumber}</strong>"
            },
            {
                "type": "tpl",
                "wrapperComponent": "p",
                "tpl": "接口返回值的日期为：<strong>${date}</strong>"
            },
            {
                "type": "tpl",
                "wrapperComponent": "p",
                "tpl": "接口返回值的年份为：<strong>${year}</strong>"
            }
        ]
    }
}
```

## 隐藏错误信息

默认会把接口错误以 Alert 画在 Service 顶部，同时 toast。`"showErrorMsg": false` 只藏 Alert，仍保留 toast。

```schema: scope="body"
{
  "type": "service",
  "api": "/api/mock2/page/initDataError",
  "body": [
    {
      "type": "tpl",
      "tpl": "展示错误信息"
    },
    {
      "type": "icon",
      "icon": "fa-solid fa-arrow-up"
    }
  ]
}
```

```schema: scope="body"
{
  "type": "service",
  "api": "/api/mock2/page/initDataError",
  "showErrorMsg": false,
  "body": [
    {
      "type": "tpl",
      "tpl": "不展示错误信息"
    }
  ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| type | `string` | `"service"` | 指定为 Service |
| className | `[ClassName](/types/classname)` | | 打在宿主 |
| body | `[SchemaNode](/types/schemanode)` | | 静态内容；有 schemaApi 结果时被替换 |
| api | `[API](/types/api)` | | 初始化数据域 |
| ws | `string` / `object` | | WebSocket 地址，或 `{ url, data, responseKey, messages }`；走 `env.wsFetcher` |
| dataProvider | `string` / 函数 / `{ inited, onApiFetched, onSchemaApiFetched, onWsFetched }` | | 外部取数。字符串需 `env.trusted`；函数只能在 JS SDK / Vue 宿主传入 |
| initFetch | `boolean` | `true` | `false` 时挂载不拉 `api` |
| schemaApi | `[API](/types/api)` | | 远程子 schema；支持 HTTP、`jsonp:` 与 `js:`（`js:` 需 `env.trusted`） |
| initFetchSchema | `boolean` | `true` | `false` 时挂载不拉 `schemaApi` |
| messages | `Object` | | toast 文案覆写 |
| messages.fetchSuccess | `string` | | 请求成功 toast |
| messages.fetchFailed | `string` | `"初始化失败"` | 请求失败 toast / Alert |
| interval | `number` | | 轮询间隔 ms（最低 1000） |
| silentPolling | `boolean` | `false` | 轮询时不显示 loading |
| stopAutoRefreshWhen | [表达式](/concepts/expression) | | 满足即停止轮询 |
| showErrorMsg | `boolean` | `true` | 是否以 Alert 展示接口错误；`false` 只留 toast |
| name | `string` | | 可 `${id}` 动态名 |
| data | `object` | | 初始数据域 |

## 事件表

当前组件会对外派发以下事件，可以通过 `onEvent` 监听，`actions` 里用 `${事件参数名}` 或 `${event.data.[事件参数名]}` 取值，详见 [事件动作](/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| init | - | 挂载后触发 |
| fetchInited | `responseData` / `responseStatus` / `responseMsg` / `error`，以及当前域字段 | api 或 ws 消息完成 |
| fetchSchemaInited | 同上 | schemaApi 完成 |

### init

```schema: scope="body"
{
  "type": "service",
  "api": "/api/mock2/page/initData",
  "body": {
    "type": "panel",
    "title": "$title",
    "body": "现在是：${date}"
  },
  "onEvent": {
    "init": {
      "actions": [
        {
          "actionType": "toast",
          "args": {
            "msg": "init"
          }
        }
      ]
    }
  }
}
```

### fetchInited

```schema: scope="body"
{
  "type": "service",
  "api": "/api/mock2/page/initData",
  "body": [
    {
      "type": "panel",
      "title": "$title",
      "body": "现在是：${date}"
    }
  ],
  "onEvent": {
    "fetchInited": {
      "actions": [
        {
          "actionType": "toast",
          "args": {
            "msg": "title:${event.data.responseData.title}，date:${date}，status:${event.data.responseStatus}"
          }
        }
      ]
    }
  }
}
```

### fetchSchemaInited

```schema: scope="body"
[
  {
    "type": "service",
    "schemaApi": "/api/mock2/service/schema?type=tabs",
    "onEvent": {
      "fetchSchemaInited": {
        "actions": [
          {
            "actionType": "toast",
            "args": {
              "msg": "type:${event.data.responseData.type}，status:${event.data.responseStatus}"
            }
          }
        ]
      }
    }
  }
]
```

## 动作表

其他组件可通过 `actionType` + `componentId` 触发，详见 [事件动作](/concepts/event-action)。

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| reload | - | 重拉 `api`，刷新数据域 |
| rebuild | - | 按 `args` 重拉 `schemaApi`，重建子 schema |
| setValue | - | 更新数据域 |

### reload

#### 只做刷新

```schema: scope="body"
[
  {
    "type": "button",
    "label": "刷新请求",
    "onEvent": {
      "click": {
        "actions": [
          {
            "componentId": "service-reload",
            "actionType": "reload"
          }
        ]
      }
    }
  },
  {
    "type": "service",
    "id": "service-reload",
    "name": "service-reload",
    "api": "/api/mock2/number/random",
    "body": "现在是：${random}"
  }
]
```

#### 发送数据并刷新

配了 `data` 会先合并进目标数据域（`dataMergeMode: override` 则覆盖），再请求。

```schema: scope="body"
[
  {
    "type": "button",
    "label": "刷新请求",
    "onEvent": {
      "click": {
        "actions": [
          {
            "componentId": "service-reload",
            "actionType": "reload",
            "data": {
              "date": "${NOW()}"
            }
          }
        ]
      }
    }
  },
  {
    "type": "service",
    "id": "service-reload",
    "name": "service-reload",
    "api": "/api/mock2/number/random",
    "body": "现在是：${random}, 当前时间：${date}"
  }
]
```

### rebuild

基于 `args` 和 `schemaApi` 绑定变量，让 Service 拉不同的 schema。

```schema: scope="body"
[
  {
    "type": "alert",
    "body": "请选择一种构建方式生成组件",
    "level": "info",
    "showIcon": true,
    "className": "mb-3",
    "visibleOn": "this.schemaType == null"
  },
  {
    "type": "button-group",
    "tiled": true,
    "className": "mb-3",
    "buttons": [
      {
        "type": "action",
        "label": "构建form",
        "icon": "fa fa-hammer",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "rebuild",
                "componentId": "service-rebuild",
                "args": {
                  "schemaType": "form"
                }
              }
            ]
          }
        }
      },
      {
        "type": "action",
        "label": "构建tabs",
        "icon": "fa fa-hammer",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "rebuild",
                "componentId": "service-rebuild",
                "args": {
                  "schemaType": "tabs"
                }
              }
            ]
          }
        }
      },
      {
        "type": "action",
        "label": "构建crud",
        "icon": "fa fa-hammer",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "rebuild",
                "componentId": "service-rebuild",
                "args": {
                  "schemaType": "crud"
                }
              }
            ]
          }
        }
      }
    ]
  },
  {
    "type": "service",
    "id": "service-rebuild",
    "name": "service-rebuild",
    "schemaApi": {
      "url": "/api/mock2/service/schema?type=${schemaType}",
      "method": "post",
      "sendOn": "this.schemaType != null"
    }
  }
]
```

### setValue

#### 合并数据

默认 `setValue` 会把新数据与目标组件数据合并。

```schema: scope="body"
[
    {
      "type": "button",
      "label": "更新数据",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "service-setvalue",
              "args": {
                "value": {
                  "name": "vamis",
                  "email": "vamis@example.com"
                }
              }
            }
          ]
        }
      }
    },
    {
      "type": "service",
      "id": "service-setvalue",
      "name": "service-setvalue",
      "data": {
        "name": "vamis",
        "email": "vamis@example.com"
      },
      "body": [
        {
          "type": "tpl",
          "tpl": "名字：${name|default:'-'}，邮箱：${email|default:'-'}"
        }
      ]
    }
]
```

#### 覆盖数据

`"dataMergeMode": "override"` 覆盖目标组件数据。

```schema: scope="body"
[
    {
      "type": "button",
      "label": "更新数据",
      "onEvent": {
        "click": {
          "actions": [
            {
              "actionType": "setValue",
              "componentId": "service-setvalue",
              "args": {
                "value": {
                  "name": "vamis"
                }
              },
              "dataMergeMode": "override"
            }
          ]
        }
      }
    },
    {
      "type": "service",
      "id": "service-setvalue",
      "name": "service-setvalue",
      "data": {
        "name": "vamis",
        "email": "vamis@example.com"
      },
      "body": [
        {
          "type": "tpl",
          "tpl": "名字：${name|default:'-'}，邮箱：${email|default:'-'}"
        }
      ]
    }
]
```

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- `js:` schemaApi 与 `dataProvider` / adaptor 等字符串函数体遵守 `env.trusted`：未开启时不下载、不执行（`requestApi` 返回 skipped）；Playground / 文档预览默认开，SDK 默认关。Amis 6.13 无此开关、始终执行。`jsonp:` 走动态 `<script>`，不受 `env.trusted` 限制；自动追加 `_` 与 `_callback`，默认回调 `axiosJsonpCallback…`，也认 `query.callback` / URL `callback`。
- `ws` 走 `env.wsFetcher(ws, onMessage, onError)`，默认实现对齐 Amis `defaultOptions.wsFetcher`（`body` 建连发送、JSON 解析、非 JSON 按 `responseKey` 回落、返回 `{ close }`）；`ws` 更换 / 移除与组件卸载都会关闭连接。消息后更新数据、触发 `dataProvider.onWsFetched` 与 `fetchInited`；`status !== 0` 用 `messages.failed` 或 `msg` 报错。`rebuild` 的 `args` 直接作为本次 schemaApi 请求上下文。
- 新增 `jsonp 请求` / `js 请求` 活示例双站（同数据同状态）已拍：Vamis 与 Amis 渲染的 `Page` 标题 24px、正文 16px、标题/正文 16/12 内边距、按钮 82×32 与 14px/21px 字号一致；Vamis 沿用全局 Page/Button 既有皮肤（flex 标题、无内层 span、token 边框色），非本组件差异。
- 展示列表 schema 写 `perPage=5`：Vamis mock 认 query，两表各 5 行；Amis `crud/table.js` 把 `perPage` 钉死 10。`engine` 随机后缀对齐 sample mock。
- 动态渲染表单项、rebuild「构建 form」mock 末项 `static`：Amis 文档站把 `AMIS_HOST` 换成其文档域名，Vamis 换成文档站 `https://maxid.github.io/vamis/`（不是 GitHub 仓库地址）。rebuild「构建 crud」对齐 Amis `service/schema.js` 全表（条件搜索 / 批量 / 7 列 + 操作），接口走 `/api/mock2/sample`；Amis 走对象存储 sample。`bulkActions` 补了 `type: button`（Amis Action 可省略 type）。filter 标题栏 / CRUD 工具栏盒模型仍走 CRUD 缺口，本刀不改 CRUD。
- jsonp / `js:` mock 端点返回 `text/javascript` 源码（`js:` 的源码执行 `return { type: 'button', … }`），协议对齐 Amis mock；静态站（GitHub Pages）没有后端时，`/api/` 的 JSONP `<script>` 也由 Playground mock handler 拦截。
