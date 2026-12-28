import { registerLocalePack } from '@maxid-open/vamis-core'
import { proLocalePack } from '@maxid-open/vamis-pro'
import { orderLocalePack } from './examples/pro/locales'
import { proDemoLocalePack } from './pro/locales'

registerLocalePack(proLocalePack)
registerLocalePack(orderLocalePack)
registerLocalePack(proDemoLocalePack)
