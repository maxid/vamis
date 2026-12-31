/**
 * `@maxid-open/vamis-core/authoring`：作者态纯函数子出口（YAML 1.2 Core / JSON 解析、序列化与 LCDP IR 转换）。
 * 模块闭包零 `.vue`、零包根桶引用、零 DOM 依赖，供 Node CLI / CodeGen 工具链与宿主构建脚本直接导入。
 */
export * from './yaml'
export * from './ir'
