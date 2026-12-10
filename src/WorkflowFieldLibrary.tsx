import type { DragEvent } from 'react'
import {
  AlignLeft, ArrowDownToLine, Building2, CalendarDays, CalendarRange, ChartNoAxesColumnIncreasing, Hash, Image,
  Link, ListChecks, ListFilter, Percent, RectangleEllipsis, Search, SquareCheck, UserRound, Wallet, X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { libraryFieldTypes } from './workflow-demo'
import type { LibraryField } from './workflow-demo'

const fieldIcons: Record<LibraryField, LucideIcon> = {
  text: RectangleEllipsis, textarea: AlignLeft, select: ListFilter, multiple: ListChecks,
  date: CalendarDays, month: CalendarRange, number: Hash, decimal: ChartNoAxesColumnIncreasing,
  money: Wallet, percent: Percent, checkbox: SquareCheck, url: Link,
  employee: UserRound, organization: Building2, file: ArrowDownToLine, image: Image,
}

const normalize = (text: string) => text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

export function WorkflowFieldLibrary({ search, onSearch, onAdd, onDragStart, onDragEnd }: {
  search: string
  onSearch: (value: string) => void
  onAdd: (type: LibraryField) => void
  onDragStart: (event: DragEvent<HTMLButtonElement>, type: LibraryField) => void
  onDragEnd: () => void
}) {
  const query = normalize(search.trim())
  const fields = (Object.entries(libraryFieldTypes) as [LibraryField, string][])
    .filter(([, label]) => normalize(label).includes(query))

  return <>
    <label className="search wf-search"><Search size={16} aria-hidden="true" />
      <input type="search" aria-label="Tìm kiếm trường" placeholder="Tìm kiếm trường" value={search}
        onChange={event => onSearch(event.target.value)} />
      {search && <button type="button" aria-label="Xóa tìm kiếm trường" onClick={() => onSearch('')}><X size={15} /></button>}
    </label>
    {fields.length ? <section className="wf-library" aria-label="Biểu mẫu nhập liệu">
      <ul>
        {fields.map(([type, label]) => {
          const Icon = fieldIcons[type]
          return <li key={type}><button type="button" className="wf-library-item" draggable
            onDragStart={event => onDragStart(event, type)} onDragEnd={onDragEnd} onClick={() => onAdd(type)}>
            <Icon className="wf-library-icon" size={16} aria-hidden="true" />
            <span>{label}</span>
          </button></li>
        })}
      </ul>
    </section> : <p className="wf-empty wf-library-empty" role="status">Không tìm thấy loại trường phù hợp.</p>}
  </>
}
