import { ArrowLeft, Columns3, FolderOpen, Pencil, RefreshCw, Search } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { matches } from '../model'
import type { Booking } from '../model'
import { observedRuns, processDetails, processGroup, processIds, settingsBusiness } from '../workflow-processes'
import type { ProcessId } from '../workflow-processes'
import { readSettings } from '../workflow-demo'
import './workflow-process-list.css'

const columns = [
  ['title', 'Tên quy trình'],
  ['version', 'Phiên bản'],
  ['group', 'Nhóm'],
  ['createdAt', 'Ngày tạo'],
  ['creator', 'Người tạo'],
  ['status', 'Trạng thái'],
  ['runs', 'Số lượt chạy'],
  ['updatedAt', 'Sửa đổi lần cuối'],
  ['actions', 'Thao tác'],
] as const

type Column = (typeof columns)[number][0]
const statuses = { default: 'Mặc định', configured: 'Đã thiết lập' }
const editTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
const runCountHelp = 'Số lần HCTH chuyển đơn vào quy trình theo lịch sử điều phối.'

export function WorkflowProcessListPage({ bookings, loading, error, onRefresh, onClose, onOpen }: {
  bookings: Booking[]
  loading: boolean
  error: string
  onRefresh: () => Promise<void>
  onClose: () => void
  onOpen: (process: ProcessId) => void
}) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [showColumns, setShowColumns] = useState(false)
  const [hidden, setHidden] = useState<Column[]>([])
  const [settings, setSettings] = useState(() => readSettings(settingsBusiness()))
  const { updatedAt: metadata, details } = settings

  const visibleColumns = columns.filter(([id]) => !hidden.includes(id))
  const rows = processIds.flatMap(id => {
    const process = processDetails(id, details)
    const processStatus: keyof typeof statuses = metadata[id] ? 'configured' : 'default'
    if (!matches(query, process.title, processGroup) || (status && status !== processStatus)) return []
    const lastEdit = [metadata[id], metadata.shared].filter(Boolean).sort().at(-1)
    return [{ id, process, processStatus, lastEdit }]
  })

  return <main className="wf-process-list" aria-labelledby="wf-process-list-heading">
    <header className="wf-toolbar"><div>
      <button type="button" className="icon-button" aria-label="Quay lại" onClick={onClose}><ArrowLeft size={20} /></button>
      <h1 id="wf-process-list-heading">Quy trình đặt xe</h1>
    </div></header>
    <div className="wf-process-layout">
      <aside className="wf-pane wf-process-groups" aria-label="Nhóm quy trình">
        <h2>Nhóm quy trình</h2>
        <div className="wf-process-group"><FolderOpen size={17} />{processGroup}</div>
        <ul>{processIds.map(id => <li key={id}>
          <button type="button" onClick={() => onOpen(id)}>{processDetails(id, details).title}</button>
        </li>)}</ul>
      </aside>
      <section className="wf-pane wf-process-table-pane" aria-label="Danh sách quy trình">
        <div className="wf-process-tools">
          <label className="search wf-process-search"><Search size={17} aria-hidden="true" />
            <input type="search" aria-label="Tìm kiếm quy trình" placeholder="Tìm kiếm quy trình" value={query}
              onChange={event => setQuery(event.target.value)} />
          </label>
          <label className="wf-process-status"><span className="sr-only">Lọc theo trạng thái</span>
            <select value={status} onChange={event => setStatus(event.target.value)}>
              <option value="">Tất cả trạng thái</option>
              {Object.entries(statuses).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <div className="wf-process-toolbar-end">
            <button type="button" className="button" aria-label="Làm mới" title="Làm mới" disabled={loading}
              onClick={() => { setSettings(readSettings(settingsBusiness())); void onRefresh() }}><RefreshCw size={16} /></button>
            <div className="wf-process-columns">
              <button type="button" className="button" aria-expanded={showColumns} aria-label="Thiết lập hiển thị cột"
                onClick={() => setShowColumns(value => !value)}><Columns3 size={16} /></button>
              {showColumns && <div className="wf-process-column-menu">
                {columns.map(([id, label]) => <label key={id}><input type="checkbox" checked={!hidden.includes(id)}
                  disabled={id === 'title' || id === 'actions'}
                  onChange={event => setHidden(current => event.target.checked
                    ? current.filter(item => item !== id) : [...current, id])} />{label}</label>)}
              </div>}
            </div>
          </div>
        </div>
        {error && <p className="wf-process-feedback" role="status">Chưa tải được số lượt chạy. {error}</p>}
        <div className="wf-process-table-scroll">
          <table className="wf-process-table">
            <thead><tr>{visibleColumns.map(([id, title]) =>
              <th key={id} scope="col" title={id === 'runs' ? runCountHelp : undefined}>{title}</th>)}</tr></thead>
            <tbody>
              {rows.map(({ id, process, processStatus, lastEdit }) => {
                const cells: Record<Column, ReactNode> = {
                  title: <button type="button" className="wf-process-link" onClick={() => onOpen(id)}>{process.title}</button>,
                  version: 'V' + process.version,
                  group: processGroup,
                  createdAt: <span aria-label="Chưa có dữ liệu ngày tạo">—</span>,
                  creator: <span aria-label="Chưa có dữ liệu người tạo">—</span>,
                  status: <span className={'wf-process-badge ' + processStatus}>{statuses[processStatus]}</span>,
                  runs: loading || error ? '—' : observedRuns(bookings, id),
                  updatedAt: lastEdit ? <time dateTime={lastEdit}>{editTime.format(new Date(lastEdit))}</time> : '—',
                  actions: <button type="button" className="icon-button" aria-label={'Chỉnh sửa ' + process.title}
                    title="Chỉnh sửa" onClick={() => onOpen(id)}><Pencil size={16} /></button>,
                }
                return <tr key={id}>{visibleColumns.map(([column]) => <td key={column}>{cells[column]}</td>)}</tr>
              })}
              {!rows.length && <tr><td colSpan={visibleColumns.length} className="wf-process-empty">Không tìm thấy quy trình phù hợp.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
}
