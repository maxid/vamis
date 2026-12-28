/**
 * 订单中心参考 Mock 的测试专用夹具入口。
 * 唯一真实实现位于文档站 playground/src/pro/server/order-center.ts；vamis-pro 运行时 src 不再包含或导出 Mock。
 */
export {
  createOrderCenterMock,
  type OrderCenterMockHandleInput,
  type OrderCenterMockReply,
  type OrderCenterMockRequestRecord,
  type OrderCenterScenario,
  type OrderFixtureRow,
} from '../../../playground/src/pro/server/order-center'
