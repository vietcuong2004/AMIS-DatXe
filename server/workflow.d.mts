import type { WorkflowAction } from '../src/model'
export function workflowFor(booking: { status: string }): WorkflowAction[]
