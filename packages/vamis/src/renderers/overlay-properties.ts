import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'

export type OverlayContractPrefix = 'Dialog' | 'Drawer'

type OverlayPropertyValueType = NonNullable<ComponentPropertyContract['valueType']>
type OverlayPropertyEdit = ComponentPropertyContract['edit']
type OverlayPropertyOptions = NonNullable<ComponentPropertyContract['options']>

interface OverlaySharedPropertySpec {
  name: string
  valueType: OverlayPropertyValueType
  edit: OverlayPropertyEdit
  zh: string
  en: string
}

/** Dialog / Drawer 共用的真实消费字段（标题、内容、尺寸通道、底部区、数据域、关闭定位名与区域类名）。 */
export const OVERLAY_SHARED_PROPERTY_SPECS: readonly OverlaySharedPropertySpec[] = [
  { name: 'title', valueType: 'schema', edit: 'custom', zh: '标题', en: 'Title' },
  { name: 'body', valueType: 'schema', edit: 'custom', zh: '内容', en: 'Content' },
  { name: 'width', valueType: 'string', edit: 'custom', zh: '宽度', en: 'Width' },
  { name: 'height', valueType: 'string', edit: 'custom', zh: '高度', en: 'Height' },
  { name: 'actions', valueType: 'array', edit: 'custom', zh: '底部操作区', en: 'Footer actions' },
  { name: 'data', valueType: 'object', edit: 'custom', zh: '数据域', en: 'Data scope' },
  { name: 'name', valueType: 'string', edit: 'auto', zh: '组件名称', en: 'Component name' },
  { name: 'headerClassName', valueType: 'string', edit: 'auto', zh: '头部类名', en: 'Header class name' },
  { name: 'bodyClassName', valueType: 'string', edit: 'auto', zh: '内容区类名', en: 'Body class name' },
  { name: 'footerClassName', valueType: 'string', edit: 'auto', zh: '底部类名', en: 'Footer class name' },
  { name: 'confirm', valueType: 'boolean', edit: 'auto', zh: '显示默认确认按钮', en: 'Show default confirm button' },
]

const SHARED_PROPERTY_BY_NAME = new Map(
  OVERLAY_SHARED_PROPERTY_SPECS.map((spec) => [spec.name, spec]),
)

export function overlayProperty(
  prefix: OverlayContractPrefix,
  name: string,
  valueType: OverlayPropertyValueType,
  edit: OverlayPropertyEdit,
  options?: OverlayPropertyOptions,
): ComponentPropertyContract {
  const shared = SHARED_PROPERTY_BY_NAME.get(name)
  return {
    name,
    labelKey: `${prefix}.property.${name}`,
    valueType: shared ? shared.valueType : valueType,
    edit: shared ? shared.edit : edit,
    ...(options ? { options } : {}),
  }
}

type OverlayStyleCapability = NonNullable<ComponentStyleContract['capabilities']>[number]

const ROOT_CAPABILITIES: readonly OverlayStyleCapability[] = [
  'font', 'background', 'border', 'radius', 'padding', 'margin', 'shadow',
]
const REGION_CAPABILITIES: readonly OverlayStyleCapability[] = [
  'font', 'background', 'border', 'radius', 'padding', 'margin',
]
const TITLE_CAPABILITIES: readonly OverlayStyleCapability[] = [
  'font', 'background', 'padding', 'margin',
]
const MASK_CAPABILITIES: readonly OverlayStyleCapability[] = ['background']

export interface OverlayStyleRegionSpec {
  key: string
  zh: string
  en: string
  capabilities: readonly OverlayStyleCapability[]
  /** 仅根区域承担 wrapperCustomStyle 的 root selector 字段，避免多区域重复生成 wrapperCustomStyle[root]。 */
  root?: boolean
}

/** Dialog 真实 themeCss / wrapperCustomStyle 挂载区域（对齐 Amis dialog*ClassName 六个主题键）。 */
export const DIALOG_STYLE_REGIONS: readonly OverlayStyleRegionSpec[] = [
  { key: 'dialogClassName', zh: '对话框容器', en: 'Dialog container', capabilities: ROOT_CAPABILITIES, root: true },
  { key: 'dialogMaskClassName', zh: '遮罩层', en: 'Dialog mask', capabilities: MASK_CAPABILITIES },
  { key: 'dialogHeaderClassName', zh: '头部区域', en: 'Dialog header', capabilities: REGION_CAPABILITIES },
  { key: 'dialogTitleClassName', zh: '标题', en: 'Dialog title', capabilities: TITLE_CAPABILITIES },
  { key: 'dialogBodyClassName', zh: '内容区域', en: 'Dialog body', capabilities: REGION_CAPABILITIES },
  { key: 'dialogFooterClassName', zh: '底部区域', en: 'Dialog footer', capabilities: REGION_CAPABILITIES },
]

/** Drawer 真实 themeCss / wrapperCustomStyle 挂载区域（对齐 Amis drawer*ClassName 六个主题键）。 */
export const DRAWER_STYLE_REGIONS: readonly OverlayStyleRegionSpec[] = [
  { key: 'drawerClassName', zh: '抽屉容器', en: 'Drawer container', capabilities: ROOT_CAPABILITIES, root: true },
  { key: 'drawerMaskClassName', zh: '遮罩层', en: 'Drawer mask', capabilities: MASK_CAPABILITIES },
  { key: 'drawerHeaderClassName', zh: '头部区域', en: 'Drawer header', capabilities: REGION_CAPABILITIES },
  { key: 'drawerTitleClassName', zh: '标题', en: 'Drawer title', capabilities: TITLE_CAPABILITIES },
  { key: 'drawerBodyClassName', zh: '内容区域', en: 'Drawer body', capabilities: REGION_CAPABILITIES },
  { key: 'drawerFooterClassName', zh: '底部区域', en: 'Drawer footer', capabilities: REGION_CAPABILITIES },
]

export function createOverlayStyles(
  prefix: OverlayContractPrefix,
  regions: readonly OverlayStyleRegionSpec[],
): readonly ComponentStyleContract[] {
  return regions.map((region) => ({
    className: region.key,
    labelKey: `${prefix}.style.${region.key}`,
    states: ['default'],
    capabilities: [...region.capabilities],
    ...(region.root
      ? {
          selectors: [
            { labelKey: `${prefix}.style.selector.root`, selector: 'root', isRoot: true },
          ],
        }
      : {}),
  }))
}

export interface OverlayOwnLocaleEntries {
  zh: Record<string, string>
  en: Record<string, string>
}

/** 合并共享属性词条与单元自有词条，保证 zh-CN / en-US 键顺序与集合一致。 */
export function createOverlayLocale(
  prefix: OverlayContractPrefix,
  own: OverlayOwnLocaleEntries,
): Record<string, LocaleConfig> {
  const zh: Record<string, string> = {}
  const en: Record<string, string> = {}
  for (const spec of OVERLAY_SHARED_PROPERTY_SPECS) {
    zh[`${prefix}.property.${spec.name}`] = spec.zh
    en[`${prefix}.property.${spec.name}`] = spec.en
  }
  return {
    'zh-CN': { ...zh, ...own.zh },
    'en-US': { ...en, ...own.en },
  }
}

export function overlayStyleLocaleEntries(
  prefix: OverlayContractPrefix,
  regions: readonly OverlayStyleRegionSpec[],
): OverlayOwnLocaleEntries {
  const zh: Record<string, string> = {}
  const en: Record<string, string> = {}
  for (const region of regions) {
    zh[`${prefix}.style.${region.key}`] = region.zh
    en[`${prefix}.style.${region.key}`] = region.en
    if (region.root) {
      zh[`${prefix}.style.selector.root`] = '根元素'
      en[`${prefix}.style.selector.root`] = 'Root element'
    }
  }
  return { zh, en }
}
