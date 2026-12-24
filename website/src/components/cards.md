---
title: Cards 卡片组
outline: deep
---

# Cards 卡片组

::: warning 实现进度 80% · 进行中
逐章节双站已核：基本用法、CRUD `mode: cards` 勾选 / Cards-toolbar 注入 bulkActions / 顶栏+底栏全选 / `checkOnItemClick`、瀑布流 `h-stretch` / `cover` 表达式、属性表、事件表 selectedChange / selected / rowClick / orderChange / quickEditSubmit、动作表 select / selectAll / clearAll / initDrag / setValue / submitQuickEdit（含指定行 `index`/`condition` 与「修改了内容」未保存条）、`itemClassName` 响应式栅格（默认 / 自定义 / `columnsCount` 覆盖 / 瀑布流列数类）与快速编辑提交。`title` / 全选 toolbar / 选中 fieldLabel / 拖拽未保存条已跟 `_cards.scss`。拖动手柄抄 Amis `drag-bar.svg`（`stroke`）。Card 点击勾选、全选与「查看选中」弹框实测两边一致；深色 / 375 正常。对照桌面 / 移动 6/13（P0 0；7 条为 Amis 侧 `rendered:false` 探针噪声）。`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20）。未接 `affixHeader` / `affixFooter` / `itemCheckableOn` / `itemDraggableOn`。
:::

卡片展示，不支持配置初始化接口初始化数据域，所以需要搭配类似像 [Service](./service) 这样的、具有配置接口初始化数据域功能的组件，或者手动进行数据域初始化，然后通过 `source` 属性，获取数据链中的数据，完成数据展示。Vamis 用 YAML 或 JSON 书写，字段名不改写；UI 走 shadcn-vue / Tailwind：不搬 `cxd-` 前缀，cxd 的盒子、密度、交互尽量像素级落到 token 与 utility。

属于侧栏分类 **数据展示**。对照进度以仓库组件 P0 TODO 为准。作者态 YAML 与 JSON 同等有效。

## 基本用法

这里我们使用手动初始数据域的方式，即配置 `data` 属性，进行数据域的初始化。

```schema
type: page
data:
  items:
    - engine: Trident
      browser: Internet Explorer 4.0
      platform: Win 95+
      version: "4"
      grade: X
    - engine: Trident
      browser: Internet Explorer 5.0
      platform: Win 95+
      version: "5"
      grade: C
    - engine: Trident
      browser: Internet Explorer 5.5
      platform: Win 95+
      version: "5.5"
      grade: A
    - engine: Trident
      browser: Internet Explorer 6
      platform: Win 98+
      version: "6"
      grade: A
    - engine: Trident
      browser: Internet Explorer 7
      platform: Win XP SP2+
      version: "7"
      grade: A
body:
  type: cards
  source: $items
  card:
    body:
      - label: Engine
        name: engine
      - label: Browser
        name: browser
      - name: version
        label: Version
    actions:
      - type: button
        level: link
        icon: fa fa-eye
        actionType: dialog
        dialog:
          title: 查看详情
          body:
            type: form
            body:
              - label: Engine
                name: engine
                type: static
              - name: browser
                label: Browser
                type: static
              - name: version
                label: Version
                type: static
```

或者你也可以使用 CRUD 的 [card 模式](./crud)。

## 当 cards 在 crud 中且配置了批量操作按钮时可点选

如果配置了 `checkOnItemClick`，当用户点击卡片时就能选中这个卡片，而不是只能点击勾选框才能选中。

```schema
type: page
data:
  items:
    - engine: Trident
      browser: Internet Explorer 4.0
      platform: Win 95+
      version: "4"
      grade: X
    - engine: Trident
      browser: Internet Explorer 5.0
      platform: Win 95+
      version: "5"
      grade: C
    - engine: Trident
      browser: Internet Explorer 5.5
      platform: Win 95+
      version: "5.5"
      grade: A
    - engine: Trident
      browser: Internet Explorer 6
      platform: Win 98+
      version: "6"
      grade: A
body:
  type: crud
  mode: cards
  checkOnItemClick: true
  source: $items
  bulkActions:
    - type: button
      label: 查看选中
      actionType: dialog
      dialog:
        body: "${items|json}"
  card:
    body:
      - label: Engine
        name: engine
      - label: Browser
        name: browser
      - name: version
        label: Version
    actions:
      - type: button
        level: link
        icon: fa fa-eye
        actionType: dialog
        dialog:
          title: 查看详情
          body:
            type: form
            body:
              - label: Engine
                name: engine
                type: static
              - name: browser
                label: Browser
                type: static
              - name: version
                label: Version
                type: static
```

## 自定义栅格

不写 `itemClassName` 时对齐 Amis 默认：`Grid-col--xs12 Grid-col--sm6 Grid-col--md4 Grid-col--lg3`（xs 单列、≥576 两列、≥768 三列、≥992 四列）。写 `itemClassName` 可换成其他 `Grid-col--*` 组合，例如下面的 `Grid-col--xs6 Grid-col--sm4 Grid-col--md3`：窄屏两列、桌面四列。`columnsCount` 会覆盖 `itemClassName`，瀑布流则把 `Grid-col--*` 映射为同名的 `column-count` 断点（与 Amis 一致）。

```schema
type: page
data:
  items:
    - title: 云杉
      description: 常绿乔木，树形端正。
    - title: 白桦
      description: 树皮洁白，秋叶金黄。
    - title: 红枫
      description: 叶色鲜艳，适合庭院。
    - title: 银杏
      description: 扇形叶片，秋季金黄。
body:
  type: cards
  source: $items
  itemClassName: Grid-col--xs6 Grid-col--sm4 Grid-col--md3
  card:
    header:
      title: "${title}"
    body: "${description}"
```

## 快速编辑与提交

卡片内容区的字段可以配 `quickEdit`（`true` 或表单控件 schema），点字段旁的编辑图标修改。改过的卡片带 `is-modified` 态，标题栏出现「当前有 N 条记录修改了内容」；点「提交」或执行 `submitQuickEdit` 动作时派发 `quickEditSubmit`（带 `rows` / `rowsDiff` / `rowsOrigin` / `indexes` / `unModifiedItems`），事件 `preventDefault` 时保留未提交态，否则清空。卡片上写 `hideQuickSaveBtn: true` 可收起标题栏提交条，改用自己的按钮触发 `submitQuickEdit`。

```schema
type: page
data:
  items:
    - id: 1
      engine: Trident
      browser: Internet Explorer 4.0
      grade: A
    - id: 2
      engine: Gecko
      browser: Firefox
      grade: B
    - id: 3
      engine: WebKit
      browser: Safari
      grade: C
body:
  type: cards
  id: cards_quick_edit_doc
  source: $items
  card:
    header:
      title: "${engine}"
    body:
      - type: static
        name: browser
        label: Browser
        quickEdit: true
      - type: static
        name: grade
        label: Grade
        quickEdit:
          type: select
          options:
            - A
            - B
            - C
  onEvent:
    quickEditSubmit:
      actions:
        - actionType: toast
          args:
            msgType: info
            msg: "已提交 ${rows[0].browser}"
```

## 瀑布流布局

设置 `"masonryLayout": true` 开启瀑布流布局模式，适合展示不同高度的卡片内容，比如图片列表、社交媒体流等场景。

本例一张 `image`，用表达式在 `h-stretch`（按 `imageHeight` 拉伸、宽度吃满）和 `cover`（默认 110px 缩略图）之间切换。要哪种模式写在 schema 里即可。

> 瀑布流布局支持两种方式设置列数:
>
> 1. 通过 `columnsCount` 设置固定列数
> 2. 通过 `itemClassName` 设置响应式列数，如 `Grid-col--xs6 Grid-col--sm4 Grid-col--md3` 可以在不同屏幕尺寸下展现不同的列数

```schema
type: page
data:
  items:
    - image: https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395692722/4f3cb4202335.jpeg@s_0,w_800,l_1,f_jpg,q_80
      title: 风景如画的山水
      description: 在这里，青山绿水相伴，让人心旷神怡。
      author: Alice
      likes: 1.2k
      imageHeight: 200px
    - image: https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395692942/d8e4992057f9.jpeg@s_0,w_800,l_1,f_jpg,q_80
      title: 城市的日与夜
      description: 灯火阑珊处，人来人往，演绎着城市的故事。繁华的街道上，每个人都在追逐着自己的梦想。夜幕降临后，霓虹闪烁，为城市增添了一份独特的魅力。都市的喧嚣与宁静在这里交织，构成了一幅动人的画卷。
      author: Bob
      likes: 2.4k
      imageHeight: 300px
    - image: https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395693148/1314a2a3d3f6.jpeg@s_0,w_800,l_1,f_jpg,q_80
      title: 美食的诱惑
      description: 舌尖上的美味，让人流连忘返。
      author: Charlie
      likes: 3.5k
      imageHeight: 180px
    - image: https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395692722/4f3cb4202335.jpeg@s_0,w_800,l_1,f_jpg,q_80
      title: 旅行日记
      description: 背起行囊，走过山山水水。每一次旅行都是一次心灵的沉淀，让我们在路途中发现生活的美好。旅行不仅仅是观光，更是一种生活方式。
      author: David
      likes: 4.2k
      imageHeight: 250px
    - image: https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395692942/d8e4992057f9.jpeg@s_0,w_800,l_1,f_jpg,q_80
      title: 咖啡时光
      description: 一杯咖啡，一本书，一个午后。
      author: Eve
      likes: 1.8k
      imageHeight: 220px
    - image: https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395693148/1314a2a3d3f6.jpeg@s_0,w_800,l_1,f_jpg,q_80
      title: 艺术展览
      description: 在艺术的殿堂里，每一幅作品都在诉说着自己的故事。色彩的交织，线条的流动，让人沉醉其中。艺术，是生活的另一种表达方式。
      author: Frank
      likes: 2.9k
      imageHeight: 280px
body:
  type: cards
  source: $items
  masonryLayout: true
  columnsCount: 3
  card:
    type: container
    style:
      background: "#fff"
      borderRadius: 8px
      boxShadow: 0 2px 8px rgba(0, 0, 0, 0.1)
      marginBottom: 16px
      overflow: hidden
    body:
      - type: image
        src: ${image}
        thumbMode: "${index % 2 === 0 ? 'h-stretch' : 'cover'}"
        height: "${index % 2 === 0 ? imageHeight : ''}"
      - type: container
        style:
          padding: 12px
        body:
          - type: tpl
            tpl: ${title}
            style:
              fontSize: 16px
              fontWeight: bold
              marginBottom: 8px
          - type: tpl
            tpl: ${description}
            style:
              color: "#666"
              marginBottom: 12px
              fontSize: 14px
              lineHeight: "1.5"
          - type: container
            style:
              display: flex
              justifyContent: space-between
              alignItems: center
              marginTop: 8px
            body:
              - type: container
                style:
                  display: flex
                  alignItems: center
                body:
                  - type: avatar
                    src: https://internal-amis-res.cdn.bcebos.com/images/2020-1/1578395692722/4f3cb4202335.jpeg@s_0,w_64,l_1,f_jpg,q_80
                    size: sm
                  - type: tpl
                    tpl: ${author}
                    style:
                      marginLeft: 8px
                      color: "#333"
              - type: container
                style:
                  display: flex
                  alignItems: center
                body:
                  - type: icon
                    icon: fa fa-heart
                    className: text-danger
                  - type: tpl
                    tpl: ${likes}
                    style:
                      marginLeft: 4px
                      color: "#999"
```

### 用 itemClassName 控制瀑布流列数

`masonryLayout: true` 且不写 `columnsCount` 时，列数由 `itemClassName` 的 `Grid-col--*` 断点决定（Amis 把 `Grid-col--xs6 Grid-col--sm4 Grid-col--md3` 映射成 `column-count`）。下例 `Grid-col--xs12 Grid-col--sm6 Grid-col--md4`：窄屏单列、≥576 两列、≥768 三列。

```schema
type: page
data:
  items:
    - title: 春
      text: 春风又绿江南岸。
    - title: 夏
      text: 接天莲叶无穷碧，映日荷花别样红。小荷才露尖尖角，早有蜻蜓立上头。
    - title: 秋
      text: 空山新雨后，天气晚来秋。明月松间照，清泉石上流。竹喧归浣女，莲动下渔舟。随意春芳歇，王孙自可留。
    - title: 冬
      text: 墙角数枝梅，凌寒独自开。遥知不是雪，为有暗香来。
    - title: 夜
      text: 床前明月光，疑是地上霜。举头望明月，低头思故乡。
body:
  type: cards
  source: $items
  masonryLayout: true
  itemClassName: Grid-col--xs12 Grid-col--sm6 Grid-col--md4
  card:
    header:
      title: "${title}"
    body: "${text}"
```

## 属性表

| 属性名 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| type | `string` | | `"cards"` 指定为卡片组 |
| title | [模板](/concepts/template) | | 标题 |
| source | [数据映射](/concepts/data-mapping) | `${items}` | 数据源，获取当前数据域中的变量 |
| placeholder | [模板](/concepts/template) | 暂无数据 | 当没数据的时候的文字提示 |
| className | [ClassName](/types/classname) | | 外层 CSS 类名 |
| headerClassName | [ClassName](/types/classname) | | 顶部外层 CSS 类名 |
| footerClassName | [ClassName](/types/classname) | | 底部外层 CSS 类名 |
| itemClassName | [ClassName](/types/classname) | `Grid-col--xs12 Grid-col--sm6 Grid-col--md4 Grid-col--lg3` | 卡片 CSS 类名；支持 `Grid-col--*` 响应式栅格，`columnsCount` 会覆盖它 |
| card | [Card](./card) | | 配置卡片信息 |
| selectable | `boolean` | `false` | 卡片组是否可选 |
| multiple | `boolean` | `true` | 卡片组是否为多选 |
| checkOnItemClick | `boolean` | | 点选卡片内容是否选中卡片 |
| checkAll | `boolean` | `true` | 可选且多选时显示「全选」。CRUD 顶栏一份，卡片组底栏再一份 |
| hideCheckToggler | `boolean` | | 隐藏卡片右上角勾选框 |
| columnsCount | `number` | | 固定列数，覆盖默认断点列数 |
| masonryLayout | `boolean` | `false` | 瀑布流 |
| header | [SchemaNode](/types/schemanode) | | 顶部区域 |
| footer | [SchemaNode](/types/schemanode) | | 底部区域 |

## 事件表

当前组件会对外派发以下事件，可以通过 `onEvent` 来监听这些事件，并通过 `actions` 来配置执行的动作，在 `actions` 中可以通过 `${事件参数名}` 或 `${event.data.[事件参数名]}` 来获取事件产生的数据，详细请查看[事件动作](/concepts/event-action)。

| 事件名称 | 事件参数 | 说明 |
|----------|----------|------|
| selectedChange | `item` | 勾选某一张卡片 |
| selected | `selectItems` / `unSelectItems` | 选择同步 |
| rowClick | `item` / `index` | 点击卡片 |
| orderChange | `movedItems` | 拖拽提交顺序；`preventDefault` 会拦住提交 |
| quickEditSubmit | `rows` / `rowsDiff` / `rowsOrigin` / `indexes` / `unModifiedItems` | 快速编辑提交（标题栏「提交」或 `submitQuickEdit` 动作）；`preventDefault` 会保留未提交态 |

### selectedChange

点卡片勾选框，或配置了 `checkOnItemClick` 时点卡片内容，都会派发。

```schema
type: page
data:
  items:
    - engine: Trident
      browser: Internet Explorer 4.0
      platform: Win 95+
      version: "4"
      grade: X
    - engine: Trident
      browser: Internet Explorer 5.0
      platform: Win 95+
      version: "5"
      grade: C
    - engine: Trident
      browser: Internet Explorer 5.5
      platform: Win 95+
      version: "5.5"
      grade: A
    - engine: Trident
      browser: Internet Explorer 6
      platform: Win 98+
      version: "6"
      grade: A
body:
  type: cards
  source: $items
  selectable: true
  checkOnItemClick: true
  card:
    body:
      - label: Engine
        name: engine
      - label: Browser
        name: browser
      - name: version
        label: Version
  onEvent:
    selectedChange:
      actions:
        - actionType: toast
          args:
            msgType: info
            msg: "${event.data.item.browser}"
    rowClick:
      actions:
        - actionType: toast
          args:
            msgType: info
            msg: "index ${event.data.index}"
```

## 动作表

其他组件可以通过指定 `actionType`、`componentId` 来触发这些动作，动作配置写在 `args` 里，详见 [事件动作](/concepts/event-action)。

| 动作名称 | 动作配置 | 说明 |
|----------|----------|------|
| select | `args.index` 可选，指定行数，支持表达式；`args.condition` 可选，通过表达式指定更新哪些行，支持条件组合 | 设置列表的选中项 |
| selectAll | - | 设置列表全部项选中 |
| clearAll | - | 清空列表所有选中项 |
| initDrag | - | 开启列表拖拽排序功能 |
| cancelDrag | - | 放弃列表拖拽排序功能 |
| setValue | `args.value`：object；`args.index` 可选，指定行数，支持表达式；`args.condition` 可选，通过表达式指定更新哪些行，支持条件组合 | 更新列表记录 |
| submitQuickEdit | - | 提交快速编辑：派发 `quickEditSubmit`，未阻止时清空未提交态；无修改时不动作 |

### select

- `args.index` 可选，指定行数，支持表达式
- `args.condition` 可选，通过表达式指定更新哪些行，支持条件组合

```schema: scope="body"
- type: button-toolbar
  className: m-b
  buttons:
    - name: trigger1
      id: trigger1
      type: action
      label: 选中前两个
      onEvent:
        click:
          actions:
            - actionType: select
              componentId: cards-select
              args:
                index: "0,1"
- type: service
  api: /api/mock2/sample?perPage=5
  body:
    - id: cards-select
      type: cards
      source: $rows
      selectable: true
      multiple: true
      card:
        body:
          - label: Engine
            name: engine
          - label: Browser
            name: browser
          - name: version
            label: Version
```

### selectAll

```schema: scope="body"
- type: button-toolbar
  className: m-b
  buttons:
    - name: trigger2
      id: trigger2
      type: action
      label: 设置列表全部项选中
      onEvent:
        click:
          actions:
            - actionType: selectAll
              componentId: cards-select
              description: 点击设置指定列表全部内容选中
- type: service
  api: /api/mock2/sample?perPage=10
  body:
    - id: cards-select
      type: cards
      source: $rows
      selectable: true
      multiple: true
      card:
        body:
          - label: Engine
            name: engine
          - label: Browser
            name: browser
          - name: version
            label: Version
```

### clearAll

```schema: scope="body"
- type: button-toolbar
  className: m-b
  buttons:
    - name: trigger3
      id: trigger3
      type: action
      label: 清空列表全部选中项
      onEvent:
        click:
          actions:
            - actionType: clearAll
              componentId: cards-select
              description: 点击设置指定列表全部选中项清空
- type: service
  api: /api/mock2/sample?perPage=10
  body:
    - id: cards-select
      type: cards
      source: $rows
      selectable: true
      multiple: true
      card:
        body:
          - label: Engine
            name: engine
          - label: Browser
            name: browser
          - name: version
            label: Version
```

### initDrag & cancelDrag

```schema: scope="body"
- type: button-toolbar
  className: m-b
  buttons:
    - name: trigger4
      id: trigger4
      type: action
      label: 开启列表行排序
      onEvent:
        click:
          actions:
            - actionType: initDrag
              componentId: cards-select
              description: 点击开启列表行排序功能
    - name: trigger5
      id: trigger5
      type: action
      label: 取消列表行排序
      onEvent:
        click:
          actions:
            - actionType: cancelDrag
              componentId: cards-select
              description: 点击取消列表行排序功能
- type: service
  api: /api/mock2/sample?perPage=10
  body:
    - id: cards-select
      type: cards
      source: $rows
      card:
        body:
          - label: Engine
            name: engine
          - label: Browser
            name: browser
          - name: version
            label: Version
```

### setValue

#### 更新列表记录

```schema: scope="body"
- type: button
  label: 更新列表记录
  onEvent:
    click:
      actions:
        - actionType: setValue
          componentId: cards_setvalue
          args:
            value:
              rows:
                - engine: Trident - f12fj
                  browser: Internet Explorer 4.0
                  platform: Win 95+
                  version: "4"
                  grade: X
                  badgeText: 默认
                  id: 1
                - engine: Trident - oqvc0e
                  browser: Internet Explorer 5.0
                  platform: Win 95+
                  version: "5"
                  grade: C
                  badgeText: 危险
                  id: 2
- type: button
  label: 清空列表
  className: ml-2
  onEvent:
    click:
      actions:
        - actionType: setValue
          componentId: cards_setvalue
          args:
            value:
              rows: []
- type: service
  id: u:b25a8ef0050b
  api:
    method: get
    url: /api/mock2/sample?perPage=5
  body:
    - type: cards
      id: cards_setvalue
      title: 引擎列表
      source: $rows
      card:
        body:
          - label: Engine
            name: engine
          - label: Browser
            name: browser
          - name: version
            label: Version
```

#### 更新指定行记录

可以通过指定 `index` 或者 `condition` 来分别更新指定索引的行记录和指定满足条件（条件表达式或者 ConditionBuilder）的行记录，另外 `replace` 同样生效，即可以完全替换指定行记录，也可以对指定行记录做合并。

```schema
type: page
data:
  i: 1,3
body:
  - type: button
    label: 更新index为1和3的行记录
    onEvent:
      click:
        actions:
          - actionType: setValue
            componentId: cards_setvalue_item
            args:
              value:
                engine: vamis
                browser: Chrome
                platform: Mac Pro
                version: "8"
                grade: Y
                badgeText: 你好！
                id: 1234
              index: ${i}
  - type: button
    label: 更新index为1和3的行记录(替换)
    onEvent:
      click:
        actions:
          - actionType: setValue
            componentId: cards_setvalue_item
            args:
              value:
                engine: vamis
                id: 1234
              index: ${i}
              replace: true
  - type: button
    label: 更新version=7的行记录
    onEvent:
      click:
        actions:
          - actionType: setValue
            componentId: cards_setvalue_item
            args:
              value:
                engine: vamis
                browser: Chrome
                platform: Mac Pro
                version: "4"
                grade: Y
                badgeText: 你好！
                id: 1234
              condition: ${version === '7'}
  - type: button
    label: 更新version=4的行记录
    onEvent:
      click:
        actions:
          - actionType: setValue
            componentId: cards_setvalue_item
            args:
              value:
                engine: vamis
                browser: Chrome
                platform: Mac Pro
                version: "4"
                grade: Y
                badgeText: 你好！
                id: 1234
              condition:
                conjunction: and
                children:
                  - left:
                      type: field
                      field: version
                    op: equal
                    right: "4"
  - type: service
    id: u:b25a8ef0050b
    api:
      method: get
      url: /api/mock2/sample?perPage=5
    body:
      - type: cards
        id: cards_setvalue_item
        title: 引擎列表
        source: $rows
        card:
          body:
            - label: Engine
              name: engine
            - label: Browser
              name: browser
            - name: version
              label: Version
```

## 和 Amis 文档的差异

- 作者态同时支持 YAML 与 JSON；YAML 字面量遵循 1.2 Core（`yes` / `On` / `012` 当字符串）。
- 可包在 IR 信封 `apiVersion: lcdp.ir/v1` + `kind: UiPage` 里，`spec` 仍是这棵 widget 树。
- `affixHeader` / `affixFooter` / `itemCheckableOn` / `itemDraggableOn` 未接；`themeCss` / `wrapperCustomStyle` 已接共享 CustomStyle 管道（2026-12-20）。
- **提交语义**：Amis 6.13 `Cards.tsx` 的 `submitQuickEdit` 走 `handleSave()`，只有内部 `onSave`（CRUD 注入）存在且 `store.modifiedItems` 非空时才调用并传出 `items` / `diff` / `indexes` / `unModifiedItems` / `pristine`；独立 Cards 没有 `onSave` 时为空操作。Vamis 没有内部 `onSave` prop，改为派发可阻止的 `quickEditSubmit` 事件（字段对应 Amis `onSave` 参数），未阻止时清空本地未提交态；需要自定义保存时在 `onEvent.quickEditSubmit` 中处理并用 `preventDefault` 决定是否保留。
- 默认栅格、`itemClassName`、`columnsCount` 覆盖与瀑布流列数类均按 Amis `Cards.tsx` `itemFinalClassName` / `_cards.scss` 对齐：flex `.Grid` 16px gutter（8px 左右 padding + 负 margin），非瀑布流 `columnsCount` 只生成 `Grid-col--smN`，瀑布流由 `Grid-col--(xs|sm|md|lg)N` 映射 `column-count`。
- 瀑布流布局方式与 Amis 相同（多栏 `column-count`，卡片项 padding + 卡片 `margin-bottom` 形成间距），不是绝对定位。本页瀑布流用表达式在 `h-stretch` / `cover` 间切换（Amis 原文 `height: ${imageHeight}` 嵌套 Image 吃不到）。
