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
  const { createStyleUpgradeContracts } = await import('./style-upgrade-fixtures')
  return {
    ...actual,
    ...createStyleUpgradeContracts('B', actual.createComponentContractQuery),
  }
})

import { createStyleUpgradeRuntimeComponent, STYLE_UPGRADE_TYPE } from './style-upgrade-fixtures'
import { registerStyleContractUpgradeTests } from './style-contract-upgrade-suite'

registerRenderer({ type: STYLE_UPGRADE_TYPE, name: 'StyleUpgradeRuntimeB', component: createStyleUpgradeRuntimeComponent() })

registerStyleContractUpgradeTests('B')
