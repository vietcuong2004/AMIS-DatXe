import { CalendarDays, Clock3, MapPin, Plus, Upload, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { TableFieldControl } from './TableFieldControl'
import { Avatar, PeoplePicker } from './BookingForm'
import { formatDuration, todayKey, tripDuration } from './model'
import type { Person, Vehicle } from './model'
import { choiceTypes, numericTypes, type Field, type Value } from './workflow-demo'

export interface Directory { people: Person[], vehicles: Vehicle[], requester: string }
const parts = (value: Value | undefined): string[] => Array.isArray(value) ? value : value ? [value] : []
export function textValue(value: Value) { return Array.isArray(value) ? value.join(', ') : value }

export function FieldControl({ field, value, update, directory, editor, minimum, leader }: {
  field: Field, value: Value | undefined, update: (value: Value) => void, directory: Directory, editor: boolean, minimum?: number, leader?: string
}) {
  const id = useId()
  const upload = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState('')
  const [personSearch, setPersonSearch] = useState('')
  const [picker, setPicker] = useState<{ role: 'leader' | 'participants', trigger: HTMLButtonElement } | null>(null)
  const disabled = !!field.readOnly
  const label = field.label
  const text = textValue(value ?? "")
  const props = { className: 'booking-input', disabled, 'aria-label': label, 'aria-describedby': field.help ? id : undefined }
  const required = !editor && !!field.required && !disabled
  const people = directory.people
  const lookup = field.type === 'vehicle' ? Object.fromEntries(directory.vehicles.map(vehicle => [vehicle.id, vehicle.name + ' · ' + vehicle.plate]))
    : ['employee', 'driver', 'participants'].includes(field.type) ? Object.fromEntries(people.map(person => [person.id, person.name])) : field.options || {}

  if (field.type === 'heading') return <h3>{label}</h3>
  if (field.type === 'guidance') return <p>{field.help || label}</p>
  if (field.type === 'divider') return <hr />
  if (field.type === 'template') return /^https?:\/\//i.test(field.value || '') ? <a href={field.value} target="_blank" rel="noreferrer">{label}</a> : <span>{label}</span>

  let control
  if (field.type === 'table') {
    control = <TableFieldControl field={field} value={value} update={update} />
  } else if (field.type === 'formula') {
    control = <output aria-label={label} className="wf-formula-result">{text || '—'}</output>
  } else if (field.type === 'route') {
    control = <div className="booking-route">
      {['Điểm đi', 'Điểm đến'].map((name, index) => <label key={name}>
        {index ? <MapPin size={17} className="route-destination" aria-hidden="true" /> : <span className="route-origin" aria-hidden="true" />}
        <input {...props} aria-label={name} placeholder={name} maxLength={160} required={required}
          value={parts(value)[index] || ''} onChange={event => update(index === 0 ? [event.target.value, parts(value)[1] || ''] : [parts(value)[0] || '', event.target.value])} />
      </label>)}
    </div>
  } else if (field.type === 'tripTime') {
    const times = Array.isArray(value) ? value : [todayKey(), '08:30', todayKey(), '17:30']
    const duration = tripDuration(times[0] + 'T' + times[1], times[2] + 'T' + times[3])
    control = <>
      <div className="booking-times">{['Ngày đi', 'Giờ đi', 'Ngày về', 'Giờ về'].map((name, index) => {
        const Icon = index % 2 ? Clock3 : CalendarDays
        return <label className="booking-clock" key={name}><input {...props} type={index % 2 ? 'time' : 'date'} required={required}
          aria-label={name} value={times[index] || ''} onChange={event => {
            const date = event.target.value
            update(times.map((item, i) => i === index || (index === 0 && i === 2 && (times[0] === times[2] || date > times[2])) ? date : item))
          }} />
          <Icon size={15} aria-hidden="true" /></label>
      })}</div>
      <p className="booking-duration">Tổng thời gian: {duration > 0 ? formatDuration(duration) : '—'}</p>
    </>
  } else if (field.type === 'requester') {
    control = <span className="booking-requester"><Avatar name={directory.requester} />{directory.requester}</span>
  } else if (field.type === 'textarea') {
    control = <textarea {...props} required={required} placeholder={field.placeholder} maxLength={field.maxLength} rows={3}
      value={text} onChange={event => update(event.target.value)} />
  } else if (field.id === 'leaderId' || field.type === 'participants') {
    const single = field.id === 'leaderId'
    const ids = single ? (text ? [text] : []) : parts(value)
    const chosen = people.filter(person => ids.includes(person.id))
    control = <>
      {!single && <input className="booking-input" type="search" aria-label="Tìm người tham gia" placeholder="Tìm người tham gia..."
        value={personSearch} onChange={event => setPersonSearch(event.target.value)} />}
      {chosen.filter(person => single || person.name.toLowerCase().includes(personSearch.toLowerCase())).map(person =>
        <div className="booking-selected-person" key={person.id}><Avatar name={person.name} />{person.name}
          <button type="button" disabled={disabled} aria-label={'Xóa ' + person.name} onClick={() => update(single ? '' : ids.filter(id => id !== person.id))}><X size={14} /></button>
        </div>)}
      <button type="button" className="booking-add-person" disabled={disabled} aria-label={'Chọn ' + label.toLowerCase()}
        onClick={event => setPicker({ role: single ? 'leader' : 'participants', trigger: event.currentTarget })}>
        <Plus size={17} />{single && ids.length ? 'Đổi người' : 'Thêm người'}
      </button>
      {picker && <PeoplePicker picker={picker} people={single ? people : people.filter(person => person.id !== leader)} initial={ids} query={single ? '' : personSearch} onClose={() => setPicker(null)}
        onConfirm={next => { update(single ? next[0] || '' : next); setPicker(null); setPersonSearch('') }} />}
    </>
  } else if (choiceTypes.includes(field.type) || ['employee', 'driver', 'vehicle'].includes(field.type)) {
    const multiple = field.type === 'multiple'
    control = <select {...props} required={required} multiple={multiple} value={multiple ? parts(value) : text}
      onChange={event => update(multiple ? Array.from(event.target.selectedOptions, option => option.value) : event.target.value)}>
      {!multiple && <option value="">{field.placeholder || 'Chọn...'}</option>}
      {Object.entries(lookup).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  } else if (field.type === 'checkbox') {
    control = <input type="checkbox" aria-label={label} required={required} checked={text === 'yes'} disabled={disabled}
      onChange={event => update(event.target.checked ? 'yes' : 'no')} />
  } else if (field.type === 'image' || field.type === 'file') {
    control = <>
      <input ref={upload} type="file" hidden aria-label={label} accept={field.accept || (field.type === 'image' ? 'image/*' : undefined)}
        multiple={field.maxFiles !== 1} onChange={event => {
          const files = Array.from(event.currentTarget.files || [])
          const types = field.accept?.split(',').map(type => type.trim().toLowerCase()).filter(Boolean)
          const invalidType = files.some(file => types?.length ? !types.some(type => type.startsWith('.') ?
            file.name.toLowerCase().endsWith(type) : type.endsWith('/*') ?
              file.type.startsWith(type.slice(0, -1)) : file.type === type) : field.type === 'image' && !file.type.startsWith('image/'))
          if (invalidType || files.some(file => field.maxMb && file.size > field.maxMb * 1024 ** 2) || (field.maxFiles && files.length > field.maxFiles)) {
            setFileError('Kiểm tra định dạng, dung lượng hoặc số tệp.')
          } else {
            setFileError('')
            update(files.map(file => file.name))
          }
          event.currentTarget.value = ''
        }} />
      <button className="button booking-upload" type="button" disabled={disabled} onClick={() => upload.current?.click()}>
        <Upload size={15} />{field.type === 'image' ? 'Tải ảnh lên' : 'Tải tệp lên'}
      </button>
      {text && <small className="wf-file-names">{text}</small>}
      {fileError && <p className="form-error" role="alert">{fileError}</p>}
    </>
  } else {
    const numeric = numericTypes.includes(field.type)
    const type = numeric ? 'number' : field.type === 'datetime' ? 'datetime-local' :
      ['date', 'month', 'time', 'url', 'email'].includes(field.type) ? field.type : 'text'
    control = <input {...props} type={type} placeholder={field.placeholder} required={required} value={text} maxLength={field.maxLength}
      min={minimum ?? field.min} max={field.max} step={numeric && (field.type === 'decimal' || field.type === 'km') ? '0.1' : undefined}
      onChange={event => update(event.target.value)} />
  }
  return <>{control}{field.help && <small id={id} className="wf-help">{field.help}</small>}</>
}
