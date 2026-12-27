export { ProCompileError } from './error'
export {
  createAdminApp, type AdminPage, type AdminAppConfig, type AdminRoute,
  type AdminAppearance, type AdminStyleConfig,
} from './layouts/admin'
export { compileLoginPage, type LoginPageConfig, type PresetLoginPanelConfig } from './layouts/login'
export type { PageLayoutConfig } from './layouts/page'
export {
  compileResourcePage,
  type ResourceActionPattern,
  type ResourceApproveBinding,
  type ResourceBinding,
  type ResourcePattern,
} from './patterns/resource-management'
export {
  createCredentialForm,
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
  type LoginBrandFeature,
  type LoginBrandPosition,
  type LoginBrandStyle,
  type LoginCardChrome,
  type LoginFieldChrome,
  type LoginFieldsChrome,
  type CredentialRememberOptions,
  type CredentialForgotOptions,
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
export {
  createExceptionPageTemplate,
  createProfilePageTemplate,
  createResultTemplate,
  createSocialSsoButtonFragment,
  type ExceptionKind,
  type ExceptionPageOptions,
  type PasswordChangeFieldNames,
  type PasswordChangeSectionOptions,
  type ProfileFieldInputType,
  type ProfileFieldSpec,
  type ProfilePageOptions,
  type ProfileSectionOptions,
  type ResultActionItem,
  type ResultPageKind,
  type ResultPageOptions,
  type SocialSsoButtonItem,
  type SocialSsoButtonListOptions,
} from './presets/profile-status'
export { PRO_CAPABILITY_MANIFEST, type ProCapabilityItem, type ProCapabilityStatus } from './capabilities'
export {
  proLocalePack,
  putDisplay,
  type ProDisplayText,
} from './locale'
