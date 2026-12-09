const fleet = [
  ['Ô tô CIVIC 29A-253.49', '29A-253.49', 'Sedan'],
  ['Xe Innova 30G – 05138', '30G-05138', 'MPV'],
  ['Xe Camry', '30A-05180', 'Sedan'],
  ['Xe Innova 30F-11265', '30F-11265', 'MPV'],
  ['Xe Mazda CX5 30F-11109', '30F-11109', 'SUV'],
  ['Xe Civic 56S-2445', '56S-2445', 'Sedan'],
  ['Xe VOLKSWAGEN PASSAT', '51G-13009', 'Sedan'],
  ['Ô tô Mazda 30A-415.79', '30A-415.79', 'Sedan'],
]

export const vehicles = fleet.map(([name, plate, kind], index) => ({
  id: String(index + 1), name, plate, kind, department: 'Phòng HCTH · Hà Nội',
}))

export function createExamples(today) {
  const trips = [
    ['Làm việc tại cụm trường', '07:00', '12:30', 'ready', 'Nguyễn Minh An', '1'],
    ['Gặp đối tác dự án', '08:00', '17:30', 'active', 'Đỗ Việt Nam', '2'],
    ['Triển khai quản lý tài sản', '06:30', '15:00', 'ready', 'Trần Gia Bình', '3', 4],
    ['Demo giải pháp tại khách hàng', '09:30', '15:30', 'active', 'Võ Hoàng Kỳ', '4'],
    ['Tập huấn phần mềm', '08:00', '13:30', 'active', 'Chu Minh Hiếu', '5', 3],
    ['Hỗ trợ vận hành chi nhánh', '11:30', '17:30', 'ready', 'Trần Minh Tiến', '6', 3],
    ['Khảo sát tuyến công tác', '08:00', '11:30', 'done', 'Lê Việt Anh', '7'],
    ['Làm việc với đơn vị triển khai', '09:00', '16:30', 'active', 'Đinh Minh Hùng', '8', 4],
    ['Bàn giao thiết bị', '09:00', '11:00', 'pending', 'Lê Minh Phương', ''],
    ['Công tác tại chi nhánh', '13:00', '15:30', 'pending', 'Nguyễn Hà Linh', ''],
  ]

  return trips.map(([title, start, end, status, requester, vehicleId, extraDays = 0], index) => ({
    id: 'mau-' + (index + 1),
    title, status, requester, vehicleId,
    start: today + 'T' + start,
    end: sampleEndDate(today, extraDays) + 'T' + end,
    origin: 'Văn phòng Hà Nội',
    destination: 'Địa điểm công tác',
    coordinator: 'Phòng HCTH · Hà Nội',
    passengers: '',
    driver: vehicleId ? 'Tài xế đội xe' : '',
    notes: '',
    revision: 0,
  }))
}

function sampleEndDate(start, extraDays) {
  const date = new Date(start + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + extraDays)
  return date.toISOString().slice(0, 10)
}
