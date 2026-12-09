import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve, dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { vehicles, createExamples } from './seed.mjs'
import { currentRequester, people } from './directory.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const calendarPaths = new Set(['/', '/ams/car-management/car-assignment', '/ams/car-management/car-assignment/'])
const dataFile = process.env.FLEET_DATA_FILE || join(root, 'data', 'bookings.json')
const attachmentsDirectory = dataFile + '.attachments'
const maxAttachmentSize = 2 * 1024 * 1024
const host = process.env.FLEET_HOST || '127.0.0.1'
const port = Number(process.env.PORT || 3000)
const development = process.argv.includes('--dev')
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())

const transitions = {
  approvalPending: ['pending', 'self', 'approvalRejected', 'cancelled'],
  approvalRejected: ['approvalPending', 'cancelled'],
  pending: ['ready', 'self', 'cancelled'],
  ready: ['active', 'pending', 'cancelled'],
  active: ['done'],
  self: ['public', 'rentalPending', 'pending', 'cancelled'],
  rentalPending: ['rental', 'rentalRejected', 'cancelled'],
  rentalRejected: ['pending', 'cancelled'],
}
const inCalendar = ['ready', 'active', 'done']
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' }

class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

try {
  await readBookings()
} catch (error) {
  if (error.code !== 'ENOENT') throw error
  await save(createExamples(today))
}

async function readBookings() {
  return JSON.parse(await readFile(dataFile, 'utf8'))
}

async function save(value) {
  await mkdir(dirname(dataFile), { recursive: true })
  const temp = dataFile + '.tmp'
  await writeFile(temp, JSON.stringify(value, null, 2), { mode: 0o600 })
  await rename(temp, dataFile)
}

let writes = Promise.resolve()
function update(mutator, attachments = []) {
  const job = writes.then(async () => {
    const bookings = await readBookings()
    const booking = mutator(bookings)
    const exists = bookings.some((item) => item.id === booking.id)
    const next = exists ? bookings.map((item) => item.id === booking.id ? booking : item) : [...bookings, booking]
    if (attachments.length) await saveWithAttachments(booking.id, next, attachments)
    else await save(next)
    return booking
  })
  writes = job.catch(() => {})
  return job
}

async function saveWithAttachments(id, bookings, images) {
  const directory = join(attachmentsDirectory, id)
  await mkdir(directory, { recursive: true, mode: 0o700 })
  try {
    for (const { metadata, bytes } of images) {
      await writeFile(join(directory, metadata.id), bytes, { mode: 0o600 })
    }
    await save(bookings)
  } catch (error) {
    await rm(directory, { recursive: true, force: true })
    throw error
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

async function readBody(request, limit = 32_768) {
  let length = 0
  const chunks = []
  for await (const chunk of request) {
    length += chunk.length
    if (length > limit) throw new ApiError(413, 'Nội dung quá dài.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error()
    return body
  } catch {
    throw new ApiError(400, 'Dữ liệu gửi lên không hợp lệ.')
  }
}

function imageType(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png'
  if (bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg'
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
}

function readAttachments(value) {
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
    const bytes = Buffer.from(encoded, 'base64')
    if (bytes.length > maxAttachmentSize) throw new ApiError(413, 'Mỗi ảnh đính kèm tối đa 2 MB.')
    const type = imageType(bytes)
    if (!type) throw new ApiError(400, 'Chỉ hỗ trợ ảnh PNG, JPEG và WebP.')
    return { metadata: { id: randomUUID(), name, type }, bytes }
  })
}

function personName(id, label) {
  const person = people.find(item => item.id === id)
  if (!person) throw new ApiError(400, 'Vui lòng chọn ' + label + ' trong danh sách.')
  return person.name
}

function createBooking(body, approval, images) {
  const start = field(body, 'start', true)
  const end = field(body, 'end', true)
  if (!validTime(start) || !validTime(end) || end <= start) {
    throw new ApiError(400, 'Giờ kết thúc phải sau giờ khởi hành.')
  }
  const booking = {
    id: randomUUID(), revision: 0, status: approval ? 'approvalPending' : 'pending', vehicleId: '', driver: '',
    title: field(body, 'title', true), requester: approval ? currentRequester : field(body, 'requester', true),
    coordinator: approval ? 'Phòng HCTH · Hà Nội' : field(body, 'coordinator', true),
    origin: field(body, 'origin', true), destination: field(body, 'destination', true),
    passengers: field(body, 'passengers', false, 500), notes: field(body, 'notes', false, 1000), start, end,
    history: [{ status: approval ? 'approvalPending' : 'pending', at: new Date().toISOString() }],
  }
  if (!approval) return booking

  const dispatchMethod = field(body, 'dispatchMethod', true)
  if (!['company', 'selfManaged'].includes(dispatchMethod)) throw new ApiError(400, 'Chọn hình thức điều phối.')
  if (!Array.isArray(body.participantIds) || body.participantIds.length > people.length) {
    throw new ApiError(400, 'Danh sách người tham gia không hợp lệ.')
  }
  const leader = personName(body.leaderId, 'trưởng đoàn')
  const participants = [...new Set(body.participantIds)]
    .filter(id => id !== body.leaderId)
    .map(id => personName(id, 'người tham gia'))
  return {
    ...booking, dispatchMethod, leader, participants, purpose: field(body, 'purpose', false, 500),
    approver: personName(body.approverId, 'người phê duyệt'),
    attachments: images.map(image => image.metadata),
  }
}

function changeBooking(bookings, id, body) {
  const current = bookings.find((item) => item.id === id)
  if (!current) throw new ApiError(404, 'Không tìm thấy chuyến.')
  if (body.revision !== current.revision) throw new ApiError(409, 'Chuyến vừa được cập nhật. Hãy mở lại rồi thử lại.')
  const status = field(body, 'status', true)
  if (!transitions[current.status]?.includes(status)) throw new ApiError(400, 'Thao tác không phù hợp với trạng thái chuyến.')
  if (current.status === 'approvalPending' && (status === 'pending' || status === 'self') &&
      status !== (current.dispatchMethod === 'selfManaged' ? 'self' : 'pending')) {
    throw new ApiError(400, 'Hình thức điều phối không khớp với yêu cầu.')
  }
  const history = [...(current.history || []), { previous: current.status, status, at: new Date().toISOString() }]
  const next = { ...current, status, revision: current.revision + 1, history }
  if (status === 'ready') {
    const vehicleId = field(body, 'vehicleId', true)
    if (!vehicles.some((item) => item.id === vehicleId)) throw new ApiError(400, 'Chọn một xe trong đội xe.')
    if (bookings.some((item) => item.id !== id && item.vehicleId === vehicleId &&
        inCalendar.includes(item.status) && item.start < current.end && item.end > current.start)) {
      throw new ApiError(409, 'Xe đã có lịch trong khung giờ này.')
    }
    next.vehicleId = vehicleId
    next.driver = field(body, 'driver', true)
  }
  if (status === 'pending' || status === 'self' || status === 'cancelled') {
    next.vehicleId = ''
    next.driver = ''
  }
  return next
}

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(value))
}

async function api(request, response, path) {
  const { method } = request
  if (path === '/api/state' && method === 'GET') {
    await writes
    return json(response, 200, { vehicles, bookings: await readBookings(), people, currentRequester })
  }
  if (path === '/api/bookings' && method === 'POST') {
    const body = await readBody(request, 8_500_000)
    const approval = body.dispatchMethod !== undefined
    const images = approval ? readAttachments(body.attachments) : []
    return json(response, 201, await update(() => createBooking(body, approval, images), images))
  }
  const id = /^\/api\/bookings\/([\w-]+)$/.exec(path)?.[1]
  if (id && method === 'PATCH') {
    const body = await readBody(request)
    return json(response, 200, await update(bookings => changeBooking(bookings, id, body)))
  }
  const imagePath = /^\/api\/bookings\/([\w-]+)\/attachments\/([\w-]+)$/.exec(path)
  if (imagePath && method === 'GET') {
    const [, bookingId, imageId] = imagePath
    const booking = (await readBookings()).find(item => item.id === bookingId)
    const image = booking?.attachments?.find(item => item.id === imageId)
    if (!image) throw new ApiError(404, 'Không tìm thấy ảnh.')
    const content = await readFile(join(attachmentsDirectory, bookingId, imageId))
    response.writeHead(200, { 'Content-Type': image.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' })
    return response.end(content)
  }
  throw new ApiError(404, 'Không tìm thấy địa chỉ API.')
}

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname
    if (pathname.startsWith('/api/')) return await api(request, response, pathname)
    if (vite) return vite.middlewares(request, response)
    const file = calendarPaths.has(pathname) ? join(dist, 'index.html') : resolve(dist, '.' + decodeURIComponent(pathname))
    if (!file.startsWith(dist + '/') || !mime[extname(file)]) throw new ApiError(404, 'Không tìm thấy trang.')
    const content = await readFile(file)
    response.writeHead(200, { 'Content-Type': mime[extname(file)] })
    response.end(content)
  } catch (error) {
    const status = error.status || (error.code === 'ENOENT' ? 404 : 500)
    if (status === 500) console.error(error)
    json(response, status, error.status ? { message: error.message } : {
      message: status === 404 ? 'Chưa có bản build hoặc tệp không tồn tại.' : 'Máy chủ không thể xử lý yêu cầu.',
    })
  }
})

const vite = development ? await (await import('vite')).createServer({
  root,
  server: {
    middlewareMode: true,
    ws: { server },
    fs: { allow: [root], deny: [
      '.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/server/**',
      '**/docs/**', '**/AMIS Tài sản_files/**', '**/AMIS Tài sản.html',
    ] },
  },
  appType: 'spa',
}) : null

server.listen(port, host, () => console.log('Lịch đội xe · http://' + host + ':' + port))
