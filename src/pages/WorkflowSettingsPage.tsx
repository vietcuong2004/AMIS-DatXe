import { ArrowLeft, ChevronDown, CircleMinus, CirclePlus, Eye, EyeOff, GripVertical, LockKeyhole, Pencil, RotateCcw, Workflow, Trash2, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { DragEvent, RefObject } from 'react'
import { message } from '../model'
import { FieldControl, textValue } from '../FormControls'
import type { Directory } from '../FormControls'
import { FieldProperties } from '../FieldProperties'
import { FieldCreationDialog } from '../FieldCreationDialog'
import { WorkflowFieldLibrary } from '../WorkflowFieldLibrary'
import { WorkflowDiagram } from '../WorkflowDiagram'
import { FunctionsCard, FunctionProperties } from '../StepFunctions'
import { actionsInOrder, defaultActions, initialPhase, phaseNames, primaryAction, resolveOutcome, matchesConditions } from '../workflow-actions'
import type { ActionPreference, Phase, StepAction, StepId } from '../workflow-actions'
import { calculate, defaultDraft, displayTypes, earlierForms, fieldAt, fieldId as newFieldId, fieldInUse, libraryFieldTypes, formOwner, forms, steps, readSettings, shown, tableRows, validateDraft } from '../workflow-demo'
import { actionsForProcess, processForStep, processDetails, processFormIds, processGroup, processes, resetProcessSettings,
  saveProcessSettings, settingsBusiness, sharedFormIds, sharedSteps } from '../workflow-processes'
import type { ProcessId } from '../workflow-processes'
import type { Draft, Field, LibraryField, ProcessDetails, Value } from '../workflow-demo'
import '../workflow-settings.css'

type DragData = { type: LibraryField } | { id: string }
const dragMime = 'application/x-amis-form-field'
const firstStep = steps[0]

export function WorkflowSettingsPage({ process, onClose, unsaved, people, vehicles, requester }: Directory & {
  process: ProcessId
  onClose: () => void
  unsaved: RefObject<boolean>
}) {
  const definition = processes[process]
  const [business] = useState(settingsBusiness)
  const [initial] = useState(() => readSettings(business))
  const baseline = useRef(initial)
  const editorStep = useRef<StepId>(firstStep.id)
  const [previewProcess, setPreviewProcess] = useState(process)
  const [draft, setDraft] = useState(initial.draft)
  const [actionSettings, setActionSettings] = useState(initial.actions)
  const [details, setDetails] = useState(initial.details)
  const [showDescription, setShowDescription] = useState(false)
  const titleInput = useRef<HTMLTextAreaElement>(null)
  const versionInput = useRef<HTMLInputElement>(null)
  const info = processDetails(process, details)
  const [saved, setSaved] = useState(() => JSON.stringify({ draft: initial.draft, actions: initial.actions }))
  const [stepId, setStepId] = useState<StepId>(firstStep.id)
  const [phase, setPhase] = useState<Phase>('new')
  const [done, setDone] = useState(false)
  const [executed, setExecuted] = useState<string[]>([])
  const [activeFunction, setActiveFunction] = useState('')
  const [showFunctions, setShowFunctions] = useState(false)
  const [showDiagram, setShowDiagram] = useState(false)
  const [newField, setNewField] = useState<{ index: number, type: LibraryField } | null>(null)
  const [formId, setFormId] = useState(firstStep.forms[0].id)
  const [fieldId, setFieldId] = useState('')
  const [fieldSearch, setFieldSearch] = useState('')
  const [preview, setPreview] = useState(false)
  const [input, setInput] = useState<Record<string, Value>>({})
  const canvasForm = useRef<HTMLFormElement>(null)
  const [feedback, setFeedback] = useState<{ message: string, error?: boolean } | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const directory = { people, vehicles, requester }
  const currentProcess = preview ? previewProcess : process
  const step = processes[currentProcess].steps.find(item => item.id === stepId) || firstStep
  const form = step.forms.find(item => item.id === formId) || step.forms[0]
  const config = draft[form.id]
  const selected = config.fields.find(field => field.id === fieldId)
  const sidebarPane = showFunctions ? 'Thiết lập chức năng' : selected ? 'Thuộc tính trường' : 'Thư viện trường'
  const actions = actionsForProcess(step.id, currentProcess, actionsInOrder(step.id, actionSettings)).map(action => !action.formId && draft[action.id]?.fields.length
    ? { ...action, formId: action.id } : action)
  const selectedFunction = actions.find(action => action.id === activeFunction) || actions[0]
  const movePeers = step.id === 'dispatch'
    ? actions.filter(action => action.phases.join(',') === selectedFunction.phases.join(',')) : actions
  const peerIndex = movePeers.findIndex(action => action.id === selectedFunction.id)
  const serialized = JSON.stringify({ draft, actions: actionSettings })
  const dirty = serialized !== saved || JSON.stringify(info) !== JSON.stringify(processDetails(process, baseline.current.details))

  useEffect(() => {
    unsaved.current = dirty
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => {
      unsaved.current = false
      window.removeEventListener('beforeunload', warn)
    }
  }, [dirty, unsaved])

  function leavePreview() {
    setInput({})
    setExecuted([])
    setPreview(false)
    selectStep(editorStep.current)
  }

  function selectStep(id: StepId, actionId?: string, nextPhase?: Phase) {
    const next = steps.find(item => item.id === id)
    if (!next) return
    setStepId(id)
    setPhase(nextPhase || initialPhase(id))
    setDone(false)
    setShowFunctions(false)
    setActiveFunction('')
    setFormId(actionId || next.forms[0].id)
    setFieldId('')
    setFeedback(null)
    setDropIndex(null)
  }

  function changeInfo(change: Partial<ProcessDetails>) {
    setDetails(current => ({ ...current, [process]: { ...processDetails(process, current), ...change } }))
    setFeedback(null)
  }

  function changeConfig(change: Partial<typeof config>) {
    setDraft(current => ({ ...current, [form.id]: { ...current[form.id], ...change } }))
    setFeedback(null)
  }

  function updateAction(change: Partial<ActionPreference>) {
    setActionSettings(current => ({ ...current, preferences: { ...current.preferences,
      [selectedFunction.id]: { ...current.preferences[selectedFunction.id], ...change } } }))
    setFeedback(null)
  }

  function moveAction(direction: number) {
    const order = actions.map(action => action.id)
    const other = movePeers[peerIndex + direction]
    if (!other) return
    const from = order.indexOf(selectedFunction.id)
    const to = order.indexOf(other.id)
    order[from] = other.id
    order[to] = selectedFunction.id
    setActionSettings(current => ({ ...current, order: { ...current.order, [step.id]: order } }))
  }

  function openAction(id: string, openForm = false) {
    const action = actions.find(item => item.id === id)
    if (!action) return
    setActiveFunction(id)
    setShowFunctions(!openForm)
    setFieldId('')
    setFeedback(null)
    if (openForm && action.formId) setFormId(action.formId)
  }

  function protect(field: Field) {
    if (!fieldInUse(draft, { formId: form.id, fieldId: field.id })) return false
    setFeedback({ message: 'Trường “' + field.label + '” đang được dùng trong điều kiện hoặc ở một bước khác.', error: true })
    return true
  }

  function changeField(field: Field, change: Partial<Field>) {
    if ((change.hidden || (change.type && change.type !== field.type)) && protect(field)) return
    changeConfig({ fields: config.fields.map(item => item.id === field.id ? { ...item, ...change } : item) })
    if ('type' in change || 'value' in change || 'options' in change) {
      setInput(current => {
        const next = { ...current }
        delete next[field.id]
        return next
      })
    }
  }

  function remove(field: Field) {
    if (field.system || protect(field)) return
    changeConfig({ fields: config.fields.filter(item => item.id !== field.id) })
    setFieldId('')
  }

  function insert(data: DragData, index: number) {
    if ('type' in data) {
      if (!Object.hasOwn(libraryFieldTypes, data.type)) return
      setNewField({ index, type: data.type })
      return
    }
    const fields = [...config.fields]
    const original = fields.findIndex(field => field.id === data.id)
    if (original < 0) return
    const [field] = fields.splice(original, 1)
    fields.splice(index > original ? index - 1 : index, 0, field)
    changeConfig({ fields })
    setFieldId(field.id)
  }

  function addField(field: Omit<Field, 'id'>, index: number) {
    const id = newFieldId()
    const fields = [...config.fields]
    fields.splice(index, 0, { ...field, id })
    changeConfig({ fields })
    setFieldId(id)
    setShowFunctions(false)
  }

  function startDrag(event: DragEvent, data: DragData) {
    event.dataTransfer.setData(dragMime, JSON.stringify(data))
    event.dataTransfer.effectAllowed = 'type' in data ? 'copy' : 'move'
    setDragging(true)
  }

  function endDrag() {
    setDropIndex(null)
    setDragging(false)
  }

  function rowDropIndex(event: DragEvent, index: number) {
    const row = event.currentTarget.getBoundingClientRect()
    return index + (event.clientY >= row.top + row.height / 2 ? 1 : 0)
  }

  function drop(event: DragEvent, index: number) {
    event.preventDefault()
    event.stopPropagation()
    const raw = event.dataTransfer.getData(dragMime)
    if (raw) {
      try {
        const data = JSON.parse(raw) as DragData
        if (data && typeof data === 'object') insert(data, index)
      } catch { /* Ignore drags from another source. */ }
    }
    endDrag()
  }

  function saveOrPreview(action: 'save' | 'preview') {
    const title = info.title.trim()
    const version = info.version.trim()
    if (!title || !/^[1-9]\d*$/.test(version)) {
      setFeedback({ message: !title ? 'Vui lòng nhập tên quy trình.' : 'Phiên bản phải là số nguyên dương.', error: true })
      if (!title) titleInput.current?.focus()
      else versionInput.current?.focus()
      return
    }
    const formIds = processFormIds(process)
    const issue = validateDraft(draft, formIds)
    if (issue) {
      const location = formOwner(issue.formId)
      if (location) {
        selectStep(location.id, issue.formId)
        setFieldId(issue.fieldId)
      }
      setFeedback({ message: issue.message, error: true })
      return
    }
    const badAction = definition.steps.some(step => actionsForProcess(step.id, process).some(action => {
      const item = actionSettings.preferences[action.id]
      return item?.name?.trim() === '' || item?.label?.trim() === ''
    }))
    if (badAction) {
      setFeedback({ message: 'Tên chức năng và tên nút phải có nội dung.', error: true })
      return
    }
    if (action === 'preview') {
      editorStep.current = step.id
      setPreviewProcess(process)
      setPhase(initialPhase(step.id))
      setDone(false)
      setExecuted([])
      setActiveFunction('')
      setFormId(step.forms[0].id)
      setPreview(true)
      setFeedback(null)
      setInput({})
    } else {
      try {
        const normalized = { ...details, [process]: { ...info, title, version, description: info.description.trim() } }
        const next = saveProcessSettings(business, process, { draft, actions: actionSettings, details: normalized }, baseline.current)
        baseline.current = next
        setDraft(next.draft)
        setActionSettings(next.actions)
        setDetails(next.details)
        setSaved(JSON.stringify({ draft: next.draft, actions: next.actions }))
        setFeedback({ message: 'Đã lưu cấu hình trên trình duyệt này.' })
      } catch (error) {
        setFeedback({ message: 'Chưa lưu được cấu hình. ' + message(error), error: true })
      }
    }
  }

  const values: Record<string, Value> = {
    ...Object.fromEntries(Object.values(draft).flatMap(config => config.fields.map(field => [
      field.id, field.type === 'checkbox' ? field.value || 'no' : field.value || '',
    ]))),
    ...input,
    requester,
  }
  for (const item of forms) {
    for (const [field, from] of Object.entries(item.prefill || {})) {
      if (input[field] === undefined && !values[field]) values[field] = values[from] || ''
    }
  }

  function resolveSource(field: Field) {
    return field.reference ? fieldAt(draft, field.reference) : field
  }

  for (const { fields } of Object.values(draft)) {
    for (const field of fields) {
      if (field.type !== 'formula' || !field.formula || !shown(field, values)) continue
      values[field.id] = calculate(field.formula, id => {
        const input = fields.find(item => item.id === id)
        const source = input && resolveSource(input)
        if (!input || !source || !shown(input, values) || !shown(source, values) ||
          (preview && input.reference && !executed.includes(input.reference.formId))) return undefined
        return values[source.id]
      })
    }
  }

  const previewActions = done ? [] : actions.filter(action =>
    action.phases.includes(phase) && matchesConditions(action.availableWhen, values))

  function priorValue(field: Field) {
    const raw = values[field.id]
    if (['employee', 'driver', 'participants'].includes(field.type)) {
      const ids = Array.isArray(raw) ? raw : [raw]
      return people.filter(person => ids.includes(person.id)).map(person => person.name).join(', ') || '—'
    }
    if (field.type === 'table') {
      return tableRows(raw).map(row => (field.columns || []).flatMap(column => {
        const cell = row.cells[column.id]
        return cell ? [column.label + ': ' + cell] : []
      }).join(', ')).filter(Boolean).join(' · ') || '—'
    }
    if (field.type === 'vehicle') return vehicles.find(vehicle => vehicle.id === raw)?.name || '—'
    return (typeof raw === 'string' ? field.options?.[raw] || raw : textValue(raw)) || '—'
  }

  const formIds = processFormIds(currentProcess)
  const availableSources = earlierForms(step.id).filter(item => formIds.has(item.id))
  const inherited = availableSources.filter(item => (draft[item.id].share || (step.id === 'dispatch' && item.id === 'create')) &&
    (!preview || executed.includes(item.id))).flatMap(item => draft[item.id].fields
      .filter(field => !displayTypes.includes(field.type) && shown(field, values) &&
        !config.fields.some(ref => !ref.hidden && ref.reference?.formId === item.id && ref.reference.fieldId === field.id))
      .map(field => ({ field, form: item.title })))

  function simulate(action: StepAction) {
    if (!previewActions.some(item => item.id === action.id)) return
    if (action.formId && action.formId !== form.id) {
      setActiveFunction(action.id)
      setFormId(action.formId)
      return
    }
    const needsInputs = !!action.formId ||
      (form.id === step.forms[0].id && !['rejectCompany', 'rejectRental', 'cancel', 'resubmit', 'recallCompany', 'recallRental'].includes(action.id))
    if (needsInputs && !canvasForm.current?.reportValidity()) return
    const missing = needsInputs && config.fields.find(field => shown(field, values) && field.required && !field.readOnly &&
      (field.type === 'table'
        ? !tableRows(values[field.id]).some(row => field.columns?.some(column => row.cells[column.id]?.trim()))
        : (field.type === 'image' || field.type === 'file' || field.id === 'leaderId') && !textValue(values[field.id])))
    if (missing) {
      setFeedback({ message: 'Vui lòng khai báo “' + missing.label + '”.', error: true })
      return
    }
    const time = input.tripTime
    if (action.id === 'create' && Array.isArray(time) && time[2] + 'T' + time[3] <= time[0] + 'T' + time[1]) {
      setFeedback({ message: 'Giờ kết thúc phải sau giờ khởi hành.', error: true })
      return
    }
    if (actionSettings.preferences[action.id]?.confirm && !window.confirm('Xác nhận thực hiện thao tác trong bản xem trước?')) return
    const outcome = resolveOutcome(action, values)
    if (needsInputs) setExecuted(current => [...new Set([...current, form.id])])
    if (outcome.returns && outcome.status === 'pending') {
      const keep = new Set([...sharedFormIds].flatMap(id => draft[id].fields.map(field => field.id)))
      setInput(current => Object.fromEntries(Object.entries(current).filter(([id]) => keep.has(id))))
      setExecuted(current => current.filter(id => sharedFormIds.has(id)))
    }
    const nextProcess = outcome.step && processForStep(outcome.step)
    if (action.id === 'company') setPreviewProcess('company')
    else if (nextProcess) setPreviewProcess(nextProcess)
    if (outcome.step) selectStep(outcome.step, undefined, outcome.status)
    else { setPhase(outcome.status); setDone(true) }
    setFeedback({ message: 'Trạng thái xem trước: ' + phaseNames[outcome.status] + '.' })
  }

  const peopleFields = config.fields.slice(-2)
  const twoColumns = form.id === 'create' && peopleFields.length === 2 &&
    peopleFields.every(field => ['leaderId', 'participantIds'].includes(field.id))

  function fieldRow(field: Field, index: number) {
    const source = field.reference && fieldAt(draft, field.reference)
    const visible = shown(field, values) && (!field.reference || (!!source && shown(source, values) &&
      (!preview || executed.includes(field.reference.formId))))
    const label = source?.label || field.label
    if (preview && !visible) return null
    const active = field.id === fieldId
    const display = displayTypes.includes(field.type) && field.type !== 'reference'
    const control = field.reference ? <div className="wf-ref-value" aria-readonly="true">{source ? priorValue(source) : 'Trường nguồn không còn khả dụng'}</div> :
      <FieldControl key={field.type} field={preview && form.id === 'create' && phase !== 'new' ? { ...field, readOnly: true } : field}
      value={field.type === 'tripTime' && input[field.id] === undefined ? undefined : values[field.id]}
      directory={directory} editor={!preview} leader={textValue(values.leaderId || '')} minimum={field.id === 'endKm' ? Number(input.startKm || 0) : undefined}
      update={value => {
        setInput(current => ({
          ...current, [field.id]: value,
          ...(field.id === 'leaderId' && Array.isArray(current.participantIds)
            ? { participantIds: current.participantIds.filter(id => id !== value) } : {}),
        }))
        setFeedback(null)
      }} />
    return <div key={field.id} className={'wf-row' + (active && !preview ? ' wf-selected' : '') +
      (!visible ? ' wf-muted-row' : '') + (dropIndex === index && !preview ? ' wf-drop-before' : '') +
      (display ? ' wf-display-row' : '') + (field.id === 'title' ? ' wf-title-row' : '')}
      onDragOver={preview ? undefined : event => {
        if (event.dataTransfer.types.includes(dragMime)) { event.preventDefault(); setDropIndex(rowDropIndex(event, index)) }
      }}
      onDrop={preview ? undefined : event => drop(event, rowDropIndex(event, index))}>
      {!display && <div className="wf-row-label">
        {preview ? <span>{label}</span> : <button className="wf-field-label" type="button" aria-pressed={active}
          onClick={() => { setFieldId(field.id); setShowFunctions(false) }}>{label}</button>}
        {field.reference && <small>Trường bước trước · Chỉ đọc</small>}
        {field.required && <span className="wf-required" aria-hidden="true">*</span>}
        {!preview && !visible && <small>{field.hidden ? 'Đang ẩn' : 'Theo điều kiện'}</small>}
      </div>}
      <div className="wf-input-wrap" onClick={!preview && display ? () => setFieldId(field.id) : undefined}>
        {control}
        {!preview && display && <button type="button" className="wf-field-label" onClick={() => { setFieldId(field.id); setShowFunctions(false) }} aria-pressed={active}>Chỉnh {field.label}</button>}
      </div>
      {!preview && <div className="wf-row-tools">
        <button type="button" className="icon-button" draggable title="Kéo để sắp xếp" aria-label={'Sắp xếp ' + label}
          onClick={() => { setFieldId(field.id); setShowFunctions(false) }} onDragStart={event => startDrag(event, { id: field.id })} onDragEnd={endDrag}><GripVertical size={16} /></button>
        <button type="button" className="icon-button" aria-label={'Chỉnh thuộc tính ' + label}
          onClick={() => { setFieldId(field.id); setShowFunctions(false) }}><Pencil size={14} /></button>
        {field.locked ? <span title="Trường cần thiết cho nghiệp vụ đặt xe"><LockKeyhole size={14} /></span> : <button type="button" className="icon-button"
          aria-label={(field.hidden ? 'Hiện ' : 'Ẩn ') + label} onClick={() => changeField(field, { hidden: !field.hidden })}>
          {field.hidden ? <Eye size={15} /> : <EyeOff size={15} />}</button>}
        {!field.system && <button type="button" className="icon-button" aria-label={'Xóa ' + label} onClick={() => remove(field)}><Trash2 size={15} /></button>}
      </div>}
    </div>
  }

  return <main className="workflow-designer" aria-labelledby="wf-heading">
    <header className="wf-toolbar">
      <div><button type="button" className="icon-button" aria-label="Quay lại" onClick={preview ? leavePreview : onClose}><ArrowLeft size={20} /></button>
        <h1 id="wf-heading">{preview ? 'Xem trước biểu mẫu' : 'Tùy chỉnh luồng đặt xe'}</h1></div>
      {preview ? <button type="button" className="button" onClick={leavePreview}>Về chỉnh sửa</button> : <div className="wf-tools">
        <button className="button" type="button" onClick={() => {
          if (window.confirm('Khôi phục mặc định cho quy trình này và các bước dùng chung?')) {
            const next = resetProcessSettings(process, { draft, actions: actionSettings, details },
              { draft: defaultDraft(), actions: defaultActions(), details: {} })
            setDraft(next.draft)
            setActionSettings(next.actions)
            setDetails(next.details)
            setInput({})
            selectStep(firstStep.id)
          }
        }}><RotateCcw size={16} /> Lấy lại mặc định</button>
        <button className="button" type="button" onClick={() => saveOrPreview('preview')}><Eye size={16} /> Xem trước</button>
        <button className="button" type="button" onClick={onClose}>Hủy</button>
        <button className="button primary" type="button" onClick={() => saveOrPreview('save')}>Lưu</button>
      </div>}
    </header>
    {feedback && <p className={'wf-feedback' + (feedback.error ? ' wf-error' : '')}
      role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
    <div className={'wf-workspace' + (preview ? ' wf-preview' : '')}>
      {!preview && <aside className="wf-left" aria-label="Các bước thực hiện">
        <section className="wf-pane wf-process-overview" aria-label="Thông tin quy trình">
          <label className="wf-control wf-process-title">Tên quy trình <span className="wf-required" aria-hidden="true">*</span>
            <textarea ref={titleInput} aria-label="Tên quy trình" rows={3} maxLength={160} required value={info.title}
              onChange={event => changeInfo({ title: event.target.value })} />
          </label>
          <button type="button" className="wf-description-toggle" aria-expanded={showDescription}
            aria-controls="wf-process-description" onClick={() => setShowDescription(value => !value)}>
            <Pencil size={15} aria-hidden="true" /> Mô tả quy trình
          </button>
          <div id="wf-process-description" hidden={!showDescription}>
            <textarea aria-label="Mô tả quy trình" rows={3} maxLength={500} value={info.description}
              onChange={event => changeInfo({ description: event.target.value })} />
          </div>
          <label className="wf-control wf-process-version">Phiên bản <span className="wf-required" aria-hidden="true">*</span>
            <input ref={versionInput} aria-label="Phiên bản" inputMode="numeric" required value={info.version}
              onChange={event => changeInfo({ version: event.target.value })} />
          </label>
          <p className="wf-process-group-label">Nhóm quy trình <strong>{processGroup}</strong></p>
        </section>
        <section className="wf-pane wf-steps">
          <div className="wf-steps-header">
            <h3>Các bước thực hiện</h3>
            <button type="button" className="wf-diagram-trigger" aria-haspopup="dialog" onClick={() => setShowDiagram(true)}>
              <Workflow size={16} aria-hidden="true" /> Xem sơ đồ
            </button>
          </div>
          <ol>
            {definition.steps.map((item, index) => <li key={item.id}>
              <button className="wf-step-select" type="button" aria-current={item.id === step.id ? 'step' : undefined} onClick={() => selectStep(item.id)}>
                <span className="wf-step-number" aria-hidden="true">{index + 1}</span>
                <span className="wf-step-title">{item.title}</span>
              </button>
              <div className="wf-step-actions">
                <span title="Xóa bước · Bước hệ thống cố định">
                  <button className="wf-step-remove" type="button" aria-label="Xóa bước" disabled><CircleMinus size={15} /></button>
                </span>
                <span title="Thêm bước · Quy trình hệ thống cố định">
                  <button className="wf-step-add" type="button" aria-label="Thêm bước" disabled><CirclePlus size={15} /></button>
                </span>
              </div>
            </li>)}
          </ol>
        </section>
      </aside>}
      <section className="wf-pane wf-canvas" aria-label="Biểu mẫu của bước">
        <div className="wf-canvas-head">
          {preview && <label className="wf-control">Bước xem trước<select aria-label="Bước xem trước" value={step.id} onChange={event => {
            setExecuted([])
            setInput({})
            selectStep(event.target.value as StepId)
          }}>
            {processes[previewProcess].steps.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select></label>}
          <h3>{step.title}</h3><p>{step.description}</p><span className="wf-actor"><UserRound size={16} /> {step.actor}</span>
          {preview && <p><strong>Quy trình</strong> {processDetails(previewProcess, details).title} · {phaseNames[phase]}</p>}
          {!preview && sharedSteps.has(step.id) && sharedFormIds.has(form.id) &&
            <p className="wf-shared-notice">Thay đổi cấu hình tại đây áp dụng cho cả hai quy trình.</p>}
          {form.id !== step.forms[0].id && <div className="wf-form-context"><strong>Biểu mẫu chức năng · {form.title}</strong>
            <button type="button" className="button" onClick={() => { setActiveFunction(''); setFormId(step.forms[0].id); setFieldId(''); setFeedback(null) }}>Về biểu mẫu chính</button>
          </div>}
        </div>
        <form ref={canvasForm} className="wf-canvas-body" onSubmit={event => event.preventDefault()}>
          {inherited.length > 0 && <section className="wf-inherited">
            <h4>Thông tin từ bước trước <small>Chỉ đọc</small></h4>
            <dl>{inherited.map(({ field, form }) => <div key={field.id}><dt>{field.label}<small>{form}</small></dt><dd>{priorValue(field)}</dd></div>)}</dl>
          </section>}
          {config.fields.length > 0 ? <>
            <h4>{step.id === 'book' ? 'Thông tin chuyến đi' : form.title}</h4>
            {twoColumns ? <div className="wf-create-layout">
              <div>{config.fields.slice(0, -2).map(fieldRow)}</div>
              <aside className="booking-people" aria-label="Trưởng đoàn và người tham gia">
                {peopleFields.map((field, index) => fieldRow(field, config.fields.length - 2 + index))}
              </aside>
            </div> : config.fields.map(fieldRow)}
          </> : <p className="wf-empty">Bước này không yêu cầu khai báo thông tin.</p>}
          {!preview && <>
            <div className={'wf-drop' + (dropIndex === config.fields.length ? ' wf-drop-active' : '') + (dragging ? ' wf-dragging' : '')}
              onDragOver={event => {
                if (event.dataTransfer.types.includes(dragMime)) { event.preventDefault(); setDropIndex(config.fields.length) }
              }} onDrop={event => drop(event, config.fields.length)}>Kéo trường từ thư viện vào đây</div>
            <label className="wf-check wf-share"><input type="checkbox" checked={config.share}
              onChange={event => changeConfig({ share: event.target.checked })} /> Hiển thị các trường thông tin của bước này ở các bước sau</label>
          </>}
          {preview && <div className="wf-function-buttons">
            {(activeFunction && form.id !== step.forms[0].id ? previewActions.filter(item => item.id === activeFunction) : previewActions)
              .map(action => <button key={action.id} className={'button' + (primaryAction(action) ? ' primary' : '')}
                type="button" onClick={() => simulate(action)}>{actionSettings.preferences[action.id]?.label ??
                resolveOutcome(action, values).button ?? action.label}</button>)}
          </div>}
        </form>
      </section>
      {!preview && <aside className="wf-right-stack" aria-label="Cấu hình biểu mẫu và chức năng">
        <FunctionsCard actions={actions} preferences={actionSettings.preferences} active={activeFunction} expanded={showFunctions}
          onSettings={() => { setShowFunctions(value => !value); setFieldId('') }}
          onAction={id => openAction(id)} />
        <section key={sidebarPane} className="wf-pane wf-right" aria-label={sidebarPane}>
        {showFunctions ? <FunctionProperties actions={actions} action={selectedFunction} settings={actionSettings.preferences[selectedFunction.id] || {}}
          draft={draft} update={updateAction} move={moveAction} changeAction={openAction}
          canMoveUp={peerIndex > 0} canMoveDown={peerIndex < movePeers.length - 1}
          currentProcess={process} details={details} mainFormId={step.forms[0].id}
          editForm={() => openAction(selectedFunction.id, true)} close={() => setShowFunctions(false)} />
        : selected?.reference ? <>
          <div className="wf-pane-head"><h3>Trường bước trước</h3>
            <button type="button" className="icon-button" aria-label="Về thư viện trường" onClick={() => setFieldId('')}>×</button></div>
          <p className="wf-system"><LockKeyhole size={14} /> Chỉ đọc · {formOwner(selected.reference.formId)?.title}</p>
          <p>{fieldAt(draft, selected.reference)?.label || 'Không tìm thấy trường nguồn'}</p>
          <div className="wf-tools">
            <button type="button" className="button" disabled={config.fields.indexOf(selected) <= 0}
              onClick={() => insert({ id: selected.id }, config.fields.indexOf(selected) - 1)}>Đưa lên</button>
            <button type="button" className="button" disabled={config.fields.indexOf(selected) === config.fields.length - 1}
              onClick={() => insert({ id: selected.id }, config.fields.indexOf(selected) + 2)}>Đưa xuống</button>
            <button type="button" className="button danger" onClick={() => remove(selected)}>Gỡ tham chiếu</button>
          </div>
        </> :
        selected ? <FieldProperties key={selected.id} field={selected} fields={config.fields} directory={directory} resolveSource={resolveSource}
          update={change => changeField(selected, change)} close={() => setFieldId('')} remove={() => remove(selected)}
          move={direction => {
            const index = config.fields.indexOf(selected)
            insert({ id: selected.id }, direction > 0 ? index + 2 : index - 1)
          }} /> : <WorkflowFieldLibrary search={fieldSearch} onSearch={setFieldSearch}
          onAdd={type => insert({ type }, config.fields.length)}
          onDragStart={(event, type) => startDrag(event, { type })} onDragEnd={endDrag} />}
        </section>
      </aside>}
    </div>
    {newField && <FieldCreationDialog type={newField.type} fields={config.fields} directory={directory}
      onClose={() => setNewField(null)} onSave={field => {
        addField(field, newField.index)
        setNewField(null)
      }} />}
    {showDiagram && <WorkflowDiagram activeStep={step.id} preferences={actionSettings.preferences} process={process} details={details}
      onClose={() => setShowDiagram(false)}
      onStep={id => { selectStep(id); setShowDiagram(false) }} />}
  </main>
}
