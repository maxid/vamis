---
title: AnchorNav 锚点导航
outline: deep
---

# AnchorNav 锚点导航

::: info 实现进度 85% · 进行中
逐章节双站核过：`links` / `children` 展平（子项 index 游标与 `AnchorNav-link-child` 缩进）、`direction: vertical | horizontal`、`active` href 或索引、点击滚动、IntersectionObserver 滚动自动高亮（300ms 点击保护）、初始 `active` 定位、粘性导航与 cxd 盒子；桌面 / 375 × 浅 / 深双站截图与计算样式见 [验证规格](../../../docs/superpowers/specs/component/layout/2026-12-23-longtail-collapse-divider-verify.md)。余：`themeCss` 走全局任务；Amis 文档未列 `sectionRender` 等 React 注入项。
:::

锚点导航容器：左侧（垂直）或顶部（水平）点一项，内容区平滑滚到对应楼层；滚动时自动高亮第一个可见区域。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **功能**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。默认吃满布局槽宽度。组装壳是 `div`。

`className` / `style` 打在宿主 `div.vamis-node`。

## 基本用法

`6.1.0`及以上版本垂直方向支持配置子节点

```schema: scope="body"
{
    "type": "anchor-nav",
    "links": [
        {
            "title": "基本信息",
            "body": [
                {
                    "type": "form",
                    "title": "基本信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "name",
                            "label": "姓名："
                        },
                        {
                            "name": "email",
                            "type": "input-email",
                            "label": "邮箱："
                        }
                    ]
                }
            ]
        },
        {
            "title": "工作信息",
            "children": [
                {
                    "title": "工作信息-1",
                    "type": "form",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "workInfo1-1",
                            "label": "工作信息1-1："
                        },
                        {
                            "name": "workInfo1-2",
                            "type": "input-text",
                            "label": "工作信息1-2"
                        }
                    ]
                }
            ],
            "body": [
                {
                    "type": "form",
                    "title": "工作信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "cname",
                            "label": "公司名称："
                        },
                        {
                            "name": "caddress",
                            "type": "input-text",
                            "label": "公司地址："
                        }
                    ]
                }
            ]
        },
        {
            "title": "兴趣爱好",
            "children": [
                {
                  "title": "兴趣爱好1-1",
                  "body": [
                    {
                      "type": "form",
                      "title": "兴趣爱好1-1",
                      "body": [
                        {
                          "type": "input-text",
                          "name": "interest1-1",
                          "label": "interest1-1"
                        },
                        {
                          "name": "interest1-2",
                          "type": "input-text",
                          "label": "interest1-2"
                        }
                      ]
                    }
                  ]
                }
            ],
            "body": [
                {
                    "type": "form",
                    "title": "兴趣爱好",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "interest1",
                            "label": "兴趣爱好1："
                        },
                        {
                            "name": "interest2",
                            "type": "input-text",
                            "label": "兴趣爱好2："
                        },
                        {
                            "name": "interest3",
                            "type": "input-text",
                            "label": "兴趣爱好3："
                        },
                        {
                            "name": "interest4",
                            "type": "input-text",
                            "label": "兴趣爱好4："
                        },
                        {
                            "name": "interest5",
                            "type": "input-text",
                            "label": "兴趣爱好5："
                        },
                        {
                            "name": "interest6",
                            "type": "input-text",
                            "label": "兴趣爱好6："
                        }
                    ]
                }
            ]
        }
    ]
}
```

默认想要显示多少锚点导航配置多少个 `links` 成员即可。

## 水平导航

```schema: scope="body"
{
    "type": "anchor-nav",
    "direction": "horizontal",
    "links": [
        {
            "title": "基本信息",
            "body": [
                {
                    "type": "form",
                    "title": "基本信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "name",
                            "label": "姓名："
                        },
                        {
                            "name": "email",
                            "type": "input-email",
                            "label": "邮箱："
                        }
                    ]
                }
            ]
        },
        {
            "title": "工作信息",
            "body": [
                {
                    "type": "form",
                    "title": "工作信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "cname",
                            "label": "公司名称："
                        },
                        {
                            "name": "caddress",
                            "type": "input-text",
                            "label": "公司地址："
                        }
                    ]
                }
            ]
        },
        {
            "title": "兴趣爱好",
            "body": [
                {
                    "type": "form",
                    "title": "兴趣爱好",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "interest1",
                            "label": "兴趣爱好1："
                        },
                        {
                            "name": "interest2",
                            "type": "input-text",
                            "label": "兴趣爱好2："
                        },
                        {
                            "name": "interest3",
                            "type": "input-text",
                            "label": "兴趣爱好3："
                        },
                        {
                            "name": "interest4",
                            "type": "input-text",
                            "label": "兴趣爱好4："
                        },
                        {
                            "name": "interest5",
                            "type": "input-text",
                            "label": "兴趣爱好5："
                        },
                        {
                            "name": "interest6",
                            "type": "input-text",
                            "label": "兴趣爱好6："
                        }
                    ]
                }
            ]
        }
    ]
}
```

## 默认定位到某个区域

主要配置`active`属性来实现该效果，共有下面两种方法：

#### 配置 href 值

```schema: scope="body"
{
    "type": "anchor-nav",
    "active": "work",
    "links": [
        {
            "title": "基本信息",
            "href": "base",
            "body": [
                {
                    "type": "form",
                    "title": "基本信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "name",
                            "label": "姓名："
                        },
                        {
                            "name": "email",
                            "type": "input-email",
                            "label": "邮箱："
                        }
                    ]
                }
            ]
        },
        {
            "title": "工作信息",
            "href": "work",
            "children": [
                {
                    "title": "工作信息-1",
                    "href": "work-1",
                    "type": "form",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "workInfo1-1",
                            "label": "工作信息1-1："
                        },
                        {
                            "name": "workInfo1-2",
                            "type": "input-text",
                            "label": "工作信息1-2"
                        }
                    ]
                }
            ],
            "body": [
                {
                    "type": "form",
                    "title": "工作信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "cname",
                            "label": "公司名称："
                        },
                        {
                            "name": "caddress",
                            "type": "input-text",
                            "label": "公司地址："
                        }
                    ]
                }
            ]
        },
        {
            "title": "兴趣爱好",
            "href": "interest",
            "body": [
                {
                    "type": "form",
                    "title": "兴趣爱好",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "interest1",
                            "label": "兴趣爱好1："
                        },
                        {
                            "name": "interest2",
                            "type": "input-text",
                            "label": "兴趣爱好2："
                        },
                        {
                            "name": "interest3",
                            "type": "input-text",
                            "label": "兴趣爱好3："
                        },
                        {
                            "name": "interest4",
                            "type": "input-text",
                            "label": "兴趣爱好4："
                        },
                        {
                            "name": "interest5",
                            "type": "input-text",
                            "label": "兴趣爱好5："
                        },
                        {
                            "name": "interest6",
                            "type": "input-text",
                            "label": "兴趣爱好6："
                        }
                    ]
                }
            ]
        }
    ]
}
```

#### 配置索引值

单个`link`上不要配置`href`属性，配置需要展示的`link`索引值，`0`代表第一个。

```schema: scope="body"
{
    "type": "anchor-nav",
    "active": 1,
    "links": [
        {
            "title": "基本信息",
            "body": [
                {
                    "type": "form",
                    "title": "基本信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "name",
                            "label": "姓名："
                        },
                        {
                            "name": "email",
                            "type": "input-email",
                            "label": "邮箱："
                        }
                    ]
                }
            ]
        },
        {
            "title": "工作信息",
            "children": [
                {
                    "title": "工作信息-1",
                    "type": "form",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "workInfo1-1",
                            "label": "工作信息1-1："
                        },
                        {
                            "name": "workInfo1-2",
                            "type": "input-text",
                            "label": "工作信息1-2"
                        }
                    ]
                }
            ],
            "body": [
                {
                    "type": "form",
                    "title": "工作信息",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "cname",
                            "label": "公司名称："
                        },
                        {
                            "name": "caddress",
                            "type": "input-text",
                            "label": "公司地址："
                        }
                    ]
                }
            ]
        },
        {
            "title": "兴趣爱好",
            "body": [
                {
                    "type": "form",
                    "title": "兴趣爱好",
                    "body": [
                        {
                            "type": "input-text",
                            "name": "interest1",
                            "label": "兴趣爱好1："
                        },
                        {
                            "name": "interest2",
                            "type": "input-text",
                            "label": "兴趣爱好2："
                        },
                        {
                            "name": "interest3",
                            "type": "input-text",
                            "label": "兴趣爱好3："
                        },
                        {
                            "name": "interest4",
                            "type": "input-text",
                            "label": "兴趣爱好4："
                        },
                        {
                            "name": "interest5",
                            "type": "input-text",
                            "label": "兴趣爱好5："
                        },
                        {
                            "name": "interest6",
                            "type": "input-text",
                            "label": "兴趣爱好6："
                        }
                    ]
                }
            ]
        }
    ]
}
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| type | `string` | `"anchor-nav"` | 指定为 AnchorNav |
| className | `string` | | 外层宿主 class |
| linkClassName | `string` | | 导航 `ul` 的 class |
| sectionClassName | `string` | | 内容区 `div` 的 class |
| links | `Array` | | 锚点列表，`links[x].title` / `href` / `body` / `children` |
| direction | `string` | `"vertical"` | vertical / horizontal |
| active | `string` / `number` | | href 或索引；数字只匹配无 href 的顶层项，无匹配时不点绿 |
| links[x].title | `string` | | 导航文字 |
| links[x].href | `string` | | 区域标识（无 href 用 index 游标，子项为 `父游标-index`） |
| links[x].body | SchemaNode | | 区域内容 |
| links[x].children | `Array` | | 子锚点（垂直方向缩进 16px，内容展平到同一内容区） |

## 事件表 / 动作表

Amis 文档未列事件表 / 动作表；本组件没有对外动作。

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- 组装壳是 `div`；`className` / `style` 由 Vamis 的 `SchemaRenderer` 宿主包装承接（与 Amis 直接落在外层 `.AnchorNav` 上不同），内部 `.vamis-anchor-nav` 根和各子盒与 Amis 一致。
- 垂直导航左侧分隔线 Amis 固定 `#d3dae0`（`--AnchorNav-links-container-borderRight`），Vamis 用同名 token `--anchor-nav-links-border` 保同值；深色下 Amis 仍固定该浅色，Vamis 不随色阶切。
- 移动端 Amis 没有 AnchorNav 专用断点样式；375 下两站宽差来自文档/Page 全局左右内边距（Vamis 311 vs Amis 333），组件内部宽度 / 高度 / 字号逐项相等。
- 深色全局色阶（文字 / 底色 / 边框）沿用 Vamis 全局 token，数值与 Amis dark 不同，结构映射一致。
- `links[x].className`（区域成员样式）Amis 文档属性表有列出，但渲染器 `AnchorNavSection` 只读 `section.className` 且未从 `links[x]` 传入正文 section；Vamis 同样未消费该字段，按 Amis 实际运行时行为对齐。
- `themeCss` 走全局任务，不在本卡重复做。
