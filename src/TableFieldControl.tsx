import { Plus, Trash2 } from 'lucide-react'
import { fieldId, tableRows } from './workflow-demo'
import type { Field, TableRow, Value } from './workflow-demo'

export function TableFieldControl({ field, value, update }: {
  field: Field, value: Value | undefined, update: (value: Value) => void,
}) {
  const columns = field.columns || []
  const rows = tableRows(value)
  const save = (next: TableRow[]) => update(JSON.stringify(next))
  if (!columns.length) return <p className="wf-empty">Chưa cấu hình cột cho bảng.</p>
  return <div className="wf-table-control">
    {!!rows.length && <div className="wf-table-scroll">
      <table aria-label={field.label}>
        <thead><tr>
          {columns.map(column => <th key={column.id} scope="col">{column.label}</th>)}
          {!field.readOnly && <th scope="col"><span className="sr-only">Thao tác</span></th>}
        </tr></thead>
        <tbody>{rows.map((row, index) => <tr key={row.id}>
          {columns.map(column => <td key={column.id}>
            {field.readOnly ? row.cells[column.id] || '—' :
              <input className="booking-input" aria-label={column.label + ', dòng ' + (index + 1)}
                type={column.type === 'text' ? 'text' : 'number'} step={column.type === 'number' ? 'any' : undefined}
                value={row.cells[column.id] || ''} onChange={event => save(rows.map(item =>
                  item.id === row.id ? { ...item, cells: { ...item.cells, [column.id]: event.target.value } } : item))} />}
          </td>)}
          {!field.readOnly && <td><button type="button" className="icon-button" aria-label={'Xóa dòng ' + (index + 1)}
            onClick={() => save(rows.filter(item => item.id !== row.id))}><Trash2 size={15} /></button></td>}
        </tr>)}</tbody>
      </table>
    </div>}
    {!field.readOnly && <button type="button" className="button" onClick={() => save([...rows, { id: fieldId(), cells: {} }])}>
      <Plus size={15} /> Thêm dòng
    </button>}
    {!rows.length && field.readOnly && <span>—</span>}
  </div>
}
