import { dispatchMethods } from './model'
import type { Booking } from './model'
import { stepActions } from './workflow-actions'
import type { ActionSettings, StepAction, StepId } from './workflow-actions'
import { groups, readSettings, storageKey, validateDraft } from './workflow-demo'
import type { Draft, ProcessDetails } from './workflow-demo'

const [common, company, selfManaged] = groups

export const processes = {
  company: {
    title: dispatchMethods.company,
    description: 'HCTH chuyển duyệt, phân xe và tài xế, sau đó bàn giao và nhận lại xe công ty.',
    version: '1',
    steps: [...common.steps, ...company.steps],
  },
  selfManaged: {
    title: dispatchMethods.selfManaged,
    description: 'Người đặt chọn xe công cộng hoặc trình duyệt thuê xe dịch vụ sau khi HCTH chuyển đơn về.',
    version: '1',
    steps: [...common.steps, ...selfManaged.steps],
  },
}

export type ProcessId = keyof typeof processes
export const processIds = Object.keys(processes) as ProcessId[]
export const processGroup = 'Đặt xe'

export function processDetails(id: ProcessId, details: ReturnType<typeof readSettings>['details']): ProcessDetails {
  const { title, description, version } = processes[id]
  return details[id] || { title, description, version }
}

export const sharedSteps = new Set(common.steps.map(step => step.id))
const companyDispatchForms = new Set(['sendApproval', 'rejectDispatch'])

export function processForStep(step: StepId) {
  if (sharedSteps.has(step)) return undefined
  return processIds.find(id => processes[id].steps.some(item => item.id === step))
}

export function actionsForProcess(step: StepId, process: ProcessId, actions: StepAction[] = stepActions[step]) {
  return process === 'selfManaged' && step === 'dispatch'
    ? actions.filter(action => !companyDispatchForms.has(action.id)) : actions
}

export function processFormIds(process: ProcessId) {
  return new Set(processes[process].steps.flatMap(step => step.forms
    .filter(form => process === 'company' || !companyDispatchForms.has(form.id)).map(form => form.id)))
}

export const sharedFormIds = new Set(common.steps.flatMap(step => step.forms
  .filter(form => !companyDispatchForms.has(form.id)).map(form => form.id)))
const sharedActionIds = new Set(common.steps.flatMap(step => actionsForProcess(step.id, 'selfManaged').map(action => action.id)))

export const businessKey = 'amis.booking-form-settings.business'
export function settingsBusiness() {
  try { return localStorage.getItem(businessKey) || 'MISA' } catch { return 'MISA' }
}

type StoredSettings = ReturnType<typeof readSettings>
type Settings = Pick<StoredSettings, 'draft' | 'actions' | 'details'>

function updateScopedConfig(latest: StoredSettings, process: ProcessId, edited: Settings, baseline: Settings) {
  const next = structuredClone(latest)
  const changed = new Set<string>()
  const same = (first: unknown, second: unknown) => JSON.stringify(first) === JSON.stringify(second)
  const info = processDetails(process, edited.details)
  if (!same(processDetails(process, baseline.details), info)) {
    changed.add(process)
    if (same(info, processDetails(process, {}))) delete next.details[process]
    else next.details[process] = info
  }

  for (const id of processFormIds(process)) {
    if (same(baseline.draft[id], edited.draft[id])) continue
    changed.add(sharedFormIds.has(id) ? 'shared' : process)
    next.draft[id] = edited.draft[id]
  }
  for (const { id: step } of processes[process].steps) {
    const allowed = actionsForProcess(step, process)
    for (const { id } of allowed) {
      const preference = edited.actions.preferences[id]
      if (same(baseline.actions.preferences[id], preference)) continue
      changed.add(sharedActionIds.has(id) ? 'shared' : process)
      if (preference) next.actions.preferences[id] = preference
      else delete next.actions.preferences[id]
    }

    const allowedIds = new Set(allowed.map(action => action.id))
    const defaults = stepActions[step].map(action => action.id)
    const order = (settings: ActionSettings) => [...new Set([...(settings.order[step] || []), ...defaults])]
      .filter(id => defaults.includes(id))
    // Merge positions within each group of actions available in the same phase.
    let fullOrder = order(latest.actions)
    const peerGroup = (action: StepAction) => step === 'dispatch' ? action.phases.join(',') : ''
    const phaseGroups = new Set(allowed.map(peerGroup))
    for (const phase of phaseGroups) {
      const peers = allowed.filter(action => peerGroup(action) === phase)
      const peerIds = new Set(peers.map(action => action.id))
      const editable = (id: string) => allowedIds.has(id) && peerIds.has(id)
      const updatedOrder = order(edited.actions).filter(editable)
      if (same(order(baseline.actions).filter(editable), updatedOrder)) continue
      let index = 0
      fullOrder = fullOrder.map(id => editable(id) ? updatedOrder[index++] : id)
      changed.add(peers.every(action => sharedActionIds.has(action.id)) ? 'shared' : process)
    }
    if (!same(fullOrder, order(latest.actions))) next.actions.order[step] = fullOrder
  }
  const timestamp = new Date().toISOString()
  for (const scope of changed) next.updatedAt[scope] = timestamp
  return next
}

export function saveProcessSettings(business: string, process: ProcessId, edited: Settings, baseline: Settings) {
  const next = updateScopedConfig(readSettings(business), process, edited, baseline)
  const scope = new Set(processIds.flatMap(id => [...processFormIds(id)]))
  const issue = validateDraft(next.draft, scope)
  if (issue) throw new Error(issue.message)
  localStorage.setItem(storageKey + encodeURIComponent(business), JSON.stringify(next))
  return next
}

export function resetProcessSettings(process: ProcessId, current: Settings, defaults: Settings) {
  return updateScopedConfig({ ...current, updatedAt: {} }, process, defaults, current)
}

export function observedRuns(bookings: Booking[], process: ProcessId) {
  const status = process === 'company' ? 'companyReview' : 'self'
  return bookings.reduce((count, item) => count + (item.history?.filter(event =>
    event.previous === 'pending' && event.status === status).length || 0), 0)
}
