export { ProCompileError } from './error'
export { createAdminApp, type AdminPage } from './layouts/admin'
export {
  compileResourcePage,
  type ResourceActionPattern,
  type ResourceApproveBinding,
  type ResourceBinding,
  type ResourcePattern,
} from './patterns/resource-management'
export {
  createCredentialSmsPanelTemplate,
  createLoginShellTemplate,
  type CredentialSmsAgreementOptions,
  type CredentialSmsFieldMapping,
  type CredentialSmsFormFieldNames,
  type CredentialSmsLabels,
  type CredentialSmsMode,
  type CredentialSmsPanelOptions,
  type CredentialSmsUrls,
  type LoginShellOptions,
  type LoginShellVariant,
} from './presets/auth-login'
export {
  createMultiStepPanelTemplate,
  createPasswordChangeLogoutSequence,
  createStepTransitionAction,
  type MultiStepPanelItem,
  type MultiStepPanelOptions,
  type PasswordChangeLogoutOptions,
  type StepTransitionOptions,
} from './presets/auth-multistep'
