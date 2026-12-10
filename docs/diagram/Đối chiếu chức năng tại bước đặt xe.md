# Đối chiếu chức năng tại bước đặt xe

Đối chiếu trang Luồng MISA - App của [JSON](<../Quy trình đặt xe.json>) với [luật chuyển trạng thái](../../server/workflow.mjs), [form tạo đơn](../../src/BookingForm.tsx), [popup xử lý](../../src/BookingDialog.tsx) và [kiểm tra nghiệp vụ trên máy chủ](../../server/index.mjs).

| Bước thực hiện | Người thực hiện | Trường thông tin | Chức năng tại bước | Điều kiện rẽ nhánh | Bước đích | Trạng thái đích |
| --- | --- | --- | --- | --- | --- | --- |
| 1–2. Tạo đơn / Tôi đặt | Người đặt | Form Đặt xe, có trường điều kiện theo đề xuất | Gửi hoặc Gửi phê duyệt | Hình thức và loại phương tiện quyết định nhãn nút tại form. Cả hai gửi HCTH | HCTH tiếp nhận | Chưa phân xe |
| E1, E2, E3. Ngoại lệ của người đặt | Người đặt | Không yêu cầu nhập | Hủy chuyến / Gửi lại | Trạng thái đơn quyết định nút khả dụng. Gửi lại chỉ sau khi bị từ chối | Kết thúc / HCTH tiếp nhận | Đã hủy / Chưa phân xe |
| 3–5a, 4b, 4a-E2.1. HCTH tiếp nhận và xử lý | HCTH | Xem đơn đã khai báo. Popup chọn Người phê duyệt hoặc nhập Lý do từ chối | Đi xe công ty / Gửi về người đặt · Tự túc phương tiện / Gửi phê duyệt / Từ chối điều phối | Chọn hai hình thức bằng hai nút thật. Chọn xe công ty giữ HCTH xử lý trong cùng công đoạn và mở khả năng gửi duyệt hoặc từ chối | Cùng bước / Chọn phương tiện tự túc / Duyệt đi xe công ty / Tôi đặt | Đang điều phối xe công ty / Chờ người đặt chọn phương tiện / Chờ phê duyệt / HCTH từ chối điều phối |
| 6–7a, 4a-E3.1. Duyệt đi xe công ty | Người phê duyệt | Xem đơn | Phê duyệt đi xe công ty / Từ chối phê duyệt | Quyết định được chọn bằng nút | Phân xe và tài xế / Tôi đặt | Đã phê duyệt đi xe công ty / Từ chối duyệt đi xe công ty |
| 8a, 4a-E4.1. Phân xe và tài xế | HCTH | Phương tiện, Tài xế | Xác nhận phân xe / Thu hồi | Luật trùng lịch chỉ áp dụng khi phân xe | Tài xế xác nhận / HCTH tiếp nhận | Đã phân xe / Chưa phân xe theo API |
| 9–10a. Tài xế xác nhận | Tài xế | Xem thông tin phân công | Xác nhận thực hiện chuyến | Dành cho tài xế được chỉ định | Khai báo km đầu | Chờ lái xe nhập km đầu |
| 11a. Khai báo km đầu | Tài xế | Km đầu | Gửi km đầu cho người đặt | Km hợp lệ | Nhận xe | Chờ khởi hành |
| 12a. Nhận xe | Người đặt | Xem thông tin chuyến | Nhận xe | Dành cho người đặt | Khai báo kết thúc | Đang khởi hành |
| 13a.1. Khai báo kết thúc | Tài xế | Km cuối, Chi phí phát sinh (đồng) | Gửi thông tin kết thúc chuyến | Km cuối không nhỏ hơn km đầu, chi phí không âm | Trả xe | Chờ trả xe đối với người đặt, Lái xe đã hoàn tất thông tin đối với tài xế |
| 14a. Trả xe | Người đặt | Tình trạng xe khi trả, Đánh giá tài xế | Trả xe | Đánh giá 1–5 sao | Kết thúc | Đã trả |
| 5–7b. Chọn phương tiện tự túc | Người đặt | Loại phương tiện. Người phê duyệt thuê xe dịch vụ và Giải trình lý do chỉ hiện khi chọn thuê xe | Gửi HCTH / Gửi phê duyệt | Chọn loại phương tiện trên cùng một biểu mẫu | Kết thúc / Duyệt thuê xe | Đi xe công cộng / Chờ phê duyệt thuê xe |
| 8–9b, 4b-E2.1. Duyệt thuê xe | Người phê duyệt | Xem giải trình | Phê duyệt thuê xe dịch vụ / Từ chối thuê xe dịch vụ | Quyết định được chọn bằng nút | Hoàn thành điều phối thuê xe / Tôi đặt | Đã phê duyệt thuê xe / Từ chối duyệt thuê xe |
| 10b, 4b-E3.1. Hoàn thành điều phối thuê xe | HCTH | Tên xe, biển số, tài xế dịch vụ tùy chọn | Hoàn thành điều phối xe dịch vụ / Thu hồi | Nhập dữ liệu xe khi hoàn thành | Kết thúc / HCTH tiếp nhận | Thuê xe dịch vụ / Chưa phân xe theo API |

Các ô thông báo 9a.1, 9a.2, 10a.1, 13a.2 và các điểm kết thúc là dữ liệu hoặc trạng thái phát sinh, không phải bước có nút riêng. Hai điểm được gộp là HCTH tiếp nhận + HCTH chọn người duyệt hoặc từ chối, và các thao tác của người đặt khi bị từ chối trở lại Tôi đặt. Bước chọn loại phương tiện đã dùng một biểu mẫu có điều kiện ở cả màn thiết lập và chi tiết đơn. Biểu mẫu gọi hai hành động riêng trên API hiện tại. JSON gọi trạng thái sau thu hồi ở nhánh thuê xe là Chờ phân xe, trong khi cả hai nhánh sử dụng pending trong API. Cấu hình hiển thị theo hành vi đang chạy. Không tìm thấy quy định bắt buộc xác nhận trước khi bấm thao tác trong source hiện tại.


Màn danh sách thiết lập gồm hai quy trình. Đi xe công ty có 9 bước và Bộ phận tự túc phương tiện có 5 bước. Cả hai dùng cùng cấu hình tạo đơn và phần HCTH tiếp nhận, chọn hình thức. Biểu mẫu gửi duyệt hoặc từ chối điều phối trong công đoạn HCTH thuộc phần riêng của Đi xe công ty sau khi HCTH đã chọn hình thức. Thu hồi từ mỗi quy trình đưa cùng đơn về công đoạn điều phối chung.

Cấu hình tùy chỉnh lưu trên trình duyệt và được dùng trong trình xem trước. Xử lý đơn thật dùng luật có sẵn trên máy chủ. Số lượt chạy trên bảng đếm số lần lịch sử ghi nhận HCTH chuyển đơn từ Chưa phân xe vào từng quy trình. Dữ liệu hiện tại chưa có ngày tạo hoặc người tạo của hai định nghĩa quy trình mặc định.
