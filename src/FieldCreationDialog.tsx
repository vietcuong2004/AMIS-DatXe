import { useRef, useState } from 'react'
import { Dialog } from './BookingDialog'
import { FieldControl } from './FormControls'
import type { Directory } from './FormControls'
import { conditionOptions, conditionSources } from './FieldProperties'
import { choiceTypes, fieldTypes, fileTypes, libraryFieldTypes } from './workflow-demo'
import type { Field, FieldType, LibraryField } from './workflow-demo'

const dateTypes = { date: 'Ngày/tháng/năm', month: 'Tháng/năm' }

export function FieldCreationDialog({ type, fields, directory, onSave, onClose }: {
  type: LibraryField
  fields: Field[]
  directory: Directory
  onSave: (field: Omit<Field, 'id'>) => void
  onClose: () => void
}) {
  const [field, setField] = useState<Omit<Field, 'id'>>({ label: '', type })
  const [withDefault, setWithDefault] = useState(false)
  const [withCondition, setWithCondition] = useState(false)
  const [error, setError] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  const temporal = Object.hasOwn(dateTypes, type)
  const types = temporal ? dateTypes : libraryFieldTypes
  const file = fileTypes.includes(field.type)
  const supportsDefault = !file
  const choice = choiceTypes.includes(field.type)
  const sources = conditionSources(fields)
  const condition = field.when?.[0]?.[0]
  const source = sources.find(item => item.id === condition?.fieldId)

  function update(change: Partial<Omit<Field, 'id'>>) {
    setField(current => ({ ...current, ...change }))
    setError('')
  }

  function save() {
    const label = field.label.trim()
    if (!label) {
      setError('Vui lòng nhập tên trường.')
      nameInput.current?.focus()
      return
    }
    if (choice && !Object.keys(field.options || {}).length) {
      setError('Vui lòng nhập ít nhất một lựa chọn.')
      return
    }
    if (withCondition && (!source || !condition || !Object.hasOwn(conditionOptions(source), condition.value))) {
      setError('Vui lòng chọn trường và giá trị cho điều kiện.')
      return
    }
    if (supportsDefault && withDefault && field.options && !Object.hasOwn(field.options, field.value || '')) {
      setError('Giá trị mặc định phải nằm trong danh sách lựa chọn.')
      return
    }
    onSave({
      ...field, label, help: field.help?.trim() || undefined,
      value: supportsDefault && withDefault ? field.value || (field.type === 'checkbox' ? 'no' : undefined) : undefined,
      when: withCondition ? field.when : undefined,
    })
  }

  return <Dialog title={fieldTypes[type]} className="wf-new-field" onClose={onClose} initialFocus={nameInput}>
    <form onSubmit={event => { event.preventDefault(); save() }}>
      <div className="dialog-body wf-new-field-body">
        <label className="wf-control"><span>Tên trường <span className="wf-required" aria-hidden="true">*</span></span>
          <input ref={nameInput} aria-label="Tên trường" placeholder="Nhập tên trường" required maxLength={160}
            value={field.label} onChange={event => update({ label: event.target.value })} />
        </label>
        <label className="wf-control"><span>Kiểu dữ liệu <span className="wf-required" aria-hidden="true">*</span></span>
          <select aria-label="Kiểu dữ liệu" value={field.type} required onChange={event => {
            update({ type: event.target.value as FieldType, options: undefined, value: undefined, required: false, formula: undefined, columns: undefined })
            setWithDefault(false)
          }}>
            {Object.entries(types)
              .map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="wf-control">Hướng dẫn nhập
          <textarea placeholder="Nhập nội dung hướng dẫn" value={field.help || ''} maxLength={1000}
            onChange={event => update({ help: event.target.value })} />
        </label>
        {choice && <label className="wf-control">Danh sách lựa chọn
          <textarea key={field.type} placeholder="Mỗi lựa chọn trên một dòng" required onChange={event => {
            const options = Object.fromEntries(event.target.value.split('\n').map(value => value.trim())
              .filter(Boolean).map(value => [value, value]))
            update({ options, value: options[field.value || ''] ? field.value : undefined })
          }} />
        </label>}
        <label className="wf-check"><input type="checkbox" checked={!!field.required}
          onChange={event => update({ required: event.target.checked })} /> Trường bắt buộc</label>
        {supportsDefault && <>
          <label className="wf-check"><input type="checkbox" checked={withDefault}
            onChange={event => { setWithDefault(event.target.checked); setError('') }} />Giá trị mặc định</label>
          {withDefault && <FieldControl key={field.type} field={{ ...field, id: 'new-field-default', label: 'Nhập giá trị mặc định',
            type: field.type === 'multiple' ? 'select' : field.type,
            required: field.type !== 'checkbox', help: undefined }} value={field.value}
            update={value => update({ value: String(value) })} directory={directory} editor={false} />}
        </>}
        <label className="wf-check"><input type="checkbox" checked={withCondition}
          onChange={event => { setWithCondition(event.target.checked); setError('') }} /> Điều kiện</label>
        {withCondition && <div className="wf-props">
          {sources.length ? <>
            <label className="wf-control">Trường điều kiện<select aria-label="Trường điều kiện" required value={source?.id || ''}
              onChange={event => {
                const next = sources.find(item => item.id === event.target.value)
                update({ when: next ? [[{ fieldId: next.id, value: Object.keys(conditionOptions(next))[0] }]] : undefined })
              }}>
              <option value="">Chọn trường điều kiện</option>
              {sources.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select></label>
            {source && <label className="wf-control">Giá trị điều kiện<select aria-label="Giá trị điều kiện" required value={condition?.value || ''}
              onChange={event => update({ when: [[{ fieldId: source.id, value: event.target.value }]] })}>
              {Object.entries(conditionOptions(source)).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select></label>}
          </> : <p className="wf-empty">Biểu mẫu chưa có trường phù hợp để đặt điều kiện.</p>}
        </div>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="dialog-actions">
        <button type="button" className="button" onClick={onClose}>Hủy</button>
        <button type="submit" className="button primary">Lưu</button>
      </footer>
    </form>
  </Dialog>
}
