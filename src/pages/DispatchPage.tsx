import {
  BadgeCheck, Bell, Bus, CalendarDays, CarFront, ChevronDown, CircleUserRound, ClipboardList, Clock3,
  Hash, Search, UserRoundCheck, X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Dialog } from '../BookingDialog'
import { StatusBadge } from '../Calendar'
import { addDays, calendarStatuses, formatDate, formatDuration, matches, roleLabels, shiftDate, statusLabel, tripDuration } from '../model'
import type { Booking, Person, Role, Status } from '../model'
import '../dispatch-panel.css'

const timeFilters = {
  all: 'Tất cả',
  today: 'Hôm nay',
  nextWeek: '7 ngày tới',
  month: 'Tháng này',
  custom: 'Khoảng ngày',
}

type TimeFilter = keyof typeof timeFilters

const workspaces = [
  ['requester', 'Tôi đặt'],
  ['coordinator', 'Điều phối và phê duyệt'],
  ['handover', 'Nhận và trả xe'],
  ['driver', 'Lái xe'],
] as const

const historyTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})

function dateTime(value: string) {
  return value.slice(11) + ', ' + formatDate(value.slice(0, 10), { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function peopleCount(booking: Booking) {
  const passengers = booking.participants || booking.passengers.split(/[,;\n]/).map(name => name.trim()).filter(Boolean)
  return new Set([booking.leader || booking.requester, ...passengers]).size
}

function TripCard({ booking, role, needsAction, onOpen, onHistory }: {
  booking: Booking
  role: Role
  needsAction: boolean
  onOpen: () => void
  onHistory: () => void
}) {
  const { status, requester, start, end, origin, destination } = booking
  const TransportIcon = status === 'public' ? Bus : CarFront
  return <article className="dispatch-card">
    <h3><button className="dispatch-trip-title" type="button" onClick={onOpen}>{booking.title}</button></h3>
    <dl className="dispatch-card-info">
      <div><dt><Hash size={14} /><span className="sr-only">Mã chuyến đi</span></dt><dd title={booking.id}>{booking.id}</dd></div>
      <div><dt><CircleUserRound size={17} /><span className="sr-only">Người đặt xe</span></dt><dd>{requester}</dd></div>
      <div><dt><CalendarDays size={17} /><span className="sr-only">Thời gian</span></dt><dd><time dateTime={start}>{dateTime(start)}</time> - <time dateTime={end}>{dateTime(end)}</time></dd></div>
      <div><dt><CalendarDays size={17} /><span className="sr-only">Thời lượng</span></dt><dd>Tổng thời gian: {formatDuration(tripDuration(start, end))}</dd></div>
      <div><dt><Clock3 size={17} /><span className="sr-only">Lộ trình</span></dt><dd className="dispatch-route" title={origin + ' - ' + destination}>{origin} - {destination}</dd></div>
      <div><dt><UserRoundCheck size={16} /><span className="sr-only">Số người</span></dt><dd>{peopleCount(booking)} người</dd></div>
    </dl>
    {status === 'rental' || status === 'public' ?
      <span className="dispatch-transport"><TransportIcon size={14} />{statusLabel(status)}</span> : <StatusBadge status={status} label={statusLabel(status, role)} />}
    <footer className="dispatch-card-actions">
      <button className="dispatch-history-link" type="button" onClick={onHistory}><BadgeCheck size={17} />Quá trình phê duyệt</button>
      {needsAction && <button className="button" type="button" onClick={onOpen}>Xem yêu cầu</button>}
    </footer>
  </article>
}

export function DispatchPage({ bookings, today, requester, people, initialRole, showNotifications, onClose, onOpen, onHistory }: {
  bookings: Booking[]
  today: string
  requester: string
  people: Person[]
  initialRole: Role
  showNotifications: boolean
  onClose: () => void
  onOpen: (booking: Booking, role: Role, actor?: string) => void
  onHistory: (booking: Booking) => void
}) {
  const panel = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [role, setRole] = useState<Role>(initialRole)
  const [selectedActor, setSelectedActor] = useState('')
  const [general, setGeneral] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(showNotifications)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<Status | ''>('')
  const [time, setTime] = useState<TimeFilter>('all')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')

  useEffect(() => {
    const node = panel.current
    node?.showModal()
    return () => node?.close()
  }, [])
  useEffect(() => { list.current?.scrollTo(0, 0) }, [role, general, search, status, time, start, end])

  const firstDay = time === 'today' || time === 'nextWeek' ? today :
    time === 'month' ? today.slice(0, 7) + '-01' : time === 'custom' ? start : ''
  const endExclusive = {
    all: '',
    today: addDays(today, 1),
    nextWeek: addDays(today, 7),
    month: shiftDate(today, 'month', 1),
    custom: end ? addDays(end, 1) : '',
  }[time]
  const invalidRange = time === 'custom' && !!start && !!end && start > end
  const actors = [...new Set(role === 'coordinator' ? people.map(person => person.name) : bookings.flatMap(item => role === 'driver'
    ? [item.driver] : role === 'approver' ? [item.approver, item.rentalApprover] : [])
    .filter((name): name is string => !!name))].sort((a, b) => a.localeCompare(b, 'vi'))
  const actor = actors.includes(selectedActor) ? selectedActor : actors[0]
  const bookingApprover = (item: Booking) => item.status === 'rentalPending' ? item.rentalApprover || item.approver : item.approver
  const hasAction = (booking: Booking) => !!booking.actions?.some(action => action.role === role) &&
    (role !== 'approver' || !bookingApprover(booking) || bookingApprover(booking) === actor)
  const roleBookings = bookings.filter(item => {
    if (role === 'coordinator') return !item.coordinatorId || item.coordinator === actor
    if (role === 'requester') return item.requester === requester
    if (role === 'handover') return item.requester === requester && calendarStatuses.includes(item.status)
    if (role === 'driver') return !!actor && item.driver === actor && calendarStatuses.includes(item.status)
    if (role === 'approver') return (!!actor && (item.approver === actor || item.rentalApprover === actor)) ||
      (!bookingApprover(item) && hasAction(item))
    return true
  })
  const scope = general ? roleBookings : roleBookings.filter(hasAction)
  const statusOptions = [...new Set(scope.map(item => item.status))]
  const notifications = roleBookings.flatMap(booking => (booking.history || []).flatMap((entry, index) =>
    entry.notify?.includes(role) ? [{ booking, entry, index }] : [],
  )).sort((a, b) => b.entry.at.localeCompare(a.entry.at))
  const queue = invalidRange ? [] : scope.filter(item =>
    (!status || item.status === status) &&
    (!firstDay || item.end > firstDay + 'T00:00') &&
    (!endExclusive || item.start < endExclusive + 'T00:00') &&
    matches(search, item.title, item.purpose || '', item.id),
  ).sort((a, b) => b.start.localeCompare(a.start))

  function selectTab(value: boolean) {
    setGeneral(value)
    setStatus('')
  }

  function selectRole(value: Role) {
    setRole(value)
    setSelectedActor('')
    setStatus('')
  }

  return <dialog className="dispatch-panel" ref={panel} aria-labelledby="dispatch-title" onClose={onClose}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="dispatch-content">
      <header className="dispatch-head"><h2 id="dispatch-title"><CarFront size={18} />Chờ điều phối</h2>
        <div className="dispatch-head-actions">
          <button className="icon-button" type="button" aria-label="Thông báo theo vai trò" aria-pressed={notificationsOpen}
            onClick={() => setNotificationsOpen(value => !value)}><Bell size={17} /></button>
          <button className="icon-button" type="button" aria-label="Đóng danh sách chờ điều phối" onClick={onClose}><X size={18} /></button>
        </div>
      </header>
      <div className="dispatch-filters">
        <nav className="dispatch-workspaces" aria-label="Vai trò trong luồng đặt xe">
          {workspaces.map(([value, label]) => {
            const selected = value === role || (value === 'coordinator' && role === 'approver')
            return <button key={value} type="button" aria-pressed={selected} onClick={() => selectRole(value)}>{label}</button>
          })}
        </nav>
        {(role === 'coordinator' || role === 'approver') && <div className="dispatch-role-select">
          <label>Vai trò xử lý <select value={role} onChange={event => selectRole(event.target.value as Role)}>
            <option value="coordinator">HCTH</option><option value="approver">Người phê duyệt</option>
          </select></label>
        </div>}
        {(role === 'coordinator' || role === 'approver' || role === 'driver') && actors.length > 0 && <div className="dispatch-role-select">
          <label>{roleLabels[role]} <select aria-label={roleLabels[role]} value={actor} onChange={event => {
            setSelectedActor(event.target.value)
            setStatus('')
          }}>
            {actors.map(name => <option key={name}>{name}</option>)}
          </select></label>
        </div>}
        {!notificationsOpen && <>
        <div className="dispatch-tabs" aria-label="Phạm vi yêu cầu">
          <button type="button" aria-pressed={!general} onClick={() => selectTab(false)}>Cần xử lý</button>
          <button type="button" aria-pressed={general} onClick={() => selectTab(true)}>Theo dõi chung</button>
        </div>
        <label className="search dispatch-search"><Search size={16} /><input aria-label="Tìm yêu cầu"
          placeholder="Tìm kiếm theo mục đích, mã chuyến đi" value={search} onChange={event => setSearch(event.target.value)} />
          {search && <button type="button" aria-label="Xóa tìm kiếm yêu cầu" onClick={() => setSearch('')}><X size={15} /></button>}
        </label>
        <div className="dispatch-filter-row">
          <label><select aria-label="Trạng thái điều phối" value={status} onChange={event => setStatus(event.target.value as Status | '')}>
            <option value="">Trạng thái: Tất cả</option>
            {statusOptions.map(value => <option key={value} value={value}>Trạng thái: {statusLabel(value, role)}</option>)}
          </select><ChevronDown size={14} aria-hidden="true" /></label>
          <label><select aria-label="Thời gian" value={time} onChange={event => setTime(event.target.value as TimeFilter)}>
            {Object.entries(timeFilters).map(([value, label]) => <option key={value} value={value}>Thời gian: {label}</option>)}
          </select><ChevronDown size={14} aria-hidden="true" /></label>
        </div>
        {time === 'custom' && <div className="dispatch-date-range">
          <label>Từ ngày<input type="date" value={start} onChange={event => setStart(event.target.value)} /></label>
          <label>Đến ngày<input type="date" value={end} onChange={event => setEnd(event.target.value)} /></label>
        </div>}
        {invalidRange && <p className="form-error" role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>}
        </>}
      </div>
      {notificationsOpen ? <div className="dispatch-list" ref={list}>
        <h3 className="dispatch-notification-heading">Thông báo</h3>
        {notifications.map(({ booking, entry, index }) => <button className="dispatch-notification" key={booking.id + index} type="button"
          onClick={() => onOpen(booking, role, actor)}>
          <strong>{booking.title}</strong><span>{entry.label || statusLabel(entry.status, role)} · {statusLabel(entry.status, role)}</span>
          {entry.details && <span>Xe và tài xế: {entry.details}</span>}
          {entry.reason && <span>{entry.reason}</span>}
          <time dateTime={entry.at}>{historyTime.format(new Date(entry.at))}</time>
        </button>)}
        {!notifications.length && <p className="dispatch-empty">Chưa có thông báo.</p>}
      </div> : <div className="dispatch-list" ref={list}>
        {queue.map(booking => <TripCard booking={booking} key={booking.id} role={role} needsAction={hasAction(booking)}
          onOpen={() => onOpen(booking, role, actor)} onHistory={() => onHistory(booking)} />)}
        {!queue.length && <p className="dispatch-empty"><ClipboardList size={23} />Không có yêu cầu phù hợp.</p>}
      </div>}
    </section>
  </dialog>
}

export function ApprovalHistoryDialog({ booking, onClose }: { booking: Booking, onClose: () => void }) {
  return <Dialog title="Quá trình phê duyệt" subtitle={booking.title} className="dispatch-history-dialog" onClose={onClose}>
    <div className="dialog-body dispatch-history-body">
      <div className="dispatch-history-current"><strong>Trạng thái hiện tại</strong><StatusBadge status={booking.status} /></div>
      {booking.approver && <p>Người phê duyệt được chỉ định: {booking.approver}</p>}
      {booking.history?.length ? <ol className="dispatch-history-steps">
        {booking.history.map((entry, index) => {
          const approved = entry.previous === 'approvalPending' && (entry.status === 'pending' || entry.status === 'self')
          const label = entry.label ?? (approved ? 'Đã phê duyệt' : !entry.previous && entry.status === 'approvalPending' ?
            'Đã gửi phê duyệt' : statusLabel(entry.status))
          const actor = entry.actor || (entry.role ? roleLabels[entry.role] : '')
          return <li key={index}><BadgeCheck size={17} /><div><strong>{label}</strong>
            {(approved || entry.role) && <small>{actor && actor + ' · '}{statusLabel(entry.status)}</small>}
            {entry.reason && <small>{entry.reason}</small>}
            <time dateTime={entry.at}>{historyTime.format(new Date(entry.at))}</time>
          </div></li>
        })}
      </ol> : <p>Chưa có lịch sử thay đổi được lưu.</p>}
    </div>
    <footer className="dialog-actions"><button type="button" className="button" onClick={onClose}>Đóng</button></footer>
  </Dialog>
}
