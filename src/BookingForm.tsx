import { CalendarDays, ChevronDown, Clock3, Info, MapPin, Plus, Upload, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Dialog } from './BookingDialog'
import { addDays, api, dispatchMethods, formatDuration, matches, message, transportTypes, tripDuration } from './model'
import type { Booking, Person } from './model'
import './booking-form.css'

type PeopleRole = 'leader' | 'participants'
type PickerState = { role: PeopleRole, trigger: HTMLButtonElement }
const allowedImages = ['image/jpeg', 'image/png', 'image/webp']

function Required() {
  return <span aria-hidden="true" className="booking-required">*</span>
}

export function Avatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).slice(-2).map(word => word[0]).join('').toUpperCase()
  return <span className="booking-avatar" aria-hidden="true">{initials}</span>
}

export function PeoplePicker({ picker, people, initial, query, onClose, onConfirm }: {
  picker: PickerState
  people: Person[]
  initial: string[]
  query: string
  onClose: () => void
  onConfirm: (ids: string[]) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState(query)
  const [ids, setIds] = useState(initial)
  const single = picker.role === 'leader'

  useLayoutEffect(() => {
    const node = dialog.current
    if (!node) return
    node.showModal()
    function place(node: HTMLDialogElement) {
      const anchor = picker.trigger.getBoundingClientRect()
      const form = picker.trigger.closest('dialog')?.getBoundingClientRect()
      const margin = 12
      const left = form && window.innerWidth < 700 ? (window.innerWidth - node.offsetWidth) / 2 : anchor.left
      node.style.left = Math.max(margin, Math.min(left, window.innerWidth - node.offsetWidth - margin)) + 'px'
      node.style.top = Math.max(margin, Math.min(anchor.bottom + 12, window.innerHeight - node.offsetHeight - margin)) + 'px'
    }
    place(node)
    const resize = () => place(node)
    window.addEventListener('resize', resize)
    searchInput.current?.focus()
    return () => {
      window.removeEventListener('resize', resize)
      node.close()
    }
  }, [picker.trigger])

  return <dialog className="booking-people-picker" ref={dialog} aria-label={single ? 'Chọn trưởng đoàn' : 'Chọn người tham gia'}
    onCancel={event => { event.preventDefault(); onClose() }}>
    <input ref={searchInput} className="booking-input" placeholder="Thêm người" aria-label="Tìm người trong danh sách"
      value={search} onChange={event => setSearch(event.target.value)} />
    <div className="booking-people-list">
      <div className="booking-person-columns people-head"><span>Mã NV</span><span>Họ tên</span><span>Phòng ban</span></div>
      {people.filter(person => matches(search, person.id, person.name, person.department)).map(person =>
        <button className="booking-person-columns person-option" type="button" key={person.id} aria-pressed={ids.includes(person.id)}
          onClick={() => setIds(current => current.includes(person.id) ? current.filter(id => id !== person.id) :
            single ? [person.id] : [...current, person.id])}>
          <span>{person.id}</span><span className="person-name"><Avatar name={person.name} />{person.name}</span><span>{person.department}</span>
        </button>)}
      {!people.some(person => matches(search, person.id, person.name, person.department)) && <p className="people-empty">Không tìm thấy người phù hợp.</p>}
    </div>
    <footer className="dialog-actions"><button type="button" className="button" onClick={onClose}>Hủy</button>
      <button type="button" className="button primary" onClick={() => onConfirm(ids)}>Đồng ý</button></footer>
  </dialog>
}

function ClockInput({ type, label, value, onChange }: {
  type: 'date' | 'time', label: string, value: string, onChange: (value: string) => void
}) {
  const Icon = type === 'date' ? CalendarDays : Clock3
  return <label className="booking-clock">
    <input className="booking-input" type={type} lang="vi" aria-label={label} value={value} onChange={event => onChange(event.target.value)} required />
    <Icon size={15} aria-hidden="true" />
  </label>
}

function encodeImage(file: File) {
  return new Promise<{ name: string, data: string }>((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve({ name: file.name, data: String(reader.result).split(',')[1] }))
    reader.addEventListener('error', () => reject(new Error('Không đọc được ảnh ' + file.name + '.')))
    reader.readAsDataURL(file)
  })
}

export function CreateDialog({ start, end, people, requester, onClose, onSave }: {
  start: string
  end?: string
  people: Person[]
  requester: string
  onClose: () => void
  onSave: (item: Booking) => void
}) {
  const [startDate, setStartDate] = useState(start.slice(0, 10))
  const [startTime, setStartTime] = useState(start.slice(11))
  const startHour = Number(start.slice(11, 13))
  const [endDate, setEndDate] = useState(end?.slice(0, 10) || addDays(startDate, startHour === 23 ? 1 : 0))
  const [endTime, setEndTime] = useState(end?.slice(11) || String((startHour + 1) % 24).padStart(2, '0') + ':' + start.slice(14))
  const [picker, setPicker] = useState<PickerState | null>(null)
  const [leaderId, setLeaderId] = useState('')
  const [participantIds, setParticipantIds] = useState<string[]>([])
  const [dispatchMethod, setDispatchMethod] = useState<keyof typeof dispatchMethods>('company')
  const [transportType, setTransportType] = useState<keyof typeof transportTypes>('rental')
  const [participantSearch, setParticipantSearch] = useState('')
  const [images, setImages] = useState<File[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const upload = useRef<HTMLInputElement>(null)
  const title = useRef<HTMLInputElement>(null)

  const selfManaged = dispatchMethod === 'selfManaged'
  const needsRentalReason = selfManaged && transportType === 'rental'
  const needsApprover = !selfManaged || needsRentalReason

  const startValue = startDate + 'T' + startTime
  const endValue = endDate + 'T' + endTime
  const duration = tripDuration(startValue, endValue)
  const leader = people.find(person => person.id === leaderId)
  const participants = people.filter(person => participantIds.includes(person.id))
  const matchingParticipants = participants.filter(person => matches(participantSearch, person.name, person.id))

  function addImages(files: File[]) {
    if (!files.length) return
    if (files.some(file => !allowedImages.includes(file.type) || file.size > 2 * 1024 * 1024)) {
      setError('Chỉ tải ảnh PNG, JPEG hoặc WebP, tối đa 2 MB mỗi ảnh.')
      return
    }
    if (images.length + files.length > 3) {
      setError('Chỉ được tải tối đa 3 ảnh.')
      return
    }
    setImages(current => [...current, ...files])
    setError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!(duration > 0) || !leaderId || !images.length) {
      setError(!(duration > 0) ? 'Giờ kết thúc phải sau giờ khởi hành.' :
        !leaderId ? 'Vui lòng chọn trưởng đoàn.' : 'Vui lòng tải ít nhất một ảnh đính kèm.')
      return
    }
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      const attachments = await Promise.all(images.map(encodeImage))
      onSave(await api<Booking>('bookings', 'POST', {
        ...fields, start: startValue, end: endValue, leaderId, participantIds, attachments,
      }))
    } catch (error) {
      setError(message(error))
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title="Đặt xe" className="booking-create" onClose={onClose} busy={busy} initialFocus={title}>
    <form className="booking-form" onSubmit={submit}>
      <div className="booking-form-content">
        <section className="booking-main">
          <input ref={title} className="booking-title" name="title" aria-label="Tiêu đề chuyến đi" placeholder="Nhập tiêu đề" required maxLength={160} />
          <div className="booking-fields">
            <div className="booking-row"><span className="booking-label">Người đặt xe</span>
              <span className="booking-requester"><Avatar name={requester} />{requester}</span></div>
            <div className="booking-row booking-row-top"><span className="booking-label">Lộ trình<Required /></span>
              <div className="booking-route">
                <label><span className="route-origin" aria-hidden="true" /><input className="booking-input" name="origin" aria-label="Điểm đi" placeholder="Điểm đi" required maxLength={160} /></label>
                <label><MapPin size={17} className="route-destination" aria-hidden="true" /><input className="booking-input" name="destination" aria-label="Điểm đến" placeholder="Điểm đến" required maxLength={160} /></label>
              </div>
            </div>
            <label className="booking-row"><span className="booking-label">Mục đích</span>
              <input className="booking-input" name="purpose" placeholder="Mục đích chuyến đi" maxLength={500} /></label>
            <div className="booking-row booking-row-top"><span className="booking-label">Thời gian<Required /></span>
              <div>
                <div className="booking-times">
                  <ClockInput type="date" label="Ngày đi" value={startDate} onChange={value => {
                    if (value > endDate || startDate === endDate) setEndDate(value)
                    setStartDate(value)
                  }} />
                  <ClockInput type="time" label="Giờ đi" value={startTime} onChange={setStartTime} />
                  <span className="booking-time-separator" aria-hidden="true">–</span>
                  <ClockInput type="date" label="Ngày về" value={endDate} onChange={setEndDate} />
                  <ClockInput type="time" label="Giờ về" value={endTime} onChange={setEndTime} />
                </div>
                <div className="booking-duration" aria-live="polite">Tổng thời gian: {duration > 0 ? formatDuration(duration) : '—'}</div>
              </div>
            </div>
            <label className="booking-row"><span className="booking-label">HCTH điều phối xe<Required /></span>
              <span className="booking-select">
                <select className="booking-input" name="coordinatorId" aria-label="HCTH điều phối xe" required defaultValue="">
                  <option value="" disabled>Chọn HCTH điều phối xe</option>
                  {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select><ChevronDown size={14} aria-hidden="true" />
              </span></label>
            <label className="booking-row"><span className="booking-label">Hình thức điều phối<Required /></span>
              <span className="booking-select">
                <select className="booking-input" name="requestedDispatchMethod" aria-label="Hình thức điều phối" value={dispatchMethod} required
                  onChange={event => setDispatchMethod(event.target.value as keyof typeof dispatchMethods)}>
                  {Object.entries(dispatchMethods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select><ChevronDown size={14} aria-hidden="true" />
              </span></label>
            {selfManaged && <label className="booking-row"><span className="booking-label">Loại phương tiện<Required /></span>
              <span className="booking-select">
                <select className="booking-input" name="requestedTransportType" aria-label="Loại phương tiện" value={transportType} required
                  onChange={event => setTransportType(event.target.value as keyof typeof transportTypes)}>
                  {Object.entries(transportTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select><ChevronDown size={14} aria-hidden="true" />
              </span></label>}
            {needsApprover && <label className="booking-row"><span className="booking-label">Người phê duyệt<Required /></span>
              <span className="booking-select">
                <select className="booking-input" name="suggestedApproverId" aria-label="Người phê duyệt" defaultValue="" required>
                  <option value="">Chọn người phê duyệt</option>
                  {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select><ChevronDown size={14} aria-hidden="true" />
              </span></label>}
            {needsRentalReason && <label className="booking-row booking-row-top"><span className="booking-label">Giải trình lý do<Required /></span>
              <textarea className="booking-input booking-notes" name="requestedRentalReason" aria-label="Giải trình lý do"
                placeholder="Nhập giải trình lý do thuê xe dịch vụ" rows={3} maxLength={500} required />
            </label>}
            <div className="booking-row booking-row-top"><span className="booking-label">Ảnh đính kèm<Required /></span>
              <div className="booking-attachments">
                <input type="file" ref={upload} aria-label="Ảnh đính kèm" accept={allowedImages.join(',')} multiple hidden
                  onChange={event => {
                    addImages(Array.from(event.currentTarget.files || []))
                    event.currentTarget.value = ''
                  }} />
                <button className="button booking-upload" type="button" onClick={() => upload.current?.click()}><Upload size={15} /> Tải ảnh lên</button>
                {images.map((file, index) => <span className="booking-file" key={file.name + index}>
                  <span>{file.name}</span><button type="button" aria-label={'Xóa ảnh ' + file.name}
                    onClick={() => setImages(current => current.filter((_, i) => i !== index))}><X size={14} /></button>
                </span>)}
              </div>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
          </div>
        </section>
        <aside className="booking-people">
          <section>
            <h3>Trưởng đoàn<Required /> <Info size={15} aria-label="Chọn một người làm trưởng đoàn" /></h3>
            {leader && <div className="booking-selected-person"><Avatar name={leader.name} />{leader.name}
              <button type="button" aria-label="Xóa trưởng đoàn" onClick={() => setLeaderId('')}><X size={14} /></button></div>}
            <button className="booking-add-person" type="button" onClick={event => setPicker({ role: 'leader', trigger: event.currentTarget })}>
              <Plus size={18} />{leader ? 'Đổi người' : 'Thêm người'}
            </button>
          </section>
          <section>
            <h3>Người tham gia</h3>
            <input className="booking-input" aria-label="Tìm người tham gia" placeholder="Tìm người tham gia..."
              value={participantSearch} onChange={event => setParticipantSearch(event.target.value)} />
            {matchingParticipants.map(person => <div className="booking-selected-person" key={person.id}><Avatar name={person.name} />{person.name}
              <button type="button" aria-label={'Xóa ' + person.name} onClick={() => setParticipantIds(ids => ids.filter(id => id !== person.id))}><X size={14} /></button></div>)}
            <button className="booking-add-person" type="button" onClick={event => setPicker({ role: 'participants', trigger: event.currentTarget })}><Plus size={18} /> Thêm người</button>
          </section>
        </aside>
      </div>
      <footer className="dialog-actions"><button type="button" className="button" onClick={onClose} disabled={busy}>Đóng</button>
        <button type="submit" className="button primary" disabled={busy}>{busy ? 'Đang gửi…' : needsApprover ? 'Gửi phê duyệt' : 'Gửi'}</button></footer>
    </form>
    {picker && <PeoplePicker picker={picker} people={picker.role === 'leader' ? people : people.filter(person => person.id !== leaderId)}
      initial={picker.role === 'leader' ? (leaderId ? [leaderId] : []) : participantIds}
      query={picker.role === 'leader' ? '' : participantSearch} onClose={() => setPicker(null)}
      onConfirm={ids => {
        if (picker.role === 'leader') {
          const id = ids[0] || ''
          setLeaderId(id)
          setParticipantIds(current => current.filter(person => person !== id))
        } else {
          setParticipantIds(ids)
          setParticipantSearch('')
        }
        setError('')
        setPicker(null)
      }} />}
  </Dialog>
}
