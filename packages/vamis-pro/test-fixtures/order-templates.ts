/**
 * 具体订单示例模板的测试专用夹具入口（实现位于文档站示例目录 playground/src/examples/pro/）。
 * vamis-pro 运行时 src 只保留通用布局、通用资源管理模式与后续通用预置模板。
 */
import { registerLocalePack } from '../../vamis-core/src/locale'
import { proLocalePack } from '../src'
import { orderLocalePack } from '../../../playground/src/examples/pro/locales'

registerLocalePack(proLocalePack)
registerLocalePack(orderLocalePack)

export * from '../../../playground/src/examples/pro/order-center'
export * from '../../../playground/src/examples/pro/orders'
