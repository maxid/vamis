import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

export const WATERMARK_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Watermark.runtime.defaultContent': 'Vamis 内部水印',
  },
  'en-US': {
    'Watermark.runtime.defaultContent': 'Vamis Confidential',
  },
}

const mousePair = hostMouseEventLocalePair('Watermark')

export const WATERMARK_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...WATERMARK_RUNTIME_LOCALES['zh-CN'],
    ...mousePair.zh,
    'Watermark.meta.name': '水印',
    'Watermark.meta.description': '在普通组件子树上方叠加不拦截点击的水印层（文本/图片平铺、模板变量、令牌颜色与动态刷新）',
    'Watermark.meta.category': '展示组件',
    'Watermark.slot.body': '水印内容区',
    'Watermark.property.content': '水印文字',
    'Watermark.property.content.description': '支持 ${变量} 模板；支持 \\n 多行；留空时使用默认品牌水印文案',
    'Watermark.property.image': '图片水印地址',
    'Watermark.property.image.description': '填写后绘制图片水印（优先于文字），支持模板变量',
    'Watermark.property.rotate': '旋转角度',
    'Watermark.property.fontSize': '字号',
    'Watermark.property.color': '水印颜色',
    'Watermark.property.color.description': '留空自动读取 --watermark-color 主题令牌；支持 CSS 颜色值',
    'Watermark.property.opacity': '透明度',
    'Watermark.property.tileWidth': '平铺宽度',
    'Watermark.property.tileHeight': '平铺高度',
    'Watermark.property.imageWidth': '图片宽度',
    'Watermark.property.imageHeight': '图片高度',
    'Watermark.property.zIndex': '覆盖层层级',
    'Watermark.property.fullPage': '铺满整个视口',
    'Watermark.property.fullPage.description': '开启后水印以 fixed 定位铺满视口，默认仅覆盖当前容器区域',
    'Watermark.action.updateWatermark': '动态更新水印',
    'Watermark.action.updateWatermark.description': '通过 componentId 定位水印组件，运行时覆盖水印文字/透明度/旋转角（args 支持 content、opacity、rotate），不改写 Schema',
    'Watermark.action.contentPlaceholder': '留空保持当前文字，支持 ${} 表达式',
    'Watermark.action.refreshWatermark': '重绘水印',
    'Watermark.action.refreshWatermark.description': '重新计算主题颜色并重绘水印平铺底图',
  },
  'en-US': {
    ...WATERMARK_RUNTIME_LOCALES['en-US'],
    ...mousePair.en,
    'Watermark.meta.name': 'Watermark',
    'Watermark.meta.description': 'Non-blocking watermark overlay above native child components (text/image tiling, template vars, token colors and runtime refresh)',
    'Watermark.meta.category': 'Display',
    'Watermark.slot.body': 'Watermarked Content',
    'Watermark.property.content': 'Watermark Text',
    'Watermark.property.content.description': 'Supports ${variable} templates and \\n line breaks; falls back to default brand watermark when empty',
    'Watermark.property.image': 'Watermark Image URL',
    'Watermark.property.image.description': 'Draws an image watermark (preferred over text) when set; supports template variables',
    'Watermark.property.rotate': 'Rotation',
    'Watermark.property.fontSize': 'Font Size',
    'Watermark.property.color': 'Watermark Color',
    'Watermark.property.color.description': 'Defaults to the computed --watermark-color token; accepts any CSS color value',
    'Watermark.property.opacity': 'Opacity',
    'Watermark.property.tileWidth': 'Tile Width',
    'Watermark.property.tileHeight': 'Tile Height',
    'Watermark.property.imageWidth': 'Image Width',
    'Watermark.property.imageHeight': 'Image Height',
    'Watermark.property.zIndex': 'Overlay Z-Index',
    'Watermark.property.fullPage': 'Cover Viewport',
    'Watermark.property.fullPage.description': 'Uses fixed positioning to cover the viewport when enabled; otherwise covers the container only',
    'Watermark.action.updateWatermark': 'Update Watermark',
    'Watermark.action.updateWatermark.description': 'Targets a watermark via componentId and overrides content/opacity/rotate (args) at runtime without mutating schema',
    'Watermark.action.contentPlaceholder': 'Keep current text when empty; supports ${} expressions',
    'Watermark.action.refreshWatermark': 'Refresh Watermark',
    'Watermark.action.refreshWatermark.description': 'Re-reads theme tokens and redraws the watermark tile',
  },
}
