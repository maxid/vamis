---
title: Chart 图表
outline: deep
---

# Chart 图表

::: warning 实现进度 88% · 进行中
对照 Amis 6.13.0 `Chart.tsx` 与 `docs/zh-CN/components/chart.md`（21 个示例）补齐：`mapURL` / `mapName`（GeoJSON 注册地图）、`dataFilter`、`initFetch`、`config` 数据映射与 function 字符串恢复、`trackExpression`、`init` / `click` / `mouseover` / `legendselectchanged` / `finished` 事件、`reload` / `setValue`（Chart 本地数据域）与 ECharts `dispatchAction` 动作、cxd chartTheme / `chartTheme` / `themeCss` / `wrapperCustomStyle`、LazyComponent 与容器 resize。其中 20 个 schema 示例与 Amis 文档 JSON 解析后一致，「加载百度地图」示例改为输入 AK 确认后再加载（`ak` 支持 `${}` 数据映射、为空不加载）；桌面 / 375px、浅 / 深色双站截图、计算样式与交互实测见验证规格。`loadBaiduMap` 会先注册 ECharts `bmap` 扩展再按 `ak` 加载百度地图脚本。余 echarts-stat / dataTool / wordcloud 与 `env.loadChartExtends()`（差异见文末「和 Amis 的差异」）。
:::

图表走 echarts，配置格式与 echarts 相同。对齐 Amis 同名 schema；YAML 与 JSON 同等有效。属于侧栏分类 **数据展示**。

## 基本用法

```schema: scope="body"
{
    "type": "chart",
    "api": "/api/mock2/chart/chart",
    "interval": 5000
}
```

api 返回支持两种格式，一种是直接返回完整 echarts 配置，数据包含在配置里，具体格式请参考后面的静态数据写法，另一种是返回纯数据，具体请参考动态数据写法。

## 静态数据

在 `config` 里填写完整的 echarts 配置，这里的数据是静态的。

```schema: scope="body"
{
    "type": "chart",
    "config": {
        "title": {
            "text": "极坐标双数值轴"
        },
        "legend": {
            "data": [
                "line"
            ]
        },
        "polar": {
            "center": [
                "50%",
                "54%"
            ]
        },
        "tooltip": {
            "trigger": "axis",
            "axisPointer": {
                "type": "cross"
            }
        },
        "angleAxis": {
            "type": "value",
            "startAngle": 0
        },
        "radiusAxis": {
            "min": 0
        },
        "series": [
            {
                "coordinateSystem": "polar",
                "name": "line",
                "type": "line",
                "showSymbol": false,
                "data": [
                    [
                        0,
                        0
                    ],
                    [
                        0.03487823687206265,
                        1
                    ],
                    [
                        0.06958655048003272,
                        2
                    ],
                    [
                        0.10395584540887964,
                        3
                    ],
                    [
                        0.13781867790849958,
                        4
                    ],
                    [
                        0.17101007166283433,
                        5
                    ],
                    [
                        0.2033683215379001,
                        6
                    ],
                    [
                        0.2347357813929454,
                        7
                    ],
                    [
                        0.26495963211660245,
                        8
                    ],
                    [
                        0.2938926261462365,
                        9
                    ],
                    [
                        0.3213938048432697,
                        10
                    ]
                ]
            }
        ],
        "animationDuration": 2000
    },
    "clickAction": {
        "actionType": "dialog",
        "dialog": {
            "title": "详情",
            "body": [
                {
                    "type": "tpl",
                    "tpl": "<span>当前选中值 ${value|json}<span>"
                },
                {
                    "type": "chart",
                    "api": "/api/mock2/chart/chart1"
                }
            ]
        }
    }
}
```

## 动态数据

如果要实现动态数据，需要在 config 中做调整，比如将前面的例子改成如下写法

```schema: scope="body"
{
  "type": "chart",
  "api": "/api/mock2/chart/chartData",
  "config": {
    "xAxis": {
      "type": "category",
      "data": [
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat"
      ]
    },
    "yAxis": {
      "type": "value"
    },
    "series": [
      {
        "data": "${line || []}",
        "type": "line"
      }
    ]
  }
}
```

> Echarts 中有些配置不能为未定义，所以要使用变量，最好使用类似上面的 `${line || []}` 写法配置默认值，保证在数据加载完前渲染也不会报错

其中 api 返回内容是如下写法，可以看到通过[数据映射](/concepts/data-mapping)语法，我们可以将 api 放回结果中的 line 字段作为折线的数据。

```json
{
  "status": 0,
  "msg": "ok",
  "data": {
    "line": [65, 63, 10, 73, 42, 21]
  }
}
```

除了 `config` 中的 `data`，`config` 里的其它属性也都支持数据映射，还能支持数据映射中的各种过滤器。

### 使用上层数据接口

有时候数据是在上层获取的，比如通过 service 中返回了数据，这时需要通过 `trackExpression` 来指定跟踪什么数据，比如下面的例子，数据是从 service 获取的就需要配置 `trackExpression`。

> 如果`trackExpression` 追踪的数据是**对象数据**，可以使用[数据映射](/concepts/data-mapping)的`json`方法将数据序列化之后再比较，例如`"trackExpression": "${fieldToTrack|json}"`

```schema: scope="body"
{
  "type": "service",
  "api": "/api/mock2/chart/chartData",
  "interval": 3000,
  "body": [
    {
      "type": "chart",
      "trackExpression": "${line}",
      "config": {
        "xAxis": {
          "type": "category",
          "data": [
            "Mon",
            "Tue",
            "Wed",
            "Thu",
            "Fri",
            "Sat"
          ]
        },
        "yAxis": {
          "type": "value"
        },
        "series": [
          {
            "data": "${line || []}",
            "type": "line"
          }
        ]
      }
    }
  ]
}
```

## 配置图表点击行为

可以通过配置`"clickAction": {}`，来指定图表节点的点击行为，支持 Vamis 的 [行为](./action)。

然后在配置的行为中可以通过 [数据链](/concepts/datascope-and-datachain) 获取到 [echarts 鼠标事件](https://echarts.apache.org/zh/api.html#events.%E9%BC%A0%E6%A0%87%E4%BA%8B%E4%BB%B6.click) 的值，例如下面例子中可以通过`${value|json}`获取到点击节点的`传入的数据值`

> 点击下面坐标中的节点查看效果！

```schema: scope="body"
{
  "type": "chart",
  "config": {
    "title": {
      "text": "极坐标双数值轴"
    },
    "legend": {
      "data": [
        "line"
      ]
    },
    "polar": {
      "center": [
        "50%",
        "54%"
      ]
    },
    "tooltip": {
      "trigger": "axis",
      "axisPointer": {
        "type": "cross"
      }
    },
    "angleAxis": {
      "type": "value",
      "startAngle": 0
    },
    "radiusAxis": {
      "min": 0
    },
    "series": [
      {
        "coordinateSystem": "polar",
        "name": "line",
        "type": "line",
        "showSymbol": false,
        "data": [
          [
            0,
            0
          ],
          [
            0.03487823687206265,
            1
          ],
          [
            0.06958655048003272,
            2
          ],
          [
            0.10395584540887964,
            3
          ],
          [
            0.13781867790849958,
            4
          ],
          [
            0.17101007166283433,
            5
          ],
          [
            0.2033683215379001,
            6
          ],
          [
            0.2347357813929454,
            7
          ],
          [
            0.26495963211660245,
            8
          ],
          [
            0.2938926261462365,
            9
          ],
          [
            0.3213938048432697,
            10
          ]
        ]
      }
    ],
    "animationDuration": 2000
  },
  "clickAction": {
    "actionType": "dialog",
    "dialog": {
      "title": "详情",
      "body": [
        {
          "type": "tpl",
          "tpl": "<p>当前选中值 ${value|json}</p> <p>seriesType ${seriesType}</p> <p>seriesIndex ${seriesIndex}</p> <p>seriesName ${seriesName}</p> <p>name ${name}</p> <p>dataIndex ${dataIndex}</p>"
        },
        {
          "type": "chart",
          "api": "/api/mock2/chart/chart1"
        }
      ]
    }
  }
}
```

具体能拿到的参数请参考 [Echarts](https://echarts.apache.org/handbook/zh/concepts/event#%E9%BC%A0%E6%A0%87%E4%BA%8B%E4%BB%B6%E7%9A%84%E5%A4%84%E7%90%86) 的文档，官方定义如下

```typescript
type EventParams = {
  // 当前点击的图形元素所属的组件名称，
  // 其值如 'series'、'markLine'、'markPoint'、'timeLine' 等。
  componentType: string;
  // 系列类型。值可能为：'line'、'bar'、'pie' 等。当 componentType 为 'series' 时有意义。
  seriesType: string;
  // 系列在传入的 option.series 中的 index。当 componentType 为 'series' 时有意义。
  seriesIndex: number;
  // 系列名称。当 componentType 为 'series' 时有意义。
  seriesName: string;
  // 数据名，类目名
  name: string;
  // 数据在传入的 data 数组中的 index
  dataIndex: number;
  // 传入的原始数据项
  data: Object;
  // sankey、graph 等图表同时含有 nodeData 和 edgeData 两种 data，
  // dataType 的值会是 'node' 或者 'edge'，表示当前点击在 node 还是 edge 上。
  // 其他大部分图表中只有一种 data，dataType 无意义。
  dataType: string;
  // 传入的数据值
  value: number | Array;
  // 数据图形的颜色。当 componentType 为 'series' 时有意义。
  color: string;
};
```

## 远程拉取动态配置项

配置`api`，来远程拉取图标配置

```schema: scope="body"
{
  "type": "chart",
  "api": "/api/mock2/chart/chart1"
}
```

## 通过组件间联动，更新图表

```schema: scope="body"
[
  {
    "type": "form",
    "title": "过滤条件",
    "target": "chart1,chart2",
    "submitOnInit": true,
    "className": "m-b",
    "wrapWithPanel": false,
    "mode": "inline",
    "body": [
      {
        "type": "input-date",
        "label": "开始日期",
        "name": "starttime",
        "value": "-8days",
        "maxDate": "${endtime}"
      },
      {
        "type": "input-date",
        "label": "结束日期",
        "name": "endtime",
        "value": "-1days",
        "minDate": "${starttime}"
      },
      {
        "type": "input-text",
        "label": "条件",
        "name": "name",
        "addOn": {
          "type": "submit",
          "label": "搜索",
          "level": "primary"
        }
      }
    ],
    "actions": []
  },
  {
    "type": "divider"
  },
  {
    "type": "grid",
    "className": "m-t-lg",
    "columns": [
      {
        "type": "chart",
        "name": "chart1",
        "initFetch": false,
        "api": "/api/mock2/chart/chart?name=$name&starttime=${starttime}&endtime=${endtime}"
      },
      {
        "type": "chart",
        "name": "chart2",
        "initFetch": false,
        "api": "/api/mock2/chart/chart2?name=$name"
      }
    ]
  }
]
```

## 对函数配置的特殊支持

ECharts 中有些配置项可以写函数，比如 formatter 和 sort，但在 JSON 里无法写函数，因此我们做了特殊支持，将看起来像函数的字符串转成了函数：

```schema: scope="body"
{
  "type": "chart",
  "config": {
    "legend": {
      "formatter": "function (name) { return 'Legend ' + name;}"
    },
    "dataset": {
      "source": [
        [
          "type",
          "2012",
          "2013",
          "2014",
          "2015",
          "2016"
        ],
        [
          "Forest",
          320,
          332,
          301,
          334,
          390
        ],
        [
          "Steppe",
          220,
          182,
          191,
          234,
          290
        ],
        [
          "Desert",
          150,
          232,
          201,
          154,
          190
        ],
        [
          "Wetland",
          98,
          77,
          101,
          99,
          40
        ]
      ]
    },
    "xAxis": {
      "type": "category",
      "axisTick": {
        "show": false
      }
    },
    "yAxis": {},
    "series": [
      {
        "type": "bar",
        "seriesLayoutBy": "row"
      },
      {
        "type": "bar",
        "seriesLayoutBy": "row"
      },
      {
        "type": "bar",
        "seriesLayoutBy": "row"
      },
      {
        "type": "bar",
        "seriesLayoutBy": "row"
      }
    ]
  }
}
```

## 使用地图

ECharts 版本升级到 5.0.0 后，为了规避政策风险删除了之前的地图 geojson，如果需要这个功能需要手动引入。

方法是去 `https://github.com/apache/echarts/tree/master/test/data/map/js` 下载 `china.js` 和 `world.js`。

对于 npm 版本，直接 `import` 这两个文件就行。

Vamis 的 Chart 通过动态 `import('echarts')` 按需加载 ECharts，不需要 `amisRequire` 或预先挂 `window.echarts`。需要内置 `china.js` / `world.js` 时，直接使用下面的 `mapURL` + `mapName` 配置即可；也可在宿主里用 `echarts.registerMap` 注册同名地图。

## 地图配置

新增了 `mapURL` 及 `mapName` 两个配置项

```schema: scope="body"
{
  "type": "chart",
  "mapURL": "/api/map/HK",
  "mapName": "HK",
  "height": 600,
  "config": {
    "title": {
      "text": "Population Density of Hong Kong （2011）",
      "subtext": "Data from Wikipedia"
    },
    "tooltip": {
      "trigger": "item",
      "formatter": "{b}<br/>{c} (p / km2)"
    },
    "toolbox": {
      "show": true,
      "orient": "vertical",
      "left": "right",
      "top": "center",
      "feature": {
        "dataView": {
          "readOnly": false
        },
        "restore": {},
        "saveAsImage": {}
      }
    },
    "visualMap": {
      "min": 800,
      "max": 50000,
      "text": [
        "High",
        "Low"
      ],
      "realtime": false,
      "calculable": true,
      "inRange": {
        "color": [
          "lightskyblue",
          "yellow",
          "orangered"
        ]
      }
    },
    "series": [
      {
        "name": "香港18区人口密度",
        "type": "map",
        "map": "HK",
        "label": {
          "show": true
        },
        "data": [
          {
            "name": "中西区",
            "value": 20057.34
          },
          {
            "name": "湾仔",
            "value": 15477.48
          },
          {
            "name": "东区",
            "value": 31686.1
          },
          {
            "name": "南区",
            "value": 6992.6
          },
          {
            "name": "油尖旺",
            "value": 44045.49
          },
          {
            "name": "深水埗",
            "value": 40689.64
          },
          {
            "name": "九龙城",
            "value": 37659.78
          },
          {
            "name": "黄大仙",
            "value": 45180.97
          },
          {
            "name": "观塘",
            "value": 55204.26
          },
          {
            "name": "葵青",
            "value": 21900.9
          },
          {
            "name": "荃湾",
            "value": 4918.26
          },
          {
            "name": "屯门",
            "value": 5881.84
          },
          {
            "name": "元朗",
            "value": 4178.01
          },
          {
            "name": "北区",
            "value": 2227.92
          },
          {
            "name": "大埔",
            "value": 2180.98
          },
          {
            "name": "沙田",
            "value": 9172.94
          },
          {
            "name": "西贡",
            "value": 3368
          },
          {
            "name": "离岛",
            "value": 806.98
          }
        ],
        "nameMap": {
          "Central and Western": "中西区",
          "Eastern": "东区",
          "Islands": "离岛",
          "Kowloon City": "九龙城",
          "Kwai Tsing": "葵青",
          "Kwun Tong": "观塘",
          "North": "北区",
          "Sai Kung": "西贡",
          "Sha Tin": "沙田",
          "Sham Shui Po": "深水埗",
          "Southern": "南区",
          "Tai Po": "大埔",
          "Tsuen Wan": "荃湾",
          "Tuen Mun": "屯门",
          "Wan Chai": "湾仔",
          "Wong Tai Sin": "黄大仙",
          "Yau Tsim Mong": "油尖旺",
          "Yuen Long": "元朗"
        }
      }
    ]
  }
}
```

## 加载百度地图

配置 `loadBaiduMap` 后会加载百度地图，需要配置 `ak`（支持 `${}` 数据映射，解析为空字符串时不发起地图脚本请求）。下面示例先输入 AK，点击「加载地图」写入数据域后才挂载图表并加载地图，避免边输入边用残缺的 AK 拉取脚本。

```schema: scope="body"
{
  "type": "container",
  "body": [
    {
      "type": "input-text",
      "name": "akInput",
      "label": "百度地图 AK",
      "placeholder": "请输入百度地图 AK",
      "clearable": true,
      "trimContents": true,
      "addOn": {
        "type": "button",
        "label": "加载地图",
        "level": "primary",
        "onEvent": {
          "click": {
            "actions": [
              {
                "actionType": "setValue",
                "args": {
                  "value": {
                    "ak": "${akInput}"
                  }
                }
              }
            ]
          }
        }
      }
    },
    {
      "type": "tpl",
      "tpl": "尚未加载地图：输入百度地图 AK 后点击「加载地图」。",
      "className": "text-sm text-muted-foreground",
      "hiddenOn": "${ak}"
    },
    {
      "type": "chart",
      "loadBaiduMap": true,
      "ak": "${ak}",
      "visibleOn": "${ak}",
      "config": {
        "bmap": {
          "center": [
            116.414,
            39.915
          ],
          "zoom": 14,
          "roam": true
        }
      }
    }
  ]
}
```

## 动态处理 echart 配置

echarts 的 config 一般是静态配置的，支持简单的数据映射。如果你觉得还不够灵活可以通过自己手写逻辑代码来完成配置。

通过配置 dataFiler 来处理。

```schema: scope="body"
{
  "type": "chart",
  "data": {
    "line": [
      65,
      63,
      10,
      73,
      42,
      21
    ],
    "line2": [
      22,
      33,
      90,
      20,
      11,
      33
    ]
  },
  "config": {
    "xAxis": {
      "type": "category",
      "data": [
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat"
      ]
    },
    "yAxis": {
      "type": "value"
    }
  },
  "dataFilter": "config.series = [];Object.keys(data).forEach(function(key) {config.series.push({data: data[key], type: 'line'})})"
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `type` | `string` | `"chart"` | 指定为 chart 渲染器 |
| `className` | `string` | | 外层 class（Vamis 落在 `.vamis-node` 包装层） |
| `body` | [SchemaNode](/types/schemanode) | | 基类内容容器字段；Amis `Chart.tsx` 不渲染 `body`，Vamis 同 |
| `api` | [API](/types/api) | | 配置项接口；默认挂载拉取一次，`initFetch: false` 关闭。地址或 `trackExpression` 变化时再拉 |
| `source` | [数据映射](/concepts/data-mapping) | | 通过数据映射获取数据链中变量值作为配置 |
| `initFetch` | `boolean` | | 组件初始化时是否请求接口；`false` 跳过初始拉取（`init` 事件 `preventDefault` 同样阻止初始拉取） |
| `interval` | `number` | | 刷新间隔（毫秒），拉完再 `setTimeout`，`Math.max(interval, 1000)` |
| `config` / `chart` | `object` 或 `string` | | ECharts 配置；`config` 对齐 Amis，`chart` 为 Vamis 等价别名。字符串按 JS 字面量解析；支持 function 字符串 |
| `style` | `object` | | 根元素 style；其中 `width` / `height` 优先 |
| `width` / `height` | `string` \| `number` | `100%` / `300px` | 根元素宽高；对齐 Amis `style.width \|\| width \|\| '100%'`、`style.height \|\| height \|\| '300px'` |
| `replaceChartOption` | `boolean` | `false` | 每次更新是完全覆盖配置项还是追加（`setOption(option, replace)`） |
| `trackExpression` | `string` | | 当这个表达式的值有变化时用当前数据重绘 `config`；追踪对象请用 `\|json` 序列化，如 `${fieldToTrack\|json}` |
| `dataFilter` | `string` | | 自定义 ECharts config 转换，函数签名 `function(config, echarts, data) { return config; }`，配置时直接写函数体。在数据映射之前执行；返回 falsy 沿用原 config；异常只 `console.warn` |
| `mapURL` | [API](/types/api) | | 地图 GeoJSON 地址；与 `mapName` 一起在 init 前 `echarts.registerMap(mapName, geoJSON)`，`mapURL` 过期变化时重新注册 |
| `mapName` | `string` | | 地图名称；支持数据域表达式（如 `${region}`） |
| `loadBaiduMap` | `boolean` | | 为真时在 init 前加载 `echarts/extension/bmap/bmap`，再按 `ak` 加载百度地图 JS API v3（`ak` 解析为空时不加载） |
| `ak` | `string` | | 百度地图 AK，支持 `${}` 数据映射；`loadBaiduMap` 为真时生效 |
| `unMountOnHidden` | `boolean` | `false` | 滚出视口是否卸载画布。Amis 源码有、文档属性表未列 |
| `chartTheme` | `object` | | ECharts 自定义主题：`echarts.registerTheme('custom', chartTheme)` 并以 `custom` 初始化。未设时浅色注入 Amis cxd `chartTheme`，深色回落 ECharts 默认（对齐 Amis 主题行为） |
| `disableDataMapping` | `boolean` | `false` | 关闭 config 的 `${}` 数据映射（Amis `Chart.tsx` 消费的字段） |
| `data` | `object` | | 组件级默认数据，映射后与父域合并（父域优先），并作为 `setValue` / `reload` 本地数据域的底 |
| `themeCss` / `wrapperCustomStyle` | `object` | | 走 Vamis 主题管道：`themeCss.baseControlClassName` 落 `.vamis-chart`；`wrapperCustomStyle` 生成 `wrapperCustomStyle-{id}` |
| `onEvent` | `object` | | 见事件表 |
| `visibleOn` / `hiddenOn` | `string` | | 显隐表达式 |

画布始终包一层内核 [LazyComponent](/concepts/schema#lazycomponent)（对齐 Amis Chart）。默认进视口才初始化 echarts；`unMountOnHidden: true` 才在滚出时拆掉画布。Chart 的 `api` 仍在组件挂载时发，不跟画布可见性走。

渲染顺序对齐 Amis `Chart.renderChart`：`config` 字符串求值 → `dataFilter(config, echarts, data)` → config 数据映射（`disableDataMapping` 可关）→ function 字符串恢复 → `setOption`。`api` 返回无 `series` 且配置了 `config` 时，结果合并进数据域重绘 `config`；否则直接用返回的 option 渲染。

事件 / 动作的数据域与 Amis 一致：`setValue` 与 `reload` 的 `data` 更新 Chart 本地数据域（不污染父域），`setData` / `setValue` 默认合并、`dataMergeMode: override` 覆盖；`getData()` 返回该本地数据域。

## 事件表

> 2.4.1 及以上版本

当前组件会对外派发以下事件，可以通过`onEvent`来监听这些事件，并通过`actions`来配置执行的动作，在`actions`中可以通过`${事件参数名}`或`${event.data.[事件参数名]}`来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

事件数据在 Chart 本地数据域基础上合并 ECharts 参数：`click` / `mouseover` 只带 `componentType`、`seriesType`、`seriesIndex`、`seriesName`、`name`、`dataIndex`、`data`、`dataType`、`value`、`color`；`legendselectchanged` 只带 `name`、`selected`；`finished` 带非枚举的 `echarts` 实例（`Object.keys` / `|json` 不含它，可写 `${event.data.echarts}` 调 `getDataURL()`）。

| 事件名称            | 事件参数                                                                             | 说明                                                |
| ------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------- |
| init                | -                                                                                    | 组件实例被创建并插入 DOM 中时触发。2.4.1 及以上版本 |
| click               | 查看[ECharst 事件与行为文档](https://echarts.apache.org/handbook/zh/concepts/event/) | 鼠标点击时触发                                      |
| mouseover           | 查看[ECharst 事件与行为文档](https://echarts.apache.org/handbook/zh/concepts/event/) | 鼠标悬浮时触发                                      |
| legendselectchanged | 查看[ECharst 事件与行为文档](https://echarts.apache.org/handbook/zh/concepts/event/) | 切换图例选中状态时触发                              |
| finished | {echarts: echarts.init(ref, theme)} | echarts 图表绘制完成, version > 6.11.0                              |

### init

```schema: scope="body"
{
    "type": "chart",
    "id": "chart01",
    "api": "/api/mock2/chart/chartData",
    "config": {
      "xAxis": {
        "type": "category",
        "data": [
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat"
        ]
      },
      "yAxis": {
        "type": "value"
      },
      "series": [
        {
          "data": "${line || []}",
          "type": "line"
        }
      ]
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

### click

用户鼠标操作点击时触发，例如点击下图蓝色线条上的数据点，将弹出详情。

```schema: scope="body"
{
    "type": "chart",
    "onEvent": {
    "click": {
        "actions": [
        {
            "actionType": "dialog",
            "dialog": {
            "title": "详情",
            "body": [
                {
                "type": "tpl",
                "tpl": "<span>当前选中值 ${value|json}<span>"
                },
                {
                "type": "chart",
                "api": "/api/mock2/chart/chart1"
                }
            ]
            }
        }
        ]
    }
    },
    "config": {
    "title": {
        "text": "极坐标双数值轴"
    },
    "legend": {
        "data": [
        "line"
        ]
    },
    "polar": {
        "center": [
        "50%",
        "54%"
        ]
    },
    "tooltip": {
        "trigger": "axis",
        "axisPointer": {
        "type": "cross"
        }
    },
    "angleAxis": {
        "type": "value",
        "startAngle": 0
    },
    "radiusAxis": {
        "min": 0
    },
    "series": [
        {
        "coordinateSystem": "polar",
        "name": "line",
        "type": "line",
        "showSymbol": false,
        "data": [
            [
            0,
            0
            ],
            [
            0.03487823687206265,
            1
            ],
            [
            0.06958655048003272,
            2
            ],
            [
            0.10395584540887964,
            3
            ],
            [
            0.13781867790849958,
            4
            ],
            [
            0.17101007166283433,
            5
            ],
            [
            0.2033683215379001,
            6
            ],
            [
            0.2347357813929454,
            7
            ],
            [
            0.26495963211660245,
            8
            ],
            [
            0.2938926261462365,
            9
            ],
            [
            0.3213938048432697,
            10
            ]
        ]
        }
    ],
    "animationDuration": 2000
    }
}
```

### mouseover

用户鼠标悬浮时触发，例如悬浮到下图蓝色线条上的数据点，将弹出详情。

```schema: scope="body"
{
    "type": "chart",
    "onEvent": {
    "mouseover": {
        "actions": [
        {
            "actionType": "dialog",
            "dialog": {
            "title": "详情",
            "body": [
                {
                "type": "tpl",
                "tpl": "<span>当前选中值 ${value|json}<span>"
                },
                {
                "type": "chart",
                "api": "/api/mock2/chart/chart1"
                }
            ]
            }
        }
        ]
    }
    },
    "config": {
    "title": {
        "text": "极坐标双数值轴"
    },
    "legend": {
        "data": [
        "line"
        ]
    },
    "polar": {
        "center": [
        "50%",
        "54%"
        ]
    },
    "tooltip": {
        "trigger": "axis",
        "axisPointer": {
        "type": "cross"
        }
    },
    "angleAxis": {
        "type": "value",
        "startAngle": 0
    },
    "radiusAxis": {
        "min": 0
    },
    "series": [
        {
        "coordinateSystem": "polar",
        "name": "line",
        "type": "line",
        "showSymbol": false,
        "data": [
            [
            0,
            0
            ],
            [
            0.03487823687206265,
            1
            ],
            [
            0.06958655048003272,
            2
            ],
            [
            0.10395584540887964,
            3
            ],
            [
            0.13781867790849958,
            4
            ],
            [
            0.17101007166283433,
            5
            ],
            [
            0.2033683215379001,
            6
            ],
            [
            0.2347357813929454,
            7
            ],
            [
            0.26495963211660245,
            8
            ],
            [
            0.2938926261462365,
            9
            ],
            [
            0.3213938048432697,
            10
            ]
        ]
        }
    ],
    "animationDuration": 2000
    }
}
```

### legendselectchanged

图例开关的行为会触发 legendselectchanged 事件。

```schema: scope="body"
{
    "type": "chart",
    "onEvent": {
    "legendselectchanged": {
        "actions": [
        {
            "actionType": "toast",
            "args": {
            "msg": "${event.data|json}"
            }
        }
        ]
    }
    },
    "config": {
    "title": {
        "text": "极坐标双数值轴"
    },
    "legend": {
        "data": [
        "line"
        ]
    },
    "polar": {
        "center": [
        "50%",
        "54%"
        ]
    },
    "tooltip": {
        "trigger": "axis",
        "axisPointer": {
        "type": "cross"
        }
    },
    "angleAxis": {
        "type": "value",
        "startAngle": 0
    },
    "radiusAxis": {
        "min": 0
    },
    "series": [
        {
        "coordinateSystem": "polar",
        "name": "line",
        "type": "line",
        "showSymbol": false,
        "data": [
            [
            0,
            0
            ],
            [
            0.03487823687206265,
            1
            ],
            [
            0.06958655048003272,
            2
            ],
            [
            0.10395584540887964,
            3
            ],
            [
            0.13781867790849958,
            4
            ],
            [
            0.17101007166283433,
            5
            ],
            [
            0.2033683215379001,
            6
            ],
            [
            0.2347357813929454,
            7
            ],
            [
            0.26495963211660245,
            8
            ],
            [
            0.2938926261462365,
            9
            ],
            [
            0.3213938048432697,
            10
            ]
        ]
        }
    ],
    "animationDuration": 2000
    }
}
```

### finished

echarts渲染完触发`finished`事件, version>6.11.0。

```schema: scope="body"
{
    "type": "chart",
    "onEvent": {
      "finished": {
          "actions": [
            {
                "actionType": "custom",
                "script": "console.log(event);alert(event.data.echarts.getDataURL({type: 'png',pixelRatio: 2,backgroundColor: '#fff',excludeComponents: ['toolbox']}))"
            }
          ]
      }
    },
    "config": {
    "title": {
        "text": "极坐标双数值轴"
    },
    "legend": {
        "data": [
        "line"
        ]
    },
    "polar": {
        "center": [
        "50%",
        "54%"
        ]
    },
    "tooltip": {
        "trigger": "axis",
        "axisPointer": {
        "type": "cross"
        }
    },
    "angleAxis": {
        "type": "value",
        "startAngle": 0
    },
    "radiusAxis": {
        "min": 0
    },
    "series": [
        {
        "coordinateSystem": "polar",
        "name": "line",
        "type": "line",
        "showSymbol": false,
        "data": [
            [
            0,
            0
            ],
            [
            0.03487823687206265,
            1
            ],
            [
            0.06958655048003272,
            2
            ],
            [
            0.10395584540887964,
            3
            ],
            [
            0.13781867790849958,
            4
            ],
            [
            0.17101007166283433,
            5
            ],
            [
            0.2033683215379001,
            6
            ],
            [
            0.2347357813929454,
            7
            ],
            [
            0.26495963211660245,
            8
            ],
            [
            0.2938926261462365,
            9
            ],
            [
            0.3213938048432697,
            10
            ]
        ]
        }
    ],
    "animationDuration": 2000
    }
}
```

## 动作表

当前组件对外暴露以下特性动作，其他组件可以通过指定`actionType: 动作名称`、`componentId: 该组件id`来触发这些动作，动作配置可以通过`args: {动作配置项名称: xxx}`来配置具体的参数，详细请查看[事件动作](/concepts/event-action#触发其他组件的动作)。

- `reload`：重新请求 `api`；带 `data` 时先把 `data` 合并进 Chart 本地数据域（`dataMergeMode: "override"` 覆盖）再请求。
- `setValue`：把 `args.value` 合并进 Chart 本地数据域（`dataMergeMode: "override"` 覆盖），再用本地数据重绘 `config`；不会重新请求接口。
- 其他 `actionType`（如 `showTip`、`highlight`、`downplay`）：把 `args` 作为 ECharts `dispatchAction` 参数透传。

| 动作名称 | 动作配置                   | 说明                                       |
| -------- | -------------------------- | ------------------------------------------ |
| reload   | -                          | 刷新（重新加载）                           |
| setValue | `value: object` 更新的数据 | 更新数据，等于更新图表所依赖数据域中的变量 |

2.4.1 及以上版本，除了以上动作，还支持直接触发[ECharts 组件行为](https://echarts.apache.org/handbook/zh/concepts/event/#%E4%BB%A3%E7%A0%81%E8%A7%A6%E5%8F%91-echarts-%E4%B8%AD%E7%BB%84%E4%BB%B6%E7%9A%84%E8%A1%8C%E4%B8%BA)，即通过`actionType`指定行为名称，行为配置通过`args: {动作配置项名称: xxx}`来配置具体的参数。

### reload

#### 只做刷新

重新发送`api`请求，刷新 Chart 时，只配置`componentId`目标组件 ID 即可。

```schema: scope="body"
[
    {
      "type": "button",
      "label": "刷新请求",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "chart01",
              "actionType": "reload"
            }
          ]
        }
      }
    },
    {
    "type": "chart",
    "id": "chart01",
    "api": "/api/mock2/chart/chartData",
    "config": {
      "xAxis": {
        "type": "category",
        "data": [
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat"
        ]
      },
      "yAxis": {
        "type": "value"
      },
      "series": [
        {
          "data": "${line || []}",
          "type": "line"
        }
      ]
    }
  }
]
```

#### 发送数据并刷新

刷新 Chart 组件时，如果配置了`data`，将发送`data`给目标组件，并将该数据合并到目标组件的数据域中（如果配置`"dataMergeMode": "override"`将覆盖目标组件的数据），然后重新请求数据。

```schema: scope="body"
[
    {
      "type": "button",
      "label": "刷新请求",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "chart01",
              "actionType": "reload",
              "data": {
                "xAxis": [
                  "周一",
                  "周二",
                  "周三",
                  "周四",
                  "周五",
                  "周六"
                ]
              }
            }
          ]
        }
      }
    },
    {
    "type": "chart",
    "id": "chart01",
    "data": {
      "xAxis": [
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat"
      ]
    },
    "api": "/api/mock2/chart/chartData",
    "config": {
      "xAxis": {
        "type": "category",
        "data": "${xAxis}"
      },
      "yAxis": {
        "type": "value"
      },
      "series": [
        {
          "data": "${line || []}",
          "type": "line"
        }
      ]
    }
  }
]
```

### setValue

通过`setValue`更新指定图表的数据。

#### 合并数据

默认`setValue`会将新数据与目标组件数据进行合并。

```schema: scope="body"
[
    {
      "type": "button",
      "label": "更新数据",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "chart02",
              "actionType": "setValue",
              "args": {
                "value": {
                  "line":[98,41,51,2,90,40]
                }
              }
            }
          ]
        }
      }
    },
    {
    "type": "chart",
    "id": "chart02",
    "data": {
      "xAxis": [
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat"
        ]
    },
    "api": "/api/mock2/chart/chartData",
    "config": {
      "xAxis": {
        "type": "category",
        "data": "${xAxis}"
      },
      "yAxis": {
        "type": "value"
      },
      "series": [
        {
          "data": "${line || []}",
          "type": "line"
        }
      ]
    }
  }
]
```

#### 覆盖数据

可以通过`"dataMergeMode": "override"`来覆盖目标组件数据。

```schema: scope="body"
[
    {
      "type": "button",
      "label": "更新数据",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "chart02",
              "actionType": "setValue",
              "args": {
                "value": {
                  "line":[98,41,51,2,90,40]
                }
              },
              "dataMergeMode": "override"
            }
          ]
        }
      }
    },
    {
    "type": "chart",
    "id": "chart02",
    "data": {
      "xAxis": [
          "Mon",
          "Tue",
          "Wed",
          "Thu",
          "Fri",
          "Sat"
        ]
    },
    "api": "/api/mock2/chart/chartData",
    "config": {
      "xAxis": {
        "type": "category",
        "data": "${xAxis}"
      },
      "yAxis": {
        "type": "value"
      },
      "series": [
        {
          "data": "${line || []}",
          "type": "line"
        }
      ]
    }
  }
]
```

### 其他动作

```schema: scope="body"
[
    {
      "type": "button",
      "label": "显示提示框",
      "onEvent": {
        "click": {
          "actions": [
            {
              "componentId": "chart03",
              "actionType": "showTip",
              "args": {
                "type": "showTip",
                "seriesIndex": 0,
                "name": "",
                "dataIndex": 8
              }
            }
          ]
        }
      }
    },
    {
      "type": "chart",
      "id": "chart03",
      "config": {
        "title": {
          "text": "极坐标双数值轴"
        },
        "legend": {
          "data": [
            "line"
          ]
        },
        "polar": {
          "center": [
            "50%",
            "54%"
          ]
        },
        "tooltip": {
          "trigger": "axis",
          "axisPointer": {
            "type": "cross"
          }
        },
        "angleAxis": {
          "type": "value",
          "startAngle": 0
        },
        "radiusAxis": {
          "min": 0
        },
        "series": [
          {
            "coordinateSystem": "polar",
            "name": "line",
            "type": "line",
            "showSymbol": false,
            "data": [
              [
                0,
                0
              ],
              [
                0.03487823687206265,
                1
              ],
              [
                0.06958655048003272,
                2
              ],
              [
                0.10395584540887964,
                3
              ],
              [
                0.13781867790849958,
                4
              ],
              [
                0.17101007166283433,
                5
              ],
              [
                0.2033683215379001,
                6
              ],
              [
                0.2347357813929454,
                7
              ],
              [
                0.26495963211660245,
                8
              ],
              [
                0.2938926261462365,
                9
              ],
              [
                0.3213938048432697,
                10
              ]
            ]
          }
        ],
        "animationDuration": 2000
      }
    }
  ]
```

## 和 Amis 的差异

- 作者态同时支持 YAML 1.2 Core 与 JSON，可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 中；`spec` 仍是这棵 widget 树。本篇 21 个示例章节与 Amis 6.13.0 文档逐项对应：其中 20 个 `schema` 示例与 Amis 文档 JSON 解析后一致（JSON 缩进仅排版差异）；「加载百度地图」按交互改进要求增加了 AK 输入框与「加载地图」按钮（`ak` 支持 `${}` 数据映射、`visibleOn` 非空才挂载，Amis 原版为内置固定 AK 直接加载），这是有意保留的示例交互差异。
- ECharts 版本：Vamis 依赖 5.6.0，Amis 6.13.0 文档站锁 5.5.1（Amis UI 包 `package.json`）；同 option / 主题 / 尺寸下由 ECharts 画布绘制。本次双站 21 例中 19 个单图示例画布逐像素一致；版本差仍记录在此，后续升级时以双站像素复核。主题值对齐 Amis cxd `chartTheme`（Amis UI 主题 `themes/cxd.ts`）。
- **未接**：Amis `Chart.tsx` 还加载 `echarts-stat` / `echarts/extension/dataTool` / `echarts-wordcloud` 并注册回归/直方图/聚类 transform，以及 `env.loadChartExtends()`（`Chart.tsx` 第 388–435 行）。Vamis 在 `loadBaiduMap` 为真时加载 `echarts/extension/bmap/bmap` 与百度地图脚本；其余扩展包仍未接。这是仍然存在的差异，故 Chart 不标 100%。
- Amis 6.13.0 `Chart.tsx` 的 `initFetchOn` 只在类型声明里，渲染路径只读 `initFetch`（第 268 行）；Vamis 同源码行为，未额外消费 `initFetchOn`。
- Vamis 扩展：`chart` 等价于 `config`；`unMountOnHidden` 与 Amis 源码一致（官方属性表未列）；容器尺寸变化用 `ResizeObserver` + `window.resize` 双通道（Amis 用 `resizeSensor`）；未安装 echarts 时保留 chart 占位并提示；`reset` 组件 `doAction` 保留重读初始 option 的兼容路径。
- 主题：浅色默认注入 Amis cxd `chartTheme`（白底、#108cee 调色板、#333 标题/图例/轴标），深色回落 ECharts 默认调色板与文字色，与 Amis 文档站主题配置（cxd 只注入浅色，dark 不注入 `chartTheme`）一致；`chartTheme` 自定义主题走 Amis 的 `registerTheme('custom')` 路径。`themeCss.baseControlClassName` / `wrapperCustomStyle` 走 Vamis 全局主题管道（`useCustomStyle`）。
- `getData()` 返回 Chart 本地数据域（对齐 Amis `ChartRenderer.getData` 返回 `store.data`）；旧版 `{ option }` 形态不再返回。`reload` / `setValue` 动作按 Amis `Chart.tsx` 更新本地数据域并重绘，而非直接替换 echarts option；`reload` 无 `api` 时与 Amis 一样是 no-op。
- `finished` 事件在 Vamis 只绑一次（Amis `reloadEcharts` 每次 `setOption` 都 `on('finished')` 会累计监听器）；触发次数与事件载荷一致。
