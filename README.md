# Lịch đội xe

Ứng dụng quản lý ô tô nội bộ, dựng bằng React/TSX và Node.js dựa trên màn hình Phân xe của AMIS Tài sản.

## Chạy trên máy

Yêu cầu Node.js 22.12 trở lên.

```bash
npm ci
npm run dev
```

Mở [màn hình Phân xe](http://127.0.0.1:3000/ams/car-management/car-assignment). Cổng có thể đổi qua biến môi trường `PORT`.

Để chạy bản build:

```bash
npm run build
npm start
```

## Các chức năng

- Lịch Ngày, Tuần, Tháng với bộ lọc phương tiện và trạng thái. Trong lịch Ngày, cuộn ngang để xem đủ 24 giờ.
- Đặt xe theo thời gian, lộ trình, người đặt và người đi cùng.
- Luồng 4A cho xe công ty, từ HCTH tiếp nhận, phê duyệt, phân xe, xác nhận của tài xế và nhập km đến nhận và trả xe.
- Luồng 4B cho bộ phận tự túc, gồm xe công cộng hoặc đề nghị thuê, phê duyệt và hoàn thành điều phối xe dịch vụ.
- Tra cứu đội xe và theo dõi toàn bộ yêu cầu, kể cả các yêu cầu đã xử lý.

Máy chủ dùng múi giờ Việt Nam cho lịch. Lần chạy đầu tạo tám chuyến mẫu và hai yêu cầu mẫu cho ngày hiện tại. Các thay đổi được lưu trong `data/bookings.json`. Có thể đặt đường dẫn lưu khác qua `FLEET_DATA_FILE`.

Bản chạy trên máy tái tạo màn hình Phân xe từ bản lưu HTML và ảnh đối chiếu. Menu các phân hệ Tài sản và thanh ứng dụng bên phải được hiển thị để tái hiện bố cục. Các thao tác và dữ liệu của phân hệ Phân xe chạy qua API Node.js tại máy. Mở **Chờ điều phối** để chuyển giữa bốn tab của luồng MISA-App. Trong tab **Điều phối và phê duyệt**, chọn vai trò HCTH hoặc người phê duyệt. Danh tính người phê duyệt và tài xế được chọn từ dữ liệu mẫu để mô phỏng bàn giao giữa các vai trò. Biểu tượng chuông hiển thị thông báo trong ứng dụng từ lịch sử chuyến đi. Bản cục bộ dùng vai trò mô phỏng và chưa tích hợp đăng nhập, phân quyền hay thông báo đẩy của AMIS.

## Deploy bản demo lên Vercel

Import repository và chọn thư mục gốc dự án. `vercel.json` cấu hình Vercel chạy `npm run build:demo`, phục vụ `dist` và mở trực tiếp các đường dẫn `/ams/...`. Bản demo tạo dữ liệu mẫu, dùng cùng luật đặt xe như máy chủ và lưu đơn cùng ảnh vào IndexedDB trên từng trình duyệt. Bản demo không cần API hoặc biến môi trường.

`npm run dev` và `npm run build && npm start` chạy bản Node.js. Dữ liệu trên bản Vercel không đồng bộ với dữ liệu của máy chủ Node.js hoặc trình duyệt khác.
