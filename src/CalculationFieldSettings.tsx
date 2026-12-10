import { Plus, Trash2 } from 'lucide-react'
import { fieldId, formulaOperations, numericTypes } from './workflow-demo'
import type { Field, Formula, TableColumn } from './workflow-demo'

export function CalculationFieldSettings({ field, fields, resolveSource, update }: {
  field: Omit<Field, 'id'>
  fields: Field[]
  resolveSource: (field: Field) => Field | undefined
  update: (change: Partial<Field>) => void
}) {
  if (field.type === 'table') {
    const columns = field.columns || []
    function changeColumn(id: string, change: Partial<TableColumn>) {
      update({ columns: columns.map(item => item.id === id ? { ...item, ...change } : item) })
    }
    return <fieldset className="wf-calculation-settings">
      <legend>Cột trong bảng</legend>
      {columns.map((column, index) => <div key={column.id} className="wf-column-config">
        <input aria-label={'Tên cột ' + (index + 1)} placeholder="Tên cột" maxLength={80} value={column.label}
          onChange={event => changeColumn(column.id, { label: event.target.value })} />
        <select aria-label={'Kiểu cột ' + (index + 1)} value={column.type}
          onChange={event => changeColumn(column.id, { type: event.target.value as TableColumn['type'] })}>
          <option value="text">Một dòng</option><option value="number">Số</option><option value="money">Tiền tệ</option>
        </select>
        <button type="button" className="icon-button" aria-label={'Xóa cột ' + (index + 1)}
          onClick={() => update({ columns: columns.filter(item => item.id !== column.id) })}><Trash2 size={15} /></button>
      </div>)}
      <button type="button" className="button" onClick={() => update({
        columns: [...columns, { id: fieldId(), label: '', type: 'text' }],
      })}><Plus size={15} /> Thêm cột</button>
    </fieldset>
  }
  if (field.type !== 'formula') return null
  const formula: Formula = field.formula ?? { operation: 'add', leftId: '', rightId: '' }
  const sources = fields.flatMap(item => {
    const source = resolveSource(item)
    return !item.hidden && source && !source.hidden ? [{ item, source }] : []
  })
  const numbers = sources.filter(entry => numericTypes.includes(entry.source.type))
  const tables = sources.filter(entry => entry.source.type === 'table' && entry.source.columns?.some(column => column.type !== 'text'))
  const columns = formula.operation === 'sum'
    ? tables.find(entry => entry.item.id === formula.tableId)?.source.columns?.filter(column => column.type !== 'text') || [] : []

  return <fieldset className="wf-calculation-settings">
    <legend>Cấu hình công thức</legend>
    <label className="wf-control">Phép tính<select aria-label="Phép tính" value={formula.operation} onChange={event => {
      const operation = event.target.value as Formula['operation']
      update({ formula: operation === 'sum' ? { operation, tableId: '', columnId: '' } : { operation, leftId: '', rightId: '' } })
    }}>
      {Object.entries(formulaOperations).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    {formula.operation === 'sum' ? <>
      <label className="wf-control">Bảng nguồn<select aria-label="Bảng nguồn" value={formula.tableId}
        onChange={event => update({ formula: { ...formula, tableId: event.target.value, columnId: '' } })}>
        <option value="">Chọn bảng</option>
        {tables.map(({ item }) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label className="wf-control">Cột cần tính tổng<select aria-label="Cột cần tính tổng" value={formula.columnId}
        disabled={!columns.length} onChange={event => update({ formula: { ...formula, columnId: event.target.value } })}>
        <option value="">Chọn cột</option>
        {columns.map(column => <option key={column.id} value={column.id}>{column.label}</option>)}
      </select></label>
    </> : <>
      {(['leftId', 'rightId'] as const).map((key, index) => <label key={key} className="wf-control">Trường số {index + 1}
        <select aria-label={'Trường số ' + (index + 1)} value={formula[key]}
          onChange={event => update({ formula: { ...formula, [key]: event.target.value } })}>
          <option value="">Chọn trường số</option>
          {numbers.map(({ item }) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>)}
    </>}
  </fieldset>
}
