import type { Booking } from '../src/model'

interface Attachment {
  metadata: NonNullable<Booking['attachments']>[number]
  bytes: Uint8Array<ArrayBuffer>
}

export function readAttachments(value: unknown): Attachment[]
export function createBooking(body: Record<string, unknown>, images: Attachment[]): Booking
export function changeBooking(bookings: Booking[], id: string, body: Record<string, unknown>): Booking
