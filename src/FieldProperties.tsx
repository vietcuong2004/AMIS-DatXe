import { ArrowDown, ArrowUp, LockKeyhole, Trash2, X } from 'lucide-react'
import { CalculationFieldSettings } from './CalculationFieldSettings'
import { FieldControl } from './FormControls'
import type { Directory } from './FormControls'
import { choiceTypes, displayTypes, fieldTypes, fileTypes, libraryFieldTypes, numericTypes, type Field, type FieldType } from './workflow-demo'

export const conditionSources = (fields: Field[], fieldId?: string) => fields.filter(field =>
  field.id !== fieldId && !field.hidden && !field.when?.length && Object.keys(conditionOptions(field)).length > 0)
export const conditionOptions = (field: Field | undefined) => field?.type === 'checkbox' ? { yes: 'Có', no: 'Không' } : field?.options || {}

export function FieldProperties({ field, fields, directory, resolveSource, update, close, remove, move }: {
  field: Field, fields: Field[], directory: Directory, resolveSource: (field: Field) => Field | undefined, update: (change: Partial<Field>) => void,
  close: () => void, remove: () => void, move: (direction: number) => void
}) {
  const display = displayTypes.includes(field.type)
  const file = fileTypes.includes(field.type)
  const systemCondition = field.system && !!field.when?.length
  const condition = field.when?.[0]?.[0]
  const sources = conditionSources(fields, field.id)
  const source = sources.find(candidate => candidate.id === condition?.fieldId)
  const index = fields.indexOf(field)
  const dateVariants = ['date', 'month', 'time', 'datetime'].includes(field.type)
    ? { date: 'Ngày/tháng/năm', month: 'Tháng/năm' } : {}
  const availableTypes = field.system ? fieldTypes
    : { ...libraryFieldTypes, [field.type]: fieldTypes[field.type], ...dateVariants }
  const lockReason = field.readOnly ? 'Trường này lấy từ hồ sơ người đặt.' : 'Nghiệp vụ đặt xe cần dữ liệu của trường này.'

  function limit(key: 'min' | 'max' | 'maxLength' | 'maxMb' | 'maxFiles', label: string, positive = false) {
    return <label className="wf-control">{label}
      <input type="number" min={positive ? 1 : undefined} step={positive ? 1 : 'any'} value={field[key] ?? ''}
        disabled={!!field.locked} onChange={event => update({ [key]: event.target.value ? Number(event.target.value) : undefined })} />
    </label>
  }

  return <>
    <div className="wf-pane-head"><h3>Thuộc tính trường</h3><button type="button" className="icon-button" onClick={close} aria-label="Về thư viện trường"><X size={17} /></button></div>
    {field.system && <p className="wf-system" title={field.locked ? lockReason : 'Giữ định danh và kiểu dữ liệu phục vụ nghiệp vụ.'}><LockKeyhole size={14} /> Trường hệ thống</p>}
    <div className="wf-props">
      <label className="wf-control">Tên trường<input value={field.label} onChange={event => update({ label: event.target.value })} /></label>
      <label className="wf-control">Kiểu dữ liệu<select aria-label="Kiểu dữ liệu" value={field.type} disabled={field.system}
        onChange={event => {
          const type = event.target.value as FieldType
          update({ type, value: undefined, required: displayTypes.includes(type) || type === 'formula' ? false : field.required,
            options: undefined, min: undefined, max: undefined, maxLength: undefined, accept: undefined,
            maxMb: undefined, maxFiles: undefined, columns: undefined, formula: undefined })
        }}>
        {Object.entries(availableTypes)
          .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      {field.type !== 'divider' && <label className="wf-control">Nội dung hướng dẫn<textarea value={field.help || ''}
        onChange={event => update({ help: event.target.value })} /></label>}
      <CalculationFieldSettings field={field} fields={fields.filter(item => item.id !== field.id)}
        resolveSource={resolveSource} update={update} />
      {!display && !file && !['requester', 'route', 'tripTime', 'checkbox', 'table', 'formula'].includes(field.type) &&
        <label className="wf-control">Placeholder<input value={field.placeholder || ''} onChange={event => update({ placeholder: event.target.value })} /></label>}
      {choiceTypes.includes(field.type) && <label className="wf-control">Danh sách lựa chọn
        <textarea key={field.id} aria-label="Danh sách lựa chọn" disabled={field.system} defaultValue={Object.values(field.options || {}).join('\n')} onChange={event => {
          const options = Object.fromEntries(event.target.value.split('\n').map(line => line.trim()).filter(Boolean).map(line => [line, line]))
          update({ options })
        }} />
      </label>}
      {!file && !['divider', 'heading', 'guidance', 'requester', 'route', 'tripTime', 'participants', 'table', 'formula'].includes(field.type) && <div className="wf-control">
        <span>{field.type === 'template' ? 'Đường dẫn tới tệp mẫu' : 'Giá trị mặc định'}</span>
        <FieldControl field={{ ...field, label: field.type === 'template' ? 'Đường dẫn tới tệp mẫu' : 'Giá trị mặc định', required: false,
          readOnly: false, help: undefined, type: field.type === 'template' ? 'url' : field.type === 'multiple' ? 'select' : field.type }}
          directory={directory} editor value={field.value || ''} update={value => update({ value: String(value) })} />
      </div>}
      {!display && <div className="wf-checks" title={field.locked ? lockReason : undefined}>
        {!field.readOnly && field.type !== 'formula' && <label><input type="checkbox" checked={!!field.required} disabled={field.locked}
          onChange={event => update({ required: event.target.checked })} /> Bắt buộc khai báo</label>}
        <label><input type="checkbox" checked={!field.hidden} disabled={field.locked}
          onChange={event => update({ hidden: !event.target.checked })} /> Hiển thị trường</label>
        {field.type !== 'formula' && <label><input type="checkbox" checked={!field.readOnly} disabled={field.locked}
          onChange={event => update({ readOnly: !event.target.checked })} /> Cho phép chỉnh sửa</label>}
      </div>}
      {display && <label className="wf-check"><input type="checkbox" checked={!field.hidden}
        onChange={event => update({ hidden: !event.target.checked })} /> Hiển thị trường</label>}
      {systemCondition ? <div className="wf-rule"><strong>Điều kiện hiển thị</strong>
        <p>{field.when?.map(set => set.map(clause => {
          const parent = fields.find(item => item.id === clause.fieldId)
          return (parent?.label || clause.fieldId) + ' = ' + (parent?.options?.[clause.value] || clause.value)
        }).join(' và ')).join(' hoặc ')}</p></div>
        : !field.locked && <label className="wf-control">Điều kiện hiển thị<select aria-label="Điều kiện hiển thị" value={condition?.fieldId || ''} onChange={event => {
          const next = sources.find(item => item.id === event.target.value)
          update({ when: next ? [[{ fieldId: next.id, value: Object.keys(conditionOptions(next))[0] }]] : undefined })
        }}>
          <option value="">Luôn hiển thị</option>{sources.map(item => <option key={item.id} value={item.id}>Khi {item.label} bằng</option>)}
        </select></label>}
      {!systemCondition && source && <label className="wf-control">Giá trị điều kiện<select aria-label="Giá trị điều kiện" value={condition?.value || ''} onChange={event =>
        update({ when: [[{ fieldId: source.id, value: event.target.value }]] })}>
        {Object.entries(conditionOptions(source)).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>}
      {numericTypes.includes(field.type) && <div className="wf-two">{limit('min', 'Tối thiểu')}{limit('max', 'Tối đa')}</div>}
      {['text', 'textarea'].includes(field.type) && limit('maxLength', 'Số ký tự tối đa', true)}
      {file && <>
        <div className="wf-two">{limit('maxMb', 'Tối đa mỗi tệp (MB)', true)}{limit('maxFiles', 'Số tệp tối đa', true)}</div>
        <label className="wf-control">Định dạng tệp<input value={field.accept || ''} placeholder=".pdf, image/png" disabled={field.locked}
          onChange={event => update({ accept: event.target.value })} /></label>
      </>}
      <div className="wf-tools">
        <button type="button" className="button" disabled={index <= 0} onClick={() => move(-1)} aria-label="Đưa trường lên"><ArrowUp size={15} /></button>
        <button type="button" className="button" disabled={index >= fields.length - 1} onClick={() => move(1)} aria-label="Đưa trường xuống"><ArrowDown size={15} /></button>
        {!field.system && <button type="button" className="button danger" onClick={remove}><Trash2 size={15} /> Xóa trường</button>}
      </div>
    </div>
  </>
}
