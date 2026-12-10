import { ArrowDown, ArrowRight, CheckCircle2, ChevronDown, CornerUpLeft } from 'lucide-react'
import { Dialog } from './BookingDialog'
import { phaseNames, stepActions } from './workflow-actions'
import type { ActionSettings, StepAction, StepId } from './workflow-actions'
import { actionsForProcess, processDetails, processForStep, processes } from './workflow-processes'
import type { ProcessId } from './workflow-processes'
import { steps } from './workflow-demo'
import type { ProcessDetails } from './workflow-demo'

export function WorkflowDiagram({ activeStep, preferences, process, details, onClose, onStep }: {
  activeStep: StepId
  preferences: ActionSettings['preferences']
  process: ProcessId
  details: Partial<Record<string, ProcessDetails>>
  onClose: () => void
  onStep: (id: StepId) => void
}) {
  const definition = processes[process]
  const title = processDetails(process, details).title
  const backtracks = definition.steps.flatMap(step => actionsForProcess(step.id, process)
    .filter(action => action.outcome.returns || action.kind === 'Hủy')
    .map(action => ({ step, action })))

  function label(action: StepAction) {
    return preferences[action.id]?.label || (action.variants
      ? [...new Set(action.variants.map(variant => variant.button || action.label))].join(' / ')
      : action.label)
  }

  return <Dialog title="Sơ đồ luồng đặt xe" subtitle={title} className="wf-diagram" onClose={onClose}>
    <div className="wf-diagram-content">
      <ol className="wf-diagram-flow" aria-label={title}>
        {definition.steps.map((step, index) => {
          const next = definition.steps[index + 1]
          const forward = actionsForProcess(step.id, process).filter(action => !action.outcome.returns && action.kind !== 'Hủy')
          const nextAction = next && forward.find(action => action.outcome.step === next.id)
          const alternative = step.id === 'dispatch' ? stepActions.dispatch.find(action =>
            process === 'company' ? action.id === 'selfManaged' : action.id === 'company') : undefined
          const alternativeProcess = process === 'company' ? 'selfManaged' : 'company'
          return <li key={step.id}>
            <button type="button" className="wf-diagram-node" aria-current={step.id === activeStep ? 'step' : undefined}
              onClick={() => onStep(step.id)}>
              <strong>{step.title}</strong>
              <span>{step.actor}</span>
            </button>
            {alternative && <p className="wf-diagram-outcome">
              <ArrowRight size={16} aria-hidden="true" />
              <span>{label(alternative)}<small>{processDetails(alternativeProcess, details).title}</small></span>
            </p>}
            {forward.filter(action => !action.outcome.step).map(action => <div key={action.id} className="wf-diagram-outcome">
              <CheckCircle2 size={16} aria-hidden="true" />
              <div><strong>{phaseNames[action.outcome.status]}</strong>
                {label(action) !== phaseNames[action.outcome.status] && <small>{label(action)}</small>}</div>
            </div>)}
            {nextAction && <div className="wf-diagram-connection">
              <ArrowDown size={15} aria-hidden="true" />
              <span>{step.id === 'dispatch' && process === 'company' ? label(stepActions.dispatch[0]) + ' · ' : ''}{label(nextAction)}</span>
            </div>}
          </li>
        })}
      </ol>
      <details className="wf-diagram-exceptions">
        <summary><CornerUpLeft size={16} aria-hidden="true" /> Từ chối, thu hồi, gửi lại và hủy chuyến <ChevronDown size={15} aria-hidden="true" /></summary>
        <ul>{backtracks.map(({ step, action }) => {
          const target = steps.find(item => item.id === action.outcome.step)
          const targetProcess = target && processForStep(target.id)
          return <li key={action.id}>
            <span>{step.title}<small>{label(action)}</small></span><ArrowRight size={15} aria-hidden="true" />
            <span>{target?.title ?? 'Kết thúc'}<small>
              {targetProcess && targetProcess !== process && processDetails(targetProcess, details).title + ' · '}{phaseNames[action.outcome.status]}
            </small></span>
          </li>
        })}</ul>
      </details>
    </div>
  </Dialog>
}
