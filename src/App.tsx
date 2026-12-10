import { useEffect, useRef, useState } from 'react'
import {
  Archive, ArrowLeftRight, Bell, Bike, Box, Cable, CalendarDays, CarFront, ChartPie,
  ChevronRight, CircleHelp, ClipboardCheck, ClipboardList, Ellipsis, Grid2X2,
  Grip, History, Inbox, Mail, MessageCircle, PanelLeftClose,
  Settings, ShoppingCart, Sparkles, SquareCheck, Trash2, TriangleAlert, UserRound, Wrench, X,
} from 'lucide-react'
import { CalendarPage, useCalendarState } from './pages/CalendarPage'
import { FleetPage } from './pages/FleetPage'
import { usePageRoute } from './pages/usePageRoute'
import { DetailDialog } from './BookingDialog'
import { WorkflowProcessListPage } from './pages/WorkflowProcessListPage'
import { WorkflowSettingsPage } from './pages/WorkflowSettingsPage'
import { CreateDialog } from './BookingForm'
import { ApprovalHistoryDialog, DispatchPage } from './pages/DispatchPage'
import { api, message, todayKey } from './model'
import type { Booking, Person, Role, Vehicle } from './model'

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
type DialogState = { start: string, end?: string } | { booking: Booking, role?: Role, actor?: string } | { history: Booking } | null

export function App() {
  const today = todayKey()
  const calendar = useCalendarState(today)
  const { page, showNotifications, navigate, closePage, closeEditor, unsaved } = usePageRoute()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [directory, setDirectory] = useState({ people: [] as Person[], requester: '' })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [dialog, setDialog] = useState<DialogState>(null)
  const [notice, setNotice] = useState('')
  const [navCollapsed, setNavCollapsed] = useState(false)
  const [dockCollapsed, setDockCollapsed] = useState(false)
  const [launcherOpen, setLauncherOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settings = useRef<HTMLDivElement>(null)
  const settingsTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!settingsOpen) return
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !settings.current?.contains(event.target)) setSettingsOpen(false)
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSettingsOpen(false)
        settingsTrigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [settingsOpen])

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
  useEffect(() => { setDialog(null) }, [page, showNotifications])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function save(item: Booking) {
    setBookings(current => current.some(booking => booking.id === item.id)
      ? current.map(booking => booking.id === item.id ? item : booking)
      : [...current, item])
    setDialog(null)
    setNotice(item.revision === 0 ? 'Đã gửi yêu cầu cho HCTH.' : 'Đã cập nhật chuyến đi.')
  }

  function showTrip(booking: Booking, role?: Role, actor?: string) { setDialog({ booking, role, actor }) }
  function openDispatch(notifications = false) { navigate('dispatch', { notifications }) }
  function create(start?: string) {
    const { date } = calendar
    setDialog(start ? { start } : { start: date + 'T08:30', end: date + 'T17:30' })
  }

  const loadState = loading ? <div className="panel information">Đang tải lịch đội xe…</div> :
    loadError ? <div className="panel information" role="alert">{loadError} <button className="button" onClick={() => void load()}>Thử lại</button></div> : null

  if (page === 'settings') {
    return <WorkflowProcessListPage bookings={bookings} loading={loading} error={loadError} onRefresh={load}
      onOpen={process => navigate(process === 'company' ? 'companySettings' : 'selfManagedSettings')} onClose={closePage} />
  }
  if (page === 'companySettings' || page === 'selfManagedSettings') {
    return <WorkflowSettingsPage key={page} process={page === 'companySettings' ? 'company' : 'selfManaged'}
      {...directory} vehicles={vehicles} unsaved={unsaved} onClose={closeEditor} />
  }

  return <div className={'amis-shell' + (navCollapsed ? ' nav-collapsed' : '') + (dockCollapsed ? ' dock-collapsed' : '')}>
    <header className="topbar">
      <div className="breadcrumbs">
        <button className="top-action" aria-label="Menu ứng dụng" aria-expanded={launcherOpen} onClick={() => setLauncherOpen(value => !value)}><Grip size={23} /></button>
        <span className="module-icon"><Box size={22} /></span><strong>Tài sản</strong>
      </div>
      {launcherOpen && <div className="launcher">
        <button className="button" onClick={() => { navigate('calendar'); setLauncherOpen(false) }}>Lịch đội xe</button>
        <button className="button" onClick={() => { navigate('fleet'); setLauncherOpen(false) }}>Danh sách xe</button>
      </div>}
      <div className="top-tools">
        <Wrench size={18} /><span className="top-tool-store"><ShoppingCart size={20} /></span>
        <span className="avatar top-avatar">TS</span><button type="button" className="top-action dispatch-notification-trigger" aria-label="Thông báo chuyến xe"
          onClick={() => openDispatch(true)}><Bell size={20} /></button><CircleHelp size={20} /><Ellipsis size={21} />
        <div className="header-settings" ref={settings} onBlur={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setSettingsOpen(false)
        }}>
          <button type="button" className="top-action settings-trigger" ref={settingsTrigger} aria-label="Thiết lập hệ thống"
            aria-expanded={settingsOpen} aria-controls={settingsOpen ? 'header-settings-dropdown' : undefined}
            onClick={() => {
              setLauncherOpen(false)
              setCarMenuTop(null)
              setSettingsOpen(value => !value)
            }}><Settings size={20} /></button>
          {settingsOpen && <div className="settings-dropdown" id="header-settings-dropdown" role="group" aria-label="Thiết lập hệ thống">
            <h2>Thiết lập hệ thống</h2>
            <button type="button" onClick={() => {
              setSettingsOpen(false)
              settingsTrigger.current?.focus()
              navigate('settings')
            }}>Tùy chỉnh luồng đặt xe</button>
          </div>}
        </div>
        <span className="avatar team-avatar">HC</span>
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
              navigate(destination)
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
        {page === 'fleet'
          ? <FleetPage vehicles={vehicles} vehicleSearch={calendar.vehicleSearch} setVehicleSearch={calendar.setVehicleSearch} loadState={loadState}
              onCreate={create} onViewCalendar={vehicleId => { calendar.setSelected(vehicleId); navigate('calendar') }} />
          : <><h1 className="sr-only">Lịch đội xe</h1>
            {loadState || <CalendarPage today={today} vehicles={vehicles} bookings={bookings} state={calendar}
              onRefresh={() => void load(false)} onOpen={showTrip} onCreate={create} onDispatch={() => openDispatch()} />}
          </>}
        {!loading && !loadError && page === 'dispatch' &&
          <DispatchPage key={String(showNotifications)} bookings={bookings} today={today}
            requester={directory.requester} people={directory.people}
            initialRole={showNotifications ? 'requester' : 'coordinator'} showNotifications={showNotifications}
            onClose={closePage} onOpen={showTrip} onHistory={history => setDialog({ history })} />}
      </main>
    </div>
    {dialog && ('start' in dialog ? <CreateDialog start={dialog.start} end={dialog.end} {...directory} onSave={save} onClose={() => setDialog(null)} /> :
      'history' in dialog ? <ApprovalHistoryDialog booking={dialog.history} onClose={() => setDialog(null)} /> :
      <DetailDialog item={dialog.booking} vehicles={vehicles} people={directory.people} role={dialog.role} actor={dialog.actor} onSave={save} onClose={() => setDialog(null)} />)}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Đóng thông báo"><X size={16} /></button></div>}
  </div>
}
