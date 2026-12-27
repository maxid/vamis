import { registerRenderer } from '@maxid-open/vamis-core'
import Remark from '../renderers/rest/Remark.vue'
import DropdownButton from '../renderers/rest/DropdownButton.vue'
import StaticValue from '../renderers/rest/StaticValue.vue'
import Tag from '../renderers/rest/Tag.vue'
import Property from '../renderers/rest/Property.vue'
import Words from '../renderers/rest/Words.vue'
import Log from '../renderers/rest/Log.vue'
import Tasks from '../renderers/rest/Tasks.vue'
import Shape from '../renderers/rest/Shape.vue'
import Card2 from '../renderers/rest/Card2.vue'
import Control from '../renderers/rest/Control.vue'
import TableView from '../renderers/rest/TableView.vue'
import VamisEmbed from '../renderers/rest/VamisEmbed.vue'
import WebComponent from '../renderers/rest/WebComponent.vue'
import Custom from '../renderers/rest/Custom.vue'
import Radio from '../renderers/form/Radio.vue'
import ButtonGroupSelect from '../renderers/form/ButtonGroupSelect.vue'
import InputRating from '../renderers/form/InputRating.vue'
import Uuid from '../renderers/form/Uuid.vue'
import InputKvs from '../renderers/form/InputKvs.vue'
import TransferPicker from '../renderers/form/TransferPicker.vue'
import TabsTransfer from '../renderers/form/TabsTransfer.vue'
import TabsTransferPicker from '../renderers/form/TabsTransferPicker.vue'
import Formula from '../renderers/form/Formula.vue'
import InputFormula from '../renderers/form/InputFormula.vue'
import InputRepeat from '../renderers/form/InputRepeat.vue'
import MatrixCheckboxes from '../renderers/form/MatrixCheckboxes.vue'
import ListSelect from '../renderers/form/ListSelect.vue'
import IconPicker from '../renderers/form/IconPicker.vue'
import InputVerificationCode from '../renderers/form/InputVerificationCode.vue'
import InputSignature from '../renderers/form/InputSignature.vue'
import InputCity from '../renderers/form/InputCity.vue'
import ChartRadios from '../renderers/form/ChartRadios.vue'
import JsonSchema from '../renderers/form/JsonSchema.vue'
import JsonSchemaEditor from '../renderers/form/JsonSchemaEditor.vue'
import DiffEditor from '../renderers/form/DiffEditor.vue'
import LocationPicker from '../renderers/form/LocationPicker.vue'
import InputExcel from '../renderers/form/InputExcel.vue'
import UsersSelect from '../renderers/form/UsersSelect.vue'
import ListItem from '../renderers/rest/ListItem.vue'
import FlexItem from '../renderers/rest/FlexItem.vue'
import TableCell from '../renderers/rest/TableCell.vue'

registerRenderer({ type: 'remark', component: Remark })
registerRenderer({ type: 'dropdown-button', component: DropdownButton })
registerRenderer({ type: 'date', component: StaticValue })
registerRenderer({ type: 'datetime', component: StaticValue })
registerRenderer({ type: 'time', component: StaticValue })
registerRenderer({ type: 'month', component: StaticValue })
registerRenderer({ type: 'number', component: StaticValue })
registerRenderer({ type: 'password', component: StaticValue })
registerRenderer({ type: 'color', component: StaticValue })
registerRenderer({ type: 'multiline-text', component: StaticValue })
registerRenderer({ type: 'date-range', component: StaticValue })
registerRenderer({ type: 'tag', component: Tag })
registerRenderer({ type: 'tags', component: Words })
registerRenderer({ type: 'property', component: Property })
registerRenderer({ type: 'words', component: Words })
registerRenderer({ type: 'log', component: Log })
registerRenderer({ type: 'tasks', component: Tasks })
// Shape 是 inline-flex 图形；Amis 直接渲染根节点让多个 shape 在 Page body 内联排列。
registerRenderer({ type: 'shape', component: Shape, wrap: false })
registerRenderer({ type: 'card2', component: Card2 })
registerRenderer({ type: 'control', component: Control })
registerRenderer({ type: 'table-view', component: TableView })
registerRenderer({ type: 'vamis', alias: ['amis'], component: VamisEmbed })
registerRenderer({ type: 'web-component', component: WebComponent })
// Amis Custom 把 className / id / style / html 直接落在根元素；Vamis 去掉外层 .vamis-node 保持一致 DOM。
registerRenderer({ type: 'custom', component: Custom, wrap: false })

registerRenderer({ type: 'radio', component: Radio, isFormItem: true })
registerRenderer({ type: 'button-group-select', component: ButtonGroupSelect, isFormItem: true })
registerRenderer({ type: 'input-rating', component: InputRating, isFormItem: true })
registerRenderer({ type: 'uuid', component: Uuid, isFormItem: true, wrap: false })
registerRenderer({ type: 'input-kvs', component: InputKvs, isFormItem: true })
registerRenderer({ type: 'transfer-picker', component: TransferPicker, isFormItem: true })
registerRenderer({ type: 'tabs-transfer', component: TabsTransfer, isFormItem: true })
registerRenderer({ type: 'tabs-transfer-picker', component: TabsTransferPicker, isFormItem: true })
registerRenderer({ type: 'formula', component: Formula, isFormItem: true, wrap: false })
registerRenderer({ type: 'input-formula', component: InputFormula, isFormItem: true })
registerRenderer({ type: 'input-repeat', component: InputRepeat, isFormItem: true })
registerRenderer({ type: 'matrix-checkboxes', component: MatrixCheckboxes, isFormItem: true })
registerRenderer({ type: 'list-select', component: ListSelect, isFormItem: true })
registerRenderer({ type: 'icon-picker', alias: ['icon-select'], component: IconPicker, isFormItem: true })
registerRenderer({ type: 'input-verification-code', component: InputVerificationCode, isFormItem: true })
registerRenderer({ type: 'input-signature', component: InputSignature, isFormItem: true })
registerRenderer({ type: 'input-city', component: InputCity, isFormItem: true })
registerRenderer({ type: 'chart-radios', component: ChartRadios, isFormItem: true })
registerRenderer({
  type: 'json-schema',
  component: JsonSchema,
  isFormItem: true,
})
registerRenderer({ type: 'json-schema-editor', component: JsonSchemaEditor, isFormItem: true })
registerRenderer({ type: 'diff-editor', component: DiffEditor, isFormItem: true })
registerRenderer({ type: 'location-picker', component: LocationPicker, isFormItem: true })
registerRenderer({ type: 'input-excel', component: InputExcel, isFormItem: true })
registerRenderer({ type: 'users-select', component: UsersSelect, isFormItem: true })
registerRenderer({ type: 'list-item', component: ListItem })
registerRenderer({ type: 'flex-item', component: FlexItem })
registerRenderer({
  type: 'cell',
  alias: ['table-cell', 'field', 'list-item-field', 'card-item-field', 'cell-field'],
  component: TableCell,
})
