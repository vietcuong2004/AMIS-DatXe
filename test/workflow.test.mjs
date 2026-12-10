import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('Luồng MISA-App 4A và 4B qua API', { timeout: 15_000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'amis-workflow-'))
  const server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, FLEET_HOST: '127.0.0.1', PORT: '0', FLEET_DATA_FILE: join(directory, 'bookings.json') },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const stopped = once(server, 'exit')
      server.kill()
      await stopped
    }
    await rm(directory, { recursive: true, force: true })
  })
  const base = await new Promise((resolve, reject) => {
    let output = ''
    server.once('error', reject)
    server.once('exit', code => reject(new Error('Máy chủ dừng với mã ' + code)))
    server.stdout.on('data', chunk => {
      output += String(chunk)
      const match = output.match(/http:\/\/127\.0\.0\.1:\d+/)
      if (match) resolve(match[0])
    })
  })

  async function api(path, method = 'GET', payload) {
    const response = await fetch(base + '/api/' + path, { method, body: payload && JSON.stringify(payload) })
    return { code: response.status, body: await response.json() }
  }

  const { body: { people } } = await api('state')
  const [approver, driver, coordinator] = people
  async function book(requestedDispatchMethod = 'company', requestedTransportType = 'rental') {
    const publicTransport = requestedDispatchMethod === 'selfManaged' && requestedTransportType === 'public'
    const result = await api('bookings', 'POST', {
      title: 'Chuyến kiểm thử', origin: 'Văn phòng', destination: 'Chi nhánh',
      start: '2040-01-05T08:00', end: '2040-01-06T17:30', coordinatorId: coordinator.id,
      leaderId: people[2].id, participantIds: [], requestedDispatchMethod,
      requestedTransportType: requestedDispatchMethod === 'selfManaged' ? requestedTransportType : undefined,
      requestedRentalReason: 'Đoàn đi nhiều ngày', suggestedApproverId: publicTransport ? undefined : approver.id,
      notes: 'Đón khách ở sảnh',
      // Dữ liệu ảnh dùng riêng cho kiểm thử.
      attachments: [{ name: 'test.png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN9sAAAAASUVORK5CYII=' }],
    })
    assert.equal(result.code, 201)
    assert.equal(result.body.status, 'pending')
    assert.equal(result.body.coordinatorId, coordinator.id)
    assert.equal(result.body.coordinator, coordinator.name)
    assert.equal(result.body.requestedDispatchMethod, requestedDispatchMethod)
    assert.equal(result.body.suggestedApproverId, publicTransport ? undefined : approver.id)
    assert.equal(result.body.suggestedApprover, publicTransport ? undefined : approver.name)
    assert.equal(result.body.requestedTransportType, requestedDispatchMethod === 'selfManaged' ? requestedTransportType : undefined)
    assert.equal(result.body.requestedRentalReason, requestedDispatchMethod === 'selfManaged' && !publicTransport ? 'Đoàn đi nhiều ngày' : undefined)
    assert.equal(result.body.notes, 'Đón khách ở sảnh')
    assert.equal(result.body.dispatchMethod, undefined)
    assert.equal(result.body.approver, undefined)
    assert.ok(result.body.history[0].notify.includes('coordinator'))
    return result.body
  }

  async function move(item, action, role, fields = {}, code = 200) {
    const result = await api('bookings/' + item.id, 'PATCH', { revision: item.revision, action, role, actor: role === 'coordinator' ? coordinator.name : undefined, ...fields })
    assert.equal(result.code, code, result.body.message)
    return result.body
  }

  async function companyApproval(item) {
    item = await move(item, 'company', 'coordinator')
    return move(item, 'sendApproval', 'coordinator', { approverId: approver.id })
  }

  await t.test('4A kiểm tra đúng thứ tự, người được chỉ định và bàn giao xe', async () => {
    let trip = await book()
    await move(trip, 'assign', 'coordinator', {}, 400)
    await move(trip, 'company', 'coordinator', { actor: approver.name }, 403)
    trip = await companyApproval(trip)
    await move(trip, 'approveCompany', 'coordinator', { actor: approver.name }, 403)
    await move(trip, 'approveCompany', 'approver', { actor: driver.name }, 403)
    trip = await move(trip, 'approveCompany', 'approver', { actor: approver.name })
    trip = await move(trip, 'assign', 'coordinator', { vehicleId: '1', driverId: driver.id })
    assert.deepEqual(trip.history.at(-1).notify, ['requester', 'driver'])
    await move(trip, 'receive', 'handover', {}, 400)
    let overlap = await companyApproval(await book())
    overlap = await move(overlap, 'approveCompany', 'approver', { actor: approver.name })
    await move(overlap, 'assign', 'coordinator', { vehicleId: '1', driverId: driver.id }, 409)
    trip = await move(trip, 'confirmDriver', 'driver', { actor: driver.name })
    trip = await move(trip, 'sendStartKm', 'driver', { actor: driver.name, startKm: 100 })
    trip = await move(trip, 'receive', 'handover')
    await move(trip, 'finishDrive', 'driver', { actor: driver.name, endKm: 99, tripCost: 0 }, 400)
    trip = await move(trip, 'finishDrive', 'driver', { actor: driver.name, endKm: 160, tripCost: 20000 })
    trip = await move(trip, 'returnVehicle', 'handover', { returnCondition: 'Xe nguyên trạng', driverRating: 5 })
    assert.equal(trip.driverRating, 5)
    assert.deepEqual(trip.history.map(entry => entry.status), [
      'pending', 'companyReview', 'approvalPending', 'companyApproved', 'assigned', 'driverConfirmed',
      'ready', 'active', 'returnPending', 'done',
    ])
  })

  await t.test('4A từ chối điều phối, từ chối duyệt, gửi lại và thu hồi', async () => {
    let trip = await book()
    trip = await move(trip, 'company', 'coordinator')
    await move(trip, 'rejectDispatch', 'coordinator', {}, 400)
    trip = await move(trip, 'rejectDispatch', 'coordinator', { reason: 'Không đủ xe' })
    assert.equal(trip.history.at(-1).reason, 'Không đủ xe')
    trip = await move(trip, 'resubmit', 'requester')
    assert.equal(trip.status, 'pending')
    trip = await companyApproval(trip)
    trip = await move(trip, 'rejectCompany', 'approver', { actor: approver.name })
    trip = await move(trip, 'resubmit', 'requester')
    trip = await companyApproval(trip)
    trip = await move(trip, 'approveCompany', 'approver', { actor: approver.name })
    trip = await move(trip, 'recall', 'coordinator')
    assert.equal(trip.status, 'pending')
    trip = await move(trip, 'cancel', 'requester')
    assert.equal(trip.status, 'cancelled')
  })

  await t.test('4B xe công cộng và thuê xe dịch vụ', async () => {
    let trip = await move(await book('selfManaged', 'public'), 'selfManaged', 'coordinator')
    trip = await move(trip, 'publicTransport', 'requester')
    assert.equal(trip.status, 'public')
    trip = await move(await book(), 'selfManaged', 'coordinator')
    await move(trip, 'requestRental', 'requester', { rentalApproverId: approver.id }, 400)
    trip = await move(trip, 'requestRental', 'requester', { rentalApproverId: approver.id, rentalReason: 'Cần xe cho đoàn' })
    trip = await move(trip, 'rejectRental', 'approver', { actor: approver.name })
    trip = await move(trip, 'resubmit', 'requester')
    assert.equal(trip.status, 'pending')
    trip = await move(trip, 'selfManaged', 'coordinator')
    trip = await move(trip, 'requestRental', 'requester', { rentalApproverId: approver.id, rentalReason: 'Cần xe cho đoàn' })
    trip = await move(trip, 'approveRental', 'approver', { actor: approver.name })
    assert.equal(trip.status, 'rentalApproved')
    trip = await move(trip, 'recall', 'coordinator')
    assert.equal(trip.status, 'pending')
    trip = await move(trip, 'selfManaged', 'coordinator')
    trip = await move(trip, 'requestRental', 'requester', { rentalApproverId: approver.id, rentalReason: 'Cần xe cho đoàn' })
    trip = await move(trip, 'approveRental', 'approver', { actor: approver.name })
    trip = await move(trip, 'completeRental', 'coordinator', { rentalVehicle: 'Xe dịch vụ', rentalPlate: '30A-00001' })
    assert.equal(trip.status, 'rental')
    assert.equal(trip.rentalPlate, '30A-00001')
    const { body } = await api('state')
    assert.equal(body.bookings.find(item => item.id === trip.id).status, 'rental')
  })

  await t.test('Thu hồi hai chiều giữ nguyên đơn, dữ liệu chung và lịch sử điều phối', async () => {
    const original = await book('selfManaged', 'rental')
    let trip = await companyApproval(original)
    trip = await move(trip, 'approveCompany', 'approver', { actor: approver.name })
    trip = await move(trip, 'recall', 'coordinator')
    assert.equal(trip.approver, undefined)
    assert.equal(trip.vehicleId, '')
    assert.equal(trip.driver, '')
    trip = await move(trip, 'selfManaged', 'coordinator')
    trip = await move(trip, 'requestRental', 'requester', { rentalApproverId: approver.id, rentalReason: 'Lý do khi điều phối' })
    trip = await move(trip, 'approveRental', 'approver', { actor: approver.name })
    trip = await move(trip, 'recall', 'coordinator')
    assert.equal(trip.rentalApprover, undefined)
    assert.equal(trip.rentalReason, undefined)
    trip = await companyApproval(trip)
    for (const key of ['id', 'title', 'origin', 'destination', 'start', 'end', 'requester', 'coordinatorId',
      'requestedDispatchMethod', 'requestedTransportType', 'requestedRentalReason', 'attachments', 'notes']) {
      assert.deepEqual(trip[key], original[key])
    }
    assert.deepEqual(trip.history.map(event => event.status), [
      'pending', 'companyReview', 'approvalPending', 'companyApproved', 'pending', 'self',
      'rentalPending', 'rentalApproved', 'pending', 'companyReview', 'approvalPending',
    ])
    assert.equal(trip.revision, original.revision + 10)
    const { body } = await api('state')
    assert.deepEqual(body.bookings.filter(item => item.id === original.id), [trip])
  })

})
