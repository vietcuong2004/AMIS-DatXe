import { CalendarDays } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { addDays, dateOf, formatDate, monday, onDay, shiftDate, statuses, timeRange } from './model'
import type { Booking, Status, Vehicle, View } from './model'
import { useTripPreview } from './TripPreview'
import type { PreviewTrigger } from './TripPreview'

export function StatusBadge({ status, label }: { status: Status, label?: string }) {
  return <span className={'status ' + status}><i />{label ?? statuses[status]}</span>
}

interface Props {
  date: string
  today: string
  view: View
  vehicles: Vehicle[]
  bookings: Booking[]
  onOpen: (booking: Booking) => void
  onDayClick: (day: string) => void
  onCreate: (start?: string) => void
}
interface Axes {
  transposed: boolean
  onTranspose: () => void
}

type CalendarViewProps = Props & Axes & { preview: PreviewTrigger }

const hours = Array.from({ length: 24 }, (_, index) => index)
const hourLabel = (hour: number) => String(hour).padStart(2, '0') + ':00'
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
const weekdays = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật']

export function Calendar(props: Props) {
  const [transposed, setTransposed] = useState(false)
  return <CalendarWithPreview key={props.view + props.date} {...props}
    transposed={transposed} onTranspose={() => setTransposed(value => !value)} />
}

function CalendarWithPreview(props: Props & Axes) {
  const { trigger, dismiss, element } = useTripPreview()
  const View = props.view === 'day' ? DayCalendar : PeriodCalendar
  return <>
    <View {...props} preview={trigger} onOpen={booking => {
      dismiss()
      props.onOpen(booking)
    }} />
    {element}
  </>
}

function AxisToggle({ transposed, onTranspose }: Axes) {
  return <button className="axis-toggle" type="button" aria-label="Đổi hàng và cột" aria-pressed={transposed}
    title={transposed ? 'Hiển thị xe theo hàng' : 'Hiển thị xe theo cột'} onClick={onTranspose}>
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8V6a2 2 0 0 1 2-2h3m-2-2 2 2-2 2M5 7 3 9 1 7" strokeWidth="1.4" />
      <rect x="13.5" y="1" width="5" height="5" rx=".5" fill="currentColor" />
      <rect x="13.5" y="6" width="5" height="5" rx=".5" />
      <rect x="1.5" y="13.5" width="5" height="5" rx=".5" fill="currentColor" />
      <rect x="6.5" y="13.5" width="5" height="5" rx=".5" />
    </svg>
  </button>
}

function VehicleHeading({ vehicle }: { vehicle: Vehicle }) {
  return <div className="vehicle-heading">
    <strong title={vehicle.name}>{vehicle.name}</strong><small>{vehicle.plate}</small>
  </div>
}

function DayCalendar({ date, vehicles, bookings, onOpen, onCreate, preview, transposed, onTranspose }: CalendarViewProps) {
  const scroll = useRef<HTMLDivElement>(null)
  const timeAxis = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!scroll.current || !timeAxis.current) return
    const earliest = bookings.reduce((hour, trip) => trip.start.startsWith(date)
      ? Math.min(hour, Number(trip.start.slice(11, 13))) : hour, 6)
    const ratio = Math.max(0, earliest - 0.8) / 24
    scroll.current.scrollTo({
      left: transposed ? 0 : timeAxis.current.offsetWidth * ratio,
      top: transposed ? timeAxis.current.offsetHeight * ratio : 0,
    })
  }, [date, bookings.length, transposed])

  return <div className="schedule-scroll" ref={scroll} tabIndex={0}
    aria-label={transposed ? 'Lịch trong ngày, phương tiện theo cột' : 'Lịch trong ngày, phương tiện theo hàng'}>
    <div className={transposed ? 'day-columns' : 'schedule-grid'} style={transposed
      ? { gridTemplateColumns: '64px repeat(' + Math.max(1, vehicles.length) + ', minmax(200px, 1fr))' }
      : undefined}>
      <div className="schedule-head vehicle-label schedule-corner"><AxisToggle transposed={transposed} onTranspose={onTranspose} /></div>
      {transposed ? <>
        {vehicles.map(vehicle => <div className="schedule-head day-vehicle-heading" key={vehicle.id}>
          <VehicleHeading vehicle={vehicle} />
        </div>)}
        {!vehicles.length && <div className="schedule-head day-vehicle-heading" />}
        {vehicles.length > 0 && <div className="day-time-axis vehicle-label" ref={timeAxis}>
          {hours.map(hour => <span key={hour}>{hourLabel(hour)}</span>)}
        </div>}
      </> : <>
        <div className="schedule-head date-ribbon"><span>{formatDate(date, { day: '2-digit', month: '2-digit', year: 'numeric' })}</span></div>
        <div className="schedule-head hours" ref={timeAxis}>
          {hours.map(hour => <span key={hour}>{hourLabel(hour)}</span>)}
        </div>
      </>}
      {vehicles.map(vehicle => <div className="schedule-row" key={vehicle.id}>
        {!transposed && <div className="vehicle-label"><VehicleHeading vehicle={vehicle} /></div>}
        <div className="timeline" onDoubleClick={event => {
          const bounds = event.currentTarget.getBoundingClientRect()
          const offset = transposed ? (event.clientY - bounds.top) / bounds.height : (event.clientX - bounds.left) / bounds.width
          const hour = Math.min(23, Math.max(0, Math.floor(offset * 24)))
          onCreate(date + 'T' + hourLabel(hour))
        }}>
          {bookings.filter(item => item.vehicleId === vehicle.id).map(item => {
            const range = timeRange(item, date)
            const [start, end] = range.split(' – ')
            const offset = minutes(start) / 1440 * 100
            const length = (minutes(end) - minutes(start)) / 1440 * 100
            const position = 'calc(' + offset + '% + 2px)'
            const size = 'calc(' + length + '% - 4px)'
            return <button key={item.id} className={'trip ' + item.status}
              style={transposed ? { top: position, height: size } : { left: position, width: size }}
              onClick={() => onOpen(item)} onDoubleClick={event => event.stopPropagation()}
              {...preview(item, date, vehicle)}
              aria-label={item.title + ', ' + range + ', ' + statuses[item.status]}>
              <StatusBadge status={item.status} />
              <div className="trip-title"><strong>{item.title}</strong></div>
              <div className="trip-meta"><span>{range}</span><span className="trip-person">
                <span className="trip-avatar" aria-hidden="true">{item.requester.trim().split(/\s+/).at(-1)?.[0]}</span>{item.requester}
              </span></div>
            </button>
          })}
        </div>
      </div>)}
      {!vehicles.length && <div className="calendar-empty"><CalendarDays size={25} /> Không có phương tiện phù hợp.</div>}
    </div>
  </div>
}

function PeriodCalendar({ view, date, today, vehicles, bookings, onDayClick, onOpen, onCreate, preview, transposed, onTranspose }: CalendarViewProps) {
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { scroll.current?.scrollTo(0, 0) }, [transposed])

  const monthly = view === 'month'
  const period = monthly ? 'tháng' : 'tuần'
  const start = monthly ? date.slice(0, 7) + '-01' : monday(date)
  const dayCount = monthly ? Number(addDays(shiftDate(date, 'month', 1), -1).slice(8)) : 7
  const firstWeekday = (dateOf(start).getDay() + 6) % 7
  const days = Array.from({ length: dayCount }, (_, index) => ({
    label: weekdays[(firstWeekday + index) % 7],
    day: addDays(start, index),
  }))
  const columns = transposed ? vehicles : days
  const rows = transposed
    ? days.map(day => ({ heading: day, cells: vehicles.map(vehicle => ({ day: day.day, vehicle })) }))
    : vehicles.map(vehicle => ({ heading: vehicle, cells: days.map(day => ({ day: day.day, vehicle })) }))
  const tripsByVehicle = new Map(vehicles.map(vehicle => [vehicle.id, bookings
    .filter(item => item.vehicleId === vehicle.id)
    .sort((left, right) => left.start.localeCompare(right.start))]))

  function dayHeading({ day, label }: (typeof days)[number]) {
    return <button className={'matrix-day-button' + (day === today ? ' today' : '')} onClick={() => onDayClick(day)}
      aria-current={day === today ? 'date' : undefined} aria-label={'Mở lịch ngày ' + formatDate(day, { dateStyle: 'full' })}>
      <span>{label}</span><strong>{Number(day.slice(8))}</strong>
    </button>
  }

  const minWidth = transposed ? 120 + 200 * vehicles.length : monthly ? 120 + 150 * days.length : undefined
  return <div className="period-scroll matrix-scroll" ref={scroll} tabIndex={0}
    aria-label={'Lịch ' + period + ', phương tiện theo ' + (transposed ? 'cột' : 'hàng')}>
    <table className={'matrix-grid' + (monthly ? ' month-grid' : ' week-grid')} aria-label={'Lịch phân xe theo ' + period}
      style={minWidth === undefined ? undefined : { minWidth }}>
      <colgroup><col className="matrix-vehicle-column" /><col span={Math.max(1, columns.length)} /></colgroup>
      <thead>
        <tr>
          <th className="vehicle-label schedule-corner matrix-corner">
            <AxisToggle transposed={transposed} onTranspose={onTranspose} />
          </th>
          {columns.map(column => 'day' in column
            ? <th key={column.day} scope="col">{dayHeading(column)}</th>
            : <th className="matrix-vehicle-heading" key={column.id} scope="col"><VehicleHeading vehicle={column} /></th>)}
          {!columns.length && <th scope="col" aria-label="Phương tiện" />}
        </tr>
      </thead>
      <tbody>
        {vehicles.length > 0 && rows.map(({ heading, cells }) => <tr key={'day' in heading ? heading.day : heading.id}>
          {'day' in heading
            ? <th scope="row" className="vehicle-label matrix-row-day">{dayHeading(heading)}</th>
            : <th scope="row" className="vehicle-label matrix-vehicle"><VehicleHeading vehicle={heading} /></th>}
          {cells.map(({ day, vehicle }) => <td key={day + vehicle.id}>
            <div className="matrix-cell" onDoubleClick={() => onCreate(day + 'T08:00')}>
              {tripsByVehicle.get(vehicle.id)?.filter(item => onDay(item, day)).map(item => {
                const [startTime, endTime] = timeRange(item, day).split(' – ')
                const fullDay = !monthly && item.start <= day + 'T00:00' && item.end >= addDays(day, 1) + 'T00:00'
                const description = item.title + ', ' + startTime + ' – ' + endTime + ', ' + statuses[item.status]
                return <button className={'matrix-trip ' + item.status + (fullDay ? ' full-day' : '')} key={item.id}
                  {...preview(item, day, vehicle)} aria-label={description} onClick={() => onOpen(item)}
                  onDoubleClick={event => event.stopPropagation()}>
                  <span className="matrix-trip-dot" aria-hidden="true" /><strong>{item.title}</strong><time>{startTime}</time>
                </button>
              })}
            </div>
          </td>)}
        </tr>)}
        {!vehicles.length && <tr><td colSpan={Math.max(1, columns.length) + 1}><div className="calendar-empty"><CalendarDays size={25} /> Không có phương tiện phù hợp.</div></td></tr>}
      </tbody>
    </table>
  </div>
}
