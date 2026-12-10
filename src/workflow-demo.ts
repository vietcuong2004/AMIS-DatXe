import { dispatchMethods, transportTypes } from './model'
import { defaultActions, matchesConditions, predecessors, stepActions } from './workflow-actions'
import type { ActionSettings, StepId } from './workflow-actions'

export const libraryFieldTypes = {
  text: 'Một dòng', textarea: 'Nhiều dòng',
  select: 'Chọn một', multiple: 'Chọn nhiều',
  date: 'Ngày', month: 'Tháng',
  number: 'Số', decimal: 'Số thập phân',
  money: 'Tiền tệ', percent: 'Phần trăm',
  checkbox: 'Tích chọn', url: 'Đường dẫn',
  employee: 'Nhân viên', organization: 'Tổ chức',
  file: 'Tải tệp', image: 'Tải ảnh',
} as const

export type LibraryField = keyof typeof libraryFieldTypes
const existingFieldTypes = {
  guidance: 'Văn bản hướng dẫn', template: 'Tệp mẫu hướng dẫn', reference: 'Trường bước trước',
  heading: 'Tiêu đề nhóm', divider: 'Đường phân cách', position: 'Tên vị trí công việc', email: 'Email',
  datetime: 'Thời gian', time: 'Giờ', region: 'Địa giới hành chính', table: 'Bảng', catalog: 'Danh mục', formula: 'Công thức',
  vehicle: 'Chọn xe', driver: 'Chọn tài xế', km: 'Số KM', route: 'Lộ trình',
  tripTime: 'Thời gian đi và về', participants: 'Người tham gia', requester: 'Người đặt xe',
}
export type FieldType = LibraryField | keyof typeof existingFieldTypes
export const fieldTypes = { ...libraryFieldTypes, ...existingFieldTypes }
export const displayTypes: FieldType[] = ['heading', 'guidance', 'template', 'divider', 'reference']
export const fileTypes: FieldType[] = ['file', 'image']
export const numericTypes: FieldType[] = ['number', 'decimal', 'money', 'percent', 'km']
export const choiceTypes: FieldType[] = ['select', 'multiple', 'region', 'position', 'organization', 'catalog']
export type Value = string | string[]
export interface Condition { fieldId: string, value: string }
export interface FieldReference { formId: string, fieldId: string }
export interface TableColumn { id: string, label: string, type: 'text' | 'number' | 'money' }
export const formulaOperations = { add: 'Cộng (+)', subtract: 'Trừ (−)', multiply: 'Nhân (×)', divide: 'Chia (÷)', sum: 'Tổng một cột' }
export type Formula = { operation: 'sum', tableId: string, columnId: string } |
  { operation: Exclude<keyof typeof formulaOperations, 'sum'>, leftId: string, rightId: string }
export interface TableRow { id: string, cells: Record<string, string> }

export interface Field {
  id: string
  label: string
  type: FieldType
  required?: boolean
  locked?: boolean
  system?: boolean
  readOnly?: boolean
  hidden?: boolean
  help?: string
  placeholder?: string
  value?: string
  options?: Record<string, string>
  when?: Condition[][]
  min?: number
  max?: number
  maxLength?: number
  maxMb?: number
  maxFiles?: number
  accept?: string
  reference?: FieldReference
  columns?: TableColumn[]
  formula?: Formula
}
interface Form { id: string, title: string, fields: Field[], prefill?: Record<string, string> }
interface Step { id: StepId, number: string, title: string, actor: string, description: string, forms: Form[] }

const f = (id: string, label: string, type: FieldType, required = true, props: Partial<Field> = {}): Field => ({
  id, label, type, required, system: true, locked: required, ...props,
})
const form = (id: string, title: string, fields: Field[] = [], prefill?: Form['prefill']): Form => ({ id, title, fields, prefill })
const step = (id: StepId, number: string, title: string, actor: string, description: string, ...forms: Form[]): Step =>
  ({ id, number, title, actor, description, forms })

export const groups = [
  { id: 'common', title: 'Các bước chung', steps: [
    step('book', '1', 'Tạo đơn đặt xe', 'Người đặt', 'Khai báo chuyến đi và chọn người HCTH điều phối xe.',
      form('create', 'Đặt xe', [
        f('title', 'Tiêu đề chuyến đi', 'text', true, { placeholder: 'Nhập tiêu đề', maxLength: 160 }),
        f('requester', 'Người đặt xe', 'requester', false, { readOnly: true, locked: true }),
        f('route', 'Lộ trình', 'route'),
        f('purpose', 'Mục đích', 'text', false, { placeholder: 'Mục đích chuyến đi', maxLength: 500 }),
        f('tripTime', 'Thời gian', 'tripTime'),
        f('coordinatorId', 'HCTH điều phối xe', 'employee', true, { placeholder: 'Chọn HCTH điều phối xe' }),
        f('requestedDispatchMethod', 'Hình thức điều phối', 'select', true, { options: dispatchMethods, value: 'company' }),
        f('requestedTransportType', 'Loại phương tiện', 'select', true, { options: transportTypes, value: 'rental',
          when: [[{ fieldId: 'requestedDispatchMethod', value: 'selfManaged' }]] }),
        f('suggestedApproverId', 'Người phê duyệt', 'employee', true, { placeholder: 'Chọn người phê duyệt',
          when: [[{ fieldId: 'requestedDispatchMethod', value: 'company' }],
            [{ fieldId: 'requestedDispatchMethod', value: 'selfManaged' }, { fieldId: 'requestedTransportType', value: 'rental' }]] }),
        f('requestedRentalReason', 'Giải trình lý do', 'textarea', true, {
          placeholder: 'Nhập giải trình lý do thuê xe dịch vụ', maxLength: 500,
          when: [[{ fieldId: 'requestedDispatchMethod', value: 'selfManaged' }, { fieldId: 'requestedTransportType', value: 'rental' }]] }),
        f('attachments', 'Ảnh đính kèm', 'image', true, { maxMb: 2, maxFiles: 3, accept: 'image/png,image/jpeg,image/webp' }),
        f('leaderId', 'Trưởng đoàn', 'employee'),
        f('participantIds', 'Người tham gia', 'participants', false),
      ]), form('cancel', 'Hủy chuyến'), form('resubmit', 'Gửi lại')),
    step('dispatch', '3–5a / 4b', 'HCTH tiếp nhận và xử lý', 'HCTH', 'Xem đơn, chọn hình thức điều phối và xử lý theo chức năng khả dụng.',
      form('dispatchMain', 'Tiếp nhận đơn'), form('company', 'Đi xe công ty'), form('selfManaged', 'Gửi về người đặt · Tự túc phương tiện'),
      form('sendApproval', 'Gửi phê duyệt', [f('approverId', 'Người phê duyệt', 'employee')], { approverId: 'suggestedApproverId' }),
      form('rejectDispatch', 'Từ chối điều phối', [f('reason', 'Lý do từ chối', 'textarea', true, { maxLength: 500 })])),
  ] },
  { id: 'company', title: 'Đi xe công ty', steps: [
    step('companyApproval', '6–7a', 'Duyệt đi xe công ty', 'Người phê duyệt', 'Xem đơn và quyết định phê duyệt.',
      form('approveCompany', 'Phê duyệt đi xe công ty'), form('rejectCompany', 'Từ chối phê duyệt')),
    step('assign', '8a', 'Phân xe và tài xế', 'HCTH', 'Chọn xe không trùng lịch và tài xế cho chuyến đi.',
      form('assign', 'Xác nhận phân xe', [f('vehicleId', 'Phương tiện', 'vehicle'), f('driverId', 'Tài xế', 'driver')]),
      form('recallCompany', 'Thu hồi để điều phối lại')),
    step('confirmDriver', '9–10a', 'Tài xế xác nhận chuyến xe', 'Tài xế', 'Xem thông tin phân công và xác nhận thực hiện chuyến.',
      form('confirmDriver', 'Xác nhận thực hiện chuyến')),
    step('startKm', '11a', 'Khai báo km đầu', 'Tài xế', 'Nhập km đầu và gửi cho người đặt.',
      form('sendStartKm', 'Gửi km đầu cho người đặt', [f('startKm', 'Km đầu', 'km', true, { min: 0 })])),
    step('receive', '12a', 'Nhận xe', 'Người đặt', 'Nhận xe để bắt đầu chuyến đi.', form('receive', 'Nhận xe')),
    step('finishDrive', '13a.1', 'Khai báo thông tin kết thúc chuyến', 'Tài xế', 'Nhập km cuối và chi phí phát sinh rồi gửi cho người đặt.',
      form('finishDrive', 'Gửi thông tin kết thúc chuyến', [f('endKm', 'Km cuối', 'km', true, { min: 0 }),
        f('tripCost', 'Chi phí phát sinh (đồng)', 'money', true, { min: 0, value: '0' })])),
    step('returnVehicle', '14a', 'Trả xe', 'Người đặt', 'Khai báo tình trạng xe, đánh giá tài xế và hoàn tất chuyến.',
      form('returnVehicle', 'Trả xe', [f('returnCondition', 'Tình trạng xe khi trả', 'textarea', true, { maxLength: 500 }),
        f('driverRating', 'Đánh giá tài xế', 'select', true, { options: { 1: '1 sao', 2: '2 sao', 3: '3 sao', 4: '4 sao', 5: '5 sao' }, placeholder: 'Chọn số sao' })])),
  ] },
  { id: 'self', title: 'Bộ phận tự túc phương tiện', steps: [
    step('transport', '5–7b', 'Chọn phương tiện tự túc', 'Người đặt', 'Chọn đi xe công cộng hoặc gửi đề nghị thuê xe dịch vụ.',
      form('transportMain', 'Chọn loại phương tiện', [
        f('transportType', 'Loại phương tiện', 'select', true, { options: { public: 'Xe công cộng', rental: 'Thuê xe dịch vụ' } }),
        f('rentalApproverId', 'Người phê duyệt thuê xe dịch vụ', 'employee', true, {
          when: [[{ fieldId: 'transportType', value: 'rental' }]],
        }),
        f('rentalReason', 'Giải trình lý do', 'textarea', true, {
          maxLength: 500, when: [[{ fieldId: 'transportType', value: 'rental' }]],
        }),
      ], { rentalApproverId: 'suggestedApproverId', rentalReason: 'requestedRentalReason' })),
    step('rentalApproval', '8–9b', 'Duyệt thuê xe dịch vụ', 'Người phê duyệt', 'Xem giải trình và quyết định phê duyệt thuê xe.',
      form('approveRental', 'Phê duyệt thuê xe dịch vụ'), form('rejectRental', 'Từ chối thuê xe dịch vụ')),
    step('rentalDetails', '10b', 'Hoàn thành điều phối xe dịch vụ', 'HCTH', 'Khai báo thông tin xe dịch vụ sau khi được duyệt.',
      form('completeRental', 'Hoàn thành điều phối xe dịch vụ', [
        f('rentalVehicle', 'Tên xe dịch vụ', 'text', true, { maxLength: 160 }),
        f('rentalPlate', 'Biển số xe dịch vụ', 'text', true, { maxLength: 160 }),
        f('rentalDriver', 'Tài xế xe dịch vụ', 'text', false, { maxLength: 160 }),
      ]), form('recallRental', 'Thu hồi để điều phối lại')),
  ] },

]

export const forms = groups.flatMap(group => group.steps.flatMap(step => step.forms))
export interface FormConfig { fields: Field[], share: boolean }
export type Draft = Record<string, FormConfig>
export const defaultDraft = (): Draft => Object.fromEntries(forms.map(item => [item.id, { fields: structuredClone(item.fields), share: false }]))
export const storageKey = 'amis.booking-form-settings.v2.'
export interface ProcessDetails { title: string, description: string, version: string }
export function readSettings(company: string): {
  draft: Draft, actions: ActionSettings, updatedAt: Record<string, string>, details: Partial<Record<string, ProcessDetails>>,
} {
  try {
    const raw = localStorage.getItem(storageKey + encodeURIComponent(company))
    if (!raw) return { draft: defaultDraft(), actions: defaultActions(), updatedAt: {}, details: {} }
    const stored = JSON.parse(raw)
    const previous: Draft = stored.draft || stored
    const legacyForms = { requestRental: 'rental', publicTransport: 'public' }
    const hasLegacy = Object.keys(legacyForms).some(id => Array.isArray(previous?.[id]?.fields))
    const draft = Object.fromEntries(forms.map(item => [item.id, Array.isArray(previous?.[item.id]?.fields)
      ? previous[item.id] : { fields: structuredClone(item.fields), share: false }]))
    if (hasLegacy) {
      const transport = draft.transportMain
      const defaults = forms.find(form => form.id === 'transportMain')!.fields
      const systemFields = new Set(defaults.map(field => field.id))
      const migrated = defaults.map(field => {
        const old = previous.requestRental?.fields?.find(item => item.id === field.id)
        const useOldName = old && old.label !== 'Người phê duyệt thuê xe'
        return old ? { ...old, ...field, label: useOldName ? old.label : field.label, hidden: false, readOnly: false } : field
      })
      const fields = new Map([...migrated, ...transport.fields.filter(field => !systemFields.has(field.id))].map(field => [field.id, field]))
      for (const [id, value] of Object.entries(legacyForms)) {
        for (const field of previous[id]?.fields || []) {
          if (fields.has(field.id)) continue
          const branch = { fieldId: 'transportType', value }
          const groups = field.when?.length ? field.when : [[]]
          fields.set(field.id, { ...field, when: groups.map(group => [branch, ...group]) })
        }
      }
      draft.transportMain = { fields: [...fields.values()], share: transport.share || Boolean(previous.requestRental?.share || previous.publicTransport?.share) }
      for (const config of Object.values(draft)) {
        config.fields = config.fields.map(field => field.reference && Object.hasOwn(legacyForms, field.reference.formId)
          ? { ...field, reference: { ...field.reference, formId: 'transportMain' } } : field)
      }
    }
    return {
      draft,
      actions: stored.actions?.preferences && stored.actions?.order ? stored.actions : defaultActions(),
      updatedAt: stored.updatedAt || {},
      details: stored.details || {},
    }
  } catch {
    return { draft: defaultDraft(), actions: defaultActions(), updatedAt: {}, details: {} }
  }
}

export const steps = groups.flatMap(group => group.steps)
export const formOwner = (id: string) => steps.find(step => step.forms.some(form => form.id === id))
export const fieldAt = (draft: Draft, reference: FieldReference) =>
  draft[reference.formId]?.fields.find(field => field.id === reference.fieldId)

export function fieldId() { return globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random() }

export function tableRows(value: Value | undefined): TableRow[] {
  if (typeof value !== 'string' || !value) return []
  try {
    const rows: TableRow[] = JSON.parse(value)
    return Array.isArray(rows) ? rows.filter(row => row && typeof row.id === 'string' && row.cells &&
      typeof row.cells === 'object' && Object.values(row.cells).every(cell => typeof cell === 'string')) : []
  } catch { return [] }
}

export function formulaInputs(formula: Formula | undefined) {
  if (!formula) return []
  return formula.operation === 'sum' ? [formula.tableId] : [formula.leftId, formula.rightId]
}

export function calculationIssue(
  field: Omit<Field, 'id'>, findSource: (id: string) => Field | undefined,
) {
  if (field.type === 'table') {
    const columns = field.columns || []
    if (!columns.length || columns.some(column => !column.label.trim())) return 'Vui lòng đặt tên cho ít nhất một cột.'
    if (new Set(columns.map(column => column.label.trim().toLocaleLowerCase('vi'))).size !== columns.length) {
      return 'Tên các cột phải khác nhau.'
    }
  }
  if (field.type !== 'formula') return
  const formula = field.formula
  if (!formula) return 'Vui lòng chọn phép tính và nguồn dữ liệu.'
  if (formula.operation === 'sum') {
    const table = findSource(formula.tableId)
    const column = table?.type === 'table' && table.columns?.find(item => item.id === formula.columnId)
    if (!column || column.type === 'text') return 'Vui lòng chọn cột kiểu Số hoặc Tiền tệ.'
  } else if (formulaInputs(formula).some(id => {
    const source = findSource(id)
    return !source || !numericTypes.includes(source.type)
  })) return 'Vui lòng chọn hai trường số cho phép tính.'
}

export function calculate(formula: Formula, readValue: (id: string) => Value | undefined) {
  if (formula.operation === 'sum') {
    const rows = tableRows(readValue(formula.tableId))
    const amounts = rows.map(row => row.cells[formula.columnId]).filter(value => value?.trim()).map(Number)
    const total = amounts.reduce((sum, amount) => sum + amount, 0)
    return amounts.length && Number.isFinite(total) ? String(Number(total.toPrecision(15))) : ''
  }
  const left = readValue(formula.leftId)
  const right = readValue(formula.rightId)
  if (typeof left !== 'string' || !left.trim() || typeof right !== 'string' || !right.trim()) return ''
  const a = Number(left)
  const b = Number(right)
  const operations = { add: () => a + b, subtract: () => a - b, multiply: () => a * b, divide: () => a / b }
  const result = operations[formula.operation]()
  return Number.isFinite(result) ? String(Number(result.toPrecision(15))) : ''
}

export function shown(field: Field, values: Record<string, Value>) {
  return !field.hidden && matchesConditions(field.when, values)
}

export function earlierForms(stepId: StepId) {
  const previous = predecessors(stepId)
  return steps.filter(step => previous.has(step.id)).flatMap(step => step.forms)
}

export function fieldInUse(draft: Draft, reference: FieldReference) {
  const inForms = Object.entries(draft).some(([id, form]) => form.fields.some(field =>
    (field.reference?.formId === reference.formId && field.reference.fieldId === reference.fieldId) ||
    (id === reference.formId && (formulaInputs(field.formula).includes(reference.fieldId) ||
      field.when?.some(set => set.some(clause => clause.fieldId === reference.fieldId))))))
  const inActions = Object.values(stepActions).flat().some(action => action.formId === reference.formId &&
    [action.availableWhen, ...(action.variants || [action.outcome]).map(outcome => outcome.when)]
      .some(condition => condition?.some(set => set.some(clause => clause.fieldId === reference.fieldId))))
  return inForms || inActions
}

export function validateDraft(draft: Draft, formIds: Set<string>) {
  for (const form of forms) {
    if (!formIds.has(form.id)) continue
    const fields = draft[form.id].fields
    for (const field of fields) {
      let issue = ''
      const owner = formOwner(form.id)
      if (field.type === 'reference') {
        const source = field.reference && fieldAt(draft, field.reference)
        if (!source || source.hidden || displayTypes.includes(source.type) || !owner ||
            !earlierForms(owner.id).some(form => form.id === field.reference?.formId)) {
          return { formId: form.id, fieldId: field.id, message: form.title + ' · Trường bước trước không còn hợp lệ.' }
        }
        continue
      }
      if (!field.label.trim()) issue = 'Có trường chưa đặt tên.'
      else if (field.min !== undefined && field.max !== undefined && field.min > field.max) issue = 'Giới hạn tối thiểu lớn hơn tối đa.'
      else if (!field.hidden && field.required && field.readOnly && !field.value) issue = 'Trường bắt buộc và chỉ đọc cần có giá trị mặc định.'
      else if (choiceTypes.includes(field.type) && !field.hidden && !Object.keys(field.options || {}).length) issue = 'Chưa khai báo danh sách lựa chọn.'
      else if (field.value && field.options && !Object.hasOwn(field.options, field.value)) issue = 'Giá trị mặc định không nằm trong danh sách.'
      else if (field.when?.some(set => set.some(clause => {
        const source = fields.find(item => item.id === clause.fieldId && item.id !== field.id && !item.hidden)
        return !source || (!source.options?.[clause.value] && !(source.type === 'checkbox' && ['yes', 'no'].includes(clause.value)))
      }))) issue = 'Điều kiện hiển thị tham chiếu đến trường hoặc giá trị không còn dùng được.'
      if (!issue && !field.hidden) issue = calculationIssue(field, id => {
        const source = fields.find(item => item.id === id && !item.hidden)
        const original = source?.reference ? fieldAt(draft, source.reference) : source
        return original?.hidden ? undefined : original
      }) || ''
      if (issue) return { formId: form.id, fieldId: field.id, message: form.title + ' · ' + (field.label || 'Trường chưa có tên') + '. ' + issue }
    }
  }
}
