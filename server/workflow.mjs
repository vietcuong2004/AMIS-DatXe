const rule = (role, next, label, options = {}) => ({ role, next, label, ...options })

const steps = {
  pending: {
    company: rule('coordinator', 'companyReview', 'Đi xe công ty'),
    selfManaged: rule('coordinator', 'self', 'Gửi về người đặt · Tự túc phương tiện', { notify: ['requester'] }),
    cancel: rule('requester', 'cancelled', 'Hủy chuyến', { danger: true }),
  },
  companyReview: {
    sendApproval: rule('coordinator', 'approvalPending', 'Gửi phê duyệt', { form: 'companyApprover', notify: ['approver'] }),
    rejectDispatch: rule('coordinator', 'dispatchRejected', 'Từ chối điều phối', { form: 'reason', danger: true, notify: ['requester'] }),
    cancel: rule('requester', 'cancelled', 'Hủy chuyến', { danger: true }),
  },
  approvalPending: {
    approveCompany: rule('approver', 'companyApproved', 'Phê duyệt đi xe công ty', { notify: ['coordinator'] }),
    rejectCompany: rule('approver', 'approvalRejected', 'Từ chối phê duyệt', { danger: true, notify: ['requester'] }),
  },
  companyApproved: {
    assign: rule('coordinator', 'assigned', 'Xác nhận phân xe', { form: 'assignment', notify: ['requester', 'driver'] }),
    recall: rule('coordinator', 'pending', 'Thu hồi để điều phối lại', { notify: ['requester'] }),
  },
  assigned: {
    confirmDriver: rule('driver', 'driverConfirmed', 'Xác nhận thực hiện chuyến', { notify: ['requester'] }),
  },
  driverConfirmed: {
    sendStartKm: rule('driver', 'ready', 'Gửi km đầu cho người đặt', { form: 'startKm', notify: ['handover'] }),
  },
  ready: {
    receive: rule('handover', 'active', 'Nhận xe', { notify: ['driver'] }),
  },
  active: {
    finishDrive: rule('driver', 'returnPending', 'Gửi thông tin kết thúc chuyến', { form: 'finishDrive', notify: ['handover'] }),
  },
  returnPending: {
    returnVehicle: rule('handover', 'done', 'Trả xe', { form: 'returnVehicle', notify: ['coordinator', 'driver'] }),
  },
  self: {
    publicTransport: rule('requester', 'public', 'Chọn xe công cộng · Gửi HCTH', { notify: ['coordinator'] }),
    requestRental: rule('requester', 'rentalPending', 'Gửi phê duyệt thuê xe', { form: 'rentalRequest', notify: ['approver'] }),
  },
  rentalPending: {
    approveRental: rule('approver', 'rentalApproved', 'Phê duyệt thuê xe dịch vụ', { notify: ['coordinator'] }),
    rejectRental: rule('approver', 'rentalRejected', 'Từ chối thuê xe dịch vụ', { danger: true, notify: ['requester'] }),
  },
  rentalApproved: {
    completeRental: rule('coordinator', 'rental', 'Hoàn thành điều phối xe dịch vụ', { form: 'rentalDetails', notify: ['requester'] }),
    recall: rule('coordinator', 'pending', 'Thu hồi để điều phối lại', { notify: ['requester'] }),
  },
}

const requesterOptions = {
  resubmit: rule('requester', 'pending', 'Gửi lại', { notify: ['coordinator'] }),
  cancel: rule('requester', 'cancelled', 'Hủy chuyến', { danger: true, notify: ['coordinator'] }),
}
for (const status of ['dispatchRejected', 'approvalRejected', 'rentalRejected']) steps[status] = requesterOptions

export const scheduledStatuses = ['assigned', 'driverConfirmed', 'ready', 'active', 'returnPending', 'done']

export function workflowFor(booking) {
  return Object.entries(steps[booking.status] || {}).map(([id, step]) => ({ id, ...step }))
}

export function readBookingWorkflow(booking) {
  // Older self-managed bookings went through a preliminary approval.
  // Return these requests to dispatch so HCTH can select the branch.
  if (booking.workflowVersion === undefined && booking.dispatchMethod === 'selfManaged' &&
      ['approvalPending', 'approvalRejected'].includes(booking.status)) {
    return { ...booking, status: 'pending' }
  }
  if (booking.workflowVersion === undefined && booking.dispatchMethod === 'company' && booking.status === 'pending' &&
      booking.history?.at(-1)?.previous === 'approvalPending') {
    return { ...booking, status: 'companyApproved' }
  }
  return booking
}

export function presentBooking(booking) {
  return { ...booking, actions: workflowFor(booking) }
}
