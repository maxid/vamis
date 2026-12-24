import type { SchemaObject } from '@maxid-open/vamis-core'

export interface PresetScaffoldItem {
  name: string
  tags: string[]
  icon: string
  description: string
  scaffold: SchemaObject
}

/** 与 Amis Flex 插件 scaffolds 一致的常见布局与滚动容器预设（isBaseComponent: false）。 */
export const PRESET_SCAFFOLD_ITEMS: PresetScaffoldItem[] = [
  {
    "name": "左右均分",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-2cols-plugin",
    "description": "常见布局：左右均分布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "block"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "block"
          }
        }
      ],
      "alignItems": "stretch"
    }
  },
  {
    "name": "1:2 布局",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-2cols-plugin",
    "description": "常见布局：1:2 布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "block"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 2,
            "display": "block"
          }
        }
      ],
      "alignItems": "stretch"
    }
  },
  {
    "name": "1:3 布局",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-2cols-plugin",
    "description": "常见布局：1:3 布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "block"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 3,
            "display": "block"
          }
        }
      ],
      "alignItems": "stretch"
    }
  },
  {
    "name": "上下布局",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-2row-plugin",
    "description": "常见布局：上下布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        }
      ],
      "direction": "column",
      "justify": "center",
      "alignItems": "stretch"
    }
  },
  {
    "name": "三栏均分",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-3cols-plugin",
    "description": "常见布局：三栏均分布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "block"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "block"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "display": "block",
            "flexBasis": "auto",
            "flexGrow": 1
          }
        }
      ],
      "alignItems": "stretch"
    }
  },
  {
    "name": "1:2:3 三栏",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-3cols-plugin",
    "description": "常见布局：1:2:3 三栏布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "block"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 2,
            "display": "block"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "display": "block",
            "flexBasis": "auto",
            "flexGrow": 3
          }
        }
      ],
      "alignItems": "stretch"
    }
  },
  {
    "name": "上中下",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-3row-plugin",
    "description": "常见布局：上中下布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "auto",
            "flexGrow": 1,
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        }
      ],
      "direction": "column",
      "justify": "center",
      "alignItems": "stretch"
    }
  },
  {
    "name": "一拖二",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-1with2-plugin",
    "description": "常见布局：一拖二布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "100px",
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        },
        {
          "type": "flex",
          "items": [
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            },
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            }
          ],
          "style": {
            "flex": "1 1 auto",
            "padding": 0
          },
          "alignItems": "stretch"
        }
      ],
      "style": {
        "overflowX": "auto",
        "margin": "0",
        "maxWidth": "auto",
        "height": "350px",
        "overflowY": "auto"
      },
      "direction": "column",
      "justify": "center",
      "alignItems": "stretch",
      "isFixedHeight": true
    }
  },
  {
    "name": "左一右二",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-1-2-plugin",
    "description": "常见布局：左一右二布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "250px",
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        },
        {
          "type": "flex",
          "items": [
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            },
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            }
          ],
          "style": {
            "flex": "1 1 auto",
            "margin": "0"
          },
          "alignItems": "stretch",
          "direction": "column",
          "justify": "center"
        }
      ],
      "style": {
        "overflowX": "auto",
        "margin": "0",
        "maxWidth": "auto",
        "height": "350px",
        "overflowY": "auto"
      },
      "direction": "row",
      "justify": "center",
      "alignItems": "stretch",
      "isFixedHeight": true
    }
  },
  {
    "name": "二拖一",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-2with1-plugin",
    "description": "常见布局：二拖一布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "flex",
          "items": [
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            },
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            }
          ],
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "100px"
          },
          "alignItems": "stretch"
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "1 1 auto",
            "flexBasis": "200px",
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        }
      ],
      "style": {
        "overflowX": "auto",
        "margin": "0",
        "maxWidth": "auto",
        "height": "350px",
        "overflowY": "auto"
      },
      "direction": "column",
      "justify": "center",
      "alignItems": "stretch",
      "isFixedHeight": true
    }
  },
  {
    "name": "左二右一",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-2-1-plugin",
    "description": "常见布局：左二右一布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "flex",
          "items": [
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            },
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "1 1 auto",
                "flexBasis": "auto",
                "flexGrow": 1,
                "display": "block"
              }
            }
          ],
          "style": {
            "flex": "1 1 auto"
          },
          "alignItems": "stretch",
          "direction": "column",
          "justify": "center"
        },
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "250px",
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        }
      ],
      "style": {
        "overflowX": "auto",
        "margin": "0",
        "maxWidth": "auto",
        "height": "350px",
        "overflowY": "auto"
      },
      "direction": "row",
      "justify": "center",
      "alignItems": "stretch",
      "isFixedHeight": true
    }
  },
  {
    "name": "经典布局",
    "tags": [
      "常见布局"
    ],
    "icon": "layout-3-1-plugin",
    "description": "常见布局：经典布局（基于 CSS Flex 实现的布局容器）。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "wrapper",
          "size": "xs",
          "body": [],
          "style": {
            "flex": "0 0 auto",
            "display": "flex",
            "flexDirection": "column",
            "justifyContent": "flex-start",
            "alignItems": "stretch"
          }
        },
        {
          "type": "flex",
          "items": [
            {
              "type": "wrapper",
              "size": "xs",
              "body": [],
              "style": {
                "flex": "0 0 auto",
                "flexBasis": "250px",
                "display": "flex",
                "flexDirection": "column",
                "justifyContent": "flex-start",
                "alignItems": "stretch"
              }
            },
            {
              "type": "flex",
              "items": [
                {
                  "type": "wrapper",
                  "size": "xs",
                  "body": [],
                  "style": {
                    "flex": "1 1 auto",
                    "flexBasis": "auto",
                    "flexGrow": 1,
                    "display": "block"
                  }
                },
                {
                  "type": "wrapper",
                  "size": "xs",
                  "body": [],
                  "style": {
                    "flex": "1 1 auto",
                    "flexBasis": "auto",
                    "flexGrow": 1,
                    "display": "block"
                  }
                }
              ],
              "style": {
                "position": "static",
                "overflowX": "auto",
                "overflowY": "auto",
                "margin": "0",
                "flex": "1 1 auto",
                "flexGrow": 1,
                "flexBasis": "auto"
              },
              "alignItems": "stretch",
              "direction": "column",
              "justify": "center",
              "isFixedHeight": false,
              "isFixedWidth": false
            }
          ],
          "style": {
            "flex": "1 1 auto",
            "overflowX": "auto",
            "margin": "0",
            "maxWidth": "auto",
            "overflowY": "auto",
            "position": "static",
            "minWidth": "auto",
            "width": "auto",
            "maxHeight": "auto",
            "minHeight": "300px"
          },
          "direction": "row",
          "justify": "flex-start",
          "alignItems": "stretch",
          "isFixedHeight": false,
          "isFixedWidth": false
        }
      ],
      "direction": "column",
      "justify": "center",
      "alignItems": "stretch"
    }
  },
  {
    "name": "y轴滚动容器",
    "tags": [
      "布局容器"
    ],
    "icon": "layout-3row-plugin",
    "description": "y轴滚动容器: 基于 CSS Flex 实现的布局容器。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "60px",
            "display": "block",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "60px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "60px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "60px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "60px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "60px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        }
      ],
      "direction": "column",
      "justify": "flex-start",
      "alignItems": "stretch",
      "style": {
        "position": "static",
        "minHeight": "auto",
        "maxWidth": "auto",
        "minWidth": "auto",
        "height": "200px",
        "width": "auto",
        "overflowX": "auto",
        "overflowY": "scroll",
        "margin": "0"
      },
      "isFixedHeight": true,
      "isFixedWidth": false
    }
  },
  {
    "name": "x轴滚动容器",
    "tags": [
      "布局容器"
    ],
    "icon": "layout-3cols-plugin",
    "description": "x轴滚动容器: 基于 CSS Flex 实现的布局容器。",
    "scaffold": {
      "type": "flex",
      "className": "p-1",
      "items": [
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "200px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "200px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto",
            "flexBasis": "200px"
          }
        },
        {
          "type": "container",
          "wrapperBody": false,
          "size": "xs",
          "body": [],
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "200px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "200px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "200px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        },
        {
          "type": "container",
          "size": "xs",
          "body": [],
          "wrapperBody": false,
          "style": {
            "flex": "0 0 auto",
            "flexBasis": "200px",
            "display": "block",
            "position": "static",
            "minWidth": "auto",
            "minHeight": "auto"
          }
        }
      ],
      "direction": "row",
      "justify": "flex-start",
      "alignItems": "stretch",
      "style": {
        "position": "static",
        "minHeight": "auto",
        "maxWidth": "1080px",
        "minWidth": "auto",
        "height": "200px",
        "overflowX": "scroll",
        "overflowY": "scroll",
        "margin": "0 auto"
      },
      "isFixedHeight": true,
      "isFixedWidth": false
    }
  }
]
