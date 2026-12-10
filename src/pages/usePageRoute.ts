import { useEffect, useRef, useState } from 'react'
import paths from './paths.json'

type Page = keyof typeof paths
const titles: Record<Page, string> = {
  calendar: 'Phân xe',
  fleet: 'Danh sách xe',
  dispatch: 'Chờ điều phối',
  settings: 'Quy trình đặt xe',
  companySettings: 'Đi xe công ty',
  selfManagedSettings: 'Bộ phận tự túc phương tiện',
}

function readRoute() {
  const { pathname, search } = window.location
  const page = (Object.keys(paths) as Page[]).find(key => paths[key] === pathname.replace(/\/$/, '')) || 'calendar'
  return { page, search }
}

export function usePageRoute() {
  const [route, setRoute] = useState(readRoute)
  const unsaved = useRef(false)
  const position = useRef<number>(window.history.state?.position ?? 0)
  const restoring = useRef(false)
  const allowLeaving = () => !unsaved.current || window.confirm('Bỏ các thay đổi chưa lưu?')

  useEffect(() => {
    if (typeof window.history.state?.position !== 'number') {
      window.history.replaceState({ position: position.current }, '')
    }
    function onPopState(event: PopStateEvent) {
      const next = event.state?.position
      if (restoring.current) {
        restoring.current = false
        return
      }
      if (typeof next === 'number' && next !== position.current && !allowLeaving()) {
        restoring.current = true
        window.history.go(position.current - next)
        return
      }
      position.current = next ?? 0
      setRoute(readRoute())
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    document.title = 'AMIS Tài sản · ' + titles[route.page]
  }, [route.page])

  function navigate(page: Page, options?: { notifications?: boolean, replace?: boolean }) {
    const url = paths[page] + (options?.notifications ? '?notifications=1' : '')
    if (window.location.pathname + window.location.search === url || !allowLeaving()) return
    if (options?.replace) window.history.replaceState({ position: position.current }, '', url)
    else window.history.pushState({ position: ++position.current, from: route.page }, '', url)
    setRoute(readRoute())
  }

  return {
    page: route.page,
    unsaved,
    showNotifications: route.page === 'dispatch' && new URLSearchParams(route.search).get('notifications') === '1',
    navigate,
    closeEditor() {
      if (window.history.state?.from === 'settings') window.history.back()
      else navigate('settings', { replace: true })
    },
    closePage() {
      const from = window.history.state?.from
      if ((route.page === 'settings' && from) || (route.page === 'dispatch' && from === 'calendar')) window.history.back()
      else navigate('calendar', { replace: true })
    },
  }
}
