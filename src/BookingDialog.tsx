import { CarFront, Clock3, MapPin, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { StatusBadge } from './Calendar'
import { api, browserDemo, dispatchMethods, message, statusLabel, timestamp, transportTypes } from './model'
import type { ActionForm, Booking, Person, Role, Vehicle, WorkflowAction } from './model'

export function Dialog({ title, subtitle, children, onClose, className, busy = false, initialFocus }: {
  title: string
  subtitle?: string
  children: ReactNode
  onClose: () => void
  className?: string
  busy?: boolean
  initialFocus?: RefObject<HTMLElement | null>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    initialFocus?.current?.focus()
    return () => node?.close()
  }, [initialFocus])
  return <dialog ref={dialog} className={className} aria-labelledby="dialog-title" onClose={onClose} onCancel={event => {
    if (busy) event.preventDefault()
  }}>
    <header className="dialog-head">
      <div><h2 id="dialog-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      <button className="icon-button" onClick={onClose} disabled={busy} aria-label="Đóng hộp thoại"><X size={20} /></button>
    </header>
    {children}
  </dialog>
}

function PersonField({ name, label, people, selectedId }: {
  name: string, label: string, people: Person[], selectedId?: string
}) {
  return <label>{label}<select name={name} aria-label={label} required defaultValue={people.some(person => person.id === selectedId) ? selectedId : ""}>
    <option value="" disabled>Chọn {label.toLowerCase()}</option>
    {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
  </select></label>
}

function ActionFields({ form, people, vehicles, item }: {
  form: ActionForm
  people: Person[]
  vehicles: Vehicle[]
  item: Booking
}) {
  switch (form) {
    case 'companyApprover':
      return <PersonField name="approverId" label="Người phê duyệt" people={people} selectedId={item.suggestedApproverId} />
    case 'reason':
      return <label className="span-two">Lý do từ chối<textarea name="reason" required maxLength={500} /></label>
    case 'assignment':
      return <>
        <label>Phương tiện<select name="vehicleId" required defaultValue="">
          <option value="" disabled>Chọn xe</option>
          {vehicles.map(vehicle => <option value={vehicle.id} key={vehicle.id}>{vehicle.name} · {vehicle.plate}</option>)}
        </select></label>
        <PersonField name="driverId" label="Tài xế" people={people} />
      </>
    case 'startKm':
      return <label>Km đầu<input name="startKm" type="number" min="0" step="0.1" required /></label>
    case 'finishDrive':
      return <>
        <label>Km cuối<input name="endKm" type="number" min={item.startKm ?? 0} step="0.1" required /></label>
        <label>Chi phí phát sinh (đồng)<input name="tripCost" type="number" min="0" defaultValue="0" required /></label>
      </>
    case 'returnVehicle':
      return <>
        <label className="span-two">Tình trạng xe khi trả<textarea name="returnCondition" required maxLength={500} /></label>
        <label>Đánh giá tài xế<select name="driverRating" required defaultValue="">
          <option value="" disabled>Chọn số sao</option>
          {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value} sao</option>)}
        </select></label>
      </>
    case 'rentalRequest':
      return <>
        <PersonField name="rentalApproverId" label="Người phê duyệt thuê xe dịch vụ" people={people} selectedId={item.suggestedApproverId} />
        <label className="span-two">Giải trình lý do<textarea name="rentalReason" defaultValue={item.requestedRentalReason} required maxLength={500} /></label>
      </>
    case 'rentalDetails':
      return <>
        <label>Tên xe dịch vụ<input name="rentalVehicle" required maxLength={160} /></label>
        <label>Biển số xe dịch vụ<input name="rentalPlate" required maxLength={160} /></label>
        <label>Tài xế xe dịch vụ<input name="rentalDriver" maxLength={160} /></label>
      </>
  }
}

export function DetailDialog({ item, vehicles, people, role, actor, onClose, onSave }: {
  item: Booking
  vehicles: Vehicle[]
  people: Person[]
  role?: Role
  actor?: string
  onClose: () => void
  onSave: (item: Booking) => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [selectedAction, setSelectedAction] = useState<WorkflowAction | null>(null)
  const [transport, setTransport] = useState('')
  const vehicle = vehicles.find(vehicle => vehicle.id === item.vehicleId)
  const approver = item.status === 'rentalPending' ? item.rentalApprover || item.approver : item.approver
  const assignedActor = role === 'approver' ? approver : role === 'driver' ? item.driver : undefined
  const actions = (item.actions || []).filter(action => action.role === role && (!assignedActor || assignedActor === actor))
  const choosingTransport = item.status === 'self' && actions.some(action => action.id === 'publicTransport' || action.id === 'requestRental')
  const transportAction = actions.find(action => transport === 'public' ? action.id === 'publicTransport' :
    transport === 'rental' && action.id === 'requestRental')


  async function apply(action: WorkflowAction, fields: Record<string, unknown> = {}) {
    setBusy(true)
    setError('')
    try {
      onSave(await api<Booking>('bookings/' + item.id, 'PATCH', { action: action.id, role, actor, revision: item.revision, ...fields }))
    } catch (error) {
      setError(message(error))
    } finally {
      setBusy(false)
    }
  }
  return <Dialog title={item.title} subtitle="Chi tiết chuyến đi" onClose={onClose} busy={busy}>
    <div className="dialog-body detail">
      <StatusBadge status={item.status} label={statusLabel(item.status, role)} />
      <dl>
        <div><dt><UserRound size={15} /> Người đặt</dt><dd>{item.requester}</dd></div>
        <div><dt><Clock3 size={15} /> Khởi hành</dt><dd>{timestamp(item.start)}</dd></div>
        <div><dt><Clock3 size={15} /> Kết thúc dự kiến</dt><dd>{timestamp(item.end)}</dd></div>
        <div><dt><MapPin size={15} /> Lộ trình</dt><dd>{item.origin} → {item.destination}</dd></div>
        {vehicle && <div><dt><CarFront size={15} /> Xe và tài xế</dt><dd>{vehicle.name} · {vehicle.plate} / {item.driver}</dd></div>}
        {item.passengers && <div><dt>Người đi cùng</dt><dd>{item.passengers}</dd></div>}
        {item.notes && <div><dt>Ghi chú</dt><dd>{item.notes}</dd></div>}
        <div><dt>HCTH điều phối xe</dt><dd>{item.coordinator}</dd></div>
        {item.purpose && <div><dt>Mục đích</dt><dd>{item.purpose}</dd></div>}
        {item.requestedDispatchMethod && <div><dt>Hình thức đề xuất</dt><dd>{dispatchMethods[item.requestedDispatchMethod]}</dd></div>}
        {item.requestedTransportType && <div><dt>Loại phương tiện đề xuất</dt><dd>{transportTypes[item.requestedTransportType]}</dd></div>}
        {item.requestedRentalReason && <div><dt>Giải trình lý do thuê xe</dt><dd>{item.requestedRentalReason}</dd></div>}
        {item.suggestedApprover && <div><dt>Người phê duyệt đề xuất</dt><dd>{item.suggestedApprover}</dd></div>}
        {item.dispatchMethod && <div><dt>Hình thức điều phối</dt><dd>{dispatchMethods[item.dispatchMethod]}</dd></div>}
        {item.approver && <div><dt>Người phê duyệt</dt><dd>{item.approver}</dd></div>}
        {item.rejectionReason && <div><dt>Lý do từ chối điều phối</dt><dd>{item.rejectionReason}</dd></div>}
        {item.rentalApprover && <div><dt>Người duyệt thuê xe</dt><dd>{item.rentalApprover}</dd></div>}
        {item.rentalReason && <div><dt>Lý do thuê xe</dt><dd>{item.rentalReason}</dd></div>}
        {item.rentalVehicle && <div><dt>Xe dịch vụ</dt><dd>{[item.rentalVehicle, item.rentalPlate, item.rentalDriver].filter(Boolean).join(' · ')}</dd></div>}
        {item.startKm !== undefined && <div><dt>Km đầu</dt><dd>{item.startKm}</dd></div>}
        {item.endKm !== undefined && <div><dt>Km cuối</dt><dd>{item.endKm}</dd></div>}
        {item.tripCost !== undefined && <div><dt>Chi phí phát sinh</dt><dd>{item.tripCost.toLocaleString('vi-VN')} ₫</dd></div>}
        {item.returnCondition && <div><dt>Tình trạng xe khi trả</dt><dd>{item.returnCondition}</dd></div>}
        {item.driverRating !== undefined && <div><dt>Đánh giá tài xế</dt><dd>{item.driverRating}/5 sao</dd></div>}
        {item.leader && <div><dt>Trưởng đoàn</dt><dd>{item.leader}</dd></div>}
        {!!item.participants?.length && <div><dt>Người tham gia</dt><dd>{item.participants.join(', ')}</dd></div>}
        {!!item.attachments?.length && <div><dt>Ảnh đính kèm</dt><dd className="detail-attachments">{item.attachments.map(image =>
          browserDemo ? <button key={image.id} className="button" type="button" onClick={() => {
            void import('./demo-bookings').then(({ downloadDemoAttachment }) =>
              downloadDemoAttachment(item.id, image.id, image.name)).catch(error => setError(message(error)))
          }}>{image.name}</button> :
            <a key={image.id} href={'/api/bookings/' + item.id + '/attachments/' + image.id} target="_blank" rel="noreferrer">{image.name}</a>)}</dd></div>}
      </dl>
      {choosingTransport && <form className="assignment" onSubmit={event => {
        event.preventDefault()
        if (transportAction) void apply(transportAction, Object.fromEntries(new FormData(event.currentTarget)))
      }}>
        <h3>Chọn loại phương tiện</h3>
        <div className="fields">
          <label className="span-two">Loại phương tiện
            <select aria-label="Loại phương tiện" required value={transport} disabled={busy} onChange={event => { setTransport(event.target.value); setError('') }}>
              <option value="">Chọn loại phương tiện</option>
              <option value="public">Xe công cộng</option>
              <option value="rental">Thuê xe dịch vụ</option>
            </select>
          </label>
          {transport === 'rental' && <ActionFields form="rentalRequest" item={item} people={people} vehicles={vehicles} />}
        </div>
        {transportAction && <button className="button primary" type="submit" disabled={busy}>
          {transport === 'public' ? 'Gửi HCTH' : 'Gửi phê duyệt'}
        </button>}
      </form>}
      {selectedAction?.form && <form className="assignment" onSubmit={event => {
        event.preventDefault()
        void apply(selectedAction, Object.fromEntries(new FormData(event.currentTarget)))
      }}>
        <h3>{selectedAction.label}</h3>
        <div className="fields"><ActionFields form={selectedAction.form} item={item} people={people} vehicles={vehicles} /></div>
        <button className="button" type="button" disabled={busy} onClick={() => { setSelectedAction(null); setError('') }}>Quay lại</button>{' '}
        <button className={'button ' + (selectedAction.danger ? 'danger' : 'primary')} disabled={busy}>{selectedAction.label}</button>
      </form>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
    <footer className="dialog-actions">
      <button className="button" disabled={busy} onClick={onClose}>Đóng</button>
      {!choosingTransport && !selectedAction && actions.map(action => <button key={action.id} type="button"
        className={'button ' + (action.danger ? 'danger' :
          action.id === item.requestedDispatchMethod ? 'primary' : '')} disabled={busy}
        onClick={() => {
          if (action.form) { setSelectedAction(action); setError('') }
          else void apply(action)
        }}>{action.label}</button>)}
    </footer>
  </Dialog>
}
