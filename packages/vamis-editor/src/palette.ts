import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  AMIS_PALETTE_SEARCH_KEYWORDS,
  PALETTE_DESCRIPTIONS,
  PALETTE_DOC_LINKS,
} from './palette-descriptions'

export interface PaletteItem {
  type: string
  label: string
  icon: string
  snippet: SchemaObject
  description?: string
  docLink?: string
  searchKeywords?: string
}

export interface PaletteGroup {
  title: string
  items: PaletteItem[]
}

export const PALETTE_MIME = 'application/x-vamis-type'
export const TREE_MIME = 'application/x-vamis-tree-path'

interface PaletteItemSeed {
  type: string
  label: string
  icon: string
  snippet: SchemaObject
}

function withPaletteMeta(groupTitle: string, seed: PaletteItemSeed): PaletteItem {
  const key = `${groupTitle}:${seed.label}`
  const description = PALETTE_DESCRIPTIONS[key]
  const docLink = PALETTE_DOC_LINKS[key]
  const searchKeywords = AMIS_PALETTE_SEARCH_KEYWORDS[key]
  return {
    ...seed,
    ...(description ? { description } : {}),
    ...(docLink ? { docLink } : {}),
    ...(searchKeywords ? { searchKeywords } : {}),
  }
}

const paletteItemSeeds: Array<{ title: string; items: PaletteItemSeed[] }> = [
  {
    title: "布局容器",
    items: [
      { type: "flex", label: "Flex 布局", icon: "flex-container-plugin", snippet: {"type": "flex", "items": [{"type": "container", "body": [], "size": "none", "style": {"position": "static", "display": "block", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "0"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false}, {"type": "container", "body": [], "size": "none", "style": {"position": "static", "display": "block", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "0"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false}, {"type": "container", "body": [], "size": "none", "style": {"position": "static", "display": "block", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "0"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false}], "style": {"position": "relative", "rowGap": "10px", "columnGap": "10px"}} },
      { type: "grid", label: "分栏", icon: "grid-plugin", snippet: {"type": "grid", "columns": [{"body": []}, {"body": []}]} },
      { type: "container", label: "容器", icon: "container-plugin", snippet: {"type": "container", "body": [], "style": {"position": "relative", "display": "flex", "inset": "auto", "flexWrap": "nowrap", "flexDirection": "column", "alignItems": "flex-start"}, "size": "none", "wrapperBody": false} },
      { type: "container", label: "自由容器", icon: "layout-free-container", snippet: {"type": "container", "isFreeContainer": true, "size": "xs", "body": [], "wrapperBody": false, "style": {"position": "relative", "minHeight": "200px"}} },
      { type: "switch-container", label: "状态容器", icon: "switch-container-plugin", snippet: {"type": "switch-container", "items": [{"title": "状态一", "id": "u:8681757bf41a", "body": [{"type": "tpl", "tpl": "状态一内容", "wrapperComponent": "", "id": "u:4570f3adc992"}]}, {"title": "状态二", "id": "u:8653f8ca3b09", "body": [{"type": "tpl", "tpl": "状态二内容", "wrapperComponent": "", "id": "u:90b52bdfe7d8"}]}], "style": {"position": "static", "display": "block"}} },
      { type: "flex", label: "吸附容器", icon: "layout-fixed-top", snippet: {"type": "flex", "isSorptionContainer": true, "sorptionPosition": "top", "className": "p-1", "items": [{"type": "container", "body": [], "size": "none", "style": {"position": "static", "display": "block", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "0"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false}, {"type": "container", "body": [], "size": "none", "style": {"position": "static", "display": "block", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "0"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false}, {"type": "container", "body": [], "size": "none", "style": {"position": "static", "display": "block", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "0"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false}, {"type": "container", "body": [], "size": "none", "style": {"position": "static", "display": "block", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "0"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false}], "style": {"position": "fixed", "inset": "0 auto auto 0", "zIndex": "10", "width": "100%", "overflowX": "auto", "margin": "0", "overflowY": "auto"}, "isFixedWidth": true, "isFixedHeight": false, "originPosition": "right-bottom"} },
      { type: "container", label: "悬浮容器", icon: "layout-fixed-plugin", snippet: {"type": "container", "size": "xs", "body": [], "style": {"position": "fixed", "inset": "auto 50px 50px auto", "zIndex": "10", "minWidth": "80px", "minHeight": "80px", "display": "block"}, "wrapperBody": false, "originPosition": "right-bottom"} },
      { type: "collapse-group", label: "折叠面板", icon: "collapse-plugin", snippet: {"type": "collapse-group", "body": [{"type": "collapse", "title": "分组", "body": [{"type": "tpl", "tpl": "内容"}]}]} },
      { type: "panel", label: "面板", icon: "panel-plugin", snippet: {"type": "panel", "title": "面板", "body": []} },
      { type: "tabs", label: "选项卡", icon: "tabs-plugin", snippet: {"type": "tabs", "tabs": [{"title": "Tab 1", "body": [{"type": "tpl", "tpl": "内容"}]}]} },
      { type: "wrapper", label: "包裹", icon: "container-plugin", snippet: {"type": "wrapper", "body": []} },
    ],
  },
  {
    title: "数据容器",
    items: [
      { type: "crud2", label: "表格2.0", icon: "table-plugin", snippet: {"type": "crud2", "mode": "table2", "columns": [{"name": "id", "title": "ID", "type": "container", "body": [{"type": "tpl", "tpl": "${id}"}], "label": "ID"}, {"name": "engine", "title": "示例", "type": "container", "body": [{"type": "tpl", "tpl": "${engine}"}], "label": "示例"}]} },
      { type: "form", label: "表单", icon: "form-plugin", snippet: {"type": "form", "title": "表单", "body": []} },
      { type: "service", label: "服务Service", icon: "service-plugin", snippet: {"type": "service", "body": []} },
      { type: "crud", label: "增删改查", icon: "table-plugin", snippet: {"type": "crud", "name": "list", "api": "/api/mock2/sample", "columns": [{"name": "id", "label": "ID"}, {"name": "engine", "label": "渲染引擎"}, {"name": "browser", "label": "Browser"}]} },
    ],
  },
  {
    title: "表单项",
    items: [
      { type: "input-text", label: "文本框", icon: "input-text-plugin", snippet: {"type": "input-text", "name": "field", "label": "字段"} },
      { type: "textarea", label: "多行文本框", icon: "textarea-plugin", snippet: {"type": "textarea", "name": "remark", "label": "备注"} },
      { type: "input-number", label: "数字框", icon: "input-number-plugin", snippet: {"type": "input-number", "name": "count", "label": "数量"} },
      { type: "select", label: "下拉框", icon: "select-plugin", snippet: {"type": "select", "name": "status", "label": "状态", "options": [{"label": "启用", "value": "on"}]} },
      { type: "nested-select", label: "级联选择器", icon: "nested-select-plugin", snippet: {"type": "nested-select", "name": "region", "label": "级联", "options": [{"label": "华北", "children": [{"label": "北京", "value": "bj"}]}]} },
      { type: "chained-select", label: "链式下拉框", icon: "chained-select-plugin", snippet: {"type": "chained-select", "label": "链式下拉", "name": "chainedSelect", "joinValues": true} },
      { type: "dropdown-button", label: "下拉按钮", icon: "dropdown-btn-plugin", snippet: {"type": "dropdown-button", "label": "更多", "buttons": [{"type": "button", "label": "编辑"}]} },
      { type: "checkboxes", label: "复选框", icon: "checkboxes-plugin", snippet: {"type": "checkboxes", "label": "复选框", "name": "checkboxes", "multiple": true, "options": [{"label": "选项A", "value": "A"}, {"label": "选项B", "value": "B"}]} },
      { type: "radios", label: "单选框", icon: "radios-plugin", snippet: {"type": "radios", "label": "单选框", "name": "radios", "options": [{"label": "选项A", "value": "A"}, {"label": "选项B", "value": "B"}]} },
      { type: "checkbox", label: "勾选框", icon: "checkbox-plugin", snippet: {"type": "checkbox", "name": "agree", "label": "同意"} },
      { type: "input-date", label: "日期", icon: "input-date-plugin", snippet: {"type": "input-date", "name": "date", "label": "日期"} },
      { type: "input-date-range", label: "日期范围", icon: "input-date-range-plugin", snippet: {"type": "input-date-range", "name": "range", "label": "区间"} },
      { type: "input-file", label: "文件上传", icon: "input-file-plugin", snippet: {"type": "input-file", "name": "file", "label": "文件"} },
      { type: "input-image", label: "图片上传", icon: "input-image-plugin", snippet: {"type": "input-image", "name": "photo", "label": "图片"} },
      { type: "input-excel", label: "上传 Excel", icon: "input-excel-plugin", snippet: {"type": "input-excel", "label": "Excel", "name": "excel"} },
      { type: "input-tree", label: "树组件", icon: "input-tree-plugin", snippet: {"type": "input-tree", "name": "dept", "label": "部门", "options": [{"label": "研发", "children": [{"label": "前端", "value": "fe"}]}]} },
      { type: "input-tag", label: "标签选择", icon: "input-tag-plugin", snippet: {"type": "input-tag", "label": "标签", "name": "tag", "options": [{"label": "红色", "value": "red"}, {"label": "绿色", "value": "green"}, {"label": "蓝色", "value": "blue"}]} },
      { type: "list-select", label: "列表选择", icon: "list-select-plugin", snippet: {"type": "list-select", "name": "item", "label": "列表", "options": ["A", "B"]} },
      { type: "button-group-select", label: "按钮点选", icon: "btn-select-plugin", snippet: {"type": "button-group-select", "name": "level", "label": "级别", "options": [{"label": "低", "value": "low"}, {"label": "高", "value": "high"}]} },
      { type: "button-toolbar", label: "按钮工具栏", icon: "btn-toolbar-plugin", snippet: {"type": "button-toolbar", "buttons": [{"type": "button", "label": "保存"}, {"type": "button", "label": "取消"}]} },
      { type: "picker", label: "列表选取", icon: "picker-plugin", snippet: {"type": "picker", "label": "列表选取", "name": "picker", "options": [{"label": "选项A", "value": "A"}, {"label": "选项B", "value": "B"}], "overflowConfig": {"maxTagCount": -1}, "modalClassName": "app-popover :AMISCSSWrapper"} },
      { type: "switch", label: "开关", icon: "switch-plugin", snippet: {"type": "switch", "name": "enabled", "label": "启用"} },
      { type: "input-range", label: "滑块", icon: "input-range-plugin", snippet: {"type": "input-range", "label": "滑块", "name": "range"} },
      { type: "input-rating", label: "评分", icon: "input-rating-plugin", snippet: {"type": "input-rating", "name": "score", "label": "评分"} },
      { type: "input-city", label: "城市选择", icon: "input-city-plugin", snippet: {"type": "input-city", "name": "city", "label": "城市"} },
      { type: "transfer", label: "穿梭器", icon: "transfer-plugin", snippet: {"type": "transfer", "name": "picked", "label": "穿梭", "options": [{"label": "甲", "value": "a"}, {"label": "乙", "value": "b"}]} },
      { type: "transfer-picker", label: "穿梭选择器", icon: "transfer-plugin", snippet: {"label": "分组", "type": "transfer-picker", "name": "transfer-picker", "options": [{"label": "诸葛亮", "value": "zhugeliang"}, {"label": "曹操", "value": "caocao"}], "selectMode": "list", "resultListModeFollowSelect": false} },
      { type: "tabs-transfer", label: "组合穿梭器", icon: "tabs-transfer-plugin", snippet: {"label": "组合穿梭器", "type": "tabs-transfer", "name": "tabsTransfer", "selectMode": "tree", "options": [{"label": "成员", "children": [{"label": "法师", "value": "fashi", "children": [{"label": "诸葛亮", "value": "zhugeliang"}]}, {"label": "战士", "value": "zhanshi", "children": [{"label": "曹操", "value": "caocao"}, {"label": "钟无艳", "value": "zhongwuyan"}]}, {"label": "打野", "value": "daye", "children": [{"label": "李白", "value": "libai"}, {"label": "韩信", "value": "hanxin"}, {"label": "云中君", "value": "yunzhongjun"}]}]}, {"label": "用户", "children": [{"label": "法师", "value": "fashi2", "children": [{"label": "诸葛亮", "value": "zhugeliang2"}]}, {"label": "战士", "value": "zhanshi2", "children": [{"label": "曹操", "value": "caocao2"}, {"label": "钟无艳", "value": "zhongwuyan2"}]}, {"label": "打野", "value": "daye2", "children": [{"label": "李白", "value": "libai2"}, {"label": "韩信", "value": "hanxin2"}, {"label": "云中君", "value": "yunzhongjun2"}]}]}]} },
      { type: "input-color", label: "颜色框", icon: "input-color-plugin", snippet: {"type": "input-color", "label": "颜色", "name": "color"} },
      { type: "condition-builder", label: "条件组件", icon: "condition-builder-plugin", snippet: {"type": "condition-builder", "label": "条件组件", "name": "conditions", "description": "适合让用户自己拼查询条件，然后后端根据数据生成 query where", "fields": [{"label": "文本", "type": "text", "id": "u:6987cdfba000", "name": "text"}, {"label": "数字", "type": "number", "id": "u:cd9f9720e80c", "name": "number"}, {"label": "布尔", "type": "boolean", "id": "u:d8a309b05061", "name": "boolean"}, {"label": "选项", "type": "select", "id": "u:e28366468254", "name": "select", "options": [{"label": "A", "value": "a"}, {"label": "B", "value": "b"}, {"label": "C", "value": "c"}, {"label": "D", "value": "d"}, {"label": "E", "value": "e"}]}, {"label": "日期", "type": "date", "id": "u:6d1f2e7a3c93", "name": "date"}, {"label": "时间", "type": "time", "id": "u:5d2ca6dbeda7", "name": "time"}, {"label": "日期时间", "type": "datetime", "id": "u:14e83a1549f0", "name": "datetime"}]} },
      { type: "fieldset", label: "字段集", icon: "form-group-plugin", snippet: {"type": "fieldset", "title": "标题", "collapsable": true, "body": [{"type": "input-text", "label": "文本1", "id": "u:9ff8bd26a833", "name": "text"}, {"type": "input-text", "label": "文本2", "id": "u:1dd97dd2556e", "name": "text"}]} },
      { type: "combo", label: "组合输入", icon: "combo-plugin", snippet: {"type": "combo", "name": "items", "label": "组合", "multiple": true, "items": [{"type": "input-text", "name": "label", "label": "项"}]} },
      { type: "input-group", label: "输入组合", icon: "input-group-plugin", snippet: {"type": "input-group", "name": "input-group", "label": "input 组合", "body": [{"type": "input-text", "inputClassName": "b-r-none p-r-none", "id": "u:16d0aeb3d08f", "name": "input-group"}, {"type": "submit", "label": "提交", "id": "u:3354202b1223", "level": "primary"}]} },
      { type: "input-table", label: "表格编辑框", icon: "table-plugin", snippet: {"type": "input-table", "name": "rows", "label": "表格", "columns": [{"type": "input-text", "name": "name", "label": "名称"}]} },
      { type: "matrix-checkboxes", label: "矩阵开关", icon: "matrix-checkboxes-plugin", snippet: {"type": "matrix-checkboxes", "name": "matrix", "label": "矩阵开关", "rowLabel": "行标题说明", "columns": [{"label": "列1"}, {"label": "列2"}], "rows": [{"label": "行1"}, {"label": "行2"}]} },
      { type: "input-rich-text", label: "富文本编辑器", icon: "input-rich-text-plugin", snippet: {"type": "input-rich-text", "label": "富文本", "name": "rich-text", "vendor": "tinymce"} },
      { type: "diff-editor", label: "Diff编辑器", icon: "diff-editor-plugin", snippet: {"type": "diff-editor", "label": "diff编辑器", "name": "diff"} },
      { type: "editor", label: "代码编辑器", icon: "editor-plugin", snippet: {"type": "editor", "label": "代码编辑器", "name": "editor"} },
      { type: "search-box", label: "搜索框", icon: "search-box-plugin", snippet: {"type": "search-box", "name": "keywords", "placeholder": "搜索"} },
      { type: "input-kv", label: "KV 键值对", icon: "input-kv-plugin", snippet: {"type": "input-kv", "label": "KV", "name": "kv"} },
      { type: "input-repeat", label: "重复周期选择", icon: "input-repeat-plugin", snippet: {"type": "input-repeat", "label": "周期", "name": "repeat"} },
      { type: "uuid", label: "UUID", icon: "uuid-plugin", snippet: {"type": "uuid", "name": "uid", "label": "UUID"} },
      { type: "location-picker", label: "地理位置选择", icon: "location-picker-plugin", snippet: {"type": "location-picker", "name": "location", "label": "位置选择"} },
      { type: "input-sub-form", label: "子表单项", icon: "sub-form-plugin", snippet: {"type": "input-sub-form", "name": "subform", "label": "子表单", "form": {"title": "标题", "body": [{"type": "input-text", "label": "文本", "id": "u:3dc6821ac634", "name": "text"}]}} },
      { type: "hidden", label: "隐藏域", icon: "hidden-plugin", snippet: {"type": "hidden", "name": "var1"} },
      { type: "input-signature", label: "手写签", icon: "input-signature-plugin", snippet: {"type": "input-signature", "label": "签名", "name": "signature"} },
      { type: "static", label: "静态展示框", icon: "static-plugin", snippet: {"type": "static", "label": "描述"} },
      { type: "tree-select", label: "树选择", icon: "tree-select-plugin", snippet: {"type": "tree-select", "name": "tree", "label": "树", "options": [{"label": "华东", "children": [{"label": "上海", "value": "sh"}]}]} },
    ],
  },
  {
    title: "功能",
    items: [
      { type: "button", label: "按钮", icon: "button-plugin", snippet: {"type": "button", "label": "按钮", "actionType": "toast", "msg": "已点击"} },
      { type: "button-group", label: "按钮组", icon: "btn-group-plugin", snippet: {"type": "button-group", "buttons": [{"type": "button", "label": "A"}, {"type": "button", "label": "B"}]} },
      { type: "nav", label: "导航", icon: "nav-plugin", snippet: {"type": "nav", "stacked": false, "links": [{"label": "首页", "to": "/"}, {"label": "编辑器", "to": "/editor"}]} },
      { type: "anchor-nav", label: "锚点导航", icon: "anchor-nav-plugin", snippet: {"type": "anchor-nav", "links": [{"title": "锚点1", "href": "1", "body": [{"type": "tpl", "tpl": "这里是锚点内容1", "wrapperComponent": "", "inline": false, "id": "u:2c56df17cebf"}]}, {"title": "锚点2", "href": "2", "body": [{"type": "tpl", "tpl": "这里是锚点内容2", "wrapperComponent": "", "inline": false, "id": "u:c733d1223ab0"}]}, {"title": "锚点3", "href": "3", "body": [{"type": "tpl", "tpl": "这里是锚点内容3", "wrapperComponent": "", "inline": false, "id": "u:30bd8a95f492"}]}]} },
      { type: "tooltip-wrapper", label: "文字提示", icon: "tooltip-wrapper-plugin", snippet: {"type": "tooltip-wrapper", "tooltip": "提示文字", "body": [{"type": "tpl", "wrapperComponent": "", "tpl": "内容", "id": "u:975108c6b6ed"}], "enterable": true, "showArrow": true, "offset": [0, 0]} },
      { type: "alert", label: "提示", icon: "tooltip-plugin", snippet: {"type": "alert", "title": "提示", "body": "说明文字"} },
      { type: "wizard", label: "向导", icon: "wizard-plugin", snippet: {"type": "wizard", "steps": [{"title": "步骤 1", "body": [{"type": "tpl", "tpl": "第一步"}]}]} },
      { type: "table-view", label: "表格视图", icon: "table-view-plugin", snippet: {"type": "table-view", "trs": [{"background": "#F7F7F7", "tds": [{"body": {"type": "tpl", "wrapperComponent": "", "tpl": "地区", "id": "u:daf41b3f547c"}}, {"body": {"type": "tpl", "wrapperComponent": "", "id": "u:a0715d105062", "tpl": "城市"}}, {"body": {"type": "tpl", "wrapperComponent": "", "id": "u:98107d2597d1", "tpl": "销量"}}]}, {"tds": [{"rowspan": 2, "body": {"type": "tpl", "wrapperComponent": "", "id": "u:e96217ad4ef3", "tpl": "华北"}}, {"body": {"type": "tpl", "wrapperComponent": "", "id": "u:f8a6d99bf5e0", "tpl": "北京"}}, {"body": {"type": "tpl", "wrapperComponent": "", "id": "u:f157df047a2a", "tpl": "${beijing}"}}]}, {"tds": [{"body": {"type": "tpl", "wrapperComponent": "", "id": "u:a0ef41efbff2", "tpl": "天津"}}, {"body": {"type": "tpl", "wrapperComponent": "", "id": "u:8d1620c8d9d1", "tpl": "${tianjing}"}}]}]} },
      { type: "web-component", label: "Web Component", icon: "web-component-plugin", snippet: {"type": "web-component", "tag": "web-component-demo"} },
      { type: "audio", label: "音频", icon: "audio-plugin", snippet: {"type": "audio", "autoPlay": false, "src": ""} },
      { type: "video", label: "视频", icon: "video-plugin", snippet: {"type": "video", "autoPlay": false, "src": "", "poster": "data:image/svg+xml,%3C%3Fxml version='1.0' standalone='no'%3F%3E%3C!DOCTYPE svg PUBLIC '-//W3C//DTD SVG 1.1//EN' 'http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd'%3E%3Csvg t='1631083237695' class='icon' viewBox='0 0 1024 1024' version='1.1' xmlns='http://www.w3.org/2000/svg' p-id='2420' xmlns:xlink='http://www.w3.org/1999/xlink' width='1024' height='1024'%3E%3Cdefs%3E%3Cstyle type='text/css'%3E%3C/style%3E%3C/defs%3E%3Cpath d='M959.872 128c0.032 0.032 0.096 0.064 0.128 0.128v767.776c-0.032 0.032-0.064 0.096-0.128 0.128H64.096c-0.032-0.032-0.096-0.064-0.128-0.128V128.128c0.032-0.032 0.064-0.096 0.128-0.128h895.776zM960 64H64C28.8 64 0 92.8 0 128v768c0 35.2 28.8 64 64 64h896c35.2 0 64-28.8 64-64V128c0-35.2-28.8-64-64-64z' p-id='2421' fill='%23bfbfbf'%3E%3C/path%3E%3Cpath d='M832 288c0 53.024-42.976 96-96 96s-96-42.976-96-96 42.976-96 96-96 96 42.976 96 96zM896 832H128V704l224-384 256 320h64l224-192z' p-id='2422' fill='%23bfbfbf'%3E%3C/path%3E%3C/svg%3E"} },
      { type: "custom", label: "自定义代码", icon: "custom-plugin", snippet: {"type": "custom", "html": "<div><h2>hello, world!</h2></div>", "onMount": "\n        const button = document.createElement('button');\n        button.innerText = '点击修改姓名ddd';\n        button.onclick = event => {\n          onChange('new name');\n          event.preventDefault();\n        };\n        dom.appendChild(button);"} },
      { type: "tasks", label: "异步任务", icon: "tasks-plugin", snippet: {"type": "tasks", "name": "tasks", "items": [{"label": "hive 任务", "key": "hive", "status": 4, "remark": "查看详情<a target=\"_blank\" href=\"http://www.baidu.com\">日志</a>。"}, {"label": "小流量", "key": "partial", "status": 4}, {"label": "全量", "key": "full", "status": 4}]} },
      { type: "each", label: "循环 Each", icon: "each-plugin", snippet: {"type": "each", "source": "${items}", "items": {"type": "tpl", "tpl": "${name}"}} },
      { type: "property", label: "属性表", icon: "property-sheet-plugin", snippet: {"type": "property", "title": "属性", "items": [{"label": "名称", "content": "示例"}]} },
      { type: "iframe", label: "iFrame", icon: "iframe-plugin", snippet: {"type": "iframe", "src": "about:blank"} },
      { type: "qrcode", label: "二维码", icon: "qrcode-plugin", snippet: {"type": "qrcode", "value": "Vamis"} },
    ],
  },
  {
    title: "展示",
    items: [
      { type: "tpl", label: "文字", icon: "plain-plugin", snippet: {"type": "tpl", "tpl": "文本内容"} },
      { type: "icon", label: "图标", icon: "button-plugin", snippet: {"type": "icon", "icon": "fa fa-spotify", "vendor": ""} },
      { type: "link", label: "链接", icon: "url-plugin", snippet: {"type": "link", "href": "/", "body": "链接文本"} },
      { type: "cards", label: "列表", icon: "cards-plugin", snippet: {"type": "cards", "card": {"type": "container", "body": [{"type": "container", "body": [{"type": "tpl", "tpl": "01", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"padding-and-margin:default": {"marginRight": "10px"}, "font:default": {"color": "var(--colors-neutral-text-2)", "fontSize": "var(--fonts-size-3)", "fontWeight": "var(--fonts-weight-5)"}}}, "id": "u:5f363d641486"}, {"type": "tpl", "tpl": "/", "inline": true, "wrapperComponent": "", "style": {}, "id": "u:0a35ca1b9c35", "themeCss": {"baseControlClassName": {"padding-and-margin:default": {"marginRight": "10px"}, "font:default": {"fontSize": "var(--fonts-size-3)", "color": "#cccccc"}}}}, {"type": "container", "body": [{"type": "tpl", "tpl": "3月", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "var(--fonts-size-6)"}}}, "id": "u:d30991e86d0e"}, {"type": "tpl", "tpl": "2023", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "var(--fonts-size-6)"}}}, "id": "u:c7a64afc0b3d"}], "style": {"position": "static", "display": "flex", "flexWrap": "nowrap", "flexDirection": "column", "alignItems": "center", "justifyContent": "center"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "id": "u:8f15343eec84"}], "size": "none", "style": {"position": "static", "display": "flex", "flex": "1 1 auto", "flexGrow": "0", "flexBasis": "auto", "flexWrap": "nowrap", "justifyContent": "flex-start", "alignItems": "center"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "themeCss": {"baseControlClassName": {"border:default": {"right-border-width": "var(--borders-width-2)", "right-border-style": "var(--borders-style-2)", "right-border-color": "#ececec"}, "padding-and-margin:default": {"paddingLeft": "20px", "paddingRight": "40px", "marginRight": "40px"}}}, "id": "u:155b2ae49eff"}, {"type": "container", "body": [{"type": "tpl", "tpl": "列表标题", "inline": true, "wrapperComponent": "", "style": {}, "maxLine": 1, "id": "u:71380a637ac8", "themeCss": {"baseControlClassName": {"padding-and-margin:default": {"marginBottom": "10px"}, "font:default": {"fontSize": "var(--fonts-size-5)", "color": "var(--colors-neutral-text-4)", "fontWeight": "var(--fonts-weight-4)"}}}}, {"type": "tpl", "tpl": "这是内容简介，可以设置显示行数", "inline": true, "wrapperComponent": "", "maxLine": 1, "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "13px", "color": "var(--colors-neutral-text-5)"}}}, "id": "u:8a921418712d"}], "size": "none", "style": {"position": "static", "display": "flex", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "auto", "flexWrap": "nowrap", "flexDirection": "column", "alignItems": "flex-start"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "id": "u:ddd7ce877f5e"}, {"type": "container", "body": [{"type": "button", "label": "查看详情", "onEvent": {"click": {"actions": []}}, "level": "default", "size": "default", "themeCss": {"className": {"border:default": {"top-border-width": "var(--borders-width-2)", "left-border-width": "var(--borders-width-2)", "right-border-width": "var(--borders-width-2)", "bottom-border-width": "var(--borders-width-2)", "top-border-style": "var(--borders-style-2)", "left-border-style": "var(--borders-style-2)", "right-border-style": "var(--borders-style-2)", "bottom-border-style": "var(--borders-style-2)", "top-border-color": "var(--colors-brand-6)", "left-border-color": "var(--colors-brand-6)", "right-border-color": "var(--colors-brand-6)", "bottom-border-color": "var(--colors-brand-6)"}, "padding-and-margin:default": {"paddingLeft": "20px", "paddingRight": "20px"}, "radius:default": {"top-left-border-radius": "20px", "top-right-border-radius": "20px", "bottom-left-border-radius": "20px", "bottom-right-border-radius": "20px"}, "font:default": {"color": "var(--colors-brand-6)"}}}, "id": "u:2f9f6ab01148"}], "size": "xs", "style": {"position": "static", "display": "flex", "flex": "1 1 auto", "flexGrow": "0", "flexBasis": "auto", "flexWrap": "nowrap", "flexDirection": "column", "justifyContent": "center"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "id": "u:f5919dbc0367"}], "wrapperBody": false, "style": {"position": "relative", "display": "flex", "width": "100%"}, "themeCss": {"baseControlClassName": {"radius:default": {"top-left-border-radius": "6px", "top-right-border-radius": "6px", "bottom-left-border-radius": "6px", "bottom-right-border-radius": "6px"}, "boxShadow:default": " 0px 0px 10px 0px var(--colors-neutral-line-8)", "border:default": {"top-border-width": "var(--borders-width-1)", "left-border-width": "var(--borders-width-1)", "right-border-width": "var(--borders-width-1)", "bottom-border-width": "var(--borders-width-1)", "top-border-style": "var(--borders-style-1)", "left-border-style": "var(--borders-style-1)", "right-border-style": "var(--borders-style-1)", "bottom-border-style": "var(--borders-style-1)", "top-border-color": "#3be157", "left-border-color": "#3be157", "right-border-color": "#3be157", "bottom-border-color": "#3be157"}, "padding-and-margin:default": {"paddingTop": "10px", "paddingRight": "10px", "paddingBottom": "10px", "paddingLeft": "10px"}}}, "id": "u:197c79ae02d5"}, "placeholder": "", "style": {"gutterY": "10"}, "id": "u:2922ea37ee58"} },
      { type: "mapping", label: "映射", icon: "mapping-plugin", snippet: {"type": "mapping", "name": "status", "map": {"online": "在线", "offline": "离线"}} },
      { type: "avatar", label: "头像", icon: "avatar-plugin", snippet: {"type": "avatar", "showtype": "image", "icon": "", "fit": "cover", "style": {"width": "40", "height": "40", "borderRadius": "20"}} },
      { type: "card", label: "卡片", icon: "card-plugin", snippet: {"type": "card", "header": {"title": "标题", "subTitle": "副标题"}, "body": "内容", "actions": [{"type": "button", "label": "按钮", "actionType": "dialog", "id": "u:da1f083d3fab", "dialog": {"title": "标题", "body": "内容"}}]} },
      { type: "cards", label: "卡片列表", icon: "cards-plugin", snippet: {"type": "cards", "columnsCount": 4, "card": {"type": "container", "body": [{"type": "container", "body": [{"type": "icon", "icon": "fa fa-check", "vendor": "", "themeCss": {"className": {"font": {"color": "var(--colors-brand-6)", "fontSize": "20px"}, "padding-and-margin:default": {"marginRight": "10px"}}}, "id": "u:064fb8597882"}, {"type": "tpl", "tpl": "流水线任务实例 ", "inline": true, "wrapperComponent": "", "editorSetting": {"mock": {}}, "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "var(--fonts-size-6)", "color": "var(--colors-neutral-text-2)", "fontWeight": "var(--fonts-weight-3)"}}}, "id": "u:91f0138f9c1b"}], "style": {"position": "static", "display": "flex", "flexWrap": "nowrap", "alignItems": "center"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "size": "none", "themeCss": {"baseControlClassName": {"padding-and-margin:default": {"marginBottom": "15px"}}}, "id": "u:c607b5a8097f"}, {"type": "flex", "className": "p-1", "items": [{"type": "container", "body": [{"type": "container", "body": [{"type": "tpl", "tpl": "12/", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "var(--fonts-size-6)", "color": "var(--colors-neutral-text-2)", "fontWeight": "var(--fonts-weight-3)"}}}, "id": "u:c305ae13d59d"}, {"type": "tpl", "tpl": "19", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"color": "var(--colors-neutral-text-6)", "fontSize": "var(--fonts-size-6)"}}}, "id": "u:373d917b85ce"}], "style": {"position": "static", "display": "block", "flex": "0 0 auto"}, "wrapperBody": false, "isFixedWidth": false, "size": "none", "themeCss": {"baseControlClassName": {"padding-and-margin:default": {"marginTop": "var(--sizes-size-0)", "marginRight": "var(--sizes-size-0)", "marginBottom": "var(--sizes-size-0)", "marginLeft": "var(--sizes-size-0)"}}}, "id": "u:be77d71e98e8"}, {"type": "container", "body": [{"type": "tpl", "tpl": "单元测试", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"color": "var(--colors-neutral-text-5)"}}}, "id": "u:f6b1b7181970"}], "style": {"position": "static", "display": "flex", "flexWrap": "nowrap", "flexDirection": "column", "justifyContent": "center", "alignItems": "center", "flex": "0 0 auto"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "size": "none", "id": "u:9affb87a461c"}], "size": "xs", "style": {"position": "static", "display": "flex", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "auto", "flexWrap": "nowrap", "flexDirection": "column", "justifyContent": "center", "alignItems": "center"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "id": "u:d7546504cccc"}, {"type": "container", "body": [{"type": "tpl", "tpl": "100%", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "var(--fonts-size-6)", "color": "var(--colors-neutral-text-2)", "fontWeight": "var(--fonts-weight-3)"}}}, "id": "u:897f89b21acc"}, {"type": "tpl", "tpl": "通过率", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"color": "var(--colors-neutral-text-5)"}}}, "id": "u:855d0ebe5e7d"}], "size": "xs", "style": {"position": "static", "display": "flex", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "auto", "flexWrap": "nowrap", "flexDirection": "column", "justifyContent": "flex-start", "alignItems": "center"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "id": "u:7d45965fe48c"}, {"type": "container", "body": [{"type": "tpl", "tpl": "99.9%", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "var(--fonts-size-6)", "color": "var(--colors-neutral-text-2)", "fontWeight": "var(--fonts-weight-3)"}}}, "id": "u:791d5d0c9374"}, {"type": "tpl", "tpl": "任务实例", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"color": "var(--colors-neutral-text-5)"}}}, "id": "u:ad151cd074b0"}], "size": "xs", "style": {"position": "static", "display": "flex", "flex": "1 1 auto", "flexGrow": "1", "flexBasis": "auto", "flexWrap": "nowrap", "justifyContent": "center", "alignItems": "center", "flexDirection": "column"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "id": "u:5140f1900c4b"}], "style": {"position": "relative"}, "id": "u:234ed0df52b0"}, {"type": "container", "body": [{"type": "tpl", "tpl": "报告", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "14px", "color": "var(--colors-neutral-text-5)"}}}, "id": "u:d4cdb011b096"}, {"type": "tpl", "tpl": "2023-01-01 12:00", "inline": true, "wrapperComponent": "", "style": {}, "themeCss": {"baseControlClassName": {"font:default": {"fontSize": "12px", "color": "var(--colors-neutral-text-6)"}}}, "id": "u:8d125bd6217c"}], "style": {"position": "static", "display": "flex", "flexWrap": "nowrap", "justifyContent": "space-between"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": false, "themeCss": {"baseControlClassName": {"padding-and-margin:default": {"marginTop": "20px"}}}, "id": "u:6c6b28cfe806"}], "size": "none", "style": {"position": "static", "display": "block", "flex": "0 0 150px", "flexBasis": "100%"}, "wrapperBody": false, "isFixedHeight": false, "isFixedWidth": true, "onEvent": {"click": {"weight": 0, "actions": []}}, "themeCss": {"baseControlClassName": {"radius:default": {"top-left-border-radius": "6px", "top-right-border-radius": "6px", "bottom-left-border-radius": "6px", "bottom-right-border-radius": "6px"}, "border:default": {"top-border-width": "var(--borders-width-4)", "left-border-width": "var(--borders-width-2)", "right-border-width": "var(--borders-width-2)", "bottom-border-width": "var(--borders-width-2)", "top-border-style": "var(--borders-style-2)", "left-border-style": "var(--borders-style-2)", "right-border-style": "var(--borders-style-2)", "bottom-border-style": "var(--borders-style-2)", "top-border-color": "var(--colors-brand-6)", "left-border-color": "var(--colors-brand-10)", "right-border-color": "var(--colors-brand-10)", "bottom-border-color": "var(--colors-brand-10)"}, "padding-and-margin:default": {"paddingTop": "10px", "paddingRight": "10px", "paddingBottom": "10px", "paddingLeft": "10px", "marginRight": "15px"}}}, "id": "u:7febbc793830"}, "placeholder": "", "name": "", "style": {"gutterX": "15", "gutterY": "15"}, "id": "u:eef137f55549"} },
      { type: "table", label: "原子表格", icon: "table-plugin", snippet: {"type": "table", "columns": [{"label": "列信息", "name": "a"}]} },
      { type: "chart", label: "图表", icon: "chart-plugin", snippet: {"type": "chart", "config": {"title": {"text": "示例"}, "xAxis": {"type": "category", "data": ["A", "B"]}, "yAxis": {"type": "value"}, "series": [{"type": "bar", "data": [3, 8]}]}} },
      { type: "sparkline", label: "走势图", icon: "sparkline-plugin", snippet: {"type": "sparkline", "height": 30, "value": [3, 5, 2, 4, 1, 8, 3, 7]} },
      { type: "carousel", label: "轮播图", icon: "carousel-plugin", snippet: {"type": "carousel", "options": [{"image": "data:image/svg+xml,%3C%3Fxml version='1.0' standalone='no'%3F%3E%3C!DOCTYPE svg PUBLIC '-//W3C//DTD SVG 1.1//EN' 'http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd'%3E%3Csvg t='1631083237695' class='icon' viewBox='0 0 1024 1024' version='1.1' xmlns='http://www.w3.org/2000/svg' p-id='2420' xmlns:xlink='http://www.w3.org/1999/xlink' width='1024' height='1024'%3E%3Cdefs%3E%3Cstyle type='text/css'%3E%3C/style%3E%3C/defs%3E%3Cpath d='M959.872 128c0.032 0.032 0.096 0.064 0.128 0.128v767.776c-0.032 0.032-0.064 0.096-0.128 0.128H64.096c-0.032-0.032-0.096-0.064-0.128-0.128V128.128c0.032-0.032 0.064-0.096 0.128-0.128h895.776zM960 64H64C28.8 64 0 92.8 0 128v768c0 35.2 28.8 64 64 64h896c35.2 0 64-28.8 64-64V128c0-35.2-28.8-64-64-64z' p-id='2421' fill='%23bfbfbf'%3E%3C/path%3E%3Cpath d='M832 288c0 53.024-42.976 96-96 96s-96-42.976-96-96 42.976-96 96-96 96 42.976 96 96zM896 832H128V704l224-384 256 320h64l224-192z' p-id='2422' fill='%23bfbfbf'%3E%3C/path%3E%3C/svg%3E"}, {"html": "<div style=\"width: 100%; height: 300px; background: #e3e3e3; text-align: center; line-height: 300px;\">carousel data</div>"}, {"image": "data:image/svg+xml,%3C%3Fxml version='1.0' standalone='no'%3F%3E%3C!DOCTYPE svg PUBLIC '-//W3C//DTD SVG 1.1//EN' 'http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd'%3E%3Csvg t='1631083237695' class='icon' viewBox='0 0 1024 1024' version='1.1' xmlns='http://www.w3.org/2000/svg' p-id='2420' xmlns:xlink='http://www.w3.org/1999/xlink' width='1024' height='1024'%3E%3Cdefs%3E%3Cstyle type='text/css'%3E%3C/style%3E%3C/defs%3E%3Cpath d='M959.872 128c0.032 0.032 0.096 0.064 0.128 0.128v767.776c-0.032 0.032-0.064 0.096-0.128 0.128H64.096c-0.032-0.032-0.096-0.064-0.128-0.128V128.128c0.032-0.032 0.064-0.096 0.128-0.128h895.776zM960 64H64C28.8 64 0 92.8 0 128v768c0 35.2 28.8 64 64 64h896c35.2 0 64-28.8 64-64V128c0-35.2-28.8-64-64-64z' p-id='2421' fill='%23bfbfbf'%3E%3C/path%3E%3Cpath d='M832 288c0 53.024-42.976 96-96 96s-96-42.976-96-96 42.976-96 96-96 96 42.976 96 96zM896 832H128V704l224-384 256 320h64l224-192z' p-id='2422' fill='%23bfbfbf'%3E%3C/path%3E%3C/svg%3E"}]} },
      { type: "image", label: "图片展示", icon: "image-plugin", snippet: {"type": "image", "src": "data:image/svg+xml;utf8,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='160'%20height='90'%20viewBox='0%200%20160%2090'%3E%3Crect%20width='160'%20height='90'%20fill='%23f1f5f9'/%3E%3Ctext%20x='80'%20y='50'%20text-anchor='middle'%20font-size='14'%20fill='%2394a3b8'%3E图片%3C/text%3E%3C/svg%3E", "title": "示意图"} },
      { type: "images", label: "图片集", icon: "images-plugin", snippet: {"type": "images", "imageGallaryClassName": "app-popover :AMISCSSWrapper", "displayMode": "thumb"} },
      { type: "datetime", label: "日期时间展示", icon: "datetime-plugin", snippet: {"type": "datetime", "format": "YYYY-MM-DD HH:mm:ss", "value": 1798129373} },
      { type: "calendar", label: "日历日程", icon: "input-datetime-plugin", snippet: {"type": "calendar"} },
      { type: "tag", label: "标签", icon: "tag-plugin", snippet: {"type": "tag", "label": "普通标签", "color": "processing"} },
      { type: "json", label: "JSON展示", icon: "json-view-plugin", snippet: {"type": "json"} },
      { type: "progress", label: "进度展示", icon: "progress-plugin", snippet: {"type": "progress", "value": 64} },
      { type: "status", label: "状态显示", icon: "status-plugin", snippet: {"type": "status", "value": "online"} },
      { type: "steps", label: "步骤条", icon: "steps-plugin", snippet: {"type": "steps", "value": 1, "steps": [{"title": "填写"}, {"title": "确认"}]} },
      { type: "timeline", label: "时间轴", icon: "steps-plugin", snippet: {"type": "timeline", "label": "时间轴", "name": "timeline", "items": [{"time": "2012-12-21", "title": "节点示例数据"}, {"time": "2012-12-24", "title": "节点示例数据"}, {"time": "2012-12-27", "title": "节点示例数据"}]} },
      { type: "divider", label: "分隔线", icon: "divider-plugin", snippet: {"type": "divider"} },
      { type: "code", label: "代码高亮", icon: "code-plugin", snippet: {"type": "code", "language": "html", "value": "<div>html</div>"} },
      { type: "markdown", label: "Markdown", icon: "markdown-plugin", snippet: {"type": "markdown", "value": "## 这是标题"} },
      { type: "collapse", label: "折叠器", icon: "collapse-plugin", snippet: {"type": "collapse", "header": "标题", "body": [{"type": "tpl", "tpl": "内容", "wrapperComponent": "", "inline": false, "id": "u:3c44d446add5"}]} },
      { type: "slider", label: "滑动条", icon: "url-plugin", snippet: {"type": "slider", "body": [], "left": [], "right": []} },
      { type: "office-viewer", label: "文档预览", icon: "officeViewer-plugin", snippet: {"type": "office-viewer"} },
      { type: "pdf-viewer", label: "PDF预览", icon: "pdfViewer-plugin", snippet: {"type": "pdf-viewer"} },
      { type: "log", label: "日志", icon: "log-plugin", snippet: {"type": "log", "autoScroll": true, "height": 500, "encoding": "utf-8"} },
      { type: "pagination", label: "分页组件", icon: "table-plugin", snippet: {"type": "pagination", "mode": "normal", "layout": ["pager"], "activePage": 1, "lastPage": 1, "total": 1, "hasNext": false, "disabled": false, "perPageAvailable": [10, 20, 50, 100], "perPage": 10, "maxButtons": 7, "ellipsisPageGap": 5} },
      { type: "breadcrumb", label: "面包屑", icon: "breadcrumb-plugin", snippet: {"type": "breadcrumb", "items": [{"label": "首页", "href": "/"}, {"label": "当前"}]} },
      { type: "remark", label: "备注", icon: "tooltip-plugin", snippet: {"type": "remark", "content": "说明"} },
    ],
  },
]

export const paletteGroups: PaletteGroup[] = paletteItemSeeds.map((group) => ({
  title: group.title,
  items: group.items.map((item) => withPaletteMeta(group.title, item)),
}))

const AMIS_SEARCH_KEYWORDS: Record<string, string> = {
  'input-text': '文本框、邮箱框、input-email、URL框、input-url、密码框、input-password、密码输入框',
  textarea: '多行文本输入框',
  'input-number': '数字输入框',
  select: '选择器',
  'input-date':
    '日期框、input-datetime、日期时间框、input-time、时间框、input-month、月份框、input-quarter、季度框、input-year、年框、年份框、年份选择',
  'input-date-range':
    '日期范围框、input-datetime-range、日期时间范围、input-time-range、时间范围、input-month-range、月份范围、input-quarter-range、季度范围、input-year-range、年范围、年份范围',
  'tree-select': 'tree、树下拉、树下拉框、tree-select、树形选择框、树形选择器',
  'input-tree': 'tree、树下拉、树下拉框、tree-select、树形选择框、树形选择器',
  'search-box': '搜索框、searchbox',
  'input-city': '城市选择器',
  uuid: 'uuid字段',
  'dropdown-button': '下拉菜单',
  each: '循环渲染器',
  progress: '进度条、progress',
}

const PALETTE_SYNONYMS: Record<string, string> = {
  tpl: '文本 文字 text tpl',
  container: '容器 container',
  panel: '面板 panel',
  wrapper: '包裹 包装 wrapper',
  flex: '弹性布局 flex 布局',
  tabs: '选项卡 标签页 tabs tab',
  'collapse-group': '折叠面板 折叠 collapse',
  form: '表单 form',
  crud: '增删改查 crud 数据表',
  'input-text': '单行文本 text 邮箱 email 密码 password 链接 url',
  textarea: '多行 textarea 文本域 备注',
  'input-number': '数字 数值 number',
  select: '下拉 下拉框 select',
  checkbox: '勾选 勾选框 复选 checkbox',
  switch: '开关 switch',
  'input-date': '日期 时间 date time',
  'input-date-range': '日期区间 日期范围 date range',
  combo: '组合 组合输入 combo',
  'input-table': '表格录入 表格编辑 table',
  transfer: '穿梭 穿梭器 transfer',
  'tree-select': '树选择 下拉树',
  'nested-select': '级联 级联选择 cascader',
  'input-tree': '树 树组件 tree',
  'input-file': '文件 上传 upload file',
  'input-image': '图片上传 上传图片 image upload',
  'search-box': '搜索 search',
  'input-rating': '评分 星级 rating rate',
  'button-group-select': '按钮点选 按钮选择',
  'input-city': '城市 地区 city',
  uuid: '唯一标识 id',
  'list-select': '列表选择 list',
  'button-toolbar': '工具条 工具栏 toolbar',
  button: '按钮 button',
  'button-group': '按钮组 group',
  'dropdown-button': '下拉按钮 dropdown',
  alert: '提示 警告 alert',
  wizard: '向导 wizard',
  nav: '导航 菜单 nav menu',
  each: '循环 each',
  property: '属性表 属性 property',
  divider: '分割线 分隔线 divider',
  image: '图片 image img',
  breadcrumb: '面包屑 breadcrumb',
  progress: '进度',
  status: '状态 status',
  mapping: '映射 map mapping',
  steps: '步骤条 步骤 steps',
  chart: '图表 chart echarts',
  remark: '备注 提示 remark',
}

export function paletteSearchText(item: {
  type: string
  label: string
  searchKeywords?: string
}): string {
  return [
    item.label,
    item.type,
    item.searchKeywords || '',
    AMIS_SEARCH_KEYWORDS[item.type] || '',
    PALETTE_SYNONYMS[item.type] || '',
  ]
    .filter(Boolean)
    .join(' ')
}

export function matchesPaletteKeyword(
  renderer: {
    name?: string
    description?: string
    searchKeywords?: string
    type?: string
    rendererName?: string
    scaffold?: { type?: string }
  },
  rawQuery: string,
): boolean {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .replace(/[、，,；;]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (!tokens.length) return true
  const haystack = [
    renderer.name,
    renderer.description,
    renderer.searchKeywords,
    renderer.type,
    renderer.rendererName,
    renderer.scaffold?.type,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

export function matchesPaletteScope(
  renderer: { isBaseComponent?: boolean },
  scope: 'base' | 'custom',
): boolean {
  return scope === 'base' ? !!renderer.isBaseComponent : !renderer.isBaseComponent
}

export function snippetByType(type: string): SchemaObject | null {
  for (const group of paletteGroups) {
    const item = group.items.find((entry) => entry.type === type)
    if (item) return JSON.parse(JSON.stringify(item.snippet))
  }
  return { type }
}
