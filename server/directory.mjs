export const currentRequester = 'Vương Việt Cường'

export const people = [
  ['NV001', 'Bùi Khánh Linh', 'Hành chính tổng hợp'],
  ['NV004', 'Bùi Phương Thảo', 'Hành chính tổng hợp'],
  ['NV008', currentRequester, 'Hành chính tổng hợp'],
].map(([id, name, department]) => ({ id, name, department }))
