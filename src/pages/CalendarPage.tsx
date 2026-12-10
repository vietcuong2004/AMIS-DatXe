import { useState } from 'react'
import { CarFront, ChevronDown, ChevronLeft, ChevronRight, PanelLeftClose, Plus, RefreshCw, Search, X } from 'lucide-react'
import { Calendar } from '../Calendar'
import { calendarStatuses, formatDate, formatMonth, formatWeek, matches, onDay, shiftDate, statuses } from '../model'
import type { Booking, Status, Vehicle, View } from '../model'

const views: Record<View, string> = { day: 'Ngày', week: 'Tuần', month: 'Tháng' }

export function useCalendarState(today: string) {
  const [date, setDate] = useState(today)
  const [view, setView] = useState<View>('day')
  const [selected, setSelected] = useState('')
  const [vehicleSearch, setVehicleSearch] = useState('')
  const [status, setStatus] = useState<Status | ''>('')
  const [expanded, setExpanded] = useState(true)
  const [fleetCollapsed, setFleetCollapsed] = useState(false)
  return { date, setDate, view, setView, selected, setSelected, vehicleSearch, setVehicleSearch,
    status, setStatus, expanded, setExpanded, fleetCollapsed, setFleetCollapsed }
}

export function CalendarPage({ today, vehicles, bookings, state, onRefresh, onOpen, onCreate, onDispatch }: {
  today: string
  vehicles: Vehicle[]
  bookings: Booking[]
  state: ReturnType<typeof useCalendarState>
  onRefresh: () => void
  onOpen: (booking: Booking) => void
  onCreate: (start?: string) => void
  onDispatch: () => void
}) {
  const { date, setDate, view, setView, selected, setSelected, vehicleSearch, setVehicleSearch,
    status, setStatus, expanded, setExpanded, fleetCollapsed, setFleetCollapsed } = state
  const filteredVehicles = vehicles.filter(vehicle => matches(vehicleSearch, vehicle.name, vehicle.plate))
  const visibleVehicles = filteredVehicles.filter(vehicle => !selected || vehicle.id === selected)
  const period = view === 'month' ? formatMonth(date) :
    view === 'week' ? formatWeek(date) :
    formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const scheduled = bookings.filter(item => calendarStatuses.includes(item.status) &&
    visibleVehicles.some(vehicle => vehicle.id === item.vehicleId) && (!status || item.status === status))
  const dayBookings = scheduled.filter(item => onDay(item, date))

  return <div className={'board' + (fleetCollapsed ? ' fleet-collapsed' : '')}>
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
          <button className="icon-button refresh-button" onClick={onRefresh} aria-label="Làm mới lịch" title="Làm mới lịch"><RefreshCw size={16} /></button>
          <label className="select-control"><select aria-label="Lọc theo trạng thái lịch" value={status} onChange={event => setStatus(event.target.value as Status | '')}>
            <option value="">Tất cả lịch</option>{calendarStatuses.map(value => <option key={value} value={value}>{statuses[value]}</option>)}
          </select><ChevronDown size={14} /></label>
          <div className="segments" aria-label="Chế độ lịch">
            {(Object.keys(views) as View[]).map(value => <button key={value} onClick={() => setView(value)} aria-pressed={value === view}>{views[value]}</button>)}
          </div>
          <button className="button primary" onClick={() => onCreate()}><Plus size={17} /> Đặt xe</button>
          <button className="button dispatch-button" onClick={onDispatch}>
            Chờ điều phối
          </button>
        </div>
      </div>
      <Calendar date={date} today={today} view={view} vehicles={visibleVehicles} bookings={view === 'day' ? dayBookings : scheduled}
        onOpen={onOpen} onCreate={onCreate} onDayClick={day => { setDate(day); setView('day') }} />
    </section>
  </div>
}
