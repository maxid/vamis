/** 对标演示新增菜单分组与隐藏/参数/bare 路由纯 JSON 组装（追加在原 pages 尾部，不挤占旧菜单索引）。 */

import { BENCHMARK_ICONS as ICON } from './benchmark-shared'
import { buildFormAdvancedPage, buildFormBasicPage, buildFormStepPage, buildFormValidationPage } from './benchmark-forms-pages'
import { buildCrudGeneralPage, buildListAdvancedPage, buildListCardsPage, buildTreeMasterPage } from './benchmark-list-pages'
import {
  buildAccessLabPage,
  buildDetailAdvancedPage,
  buildDetailBasicPage,
  buildMenuVisibilityPage,
  buildResultFlowPage,
  buildRestrictedDemoPage,
  buildSimpleDirectPage,
} from './benchmark-detail-access-pages'
import { buildCalendarPage, buildSystemDictPage, buildSystemRoleMenuPage } from './benchmark-system-pages'
import { buildBlocksLabPage } from './benchmark-blocks-page'
import { buildRegisterPage, buildRegisterResultPage } from './benchmark-auth-pages'

export function buildBenchmarkMenuGroups(role: 'admin' | 'viewer'): Array<Record<string, unknown>> {
  return [
    {
      label: 'ProDemo.nav.formScenes',
      icon: ICON.form,
      children: [
        { label: 'ProDemo.nav.formBasic', url: '/form-basic', icon: ICON.form, schema: buildFormBasicPage() },
        { label: 'ProDemo.nav.formStep', url: '/form-step', icon: ICON.step, schema: buildFormStepPage() },
        { label: 'ProDemo.nav.formAdvanced', url: '/form-advanced', icon: ICON.form, schema: buildFormAdvancedPage() },
        { label: 'ProDemo.nav.formValidation', url: '/form-validation', icon: ICON.form, schema: buildFormValidationPage() },
      ],
    },
    {
      label: 'ProDemo.nav.listScenes',
      icon: ICON.list,
      children: [
        { label: 'ProDemo.nav.listAdvanced', url: '/list-advanced', icon: ICON.table, schema: buildListAdvancedPage() },
        { label: 'ProDemo.nav.crudGeneral', url: '/crud-general', icon: ICON.table, schema: buildCrudGeneralPage() },
        { label: 'ProDemo.nav.listCards', url: '/list-cards', icon: ICON.cards, schema: buildListCardsPage() },
        { label: 'ProDemo.nav.treeMaster', url: '/tree-master', icon: ICON.tree, schema: buildTreeMasterPage() },
      ],
    },
    {
      label: 'ProDemo.nav.detailScenes',
      icon: ICON.detail,
      children: [
        { label: 'ProDemo.nav.detailBasic', url: '/detail-basic', icon: ICON.detail, schema: buildDetailBasicPage() },
        { label: 'ProDemo.nav.resultFlow', url: '/result-flow', icon: ICON.result, schema: buildResultFlowPage() },
      ],
    },
    {
      label: 'ProDemo.nav.systemScenes',
      icon: ICON.shield,
      children: [
        { label: 'ProDemo.nav.accessLab', url: '/access-lab', icon: ICON.access, schema: buildAccessLabPage() },
        { label: 'ProDemo.nav.menuVisibility', url: '/menu-visibility', icon: ICON.list, schema: buildMenuVisibilityPage() },
        { label: 'ProDemo.nav.restrictedDemo', url: '/restricted-demo', icon: ICON.shield, visible: true, schema: buildRestrictedDemoPage(role) },
        { label: 'ProDemo.nav.systemDict', url: '/system/dict', icon: ICON.dict, schema: buildSystemDictPage() },
        { label: 'ProDemo.nav.systemRoleMenu', url: '/system/role-menu', icon: ICON.role, schema: buildSystemRoleMenuPage(role) },
        {
          label: 'ProDemo.nav.visMatrixGroup',
          icon: ICON.tree,
          children: [
            { label: 'ProDemo.nav.visOpen', url: '/menu-vis-open', icon: ICON.detail, visible: true, schema: buildSimpleDirectPage('open') },
            { label: 'ProDemo.nav.visHidden', url: '/menu-vis-hidden', icon: ICON.detail, visible: false, schema: buildSimpleDirectPage('vis-hidden') },
          ],
        },
      ],
    },
    {
      label: 'ProDemo.nav.extScenes',
      icon: ICON.block,
      children: [
        { label: 'ProDemo.nav.blocksLab', url: '/blocks-lab', icon: ICON.block, schema: buildBlocksLabPage() },
        { label: 'ProDemo.nav.calendar', url: '/calendar', icon: ICON.calendar, schema: buildCalendarPage() },
      ],
    },
  ]
}

export function buildBenchmarkHiddenRoutes(): Array<Record<string, unknown>> {
  return [
    {
      label: 'ProDemo.detailAdvanced.title',
      url: '/detail-advanced/:orderNo',
      visible: false,
      schema: buildDetailAdvancedPage(),
    },
    {
      label: 'ProDemo.detailBasic.title',
      url: '/detail-param/:id',
      visible: true,
      schema: buildSimpleDirectPage('param'),
    },
    {
      label: 'ProDemo.menuVisibility.title',
      url: '/hidden-direct',
      visible: false,
      schema: buildSimpleDirectPage('hidden'),
    },
    {
      label: 'ProDemo.register.nav',
      url: '/register',
      visible: false,
      bare: true,
      schema: buildRegisterPage(),
    },
    {
      label: 'ProDemo.registerResult.title',
      url: '/register-result',
      visible: false,
      bare: true,
      schema: buildRegisterResultPage(),
    },
  ]
}
