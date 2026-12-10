import { vehicles } from './seed.mjs'
import { currentRequester, people } from './directory.mjs'
import { scheduledStatuses, workflowFor } from './workflow.mjs'

const maxAttachmentSize = 2 * 1024 * 1024

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function field(body, key, required = false, max = 160) {
  const raw = body[key]
  if (raw == null && !required) return ''
  if (typeof raw !== 'string' || (required && !raw.trim()) || raw.trim().length > max) {
    throw new ApiError(400, 'Kiểm tra thông tin: ' + key)
  }
  return raw.trim()
}

function validTime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return false
  const date = new Date(value + ':00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 16) === value
}

function imageType(bytes) {
  const startsWith = (signature, offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte)
  if (startsWith([137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png'
  if (startsWith([255, 216, 255])) return 'image/jpeg'
  if (startsWith([82, 73, 70, 70]) && startsWith([87, 69, 66, 80], 8)) return 'image/webp'
}

export function readAttachments(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 3) {
    throw new ApiError(400, 'Vui lòng tải từ 1 đến 3 ảnh đính kèm.')
  }
  return value.map(image => {
    if (!image || typeof image !== 'object') throw new ApiError(400, 'Ảnh đính kèm không hợp lệ.')
    const name = field(image, 'name', true, 255)
    const encoded = image.data
    if (typeof encoded !== 'string' || !/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded)) {
      throw new ApiError(400, 'Ảnh đính kèm không hợp lệ.')
    }
    if (encoded.length > Math.ceil(maxAttachmentSize / 3) * 4) throw new ApiError(413, 'Mỗi ảnh đính kèm tối đa 2 MB.')
    let bytes
    try {
      bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0))
    } catch {
      throw new ApiError(400, 'Ảnh đính kèm không hợp lệ.')
    }
    if (bytes.length > maxAttachmentSize) throw new ApiError(413, 'Mỗi ảnh đính kèm tối đa 2 MB.')
    const type = imageType(bytes)
    if (!type) throw new ApiError(400, 'Chỉ hỗ trợ ảnh PNG, JPEG và WebP.')
    return { metadata: { id: crypto.randomUUID(), name, type }, bytes }
  })
}

function personName(id, label) {
  const person = people.find(item => item.id === id)
  if (!person) throw new ApiError(400, 'Vui lòng chọn ' + label + ' trong danh sách.')
  return person.name
}

export function createBooking(body, images) {
  const start = field(body, 'start', true)
  const end = field(body, 'end', true)
  if (!validTime(start) || !validTime(end) || end <= start) {
    throw new ApiError(400, 'Giờ kết thúc phải sau giờ khởi hành.')
  }
  const coordinatorId = field(body, 'coordinatorId', true)
  const coordinator = personName(coordinatorId, 'HCTH điều phối xe')
  const requestedDispatchMethod = field(body, 'requestedDispatchMethod', true)
  if (!['company', 'selfManaged'].includes(requestedDispatchMethod)) {
    throw new ApiError(400, 'Hình thức điều phối không hợp lệ.')
  }
  const selfManaged = requestedDispatchMethod === 'selfManaged'
  const requestedTransportType = selfManaged ? field(body, 'requestedTransportType', true) : undefined
  if (selfManaged && !['rental', 'public'].includes(requestedTransportType)) {
    throw new ApiError(400, 'Loại phương tiện không hợp lệ.')
  }
  const needsRentalReason = requestedTransportType === 'rental'
  const requestedRentalReason = needsRentalReason ? field(body, 'requestedRentalReason', true, 500) : undefined
  const needsApprover = !selfManaged || needsRentalReason
  const suggestedApproverId = needsApprover ? field(body, 'suggestedApproverId', true) : undefined
  const suggestedApprover = suggestedApproverId ? personName(suggestedApproverId, 'người phê duyệt') : undefined

  if (!Array.isArray(body.participantIds) || body.participantIds.length > people.length) {
    throw new ApiError(400, 'Danh sách người tham gia không hợp lệ.')
  }
  const leader = personName(body.leaderId, 'trưởng đoàn')
  const participants = [...new Set(body.participantIds)]
    .filter(id => id !== body.leaderId)
    .map(id => personName(id, 'người tham gia'))
  return {
    id: crypto.randomUUID(), revision: 0, workflowVersion: 1, status: 'pending', vehicleId: '', driver: '',
    title: field(body, 'title', true), requester: currentRequester, coordinator, coordinatorId,
    origin: field(body, 'origin', true), destination: field(body, 'destination', true),
    passengers: '', notes: field(body, 'notes', false, 1000), start, end, leader, participants,
    purpose: field(body, 'purpose', false, 500),
    requestedDispatchMethod, requestedTransportType, requestedRentalReason,
    suggestedApproverId,
    suggestedApprover,
    attachments: images.map(image => image.metadata),
    history: [{ status: 'pending', at: new Date().toISOString(), label: 'Đã gửi HCTH điều phối', notify: ['coordinator'] }],
  }
}

function numberField(body, key, label, min = 0, max = 1_000_000_000) {
  const raw = body[key]
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new ApiError(400, 'Kiểm tra thông tin: ' + label)
  }
  return value
}

export function changeBooking(bookings, id, body) {
  const current = bookings.find(item => item.id === id)
  if (!current) throw new ApiError(404, 'Không tìm thấy chuyến.')
  if (body.revision !== current.revision) throw new ApiError(409, 'Chuyến vừa được cập nhật. Hãy mở lại rồi thử lại.')
  const step = workflowFor(current).find(item => item.id === body.action)
  if (!step) throw new ApiError(400, 'Thao tác không phù hợp với trạng thái chuyến.')
  if (body.role !== step.role) throw new ApiError(403, 'Thao tác không thuộc vai trò đang xử lý.')
  if (['requester', 'handover'].includes(step.role) && current.requester !== currentRequester) {
    throw new ApiError(403, 'Chỉ người đặt mới có thể thực hiện thao tác này.')
  }
  const assignee = step.role === 'coordinator' && current.coordinatorId ? current.coordinator :
    step.role === 'driver' ? current.driver : step.role === 'approver'
    ? current.status === 'rentalPending' ? current.rentalApprover || current.approver : current.approver
    : undefined
  if (assignee && body.actor !== assignee) throw new ApiError(403, 'Thao tác dành cho người được chỉ định.')


  const history = [...(current.history || []), {
    previous: current.status, status: step.next, at: new Date().toISOString(), label: step.label,
    role: step.role, notify: step.notify, actor: assignee,
  }]
  const next = { ...current, status: step.next, revision: current.revision + 1, history, workflowVersion: 1 }

  switch (step.id) {
    case 'company':
      next.dispatchMethod = 'company'
      break
    case 'selfManaged':
      next.dispatchMethod = 'selfManaged'
      break
    case 'sendApproval':
      next.approver = personName(body.approverId, 'người phê duyệt')
      break
    case 'rejectDispatch':
      next.rejectionReason = field(body, 'reason', true, 500)
      history.at(-1).reason = next.rejectionReason
      break
    case 'assign': {
      const vehicleId = field(body, 'vehicleId', true)
      if (!vehicles.some(item => item.id === vehicleId)) throw new ApiError(400, 'Chọn một xe trong đội xe.')
      if (bookings.some(item => item.id !== id && item.vehicleId === vehicleId && scheduledStatuses.includes(item.status) &&
          item.start < current.end && item.end > current.start)) {
        throw new ApiError(409, 'Xe đã có lịch trong khung giờ này.')
      }
      next.vehicleId = vehicleId
      next.driver = personName(body.driverId, 'tài xế')
      history.at(-1).details = vehicles.find(item => item.id === vehicleId).plate + ' · ' + next.driver
      break
    }
    case 'sendStartKm':
      next.startKm = numberField(body, 'startKm', 'km đầu')
      break
    case 'finishDrive':
      next.endKm = numberField(body, 'endKm', 'km cuối', current.startKm ?? 0)
      next.tripCost = numberField(body, 'tripCost', 'chi phí phát sinh')
      break
    case 'returnVehicle':
      next.returnCondition = field(body, 'returnCondition', true, 500)
      next.driverRating = numberField(body, 'driverRating', 'đánh giá tài xế', 1, 5)
      if (!Number.isInteger(next.driverRating)) throw new ApiError(400, 'Chọn mức đánh giá từ 1 đến 5.')
      break
    case 'requestRental':
      next.rentalApprover = personName(body.rentalApproverId, 'người phê duyệt thuê xe')
      next.rentalReason = field(body, 'rentalReason', true, 500)
      history.at(-1).reason = next.rentalReason
      break
    case 'completeRental':
      next.rentalVehicle = field(body, 'rentalVehicle', true)
      next.rentalPlate = field(body, 'rentalPlate', true)
      next.rentalDriver = field(body, 'rentalDriver')
      break
    case 'recall':
    case 'resubmit':
      for (const key of ['dispatchMethod', 'approver', 'rejectionReason', 'rentalApprover', 'rentalReason',
        'rentalVehicle', 'rentalPlate', 'rentalDriver']) delete next[key]
      break
  }

  if (!scheduledStatuses.includes(next.status)) {
    next.vehicleId = ''
    next.driver = ''
  }
  return next
}
