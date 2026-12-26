// @vitest-environment happy-dom
import { vi } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  mountCodeEditor: vi.fn(),
  mountFormEditor: vi.fn(),
  mountDiffEditor: vi.fn(),
}))

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  const { createActionPropertyUpgradeContracts } = await import('./action-property-upgrade-contract-fixtures')
  return {
    ...actual,
    ...createActionPropertyUpgradeContracts('A', actual.createComponentContractQuery),
  }
})

import {
  ACTION_PROPERTY_UPGRADE_TYPE,
  createActionPropertyUpgradeRuntimeComponent,
} from './action-property-upgrade-fixtures'
import { registerActionPropertyUpgradeTests } from './action-property-upgrade-suite'

registerRenderer({
  type: ACTION_PROPERTY_UPGRADE_TYPE,
  name: 'ActionPropertyUpgradeRuntimeA',
  component: createActionPropertyUpgradeRuntimeComponent(),
})

registerActionPropertyUpgradeTests('A')
