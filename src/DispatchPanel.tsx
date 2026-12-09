import {
  BadgeCheck, Bus, CalendarDays, CarFront, ChevronDown, CircleUserRound, ClipboardList, Clock3,
  Hash, Search, UserRoundCheck, X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Dialog } from './BookingDialog'
import { StatusBadge } from './Calendar'
import { addDays, dispatchStatuses, formatDate, formatDuration, matches, shiftDate, statuses, tripDuration } from './model'
import type { Booking, Status } from './model'
import './dispatch-panel.css'

const timeFilters = {
  all: 'Tất cả',
  today: 'Hôm nay',
  nextWeek: '7 ngày tới',
  month: 'Tháng này',
  custom: 'Khoảng ngày',
}

type TimeFilter = keyof typeof timeFilters

function dateTime(value: string) {
  return value.slice(11) + ', ' + formatDate(value.slice(0, 10), { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function peopleCount(booking: Booking) {
  const passengers = booking.participants || booking.passengers.split(/[,;\n]/).map(name => name.trim()).filter(Boolean)
  return new Set([booking.leader || booking.requester, ...passengers]).size
}

function TripCard({ booking, needsAction, onOpen, onHistory }: {
  booking: Booking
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
      <span className="dispatch-transport"><TransportIcon size={14} />{statuses[status]}</span> : <StatusBadge status={status} />}
    <footer className="dispatch-card-actions">
      <button className="dispatch-history-link" type="button" onClick={onHistory}><BadgeCheck size={17} />Quá trình phê duyệt</button>
      {needsAction && <button className="button" type="button" onClick={onOpen}>Xem yêu cầu</button>}
    </footer>
  </article>
}

export function DispatchPanel({ bookings, today, onClose, onOpen, onHistory }: {
  bookings: Booking[]
  today: string
  onClose: () => void
  onOpen: (booking: Booking) => void
  onHistory: (booking: Booking) => void
}) {
  const panel = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [general, setGeneral] = useState(false)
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
  useEffect(() => { list.current?.scrollTo(0, 0) }, [general, search, status, time, start, end])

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
  const statusOptions = general ? Object.keys(statuses) as Status[] : dispatchStatuses
  const queue = invalidRange ? [] : bookings.filter(item =>
    (general || dispatchStatuses.includes(item.status)) &&
    (!status || item.status === status) &&
    (!firstDay || item.end > firstDay + 'T00:00') &&
    (!endExclusive || item.start < endExclusive + 'T00:00') &&
    matches(search, item.title, item.purpose || '', item.id),
  ).sort((a, b) => b.start.localeCompare(a.start))

  function selectTab(value: boolean) {
    setGeneral(value)
    setStatus('')
  }

  return <dialog className="dispatch-panel" ref={panel} aria-labelledby="dispatch-title" onClose={onClose}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="dispatch-content">
      <header className="dispatch-head"><h2 id="dispatch-title"><CarFront size={18} />Chờ điều phối</h2>
        <button className="icon-button" type="button" aria-label="Đóng danh sách chờ điều phối" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="dispatch-filters">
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
            {statusOptions.map(value => <option key={value} value={value}>Trạng thái: {statuses[value]}</option>)}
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
      </div>
      <div className="dispatch-list" ref={list}>
        {queue.map(booking => <TripCard booking={booking} key={booking.id} needsAction={!general}
          onOpen={() => onOpen(booking)} onHistory={() => onHistory(booking)} />)}
        {!queue.length && <p className="dispatch-empty"><ClipboardList size={23} />Không có yêu cầu phù hợp.</p>}
      </div>
    </section>
  </dialog>
}

export function ApprovalHistoryDialog({ booking, onClose }: { booking: Booking, onClose: () => void }) {
  const formatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
  return <Dialog title="Quá trình phê duyệt" subtitle={booking.title} className="dispatch-history-dialog" onClose={onClose}>
    <div className="dialog-body dispatch-history-body">
      <div className="dispatch-history-current"><strong>Trạng thái hiện tại</strong><StatusBadge status={booking.status} /></div>
      {booking.approver && <p>Người phê duyệt được chỉ định: {booking.approver}</p>}
      {booking.history?.length ? <ol className="dispatch-history-steps">
        {booking.history.map((entry, index) => {
          const approved = entry.previous === 'approvalPending' && (entry.status === 'pending' || entry.status === 'self')
          const label = approved ? 'Đã phê duyệt' : !entry.previous && entry.status === 'approvalPending' ?
            'Đã gửi phê duyệt' : statuses[entry.status]
          return <li key={index}><BadgeCheck size={17} /><div><strong>{label}</strong>
            {approved && <small>{statuses[entry.status]}</small>}
            <time dateTime={entry.at}>{formatter.format(new Date(entry.at))}</time>
          </div></li>
        })}
      </ol> : <p>Chưa có lịch sử thay đổi được lưu.</p>}
    </div>
    <footer className="dialog-actions"><button type="button" className="button" onClick={onClose}>Đóng</button></footer>
  </Dialog>
}
