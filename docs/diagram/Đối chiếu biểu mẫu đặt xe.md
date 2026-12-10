# Đối chiếu thiết lập biểu mẫu đặt xe

Nguồn nghiệp vụ là [Quy trình đặt xe.json](<../Quy trình đặt xe.json>), trang **Luồng MISA - App**. JSON chứa 142 ô trong cấu trúc trang và bản XML của cùng sơ đồ. Các ô thông báo, trạng thái, điểm rẽ và kết thúc được đối chiếu bên dưới.

Nguồn trường là [form Đặt xe](../../src/BookingForm.tsx), [chi tiết và biểu mẫu thao tác](../../src/BookingDialog.tsx), [trạng thái và thao tác](../../server/workflow.mjs) và [kiểm tra API](../../server/index.mjs).

Dấu * đánh dấu trường bắt buộc.

| Bước hoặc nhánh trong JSON | Người thao tác | Biểu mẫu và trường mặc định |
| --- | --- | --- |
| 1–2. Tạo đơn và gửi | Người đặt | **Đặt xe**. Tiêu đề chuyến đi* (một dòng, 160 ký tự), Người đặt xe (chỉ đọc), Lộ trình* (Điểm đi và Điểm đến, 160 ký tự mỗi điểm), Mục đích (một dòng, tối đa 500 ký tự theo API), Thời gian* (ngày và giờ đi, ngày và giờ về, tổng thời gian), HCTH điều phối xe* (một nhân viên), Hình thức điều phối* (mặc định Đi xe công ty), Loại phương tiện* (chỉ nhánh tự túc, mặc định Thuê xe dịch vụ), Người phê duyệt* (xe công ty hoặc thuê xe), Giải trình lý do* (chỉ thuê xe, 500 ký tự), Ảnh đính kèm* (PNG/JPEG/WebP, tối đa 3 ảnh, 2 MB/ảnh), Trưởng đoàn* (một nhân viên), Người tham gia (nhiều nhân viên). |
| 3, 3a, 3b, 4b. HCTH tiếp nhận và chọn nhánh | HCTH | **Đi xe công ty** hoặc **Gửi về người đặt · Tự túc phương tiện**. Hai nút thao tác không có trường nhập mặc định. |
| 4–5a. Gửi phê duyệt | HCTH | **Gửi phê duyệt**. Người phê duyệt* (nhân viên, điền trước từ đề xuất ở đơn nếu có). |
| 4a-E2.1. Từ chối điều phối | HCTH | Cùng bước điều phối, chọn **Từ chối điều phối**. Lý do từ chối* (nhiều dòng, 500 ký tự). |
| 6–7a, 4a-E3.1. Duyệt hoặc từ chối | Người phê duyệt | **Phê duyệt đi xe công ty** / **Từ chối phê duyệt**. Hai thao tác không có trường nhập. |
| 8a, 4a-E4.1. Phân xe hoặc thu hồi | HCTH | **Xác nhận phân xe**. Phương tiện* (chọn xe), Tài xế* (chọn nhân viên). **Thu hồi để điều phối lại** không có trường nhập. |
| 9a.1, 9a.2, 10a.1. Thông báo và theo dõi phân công | Người đặt, Tài xế | Dùng thông tin chuyến đã có, không phát sinh trường nhập. |
| 10a. Xác nhận chuyến | Tài xế | **Xác nhận thực hiện chuyến**, không có trường nhập. |
| 11a. Nhập km đầu | Tài xế | **Gửi km đầu cho người đặt**. Km đầu* (số thập phân từ 0, bước 0,1). |
| 12a, 12a.1. Nhận xe và bắt đầu đi | Người đặt, Tài xế | **Nhận xe** là thao tác của người đặt. Tài xế theo dõi chuyến đang đi. Không có trường nhập. |
| 13a.1, 13a.2. Kết thúc và thông báo chờ trả | Tài xế, Người đặt | **Gửi thông tin kết thúc chuyến**. Km cuối* (số thập phân, tối thiểu bằng km đầu nếu đã khai báo), Chi phí phát sinh (đồng)* (số từ 0, mặc định 0). Thông báo cho người đặt không có trường nhập. |
| 14a. Trả xe và kết thúc | Người đặt | **Trả xe**. Tình trạng xe khi trả* (nhiều dòng, 500 ký tự), Đánh giá tài xế* (chọn 1–5 sao). |
| 5–7b. Chọn phương tiện tự túc | Người đặt | **Chọn xe công cộng · Gửi HCTH** không có trường nhập. **Gửi phê duyệt thuê xe** có Người phê duyệt thuê xe* (nhân viên) và Giải trình lý do* (nhiều dòng, 500 ký tự), điền trước từ đề xuất nếu có. |
| 8–9b, 4b-E2.1. Duyệt hoặc từ chối thuê | Người phê duyệt | **Phê duyệt thuê xe dịch vụ** / **Từ chối thuê xe dịch vụ**. Hai thao tác không có trường nhập. |
| 10b, 4b-E3.1. Hoàn thành hoặc thu hồi điều phối xe thuê | HCTH | **Hoàn thành điều phối xe dịch vụ**. Tên xe dịch vụ*, Biển số xe dịch vụ*, Tài xế xe dịch vụ (tùy chọn). Cả ba là một dòng, tối đa 160 ký tự. **Thu hồi để điều phối lại** không có trường nhập. |
| E1, 4a-E2.2, 4a-E3.2, 4b-E2.2, Gửi lại | Người đặt | **Hủy chuyến** / **Gửi lại**. Hiển thị ở nhóm ngoại lệ, không có trường nhập. |
| Các nút rẽ trên sơ đồ, trạng thái cuối và điểm kết thúc | Theo nhánh | Không phát sinh trường mặc định hoặc bước cấu hình riêng. |

## Khác biệt đã ghi nhận

- JSON thể hiện HCTH chọn hình thức sau khi nhận đơn. Form hiện tại còn có các trường đề xuất hình thức, loại phương tiện, người phê duyệt và giải trình ngay lúc tạo. Màn thiết lập sử dụng form hiện tại và giữ nguyên vai trò xử lý thực tế.
- JSON mô tả chọn loại phương tiện trong nhánh 4B. Màn chi tiết hiện dùng hai nút thao tác, còn ô chọn **Loại phương tiện** nằm trong form **Đặt xe**. Vì vậy bước 4B có hai thao tác và chỉ thao tác thuê xe có trường nhập mặc định.
- JSON dùng cả nhãn **Chưa phân xe** và **Chờ phân xe** ở các đường thu hồi. API hiện dùng trạng thái pending sau khi thu hồi. Thiết lập biểu mẫu giữ nguyên API.
- JSON không quy định nhóm nhập liệu, giới hạn ảnh hoặc giá trị mặc định của từng trường. Các thuộc tính này đối chiếu từ source. Trong demo, **Địa giới hành chính**, **Tên vị trí công việc** và **Cơ cấu tổ chức** nhận danh sách lựa chọn do quản trị viên nhập. Nhân viên và xe dùng danh sách sẵn có trong ứng dụng.

Cấu hình demo lưu riêng theo tên doanh nghiệp trong localStorage của trình duyệt. Dữ liệu nhập khi xem trước giữ trong phiên xem. Việc thêm, xóa hoặc ẩn trường trong trình thiết lập không sửa dữ liệu đơn đã phát sinh.
