import type { WorkflowAction } from '../src/model'
export function workflowFor(booking: { status: string }): WorkflowAction[]

export function presentBooking(booking: import('../src/model').Booking): import('../src/model').Booking
