import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  Archive, ArrowLeftRight, Bell, Bike, Box, Cable, CalendarDays, CarFront, ChartPie, ChevronDown,
  ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, ClipboardList, Ellipsis, Grid2X2,
  Grip, History, Inbox, Mail, MessageCircle, PanelLeftClose, Plus, RefreshCw,
  Search, Settings, ShoppingCart, Sparkles, SquareCheck, Trash2, TriangleAlert, UserRound, Wrench, X,
} from 'lucide-react'
import { Calendar } from './Calendar'
import { DetailDialog } from './BookingDialog'
import { CreateDialog } from './BookingForm'
import { ApprovalHistoryDialog, DispatchPanel } from './DispatchPanel'
import {
  api, calendarStatuses, formatDate, formatMonth, formatWeek, matches, message, onDay, shiftDate, statuses, todayKey,
} from './model'
import type { Booking, Person, Role, Status, Vehicle, View } from './model'
import './styles.css'

const views: Record<View, string> = { day: 'Ngày', week: 'Tuần', month: 'Tháng' }
const sections = [
  ['Tổng quan', Grid2X2, false], ['Tài sản', Box, true], ['Quản lý ô tô', CarFront, true],
  ['Tài sản chờ', Box, false], ['Vật tư - Linh kiện', Cable, true], ['Cấp phát - Thu hồi', UserRound, false],
  ['Điều chuyển tài sản', ArrowLeftRight, false], ['Sửa chữa', Wrench, true], ['Bảo dưỡng', Bike, true],
  ['Mất - Hủy - Thanh lý', TriangleAlert, false], ['Việc cần làm', SquareCheck, false], ['Kiểm kê', Inbox, false],
  ['Kiểm đếm', Box, false], ['Kiểm tra hàng ngày', ClipboardCheck, false], ['Khấu hao - Phân bổ', History, true],
  ['Báo cáo', ChartPie, false], ['Quá trình sử dụng', History, false], ['Hệ thống', Settings, true],
  ['Thùng rác', Trash2, true],
] as const
const shortcuts = [MessageCircle, CalendarDays, Mail, Archive, ClipboardList, UserRound, History, Sparkles, MessageCircle] as const
type Page = 'calendar' | 'dispatch' | 'fleet'
type DialogState = { start: string, end?: string } | { booking: Booking, role?: Role, actor?: string } | { history: Booking } | null

function App() {
  const today = todayKey()
  const [date, setDate] = useState(today)
  const [view, setView] = useState<View>('day')
  const [page, setPage] = useState<Page>('calendar')
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [directory, setDirectory] = useState({ people: [] as Person[], requester: '' })
  const [dispatchEntry, setDispatchEntry] = useState<{ role: Role, notifications: boolean }>({ role: 'coordinator', notifications: false })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selected, setSelected] = useState('')
  const [vehicleSearch, setVehicleSearch] = useState('')
  const [status, setStatus] = useState<Status | ''>('')
  const [dialog, setDialog] = useState<DialogState>(null)
  const [notice, setNotice] = useState('')
  const [expanded, setExpanded] = useState(true)
  const [navCollapsed, setNavCollapsed] = useState(false)
  const [fleetCollapsed, setFleetCollapsed] = useState(false)
  const [dockCollapsed, setDockCollapsed] = useState(false)
  const [launcherOpen, setLauncherOpen] = useState(false)
  const [carMenuTop, setCarMenuTop] = useState<number | null>(null)
  const carMenuTrigger = useRef<HTMLButtonElement>(null)
  const carMenu = useRef<HTMLDivElement>(null)
  const carMenuOpen = carMenuTop !== null

  useEffect(() => {
    if (!carMenuOpen) return
    carMenu.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus()

    function dismissOutside(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && !carMenu.current?.contains(target) && !carMenuTrigger.current?.contains(target)) {
        setCarMenuTop(null)
      }
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setCarMenuTop(null)
      carMenuTrigger.current?.focus()
    }

    function dismissOnResize() { setCarMenuTop(null) }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    window.addEventListener('resize', dismissOnResize)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
      window.removeEventListener('resize', dismissOnResize)
    }
  }, [carMenuOpen])

  async function load(showLoading = true) {
    if (showLoading) setLoading(true)
    setLoadError('')
    try {
      const state = await api<{ vehicles: Vehicle[], bookings: Booking[], people: Person[], currentRequester: string }>('state')
      setVehicles(state.vehicles)
      setBookings(state.bookings)
      setDirectory({ people: state.people, requester: state.currentRequester })
    } catch (error) {
      setLoadError(message(error))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const filteredVehicles = vehicles.filter(vehicle => matches(vehicleSearch, vehicle.name, vehicle.plate))
  const visibleVehicles = filteredVehicles.filter(vehicle => !selected || vehicle.id === selected)
  const period = view === 'month' ? formatMonth(date) :
    view === 'week' ? formatWeek(date) :
    formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const scheduled = bookings.filter(item => calendarStatuses.includes(item.status) &&
    visibleVehicles.some(vehicle => vehicle.id === item.vehicleId) && (!status || item.status === status))
  const dayBookings = scheduled.filter(item => onDay(item, date))

  function save(item: Booking) {
    setBookings(current => current.some(booking => booking.id === item.id)
      ? current.map(booking => booking.id === item.id ? item : booking)
      : [...current, item])
    setDialog(null)
    setNotice(item.revision === 0 ? 'Đã gửi yêu cầu cho HCTH.' : 'Đã cập nhật chuyến đi.')
  }

  function showTrip(booking: Booking, role?: Role, actor?: string) { setDialog({ booking, role, actor }) }
  function openDispatch(role: Role, notifications = false) {
    setDispatchEntry({ role, notifications })
    setPage('dispatch')
  }
  function create(start?: string) { setDialog(start ? { start } : { start: date + 'T08:30', end: date + 'T17:30' }) }
  return <div className={'amis-shell' + (navCollapsed ? ' nav-collapsed' : '') + (dockCollapsed ? ' dock-collapsed' : '')}>
    <header className="topbar">
      <div className="breadcrumbs">
        <button className="top-action" aria-label="Menu ứng dụng" aria-expanded={launcherOpen} onClick={() => setLauncherOpen(value => !value)}><Grip size={23} /></button>
        <span className="module-icon"><Box size={22} /></span><strong>Tài sản</strong>
      </div>
      {launcherOpen && <div className="launcher">
        <button className="button" onClick={() => { setPage('calendar'); setLauncherOpen(false) }}>Lịch đội xe</button>
        <button className="button" onClick={() => { setPage('fleet'); setLauncherOpen(false) }}>Danh sách xe</button>
      </div>}
      <div className="top-tools">
        <Wrench size={18} /><span className="top-tool-store"><ShoppingCart size={20} /></span>
        <span className="avatar top-avatar">TS</span><button type="button" className="top-action dispatch-notification-trigger" aria-label="Thông báo chuyến xe"
          onClick={() => openDispatch('requester', true)}><Bell size={20} /></button><CircleHelp size={20} /><Ellipsis size={21} /><Settings size={20} /><span className="avatar team-avatar">HC</span>
      </div>
    </header>
    <aside className="rail">
      <nav aria-label="Tài sản" onScroll={() => setCarMenuTop(null)}>
        {sections.map(([label, Icon, nested]) => {
          const isCars = label === 'Quản lý ô tô'
          return <button key={label} ref={isCars ? carMenuTrigger : undefined} type="button"
            className={'rail-button' + (isCars ? ' selected' : '')} disabled={!isCars}
            aria-expanded={isCars ? carMenuOpen : undefined} aria-controls={isCars && carMenuOpen ? 'car-management-menu' : undefined}
            aria-haspopup={isCars ? 'dialog' : undefined}
            onClick={isCars ? event => {
              const top = event.currentTarget.getBoundingClientRect().top
              setCarMenuTop(current => current === null ? top : null)
              setLauncherOpen(false)
            } : undefined} aria-label={label} title={label}>
            <Icon size={17} /><span>{label}</span>{nested && <ChevronRight className="rail-chevron" size={14} />}
          </button>
        })}
      </nav>
      {carMenuOpen && <div id="car-management-menu" className="car-management-menu" role="dialog"
        aria-label="Quản lý ô tô" ref={carMenu} style={{ top: 'clamp(8px, ' + carMenuTop + 'px, 100dvh - 156px)' }}>
        {([
          ['Tổng quan', 'Danh sách xe', 'fleet'],
          ['Vận hành', 'Phân xe', 'calendar'],
        ] as const).map(([group, label, destination]) => <section key={destination}>
          <h2>{group}</h2>
          <button type="button" aria-current={(page === 'fleet' ? 'fleet' : 'calendar') === destination ? 'page' : undefined}
            onClick={() => {
              setPage(destination)
              setCarMenuTop(null)
              carMenuTrigger.current?.focus()
            }}>{label}</button>
        </section>)}
      </div>}
      <button className="collapse-button" onClick={() => { setNavCollapsed(value => !value); setCarMenuTop(null) }} aria-label={navCollapsed ? 'Mở menu trái' : 'Thu gọn menu trái'}><PanelLeftClose size={17} /></button>
    </aside>
    <aside className="app-dock" aria-label="Thanh công cụ">
      {!dockCollapsed && <div className="dock-items" aria-hidden="true">
        {shortcuts.map((Icon, index) => <span key={index} className="dock-icon"><Icon size={15} /></span>)}<Settings className="dock-settings" size={19} />
      </div>}
      <button className="collapse-button" onClick={() => setDockCollapsed(value => !value)} aria-label={dockCollapsed ? 'Hiện thanh công cụ' : 'Thu gọn thanh công cụ'}><ChevronRight size={16} /></button>
    </aside>
    <div className="app-shell">
      <main className={page !== 'fleet' ? 'calendar-page' : ''}>
        {page !== 'fleet' ? <h1 className="sr-only">Lịch đội xe</h1> : <div className="page-head">
          <div>
            <h1>Danh sách xe</h1>
            <p>Phương tiện do Phòng HCTH - Hà Nội quản lý.</p>
          </div>
          <div className="page-actions">
            <button className="button primary" onClick={() => create()}><Plus size={19} /> Đặt xe</button>
          </div>
        </div>}
        {loading && <div className="panel information">Đang tải lịch đội xe…</div>}
        {loadError && <div className="panel information" role="alert">{loadError} <button className="button" onClick={() => void load()}>Thử lại</button></div>}
        {!loading && !loadError && page !== 'fleet' && <div className={'board' + (fleetCollapsed ? ' fleet-collapsed' : '')}>
          <aside className="panel fleet-filter" aria-label="Lọc theo phương tiện">
            {!fleetCollapsed && <><label className="search"><Search size={16} /><input aria-label="Tìm phương tiện" placeholder="Tìm kiếm tài nguyên" value={vehicleSearch} onChange={event => { setVehicleSearch(event.target.value); setSelected('') }} />
              {vehicleSearch && <button onClick={() => setVehicleSearch('')} aria-label="Xóa tìm kiếm"><X size={14} /></button>}</label>
            <button className="fleet-option all" onClick={() => setSelected('')} aria-pressed={!selected}><CarFront size={17} /> Tất cả xe</button>
            <button className="fleet-group" onClick={() => setExpanded(value => !value)} aria-expanded={expanded}><ChevronDown size={14} className={expanded ? '' : 'collapsed'} /> Phòng HCTH - Hà Nội <span className="count">{vehicles.length}</span></button>
            {expanded && filteredVehicles.map(vehicle => <button key={vehicle.id} onClick={() => setSelected(vehicle.id)}
              className={'fleet-option ' + (selected === vehicle.id ? 'chosen' : '')} aria-pressed={selected === vehicle.id}
              title={vehicle.name + ' (' + vehicle.plate + ')'}>
              <span>{vehicle.name} ({vehicle.plate})</span>
            </button>)}
            {expanded && !filteredVehicles.length && <p className="small-empty">Không tìm thấy xe.</p>}</>}
            <button className="collapse-button" onClick={() => setFleetCollapsed(value => !value)} aria-label={fleetCollapsed ? 'Mở danh sách xe' : 'Thu gọn danh sách xe'}><PanelLeftClose size={17} /></button>
          </aside>
          <section className="panel calendar-panel" aria-label="Lịch điều phối">
            <div className="calendar-toolbar">
              <div className="date-toolbar">
                <button className="button today-button" onClick={() => setDate(today)}>Hôm nay</button>
                <div className="arrows">
                  <button className="icon-button" aria-label="Kỳ trước" onClick={() => setDate(shiftDate(date, view, -1))}><ChevronLeft size={17} /></button>
                  <button className="icon-button" aria-label="Kỳ sau" onClick={() => setDate(shiftDate(date, view, 1))}><ChevronRight size={17} /></button>
                </div>
                <label className="date-control"><span>{period}</span><ChevronDown size={15} />
                  <input type="date" aria-label="Chọn ngày" value={date} onChange={event => { if (event.target.value) setDate(event.target.value) }} />
                </label>
              </div>
              <div className="view-toolbar">
                <button className="icon-button refresh-button" onClick={() => void load(false)} aria-label="Làm mới lịch" title="Làm mới lịch"><RefreshCw size={16} /></button>
                <label className="select-control"><select aria-label="Lọc theo trạng thái lịch" value={status} onChange={event => setStatus(event.target.value as Status | '')}>
                  <option value="">Tất cả lịch</option>{calendarStatuses.map(value => <option key={value} value={value}>{statuses[value]}</option>)}
                </select><ChevronDown size={14} /></label>
                <div className="segments" aria-label="Chế độ lịch">
                  {(Object.keys(views) as View[]).map(value => <button key={value} onClick={() => setView(value)} aria-pressed={value === view}>{views[value]}</button>)}
                </div>
                <button className="button primary" onClick={() => create()}><Plus size={17} /> Đặt xe</button>
                <button className="button dispatch-button" onClick={() => openDispatch('coordinator')}>
                  Chờ điều phối
                </button>
              </div>
            </div>
            <Calendar date={date} today={today} view={view} vehicles={visibleVehicles} bookings={view === 'day' ? dayBookings : scheduled}
              onOpen={showTrip} onCreate={create} onDayClick={day => { setDate(day); setView('day') }} />
          </section>
        </div>}
        {!loading && !loadError && page === 'dispatch' && <DispatchPanel key={dispatchEntry.role + dispatchEntry.notifications} bookings={bookings} today={today} requester={directory.requester} people={directory.people}
          initialRole={dispatchEntry.role} showNotifications={dispatchEntry.notifications}
          onClose={() => setPage('calendar')} onOpen={showTrip} onHistory={history => setDialog({ history })} />}
        {!loading && !loadError && page === 'fleet' && <section className="panel list-panel">
          <div className="list-toolbar"><label className="search"><Search size={17} /><input aria-label="Tìm phương tiện" placeholder="Tìm tên xe, biển số" value={vehicleSearch} onChange={event => setVehicleSearch(event.target.value)} /></label></div>
          <div className="fleet-cards">
            {filteredVehicles.map(vehicle => <article className="fleet-card" key={vehicle.id}>
              <span className="vehicle-icon"><CarFront size={20} /></span><h2>{vehicle.name}</h2><p>{vehicle.plate} · {vehicle.kind}</p>
              <button className="button" onClick={() => { setSelected(vehicle.id); setPage('calendar') }}>Xem lịch xe</button>
            </article>)}
          </div>
          {!filteredVehicles.length && <div className="calendar-empty"><CarFront size={25} />Không tìm thấy xe.</div>}
        </section>}
      </main>
    </div>
    {dialog && ('start' in dialog ? <CreateDialog start={dialog.start} end={dialog.end} {...directory} onSave={save} onClose={() => setDialog(null)} /> :
      'history' in dialog ? <ApprovalHistoryDialog booking={dialog.history} onClose={() => setDialog(null)} /> :
      <DetailDialog item={dialog.booking} vehicles={vehicles} people={directory.people} role={dialog.role} actor={dialog.actor} onSave={save} onClose={() => setDialog(null)} />)}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Đóng thông báo"><X size={16} /></button></div>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
