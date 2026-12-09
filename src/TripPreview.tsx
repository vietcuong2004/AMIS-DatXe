import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { HTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { formatDate } from './model'
import type { Booking, Vehicle } from './model'

interface ActiveTrip {
  anchor: HTMLButtonElement
  booking: Booking
  vehicle?: Vehicle
  day: string
}

export type PreviewTrigger = (booking: Booking, day: string, vehicle?: Vehicle) => HTMLAttributes<HTMLButtonElement>

export function useTripPreview() {
  const id = useId()
  const timeout = useRef<number | undefined>(undefined)
  const [active, setActive] = useState<ActiveTrip | null>(null)

  function cancelDismissal() {
    window.clearTimeout(timeout.current)
  }

  function dismiss() {
    cancelDismissal()
    setActive(null)
  }

  function scheduleDismissal() {
    cancelDismissal()
    timeout.current = window.setTimeout(dismiss, 150)
  }

  function show(anchor: HTMLButtonElement, booking: Booking, day: string, vehicle?: Vehicle) {
    cancelDismissal()
    setActive({ anchor, booking, day, vehicle })
  }

  useEffect(() => {
    if (!active) return
    window.addEventListener('scroll', dismiss, true)
    const observer = new MutationObserver(() => {
      if (!active.anchor.isConnected) dismiss()
    })
    const calendar = active.anchor.closest('.calendar-panel')
    if (calendar) observer.observe(calendar, { childList: true, subtree: true })
    return () => {
      window.removeEventListener('scroll', dismiss, true)
      observer.disconnect()
      cancelDismissal()
    }
  }, [active])

  const trigger: PreviewTrigger = (booking, day, vehicle) => ({
    'aria-describedby': active?.booking.id === booking.id && active.day === day ? id : undefined,
    onPointerEnter: event => {
      if (event.pointerType !== 'touch') show(event.currentTarget, booking, day, vehicle)
    },
    onPointerLeave: event => {
      if (event.pointerType !== 'touch' && !event.currentTarget.matches(':focus-visible')) scheduleDismissal()
    },
    onFocus: event => {
      if (event.currentTarget.matches(':focus-visible')) show(event.currentTarget, booking, day, vehicle)
    },
    onBlur: dismiss,
    onKeyDown: event => {
      if (event.key === 'Escape') dismiss()
    },
  })

  return {
    trigger, dismiss,
    element: active && <TripPreview id={id} active={active}
      onEnter={cancelDismissal} onLeave={scheduleDismissal} />,
  }
}

function tripDate(value: string) {
  return formatDate(value.slice(0, 10), {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  }) + ' ' + value.slice(11)
}

function Person({ name }: { name: string }) {
  return <span className="preview-person">
    <span className="preview-avatar" aria-hidden="true">{name.trim().split(/\s+/).at(-1)?.[0]}</span>
    <span>{name || '—'}</span>
  </span>
}

function TripPreview({ id, active, onEnter, onLeave }: {
  id: string
  active: ActiveTrip
  onEnter: () => void
  onLeave: () => void
}) {
  const panel = useRef<HTMLElement>(null)
  const { anchor, booking, vehicle } = active

  useLayoutEffect(() => {
    const node = panel.current
    if (!node) return

    function place() {
      if (!node) return
      const bounds = anchor.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = node
      const gap = 8
      const right = bounds.right + gap
      const left = bounds.left - width - gap
      const horizontal = right + width <= window.innerWidth - gap ? right :
        left >= gap ? left : Math.max(gap, Math.min(bounds.left, window.innerWidth - width - gap))
      const vertical = horizontal === right || horizontal === left
        ? (bounds.top + bounds.bottom - height) / 2
        : bounds.bottom + gap + height < window.innerHeight ? bounds.bottom + gap : bounds.top - height - gap
      node.style.left = horizontal + 'px'
      node.style.top = Math.max(gap, Math.min(vertical, window.innerHeight - height - gap)) + 'px'
    }

    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor, booking])

  return createPortal(
    <aside id={id} role="tooltip" className="trip-preview" ref={panel}
      onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <h3>{booking.title}</h3>
      <dl>
        <div><dt>Mã chuyến đi</dt><dd>{booking.id}</dd></div>
        <div><dt>Thời gian</dt><dd className="preview-times">
          <time dateTime={booking.start}>{tripDate(booking.start)}</time>
          <time dateTime={booking.end}>{tripDate(booking.end)}</time>
        </dd></div>
        <div><dt>Xe</dt><dd>{vehicle ? vehicle.name + ' - ' + vehicle.plate : '—'}</dd></div>
        <div><dt>Tài xế</dt><dd><Person name={booking.driver} /></dd></div>
        <div><dt>Người đặt xe</dt><dd><Person name={booking.requester} /></dd></div>
      </dl>
    </aside>,
    document.body,
  )
}
