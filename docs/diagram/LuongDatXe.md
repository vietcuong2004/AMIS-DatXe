4 actor (4 lane):
- Người đặt
- Tài xế
- HCTH: hành chính tổng hợp - Người điều phối
- Người phê duyệt (BGD)



LUỔNG ĐẶT XE
UI: Tab “Tôi đặt” - trạng thái đơn: “Chưa phân xe”
Người đặt bấm Đặt xe và điền các thông tin cơ bản chọn HCTH điều phối xe
Người đặt bấm Gửi -> Đơn chuyển sang cho HCTH, UI tab “Điều phối và phê duyệt” - trạng thái đơn “Chưa phân xe”
HCTH chọn 1 trong 2 hình thức:
3a. Đi xe công ty (Chuyển sang luồng 4a)
3b. Bộ phận tự túc phương tiện (Chuyển sang luồng 4b)

LUỒNG 4a. Đi xe công ty:
5a. (UI tab “Điều phối và phê duyệt) HCTH Chọn người phê duyệt - >Bấm “gửi phê duyệt” -> đơn sang trạng thái “chờ phê duyệt” và chuyển đơn cho Người phê duyệt
6a. (UI tab “Điều phối và phê duyệt): Người Phê duyệt bấm “từ chối” hoặc “Phê duyệt”
7a. Nêu ấn Phê duyệt: đơn chuyển sang trạng thái “Đã phê duyệt đi xe công ty”
8a. HCTH: chọn xe, chọn tài xế và bấm gửi    (Ở bước này có luồng ngoại lệ ‘Thu hồi’ -> đơn về trạng thái bước 1 “Chưa phân xe”)
9a. Đồng thời:
- Gửi thông báo thông tin xe cho người đặt, đơn hiển thị bên phía người đặt là “Đã phân xe”
- Gưỉ thông tin đến cho tài xế, đơn hiển thị bên tài xế ở trạng thái “Chờ lái xe xác nhận”
10a. Tài xế bấm xác nhận, đơn chuyển sang trạng thái “chờ lái xe nhập km đầu” (cả tài xế lẫn người đặt đều hiển thị cùng trạng thái đơn ở tab UI “Theo dõi chung”)
11a. Tài xế nhập km đầu và nhấn “Gửi cho người đặt” -> đơn chuyển sang trạng thái “Chờ khởi hành”, lúc này đơn chuyển sang tab “Nhận và trả xe”
12a. Người đặt nhấn “Nhận xe”, bắt đầu chuyến đi và đợi hoành thành -> đơn chuyển sang tab UI “Lái xe”. Lúc này đơn sẽ chuyển sang trạng thái “Đang khởi hành”
13a. Kết thúc chuyến đi, Tài xế nhập “KM lúc trả xe”, “Chi phí phát sinh” rồi bấm “Gửi cho người đặt” -> gửi thông báo kết thúc chuyến đi. Đơn chuyển sang tab UI “Nhận và trả xe” đồng thời chuyển sang 2 trạng thái:
- Tài xế (Tab UI “Lái xe”): trạng thái “Lái xe đã hoàn tất thông tin”
- Người đặt (Tab UI  “Nhận và trả xe”): trạng thái “Chờ trả xe”. 
14a. Người đặt nhập thông tin “Tình trạng xe khi trả”, “Đánh giá tài xế” và bấm “Trả xe” -> thông báo chuyến xe kết thúc, đơn chuyển sang trạng thái “Đã trả”

Luồng ngoại lệ:
4a-E1: các bước 1a, 2a,3a bấm “Hủy chuyến” → đơn chuyển sang trạng thái “Đã hủy”
4a-E2: 
- Bước 1: ở bước 5a: HCTH bấm “Từ chối”, nhập lí do từ chối -> gửi thông báo từ chối cho Người đặt, đơn chuyển sang trạng thái “HCTH từ chối điều phối”, tab UI “Tôi đặt”
- Bước 2: Người đặt bấm chọn 1 trong 2 lựa chọn:
+ Hủy chuyến: kết thúc đơn, đơn sang trạng thái “Đã hủy”
+ Gửi lại: Đơn chuyển về trạng thái “Chưa phân xe” và nhảy sang tab “Điều phối và phê duyệt”
4a-E3: 
Bước 1: Ở bước 6a: Người phê duyệt bấm “Từ chối” -> đơn chuyển về trạng thái “Từ chối duyệt đi xe công ty”
Bước 2: Người đặt chọn 1 trong 2 lựa chọn:
+ Hủy chuyến: kết thúc đơn, đơn sang trạng thái “Đã hủy”
+ Gửi lại: Đơn chuyển về trạng thái “Chưa phân xe” và nhảy sang tab “Điều phối và phê duyệt”
4a-E4: 
- Bước 1: ở bước 8a: HCTH bấm “Thu hồi” -> đơn chuyển về trạng thái “Chờ phân xe”, chuyển sang tab UI “Điều phối và phê duyệt” và đợi HCTH xác nhận lại (Cho HCTH tự điều phối)
- Bước 2: HCTH chọn 1 trong 2 hình thức “Đi xe công ty” hoặc “Bộ phận tự túc phương tiện”, quay lại bước 4

LUỒNG 4b: Bộ phận tự túc phương tiện:
5b. (UI tab “Điều phối và phê duyệt”) HCTH chọn “Bộ phân tự túc phương tiện” -> bấm “Gửi về người đặt” -> đơn chuyển sang tab UI “Tôi đặt”, trạng thái đơn “Chờ người đặt chọn PT”
6b. Người đặt chọn 1 trong 2 phương tiện ở trường “Loại phương tiện”:
6b1. Xe công cộng
6b2. Thuê xe dịch vụ
7b1. Người đặt chọn “Xe công cộng” và bấm “Gửi HCTH” -> đơn chuyển sang trạng thái “Đi xe công cộng” và kết thúc chuyến -> hoàn thành đơn
7b2. Người đặt chọn “Thuê xe dịch vụ” -> Người đặt chọn “Người phê duyệt thuê xe dịch vụ” và nhập “Giải trình lí do” -> Bấm “Gửi phê duyệt” -> đơn chuyển sang cho Người phê duyệt, tab UI “Điều phối và phê duyệt” và trạng thái đơn là “Chờ phê duyệt thuê xe”
8b.  (UI tab “Điều phối và phê duyệt): Người Phê duyệt bấm “từ chối” hoặc “Phê duyệt”
9b. Người phê duyệt bấm “Phê duyệt” -> trạng thái đơn thành “Đã phê duyệt thuê xe”, UI vẫn ở tab “Điều phối và phê duyệt”, chuyển đơn cho HCTH
10b. HCTH nhập thông tin xe dịch vụ, bấm “Hoàn thành” -> đơn chuyển sang trạng thái “Thuê xe dịch vụ”  -> kết thúc chuyến


Luồng ngoại lệ:
4b-E1: các bước 1b, 2b,3b Người đặt bấm “Hủy chuyến” → đơn chuyển sang trạng thái “Đã hủy”
4b-E2: ở bước 8b Người phê duyệt bấm “Từ chối” - > đơn chuyển sang trạng thái “Từ chối duyệt thuê xe” và chuyển về cho người đặt. Người đặt chọn 1 trong 2: 
Hủy chuyến: kết thúc đơn, đơn sang trạng thái “Đã hủy”
Gửi lại: Đơn chuyển về trạng thái “Chưa phân xe” và nhảy sang tab “Điều phối và phê duyệt”
4b-E3: 
- Bước 1: ở bước 10b: HCTH bấm “Thu hồi” -> đơn chuyển về trạng thái “Chờ phân xe”, chuyển sang tab UI “Điều phối và phê duyệt” và đợi HCTH xác nhận lại (Cho HCTH tự điều phối)
- Bước 2: HCTH chọn 1 trong 2 hình thức “Đi xe công ty” hoặc “Bộ phận tự túc phương tiện”, quay lại bước 4
