import type { LocaleConfig } from '@maxid-open/vamis-core'
import { getRuntimeComponentContract, getRuntimeComponentContractLocales } from '@maxid-open/vamis-core/contract-registry'
import { ACTION_CONTRACT } from './renderers/Action.meta'
import { ACTION_EVENT_LOCALES } from './renderers/Action.locale'
import { DIVIDER_CONTRACT } from './renderers/Divider.meta'
import { DIVIDER_EVENT_LOCALES } from './renderers/Divider.locale'
import { INPUT_TEXT_CONTRACT } from './renderers/InputText.meta'
import { INPUT_TEXT_EVENT_LOCALES, INPUT_TEXT_CONTRACT_LOCALES } from './renderers/InputText.locale'
import { FORM_ITEM_CONTRACT } from './renderers/FormItem.meta'
import { FORM_ITEM_LOCALES } from './renderers/FormItem.locale'
import { OPTIONS_CONTRACT } from './renderers/Options.meta'
import { OPTIONS_LOCALES } from './renderers/Options.locale'
import { CONTROL_CONTRACT } from './renderers/Control.meta'
import { CONTROL_LOCALES } from './renderers/Control.locale'
import { CONTAINER_CONTRACT } from './renderers/Container.meta'
import { CONTAINER_LOCALES } from './renderers/Container.locale'
import { FLEX_CONTRACT } from './renderers/Flex.meta'
import { FLEX_LOCALES } from './renderers/Flex.locale'
import { GRID_CONTRACT } from './renderers/Grid.meta'
import { GRID_LOCALES } from './renderers/Grid.locale'
import { GRID_2D_CONTRACT } from './renderers/layout/Grid2D.meta'
import { GRID_2D_LOCALES } from './renderers/layout/Grid2D.locale'
import { HBOX_CONTRACT } from './renderers/layout/HBox.meta'
import { HBOX_LOCALES } from './renderers/layout/HBox.locale'
import { WRAPPER_CONTRACT } from './renderers/Wrapper.meta'
import { WRAPPER_LOCALES } from './renderers/Wrapper.locale'
import { SWITCH_CONTAINER_CONTRACT } from './renderers/layout/SwitchContainer.meta'
import { SWITCH_CONTAINER_LOCALES } from './renderers/layout/SwitchContainer.locale'
import { PANEL_CONTRACT } from './renderers/Panel.meta'
import { PANEL_LOCALES } from './renderers/Panel.locale'
import { PAGINATION_WRAPPER_CONTRACT } from './renderers/layout/PaginationWrapper.meta'
import { PAGINATION_WRAPPER_LOCALES } from './renderers/layout/PaginationWrapper.locale'
import { PAGINATION_CONTRACT } from './renderers/Pagination.meta'
import { PAGINATION_LOCALES } from './renderers/Pagination.locale'
import { COLLAPSE_CONTRACT } from './renderers/Collapse.meta'
import { COLLAPSE_LOCALES } from './renderers/Collapse.locale'
import { COLLAPSE_GROUP_CONTRACT } from './renderers/CollapseGroup.meta'
import { COLLAPSE_GROUP_LOCALES } from './renderers/CollapseGroup.locale'
import { PORTLET_CONTRACT } from './renderers/layout/Portlet.meta'
import { PORTLET_LOCALES } from './renderers/layout/Portlet.locale'
import { TABS_CONTRACT } from './renderers/Tabs.meta'
import { TABS_LOCALES } from './renderers/Tabs.locale'
import { BUTTON_GROUP_CONTRACT } from './renderers/ButtonGroup.meta'
import { BUTTON_GROUP_LOCALES } from './renderers/ButtonGroup.locale'
import { BUTTON_TOOLBAR_CONTRACT } from './renderers/ButtonToolbar.meta'
import { BUTTON_TOOLBAR_LOCALES } from './renderers/ButtonToolbar.locale'
import { BREADCRUMB_CONTRACT } from './renderers/Breadcrumb.meta'
import { BREADCRUMB_LOCALES } from './renderers/Breadcrumb.locale'
import { ANCHOR_NAV_CONTRACT } from './renderers/layout/AnchorNav.meta'
import { ANCHOR_NAV_LOCALES } from './renderers/layout/AnchorNav.locale'
import { TOOLTIP_WRAPPER_CONTRACT } from './renderers/layout/TooltipWrapper.meta'
import { TOOLTIP_WRAPPER_LOCALES } from './renderers/layout/TooltipWrapper.locale'
import { POP_OVER_CONTRACT } from './renderers/PopOver.meta'
import { POP_OVER_LOCALES } from './renderers/PopOver.locale'
import { CUSTOM_CONTRACT } from './renderers/rest/Custom.meta'
import { CUSTOM_LOCALES } from './renderers/rest/Custom.locale'
import { DROPDOWN_BUTTON_CONTRACT } from './renderers/rest/DropdownButton.meta'
import { DROPDOWN_BUTTON_LOCALES } from './renderers/rest/DropdownButton.locale'
import { NAV_CONTRACT } from './renderers/Nav.meta'
import { GROUP_CONTRACT } from './renderers/Group.meta'
import { GROUP_LOCALES } from './renderers/Group.locale'
import { FIELD_SET_CONTRACT } from './renderers/FieldSet.meta'
import { FIELD_SET_LOCALES } from './renderers/FieldSet.locale'
import { FORM_CONTRACT } from './renderers/Form.meta'
import { FORM_LOCALES } from './renderers/Form.locale'
import { HIDDEN_CONTRACT } from './renderers/form/Hidden.meta'
import { HIDDEN_LOCALES } from './renderers/form/Hidden.locale'
import { UUID_CONTRACT } from './renderers/form/Uuid.meta'
import { UUID_LOCALES } from './renderers/form/Uuid.locale'
import { INPUT_COLOR_CONTRACT } from './renderers/form/InputColor.meta'
import { INPUT_COLOR_LOCALES } from './renderers/form/InputColor.locale'
import { RADIO_CONTRACT } from './renderers/form/Radio.meta'
import { RADIO_LOCALES } from './renderers/form/Radio.locale'
import { STATIC_CONTRACT } from './renderers/form/Static.meta'
import { STATIC_LOCALES } from './renderers/form/Static.locale'
import { CHECKBOX_CONTRACT } from './renderers/form/Checkbox.meta'
import { CHECKBOX_LOCALES } from './renderers/form/Checkbox.locale'
import { SWITCH_CONTRACT } from './renderers/form/Switch.meta'
import { SWITCH_LOCALES } from './renderers/form/Switch.locale'
import { TEXTAREA_CONTRACT } from './renderers/form/Textarea.meta'
import { TEXTAREA_LOCALES } from './renderers/form/Textarea.locale'
import { INPUT_NUMBER_CONTRACT } from './renderers/form/InputNumber.meta'
import { INPUT_NUMBER_LOCALES } from './renderers/form/InputNumber.locale'
import { FORMULA_CONTRACT } from './renderers/form/Formula.meta'
import { FORMULA_LOCALES } from './renderers/form/Formula.locale'
import { INPUT_FORMULA_CONTRACT } from './renderers/form/InputFormula.meta'
import { INPUT_FORMULA_LOCALES } from './renderers/form/InputFormula.locale'
import { INPUT_SUB_FORM_CONTRACT } from './renderers/form/InputSubForm.meta'
import { INPUT_SUB_FORM_LOCALES } from './renderers/form/InputSubForm.locale'
import { INPUT_SIGNATURE_CONTRACT } from './renderers/form/InputSignature.meta'
import { INPUT_SIGNATURE_LOCALES } from './renderers/form/InputSignature.locale'
import { INPUT_VERIFICATION_CODE_CONTRACT } from './renderers/form/InputVerificationCode.meta'
import { INPUT_VERIFICATION_CODE_LOCALES } from './renderers/form/InputVerificationCode.locale'
import { INPUT_RANGE_CONTRACT } from './renderers/form/InputRange.meta'
import { INPUT_RANGE_LOCALES } from './renderers/form/InputRange.locale'
import { INPUT_RATING_CONTRACT } from './renderers/form/InputRating.meta'
import { INPUT_RATING_LOCALES } from './renderers/form/InputRating.locale'
import { INPUT_REPEAT_CONTRACT } from './renderers/form/InputRepeat.meta'
import { INPUT_REPEAT_LOCALES } from './renderers/form/InputRepeat.locale'
import { INPUT_GROUP_CONTRACT } from './renderers/form/InputGroup.meta'
import { INPUT_GROUP_LOCALES } from './renderers/form/InputGroup.locale'
import { INPUT_ARRAY_CONTRACT } from './renderers/form/InputArray.meta'
import { INPUT_ARRAY_LOCALES } from './renderers/form/InputArray.locale'
import { SELECT_CONTRACT } from './renderers/form/Select.meta'
import { SELECT_LOCALES } from './renderers/form/Select.locale'
import { CHECKBOXES_CONTRACT } from './renderers/form/Checkboxes.meta'
import { CHECKBOXES_LOCALES } from './renderers/form/Checkboxes.locale'
import { RADIOS_CONTRACT } from './renderers/form/Radios.meta'
import { RADIOS_LOCALES } from './renderers/form/Radios.locale'
import { BUTTON_GROUP_SELECT_CONTRACT } from './renderers/form/ButtonGroupSelect.meta'
import { BUTTON_GROUP_SELECT_LOCALES } from './renderers/form/ButtonGroupSelect.locale'
import { LIST_SELECT_CONTRACT } from './renderers/form/ListSelect.meta'
import { LIST_SELECT_LOCALES } from './renderers/form/ListSelect.locale'
import { CHART_RADIOS_CONTRACT } from './renderers/form/ChartRadios.meta'
import { CHART_RADIOS_LOCALES } from './renderers/form/ChartRadios.locale'
import { INPUT_TAG_CONTRACT } from './renderers/form/InputTag.meta'
import { INPUT_TAG_LOCALES } from './renderers/form/InputTag.locale'
import { MATRIX_CHECKBOXES_CONTRACT } from './renderers/form/MatrixCheckboxes.meta'
import { MATRIX_CHECKBOXES_LOCALES } from './renderers/form/MatrixCheckboxes.locale'
import { PICKER_CONTRACT } from './renderers/form/Picker.meta'
import { PICKER_LOCALES } from './renderers/form/Picker.locale'
import { INPUT_CITY_CONTRACT } from './renderers/form/InputCity.meta'
import { INPUT_CITY_LOCALES } from './renderers/form/InputCity.locale'
import { INPUT_TREE_CONTRACT } from './renderers/form/InputTree.meta'
import { INPUT_TREE_LOCALES } from './renderers/form/InputTree.locale'
import { TREE_SELECT_CONTRACT } from './renderers/form/TreeSelect.meta'
import { TREE_SELECT_LOCALES } from './renderers/form/TreeSelect.locale'
import { NESTED_SELECT_CONTRACT } from './renderers/form/NestedSelect.meta'
import { NESTED_SELECT_LOCALES } from './renderers/form/NestedSelect.locale'
import { CHAINED_SELECT_CONTRACT } from './renderers/form/ChainedSelect.meta'
import { CHAINED_SELECT_LOCALES } from './renderers/form/ChainedSelect.locale'
import { LOCATION_PICKER_CONTRACT } from './renderers/form/LocationPicker.meta'
import { LOCATION_PICKER_LOCALES } from './renderers/form/LocationPicker.locale'
import { TRANSFER_CONTRACT } from './renderers/form/Transfer.meta'
import { TRANSFER_LOCALES } from './renderers/form/Transfer.locale'
import { TRANSFER_PICKER_CONTRACT } from './renderers/form/TransferPicker.meta'
import { TRANSFER_PICKER_LOCALES } from './renderers/form/TransferPicker.locale'
import { TABS_TRANSFER_CONTRACT } from './renderers/form/TabsTransfer.meta'
import { TABS_TRANSFER_LOCALES } from './renderers/form/TabsTransfer.locale'
import { TABS_TRANSFER_PICKER_CONTRACT } from './renderers/form/TabsTransferPicker.meta'
import { TABS_TRANSFER_PICKER_LOCALES } from './renderers/form/TabsTransferPicker.locale'
import { INPUT_DATE_CONTRACT } from './renderers/form/InputDate.meta'
import { INPUT_DATE_LOCALES } from './renderers/form/InputDate.locale'
import { INPUT_MONTH_CONTRACT } from './renderers/form/InputMonth.meta'
import { INPUT_MONTH_LOCALES } from './renderers/form/InputMonth.locale'
import { INPUT_QUARTER_CONTRACT } from './renderers/form/InputQuarter.meta'
import { INPUT_QUARTER_LOCALES } from './renderers/form/InputQuarter.locale'
import { INPUT_YEAR_CONTRACT } from './renderers/form/InputYear.meta'
import { INPUT_YEAR_LOCALES } from './renderers/form/InputYear.locale'
import { INPUT_DATE_RANGE_CONTRACT } from './renderers/form/InputDateRange.meta'
import { INPUT_DATE_RANGE_LOCALES } from './renderers/form/InputDateRange.locale'
import { INPUT_MONTH_RANGE_CONTRACT } from './renderers/form/InputMonthRange.meta'
import { INPUT_MONTH_RANGE_LOCALES } from './renderers/form/InputMonthRange.locale'
import { INPUT_QUARTER_RANGE_CONTRACT } from './renderers/form/InputQuarterRange.meta'
import { INPUT_QUARTER_RANGE_LOCALES } from './renderers/form/InputQuarterRange.locale'
import { INPUT_TIME_RANGE_CONTRACT } from './renderers/form/InputTimeRange.meta'
import { INPUT_TIME_RANGE_LOCALES } from './renderers/form/InputTimeRange.locale'
import { INPUT_YEAR_RANGE_CONTRACT } from './renderers/form/InputYearRange.meta'
import { INPUT_YEAR_RANGE_LOCALES } from './renderers/form/InputYearRange.locale'
import { TPL_CONTRACT } from './renderers/Tpl.meta'
import { TPL_LOCALES } from './renderers/Tpl.locale'
import { CODE_CONTRACT } from './renderers/display/Code.meta'
import { CODE_LOCALES } from './renderers/display/Code.locale'
import { JSON_CONTRACT } from './renderers/display/Json.meta'
import { JSON_LOCALES } from './renderers/display/Json.locale'
import { MARKDOWN_CONTRACT } from './renderers/display/Markdown.meta'
import { MARKDOWN_LOCALES } from './renderers/display/Markdown.locale'
import { LINK_CONTRACT } from './renderers/Link.meta'
import { LINK_LOCALES } from './renderers/Link.locale'
import { MAPPING_CONTRACT } from './renderers/Mapping.meta'
import { MAPPING_LOCALES } from './renderers/Mapping.locale'
import { REMARK_CONTRACT } from './renderers/rest/Remark.meta'
import { REMARK_LOCALES } from './renderers/rest/Remark.locale'
import { SEARCH_BOX_CONTRACT } from './renderers/SearchBox.meta'
import { SEARCH_BOX_LOCALES } from './renderers/SearchBox.locale'
import { DATE_DISPLAY_CONTRACT } from './renderers/rest/DateDisplay.meta'
import { DATE_DISPLAY_LOCALES } from './renderers/rest/DateDisplay.locale'
import { DATETIME_DISPLAY_CONTRACT } from './renderers/rest/DatetimeDisplay.meta'
import { DATETIME_DISPLAY_LOCALES } from './renderers/rest/DatetimeDisplay.locale'
import { TIME_DISPLAY_CONTRACT } from './renderers/rest/TimeDisplay.meta'
import { TIME_DISPLAY_LOCALES } from './renderers/rest/TimeDisplay.locale'
import { MONTH_DISPLAY_CONTRACT } from './renderers/rest/MonthDisplay.meta'
import { MONTH_DISPLAY_LOCALES } from './renderers/rest/MonthDisplay.locale'
import { COLOR_CONTRACT } from './renderers/rest/Color.meta'
import { COLOR_LOCALES } from './renderers/rest/Color.locale'
import { NUMBER_CONTRACT } from './renderers/rest/Number.meta'
import { NUMBER_LOCALES } from './renderers/rest/Number.locale'
import { ICON_CONTRACT } from './renderers/Icon.meta'
import { ICON_LOCALES } from './renderers/Icon.locale'
import { PROGRESS_CONTRACT } from './renderers/Progress.meta'
import { PROGRESS_LOCALES } from './renderers/Progress.locale'
import { QRCODE_CONTRACT } from './renderers/display/QRCode.meta'
import { QRCODE_LOCALES } from './renderers/display/QRCode.locale'
import { BARCODE_CONTRACT } from './renderers/display/BarCode.meta'
import { BARCODE_LOCALES } from './renderers/display/BarCode.locale'
import { STATUS_CONTRACT } from './renderers/Status.meta'
import { STATUS_LOCALES } from './renderers/Status.locale'
import { TAG_CONTRACT } from './renderers/rest/Tag.meta'
import { TAG_LOCALES } from './renderers/rest/Tag.locale'
import { CALENDAR_CONTRACT } from './renderers/display/Calendar.meta'
import { CALENDAR_LOCALES } from './renderers/display/Calendar.locale'
import { CHART_CONTRACT } from './renderers/Chart.meta'
import { CHART_LOCALES } from './renderers/Chart.locale'
import { STEPS_CONTRACT } from './renderers/Steps.meta'
import { STEPS_LOCALES } from './renderers/Steps.locale'
import { PROPERTY_CONTRACT } from './renderers/rest/Property.meta'
import { PROPERTY_LOCALES } from './renderers/rest/Property.locale'
import { SPARKLINE_CONTRACT } from './renderers/display/Sparkline.meta'
import { SPARKLINE_LOCALES } from './renderers/display/Sparkline.locale'
import { TIMELINE_CONTRACT } from './renderers/layout/Timeline.meta'
import { TIMELINE_LOCALES } from './renderers/layout/Timeline.locale'
import { SHAPE_CONTRACT } from './renderers/rest/Shape.meta'
import { SHAPE_LOCALES } from './renderers/rest/Shape.locale'
import { SLIDER_CONTRACT } from './renderers/display/Slider.meta'
import { SLIDER_LOCALES } from './renderers/display/Slider.locale'
import { CARD_CONTRACT } from './renderers/Card.meta'
import { CARD_LOCALES } from './renderers/Card.locale'
import { CARDS_CONTRACT } from './renderers/Cards.meta'
import { CARDS_LOCALES } from './renderers/Cards.locale'
import { CAROUSEL_CONTRACT } from './renderers/display/Carousel.meta'
import { CAROUSEL_LOCALES } from './renderers/display/Carousel.locale'
import { EACH_CONTRACT } from './renderers/Each.meta'
import { EACH_LOCALES } from './renderers/Each.locale'
import { GRID_NAV_CONTRACT } from './renderers/layout/GridNav.meta'
import { GRID_NAV_LOCALES } from './renderers/layout/GridNav.locale'
import { LIST_CONTRACT } from './renderers/List.meta'
import { LIST_LOCALES } from './renderers/List.locale'
import { IFRAME_CONTRACT } from './renderers/display/IFrame.meta'
import { IFRAME_LOCALES } from './renderers/display/IFrame.locale'
import { IMAGE_CONTRACT } from './renderers/Image.meta'
import { IMAGE_LOCALES } from './renderers/Image.locale'
import { IMAGES_CONTRACT } from './renderers/Images.meta'
import { IMAGES_LOCALES } from './renderers/Images.locale'
import { LOG_CONTRACT } from './renderers/rest/Log.meta'
import { LOG_LOCALES } from './renderers/rest/Log.locale'
import { OFFICE_VIEWER_CONTRACT } from './renderers/display/OfficeViewer.meta'
import { OFFICE_VIEWER_LOCALES } from './renderers/display/OfficeViewer.locale'
import { PDF_VIEWER_CONTRACT } from './renderers/display/PdfViewer.meta'
import { PDF_VIEWER_LOCALES } from './renderers/display/PdfViewer.locale'
import { VIDEO_CONTRACT } from './renderers/display/Video.meta'
import { VIDEO_LOCALES } from './renderers/display/Video.locale'
import { ALERT_CONTRACT } from './renderers/Alert.meta'
import { ALERT_LOCALES } from './renderers/Alert.locale'
import { DIALOG_CONTRACT } from './renderers/Dialog.meta'
import { DIALOG_LOCALES } from './renderers/Dialog.locale'
import { DRAWER_CONTRACT } from './renderers/Drawer.meta'
import { DRAWER_LOCALES } from './renderers/Drawer.locale'
import { PAGE_CONTRACT } from './renderers/Page.meta'
import { PAGE_LOCALES } from './renderers/Page.locale'
import { SERVICE_CONTRACT } from './renderers/Service.meta'
import { SERVICE_LOCALES } from './renderers/Service.locale'
import { APP_CONTRACT } from './renderers/layout/App.meta'
import { APP_LOCALES } from './renderers/layout/App.locale'
import { TABLE_CONTRACT } from './renderers/Table.meta'
import { TABLE_LOCALES } from './renderers/Table.locale'
import { TABLE2_CONTRACT } from './renderers/data/Table2.meta'
import { TABLE2_LOCALES } from './renderers/data/Table2.locale'
import { TABLE_VIEW_CONTRACT } from './renderers/rest/TableView.meta'
import { TABLE_VIEW_LOCALES } from './renderers/rest/TableView.locale'
import { CRUD_CONTRACT } from './renderers/CRUD.meta'
import { CRUD_LOCALES } from './renderers/CRUD.locale'
import { EDITOR_CONTRACT } from './renderers/form/Editor.meta'
import { EDITOR_LOCALES } from './renderers/form/Editor.locale'
import { DIFF_EDITOR_CONTRACT } from './renderers/form/DiffEditor.meta'
import { DIFF_EDITOR_LOCALES } from './renderers/form/DiffEditor.locale'
import { INPUT_RICH_TEXT_CONTRACT } from './renderers/form/InputRichText.meta'
import { INPUT_RICH_TEXT_LOCALES } from './renderers/form/InputRichText.locale'
import { INPUT_FILE_CONTRACT } from './renderers/form/InputFile.meta'
import { INPUT_FILE_LOCALES } from './renderers/form/InputFile.locale'
import { INPUT_IMAGE_CONTRACT } from './renderers/form/InputImage.meta'
import { INPUT_IMAGE_LOCALES } from './renderers/form/InputImage.locale'
import { INPUT_EXCEL_CONTRACT } from './renderers/form/InputExcel.meta'
import { INPUT_EXCEL_LOCALES } from './renderers/form/InputExcel.locale'
import { COMBO_CONTRACT } from './renderers/form/Combo.meta'
import { COMBO_LOCALES } from './renderers/form/Combo.locale'
import { INPUT_TABLE_CONTRACT } from './renderers/form/InputTable.meta'
import { INPUT_TABLE_LOCALES } from './renderers/form/InputTable.locale'
import { INPUT_KV_CONTRACT } from './renderers/form/InputKv.meta'
import { INPUT_KV_LOCALES } from './renderers/form/InputKv.locale'
import { INPUT_KVS_CONTRACT } from './renderers/form/InputKvs.meta'
import { INPUT_KVS_LOCALES } from './renderers/form/InputKvs.locale'
import { CONDITION_BUILDER_CONTRACT } from './renderers/form/ConditionBuilder.meta'
import { CONDITION_BUILDER_LOCALES } from './renderers/form/ConditionBuilder.locale'
import { JSON_SCHEMA_CONTRACT } from './renderers/form/JsonSchema.meta'
import { JSON_SCHEMA_LOCALES } from './renderers/form/JsonSchema.locale'
import { JSON_SCHEMA_EDITOR_CONTRACT } from './renderers/form/JsonSchemaEditor.meta'
import { JSON_SCHEMA_EDITOR_LOCALES } from './renderers/form/JsonSchemaEditor.locale'
import { WIZARD_CONTRACT } from './renderers/Wizard.meta'
import { WIZARD_LOCALES } from './renderers/Wizard.locale'
import { SPINNER_CONTRACT } from './renderers/Spinner.meta'
import { SPINNER_LOCALES } from './renderers/Spinner.locale'
import { AVATAR_CONTRACT } from './renderers/Avatar.meta'
import { AVATAR_LOCALES } from './renderers/Avatar.locale'
import { TOAST_CONTRACT } from './renderers/Toast.meta'
import { TOAST_LOCALES } from './renderers/Toast.locale'
import { BADGE_CONTRACT } from './renderers/Badge.meta'
import { BADGE_LOCALES } from './renderers/Badge.locale'
import { AUDIO_CONTRACT } from './renderers/display/Audio.meta'
import { AUDIO_LOCALES } from './renderers/display/Audio.locale'
import { TASKS_CONTRACT } from './renderers/rest/Tasks.meta'
import { TASKS_LOCALES } from './renderers/rest/Tasks.locale'
import { WEB_COMPONENT_CONTRACT } from './renderers/rest/WebComponent.meta'
import { WEB_COMPONENT_LOCALES } from './renderers/rest/WebComponent.locale'
import { VAMIS_EMBED_CONTRACT } from './renderers/rest/VamisEmbed.meta'
import { VAMIS_EMBED_LOCALES } from './renderers/rest/VamisEmbed.locale'
import { NAV_LOCALES } from './renderers/Nav.locale'
import { RENDERER_DEFS } from './renderer-defs'
import type {
  ComponentContract,
  ComponentContractDiagnostic,
  ComponentContractEntry,
  ComponentContractLocaleLookup,
  ComponentContractLookup,
  ComponentSlotContract,
} from './component-contract'

export { ACTION_EVENT, ACTION_EVENTS, ACTION_PROPERTIES, ACTION_STYLES, ACTION_CONTRACT, ACTION_NON_PROPERTY_FIELDS } from './renderers/Action.meta'
export type { ActionEventContext, ActionEventMeta, ActionEventName, ActionNonPropertyFieldMeta } from './renderers/Action.meta'
export { ACTION_EVENT_LOCALES, localizeActionEvents } from './renderers/Action.locale'
export { DIVIDER_EVENT, DIVIDER_EVENTS, DIVIDER_PROPERTIES, DIVIDER_STYLES, DIVIDER_CONTRACT, DIVIDER_NON_PROPERTY_FIELDS } from './renderers/Divider.meta'
export type { DividerEventContext, DividerEventName, DividerNonPropertyFieldMeta } from './renderers/Divider.meta'
export { DIVIDER_EVENT_LOCALES } from './renderers/Divider.locale'
export {
  INPUT_TEXT_CONTRACT,
  INPUT_TEXT_EVENT,
  INPUT_TEXT_PROPERTIES,
  INPUT_TEXT_STYLES,
  INPUT_TEXT_EVENTS,
  INPUT_TEXT_NON_PROPERTY_FIELDS,
} from './renderers/InputText.meta'
export type { InputTextEventContext, InputTextEventName, InputTextNonPropertyFieldMeta } from './renderers/InputText.meta'
export { INPUT_TEXT_EVENT_LOCALES, INPUT_TEXT_CONTRACT_LOCALES } from './renderers/InputText.locale'
export {
  createFormItemProperties,
  createFormItemBasicProperties,
  createFormItemRemarkProperties,
  createFormItemValidationProperties,
  createFormItemStateProperties,
  createFormItemLayoutProperties,
  cloneSharedProperties,
  composeContractProperties,
} from './renderers/FormItem.meta'
export type { FormItemFragmentOptions, FormItemNonPropertyFieldMeta } from './renderers/FormItem.meta'
export {
  FORM_ITEM_PROPERTIES,
  FORM_ITEM_STYLES,
  FORM_ITEM_EVENTS,
  FORM_ITEM_CONTRACT,
  FORM_ITEM_NON_PROPERTY_FIELDS,
  createFormItemStyles,
} from './renderers/FormItem.meta'
export { FORM_ITEM_LOCALES } from './renderers/FormItem.locale'
export { OPTIONS_PROPERTIES, OPTIONS_STYLES, OPTIONS_EVENTS, OPTIONS_CONTRACT, OPTIONS_NON_PROPERTY_FIELDS } from './renderers/Options.meta'
export type { OptionsNonPropertyFieldMeta } from './renderers/Options.meta'
export { OPTIONS_LOCALES } from './renderers/Options.locale'
export {
  CONTROL_EVENT,
  CONTROL_EVENTS,
  CONTROL_PROPERTIES,
  CONTROL_STYLES,
  CONTROL_CONTRACT,
  CONTROL_NON_PROPERTY_FIELDS,
  createControlProperties,
  createControlStyles,
} from './renderers/Control.meta'
export type { ControlEventContext, ControlEventName, ControlNonPropertyFieldMeta } from './renderers/Control.meta'
export { CONTROL_LOCALES } from './renderers/Control.locale'
export {
  createOptionsBaseProperties,
  createOptionsSearchProperties,
  createOptionsProperties,
  createOptionsSourceProperties,
  createOptionsFieldProjectionProperties,
  createOptionsValueSerializationProperties,
  createOptionsInteractionProperties,
} from './renderers/Options.meta'
export { CONTAINER_CONTRACT, CONTAINER_EVENT, CONTAINER_PROPERTIES, CONTAINER_STYLES, CONTAINER_EVENTS, CONTAINER_NON_PROPERTY_FIELDS } from './renderers/Container.meta'
export type { ContainerEventName, ContainerNonPropertyFieldMeta } from './renderers/Container.meta'
export { CONTAINER_LOCALES } from './renderers/Container.locale'
export { FLEX_CONTRACT, FLEX_EVENT, FLEX_PROPERTIES, FLEX_STYLES, FLEX_EVENTS, FLEX_NON_PROPERTY_FIELDS } from './renderers/Flex.meta'
export type { FlexEventName, FlexNonPropertyFieldMeta } from './renderers/Flex.meta'
export { FLEX_LOCALES } from './renderers/Flex.locale'
export { GRID_CONTRACT, GRID_EVENT, GRID_PROPERTIES, GRID_STYLES, GRID_EVENTS, GRID_NON_PROPERTY_FIELDS } from './renderers/Grid.meta'
export type { GridEventName, GridNonPropertyFieldMeta } from './renderers/Grid.meta'
export { GRID_LOCALES } from './renderers/Grid.locale'
export { GRID_2D_CONTRACT, GRID_2D_EVENT, GRID_2D_PROPERTIES, GRID_2D_STYLES, GRID_2D_EVENTS, GRID_2D_NON_PROPERTY_FIELDS } from './renderers/layout/Grid2D.meta'
export type { Grid2DEventName, Grid2DNonPropertyFieldMeta } from './renderers/layout/Grid2D.meta'
export { GRID_2D_LOCALES } from './renderers/layout/Grid2D.locale'
export { HBOX_CONTRACT, HBOX_EVENT, HBOX_PROPERTIES, HBOX_STYLES, HBOX_EVENTS, HBOX_NON_PROPERTY_FIELDS } from './renderers/layout/HBox.meta'
export type { HBoxEventName, HBoxNonPropertyFieldMeta } from './renderers/layout/HBox.meta'
export { HBOX_LOCALES } from './renderers/layout/HBox.locale'
export { WRAPPER_CONTRACT, WRAPPER_EVENT, WRAPPER_PROPERTIES, WRAPPER_STYLES, WRAPPER_EVENTS, WRAPPER_NON_PROPERTY_FIELDS } from './renderers/Wrapper.meta'
export type { WrapperEventName, WrapperNonPropertyFieldMeta } from './renderers/Wrapper.meta'
export { WRAPPER_LOCALES } from './renderers/Wrapper.locale'
export { SWITCH_CONTAINER_CONTRACT, SWITCH_CONTAINER_EVENT, SWITCH_CONTAINER_PROPERTIES, SWITCH_CONTAINER_STYLES, SWITCH_CONTAINER_EVENTS, SWITCH_CONTAINER_NON_PROPERTY_FIELDS } from './renderers/layout/SwitchContainer.meta'
export type { SwitchContainerEventName, SwitchContainerNonPropertyFieldMeta } from './renderers/layout/SwitchContainer.meta'
export { SWITCH_CONTAINER_LOCALES } from './renderers/layout/SwitchContainer.locale'
export { PANEL_CONTRACT, PANEL_EVENT, PANEL_PROPERTIES, PANEL_STYLES, PANEL_EVENTS, PANEL_NON_PROPERTY_FIELDS } from './renderers/Panel.meta'
export type { PanelEventName, PanelNonPropertyFieldMeta } from './renderers/Panel.meta'
export { PANEL_LOCALES } from './renderers/Panel.locale'
export {
  PAGINATION_WRAPPER_CONTRACT,
  PAGINATION_WRAPPER_EVENT,
  PAGINATION_WRAPPER_PROPERTIES,
  PAGINATION_WRAPPER_STYLES,
  PAGINATION_WRAPPER_EVENTS,
  PAGINATION_WRAPPER_NON_PROPERTY_FIELDS,
} from './renderers/layout/PaginationWrapper.meta'
export type { PaginationWrapperEventName, PaginationWrapperNonPropertyFieldMeta } from './renderers/layout/PaginationWrapper.meta'
export { PAGINATION_WRAPPER_LOCALES, PAGINATION_WRAPPER_RUNTIME_LOCALES } from './renderers/layout/PaginationWrapper.locale'
export { PAGINATION_CONTRACT, PAGINATION_EVENT, PAGINATION_PROPERTIES, PAGINATION_STYLES, PAGINATION_EVENTS, PAGINATION_NON_PROPERTY_FIELDS } from './renderers/Pagination.meta'
export type { PaginationEventName, PaginationNonPropertyFieldMeta } from './renderers/Pagination.meta'
export { PAGINATION_LOCALES } from './renderers/Pagination.locale'
export { COLLAPSE_CONTRACT, COLLAPSE_EVENT, COLLAPSE_PROPERTIES, COLLAPSE_STYLES, COLLAPSE_EVENTS, COLLAPSE_NON_PROPERTY_FIELDS } from './renderers/Collapse.meta'
export type { CollapseEventName, CollapseNonPropertyFieldMeta } from './renderers/Collapse.meta'
export { COLLAPSE_LOCALES } from './renderers/Collapse.locale'
export { COLLAPSE_GROUP_CONTRACT, COLLAPSE_GROUP_EVENT, COLLAPSE_GROUP_PROPERTIES, COLLAPSE_GROUP_STYLES, COLLAPSE_GROUP_EVENTS, COLLAPSE_GROUP_NON_PROPERTY_FIELDS } from './renderers/CollapseGroup.meta'
export type { CollapseGroupEventName, CollapseGroupNonPropertyFieldMeta } from './renderers/CollapseGroup.meta'
export { COLLAPSE_GROUP_LOCALES } from './renderers/CollapseGroup.locale'
export { PORTLET_CONTRACT, PORTLET_EVENT, PORTLET_PROPERTIES, PORTLET_STYLES, PORTLET_EVENTS, PORTLET_NON_PROPERTY_FIELDS } from './renderers/layout/Portlet.meta'
export type { PortletEventName, PortletNonPropertyFieldMeta } from './renderers/layout/Portlet.meta'
export { PORTLET_LOCALES, PORTLET_RUNTIME_LOCALES } from './renderers/layout/Portlet.locale'
export { TABS_CONTRACT, TABS_EVENT, TABS_PROPERTIES, TABS_STYLES, TABS_EVENTS, TABS_NON_PROPERTY_FIELDS } from './renderers/Tabs.meta'
export type { TabsEventName, TabsNonPropertyFieldMeta } from './renderers/Tabs.meta'
export { TABS_LOCALES, TABS_RUNTIME_LOCALES } from './renderers/Tabs.locale'
export {
  BUTTON_GROUP_CONTRACT,
  BUTTON_GROUP_EVENT,
  BUTTON_GROUP_PROPERTIES,
  BUTTON_GROUP_STYLES,
  BUTTON_GROUP_EVENTS,
  BUTTON_GROUP_NON_PROPERTY_FIELDS,
  createButtonCollectionProperties,
} from './renderers/ButtonGroup.meta'
export type { ButtonGroupEventName, ButtonGroupNonPropertyFieldMeta } from './renderers/ButtonGroup.meta'
export { BUTTON_GROUP_LOCALES } from './renderers/ButtonGroup.locale'
export {
  BUTTON_TOOLBAR_CONTRACT,
  BUTTON_TOOLBAR_EVENT,
  BUTTON_TOOLBAR_PROPERTIES,
  BUTTON_TOOLBAR_STYLES,
  BUTTON_TOOLBAR_EVENTS,
  BUTTON_TOOLBAR_NON_PROPERTY_FIELDS,
} from './renderers/ButtonToolbar.meta'
export type { ButtonToolbarEventName, ButtonToolbarNonPropertyFieldMeta } from './renderers/ButtonToolbar.meta'
export { BUTTON_TOOLBAR_LOCALES } from './renderers/ButtonToolbar.locale'
export {
  BREADCRUMB_CONTRACT,
  BREADCRUMB_EVENT,
  BREADCRUMB_PROPERTIES,
  BREADCRUMB_STYLES,
  BREADCRUMB_EVENTS,
  BREADCRUMB_NON_PROPERTY_FIELDS,
} from './renderers/Breadcrumb.meta'
export type { BreadcrumbEventName, BreadcrumbNonPropertyFieldMeta } from './renderers/Breadcrumb.meta'
export { BREADCRUMB_LOCALES, BREADCRUMB_RUNTIME_LOCALES } from './renderers/Breadcrumb.locale'
export {
  ANCHOR_NAV_CONTRACT,
  ANCHOR_NAV_EVENT,
  ANCHOR_NAV_PROPERTIES,
  ANCHOR_NAV_STYLES,
  ANCHOR_NAV_EVENTS,
  ANCHOR_NAV_NON_PROPERTY_FIELDS,
} from './renderers/layout/AnchorNav.meta'
export type { AnchorNavEventName, AnchorNavNonPropertyFieldMeta } from './renderers/layout/AnchorNav.meta'
export { ANCHOR_NAV_LOCALES } from './renderers/layout/AnchorNav.locale'
export {
  TOOLTIP_WRAPPER_CONTRACT,
  TOOLTIP_WRAPPER_EVENT,
  TOOLTIP_WRAPPER_PROPERTIES,
  TOOLTIP_WRAPPER_STYLES,
  TOOLTIP_WRAPPER_EVENTS,
  TOOLTIP_WRAPPER_NON_PROPERTY_FIELDS,
} from './renderers/layout/TooltipWrapper.meta'
export type { TooltipWrapperEventName, TooltipWrapperNonPropertyFieldMeta } from './renderers/layout/TooltipWrapper.meta'
export { TOOLTIP_WRAPPER_LOCALES } from './renderers/layout/TooltipWrapper.locale'
export {
  POP_OVER_CONTRACT,
  POP_OVER_EVENT,
  POP_OVER_PROPERTIES,
  POP_OVER_STYLES,
  POP_OVER_EVENTS,
  POP_OVER_NON_PROPERTY_FIELDS,
} from './renderers/PopOver.meta'
export type { PopOverNonPropertyFieldMeta } from './renderers/PopOver.meta'
export { POP_OVER_LOCALES, POP_OVER_RUNTIME_LOCALES } from './renderers/PopOver.locale'
export {
  CUSTOM_CONTRACT,
  CUSTOM_EVENT,
  CUSTOM_PROPERTIES,
  CUSTOM_STYLES,
  CUSTOM_EVENTS,
  CUSTOM_NON_PROPERTY_FIELDS,
} from './renderers/rest/Custom.meta'
export type { CustomEventName, CustomNonPropertyFieldMeta } from './renderers/rest/Custom.meta'
export { CUSTOM_LOCALES } from './renderers/rest/Custom.locale'
export {
  DROPDOWN_BUTTON_CONTRACT,
  DROPDOWN_BUTTON_EVENT,
  DROPDOWN_BUTTON_PROPERTIES,
  DROPDOWN_BUTTON_STYLES,
  DROPDOWN_BUTTON_EVENTS,
  DROPDOWN_BUTTON_NON_PROPERTY_FIELDS,
} from './renderers/rest/DropdownButton.meta'
export type { DropdownButtonEventName, DropdownButtonNonPropertyFieldMeta } from './renderers/rest/DropdownButton.meta'
export { DROPDOWN_BUTTON_LOCALES } from './renderers/rest/DropdownButton.locale'
export {
  NAV_CONTRACT,
  NAV_EVENT,
  NAV_PROPERTIES,
  NAV_STYLES,
  NAV_EVENTS,
  NAV_NON_PROPERTY_FIELDS,
} from './renderers/Nav.meta'
export type { NavEventName, NavNonPropertyFieldMeta } from './renderers/Nav.meta'
export { NAV_LOCALES, NAV_RUNTIME_LOCALES } from './renderers/Nav.locale'
export {
  GROUP_CONTRACT,
  GROUP_PROPERTIES,
  GROUP_STYLES,
  GROUP_EVENTS,
  GROUP_NON_PROPERTY_FIELDS,
} from './renderers/Group.meta'
export type { GroupNonPropertyFieldMeta } from './renderers/Group.meta'
export { GROUP_LOCALES } from './renderers/Group.locale'
export {
  FIELD_SET_CONTRACT,
  FIELD_SET_PROPERTIES,
  FIELD_SET_STYLES,
  FIELD_SET_EVENTS,
  FIELD_SET_NON_PROPERTY_FIELDS,
} from './renderers/FieldSet.meta'
export type { FieldSetNonPropertyFieldMeta } from './renderers/FieldSet.meta'
export { FIELD_SET_LOCALES } from './renderers/FieldSet.locale'
export {
  FORM_CONTRACT,
  FORM_PROPERTIES,
  FORM_STYLES,
  FORM_EVENTS,
  FORM_EVENT,
  FORM_NON_PROPERTY_FIELDS,
} from './renderers/Form.meta'
export type { FormEventName, FormNonPropertyFieldMeta } from './renderers/Form.meta'
export { FORM_LOCALES, FORM_RUNTIME_LOCALES } from './renderers/Form.locale'
export {
  HIDDEN_CONTRACT,
  HIDDEN_PROPERTIES,
  HIDDEN_STYLES,
  HIDDEN_EVENTS,
  HIDDEN_NON_PROPERTY_FIELDS,
} from './renderers/form/Hidden.meta'
export type { HiddenNonPropertyFieldMeta } from './renderers/form/Hidden.meta'
export { HIDDEN_LOCALES } from './renderers/form/Hidden.locale'
export {
  UUID_CONTRACT,
  UUID_PROPERTIES,
  UUID_STYLES,
  UUID_EVENTS,
  UUID_NON_PROPERTY_FIELDS,
} from './renderers/form/Uuid.meta'
export type { UuidNonPropertyFieldMeta } from './renderers/form/Uuid.meta'
export { UUID_LOCALES } from './renderers/form/Uuid.locale'
export {
  INPUT_COLOR_CONTRACT,
  INPUT_COLOR_PROPERTIES,
  INPUT_COLOR_STYLES,
  INPUT_COLOR_EVENTS,
  INPUT_COLOR_NON_PROPERTY_FIELDS,
} from './renderers/form/InputColor.meta'
export type { InputColorNonPropertyFieldMeta } from './renderers/form/InputColor.meta'
export { INPUT_COLOR_LOCALES, INPUT_COLOR_RUNTIME_LOCALES } from './renderers/form/InputColor.locale'
export {
  RADIO_CONTRACT,
  RADIO_PROPERTIES,
  RADIO_STYLES,
  RADIO_EVENTS,
  RADIO_EVENT,
  RADIO_NON_PROPERTY_FIELDS,
} from './renderers/form/Radio.meta'
export type { RadioEventName, RadioNonPropertyFieldMeta } from './renderers/form/Radio.meta'
export { RADIO_LOCALES } from './renderers/form/Radio.locale'
export {
  STATIC_CONTRACT,
  STATIC_PROPERTIES,
  STATIC_STYLES,
  STATIC_EVENTS,
  STATIC_NON_PROPERTY_FIELDS,
} from './renderers/form/Static.meta'
export type { StaticNonPropertyFieldMeta } from './renderers/form/Static.meta'
export { STATIC_LOCALES } from './renderers/form/Static.locale'
export {
  CHECKBOX_CONTRACT,
  CHECKBOX_PROPERTIES,
  CHECKBOX_STYLES,
  CHECKBOX_EVENTS,
  CHECKBOX_EVENT,
  CHECKBOX_NON_PROPERTY_FIELDS,
} from './renderers/form/Checkbox.meta'
export type { CheckboxEventName, CheckboxNonPropertyFieldMeta } from './renderers/form/Checkbox.meta'
export { CHECKBOX_LOCALES } from './renderers/form/Checkbox.locale'
export {
  SWITCH_CONTRACT,
  SWITCH_PROPERTIES,
  SWITCH_STYLES,
  SWITCH_EVENTS,
  SWITCH_EVENT,
  SWITCH_NON_PROPERTY_FIELDS,
} from './renderers/form/Switch.meta'
export type { SwitchEventName, SwitchNonPropertyFieldMeta } from './renderers/form/Switch.meta'
export { SWITCH_LOCALES } from './renderers/form/Switch.locale'
export {
  TEXTAREA_CONTRACT,
  TEXTAREA_PROPERTIES,
  TEXTAREA_STYLES,
  TEXTAREA_EVENTS,
  TEXTAREA_EVENT,
  TEXTAREA_NON_PROPERTY_FIELDS,
} from './renderers/form/Textarea.meta'
export type { TextareaEventName, TextareaNonPropertyFieldMeta } from './renderers/form/Textarea.meta'
export { TEXTAREA_LOCALES, TEXTAREA_RUNTIME_LOCALES } from './renderers/form/Textarea.locale'
export {
  INPUT_NUMBER_CONTRACT,
  INPUT_NUMBER_PROPERTIES,
  INPUT_NUMBER_STYLES,
  INPUT_NUMBER_EVENTS,
  INPUT_NUMBER_EVENT,
  INPUT_NUMBER_NON_PROPERTY_FIELDS,
} from './renderers/form/InputNumber.meta'
export type { InputNumberEventName, InputNumberNonPropertyFieldMeta } from './renderers/form/InputNumber.meta'
export { INPUT_NUMBER_LOCALES } from './renderers/form/InputNumber.locale'
export {
  FORMULA_CONTRACT,
  FORMULA_PROPERTIES,
  FORMULA_STYLES,
  FORMULA_EVENTS,
  FORMULA_NON_PROPERTY_FIELDS,
} from './renderers/form/Formula.meta'
export type { FormulaNonPropertyFieldMeta } from './renderers/form/Formula.meta'
export { FORMULA_LOCALES } from './renderers/form/Formula.locale'
export {
  INPUT_FORMULA_CONTRACT,
  INPUT_FORMULA_PROPERTIES,
  INPUT_FORMULA_STYLES,
  INPUT_FORMULA_EVENTS,
  INPUT_FORMULA_NON_PROPERTY_FIELDS,
} from './renderers/form/InputFormula.meta'
export type { InputFormulaNonPropertyFieldMeta } from './renderers/form/InputFormula.meta'
export { INPUT_FORMULA_LOCALES, INPUT_FORMULA_RUNTIME_LOCALES } from './renderers/form/InputFormula.locale'
export {
  INPUT_SUB_FORM_CONTRACT,
  INPUT_SUB_FORM_PROPERTIES,
  INPUT_SUB_FORM_STYLES,
  INPUT_SUB_FORM_EVENTS,
  INPUT_SUB_FORM_NON_PROPERTY_FIELDS,
} from './renderers/form/InputSubForm.meta'
export type { InputSubFormNonPropertyFieldMeta } from './renderers/form/InputSubForm.meta'
export { INPUT_SUB_FORM_LOCALES, INPUT_SUB_FORM_RUNTIME_LOCALES } from './renderers/form/InputSubForm.locale'
export {
  INPUT_SIGNATURE_CONTRACT,
  INPUT_SIGNATURE_PROPERTIES,
  INPUT_SIGNATURE_STYLES,
  INPUT_SIGNATURE_EVENTS,
  INPUT_SIGNATURE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputSignature.meta'
export type { InputSignatureNonPropertyFieldMeta } from './renderers/form/InputSignature.meta'
export { INPUT_SIGNATURE_LOCALES, INPUT_SIGNATURE_RUNTIME_LOCALES } from './renderers/form/InputSignature.locale'
export {
  INPUT_VERIFICATION_CODE_CONTRACT,
  INPUT_VERIFICATION_CODE_PROPERTIES,
  INPUT_VERIFICATION_CODE_STYLES,
  INPUT_VERIFICATION_CODE_EVENTS,
  INPUT_VERIFICATION_CODE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputVerificationCode.meta'
export type { InputVerificationCodeNonPropertyFieldMeta } from './renderers/form/InputVerificationCode.meta'
export { INPUT_VERIFICATION_CODE_LOCALES } from './renderers/form/InputVerificationCode.locale'
export {
  INPUT_RANGE_CONTRACT,
  INPUT_RANGE_PROPERTIES,
  INPUT_RANGE_STYLES,
  INPUT_RANGE_EVENTS,
  INPUT_RANGE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputRange.meta'
export type { InputRangeNonPropertyFieldMeta } from './renderers/form/InputRange.meta'
export { INPUT_RANGE_LOCALES } from './renderers/form/InputRange.locale'
export {
  INPUT_RATING_CONTRACT,
  INPUT_RATING_PROPERTIES,
  INPUT_RATING_STYLES,
  INPUT_RATING_EVENTS,
  INPUT_RATING_NON_PROPERTY_FIELDS,
} from './renderers/form/InputRating.meta'
export type { InputRatingNonPropertyFieldMeta } from './renderers/form/InputRating.meta'
export { INPUT_RATING_LOCALES } from './renderers/form/InputRating.locale'
export {
  INPUT_REPEAT_CONTRACT,
  INPUT_REPEAT_PROPERTIES,
  INPUT_REPEAT_STYLES,
  INPUT_REPEAT_EVENTS,
  INPUT_REPEAT_NON_PROPERTY_FIELDS,
} from './renderers/form/InputRepeat.meta'
export type { InputRepeatNonPropertyFieldMeta } from './renderers/form/InputRepeat.meta'
export { INPUT_REPEAT_LOCALES, INPUT_REPEAT_RUNTIME_LOCALES } from './renderers/form/InputRepeat.locale'
export {
  INPUT_GROUP_CONTRACT,
  INPUT_GROUP_PROPERTIES,
  INPUT_GROUP_STYLES,
  INPUT_GROUP_EVENTS,
  INPUT_GROUP_NON_PROPERTY_FIELDS,
} from './renderers/form/InputGroup.meta'
export type { InputGroupNonPropertyFieldMeta } from './renderers/form/InputGroup.meta'
export { INPUT_GROUP_LOCALES } from './renderers/form/InputGroup.locale'
export {
  INPUT_ARRAY_CONTRACT,
  INPUT_ARRAY_PROPERTIES,
  INPUT_ARRAY_STYLES,
  INPUT_ARRAY_EVENTS,
  INPUT_ARRAY_NON_PROPERTY_FIELDS,
} from './renderers/form/InputArray.meta'
export type { InputArrayNonPropertyFieldMeta } from './renderers/form/InputArray.meta'
export { INPUT_ARRAY_LOCALES } from './renderers/form/InputArray.locale'
export {
  SELECT_CONTRACT,
  SELECT_PROPERTIES,
  SELECT_STYLES,
  SELECT_EVENTS,
  SELECT_EVENT,
  SELECT_NON_PROPERTY_FIELDS,
} from './renderers/form/Select.meta'
export type { SelectNonPropertyFieldMeta } from './renderers/form/Select.meta'
export { SELECT_LOCALES, SELECT_RUNTIME_LOCALES } from './renderers/form/Select.locale'
export {
  MATRIX_CHECKBOXES_CONTRACT,
  MATRIX_CHECKBOXES_PROPERTIES,
  MATRIX_CHECKBOXES_STYLES,
  MATRIX_CHECKBOXES_EVENTS,
  MATRIX_CHECKBOXES_EVENT,
  MATRIX_CHECKBOXES_NON_PROPERTY_FIELDS,
} from './renderers/form/MatrixCheckboxes.meta'
export type { MatrixCheckboxesNonPropertyFieldMeta } from './renderers/form/MatrixCheckboxes.meta'
export { MATRIX_CHECKBOXES_LOCALES, MATRIX_CHECKBOXES_RUNTIME_LOCALES } from './renderers/form/MatrixCheckboxes.locale'
export {
  PICKER_CONTRACT,
  PICKER_PROPERTIES,
  PICKER_STYLES,
  PICKER_EVENTS,
  PICKER_EVENT,
  PICKER_NON_PROPERTY_FIELDS,
} from './renderers/form/Picker.meta'
export type { PickerNonPropertyFieldMeta } from './renderers/form/Picker.meta'
export { PICKER_LOCALES } from './renderers/form/Picker.locale'
export {
  INPUT_CITY_CONTRACT,
  INPUT_CITY_PROPERTIES,
  INPUT_CITY_STYLES,
  INPUT_CITY_EVENTS,
  INPUT_CITY_EVENT,
  INPUT_CITY_NON_PROPERTY_FIELDS,
} from './renderers/form/InputCity.meta'
export type { InputCityNonPropertyFieldMeta } from './renderers/form/InputCity.meta'
export { INPUT_CITY_LOCALES, INPUT_CITY_RUNTIME_LOCALES } from './renderers/form/InputCity.locale'
export {
  INPUT_TREE_CONTRACT,
  INPUT_TREE_PROPERTIES,
  INPUT_TREE_STYLES,
  INPUT_TREE_EVENTS,
  INPUT_TREE_EVENT,
  INPUT_TREE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputTree.meta'
export type { InputTreeNonPropertyFieldMeta } from './renderers/form/InputTree.meta'
export { INPUT_TREE_LOCALES } from './renderers/form/InputTree.locale'
export { createTreeFieldOwnProperties, createTreeFieldOwnLocaleEntries, TREE_FIELD_RUNTIME_LOCALES } from './renderers/form/tree-field-properties'
export {
  TREE_SELECT_CONTRACT,
  TREE_SELECT_PROPERTIES,
  TREE_SELECT_STYLES,
  TREE_SELECT_EVENTS,
  TREE_SELECT_EVENT,
  TREE_SELECT_NON_PROPERTY_FIELDS,
} from './renderers/form/TreeSelect.meta'
export type { TreeSelectNonPropertyFieldMeta } from './renderers/form/TreeSelect.meta'
export { TREE_SELECT_LOCALES } from './renderers/form/TreeSelect.locale'
export {
  NESTED_SELECT_CONTRACT,
  NESTED_SELECT_PROPERTIES,
  NESTED_SELECT_STYLES,
  NESTED_SELECT_EVENTS,
  NESTED_SELECT_EVENT,
  NESTED_SELECT_NON_PROPERTY_FIELDS,
} from './renderers/form/NestedSelect.meta'
export type { NestedSelectNonPropertyFieldMeta } from './renderers/form/NestedSelect.meta'
export { NESTED_SELECT_LOCALES, NESTED_SELECT_RUNTIME_LOCALES } from './renderers/form/NestedSelect.locale'
export {
  CHAINED_SELECT_CONTRACT,
  CHAINED_SELECT_PROPERTIES,
  CHAINED_SELECT_STYLES,
  CHAINED_SELECT_EVENTS,
  CHAINED_SELECT_EVENT,
  CHAINED_SELECT_NON_PROPERTY_FIELDS,
} from './renderers/form/ChainedSelect.meta'
export type { ChainedSelectNonPropertyFieldMeta } from './renderers/form/ChainedSelect.meta'
export { CHAINED_SELECT_LOCALES } from './renderers/form/ChainedSelect.locale'
export {
  LOCATION_PICKER_CONTRACT,
  LOCATION_PICKER_PROPERTIES,
  LOCATION_PICKER_STYLES,
  LOCATION_PICKER_EVENTS,
  LOCATION_PICKER_EVENT,
  LOCATION_PICKER_NON_PROPERTY_FIELDS,
} from './renderers/form/LocationPicker.meta'
export type { LocationPickerNonPropertyFieldMeta } from './renderers/form/LocationPicker.meta'
export { LOCATION_PICKER_LOCALES } from './renderers/form/LocationPicker.locale'
export {
  TRANSFER_CONTRACT,
  TRANSFER_PROPERTIES,
  TRANSFER_STYLES,
  TRANSFER_EVENTS,
  TRANSFER_EVENT,
  TRANSFER_NON_PROPERTY_FIELDS,
} from './renderers/form/Transfer.meta'
export type { TransferNonPropertyFieldMeta } from './renderers/form/Transfer.meta'
export { TRANSFER_LOCALES } from './renderers/form/Transfer.locale'
export {
  TRANSFER_PICKER_CONTRACT,
  TRANSFER_PICKER_PROPERTIES,
  TRANSFER_PICKER_STYLES,
  TRANSFER_PICKER_EVENTS,
  TRANSFER_PICKER_EVENT,
  TRANSFER_PICKER_NON_PROPERTY_FIELDS,
} from './renderers/form/TransferPicker.meta'
export type { TransferPickerNonPropertyFieldMeta } from './renderers/form/TransferPicker.meta'
export { TRANSFER_PICKER_LOCALES } from './renderers/form/TransferPicker.locale'
export {
  TABS_TRANSFER_CONTRACT,
  TABS_TRANSFER_PROPERTIES,
  TABS_TRANSFER_STYLES,
  TABS_TRANSFER_EVENTS,
  TABS_TRANSFER_EVENT,
  TABS_TRANSFER_NON_PROPERTY_FIELDS,
} from './renderers/form/TabsTransfer.meta'
export type { TabsTransferNonPropertyFieldMeta } from './renderers/form/TabsTransfer.meta'
export { TABS_TRANSFER_LOCALES } from './renderers/form/TabsTransfer.locale'
export {
  TABS_TRANSFER_PICKER_CONTRACT,
  TABS_TRANSFER_PICKER_PROPERTIES,
  TABS_TRANSFER_PICKER_STYLES,
  TABS_TRANSFER_PICKER_EVENTS,
  TABS_TRANSFER_PICKER_EVENT,
  TABS_TRANSFER_PICKER_NON_PROPERTY_FIELDS,
} from './renderers/form/TabsTransferPicker.meta'
export type { TabsTransferPickerNonPropertyFieldMeta } from './renderers/form/TabsTransferPicker.meta'
export { TABS_TRANSFER_PICKER_LOCALES } from './renderers/form/TabsTransferPicker.locale'
export {
  INPUT_DATE_CONTRACT,
  INPUT_DATE_PROPERTIES,
  INPUT_DATE_STYLES,
  INPUT_DATE_EVENTS,
  INPUT_DATE_EVENT,
  INPUT_DATE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputDate.meta'
export type { InputDateNonPropertyFieldMeta } from './renderers/form/InputDate.meta'
export { INPUT_DATE_LOCALES } from './renderers/form/InputDate.locale'
export {
  INPUT_MONTH_CONTRACT,
  INPUT_MONTH_PROPERTIES,
  INPUT_MONTH_STYLES,
  INPUT_MONTH_EVENTS,
  INPUT_MONTH_EVENT,
  INPUT_MONTH_NON_PROPERTY_FIELDS,
} from './renderers/form/InputMonth.meta'
export type { InputMonthNonPropertyFieldMeta } from './renderers/form/InputMonth.meta'
export { INPUT_MONTH_LOCALES } from './renderers/form/InputMonth.locale'
export {
  INPUT_QUARTER_CONTRACT,
  INPUT_QUARTER_PROPERTIES,
  INPUT_QUARTER_STYLES,
  INPUT_QUARTER_EVENTS,
  INPUT_QUARTER_EVENT,
  INPUT_QUARTER_NON_PROPERTY_FIELDS,
} from './renderers/form/InputQuarter.meta'
export type { InputQuarterNonPropertyFieldMeta } from './renderers/form/InputQuarter.meta'
export { INPUT_QUARTER_LOCALES } from './renderers/form/InputQuarter.locale'
export {
  INPUT_YEAR_CONTRACT,
  INPUT_YEAR_PROPERTIES,
  INPUT_YEAR_STYLES,
  INPUT_YEAR_EVENTS,
  INPUT_YEAR_EVENT,
  INPUT_YEAR_NON_PROPERTY_FIELDS,
} from './renderers/form/InputYear.meta'
export type { InputYearNonPropertyFieldMeta } from './renderers/form/InputYear.meta'
export { INPUT_YEAR_LOCALES } from './renderers/form/InputYear.locale'
export {
  INPUT_DATE_RANGE_CONTRACT,
  INPUT_DATE_RANGE_PROPERTIES,
  INPUT_DATE_RANGE_STYLES,
  INPUT_DATE_RANGE_EVENTS,
  INPUT_DATE_RANGE_EVENT,
  INPUT_DATE_RANGE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputDateRange.meta'
export type { InputDateRangeNonPropertyFieldMeta } from './renderers/form/InputDateRange.meta'
export { INPUT_DATE_RANGE_LOCALES } from './renderers/form/InputDateRange.locale'
export {
  INPUT_MONTH_RANGE_CONTRACT,
  INPUT_MONTH_RANGE_PROPERTIES,
  INPUT_MONTH_RANGE_STYLES,
  INPUT_MONTH_RANGE_EVENTS,
  INPUT_MONTH_RANGE_EVENT,
  INPUT_MONTH_RANGE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputMonthRange.meta'
export type { InputMonthRangeNonPropertyFieldMeta } from './renderers/form/InputMonthRange.meta'
export { INPUT_MONTH_RANGE_LOCALES } from './renderers/form/InputMonthRange.locale'
export {
  INPUT_QUARTER_RANGE_CONTRACT,
  INPUT_QUARTER_RANGE_PROPERTIES,
  INPUT_QUARTER_RANGE_STYLES,
  INPUT_QUARTER_RANGE_EVENTS,
  INPUT_QUARTER_RANGE_EVENT,
  INPUT_QUARTER_RANGE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputQuarterRange.meta'
export type { InputQuarterRangeNonPropertyFieldMeta } from './renderers/form/InputQuarterRange.meta'
export { INPUT_QUARTER_RANGE_LOCALES } from './renderers/form/InputQuarterRange.locale'
export {
  INPUT_TIME_RANGE_CONTRACT,
  INPUT_TIME_RANGE_PROPERTIES,
  INPUT_TIME_RANGE_STYLES,
  INPUT_TIME_RANGE_EVENTS,
  INPUT_TIME_RANGE_EVENT,
  INPUT_TIME_RANGE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputTimeRange.meta'
export type { InputTimeRangeNonPropertyFieldMeta } from './renderers/form/InputTimeRange.meta'
export { INPUT_TIME_RANGE_LOCALES } from './renderers/form/InputTimeRange.locale'
export {
  INPUT_YEAR_RANGE_CONTRACT,
  INPUT_YEAR_RANGE_PROPERTIES,
  INPUT_YEAR_RANGE_STYLES,
  INPUT_YEAR_RANGE_EVENTS,
  INPUT_YEAR_RANGE_EVENT,
  INPUT_YEAR_RANGE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputYearRange.meta'
export type { InputYearRangeNonPropertyFieldMeta } from './renderers/form/InputYearRange.meta'
export { INPUT_YEAR_RANGE_LOCALES } from './renderers/form/InputYearRange.locale'
export {
  DATE_OWN_PROPERTY_NAMES,
  createDateOwnProperties,
  createDateProperties,
  createDateEvents,
  createDateOwnLocaleEntries,
  createDateLocalePair,
} from './renderers/form/date-properties'
export {
  DATE_RANGE_OWN_PROPERTY_NAMES,
  createDateRangeOwnProperties,
  createDateRangeProperties,
  createDateRangeEvents,
  createDateRangeOwnLocaleEntries,
  createDateRangeLocalePair,
} from './renderers/form/date-range-properties'
export {
  createDisplayProperties,
  createDisplayLocalePair,
} from './renderers/text-display-properties'
export type {
  DisplayGroupSpec,
  DisplayOptionSpec,
  DisplayPropertySpec,
} from './renderers/text-display-properties'
export {
  TPL_CONTRACT,
  TPL_EVENT,
  TPL_EVENTS,
  TPL_PROPERTIES,
  TPL_STYLES,
  TPL_NON_PROPERTY_FIELDS,
} from './renderers/Tpl.meta'
export type { TplEventName, TplNonPropertyFieldMeta } from './renderers/Tpl.meta'
export { TPL_LOCALES } from './renderers/Tpl.locale'
export {
  CODE_CONTRACT,
  CODE_EVENT,
  CODE_EVENTS,
  CODE_PROPERTIES,
  CODE_STYLES,
  CODE_NON_PROPERTY_FIELDS,
} from './renderers/display/Code.meta'
export type { CodeEventName, CodeNonPropertyFieldMeta } from './renderers/display/Code.meta'
export { CODE_LOCALES } from './renderers/display/Code.locale'
export {
  JSON_CONTRACT,
  JSON_EVENT,
  JSON_EVENTS,
  JSON_PROPERTIES,
  JSON_STYLES,
  JSON_NON_PROPERTY_FIELDS,
} from './renderers/display/Json.meta'
export type { JsonEventName, JsonNonPropertyFieldMeta } from './renderers/display/Json.meta'
export { JSON_LOCALES, JSON_RUNTIME_LOCALES } from './renderers/display/Json.locale'
export {
  MARKDOWN_CONTRACT,
  MARKDOWN_EVENT,
  MARKDOWN_EVENTS,
  MARKDOWN_PROPERTIES,
  MARKDOWN_STYLES,
  MARKDOWN_NON_PROPERTY_FIELDS,
} from './renderers/display/Markdown.meta'
export type { MarkdownEventName, MarkdownNonPropertyFieldMeta } from './renderers/display/Markdown.meta'
export { MARKDOWN_LOCALES, MARKDOWN_RUNTIME_LOCALES } from './renderers/display/Markdown.locale'
export {
  LINK_CONTRACT,
  LINK_EVENT,
  LINK_EVENTS,
  LINK_PROPERTIES,
  LINK_STYLES,
  LINK_NON_PROPERTY_FIELDS,
} from './renderers/Link.meta'
export type { LinkEventName, LinkNonPropertyFieldMeta } from './renderers/Link.meta'
export { LINK_LOCALES, LINK_RUNTIME_LOCALES } from './renderers/Link.locale'
export {
  MAPPING_CONTRACT,
  MAPPING_EVENT,
  MAPPING_EVENTS,
  MAPPING_PROPERTIES,
  MAPPING_STYLES,
  MAPPING_NON_PROPERTY_FIELDS,
} from './renderers/Mapping.meta'
export type { MappingEventName, MappingNonPropertyFieldMeta } from './renderers/Mapping.meta'
export { MAPPING_LOCALES } from './renderers/Mapping.locale'
export {
  REMARK_CONTRACT,
  REMARK_EVENT,
  REMARK_EVENTS,
  REMARK_PROPERTIES,
  REMARK_STYLES,
  REMARK_NON_PROPERTY_FIELDS,
} from './renderers/rest/Remark.meta'
export type { RemarkEventName, RemarkNonPropertyFieldMeta } from './renderers/rest/Remark.meta'
export { REMARK_LOCALES } from './renderers/rest/Remark.locale'
export {
  SEARCH_BOX_CONTRACT,
  SEARCH_BOX_EVENT,
  SEARCH_BOX_EVENTS,
  SEARCH_BOX_PROPERTIES,
  SEARCH_BOX_STYLES,
  SEARCH_BOX_NON_PROPERTY_FIELDS,
} from './renderers/SearchBox.meta'
export type { SearchBoxEventName, SearchBoxNonPropertyFieldMeta } from './renderers/SearchBox.meta'
export { SEARCH_BOX_EVENT_LOCALES, SEARCH_BOX_LOCALES } from './renderers/SearchBox.locale'
export {
  DATE_DISPLAY_CONTRACT,
  DATE_DISPLAY_EVENT,
  DATE_DISPLAY_EVENTS,
  DATE_DISPLAY_PROPERTIES,
  DATE_DISPLAY_STYLES,
  DATE_DISPLAY_NON_PROPERTY_FIELDS,
} from './renderers/rest/DateDisplay.meta'
export type { DateDisplayEventName } from './renderers/rest/DateDisplay.meta'
export type { DateDisplayNonPropertyFieldMeta } from './renderers/rest/date-display-properties'
export { DATE_DISPLAY_LOCALES } from './renderers/rest/DateDisplay.locale'
export {
  DATETIME_DISPLAY_CONTRACT,
  DATETIME_DISPLAY_EVENT,
  DATETIME_DISPLAY_EVENTS,
  DATETIME_DISPLAY_PROPERTIES,
  DATETIME_DISPLAY_STYLES,
  DATETIME_DISPLAY_NON_PROPERTY_FIELDS,
} from './renderers/rest/DatetimeDisplay.meta'
export type { DatetimeDisplayEventName } from './renderers/rest/DatetimeDisplay.meta'
export { DATETIME_DISPLAY_LOCALES } from './renderers/rest/DatetimeDisplay.locale'
export {
  TIME_DISPLAY_CONTRACT,
  TIME_DISPLAY_EVENT,
  TIME_DISPLAY_EVENTS,
  TIME_DISPLAY_PROPERTIES,
  TIME_DISPLAY_STYLES,
  TIME_DISPLAY_NON_PROPERTY_FIELDS,
} from './renderers/rest/TimeDisplay.meta'
export type { TimeDisplayEventName } from './renderers/rest/TimeDisplay.meta'
export { TIME_DISPLAY_LOCALES } from './renderers/rest/TimeDisplay.locale'
export {
  MONTH_DISPLAY_CONTRACT,
  MONTH_DISPLAY_EVENT,
  MONTH_DISPLAY_EVENTS,
  MONTH_DISPLAY_PROPERTIES,
  MONTH_DISPLAY_STYLES,
  MONTH_DISPLAY_NON_PROPERTY_FIELDS,
} from './renderers/rest/MonthDisplay.meta'
export type { MonthDisplayEventName } from './renderers/rest/MonthDisplay.meta'
export { MONTH_DISPLAY_LOCALES } from './renderers/rest/MonthDisplay.locale'
export {
  COLOR_CONTRACT,
  COLOR_EVENT,
  COLOR_EVENTS,
  COLOR_PROPERTIES,
  COLOR_STYLES,
  COLOR_NON_PROPERTY_FIELDS,
} from './renderers/rest/Color.meta'
export type { ColorEventName, ColorNonPropertyFieldMeta } from './renderers/rest/Color.meta'
export { COLOR_LOCALES } from './renderers/rest/Color.locale'
export {
  NUMBER_CONTRACT,
  NUMBER_EVENT,
  NUMBER_EVENTS,
  NUMBER_PROPERTIES,
  NUMBER_STYLES,
  NUMBER_NON_PROPERTY_FIELDS,
} from './renderers/rest/Number.meta'
export type { NumberEventName, NumberNonPropertyFieldMeta } from './renderers/rest/Number.meta'
export { NUMBER_LOCALES } from './renderers/rest/Number.locale'
export {
  ICON_CONTRACT,
  ICON_EVENT,
  ICON_EVENTS,
  ICON_PROPERTIES,
  ICON_STYLES,
  ICON_NON_PROPERTY_FIELDS,
} from './renderers/Icon.meta'
export type { IconEventName, IconNonPropertyFieldMeta } from './renderers/Icon.meta'
export { ICON_LOCALES, ICON_RUNTIME_LOCALES } from './renderers/Icon.locale'
export {
  PROGRESS_CONTRACT,
  PROGRESS_EVENT,
  PROGRESS_EVENTS,
  PROGRESS_PROPERTIES,
  PROGRESS_STYLES,
  PROGRESS_NON_PROPERTY_FIELDS,
} from './renderers/Progress.meta'
export type { ProgressEventName, ProgressNonPropertyFieldMeta } from './renderers/Progress.meta'
export { PROGRESS_LOCALES } from './renderers/Progress.locale'
export {
  QRCODE_CONTRACT,
  QRCODE_EVENT,
  QRCODE_EVENTS,
  QRCODE_PROPERTIES,
  QRCODE_STYLES,
  QRCODE_NON_PROPERTY_FIELDS,
} from './renderers/display/QRCode.meta'
export type { QRCodeEventName, QRCodeNonPropertyFieldMeta } from './renderers/display/QRCode.meta'
export { QRCODE_LOCALES } from './renderers/display/QRCode.locale'
export {
  BARCODE_CONTRACT,
  BARCODE_EVENT,
  BARCODE_EVENTS,
  BARCODE_PROPERTIES,
  BARCODE_STYLES,
  BARCODE_NON_PROPERTY_FIELDS,
} from './renderers/display/BarCode.meta'
export type { BarCodeEventName, BarCodeNonPropertyFieldMeta } from './renderers/display/BarCode.meta'
export { BARCODE_LOCALES } from './renderers/display/BarCode.locale'
export {
  STATUS_CONTRACT,
  STATUS_EVENT,
  STATUS_EVENTS,
  STATUS_PROPERTIES,
  STATUS_STYLES,
  STATUS_NON_PROPERTY_FIELDS,
} from './renderers/Status.meta'
export type { StatusEventName, StatusNonPropertyFieldMeta } from './renderers/Status.meta'
export { STATUS_LOCALES, STATUS_RUNTIME_LOCALES } from './renderers/Status.locale'
export {
  TAG_CONTRACT,
  TAG_EVENT,
  TAG_EVENTS,
  TAG_PROPERTIES,
  TAG_STYLES,
  TAG_NON_PROPERTY_FIELDS,
} from './renderers/rest/Tag.meta'
export type { TagEventName, TagNonPropertyFieldMeta } from './renderers/rest/Tag.meta'
export { TAG_EVENT_LOCALES, TAG_LOCALES } from './renderers/rest/Tag.locale'
export {
  CALENDAR_ACTIONS,
  CALENDAR_CONTRACT,
  CALENDAR_EVENT,
  CALENDAR_EVENTS,
  CALENDAR_PROPERTIES,
  CALENDAR_STYLES,
  CALENDAR_NON_PROPERTY_FIELDS,
} from './renderers/display/Calendar.meta'
export type { CalendarEventName, CalendarNonPropertyFieldMeta } from './renderers/display/Calendar.meta'
export { CALENDAR_EXTRA_LOCALES, CALENDAR_LOCALES } from './renderers/display/Calendar.locale'
export {
  CHART_ACTIONS,
  CHART_CONTRACT,
  CHART_EVENT,
  CHART_EVENTS,
  CHART_PROPERTIES,
  CHART_STYLES,
  CHART_NON_PROPERTY_FIELDS,
} from './renderers/Chart.meta'
export type { ChartEventName, ChartNonPropertyFieldMeta } from './renderers/Chart.meta'
export { CHART_EXTRA_LOCALES, CHART_LOCALES, CHART_RUNTIME_LOCALES } from './renderers/Chart.locale'
export {
  STEPS_CONTRACT,
  STEPS_EVENT,
  STEPS_EVENTS,
  STEPS_PROPERTIES,
  STEPS_STYLES,
  STEPS_NON_PROPERTY_FIELDS,
} from './renderers/Steps.meta'
export type { StepsEventName, StepsNonPropertyFieldMeta } from './renderers/Steps.meta'
export { STEPS_LOCALES } from './renderers/Steps.locale'
export {
  PROPERTY_CONTRACT,
  PROPERTY_EVENT,
  PROPERTY_EVENTS,
  PROPERTY_PROPERTIES,
  PROPERTY_STYLES,
  PROPERTY_NON_PROPERTY_FIELDS,
} from './renderers/rest/Property.meta'
export type { PropertyEventName, PropertyNonPropertyFieldMeta } from './renderers/rest/Property.meta'
export { PROPERTY_LOCALES } from './renderers/rest/Property.locale'
export {
  SPARKLINE_CONTRACT,
  SPARKLINE_EVENT,
  SPARKLINE_EVENTS,
  SPARKLINE_PROPERTIES,
  SPARKLINE_STYLES,
  SPARKLINE_NON_PROPERTY_FIELDS,
} from './renderers/display/Sparkline.meta'
export type { SparklineEventName, SparklineNonPropertyFieldMeta } from './renderers/display/Sparkline.meta'
export { SPARKLINE_LOCALES } from './renderers/display/Sparkline.locale'
export {
  TIMELINE_CONTRACT,
  TIMELINE_EVENT,
  TIMELINE_EVENTS,
  TIMELINE_PROPERTIES,
  TIMELINE_STYLES,
  TIMELINE_NON_PROPERTY_FIELDS,
} from './renderers/layout/Timeline.meta'
export type { TimelineEventName, TimelineNonPropertyFieldMeta } from './renderers/layout/Timeline.meta'
export { TIMELINE_LOCALES } from './renderers/layout/Timeline.locale'
export {
  SHAPE_CONTRACT,
  SHAPE_EVENT,
  SHAPE_EVENTS,
  SHAPE_PROPERTIES,
  SHAPE_STYLES,
  SHAPE_NON_PROPERTY_FIELDS,
} from './renderers/rest/Shape.meta'
export type { ShapeEventName, ShapeNonPropertyFieldMeta } from './renderers/rest/Shape.meta'
export { SHAPE_EXTRA_LOCALES, SHAPE_LOCALES } from './renderers/rest/Shape.locale'
export {
  SLIDER_CONTRACT,
  SLIDER_EVENT,
  SLIDER_EVENTS,
  SLIDER_PROPERTIES,
  SLIDER_STYLES,
  SLIDER_NON_PROPERTY_FIELDS,
} from './renderers/display/Slider.meta'
export type { SliderEventName, SliderNonPropertyFieldMeta } from './renderers/display/Slider.meta'
export { SLIDER_EXTRA_LOCALES, SLIDER_LOCALES } from './renderers/display/Slider.locale'
export {
  CARD_CONTRACT,
  CARD_EVENT,
  CARD_EVENTS,
  CARD_PROPERTIES,
  CARD_STYLES,
  CARD_NON_PROPERTY_FIELDS,
} from './renderers/Card.meta'
export type { CardEventName, CardNonPropertyFieldMeta } from './renderers/Card.meta'
export { CARD_EXTRA_LOCALES, CARD_LOCALES, CARD_RUNTIME_LOCALES } from './renderers/Card.locale'
export {
  CARDS_ACTIONS,
  CARDS_CONTRACT,
  CARDS_EVENT,
  CARDS_EVENTS,
  CARDS_PROPERTIES,
  CARDS_STYLES,
  CARDS_NON_PROPERTY_FIELDS,
} from './renderers/Cards.meta'
export type { CardsEventName, CardsNonPropertyFieldMeta } from './renderers/Cards.meta'
export { CARDS_EXTRA_LOCALES, CARDS_LOCALES, CARDS_RUNTIME_LOCALES } from './renderers/Cards.locale'
export {
  CAROUSEL_ACTIONS,
  CAROUSEL_CONTRACT,
  CAROUSEL_EVENT,
  CAROUSEL_EVENTS,
  CAROUSEL_PROPERTIES,
  CAROUSEL_STYLES,
  CAROUSEL_NON_PROPERTY_FIELDS,
} from './renderers/display/Carousel.meta'
export type { CarouselEventName, CarouselNonPropertyFieldMeta } from './renderers/display/Carousel.meta'
export { CAROUSEL_EXTRA_LOCALES, CAROUSEL_LOCALES, CAROUSEL_RUNTIME_LOCALES } from './renderers/display/Carousel.locale'
export {
  EACH_CONTRACT,
  EACH_EVENT,
  EACH_EVENTS,
  EACH_PROPERTIES,
  EACH_STYLES,
  EACH_NON_PROPERTY_FIELDS,
} from './renderers/Each.meta'
export type { EachEventName, EachNonPropertyFieldMeta } from './renderers/Each.meta'
export { EACH_EXTRA_LOCALES, EACH_LOCALES, EACH_RUNTIME_LOCALES } from './renderers/Each.locale'
export {
  GRID_NAV_CONTRACT,
  GRID_NAV_EVENT,
  GRID_NAV_EVENTS,
  GRID_NAV_PROPERTIES,
  GRID_NAV_STYLES,
  GRID_NAV_NON_PROPERTY_FIELDS,
} from './renderers/layout/GridNav.meta'
export type { GridNavEventName, GridNavNonPropertyFieldMeta } from './renderers/layout/GridNav.meta'
export { GRID_NAV_EXTRA_LOCALES, GRID_NAV_LOCALES, GRID_NAV_RUNTIME_LOCALES } from './renderers/layout/GridNav.locale'
export {
  LIST_ACTIONS,
  LIST_CONTRACT,
  LIST_EVENT,
  LIST_EVENTS,
  LIST_PROPERTIES,
  LIST_STYLES,
  LIST_NON_PROPERTY_FIELDS,
} from './renderers/List.meta'
export type { ListEventName, ListNonPropertyFieldMeta } from './renderers/List.meta'
export { LIST_EXTRA_LOCALES, LIST_LOCALES, LIST_RUNTIME_LOCALES } from './renderers/List.locale'
export {
  IFRAME_CONTRACT,
  IFRAME_EVENT,
  IFRAME_EVENTS,
  IFRAME_PROPERTIES,
  IFRAME_STYLES,
  IFRAME_NON_PROPERTY_FIELDS,
} from './renderers/display/IFrame.meta'
export type { IframeEventName, IframeNonPropertyFieldMeta } from './renderers/display/IFrame.meta'
export { IFRAME_EXTRA_LOCALES, IFRAME_LOCALES, IFRAME_RUNTIME_LOCALES } from './renderers/display/IFrame.locale'
export {
  IMAGE_ACTIONS,
  IMAGE_CONTRACT,
  IMAGE_EVENT,
  IMAGE_EVENTS,
  IMAGE_PROPERTIES,
  IMAGE_STYLES,
  IMAGE_NON_PROPERTY_FIELDS,
} from './renderers/Image.meta'
export type { ImageEventName, ImageNonPropertyFieldMeta } from './renderers/Image.meta'
export { IMAGE_EXTRA_LOCALES, IMAGE_LOCALES, IMAGE_RUNTIME_LOCALES } from './renderers/Image.locale'
export {
  IMAGES_CONTRACT,
  IMAGES_EVENT,
  IMAGES_EVENTS,
  IMAGES_PROPERTIES,
  IMAGES_STYLES,
  IMAGES_NON_PROPERTY_FIELDS,
} from './renderers/Images.meta'
export type { ImagesEventName, ImagesNonPropertyFieldMeta } from './renderers/Images.meta'
export { IMAGES_EXTRA_LOCALES, IMAGES_LOCALES, IMAGES_RUNTIME_LOCALES } from './renderers/Images.locale'
export {
  LOG_CONTRACT,
  LOG_EVENT,
  LOG_EVENTS,
  LOG_PROPERTIES,
  LOG_STYLES,
  LOG_NON_PROPERTY_FIELDS,
} from './renderers/rest/Log.meta'
export type { LogEventName, LogNonPropertyFieldMeta } from './renderers/rest/Log.meta'
export { LOG_EXTRA_LOCALES, LOG_LOCALES, LOG_RUNTIME_LOCALES } from './renderers/rest/Log.locale'
export {
  OFFICE_VIEWER_CONTRACT,
  OFFICE_VIEWER_EVENT,
  OFFICE_VIEWER_EVENTS,
  OFFICE_VIEWER_PROPERTIES,
  OFFICE_VIEWER_STYLES,
  OFFICE_VIEWER_NON_PROPERTY_FIELDS,
} from './renderers/display/OfficeViewer.meta'
export type {
  OfficeViewerEventName,
  OfficeViewerNonPropertyFieldMeta,
} from './renderers/display/OfficeViewer.meta'
export {
  OFFICE_VIEWER_EXTRA_LOCALES,
  OFFICE_VIEWER_LOCALES,
  OFFICE_VIEWER_RUNTIME_LOCALES,
} from './renderers/display/OfficeViewer.locale'
export {
  PDF_VIEWER_CONTRACT,
  PDF_VIEWER_EVENT,
  PDF_VIEWER_EVENTS,
  PDF_VIEWER_PROPERTIES,
  PDF_VIEWER_STYLES,
  PDF_VIEWER_NON_PROPERTY_FIELDS,
} from './renderers/display/PdfViewer.meta'
export type { PdfViewerEventName, PdfViewerNonPropertyFieldMeta } from './renderers/display/PdfViewer.meta'
export {
  PDF_VIEWER_EXTRA_LOCALES,
  PDF_VIEWER_LOCALES,
  PDF_VIEWER_RUNTIME_LOCALES,
} from './renderers/display/PdfViewer.locale'
export {
  VIDEO_CONTRACT,
  VIDEO_EVENT,
  VIDEO_EVENTS,
  VIDEO_PROPERTIES,
  VIDEO_STYLES,
  VIDEO_NON_PROPERTY_FIELDS,
} from './renderers/display/Video.meta'
export type { VideoEventName, VideoNonPropertyFieldMeta } from './renderers/display/Video.meta'
export { VIDEO_EXTRA_LOCALES, VIDEO_LOCALES, VIDEO_RUNTIME_LOCALES } from './renderers/display/Video.locale'
export {
  ALERT_CONTRACT,
  ALERT_EVENT,
  ALERT_PROPERTIES,
  ALERT_STYLES,
  ALERT_EVENTS,
  ALERT_NON_PROPERTY_FIELDS,
} from './renderers/Alert.meta'
export type { AlertEventName, AlertNonPropertyFieldMeta } from './renderers/Alert.meta'
export { ALERT_LOCALES } from './renderers/Alert.locale'
export {
  DIALOG_CONTRACT,
  DIALOG_EVENT,
  DIALOG_PROPERTIES,
  DIALOG_STYLES,
  DIALOG_EVENTS,
  DIALOG_ACTIONS,
  DIALOG_NON_PROPERTY_FIELDS,
} from './renderers/Dialog.meta'
export type { DialogEventName, DialogNonPropertyFieldMeta } from './renderers/Dialog.meta'
export { DIALOG_LOCALES } from './renderers/Dialog.locale'
export {
  DRAWER_CONTRACT,
  DRAWER_EVENT,
  DRAWER_PROPERTIES,
  DRAWER_STYLES,
  DRAWER_EVENTS,
  DRAWER_ACTIONS,
  DRAWER_NON_PROPERTY_FIELDS,
} from './renderers/Drawer.meta'
export type { DrawerEventName, DrawerNonPropertyFieldMeta } from './renderers/Drawer.meta'
export { DRAWER_LOCALES } from './renderers/Drawer.locale'
export {
  PAGE_CONTRACT,
  PAGE_EVENT,
  PAGE_PROPERTIES,
  PAGE_STYLES,
  PAGE_EVENTS,
  PAGE_ACTIONS,
  PAGE_NON_PROPERTY_FIELDS,
} from './renderers/Page.meta'
export type { PageEventName, PageNonPropertyFieldMeta } from './renderers/Page.meta'
export { PAGE_LOCALES, PAGE_RUNTIME_LOCALES } from './renderers/Page.locale'
export {
  SERVICE_CONTRACT,
  SERVICE_EVENT,
  SERVICE_PROPERTIES,
  SERVICE_STYLES,
  SERVICE_EVENTS,
  SERVICE_ACTIONS,
  SERVICE_NON_PROPERTY_FIELDS,
} from './renderers/Service.meta'
export type { ServiceEventName, ServiceNonPropertyFieldMeta } from './renderers/Service.meta'
export { SERVICE_LOCALES, SERVICE_RUNTIME_LOCALES } from './renderers/Service.locale'
export {
  APP_CONTRACT,
  APP_EVENT,
  APP_PROPERTIES,
  APP_STYLES,
  APP_EVENTS,
  APP_ACTIONS,
  APP_NON_PROPERTY_FIELDS,
} from './renderers/layout/App.meta'
export type { AppEventName, AppNonPropertyFieldMeta } from './renderers/layout/App.meta'
export { APP_LOCALES, APP_RUNTIME_LOCALES } from './renderers/layout/App.locale'
export {
  TABLE_CONTRACT,
  TABLE_EVENT,
  TABLE_PROPERTIES,
  TABLE_STYLES,
  TABLE_EVENTS,
  TABLE_ACTIONS,
  TABLE_NON_PROPERTY_FIELDS,
} from './renderers/Table.meta'
export type { TableEventName, TableNonPropertyFieldMeta } from './renderers/Table.meta'
export { TABLE_LOCALES, TABLE_RUNTIME_LOCALES } from './renderers/Table.locale'
export {
  TABLE2_CONTRACT,
  TABLE2_EVENT,
  TABLE2_PROPERTIES,
  TABLE2_STYLES,
  TABLE2_EVENTS,
  TABLE2_ACTIONS,
  TABLE2_NON_PROPERTY_FIELDS,
} from './renderers/data/Table2.meta'
export type { Table2EventName, Table2NonPropertyFieldMeta } from './renderers/data/Table2.meta'
export { TABLE2_LOCALES, TABLE2_RUNTIME_LOCALES } from './renderers/data/Table2.locale'
export {
  TABLE_VIEW_CONTRACT,
  TABLE_VIEW_EVENT,
  TABLE_VIEW_PROPERTIES,
  TABLE_VIEW_STYLES,
  TABLE_VIEW_EVENTS,
  TABLE_VIEW_NON_PROPERTY_FIELDS,
} from './renderers/rest/TableView.meta'
export type { TableViewEventName, TableViewNonPropertyFieldMeta } from './renderers/rest/TableView.meta'
export { TABLE_VIEW_LOCALES } from './renderers/rest/TableView.locale'
export {
  CRUD_CONTRACT,
  CRUD_EVENT,
  CRUD_PROPERTIES,
  CRUD_STYLES,
  CRUD_EVENTS,
  CRUD_ACTIONS,
  CRUD_NON_PROPERTY_FIELDS,
} from './renderers/CRUD.meta'
export type { CrudEventName, CrudNonPropertyFieldMeta } from './renderers/CRUD.meta'
export { CRUD_LOCALES, CRUD_RUNTIME_LOCALES } from './renderers/CRUD.locale'
export {
  EDITOR_CONTRACT,
  EDITOR_EVENT,
  EDITOR_PROPERTIES,
  EDITOR_STYLES,
  EDITOR_EVENTS,
  EDITOR_NON_PROPERTY_FIELDS,
} from './renderers/form/Editor.meta'
export type { EditorEventName, EditorNonPropertyFieldMeta } from './renderers/form/Editor.meta'
export { EDITOR_LOCALES, EDITOR_RUNTIME_LOCALES } from './renderers/form/Editor.locale'
export {
  DIFF_EDITOR_CONTRACT,
  DIFF_EDITOR_EVENT,
  DIFF_EDITOR_PROPERTIES,
  DIFF_EDITOR_STYLES,
  DIFF_EDITOR_EVENTS,
  DIFF_EDITOR_NON_PROPERTY_FIELDS,
} from './renderers/form/DiffEditor.meta'
export type { DiffEditorEventName, DiffEditorNonPropertyFieldMeta } from './renderers/form/DiffEditor.meta'
export { DIFF_EDITOR_LOCALES } from './renderers/form/DiffEditor.locale'
export {
  INPUT_RICH_TEXT_CONTRACT,
  INPUT_RICH_TEXT_PROPERTIES,
  INPUT_RICH_TEXT_STYLES,
  INPUT_RICH_TEXT_EVENTS,
  INPUT_RICH_TEXT_NON_PROPERTY_FIELDS,
} from './renderers/form/InputRichText.meta'
export type { InputRichTextNonPropertyFieldMeta } from './renderers/form/InputRichText.meta'
export { INPUT_RICH_TEXT_LOCALES, INPUT_RICH_TEXT_RUNTIME_LOCALES } from './renderers/form/InputRichText.locale'
export {
  INPUT_FILE_CONTRACT,
  INPUT_FILE_EVENT,
  INPUT_FILE_PROPERTIES,
  INPUT_FILE_STYLES,
  INPUT_FILE_EVENTS,
  INPUT_FILE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputFile.meta'
export type { InputFileEventName, InputFileNonPropertyFieldMeta } from './renderers/form/InputFile.meta'
export { INPUT_FILE_LOCALES, INPUT_FILE_RUNTIME_LOCALES } from './renderers/form/InputFile.locale'
export {
  INPUT_IMAGE_CONTRACT,
  INPUT_IMAGE_EVENT,
  INPUT_IMAGE_PROPERTIES,
  INPUT_IMAGE_STYLES,
  INPUT_IMAGE_EVENTS,
  INPUT_IMAGE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputImage.meta'
export type { InputImageEventName, InputImageNonPropertyFieldMeta } from './renderers/form/InputImage.meta'
export { INPUT_IMAGE_LOCALES, INPUT_IMAGE_RUNTIME_LOCALES } from './renderers/form/InputImage.locale'
export {
  INPUT_EXCEL_CONTRACT,
  INPUT_EXCEL_EVENT,
  INPUT_EXCEL_PROPERTIES,
  INPUT_EXCEL_STYLES,
  INPUT_EXCEL_EVENTS,
  INPUT_EXCEL_ACTIONS,
  INPUT_EXCEL_NON_PROPERTY_FIELDS,
} from './renderers/form/InputExcel.meta'
export type { InputExcelEventName, InputExcelNonPropertyFieldMeta } from './renderers/form/InputExcel.meta'
export { INPUT_EXCEL_LOCALES, INPUT_EXCEL_RUNTIME_LOCALES } from './renderers/form/InputExcel.locale'
export {
  COMBO_CONTRACT,
  COMBO_EVENT,
  COMBO_PROPERTIES,
  COMBO_STYLES,
  COMBO_EVENTS,
  COMBO_ACTIONS,
  COMBO_NON_PROPERTY_FIELDS,
} from './renderers/form/Combo.meta'
export type { ComboEventName, ComboNonPropertyFieldMeta } from './renderers/form/Combo.meta'
export { COMBO_LOCALES } from './renderers/form/Combo.locale'
export {
  INPUT_KV_CONTRACT,
  INPUT_KV_PROPERTIES,
  INPUT_KV_STYLES,
  INPUT_KV_EVENTS,
  INPUT_KV_ACTIONS,
  INPUT_KV_NON_PROPERTY_FIELDS,
} from './renderers/form/InputKv.meta'
export type { InputKvNonPropertyFieldMeta } from './renderers/form/InputKv.meta'
export { INPUT_KV_LOCALES } from './renderers/form/InputKv.locale'
export {
  INPUT_KVS_CONTRACT,
  INPUT_KVS_PROPERTIES,
  INPUT_KVS_STYLES,
  INPUT_KVS_EVENTS,
  INPUT_KVS_ACTIONS,
  INPUT_KVS_NON_PROPERTY_FIELDS,
} from './renderers/form/InputKvs.meta'
export type { InputKvsNonPropertyFieldMeta } from './renderers/form/InputKvs.meta'
export { INPUT_KVS_LOCALES } from './renderers/form/InputKvs.locale'
export {
  KEY_VALUE_SHARED_SPECS,
  INPUT_KV_SPECIFIC_SPECS,
  INPUT_KVS_SPECIFIC_SPECS,
  INPUT_KV_TOTAL_SPECS,
  INPUT_KVS_TOTAL_SPECS,
  KEY_VALUE_EVENT,
  createKeyValueProperties,
  createKeyValueEvents,
  createKeyValueActions,
  createKeyValueLocaleEntries,
} from './renderers/form/key-value-properties'
export type {
  KeyValuePropertySpec,
  KeyValueEventName,
  KeyValueLocaleEntries,
} from './renderers/form/key-value-properties'
export {
  CONDITION_BUILDER_CONTRACT,
  CONDITION_BUILDER_EVENT,
  CONDITION_BUILDER_PROPERTIES,
  CONDITION_BUILDER_STYLES,
  CONDITION_BUILDER_EVENTS,
  CONDITION_BUILDER_ACTIONS,
  CONDITION_BUILDER_NON_PROPERTY_FIELDS,
} from './renderers/form/ConditionBuilder.meta'
export type { ConditionBuilderNonPropertyFieldMeta } from './renderers/form/ConditionBuilder.meta'
export { CONDITION_BUILDER_LOCALES } from './renderers/form/ConditionBuilder.locale'
export {
  JSON_SCHEMA_CONTRACT,
  JSON_SCHEMA_EVENT,
  JSON_SCHEMA_OWN_SPECS,
  JSON_SCHEMA_PROPERTIES,
  JSON_SCHEMA_STYLES,
  JSON_SCHEMA_EVENTS,
  JSON_SCHEMA_NON_PROPERTY_FIELDS,
} from './renderers/form/JsonSchema.meta'
export type { JsonSchemaNonPropertyFieldMeta } from './renderers/form/JsonSchema.meta'
export { JSON_SCHEMA_LOCALES, JSON_SCHEMA_RUNTIME_LOCALES } from './renderers/form/JsonSchema.locale'
export {
  JSON_SCHEMA_EDITOR_CONTRACT,
  JSON_SCHEMA_EDITOR_EVENT,
  JSON_SCHEMA_EDITOR_OWN_SPECS,
  JSON_SCHEMA_EDITOR_PROPERTIES,
  JSON_SCHEMA_EDITOR_STYLES,
  JSON_SCHEMA_EDITOR_EVENTS,
  JSON_SCHEMA_EDITOR_NON_PROPERTY_FIELDS,
} from './renderers/form/JsonSchemaEditor.meta'
export type { JsonSchemaEditorNonPropertyFieldMeta } from './renderers/form/JsonSchemaEditor.meta'
export {
  JSON_SCHEMA_EDITOR_LOCALES,
  JSON_SCHEMA_EDITOR_RUNTIME_LOCALES,
} from './renderers/form/JsonSchemaEditor.locale'
export {
  JSON_SCHEMA_SHARED_SPECS,
  createJsonSchemaProperties,
  createJsonSchemaLocaleEntries,
} from './renderers/form/json-schema-properties'
export type { JsonSchemaPropertySpec, JsonSchemaLocaleEntries } from './renderers/form/json-schema-properties'
export {
  INPUT_TABLE_CONTRACT,
  INPUT_TABLE_EVENT,
  INPUT_TABLE_PROPERTIES,
  INPUT_TABLE_STYLES,
  INPUT_TABLE_EVENTS,
  INPUT_TABLE_ACTIONS,
  INPUT_TABLE_NON_PROPERTY_FIELDS,
} from './renderers/form/InputTable.meta'
export type { InputTableEventName, InputTableNonPropertyFieldMeta } from './renderers/form/InputTable.meta'
export { INPUT_TABLE_LOCALES, INPUT_TABLE_RUNTIME_LOCALES } from './renderers/form/InputTable.locale'
export {
  WIZARD_CONTRACT,
  WIZARD_EVENT,
  WIZARD_PROPERTIES,
  WIZARD_STYLES,
  WIZARD_EVENTS,
  WIZARD_ACTIONS,
  WIZARD_NON_PROPERTY_FIELDS,
} from './renderers/Wizard.meta'
export type { WizardEventName, WizardNonPropertyFieldMeta } from './renderers/Wizard.meta'
export { WIZARD_LOCALES, WIZARD_RUNTIME_LOCALES } from './renderers/Wizard.locale'
export {
  UPLOAD_SHARED_RUNTIME_LOCALES,
  UPLOAD_FILE_EVENT,
  UPLOAD_FILE_ACTIONS,
  UPLOAD_IMAGE_ACTIONS,
  createUploadOwnProperties,
  createUploadProperties,
  createUploadEvents,
  createUploadLocales,
} from './renderers/form/upload-properties'
export type { UploadKind, UploadFileEventName } from './renderers/form/upload-properties'
export {
  TABLE_COLUMN_FIELD_SPECS,
  TABLE_COLUMNS_EDITOR_FIELD_KEYS,
  TABLE_VIEW_COLUMN_CAPACITIES,
  TABLE_VIEW_ROW_CAPACITIES,
  TABLE_VIEW_CELL_CAPACITIES,
  TABLE_VIEW_CAPACITY_SPECS,
  tableColumnFieldSpec,
  tableColumnsEditorFields,
  createTableColumnsProperty,
  createTableColumnLocalePair,
  createTableViewColumnLocalePair,
} from './renderers/table-column-properties'
export type {
  TableColumnFieldSpec,
  TableColumnFieldOptionSpec,
  TableViewFieldCapacitySpec,
} from './renderers/table-column-properties'
export {
  SPINNER_CONTRACT,
  SPINNER_EVENT,
  SPINNER_PROPERTIES,
  SPINNER_STYLES,
  SPINNER_EVENTS,
  SPINNER_NON_PROPERTY_FIELDS,
} from './renderers/Spinner.meta'
export type { SpinnerEventName, SpinnerNonPropertyFieldMeta } from './renderers/Spinner.meta'
export { SPINNER_LOCALES } from './renderers/Spinner.locale'
export {
  AVATAR_CONTRACT,
  AVATAR_EVENT,
  AVATAR_PROPERTIES,
  AVATAR_STYLES,
  AVATAR_EVENTS,
  AVATAR_NON_PROPERTY_FIELDS,
} from './renderers/Avatar.meta'
export type { AvatarEventName, AvatarNonPropertyFieldMeta } from './renderers/Avatar.meta'
export { AVATAR_LOCALES } from './renderers/Avatar.locale'
export {
  TOAST_CONTRACT,
  TOAST_EVENT,
  TOAST_PROPERTIES,
  TOAST_STYLES,
  TOAST_EVENTS,
  TOAST_NON_PROPERTY_FIELDS,
} from './renderers/Toast.meta'
export type { ToastNonPropertyFieldMeta } from './renderers/Toast.meta'
export { TOAST_LOCALES } from './renderers/Toast.locale'
export {
  BADGE_CONTRACT,
  BADGE_EVENT,
  BADGE_PROPERTIES,
  BADGE_STYLES,
  BADGE_EVENTS,
  BADGE_NON_PROPERTY_FIELDS,
} from './renderers/Badge.meta'
export type { BadgeNonPropertyFieldMeta } from './renderers/Badge.meta'
export { BADGE_LOCALES } from './renderers/Badge.locale'
export {
  AUDIO_CONTRACT,
  AUDIO_EVENT,
  AUDIO_PROPERTIES,
  AUDIO_STYLES,
  AUDIO_EVENTS,
  AUDIO_NON_PROPERTY_FIELDS,
} from './renderers/display/Audio.meta'
export type { AudioEventName, AudioNonPropertyFieldMeta } from './renderers/display/Audio.meta'
export { AUDIO_LOCALES } from './renderers/display/Audio.locale'
export {
  TASKS_CONTRACT,
  TASKS_EVENT,
  TASKS_PROPERTIES,
  TASKS_STYLES,
  TASKS_EVENTS,
  TASKS_NON_PROPERTY_FIELDS,
} from './renderers/rest/Tasks.meta'
export type { TasksEventName, TasksNonPropertyFieldMeta } from './renderers/rest/Tasks.meta'
export { TASKS_LOCALES, TASKS_RUNTIME_LOCALES } from './renderers/rest/Tasks.locale'
export {
  WEB_COMPONENT_CONTRACT,
  WEB_COMPONENT_EVENT,
  WEB_COMPONENT_PROPERTIES,
  WEB_COMPONENT_STYLES,
  WEB_COMPONENT_EVENTS,
  WEB_COMPONENT_NON_PROPERTY_FIELDS,
} from './renderers/rest/WebComponent.meta'
export type {
  WebComponentEventName,
  WebComponentNonPropertyFieldMeta,
} from './renderers/rest/WebComponent.meta'
export { WEB_COMPONENT_LOCALES } from './renderers/rest/WebComponent.locale'
export {
  VAMIS_EMBED_CONTRACT,
  VAMIS_EMBED_EVENT,
  VAMIS_EMBED_PROPERTIES,
  VAMIS_EMBED_STYLES,
  VAMIS_EMBED_EVENTS,
  VAMIS_EMBED_NON_PROPERTY_FIELDS,
} from './renderers/rest/VamisEmbed.meta'
export type {
  VamisEmbedEventName,
  VamisEmbedNonPropertyFieldMeta,
} from './renderers/rest/VamisEmbed.meta'
export { VAMIS_EMBED_LOCALES } from './renderers/rest/VamisEmbed.locale'
export {
  createTransferCoreProperties,
  createTransferCoreLocaleEntries,
  createTransferPickerTriggerProperties,
  createTransferPickerTriggerLocaleEntries,
  TRANSFER_RUNTIME_LOCALES,
} from './renderers/form/transfer-properties'
export {
  INPUT_TAG_CONTRACT,
  INPUT_TAG_PROPERTIES,
  INPUT_TAG_STYLES,
  INPUT_TAG_EVENTS,
  INPUT_TAG_EVENT,
  INPUT_TAG_NON_PROPERTY_FIELDS,
} from './renderers/form/InputTag.meta'
export type { InputTagNonPropertyFieldMeta } from './renderers/form/InputTag.meta'
export { INPUT_TAG_LOCALES } from './renderers/form/InputTag.locale'
export {
  CHART_RADIOS_CONTRACT,
  CHART_RADIOS_PROPERTIES,
  CHART_RADIOS_STYLES,
  CHART_RADIOS_EVENTS,
  CHART_RADIOS_EVENT,
  CHART_RADIOS_NON_PROPERTY_FIELDS,
} from './renderers/form/ChartRadios.meta'
export type { ChartRadiosNonPropertyFieldMeta } from './renderers/form/ChartRadios.meta'
export { CHART_RADIOS_LOCALES } from './renderers/form/ChartRadios.locale'
export {
  LIST_SELECT_CONTRACT,
  LIST_SELECT_PROPERTIES,
  LIST_SELECT_STYLES,
  LIST_SELECT_EVENTS,
  LIST_SELECT_EVENT,
  LIST_SELECT_NON_PROPERTY_FIELDS,
} from './renderers/form/ListSelect.meta'
export type { ListSelectNonPropertyFieldMeta } from './renderers/form/ListSelect.meta'
export { LIST_SELECT_LOCALES, LIST_SELECT_RUNTIME_LOCALES } from './renderers/form/ListSelect.locale'
export {
  BUTTON_GROUP_SELECT_CONTRACT,
  BUTTON_GROUP_SELECT_PROPERTIES,
  BUTTON_GROUP_SELECT_STYLES,
  BUTTON_GROUP_SELECT_EVENTS,
  BUTTON_GROUP_SELECT_EVENT,
  BUTTON_GROUP_SELECT_NON_PROPERTY_FIELDS,
} from './renderers/form/ButtonGroupSelect.meta'
export type { ButtonGroupSelectNonPropertyFieldMeta } from './renderers/form/ButtonGroupSelect.meta'
export { BUTTON_GROUP_SELECT_LOCALES } from './renderers/form/ButtonGroupSelect.locale'
export {
  RADIOS_CONTRACT,
  RADIOS_PROPERTIES,
  RADIOS_STYLES,
  RADIOS_EVENTS,
  RADIOS_EVENT,
  RADIOS_NON_PROPERTY_FIELDS,
} from './renderers/form/Radios.meta'
export type { RadiosNonPropertyFieldMeta } from './renderers/form/Radios.meta'
export { RADIOS_LOCALES } from './renderers/form/Radios.locale'
export {
  CHECKBOXES_CONTRACT,
  CHECKBOXES_PROPERTIES,
  CHECKBOXES_STYLES,
  CHECKBOXES_EVENTS,
  CHECKBOXES_EVENT,
  CHECKBOXES_NON_PROPERTY_FIELDS,
} from './renderers/form/Checkboxes.meta'
export type { CheckboxesNonPropertyFieldMeta } from './renderers/form/Checkboxes.meta'
export { CHECKBOXES_LOCALES } from './renderers/form/Checkboxes.locale'
export {
  createOptionValueProperties,
  createOptionReadOnlyProperties,
  optionsValueDataSchema,
  optionConfirmDataSchema,
} from './renderers/options-contract-shared'
export { selectContractProperties, selectContractEvents } from './component-contract'
export type {
  ComponentActionContract,
  ComponentContract,
  ComponentContractDiagnostic,
  ComponentContractEntry,
  ComponentContractLocaleLookup,
  ComponentContractLookup,
  ComponentContractScalar,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentSlotContract,
  ComponentStyleContract,
} from './component-contract'

interface IndexedContract {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
}

const DEFAULT_ENTRIES: ComponentContractEntry[] = [
  { contract: ACTION_CONTRACT, locales: ACTION_EVENT_LOCALES },
  { contract: DIVIDER_CONTRACT, locales: DIVIDER_EVENT_LOCALES },
  { contract: INPUT_TEXT_CONTRACT, locales: INPUT_TEXT_CONTRACT_LOCALES },
  { contract: FORM_ITEM_CONTRACT, locales: FORM_ITEM_LOCALES },
  { contract: OPTIONS_CONTRACT, locales: OPTIONS_LOCALES },
  { contract: CONTROL_CONTRACT, locales: CONTROL_LOCALES },
  { contract: CONTAINER_CONTRACT, locales: CONTAINER_LOCALES },
  { contract: FLEX_CONTRACT, locales: FLEX_LOCALES },
  { contract: GRID_CONTRACT, locales: GRID_LOCALES },
  { contract: GRID_2D_CONTRACT, locales: GRID_2D_LOCALES },
  { contract: HBOX_CONTRACT, locales: HBOX_LOCALES },
  { contract: WRAPPER_CONTRACT, locales: WRAPPER_LOCALES },
  { contract: SWITCH_CONTAINER_CONTRACT, locales: SWITCH_CONTAINER_LOCALES },
  { contract: PANEL_CONTRACT, locales: PANEL_LOCALES },
  { contract: PAGINATION_WRAPPER_CONTRACT, locales: PAGINATION_WRAPPER_LOCALES },
  { contract: PAGINATION_CONTRACT, locales: PAGINATION_LOCALES },
  { contract: COLLAPSE_CONTRACT, locales: COLLAPSE_LOCALES },
  { contract: COLLAPSE_GROUP_CONTRACT, locales: COLLAPSE_GROUP_LOCALES },
  { contract: PORTLET_CONTRACT, locales: PORTLET_LOCALES },
  { contract: TABS_CONTRACT, locales: TABS_LOCALES },
  { contract: BUTTON_GROUP_CONTRACT, locales: BUTTON_GROUP_LOCALES },
  { contract: BUTTON_TOOLBAR_CONTRACT, locales: BUTTON_TOOLBAR_LOCALES },
  { contract: BREADCRUMB_CONTRACT, locales: BREADCRUMB_LOCALES },
  { contract: ANCHOR_NAV_CONTRACT, locales: ANCHOR_NAV_LOCALES },
  { contract: TOOLTIP_WRAPPER_CONTRACT, locales: TOOLTIP_WRAPPER_LOCALES },
  { contract: POP_OVER_CONTRACT, locales: POP_OVER_LOCALES },
  { contract: CUSTOM_CONTRACT, locales: CUSTOM_LOCALES },
  { contract: DROPDOWN_BUTTON_CONTRACT, locales: DROPDOWN_BUTTON_LOCALES },
  { contract: NAV_CONTRACT, locales: NAV_LOCALES },
  { contract: GROUP_CONTRACT, locales: GROUP_LOCALES },
  { contract: FIELD_SET_CONTRACT, locales: FIELD_SET_LOCALES },
  { contract: FORM_CONTRACT, locales: FORM_LOCALES },
  { contract: HIDDEN_CONTRACT, locales: HIDDEN_LOCALES },
  { contract: UUID_CONTRACT, locales: UUID_LOCALES },
  { contract: INPUT_COLOR_CONTRACT, locales: INPUT_COLOR_LOCALES },
  { contract: RADIO_CONTRACT, locales: RADIO_LOCALES },
  { contract: STATIC_CONTRACT, locales: STATIC_LOCALES },
  { contract: CHECKBOX_CONTRACT, locales: CHECKBOX_LOCALES },
  { contract: SWITCH_CONTRACT, locales: SWITCH_LOCALES },
  { contract: TEXTAREA_CONTRACT, locales: TEXTAREA_LOCALES },
  { contract: INPUT_NUMBER_CONTRACT, locales: INPUT_NUMBER_LOCALES },
  { contract: FORMULA_CONTRACT, locales: FORMULA_LOCALES },
  { contract: INPUT_FORMULA_CONTRACT, locales: INPUT_FORMULA_LOCALES },
  { contract: INPUT_SUB_FORM_CONTRACT, locales: INPUT_SUB_FORM_LOCALES },
  { contract: INPUT_SIGNATURE_CONTRACT, locales: INPUT_SIGNATURE_LOCALES },
  { contract: INPUT_VERIFICATION_CODE_CONTRACT, locales: INPUT_VERIFICATION_CODE_LOCALES },
  { contract: INPUT_RANGE_CONTRACT, locales: INPUT_RANGE_LOCALES },
  { contract: INPUT_RATING_CONTRACT, locales: INPUT_RATING_LOCALES },
  { contract: INPUT_REPEAT_CONTRACT, locales: INPUT_REPEAT_LOCALES },
  { contract: INPUT_GROUP_CONTRACT, locales: INPUT_GROUP_LOCALES },
  { contract: INPUT_ARRAY_CONTRACT, locales: INPUT_ARRAY_LOCALES },
  { contract: SELECT_CONTRACT, locales: SELECT_LOCALES },
  { contract: CHECKBOXES_CONTRACT, locales: CHECKBOXES_LOCALES },
  { contract: RADIOS_CONTRACT, locales: RADIOS_LOCALES },
  { contract: BUTTON_GROUP_SELECT_CONTRACT, locales: BUTTON_GROUP_SELECT_LOCALES },
  { contract: LIST_SELECT_CONTRACT, locales: LIST_SELECT_LOCALES },
  { contract: CHART_RADIOS_CONTRACT, locales: CHART_RADIOS_LOCALES },
  { contract: INPUT_TAG_CONTRACT, locales: INPUT_TAG_LOCALES },
  { contract: MATRIX_CHECKBOXES_CONTRACT, locales: MATRIX_CHECKBOXES_LOCALES },
  { contract: PICKER_CONTRACT, locales: PICKER_LOCALES },
  { contract: INPUT_CITY_CONTRACT, locales: INPUT_CITY_LOCALES },
  { contract: INPUT_TREE_CONTRACT, locales: INPUT_TREE_LOCALES },
  { contract: TREE_SELECT_CONTRACT, locales: TREE_SELECT_LOCALES },
  { contract: NESTED_SELECT_CONTRACT, locales: NESTED_SELECT_LOCALES },
  { contract: CHAINED_SELECT_CONTRACT, locales: CHAINED_SELECT_LOCALES },
  { contract: LOCATION_PICKER_CONTRACT, locales: LOCATION_PICKER_LOCALES },
  { contract: TRANSFER_CONTRACT, locales: TRANSFER_LOCALES },
  { contract: TRANSFER_PICKER_CONTRACT, locales: TRANSFER_PICKER_LOCALES },
  { contract: TABS_TRANSFER_CONTRACT, locales: TABS_TRANSFER_LOCALES },
  { contract: TABS_TRANSFER_PICKER_CONTRACT, locales: TABS_TRANSFER_PICKER_LOCALES },
  { contract: INPUT_DATE_CONTRACT, locales: INPUT_DATE_LOCALES },
  { contract: INPUT_MONTH_CONTRACT, locales: INPUT_MONTH_LOCALES },
  { contract: INPUT_QUARTER_CONTRACT, locales: INPUT_QUARTER_LOCALES },
  { contract: INPUT_YEAR_CONTRACT, locales: INPUT_YEAR_LOCALES },
  { contract: INPUT_DATE_RANGE_CONTRACT, locales: INPUT_DATE_RANGE_LOCALES },
  { contract: INPUT_MONTH_RANGE_CONTRACT, locales: INPUT_MONTH_RANGE_LOCALES },
  { contract: INPUT_QUARTER_RANGE_CONTRACT, locales: INPUT_QUARTER_RANGE_LOCALES },
  { contract: INPUT_TIME_RANGE_CONTRACT, locales: INPUT_TIME_RANGE_LOCALES },
  { contract: INPUT_YEAR_RANGE_CONTRACT, locales: INPUT_YEAR_RANGE_LOCALES },
  { contract: TPL_CONTRACT, locales: TPL_LOCALES },
  { contract: CODE_CONTRACT, locales: CODE_LOCALES },
  { contract: JSON_CONTRACT, locales: JSON_LOCALES },
  { contract: MARKDOWN_CONTRACT, locales: MARKDOWN_LOCALES },
  { contract: LINK_CONTRACT, locales: LINK_LOCALES },
  { contract: MAPPING_CONTRACT, locales: MAPPING_LOCALES },
  { contract: REMARK_CONTRACT, locales: REMARK_LOCALES },
  { contract: SEARCH_BOX_CONTRACT, locales: SEARCH_BOX_LOCALES },
  { contract: DATE_DISPLAY_CONTRACT, locales: DATE_DISPLAY_LOCALES },
  { contract: DATETIME_DISPLAY_CONTRACT, locales: DATETIME_DISPLAY_LOCALES },
  { contract: TIME_DISPLAY_CONTRACT, locales: TIME_DISPLAY_LOCALES },
  { contract: MONTH_DISPLAY_CONTRACT, locales: MONTH_DISPLAY_LOCALES },
  { contract: COLOR_CONTRACT, locales: COLOR_LOCALES },
  { contract: NUMBER_CONTRACT, locales: NUMBER_LOCALES },
  { contract: ICON_CONTRACT, locales: ICON_LOCALES },
  { contract: PROGRESS_CONTRACT, locales: PROGRESS_LOCALES },
  { contract: QRCODE_CONTRACT, locales: QRCODE_LOCALES },
  { contract: BARCODE_CONTRACT, locales: BARCODE_LOCALES },
  { contract: STATUS_CONTRACT, locales: STATUS_LOCALES },
  { contract: TAG_CONTRACT, locales: TAG_LOCALES },
  { contract: CALENDAR_CONTRACT, locales: CALENDAR_LOCALES },
  { contract: CHART_CONTRACT, locales: CHART_LOCALES },
  { contract: STEPS_CONTRACT, locales: STEPS_LOCALES },
  { contract: PROPERTY_CONTRACT, locales: PROPERTY_LOCALES },
  { contract: SPARKLINE_CONTRACT, locales: SPARKLINE_LOCALES },
  { contract: TIMELINE_CONTRACT, locales: TIMELINE_LOCALES },
  { contract: SHAPE_CONTRACT, locales: SHAPE_LOCALES },
  { contract: SLIDER_CONTRACT, locales: SLIDER_LOCALES },
  { contract: CARD_CONTRACT, locales: CARD_LOCALES },
  { contract: CARDS_CONTRACT, locales: CARDS_LOCALES },
  { contract: CAROUSEL_CONTRACT, locales: CAROUSEL_LOCALES },
  { contract: EACH_CONTRACT, locales: EACH_LOCALES },
  { contract: GRID_NAV_CONTRACT, locales: GRID_NAV_LOCALES },
  { contract: LIST_CONTRACT, locales: LIST_LOCALES },
  { contract: IFRAME_CONTRACT, locales: IFRAME_LOCALES },
  { contract: IMAGE_CONTRACT, locales: IMAGE_LOCALES },
  { contract: IMAGES_CONTRACT, locales: IMAGES_LOCALES },
  { contract: LOG_CONTRACT, locales: LOG_LOCALES },
  { contract: OFFICE_VIEWER_CONTRACT, locales: OFFICE_VIEWER_LOCALES },
  { contract: PDF_VIEWER_CONTRACT, locales: PDF_VIEWER_LOCALES },
  { contract: VIDEO_CONTRACT, locales: VIDEO_LOCALES },
  { contract: ALERT_CONTRACT, locales: ALERT_LOCALES },
  { contract: SPINNER_CONTRACT, locales: SPINNER_LOCALES },
  { contract: AVATAR_CONTRACT, locales: AVATAR_LOCALES },
  { contract: TOAST_CONTRACT, locales: TOAST_LOCALES },
  { contract: BADGE_CONTRACT, locales: BADGE_LOCALES },
  { contract: AUDIO_CONTRACT, locales: AUDIO_LOCALES },
  { contract: TASKS_CONTRACT, locales: TASKS_LOCALES },
  { contract: WEB_COMPONENT_CONTRACT, locales: WEB_COMPONENT_LOCALES },
  { contract: VAMIS_EMBED_CONTRACT, locales: VAMIS_EMBED_LOCALES },
  { contract: DIALOG_CONTRACT, locales: DIALOG_LOCALES },
  { contract: DRAWER_CONTRACT, locales: DRAWER_LOCALES },
  { contract: PAGE_CONTRACT, locales: PAGE_LOCALES },
  { contract: SERVICE_CONTRACT, locales: SERVICE_LOCALES },
  { contract: APP_CONTRACT, locales: APP_LOCALES },
  { contract: TABLE_CONTRACT, locales: TABLE_LOCALES },
  { contract: TABLE2_CONTRACT, locales: TABLE2_LOCALES },
  { contract: TABLE_VIEW_CONTRACT, locales: TABLE_VIEW_LOCALES },
  { contract: CRUD_CONTRACT, locales: CRUD_LOCALES },
  { contract: EDITOR_CONTRACT, locales: EDITOR_LOCALES },
  { contract: DIFF_EDITOR_CONTRACT, locales: DIFF_EDITOR_LOCALES },
  { contract: INPUT_RICH_TEXT_CONTRACT, locales: INPUT_RICH_TEXT_LOCALES },
  { contract: INPUT_FILE_CONTRACT, locales: INPUT_FILE_LOCALES },
  { contract: INPUT_IMAGE_CONTRACT, locales: INPUT_IMAGE_LOCALES },
  { contract: INPUT_EXCEL_CONTRACT, locales: INPUT_EXCEL_LOCALES },
  { contract: COMBO_CONTRACT, locales: COMBO_LOCALES },
  { contract: INPUT_KV_CONTRACT, locales: INPUT_KV_LOCALES },
  { contract: INPUT_KVS_CONTRACT, locales: INPUT_KVS_LOCALES },
  { contract: CONDITION_BUILDER_CONTRACT, locales: CONDITION_BUILDER_LOCALES },
  { contract: JSON_SCHEMA_CONTRACT, locales: JSON_SCHEMA_LOCALES },
  { contract: JSON_SCHEMA_EDITOR_CONTRACT, locales: JSON_SCHEMA_EDITOR_LOCALES },
  { contract: INPUT_TABLE_CONTRACT, locales: INPUT_TABLE_LOCALES },
  { contract: WIZARD_CONTRACT, locales: WIZARD_LOCALES },
]

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isContractScalarValue(value: unknown): boolean {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
}

function interpolationParams(text: string): Set<string> {
  const params = new Set<string>()
  for (const match of text.matchAll(/(\\)?\{\{([^{}]+?)\}\}/g)) {
    if (match[1]) continue
    const token = match[2].trim()
    if (token) params.add(token)
  }
  return params
}

function collectContractLocaleKeys(contract: ComponentContract): string[] {
  const keys = new Set<string>()
  const addKey = (value: unknown) => {
    if (typeof value === 'string' && value.trim()) keys.add(value)
  }
  const visitDataSchema = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visitDataSchema)
      return
    }
    if (!isPlainRecord(value)) return
    for (const [key, child] of Object.entries(value)) {
      if (key === 'title') addKey(child)
      visitDataSchema(child)
    }
  }

  if (Array.isArray(contract?.properties)) {
    for (const prop of contract.properties) {
      if (!prop || typeof prop !== 'object') continue
      addKey(prop.labelKey)
      addKey(prop.descriptionKey)
      if (Array.isArray(prop.options)) {
        for (const option of prop.options) {
          if (option && typeof option === 'object') addKey(option.labelKey)
        }
      }
    }
  }
  if (Array.isArray(contract?.events)) {
    for (const event of contract.events) {
      if (!event || typeof event !== 'object') continue
      addKey(event.eventLabel)
      addKey(event.description)
      addKey(event.strongDesc)
      if (event.dataSchema !== undefined) visitDataSchema(event.dataSchema)
    }
  }
  if (Array.isArray(contract?.styles)) {
    for (const style of contract.styles) {
      if (!style || typeof style !== 'object') continue
      addKey(style.labelKey)
      if (Array.isArray(style.selectors)) {
        for (const sel of style.selectors) {
          if (sel && typeof sel === 'object') addKey(sel.labelKey)
        }
      }
    }
  }
  if (Array.isArray(contract?.actions)) {
    for (const action of contract.actions) {
      if (!action || typeof action !== 'object') continue
      addKey(action.actionLabel)
      addKey(action.description)
      if (Array.isArray(action.fields)) {
        for (const field of action.fields) {
          if (!field || typeof field !== 'object') continue
          addKey(field.labelKey)
          addKey(field.placeholderKey)
          addKey(field.descriptionKey)
        }
      }
    }
  }
  return [...keys]
}

export function validateComponentContractLocales(
  contract: ComponentContract,
  locales?: Record<string, LocaleConfig> | null,
): ComponentContractDiagnostic[] {
  const type = String(contract?.type || '')
  const diagnostics: ComponentContractDiagnostic[] = []
  const zh = locales?.['zh-CN']
  const en = locales?.['en-US']
  if (!isPlainRecord(zh)) {
    diagnostics.push({ type, path: 'locales.zh-CN', reason: 'Component contract locales require a zh-CN string dictionary' })
  }
  if (!isPlainRecord(en)) {
    diagnostics.push({ type, path: 'locales.en-US', reason: 'Component contract locales require an en-US string dictionary' })
  }
  if (!isPlainRecord(zh) || !isPlainRecord(en)) return diagnostics

  const allKeys = [...new Set([...Object.keys(zh), ...Object.keys(en), ...collectContractLocaleKeys(contract)])]
  for (const key of allKeys) {
    const zhHas = Object.prototype.hasOwnProperty.call(zh, key)
    const enHas = Object.prototype.hasOwnProperty.call(en, key)
    if (!zhHas) {
      diagnostics.push({ type, path: `locales.zh-CN.${key}`, reason: `Missing locale key "${key}" in zh-CN` })
    }
    if (!enHas) {
      diagnostics.push({ type, path: `locales.en-US.${key}`, reason: `Missing locale key "${key}" in en-US` })
    }
    const zhValue = zh[key]
    const enValue = en[key]
    if (zhHas && (typeof zhValue !== 'string' || !zhValue.trim())) {
      diagnostics.push({ type, path: `locales.zh-CN.${key}`, reason: `zh-CN locale value for "${key}" must be a non-empty string` })
    }
    if (enHas && (typeof enValue !== 'string' || !enValue.trim())) {
      diagnostics.push({ type, path: `locales.en-US.${key}`, reason: `en-US locale value for "${key}" must be a non-empty string` })
    }
    if (zhHas && enHas && typeof zhValue === 'string' && typeof enValue === 'string') {
      const zhParams = interpolationParams(zhValue)
      const enParams = interpolationParams(enValue)
      const sameParams = zhParams.size === enParams.size && [...zhParams].every((param) => enParams.has(param))
      if (!sameParams) {
        diagnostics.push({
          type,
          path: `locales.en-US.${key}`,
          reason: `Locale interpolation parameter mismatch for "${key}" (zh-CN: ${[...zhParams].join(',') || 'none'}; en-US: ${[...enParams].join(',') || 'none'})`,
        })
      }
    }
  }
  return diagnostics
}

export function createComponentContractQuery(
  entries: readonly ComponentContractEntry[] = DEFAULT_ENTRIES,
  rendererDefs: readonly { type: string; alias?: string | string[] }[] = RENDERER_DEFS,
): {
  getComponentContract: (type: string) => ComponentContractLookup
  getComponentContractLocales: (type: string) => ComponentContractLocaleLookup
  validateContract: (contract: ComponentContract, requestedType: string) => ComponentContractDiagnostic[]
} {
  const claimantsByKey = new Map<string, IndexedContract[]>()
  for (const entry of entries) {
    const indexed: IndexedContract = { contract: entry.contract, locales: entry.locales ?? {} }
    const canonical = String(entry.contract?.type || '').toLowerCase()
    const keys = new Set<string>(canonical ? [canonical] : [])
    for (const def of rendererDefs) {
      if (def.type.toLowerCase() !== canonical) continue
      for (const alias of def.alias ? (Array.isArray(def.alias) ? def.alias : [def.alias]) : []) {
        keys.add(alias.toLowerCase())
      }
    }
    for (const key of keys) {
      const list = claimantsByKey.get(key) ?? []
      list.push(indexed)
      claimantsByKey.set(key, list)
    }
  }

  const byKey = new Map<string, IndexedContract>()
  const conflictReasonsByKey = new Map<string, string>()
  for (const [key, claimants] of claimantsByKey) {
    const canonicals = [...new Set(claimants.map((item) => String(item.contract?.type ?? '')))]
    const distinctContracts = new Set(claimants.map((item) => item.contract))
    if (canonicals.length > 1 || distinctContracts.size > 1) {
      conflictReasonsByKey.set(
        key,
        `Conflicting component contract entries claim key "${key}" (canonical types: ${canonicals.join(', ') || 'unknown'})`,
      )
    } else {
      byKey.set(key, claimants[0])
    }
  }

  function validateContract(contract: ComponentContract, requestedType: string): ComponentContractDiagnostic[] {
    if (!contract || typeof contract !== 'object') {
      return [{ type: requestedType, path: 'contract', reason: 'Component contract must be an object' }]
    }
    if (contract.protocol !== 1) {
      return [
        {
          type: requestedType,
          path: 'contract.protocol',
          reason: `Unsupported contract protocol ${String(contract.protocol)}; expected protocol 1`,
        },
      ]
    }
    const diagnostics: ComponentContractDiagnostic[] = []
    const events = contract.events
    if (events !== undefined) {
      if (!Array.isArray(events)) {
        diagnostics.push({ type: requestedType, path: 'contract.events', reason: 'contract.events must be an array' })
      } else {
        const seen = new Set<string>()
        events.forEach((item, index) => {
          if (!item || typeof item !== 'object' || typeof item.eventName !== 'string' || !item.eventName) {
            diagnostics.push({
              type: requestedType,
              path: `contract.events[${index}].eventName`,
              reason: 'Event contract requires a non-empty string eventName',
            })
            return
          }
          if (seen.has(item.eventName)) {
            diagnostics.push({
              type: requestedType,
              path: `contract.events[${index}].eventName`,
              reason: `Duplicate eventName "${item.eventName}" in contract.events`,
            })
          }
          seen.add(item.eventName)
          if (typeof item.eventLabel !== 'string' || !item.eventLabel) {
            diagnostics.push({
              type: requestedType,
              path: `contract.events[${index}].eventLabel`,
              reason: 'Event contract requires a non-empty string eventLabel',
            })
          }
        })
      }
    }

    const properties = contract.properties
    if (properties !== undefined) {
      if (!Array.isArray(properties)) {
        diagnostics.push({ type: requestedType, path: 'contract.properties', reason: 'contract.properties must be an array' })
      } else {
        const valueTypes = new Set(['string', 'number', 'boolean', 'object', 'array', 'schema'])
        const editModes = new Set(['auto', 'custom', 'readonly'])
        const seenNames = new Set<string>()
        properties.forEach((item, index) => {
          const base = `contract.properties[${index}]`
          if (!item || typeof item !== 'object' || typeof item.name !== 'string' || !item.name) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.name`,
              reason: 'Property contract requires a non-empty string name',
            })
            return
          }
          if (seenNames.has(item.name)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.name`,
              reason: `Duplicate property name "${item.name}" in contract.properties`,
            })
          }
          seenNames.add(item.name)
          if (typeof item.labelKey !== 'string' || !item.labelKey) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.labelKey`,
              reason: 'Property contract requires a non-empty string labelKey',
            })
          }
          if (!valueTypes.has(item.valueType)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.valueType`,
              reason: `Unsupported property valueType "${String(item.valueType)}"`,
            })
          }
          if (!editModes.has(item.edit)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.edit`,
              reason: `Unsupported property edit mode "${String(item.edit)}"`,
            })
          }
          if (item.editorPrecision !== undefined && (typeof item.editorPrecision !== 'number' || !Number.isInteger(item.editorPrecision) || item.editorPrecision < 0)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.editorPrecision`,
              reason: 'Property editorPrecision must be a non-negative integer when present',
            })
          }
          if (item.defaultValue !== undefined && !isContractScalarValue(item.defaultValue)) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.defaultValue`,
              reason: 'Property defaultValue must be a finite scalar (string, number, boolean or null)',
            })
          }
          if (
            item.bindPath !== undefined &&
            (typeof item.bindPath !== 'string' || !item.bindPath.trim() || item.bindPath.startsWith('__editor'))
          ) {
            diagnostics.push({
              type: requestedType,
              path: `${base}.bindPath`,
              reason: 'Property bindPath must be a non-empty non-editor field path string when present',
            })
          }
          const options = item.options
          if (options !== undefined) {
            if (!Array.isArray(options)) {
              diagnostics.push({ type: requestedType, path: `${base}.options`, reason: 'Property options must be an array' })
            } else {
              const seenValues = new Set<unknown>()
              options.forEach((option, optionIndex) => {
                const optBase = `${base}.options[${optionIndex}]`
                if (!option || typeof option !== 'object') {
                  diagnostics.push({ type: requestedType, path: optBase, reason: 'Property option must be an object' })
                  return
                }
                if (typeof option.labelKey !== 'string' || !option.labelKey.trim()) {
                  diagnostics.push({ type: requestedType, path: `${optBase}.labelKey`, reason: 'Property option requires a non-empty string labelKey' })
                }
                if (!isContractScalarValue(option.value)) {
                  diagnostics.push({ type: requestedType, path: `${optBase}.value`, reason: 'Property option value must be a finite scalar (string, number, boolean or null)' })
                  return
                }
                if (seenValues.has(option.value)) {
                  diagnostics.push({ type: requestedType, path: `${optBase}.value`, reason: `Duplicate property option value "${String(option.value)}"` })
                }
                seenValues.add(option.value)
              })
            }
          }
        })
      }
    }

    const styles = contract.styles
    if (styles !== undefined) {
      if (!Array.isArray(styles)) {
        diagnostics.push({ type: requestedType, path: 'contract.styles', reason: 'contract.styles must be an array' })
      } else {
        const stateValues = new Set(['default', 'hover', 'active', 'focused', 'disabled'])
        const capabilityValues = new Set(['font', 'background', 'border', 'radius', 'padding', 'margin', 'shadow'])
        const checkEnumList = (value: unknown, allowed: Set<string>, path: string, label: string) => {
          if (!Array.isArray(value)) {
            diagnostics.push({ type: requestedType, path, reason: `${label} must be an array` })
            return
          }
          const seen = new Set<string>()
          value.forEach((entry, entryIndex) => {
            if (typeof entry !== 'string' || !allowed.has(entry)) {
              diagnostics.push({ type: requestedType, path: `${path}[${entryIndex}]`, reason: `Unsupported ${label} value "${String(entry)}"` })
              return
            }
            if (seen.has(entry)) {
              diagnostics.push({ type: requestedType, path: `${path}[${entryIndex}]`, reason: `Duplicate ${label} value "${entry}"` })
            }
            seen.add(entry)
          })
        }

        const seenClassNames = new Set<string>()
        styles.forEach((item, index) => {
          const base = `contract.styles[${index}]`
          if (!item || typeof item !== 'object') {
            diagnostics.push({ type: requestedType, path: base, reason: 'Style contract item must be an object' })
            return
          }
          if (typeof item.className !== 'string' || !item.className.trim()) {
            diagnostics.push({ type: requestedType, path: `${base}.className`, reason: 'Style contract requires a non-empty string className' })
          } else {
            if (seenClassNames.has(item.className)) {
              diagnostics.push({ type: requestedType, path: `${base}.className`, reason: `Duplicate style className "${item.className}" in contract.styles` })
            }
            seenClassNames.add(item.className)
          }
          if (typeof item.labelKey !== 'string' || !item.labelKey.trim()) {
            diagnostics.push({ type: requestedType, path: `${base}.labelKey`, reason: 'Style contract requires a non-empty string labelKey' })
          }
          if (item.states !== undefined) {
            checkEnumList(item.states, stateValues, `${base}.states`, 'style state')
          }
          if (item.capabilities !== undefined) {
            checkEnumList(item.capabilities, capabilityValues, `${base}.capabilities`, 'style capability')
          }
          const selectors = item.selectors
          if (selectors !== undefined) {
            if (!Array.isArray(selectors)) {
              diagnostics.push({ type: requestedType, path: `${base}.selectors`, reason: 'Style selectors must be an array' })
            } else {
              const seenSelectors = new Set<string>()
              selectors.forEach((sel, selIndex) => {
                const selBase = `${base}.selectors[${selIndex}]`
                if (!sel || typeof sel !== 'object') {
                  diagnostics.push({ type: requestedType, path: selBase, reason: 'Style selector item must be an object' })
                  return
                }
                if (typeof sel.labelKey !== 'string' || !sel.labelKey.trim()) {
                  diagnostics.push({ type: requestedType, path: `${selBase}.labelKey`, reason: 'Style selector requires a non-empty string labelKey' })
                }
                if (typeof sel.selector !== 'string' || !sel.selector.trim()) {
                  diagnostics.push({ type: requestedType, path: `${selBase}.selector`, reason: 'Style selector requires a non-empty string selector' })
                } else {
                  if (seenSelectors.has(sel.selector)) {
                    diagnostics.push({ type: requestedType, path: `${selBase}.selector`, reason: `Duplicate selector "${sel.selector}" in style selectors` })
                  }
                  seenSelectors.add(sel.selector)
                }
                if (sel.isRoot !== undefined && typeof sel.isRoot !== 'boolean') {
                  diagnostics.push({ type: requestedType, path: `${selBase}.isRoot`, reason: 'Style selector isRoot must be a boolean when present' })
                }
              })
            }
          }
        })
      }
    }

    const slots = contract.slots
    if (slots !== undefined) {
      if (!Array.isArray(slots)) {
        diagnostics.push({ type: requestedType, path: 'contract.slots', reason: 'contract.slots must be an array' })
      } else {
        const seenSlotKeys = new Set<string>()
        ;(slots as readonly ComponentSlotContract[]).forEach((slot, index) => {
          const base = `contract.slots[${index}]`
          if (!slot || typeof slot !== 'object' || typeof slot.key !== 'string' || !slot.key.trim()) {
            diagnostics.push({ type: requestedType, path: `${base}.key`, reason: 'Slot contract requires a non-empty string key' })
            return
          }
          if (slot.key.startsWith('__') || slot.key === 'props' || slot.key === 'onEvent') {
            diagnostics.push({ type: requestedType, path: `${base}.key`, reason: `Reserved slot key "${slot.key}"` })
          }
          if (seenSlotKeys.has(slot.key)) {
            diagnostics.push({ type: requestedType, path: `${base}.key`, reason: `Duplicate slot key "${slot.key}" in contract.slots` })
          }
          seenSlotKeys.add(slot.key)
          if (slot.multiple !== undefined && typeof slot.multiple !== 'boolean') {
            diagnostics.push({ type: requestedType, path: `${base}.multiple`, reason: 'Slot multiple must be a boolean when present' })
          }
          if (slot.acceptTypes !== undefined && (!Array.isArray(slot.acceptTypes) || slot.acceptTypes.some((t: string) => typeof t !== 'string' || !t))) {
            diagnostics.push({ type: requestedType, path: `${base}.acceptTypes`, reason: 'Slot acceptTypes must be an array of non-empty strings when present' })
          }
          for (const field of ['minItems', 'maxItems'] as const) {
            const value = slot[field]
            if (value !== undefined && (typeof value !== 'number' || !Number.isInteger(value) || value < 0)) {
              diagnostics.push({ type: requestedType, path: `${base}.${field}`, reason: `Slot ${field} must be a non-negative integer when present` })
            }
          }
        })
      }
    }
    if (contract.scaffold !== undefined && (!contract.scaffold || typeof contract.scaffold !== 'object' || Array.isArray(contract.scaffold))) {
      diagnostics.push({ type: requestedType, path: 'contract.scaffold', reason: 'contract.scaffold must be a plain object when present' })
    }
    return diagnostics
  }

  function getComponentContract(type: string): ComponentContractLookup {
    const requestedType = String(type ?? '')
    const lookupKey = requestedType.toLowerCase()
    const conflictReason = conflictReasonsByKey.get(lookupKey)
    if (conflictReason) {
      return {
        status: 'unsupported',
        requestedType,
        diagnostics: [{ type: requestedType, path: `contract.index.${lookupKey}`, reason: conflictReason }],
      }
    }
    const indexed = byKey.get(lookupKey)
    if (!indexed) return { status: 'absent', requestedType }
    const diagnostics = validateContract(indexed.contract, requestedType)
    if (diagnostics.length) {
      return {
        status: 'unsupported',
        requestedType,
        canonicalType: indexed.contract.type,
        diagnostics,
      }
    }
    return {
      status: 'found',
      requestedType,
      canonicalType: indexed.contract.type,
      contract: indexed.contract,
    }
  }

  function getComponentContractLocales(type: string): ComponentContractLocaleLookup {
    const found = getComponentContract(type)
    if (found.status !== 'found') return found
    const indexed = byKey.get(found.canonicalType.toLowerCase())
    return {
      status: 'found',
      requestedType: found.requestedType,
      canonicalType: found.canonicalType,
      locales: indexed?.locales ?? {},
    }
  }

  return { getComponentContract, getComponentContractLocales, validateContract }
}

const defaultQuery = createComponentContractQuery()

/**
 * 组件契约查询：优先查运行时经 `registerComponentContract` / `registerRenderer({ contract })` 注册的契约
 * （宿主显式注册的组件成为 Vamis 组件），未命中再查内建静态契约索引。
 */
export function getComponentContract(type: string): ComponentContractLookup {
  const requestedType = String(type ?? '')
  const key = requestedType.toLowerCase()
  const runtimeContract = key ? getRuntimeComponentContract(key) : undefined
  if (runtimeContract) {
    const diagnostics = defaultQuery.validateContract(runtimeContract, requestedType)
    if (diagnostics.length) {
      return { status: 'unsupported', requestedType, canonicalType: runtimeContract.type, diagnostics }
    }
    return { status: 'found', requestedType, canonicalType: runtimeContract.type, contract: runtimeContract }
  }
  return defaultQuery.getComponentContract(type)
}

export function getComponentContractLocales(type: string): ComponentContractLocaleLookup {
  const requestedType = String(type ?? '')
  const key = requestedType.toLowerCase()
  if (key && getRuntimeComponentContract(key)) {
    const runtimeContract = getRuntimeComponentContract(key)!
    const diagnostics = defaultQuery.validateContract(runtimeContract, requestedType)
    if (diagnostics.length) {
      return { status: 'unsupported', requestedType, canonicalType: runtimeContract.type, diagnostics }
    }
    return {
      status: 'found',
      requestedType,
      canonicalType: runtimeContract.type,
      locales: getRuntimeComponentContractLocales(key) ?? {},
    }
  }
  return defaultQuery.getComponentContractLocales(type)
}
