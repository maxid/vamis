import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  ProCompileError,
  compileResourceCrud,
  compileResourcePage,
  validateProBindings,
  type ProCrudSpec,
  type ResourceBinding,
  type ResourcePattern,
} from '../src'
import { compilePageLayout } from '../src/layouts/page'
import { compileResourceConfig } from '../src/patterns/resource-management'
import { compileProResourceNode } from '../src/renderers/compile'

type Rec = Record<string, unknown>

function catchPro(fn: () => unknown): ProCompileError {
  try {
    fn()
  } catch (err) {
    expect(err).toBeInstanceOf(ProCompileError)
    return err as ProCompileError
  }
  throw new Error('expected ProCompileError')
}

function baseSpec(extra: Rec = {}): ProCrudSpec {
  return {
    resource: 'Asset',
    name: 'AssetCrud',
    syncLocation: false,
    fields: [
      { name: 'code', label: '编码', type: 'input-text', filterable: false },
      { name: 'title', label: '名称', type: 'input-text', required: true, filterable: true },
    ],
    detail: true,
    versionField: 'version',
    actions: {
      list: { url: '/api/assets', method: 'get' },
      create: { url: '/api/assets', method: 'post' },
      update: { url: '/api/assets/${id}', method: 'post' },
    },
    ...extra,
  } as ProCrudSpec
}

function operationButtons(crud: SchemaObject): SchemaObject[] {
  const col = (crud.columns as SchemaObject[]).find((c) => c.type === 'operation')!
  return col.buttons as SchemaObject[]
}

function detailButton(crud: SchemaObject): SchemaObject {
  return operationButtons(crud)[0]!
}

function updateButton(crud: SchemaObject): SchemaObject {
  return operationButtons(crud).find((b) => b.label === 'Pro.resource.edit')!
}

function createButton(crud: SchemaObject): SchemaObject {
  return (crud.headerToolbar as SchemaObject[]).find((b) => typeof b === 'object' && b.label === 'Pro.resource.create')!
}

describe('compileResourceCrud 详情/编辑弹框与抽屉配置', () => {
  it('默认 presentation 缺省为 dialog：详情、新建、编辑均为 dialog', () => {
    const out = compileResourceCrud(baseSpec())
    expect(detailButton(out).actionType).toBe('dialog')
    expect(createButton(out).actionType).toBe('dialog')
    expect(updateButton(out).actionType).toBe('dialog')
  })

  it('顶层 presentation=drawer 同时驱动详情/新建/编辑抽屉，抽屉内字段回填 pin、白名单与关闭刷新链完整', () => {
    const out = compileResourceCrud(baseSpec({ presentation: 'drawer' }))
    const dBtn = detailButton(out)
    expect(dBtn.actionType).toBe('drawer')
    expect(dBtn.dialog).toBeUndefined()
    expect((dBtn.drawer as Rec).title).toBe('Pro.resource.detail')
    expect(((dBtn.drawer as Rec).body as Rec).type).toBe('property')
    expect(((dBtn.drawer as Rec).body as Rec).column).toBe(2)
    expect((dBtn.data as Rec).title).toBe('${title}')

    const uBtn = updateButton(out)
    expect(uBtn.actionType).toBe('drawer')
    expect(uBtn.dialog).toBeUndefined()
    const uDrawer = uBtn.drawer as Rec
    const uForm = uDrawer.body as Rec
    const succ = ((uForm.onEvent as Rec).submitSucc as Rec).actions as SchemaObject[]
    expect(succ).toEqual([
      { actionType: 'reload', target: 'AssetCrud' },
      { actionType: 'closeDrawer' },
    ])
    expect((uDrawer.actions as SchemaObject[])[1]).toMatchObject({ actionType: 'submit', target: uForm.name })
    expect(uForm.data).toMatchObject({ id: '${id}' })
    expect(uForm.api).toMatchObject({ method: 'post', url: '/api/assets/${id}', dataType: 'json' })

    expect(createButton(out).actionType).toBe('drawer')
    expect(validateProBindings(out)).toEqual([])
    const roundTrip = JSON.parse(JSON.stringify(out))
    expect(roundTrip).toEqual(out)
  })

  it('详情与编辑可分别用 dialog/drawer 覆盖顶层默认（含 detail 布尔 true 继承与 actions.detail 优先级）', () => {
    const mixed = compileResourceCrud(baseSpec({
      presentation: 'drawer',
      detail: { enabled: true, presentation: 'dialog' },
      actions: {
        list: { url: '/api/assets' },
        create: { url: '/api/assets', method: 'post' },
        update: { url: '/api/assets/${id}', method: 'post' },
      },
    }))
    expect(detailButton(mixed).actionType).toBe('dialog')
    expect(updateButton(mixed).actionType).toBe('drawer')
    expect(createButton(mixed).actionType).toBe('drawer')

    const reverse = compileResourceCrud(baseSpec({
      presentation: 'dialog',
      detail: { presentation: 'dialog' },
      actions: {
        list: { url: '/api/assets' },
        create: { url: '/api/assets', method: 'post' },
        detail: { presentation: 'drawer' },
        update: { url: '/api/assets/${id}', presentation: 'drawer' },
      },
    }))
    expect(detailButton(reverse).actionType).toBe('drawer')
    expect(updateButton(reverse).actionType).toBe('drawer')
    expect(createButton(reverse).actionType).toBe('dialog')

    const inheritDetailObj = compileResourceCrud(baseSpec({ presentation: 'drawer', detail: { label: '查看' } }))
    expect(detailButton(inheritDetailObj)).toMatchObject({ actionType: 'drawer', label: '查看' })
  })

  it('actions.read 绑定远端详情接口时 presentation 覆盖并编译为 service + property 详情体', () => {
    const out = compileResourceCrud(baseSpec({
      presentation: 'drawer',
      actions: {
        list: { url: '/api/assets' },
        read: { url: '/api/assets/${id}', presentation: 'dialog', label: '远端详情' },
      },
    }))
    const dBtn = detailButton(out)
    expect(dBtn.actionType).toBe('dialog')
    expect(dBtn.label).toBe('远端详情')
    const service = (dBtn.dialog as Rec).body as Rec
    expect(service.type).toBe('service')
    expect(service.api).toMatchObject({ url: '/api/assets/${id}', method: 'get' })
    expect((service.body as Rec).type).toBe('property')
  })

  it('详情相关非法 presentation / enabled / label 精确报错，不静默回退', () => {
    const cases: Array<[string, Rec, string]> = [
      ['top-presentation', { presentation: 'modal' }, 'presentation'],
      ['detail-presentation-page', { detail: { presentation: 'page' } }, 'detail.presentation'],
      ['detail-presentation-empty', { detail: { presentation: '' } }, 'detail.presentation'],
      ['detail-enabled-type', { detail: { enabled: 'yes' } }, 'detail.enabled'],
      ['detail-label-empty', { detail: { label: '  ' } }, 'detail.label'],
      ['actions-detail-presentation', { actions: { list: { url: '/a' }, detail: { presentation: 'inline' } } }, 'actions.detail.presentation'],
      ['actions-detail-enabled', { actions: { list: { url: '/a' }, detail: { enabled: 1 } } }, 'actions.detail.enabled'],
      ['read-presentation', { actions: { list: { url: '/a' }, read: { url: '/r', presentation: 'drawer_x' } } }, 'actions.read.presentation'],
      ['read-label', { actions: { list: { url: '/a' }, read: { url: '/r', label: '' } } }, 'actions.read.label'],
    ]
    for (const [name, patch, path] of cases) {
      const actions = (patch.actions as Rec | undefined) || (baseSpec().actions as unknown as Rec)
      const err = catchPro(() => compileResourceCrud(baseSpec({ ...patch, actions })))
      expect(err.code, name).toBe('INVALID_RESOURCE_SPEC')
      expect(err.path, name).toBe(path)
    }

    const inline = catchPro(() => compileResourceCrud(baseSpec({
      actions: { list: { url: '/a' }, update: { url: '/u', presentation: 'inline' } },
    })))
    expect(inline.code).toBe('UNSUPPORTED_PATTERN')
    expect(inline.path).toBe('actions.update.presentation')
  })

  it('pro-resource 节点 crudSpec 与 mode:resource 编译入口同样支持 dialog/drawer 配置', () => {
    const viaCrudSpec = compileProResourceNode({
      type: 'pro-resource',
      crudSpec: baseSpec({ presentation: 'drawer' }) as unknown as Rec,
    })
    expect(detailButton(viaCrudSpec).actionType).toBe('drawer')
    expect(updateButton(viaCrudSpec).actionType).toBe('drawer')

    const viaModeResource = compileProResourceNode({
      type: 'pro-resource',
      mode: 'resource',
      resource: 'Device',
      title: '设备',
      fields: { code: '编码', status: '状态' },
      list: { columns: ['code', 'status'], url: '/api/devices' },
      detail: { presentation: 'dialog' },
    })
    const crud = viaModeResource.body as SchemaObject
    const dBtn = operationButtons(crud)[0]!
    expect(dBtn.actionType).toBe('dialog')
    expect(dBtn.drawer).toBeUndefined()
    expect((dBtn.dialog as Rec).title).toBeTruthy()
    expect(((dBtn.dialog as Rec).body as Rec).type).toBe('property')
  })
})

describe('resource-management 详情支持 dialog / drawer 双承载', () => {
  const pattern: ResourcePattern = {
    pattern: 'resource-management',
    version: 1,
    resource: 'Order',
    list: { columns: ['orderNo', 'status'], filters: ['orderNo'] },
    detail: { presentation: 'drawer', source: 'currentRow' },
  }
  const binding: ResourceBinding = {
    resource: 'Order',
    title: '订单',
    fields: { orderNo: '订单号', status: '状态' },
    labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询' },
    operations: { list: { method: 'get', url: '/api/orders' } },
  }

  it('detail.presentation=dialog 生成弹框详情且不含 drawer 键；close 动作同时适配两种浮层', () => {
    const out = compileResourcePage({ ...pattern, detail: { presentation: 'dialog', source: 'currentRow' } }, binding)
    const crud = out.body as SchemaObject
    const buttons = operationButtons(crud)
    expect(buttons).toHaveLength(1)
    const btn = buttons[0]!
    expect(btn.actionType).toBe('dialog')
    expect(btn.drawer).toBeUndefined()
    const dialog = btn.dialog as SchemaObject
    expect(dialog.title).toBe('详情')
    expect((dialog.body as Rec).type).toBe('property')
    expect((dialog.actions as SchemaObject[])[0]).toMatchObject({ actionType: 'close', label: '关闭' })
  })

  it('detail.presentation 省略时默认 drawer，显式 drawer 与旧行为一致', () => {
    const omitted = compileResourcePage({ ...pattern, detail: {} }, binding)
    const explicit = compileResourcePage(pattern, binding)
    expect(JSON.stringify(omitted)).toBe(JSON.stringify(explicit))
    expect(operationButtons(omitted.body as SchemaObject)[0]!.actionType).toBe('drawer')
  })

  it('非法 presentation / source / 多余键仍按白名单拒绝，错误路径准确', () => {
    expect(() => compileResourcePage({ ...pattern, detail: { presentation: 'popover' as never } }, binding))
      .toThrow(/UNSUPPORTED_PATTERN: detail\.presentation/)
    expect(() => compileResourcePage({ ...pattern, detail: { presentation: 'dialog', source: 'remote' as never } }, binding))
      .toThrow(/UNSUPPORTED_PATTERN: detail$/)
    expect(() => compileResourcePage({ ...pattern, detail: { presentation: 'dialog', api: '/other' } as never }, binding))
      .toThrow(/UNSUPPORTED_PATTERN: detail\.api/)
  })

  it('compileResourceConfig / compilePageLayout 与 compileResourcePage 同源一致', () => {
    const cfg = {
      mode: 'resource' as const,
      resource: 'Order',
      title: '订单',
      fields: { orderNo: '订单号', status: '状态' },
      list: { columns: ['orderNo', 'status'], filters: ['orderNo'], url: '/api/orders' },
      detail: { presentation: 'dialog' as const },
      labels: binding.labels,
    }
    const direct = compileResourceConfig(cfg)
    expect(JSON.stringify(direct)).toBe(JSON.stringify(compilePageLayout(cfg)))
    const btn = operationButtons(direct.body as SchemaObject)[0]!
    expect(btn.actionType).toBe('dialog')
  })
})
