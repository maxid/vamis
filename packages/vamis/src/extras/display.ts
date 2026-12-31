import { registerComponentContract, registerRenderer } from '@maxid-open/vamis-core'
import Watermark from '../renderers/display/Watermark.vue'
import { WATERMARK_CONTRACT } from '../renderers/display/Watermark.meta'
import { WATERMARK_LOCALES } from '../renderers/display/Watermark.locale'
import Video from '../renderers/display/Video.vue'
import Audio from '../renderers/display/Audio.vue'
import IFrame from '../renderers/display/IFrame.vue'
import Carousel from '../renderers/display/Carousel.vue'
import Slider from '../renderers/display/Slider.vue'
import Markdown from '../renderers/display/Markdown.vue'
import Code from '../renderers/display/Code.vue'
import Json from '../renderers/display/Json.vue'
import QRCode from '../renderers/display/QRCode.vue'
import BarCode from '../renderers/display/BarCode.vue'
import Calendar from '../renderers/display/Calendar.vue'
import Sparkline from '../renderers/display/Sparkline.vue'
import OfficeViewer from '../renderers/display/OfficeViewer.vue'
import PdfViewer from '../renderers/display/PdfViewer.vue'

registerRenderer({ type: 'video', component: Video })
registerRenderer({ type: 'audio', component: Audio })
registerRenderer({ type: 'iframe', component: IFrame })
registerRenderer({ type: 'carousel', component: Carousel })
registerRenderer({ type: 'slider', component: Slider })
registerRenderer({ type: 'markdown', component: Markdown })
registerRenderer({ type: 'code', component: Code })
registerRenderer({ type: 'json', alias: ['static-json'], component: Json })
registerRenderer({ type: 'qrcode', alias: ['qr-code'], component: QRCode })
registerRenderer({ type: 'barcode', component: BarCode })
registerRenderer({ type: 'calendar', component: Calendar })
registerRenderer({ type: 'sparkline', component: Sparkline })
registerRenderer({ type: 'office-viewer', component: OfficeViewer })
registerRenderer({ type: 'pdf-viewer', component: PdfViewer })
// 轨道 B 生产级扩充组件：经 Vamis 标准 registerRenderer 注册渲染器并同步登记 ComponentContract 与契约词包。
// 渲染器本体由 renderer-loaders 按需分块，契约纯数据仅进全量入口（register-lazy 不加载契约词包）。
registerRenderer({ type: 'watermark', component: Watermark })
registerComponentContract(WATERMARK_CONTRACT, { locales: WATERMARK_LOCALES })
