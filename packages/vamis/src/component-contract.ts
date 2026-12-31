/**
 * 组件契约类型与纯函数已上移至 `@maxid-open/vamis-core`（供 registerRenderer / validateSchema 与编辑器同源消费）。
 * 本文件保持原 `@maxid-open/vamis` 内部相对导入路径不变，统一 re-export。
 */
export type {
  ComponentContract,
  ComponentContractDiagnostic,
  ComponentContractEntry,
  ComponentContractLocaleLookup,
  ComponentContractLookup,
  ComponentContractScalar,
  ComponentActionContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentSlotContract,
  ComponentStyleContract,
} from '@maxid-open/vamis-core'
export { selectContractEvents, selectContractProperties } from '@maxid-open/vamis-core'
