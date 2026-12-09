export const currentRequester = 'Vương Việt Cường'

export const people = [
  ['NV001', 'Bùi Khánh Linh', 'Hành chính tổng hợp'],
  ['NV002', 'Bùi Minh Châu', 'Kinh doanh'],
  ['NV003', 'Bùi Nguyễn Hồng Lan', 'Kế toán'],
  ['NV004', 'Bùi Phương Thảo', 'Hành chính tổng hợp'],
  ['NV005', 'Bùi Thị Như Ý', 'Kinh doanh'],
  ['NV006', 'Nguyễn Văn An', 'Công nghệ thông tin'],
  ['NV007', 'Trần Minh Tiến', 'Triển khai'],
  ['NV008', currentRequester, 'Hành chính tổng hợp'],
].map(([id, name, department]) => ({ id, name, department }))
