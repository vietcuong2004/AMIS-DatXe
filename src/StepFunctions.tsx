import { ArrowDown, ArrowUp, ChevronRight, LockKeyhole, Settings, X } from 'lucide-react'
import { actionRole, eligibleActor, phaseNames, primaryAction } from './workflow-actions'
import type { ActionPreference, StepAction, StepId } from './workflow-actions'
import { fieldAt, steps } from './workflow-demo'
import { processDetails, processForStep } from './workflow-processes'
import type { ProcessId } from './workflow-processes'
import type { Draft, ProcessDetails } from './workflow-demo'

export function FunctionsCard({ actions, preferences, active, expanded, onSettings, onAction }: {
  actions: StepAction[], preferences: Record<string, ActionPreference>, active: string,
  expanded: boolean, onSettings: () => void, onAction: (id: string) => void
}) {
  return <section className="wf-pane wf-functions" aria-label="Chức năng tại bước">
    <div className="wf-pane-head"><h3>Chức năng tại bước</h3>
      <button type="button" className="icon-button" aria-label="Thiết lập chức năng tại bước" aria-expanded={expanded} onClick={onSettings}><Settings size={17} /></button>
    </div>
    <p>Tại bước này, bạn có thể thực hiện các thao tác.</p>
    <div className="wf-function-buttons">
      {actions.map(action => <button key={action.id} type="button" className={'button' + (primaryAction(action) ? ' primary' : '')}
        aria-pressed={active === action.id} onClick={() => onAction(action.id)}>{preferences[action.id]?.label ?? action.label}</button>)}
    </div>
  </section>
}

export function FunctionProperties({ actions, action, settings, draft, update, move, canMoveUp, canMoveDown, currentProcess, details, mainFormId, changeAction, editForm, close }: {
  actions: StepAction[], action: StepAction, settings: ActionPreference, draft: Draft,
  update: (change: Partial<ActionPreference>) => void, move: (direction: number) => void,
  canMoveUp: boolean, canMoveDown: boolean, currentProcess: ProcessId, details: Partial<Record<string, ProcessDetails>>, mainFormId: string,
  changeAction: (id: string) => void, editForm: (id: string) => void, close: () => void,
}) {
  const position = actions.findIndex(item => item.id === action.id)
  const stepLabel = (id: StepId) => steps.find(step => step.id === id)?.title || id
  const outcomes = action.variants || [action.outcome]
  const fieldFor = (fieldId: string) => fieldAt(draft, { formId: action.formId || mainFormId, fieldId })
  const condition = action.availableWhen?.map(group => group.map(clause => {
    const field = fieldFor(clause.fieldId)
    return (field?.label || clause.fieldId) + ' = ' + (field?.options?.[clause.value] || clause.value)
  }).join(' và ')).join(' hoặc ')
  const usesMainForm = action.formId === mainFormId
  const targetLabel = (id: StepId) => {
    const process = action.id === 'company' ? 'company' : processForStep(id)
    return stepLabel(id) + (process && process !== currentProcess ? ' · ' + processDetails(process, details).title : '')
  }
  return <div className="wf-function-properties">
    <div className="wf-pane-head"><h3>Thiết lập chức năng</h3>
      <button type="button" className="icon-button" aria-label="Về thư viện trường" onClick={close}><X size={17} /></button>
    </div>
    <div className="wf-props">
      <label className="wf-control">Chức năng<select aria-label="Chức năng" value={action.id} onChange={event => changeAction(event.target.value)}>
        {actions.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
      </select></label>
      <p className="wf-system"><LockKeyhole size={14} /> Chức năng hệ thống</p>
      <label className="wf-control">Tên chức năng<input value={settings.name ?? action.label} maxLength={100}
        onChange={event => update({ name: event.target.value })} /></label>
      <label className="wf-control">Tên hiển thị trên nút<input value={settings.label ?? action.label} maxLength={100}
        onChange={event => update({ label: event.target.value })} /></label>
      <div className="wf-tools"><span>Thứ tự {position + 1}/{actions.length}</span>
        <button type="button" className="icon-button" disabled={!canMoveUp} aria-label="Đưa chức năng lên" onClick={() => move(-1)}><ArrowUp size={15} /></button>
        <button type="button" className="icon-button" disabled={!canMoveDown} aria-label="Đưa chức năng xuống" onClick={() => move(1)}><ArrowDown size={15} /></button>
      </div>
      <label className="wf-check"><input type="checkbox" checked={!!settings.confirm}
        onChange={event => update({ confirm: event.target.checked })} />Xác nhận trước khi thực hiện</label>
      <dl className="wf-action-info">
        <div><dt>Loại chức năng</dt><dd>{action.kind}</dd></div>
        <div><dt>Vai trò thực hiện</dt><dd>{actionRole(action)} · {eligibleActor(action.role)}</dd></div>
        <div><dt>Điều kiện hiển thị nút</dt><dd>{action.phases.map(phase => phaseNames[phase]).join(' hoặc ')}{condition && ' · ' + condition}</dd></div>
        <div><dt>Điều kiện được phép thực hiện</dt><dd>{eligibleActor(action.role)}. {condition && condition + '. '}{action.requirements?.join(' ') || 'Đơn ở trạng thái phù hợp và chưa được người khác cập nhật.'}</dd></div>
        <div><dt>Nhập thêm thông tin</dt><dd>{usesMainForm ? 'Dùng biểu mẫu chính' : action.formId ? 'Có biểu mẫu bổ sung' : 'Không có popup nhập bổ sung trong nghiệp vụ'}</dd></div>
      </dl>
      {action.formId && !usesMainForm && <button type="button" className="button" onClick={() => editForm(action.formId!)}>Thiết lập biểu mẫu <ChevronRight size={16} /></button>}
      {outcomes.length > 0 && <section className="wf-outcomes">
        <h4><LockKeyhole size={14} /> Điều kiện xử lý và kết quả</h4>
        {outcomes.map((outcome, index) => <section key={index} className="wf-outcome">
          {outcome.when?.length ? <>
            <strong>Nếu</strong>
            {outcome.when.map((group, groupIndex) => <div className="wf-clause-group" key={groupIndex}>
              {groupIndex > 0 && <small>HOẶC</small>}
              {group.map((clause, clauseIndex) => {
                const field = fieldFor(clause.fieldId)
                return <div className="wf-clause" key={clause.fieldId}>
                  {clauseIndex > 0 && <small>VÀ</small>}
                  <span>{field?.label || clause.fieldId}</span><span>Bằng</span><span>{field?.options?.[clause.value] || clause.value}</span>
                </div>
              })}
            </div>)}
          </> : <p>{action.id === 'company' || action.id === 'selfManaged' ?
            'HCTH chọn “' + action.label + '” khi đơn chưa phân xe.' : 'Khi thực hiện chức năng ở trạng thái phù hợp'}</p>}
          <strong>Thì</strong>
          <dl className="wf-action-info">
            <div><dt>Kết quả</dt><dd>{outcome.button && 'Nút “' + outcome.button + '” · '}
              {outcome.step ? outcome.step === 'dispatch' && outcome.status === 'companyReview' ? 'Tiếp tục xử lý tại bước hiện tại' :
                outcome.returns ? 'Chuyển đơn về bước xử lý' : 'Chuyển đơn sang bước tiếp theo' : 'Kết thúc xử lý'}</dd></div>
            <div><dt>Bước tiếp theo</dt><dd>{outcome.step ? targetLabel(outcome.step) : 'Kết thúc'}</dd></div>
            <div><dt>Trạng thái đơn</dt><dd>{phaseNames[outcome.status]}{outcome.status === 'returnPending' && ' / Lái xe đã hoàn tất thông tin'}</dd></div>
          </dl>
        </section>)}
      </section>}
    </div>
  </div>
}
