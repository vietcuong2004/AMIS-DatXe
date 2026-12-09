import { CarFront, Clock3, MapPin, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { StatusBadge } from './Calendar'
import { api, dispatchMethods, message, timestamp } from './model'
import type { Booking, Status, Vehicle } from './model'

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

const availableActions: Partial<Record<Status, [Status, string][]>> = {
  approvalPending: [['approvalRejected', 'Từ chối phê duyệt'], ['pending', 'Phê duyệt']],
  approvalRejected: [['cancelled', 'Hủy chuyến'], ['approvalPending', 'Gửi phê duyệt lại']],
  pending: [['self', 'Bộ phận tự túc'], ['cancelled', 'Hủy chuyến']],
  ready: [['pending', 'Thu hồi phân xe'], ['active', 'Xác nhận nhận xe']],
  active: [['done', 'Xác nhận trả xe']],
  self: [['pending', 'Thu hồi'], ['public', 'Chọn xe công cộng'], ['rentalPending', 'Đề nghị thuê xe']],
  rentalPending: [['rentalRejected', 'Từ chối thuê'], ['rental', 'Duyệt thuê xe']],
  rentalRejected: [['cancelled', 'Hủy chuyến'], ['pending', 'Gửi lại']],
}

export function DetailDialog({ item, vehicles, onClose, onSave }: { item: Booking, vehicles: Vehicle[], onClose: () => void, onSave: (item: Booking) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const vehicle = vehicles.find(vehicle => vehicle.id === item.vehicleId)
  const actions = availableActions[item.status] || []
  async function apply(status: Status, fields: Record<string, unknown> = {}) {
    setBusy(true)
    setError('')
    const next = item.status === 'approvalPending' && status === 'pending' && item.dispatchMethod === 'selfManaged' ? 'self' : status
    try {
      onSave(await api<Booking>('bookings/' + item.id, 'PATCH', { status: next, revision: item.revision, ...fields }))
    } catch (error) {
      setError(message(error))
    } finally {
      setBusy(false)
    }
  }
  return <Dialog title={item.title} subtitle="Chi tiết chuyến đi" onClose={onClose}>
    <div className="dialog-body detail">
      <StatusBadge status={item.status} />
      <dl>
        <div><dt><UserRound size={15} /> Người đặt</dt><dd>{item.requester}</dd></div>
        <div><dt><Clock3 size={15} /> Khởi hành</dt><dd>{timestamp(item.start)}</dd></div>
        <div><dt><Clock3 size={15} /> Kết thúc dự kiến</dt><dd>{timestamp(item.end)}</dd></div>
        <div><dt><MapPin size={15} /> Lộ trình</dt><dd>{item.origin} → {item.destination}</dd></div>
        {vehicle && <div><dt><CarFront size={15} /> Xe và tài xế</dt><dd>{vehicle.name} · {vehicle.plate} / {item.driver}</dd></div>}
        {item.passengers && <div><dt>Người đi cùng</dt><dd>{item.passengers}</dd></div>}
        {item.notes && <div><dt>Ghi chú</dt><dd>{item.notes}</dd></div>}
        <div><dt>Điều phối</dt><dd>{item.coordinator}</dd></div>
        {item.purpose && <div><dt>Mục đích</dt><dd>{item.purpose}</dd></div>}
        {item.dispatchMethod && <div><dt>Hình thức điều phối</dt><dd>{dispatchMethods[item.dispatchMethod]}</dd></div>}
        {item.approver && <div><dt>Người phê duyệt</dt><dd>{item.approver}</dd></div>}
        {item.leader && <div><dt>Trưởng đoàn</dt><dd>{item.leader}</dd></div>}
        {!!item.participants?.length && <div><dt>Người tham gia</dt><dd>{item.participants.join(', ')}</dd></div>}
        {!!item.attachments?.length && <div><dt>Ảnh đính kèm</dt><dd className="detail-attachments">{item.attachments.map(image =>
          <a key={image.id} href={'/api/bookings/' + item.id + '/attachments/' + image.id} target="_blank" rel="noreferrer">{image.name}</a>)}</dd></div>}
      </dl>
      {item.status === 'pending' && <form className="assignment" onSubmit={event => {
        event.preventDefault()
        void apply('ready', Object.fromEntries(new FormData(event.currentTarget)))
      }}>
        <h3>Phân xe công ty</h3>
        <div className="fields">
          <label>Phương tiện<select name="vehicleId" aria-label="Phương tiện" required defaultValue="">
            <option value="" disabled>Chọn xe</option>
            {vehicles.map(vehicle => <option value={vehicle.id} key={vehicle.id}>{vehicle.name} · {vehicle.plate}</option>)}
          </select></label>
          <label>Tài xế<input name="driver" required maxLength={160} placeholder="Họ và tên" /></label>
        </div>
        <button className="button primary" disabled={busy}>Xác nhận phân xe</button>
      </form>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
    <footer className="dialog-actions">
      <button className="button" onClick={onClose}>Đóng</button>
      {actions.map(([status, label]) => <button key={status} className={'button ' + (status.endsWith('Rejected') || status === 'cancelled' ? 'danger' : item.status === 'approvalPending' ? 'primary' : '')}
        onClick={() => void apply(status)} disabled={busy}>{label}</button>)}
    </footer>
  </Dialog>
}
