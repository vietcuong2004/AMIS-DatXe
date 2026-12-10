import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { resolve, dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pagePaths from '../src/pages/paths.json' with { type: 'json' }
import { vehicles, createExamples } from './seed.mjs'
import { currentRequester, people } from './directory.mjs'
import { presentBooking, readBookingWorkflow } from './workflow.mjs'
import { ApiError, changeBooking, createBooking, readAttachments } from './booking.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const appPaths = new Set(['', ...Object.values(pagePaths)])
const dataFile = process.env.FLEET_DATA_FILE || join(root, 'data', 'bookings.json')
const attachmentsDirectory = dataFile + '.attachments'
const host = process.env.FLEET_HOST || '127.0.0.1'
const port = Number(process.env.PORT || 3000)
const development = process.argv.includes('--dev')
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())

const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }

try {
  await readBookings()
} catch (error) {
  if (error.code !== 'ENOENT') throw error
  await save(createExamples(today))
}

async function readBookings() {
  return JSON.parse(await readFile(dataFile, 'utf8')).map(readBookingWorkflow)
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

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(value))
}

async function api(request, response, path) {
  const { method } = request
  if (path === '/api/state' && method === 'GET') {
    await writes
    return json(response, 200, { vehicles, bookings: (await readBookings()).map(presentBooking), people, currentRequester })
  }
  if (path === '/api/bookings' && method === 'POST') {
    const body = await readBody(request, 8_500_000)
    const images = readAttachments(body.attachments)
    return json(response, 201, presentBooking(await update(() => createBooking(body, images), images)))
  }
  const id = /^\/api\/bookings\/([\w-]+)$/.exec(path)?.[1]
  if (id && method === 'PATCH') {
    const body = await readBody(request)
    return json(response, 200, presentBooking(await update(bookings => changeBooking(bookings, id, body))))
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
    const file = appPaths.has(pathname.replace(/\/$/, '')) ? join(dist, 'index.html') : resolve(dist, '.' + decodeURIComponent(pathname))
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
      '.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/server/index.mjs',
      '**/docs/**', '**/AMIS Tài sản_files/**', '**/AMIS Tài sản.html',
    ] },
  },
  appType: 'spa',
}) : null

server.listen(port, host, () => console.log('Lịch đội xe · http://' + host + ':' + server.address().port))
