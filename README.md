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
- Điều phối xe công ty, kiểm tra trùng lịch, thu hồi phân xe, xác nhận nhận xe và trả xe.
- Điều phối theo hình thức bộ phận tự túc, gồm chọn phương tiện công cộng hoặc gửi yêu cầu thuê xe.
- Tra cứu đội xe và theo dõi toàn bộ yêu cầu, kể cả các yêu cầu đã xử lý.

Máy chủ dùng múi giờ Việt Nam cho lịch. Lần chạy đầu tạo tám chuyến mẫu và hai yêu cầu mẫu cho ngày hiện tại. Các thay đổi được lưu trong `data/bookings.json`. Có thể đặt đường dẫn lưu khác qua `FLEET_DATA_FILE`.

Bản chạy trên máy tái tạo màn hình Phân xe từ bản lưu HTML và ảnh đối chiếu. Menu các phân hệ Tài sản và thanh ứng dụng bên phải được hiển thị để tái hiện bố cục. Các thao tác và dữ liệu của phân hệ Phân xe chạy qua API Node.js tại máy. Tích hợp tài khoản, phân quyền và thông báo của AMIS nằm ngoài phạm vi bản này.
