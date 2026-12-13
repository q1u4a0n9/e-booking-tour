# Phân tích hệ thống – E-Booking Tour

> **Bản chụp ngày 12/12/2026** (bản sửa số 286) xuất từ Claude Docs để nộp kèm mã nguồn. Bản gốc, luôn mới nhất: https://claude.ai/code/artifact/2cee697e-ad70-4025-8e7e-0a7a527fc0e7 . Khi hai bản khác nhau thì theo bản gốc. Ảnh sơ đồ chép từ thư mục `UML/` của báo cáo vào `docs/uml/`.

Bản phân tích này làm lại phần 3 (Use Case, Activity, Sequence) từ các câu trả lời trong Doc, thay cho bản cũ viết ngược từ code. Hình vẽ bằng PlantUML; file nguồn .puml và ảnh .png nằm trong thư mục UML cạnh báo cáo.

## A. Đặt vấn đề và định hướng giải pháp

### A.1. Phát biểu bài toán

Nhiều công ty lữ hành vừa và nhỏ vẫn nhận đặt tour qua điện thoại, Zalo hoặc form "gửi yêu cầu". Nhân viên phải gọi lại từng khách, tự kiểm tra còn chỗ hay không và ghi sổ thủ công. Khi hai khách cùng hỏi chỗ cuối của một ngày khởi hành, rất dễ nhận trùng; còn khách thì không biết ngay mình đã có chỗ chưa.

E-Booking Tour giải quyết bằng một website riêng của công ty: khách chọn lịch khởi hành, hệ thống giữ chỗ ngay trong 15 phút hoặc 24 giờ và không bao giờ bán quá số chỗ; khách trả cọc hoặc trả đủ qua VNPay, ZaloPay hay chuyển khoản. Nhân viên vẫn gọi xác nhận như cách làm quen thuộc, nhưng làm trên dữ liệu đã có sẵn thay vì sổ tay.

### A.2. Mục tiêu chính

- Khách tự tìm tour, chọn ngày đi, đặt và thanh toán trên website, không cần tài khoản.
- Mỗi tour có nhiều lịch khởi hành, mỗi lịch có giá và số chỗ riêng.
- Không bán quá số chỗ, kể cả khi nhiều khách đặt cùng lúc.
- Nhân viên xác nhận đơn, lập danh sách đoàn, xử lý hủy và hoàn tiền trên cùng một hệ thống.
- Phân quyền rõ cho 5 vai trò: điều hành, bán hàng, kế toán, quản trị, giám đốc (chỉ xem).
- Triển khai bằng Docker lên Render, có CI/CD từ GitHub.

### A.3. Chức năng chính (tóm tắt)

- **Tìm và xem tour:** lọc theo danh mục, điểm khởi hành, điểm đến, ngày đi, giá; xem lịch trình và các lịch khởi hành theo tháng.
- **Giỏ hàng và đặt tour:** giỏ chứa nhiều lịch khởi hành, hoặc bấm "Đặt ngay" để đặt một lịch không qua giỏ; đặt bằng thông tin liên hệ, giữ chỗ có thời hạn.
- **Thanh toán:** VNPay, ZaloPay, chuyển khoản, tiền mặt; trả đủ hoặc cọc 70%.
- **Sau khi đặt:** email xác nhận, tra cứu đơn bằng mã đơn và SĐT, hủy hoặc gửi yêu cầu hủy.
- **Quản trị tour:** danh mục, tour, lịch khởi hành, thùng rác.
- **Xử lý đơn và tiền:** xác nhận đơn, nhập hành khách, danh sách đoàn, ghi nhận thanh toán, hoàn tiền, thống kê doanh thu.
- **Hệ thống:** tài khoản nhân viên, nhóm quyền, thông tin website.

Tác nhân được mô tả ở mục 2, danh sách Use Case đầy đủ ở mục 3.

### A.4. Ràng buộc và giới hạn

- Chỉ phục vụ một công ty lữ hành và tour ghép đoàn có lịch cố định; tour theo yêu cầu chỉ nhận liên hệ.
- Không làm app di động, AI gợi ý tour, bán vé máy bay hoặc phòng khách sạn lẻ, chat trực tuyến.
- Thanh toán online chạy ở môi trường thử nghiệm (sandbox) của VNPay và ZaloPay; chưa tích hợp MoMo.
- Chưa có tài khoản khách hàng, mã giảm giá, đánh giá tour, phụ thu phòng đơn; khách không tự đổi ngày đi online.
- Hoàn tiền làm thủ công ngoài hệ thống, hệ thống chỉ ghi nhận. Giữ chỗ với nhà cung cấp (khối ghế máy bay, phòng khách sạn, xe) và xuất vé cũng làm ngoài hệ thống; hệ thống quản lý số chỗ đã giữ, tiền và danh sách hành khách để gửi cho nhà cung cấp. Hệ thống không kết nối ngân hàng: kế toán ghi nhận chuyển khoản theo sao kê; tự khớp tiền chuyển khoản để ở hướng phát triển.
- Quy mô mục tiêu khi kiểm thử: khoảng 20 người dùng cùng lúc.

## B. Khảo sát hệ thống

### B.1. Mục đích và phương pháp

Khảo sát trả lời ba câu hỏi: (1) các website bán tour hiện nay cho khách đặt tour theo những cách nào; (2) lúc đặt tour họ hỏi khách những thông tin gì; (3) đề tài cần làm gì khác để phù hợp với một công ty lữ hành vừa và nhỏ.

Phương pháp: ngày 15/10/2026, nhóm đi thử luồng đặt tour trên 3 website đến bước nhập thông tin (không gửi đơn thật), chụp lại màn hình và ghi các trường được hỏi. Các hệ thống được xếp theo mô hình bán hàng thay vì từng thương hiệu. Booking.com không đưa vào bảng vì chủ yếu bán chỗ ở, không bán tour ghép đoàn.

### B.2. Các nhóm hệ thống được khảo sát

#### Nhóm A – Công ty lữ hành lớn có hệ thống đặt tour trực tuyến đầy đủ (đại diện: Vietravel)

Mỗi tour có danh sách lịch khởi hành xếp theo tháng; mỗi lịch có mã riêng và giá riêng (Hình B.1). Trang đặt tour hỏi đầy đủ thông tin liên hệ, số khách theo 4 độ tuổi, thông tin từng hành khách, phòng đơn và mã giảm giá (Hình B.2).

- Ưu điểm: luồng đặt đầy đủ nhất; có mục "Tra cứu booking", tài khoản khách hàng và chương trình khách hàng thân thiết; lọc tour theo điểm khởi hành, điểm đến, ngày đi.
- Nhược điểm: form dài vì phải nhập thông tin từng hành khách ngay khi đặt; đây là hệ thống của một doanh nghiệp lớn, không phải mô hình một công ty nhỏ có thể tự xây tương đương.

**Hình B.1. Vietravel – một tour có nhiều lịch khởi hành, mỗi lịch có mã và giá riêng**

![Vietravel lịch khởi hành](uml/khao-sat/KS-vietravel-lich.png)

**Hình B.2. Vietravel – trang đặt tour**

![Vietravel trang đặt tour](uml/khao-sat/KS-vietravel-form.png)

#### Nhóm B – Công ty lữ hành vừa và nhỏ, đặt giữ chỗ trước – thanh toán sau (đại diện: PYS Travel; Viettourist trong bản khảo sát trước)

Khách chọn ngày khởi hành, số người lớn, trẻ em (2–12 tuổi), em bé (0–2 tuổi), nhập tên và số điện thoại rồi bấm "Đăng ký tour"; trang ghi rõ "Đặt giữ chỗ trước, thanh toán sau" (Hình B.3). Viettourist cũng thiên về nút đăng ký tư vấn, gọi điện và Zalo.

- Ưu điểm: form ngắn, khách đặt trong vài giây; hiển thị điểm đánh giá và số lượt đã đặt để tạo tin tưởng.
- Nhược điểm: đơn chỉ là một yêu cầu, nhân viên phải gọi lại để chốt chỗ và thu tiền; email không bắt buộc nên khó gửi xác nhận; trên trang chủ không thấy đăng nhập hay tra cứu đơn.

**Hình B.3. PYS Travel – form đăng ký tour**

![PYS Travel form đăng ký tour](uml/khao-sat/KS-pys-form.png)

#### Nhóm C – Đại lý du lịch trực tuyến bán tour của nhiều nhà cung cấp (đại diện: iVIVU)

Khách lọc tour theo điểm khởi hành và tháng khởi hành, chọn ngày đi rồi nhập họ tên, số điện thoại; email và yêu cầu thêm là tùy chọn. Đơn được gửi dưới dạng "Gửi yêu cầu" với tình trạng "Cần xác nhận" (Hình B.4).

- Ưu điểm: nhiều tour ở một chỗ, bộ lọc theo tháng tiện; có tài khoản khách hàng và ứng dụng di động.
- Nhược điểm: khách chưa có chỗ ngay, phải chờ nhân viên kiểm tra chỗ và gọi lại; công ty lữ hành bán qua kênh này phụ thuộc vào đại lý để tiếp cận khách.

**Hình B.4. iVIVU – form gửi yêu cầu đặt tour**

![iVIVU form gửi yêu cầu](uml/khao-sat/KS-ivivu-form.png)

### B.3. Bảng so sánh theo tiêu chí

✔ = có, ✘ = không có hoặc không thấy trong luồng đặt, – = chưa kiểm chứng được trong phạm vi khảo sát.

| Tiêu chí | Vietravel | PYS Travel | iVIVU | E-Booking Tour (đề tài) |
| --- | --- | --- | --- | --- |
| Lọc tour theo điểm khởi hành và thời gian đi | ✔ | – | ✔ | ✔ |
| Một tour có nhiều ngày khởi hành | ✔ | ✔ | ✔ | ✔ |
| Giá riêng cho từng ngày khởi hành | ✔ | – | – | ✔ |
| Giá theo độ tuổi | ✔ (4 mức) | ✔ (3 mức) | ✔ | ✔ (3 mức) |
| Email bắt buộc để gửi xác nhận | ✔ | ✘ | ✘ | ✔ |
| Đồng ý điều khoản khi đặt | ✔ | ✘ | ✘ | ✔ |
| Giữ chỗ tự động có thời hạn, không chờ nhân viên | – | ✘ | ✘ | ✔ |
| Nhập thông tin từng hành khách ngay khi đặt | ✔ | ✘ | ✘ | ✘ (nhân viên nhập sau khi gọi xác nhận) |
| Tra cứu đơn trên website | ✔ | ✘ | ✘ | ✔ (mã đơn + SĐT) |
| Khách tự hủy hoặc gửi yêu cầu hủy online | – | ✘ | – | ✔ |
| Tài khoản khách hàng | ✔ | ✘ | ✔ | ✘ (giai đoạn sau) |
| Mã giảm giá khi đặt | ✔ | ✘ | ✘ | ✘ (hướng phát triển) |
| Phụ thu phòng đơn | ✔ | ✘ | ✘ | ✘ (ghi vào yêu cầu thêm) |
| Hiển thị đánh giá, số lượt đặt | – | ✔ | ✔ | ✘ |

### B.4. Khoảng trống và vấn đề còn tồn tại

- **Khách chưa có chỗ ngay:** ở nhóm B và C, bấm đặt chỉ tạo một yêu cầu; chỗ chưa được trừ nên hai khách có thể cùng "đặt" chỗ cuối, nhân viên phải xử lý trùng bằng tay.
- **Nhân viên làm thủ công:** mọi đơn đều cần gọi lại để chốt chỗ và thu tiền; không có số liệu chỗ còn trống chính xác theo từng ngày.
- **Khách không tự theo dõi được đơn:** nhóm B và C không có tra cứu đơn, email lại tùy chọn, nên khách không có bằng chứng đã đặt.
- **Hệ thống đầy đủ thì quá lớn:** nhóm A giải quyết được các vấn đề trên, nhưng là hệ thống của doanh nghiệp lớn; một công ty nhỏ cần phiên bản gọn hơn, giữ được bước gọi xác nhận quen thuộc.

### B.5. Điểm cải tiến của đề tài

| Khoảng trống | Cách E-Booking Tour giải quyết | Quy tắc, Use Case |
| --- | --- | --- |
| Khách chưa có chỗ ngay, dễ trùng chỗ | Trừ chỗ ngay khi đặt bằng một thao tác "chỉ trừ nếu còn đủ", giữ 15 phút hoặc 24 giờ, quá hạn tự trả chỗ | R13, R14; UC04, UC09 |
| Nhân viên phải chốt chỗ và thu tiền bằng tay | Khách trả cọc hoặc trả đủ online; nhân viên chỉ còn gọi xác nhận và nhập danh sách hành khách | R15; UC05, UC17 |
| Không có số chỗ chính xác theo ngày | Mỗi lịch khởi hành có giá và số chỗ riêng theo 3 loại khách | R04, R06; UC15.1 |
| Khách không tự theo dõi được đơn | Email bắt buộc, email xác nhận có mã đơn; tra cứu và hủy bằng mã đơn + SĐT, không cần tài khoản | R19; UC06, UC07, UC10 |
| Hệ thống đầy đủ thì quá lớn | Chỉ làm phần lõi của một công ty: 5 vai trò nhân viên có phân quyền, triển khai bằng Docker lên cloud | R03; UC25 |

### B.6. Kết luận khảo sát

Các website bán tour hiện nay chia làm hai cực: công ty lớn có luồng đặt đầy đủ nhưng phức tạp, còn công ty nhỏ và đại lý chỉ nhận yêu cầu rồi gọi lại. E-Booking Tour đứng giữa: form đặt ngắn như nhóm B, nhưng chỗ được giữ và tiền được thu tự động như nhóm A. Các tính năng nhóm A có mà đề tài chưa làm (tài khoản khách hàng, mã giảm giá, phòng đơn, đánh giá) được để ở hướng phát triển.

## 1. Quy tắc nghiệp vụ đã chốt

20 quy tắc dưới đây là cơ sở cho mọi Use Case và sơ đồ phía sau; cột Nguồn ghi mã câu trong bộ câu hỏi để truy ngược khi thầy hỏi.

| Mã | Chủ đề | Quy tắc | Nguồn |
| --- | --- | --- | --- |
| R01 | Phạm vi | Một công ty lữ hành tự bán tour trọn gói ghép đoàn (trong nước, nước ngoài) qua website. Không làm app, AI gợi ý tour, vé máy bay/khách sạn lẻ, chat trực tuyến. | A1–A6 |
| R02 | Khách hàng | Khách đặt tour không cần đăng nhập; tài khoản khách hàng để giai đoạn sau. | B1, I2 |
| R03 | Nhân viên | Năm vai trò: điều hành, bán hàng, kế toán, quản trị hệ thống và giám đốc (chỉ xem tổng quan, doanh thu và đơn hàng; chốt 26/11/2026). Chỉ quản trị được tạo tài khoản và phân quyền. | B3, B4 |
| R04 | Tour và lịch khởi hành | Một tour có nhiều lịch khởi hành. Mỗi lịch có mã riêng, ngày đi, ngày về, giá gốc và giá bán theo 3 loại khách, tổng số chỗ (bằng số chỗ công ty đã giữ trước với hãng bay, khách sạn, nhà xe), phương tiện chiều đi và về (loại xe hoặc số hiệu chuyến bay, giờ đi, giờ đến), điểm và giờ tập trung, ghi chú riêng và trạng thái (Mở bán, Hết chỗ, Đã chốt đoàn, Đã hủy). Khách chọn lịch khởi hành và điểm khởi hành khi đặt; thường tour chỉ có một điểm, một số tour đón khách dọc đường thì có thêm điểm đón. | C1, C3, C7 (đổi ngày 15/10 theo ảnh tham khảo) |
| R05 | Thông tin tour | Tên, danh mục, ảnh, điểm khởi hành, điểm đến, thời gian (số ngày/đêm), phương tiện, thông tin tour, lịch trình từng ngày. Giá và số chỗ nằm ở lịch khởi hành. | C2, D3, D5 |
| R06 | Loại khách | Người lớn từ 12 tuổi, trẻ em 2–11 tuổi, em bé dưới 2 tuổi; mỗi loại có giá riêng trên từng lịch khởi hành. Số chỗ tính chung cho người lớn và trẻ em; em bé không chiếm chỗ. | D1, D2, C4 (đổi 16/10 theo Vietravel) |
| R07 | Hạn đặt | Mỗi lịch nhận đặt đến trước ngày đi 3 ngày (trong nước) hoặc 15 ngày (nước ngoài). Lịch chưa đủ 10 khách trước ngày đi 7 ngày thì công ty hủy lịch đó. | C5, C6 |
| R08 | Xóa và ngừng bán | Tour đã có đơn không được xóa vĩnh viễn, chỉ chuyển "Dừng hoạt động"; lịch khởi hành đã có đơn chỉ được chốt đoàn hoặc hủy (UC19). Lịch hết chỗ vẫn hiển thị với nhãn "Hết chỗ". | C8, J5 |
| R09 | Giá trên đơn | Đơn lưu giá của lịch khởi hành tại thời điểm đặt; giá đổi sau đó không ảnh hưởng đơn cũ. | D6 |
| R10 | Giỏ hàng | Giỏ chứa nhiều lịch khởi hành, có thể thuộc các tour khác nhau; mỗi dòng chọn điểm khởi hành và số khách từng loại. Một đơn có thể gồm nhiều dòng. Khách cũng có thể bấm "Đặt ngay" ở một lịch khởi hành để đặt riêng lịch đó mà không qua giỏ; khi đó số khách được chọn ở trang đặt tour. | E1 |
| R11 | Số khách | Mỗi dòng trong đơn có ít nhất 1 người lớn; tối đa 10 khách mỗi đơn. | E2, E3 |
| R12 | Thông tin khi đặt | Bắt buộc nhập người liên hệ (họ tên, SĐT, email bắt buộc; địa chỉ, yêu cầu thêm tùy chọn) và đồng ý điều khoản. Danh sách hành khách (họ tên, giới tính, ngày sinh, CCCD; hộ chiếu với tour nước ngoài) khách có thể nhập ngay khi đặt, hoặc tích ô "Nhân viên liên hệ lấy thông tin" để nhân viên bán hàng thu sau khi gọi xác nhận. Phòng đơn ghi vào "Yêu cầu thêm". Khách không dùng email (thường khi đặt qua điện thoại) thì ghi email của người nhà (chốt 26/11/2026). | E4, E5, bảng trường |
| R13 | Giữ chỗ | Trừ chỗ trên lịch khởi hành ngay khi tạo đơn, bằng một thao tác "chỉ trừ nếu còn đủ chỗ". Giữ 15 phút (thanh toán online) hoặc 24 giờ (chuyển khoản, tiền mặt); hết hạn mà chưa thanh toán thì đơn "Hết hạn" và trả chỗ. | F1–F3 |
| R14 | Đặt đồng thời | Hai khách tranh chỗ cuối của cùng một lịch khởi hành thì ai được hệ thống ghi nhận trước giữ được chỗ; người sau nhận "Hết chỗ" và được gợi ý lịch khác của cùng tour. Một dòng trong đơn thiếu chỗ thì cả đơn bị từ chối, không đặt một phần. | F4, F5 |
| R15 | Thanh toán | VNPay, ZaloPay (sandbox), chuyển khoản, tiền mặt tại văn phòng. Khách chọn trả đủ hoặc cọc 70% (chốt 26/11/2026, trước đó 30%); phần còn lại 30% trả trước ngày đi 10 ngày, để tiền được thu đủ trước khi chốt đoàn ở ngày đi −7 (chốt 26/11/2026, trước đó hạn là ngày đi −7); lịch đi trong 10 ngày tới chỉ cho trả đủ; hệ thống email nhắc trước ngày đi 13 ngày, kèm số tài khoản, nội dung chuyển khoản (mã đơn) và mã VietQR; quá hạn thì nhân viên bán hàng nhắc một lần và cho trả đến hết ngày đi −9, vẫn chưa trả thì từ ngày đi −8 nhân viên hủy đơn với phí theo R17 (lúc này còn 7–14 ngày nên phí 30%, nhỏ hơn số đã cọc nên phần dư được hoàn; ví dụ đơn 17.850.000 ₫ đã cọc 12.495.000 ₫: phí 5.355.000 ₫, hoàn 7.140.000 ₫). Kế toán xác nhận các khoản chuyển khoản theo sao kê ngân hàng (ảnh chuyển khoản khách gửi chỉ khuyến khích, không bắt buộc) và các khoản tiền mặt; kế toán kiểm sao kê theo khung giờ cố định (ví dụ 9:00, 14:00, 17:00, cả thứ Bảy, Chủ nhật) và thêm một lần cuối ngày hạn chót, trước khi nhân viên bán hàng hủy đơn quá hạn. | G1–G4 |
| R16 | Thanh toán trễ | Khách trả tiền đúng lúc đơn vừa hết hạn: còn chỗ thì giữ lại cho khách, hết chỗ thì hoàn tiền. Tiền về khi đơn đã hủy, hoặc đơn hết hạn mà số đã nhận chưa đủ mức cọc: hệ thống tạo yêu cầu hoàn số đã nhận (chốt 26/11/2026). | F8 |
| R17 | Hủy và hoàn tiền | Đơn chưa thanh toán: khách tự hủy. Đơn đã thanh toán: khách gửi yêu cầu, nhân viên bán hàng duyệt. Phí hủy trước 15 ngày 10%, 7–14 ngày 30%, 3–6 ngày 50%, dưới 3 ngày 100%; kế toán hoàn phần còn lại thủ công. Hủy đơn thì trả chỗ. | H1–H3, H6 |
| R18 | Đổi lịch | Khách không tự đổi ngày hay số khách online. Đổi sang lịch khác của cùng tour: nhân viên bán hàng bấm "Đổi lịch" nếu lịch mới còn chỗ; phí 0%, giữ mã đơn và số đã trả, tiền tính lại theo giá lịch mới (thiếu thì khách trả thêm, dư thì hoàn). Thêm khách: tạo thêm đơn hộ. Bớt khách mà vẫn đi ngày cũ: hủy đơn cũ, tạo đơn mới cho số người còn lại, phí R17 chỉ tính trên phần tiền của người bớt, số đã trả còn lại chuyển sang đơn mới (UC29, chốt 26/11/2026). Công ty hủy một lịch khởi hành thì hoàn 100%, hoặc đổi lịch cho khách muốn đi ngày khác. | H4, H5 |
| R19 | Sau khi đặt | Email xác nhận có mã đơn; tra cứu đơn bằng mã đơn + SĐT; email nhắc lịch trước ngày đi 2 ngày, ghi giờ tập trung, điểm đón, phương tiện chiều đi; đơn đã cọc nhận email nhắc trả phần còn lại trước ngày đi 13 ngày. Email nhắc này và trang tra cứu đơn hiện ngân hàng, số tài khoản, chủ tài khoản và nội dung chuyển khoản là mã đơn, kèm mã VietQR có sẵn số tiền và nội dung (cho đơn chuyển khoản đang chờ thanh toán và mọi đơn đã cọc). Nhân viên bán hàng nhắn Zalo công ty bằng 5 tin mẫu hệ thống soạn sẵn từ dữ liệu đơn: gửi số tài khoản, đã nhận tiền, xác nhận đơn, nhắc trả, nhắc lịch; đơn mới cọc thì tin ghi thêm số còn lại, hạn và cách trả (chốt 27/11/2026). | I1–I3 |
| R20 | Quản trị dữ liệu | Doanh thu chỉ tính tiền đã thu. Đơn không bao giờ bị xóa, chỉ hủy. Lưu người tạo, sửa, xóa và lịch sử đổi trạng thái đơn. | J4–J6 |

Hai giả định tôi thêm vào vì bộ câu hỏi chưa nói tới:

- Khách đã cọc mà quá hạn trả phần còn lại: nhân viên nhắc một lần; vẫn không trả thì coi như khách hủy và tính phí theo R17. Ngày 25/11/2026 đã chốt thành mốc cụ thể trong R15; ngày 26/11/2026 dời mốc lên để thu đủ trước khi chốt đoàn.
- Mọi đơn đều được nhân viên bán hàng gọi xác nhận (theo E4), kể cả đơn đã thanh toán online. Đơn chuyển khoản, tiền mặt được gọi ngay sau khi đặt, lúc khách chưa trả tiền, để xác nhận, hỏi khách chắc chắn đi và nhắc chuyển khoản; đơn trả online được gọi sau khi đã trả (chốt 26/11/2026).

Vòng đời của một đơn gồm hai trạng thái chạy song song:

- **Trạng thái đơn:** Chờ thanh toán → Chờ xác nhận → Đã xác nhận → Hoàn thành; nhánh phụ: Hết hạn, Đã hủy. Bộ hẹn giờ chạy hằng ngày (cùng job email nhắc) tự chuyển đơn "Đã xác nhận" sang "Hoàn thành" khi ngày về của mọi lịch khởi hành trong đơn đã qua (UC28); đơn ở trạng thái khác, ví dụ còn "Chờ xác nhận", được để nguyên cho nhân viên xử lý.
- **Trạng thái thanh toán:** Chưa thanh toán → Đã cọc → Đã thanh toán; nhánh phụ: Đã hoàn tiền.

## 2. Tác nhân và vai trò

Hệ thống có 10 tác nhân. Năm vai trò nhân viên cùng kế thừa tác nhân tổng quát "Nhân viên", nên các chức năng chung (đăng nhập, hồ sơ) chỉ vẽ một lần.

| Tác nhân | Loại | Vai trò và mục tiêu |
| --- | --- | --- |
| Khách hàng | Người dùng, không cần tài khoản | Tìm và xem tour, quản lý giỏ hàng, đặt tour, thanh toán, tra cứu và hủy đơn, đăng ký nhận tin. |
| Nhân viên | Tác nhân tổng quát | Đăng nhập, quên mật khẩu, cập nhật hồ sơ. Quyền cụ thể do nhóm quyền quyết định. |
| Nhân viên điều hành | Kế thừa Nhân viên | Quản lý danh mục, tour và lịch khởi hành: lịch trình, ngày đi, giá, số chỗ, ngừng bán; chốt đoàn và xuất danh sách đoàn để đặt xe, khách sạn, bảo hiểm (UC20). |
| Nhân viên bán hàng | Kế thừa Nhân viên | Xử lý đơn: gọi xác nhận và nhắn Zalo khách bằng tin mẫu hệ thống soạn sẵn, nhập danh sách hành khách, tạo đơn hộ khách, nhắc khách trả phần còn lại, duyệt hủy đơn, đổi lịch hoặc bớt khách, xuất danh sách đoàn. |
| Kế toán | Kế thừa Nhân viên | Xác nhận tiền chuyển khoản/tiền mặt, hoàn tiền, xem thống kê doanh thu. |
| Quản trị hệ thống | Kế thừa Nhân viên | Tạo tài khoản nhân viên, quản lý nhóm quyền, cấu hình thông tin website, xem danh sách đăng ký nhận tin. |
| Giám đốc | Kế thừa Nhân viên | Chỉ xem: tổng quan, thống kê doanh thu và đơn hàng (UC16, UC23; quyền dashboard-view, order-view). Duyệt lệnh chuyển tiền hoàn do kế toán lập trên internet banking, ngoài hệ thống (UC22). Thêm ngày 26/11/2026. |
| Cổng thanh toán (VNPay, ZaloPay) | Hệ thống bên ngoài | Xử lý giao dịch của khách và báo kết quả về hệ thống kèm chữ ký xác thực. |
| Hệ thống email | Hệ thống bên ngoài | Gửi email xác nhận đơn, mã OTP, email nhắc lịch, nhắc trả phần còn lại và thông báo hủy. |
| Bộ hẹn giờ | Tác nhân thời gian | Định kỳ kích hoạt việc hủy đơn quá hạn giữ chỗ, gửi email nhắc lịch, email nhắc trả phần còn lại và tự chuyển đơn đã qua ngày về sang "Hoàn thành" (UC28). |

## 3. Danh sách Use Case

Hệ thống có 30 Use Case: 15 bắt buộc, 12 nên có, 3 có thể có. Cả 30 Use Case được đặc tả đầy đủ ở mục 5, xếp theo mã (cột Đặc tả).

| Mã | Tên Use Case | Tác nhân chính | Ưu tiên | Đặc tả |
| --- | --- | --- | --- | --- |
| UC01 | Tìm kiếm và lọc tour (danh mục, điểm khởi hành, điểm đến, ngày đi, giá, số khách) | Khách hàng | Bắt buộc | 5.1 |
| UC02 | Xem chi tiết tour và các lịch khởi hành | Khách hàng | Bắt buộc | 5.2 |
| UC03 | Quản lý giỏ hàng | Khách hàng | Bắt buộc | 5.3 |
| UC04 | Đặt tour | Khách hàng | Bắt buộc | 5.4 |
| UC05 | Thanh toán trực tuyến (cọc, trả đủ, trả phần còn lại) | Khách hàng, Cổng thanh toán | Bắt buộc | 5.5 |
| UC06 | Tra cứu đơn đặt tour | Khách hàng | Nên có | 5.6 |
| UC07 | Hủy đơn hoặc gửi yêu cầu hủy | Khách hàng | Nên có | 5.7 |
| UC08 | Đăng ký nhận tin | Khách hàng | Có thể có | 5.8 |
| UC09 | Hủy đơn quá hạn giữ chỗ | Bộ hẹn giờ | Bắt buộc | 5.9 |
| UC10 | Gửi email thông báo | Hệ thống email | Bắt buộc | 5.10 |
| UC11 | Đăng nhập, đăng xuất | Nhân viên | Bắt buộc | 5.11 |
| UC12 | Quên mật khẩu bằng mã OTP | Nhân viên | Nên có | 5.12 |
| UC13 | Cập nhật hồ sơ, đổi mật khẩu | Nhân viên | Nên có | 5.13 |
| UC14 | Quản lý danh mục tour | Nhân viên điều hành | Bắt buộc | 5.14 |
| UC15 | Quản lý tour (thêm, sửa, ngừng bán, thùng rác) | Nhân viên điều hành | Bắt buộc | 5.15 |
| UC15.1 | Quản lý lịch khởi hành của tour | Nhân viên điều hành | Bắt buộc | 5.15.1 |
| UC16 | Xem và lọc đơn hàng (gồm danh sách đơn đã cọc cần thu phần còn lại) | Nhân viên bán hàng, Giám đốc | Bắt buộc | 5.16 |
| UC17 | Xác nhận đơn và cập nhật hành khách | Nhân viên bán hàng | Bắt buộc | 5.17 |
| UC18 | Tạo đơn hộ khách | Nhân viên bán hàng | Nên có | 5.18 |
| UC19 | Duyệt hủy đơn | Nhân viên bán hàng | Nên có | 5.19 |
| UC20 | Xuất danh sách đoàn theo lịch khởi hành | Nhân viên điều hành, Nhân viên bán hàng | Nên có | 5.20 |
| UC21 | Xác nhận thanh toán chuyển khoản, tiền mặt | Kế toán | Nên có | 5.21 |
| UC22 | Hoàn tiền | Kế toán | Nên có | 5.22 |
| UC23 | Thống kê doanh thu | Kế toán, Giám đốc | Nên có | 5.23 |
| UC24 | Quản lý tài khoản nhân viên | Quản trị hệ thống | Bắt buộc | 5.24 |
| UC25 | Quản lý nhóm quyền | Quản trị hệ thống | Bắt buộc | 5.25 |
| UC26 | Cấu hình thông tin website | Quản trị hệ thống | Có thể có | 5.26 |
| UC27 | Xem danh sách đăng ký nhận tin | Quản trị hệ thống | Có thể có | 5.27 |
| UC28 | Tự chuyển đơn đã qua ngày về sang "Hoàn thành" | Bộ hẹn giờ | Nên có | 5.28 |
| UC29 | Đổi lịch hoặc bớt khách của đơn | Nhân viên bán hàng | Nên có | 5.29 |

Tài khoản khách hàng, mã giảm giá, đánh giá tour, tour yêu thích, ví MoMo, tin Zalo gửi tự động (ZNS, cần Official Account doanh nghiệp và mẫu tin được Zalo duyệt) và tự khớp tiền chuyển khoản để ở hướng phát triển; hiện nhân viên bán hàng sao chép tin Zalo mẫu do hệ thống soạn, chưa vẽ vào sơ đồ.

## 4. Sơ đồ Use Case

Một sơ đồ tổng quát và ba sơ đồ phân rã. File nguồn nằm ở `UML/usecase/*.puml`, sửa xong chạy lại PlantUML trong VS Code (Alt+D) để xuất ảnh mới.

**Hình 4.1. Sơ đồ Use Case tổng quát**

![Sơ đồ Use Case tổng quát](uml/usecase/UC-00-tong-quat.png)

Năm vai trò nhân viên (điều hành, bán hàng, kế toán, quản trị, giám đốc) kế thừa tác nhân "Nhân viên" (mũi tên tam giác rỗng), nên đều dùng được chức năng đăng nhập và quản lý hồ sơ.

**Hình 4.2. Phân hệ Khách hàng**

![Use Case phân hệ Khách hàng](uml/usecase/UC-01-khach-hang.png)

Thanh toán trực tuyến (UC05) mở rộng hai Use Case: khi đặt tour và chọn VNPay/ZaloPay, hoặc khi tra cứu đơn để trả phần còn lại sau khi cọc. Hủy đơn (UC07) thực hiện từ trang tra cứu đơn. Đặt tour (UC04) cũng mở rộng Xem chi tiết tour (UC02) qua nút "Đặt ngay": khách đặt thẳng một lịch khởi hành mà không qua giỏ.

**Hình 4.3. Quản lý tour và đơn hàng**

![Use Case quản lý tour và đơn hàng](uml/usecase/UC-02-tour-don-hang.png)

Nhân viên điều hành quản lý tour (UC15) và các lịch khởi hành của từng tour (UC15.1), chốt đoàn xong tự xuất danh sách đoàn (UC20); bán hàng cũng xuất được. Xác nhận đơn (UC17), duyệt hủy (UC19) và đổi lịch hoặc bớt khách (UC29) được thực hiện từ danh sách đơn hàng. Bộ hẹn giờ tự kích hoạt UC09 để trả chỗ của đơn quá hạn và UC28 để chuyển đơn đã đi về sang "Hoàn thành". Giám đốc chỉ xem đơn (UC16) và thống kê doanh thu (UC23).

**Hình 4.4. Tài khoản và hệ thống**

![Use Case tài khoản và hệ thống](uml/usecase/UC-03-he-thong.png)

## 5. Đặc tả Use Case

Mỗi Use Case được đặc tả theo mẫu của nhóm tham khảo, thêm dòng Quy tắc nghiệp vụ trỏ về mục 1. Luồng ngoại lệ đánh số theo bước phát sinh (4a là ngoại lệ của bước 4). Các mục xếp theo mã Use Case và số mục trùng số UC (5.4 là UC04, 5.15.1 là UC15.1); màn hình và API dẫn chiếu theo bản xem trước giao diện và mục 4.1, 4.2 bản Thiết kế.

### 5.1. UC01 – Tìm kiếm và lọc tour

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC01 |
| Tên use case | Tìm kiếm và lọc tour |
| Tác nhân | Khách hàng |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là khách hàng, tôi muốn tìm tour theo danh mục, điểm khởi hành, điểm đến, ngày đi, khoảng giá và số khách, để thấy ngay các tour còn lịch phù hợp. |
| Sự kiện kích hoạt | Khách nhập ô tìm kiếm ở trang chủ, bấm một danh mục trên menu, hoặc mở trang Danh sách tour. |
| Điều kiện tiên quyết | Không cần đăng nhập. |
| Luồng sự kiện chính | 1. Khách chọn hoặc nhập tiêu chí: danh mục, điểm khởi hành, điểm đến, ngày đi từ, số khách, khoảng giá. 2. Hệ thống (GET /search hoặc GET /category/{slug}) lấy các tour "Hoạt động", chưa bị xóa, thuộc danh mục đã chọn và các danh mục con của nó, có điểm đến hoặc tên chứa từ khách nhập. Khách gõ không dấu (ví dụ "da nang") thì hệ thống tìm thêm theo tên không dấu, khớp từ đầu mỗi tiếng. 3. Với từng tour, hệ thống chỉ xét các lịch khởi hành đang mở bán, còn hạn nhận đặt, đi từ ngày đã chọn, áp dụng điểm khởi hành đã chọn, còn đủ chỗ cho số khách và có giá người lớn trong khoảng giá. 4. Hệ thống hiển thị thẻ tour: ảnh, tên, thời gian, ngày khởi hành gần nhất, giá thấp nhất (kèm giá gốc nếu đang giảm), số chỗ còn; 6 tour một trang. 5. Khách sắp xếp theo ngày đi gần nhất, giá tăng dần hoặc giá giảm dần, chuyển trang, rồi bấm một thẻ để sang UC02. |
| Luồng ngoại lệ | 2a. Không có tour khớp: hiển thị "Không tìm thấy tour phù hợp" và nút xóa bộ lọc. 3a. Khách có lọc ngày đi, số khách, giá hoặc điểm khởi hành mà tour không còn lịch nào thỏa: loại tour đó khỏi kết quả (ví dụ lọc 4 khách thì lịch chỉ còn 3 chỗ không được tính). 3b. Khách không lọc ngày đi, số khách, giá, điểm khởi hành: tour chưa có lịch nào còn nhận đặt vẫn hiện với nhãn "Chưa có lịch", xếp cuối danh sách. |
| Kết quả sau xử lý | Khách thấy danh sách tour còn lịch phù hợp; dữ liệu không thay đổi. |
| Quy tắc nghiệp vụ | R04–R07, R11 |

### 5.2. UC02 – Xem chi tiết tour và các lịch khởi hành

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC02 |
| Tên use case | Xem chi tiết tour và các lịch khởi hành |
| Tác nhân | Khách hàng |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là khách hàng, tôi muốn xem lịch trình, giá và các ngày khởi hành của một tour, để chọn được ngày đi phù hợp trước khi đặt. |
| Sự kiện kích hoạt | Khách bấm một thẻ tour ở trang chủ, trang danh sách hoặc kết quả tìm kiếm (UC01). |
| Điều kiện tiên quyết | Tour đang "Hoạt động" và chưa bị xóa. |
| Luồng sự kiện chính | 1. Hệ thống (GET /tour/detail/{slug}) hiển thị ảnh, tên, mã tour, thời gian, phương tiện, điểm khởi hành, điểm đến, thông tin tour, lịch trình từng ngày; cuối trang có khối "Chính sách hủy tour" ghi mức phí theo R17, lấy từ cùng bảng hệ thống dùng để tính phí. 2. Hệ thống liệt kê các lịch khởi hành từ hôm nay theo từng tháng: ngày đi, ngày về, giá người lớn, số chỗ còn và nhãn trạng thái (Còn N chỗ, Hết chỗ, Đã chốt đoàn, Hết hạn đặt); lịch công ty đã hủy không hiện. 3. Khách bấm "Chọn ngày" để cuộn tới danh sách lịch, chọn tháng rồi chọn một lịch. 4. Hệ thống mở dòng lịch đó: giá gốc và giá bán của người lớn, trẻ em, em bé; phương tiện chiều đi và về (loại xe hoặc số hiệu chuyến, giờ đi, giờ đến); ghi chú riêng; các điểm khởi hành áp dụng; hạn nhận đặt. 5. Khách chọn điểm khởi hành và số người lớn, trẻ em, em bé ngay trong dòng lịch; khung bên phải tóm tắt tạm tính. 6. Khách bấm "Thêm vào giỏ" (UC03) hoặc "Đặt ngay" (UC04, luồng 1a); "Đặt ngay" mang theo điểm khởi hành và số khách đã chọn để trang đặt tour điền sẵn. |
| Luồng ngoại lệ | 1a. Tour không tồn tại, đã ngừng bán hoặc đã xóa: hiển thị "Không tìm thấy tour" và gợi ý quay về danh sách tour. 2a. Tour chưa có lịch nào ở tương lai: hiển thị "Chưa có lịch khởi hành", khách vẫn xem được lịch trình. 4a. Lịch hết chỗ, đã chốt đoàn hoặc quá hạn nhận đặt: chỉ xem, không có nút "Thêm vào giỏ" và "Đặt ngay". 5a. Không chọn người lớn nào: báo "Mỗi tour cần ít nhất 1 người lớn". Số người lớn và trẻ em không tăng được quá số chỗ còn của lịch (em bé không chiếm chỗ). |
| Kết quả sau xử lý | Khách biết giá, chỗ còn, phương tiện của từng lịch và có thể chuyển sang đặt; dữ liệu không thay đổi. |
| Quy tắc nghiệp vụ | R04–R07, R09, R11, R17 |

### 5.3. UC03 – Quản lý giỏ hàng

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC03 |
| Tên use case | Quản lý giỏ hàng |
| Tác nhân | Khách hàng |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là khách hàng, tôi muốn lưu các tour quan tâm vào giỏ, chỉnh số khách và chọn tour để đặt, để xem lại và đặt nhiều tour một lần. |
| Sự kiện kích hoạt | Khách bấm "Thêm vào giỏ" ở trang chi tiết tour, hoặc mở trang Giỏ hàng. |
| Điều kiện tiên quyết | Tour đang hoạt động, lịch khởi hành đang mở bán và còn hạn nhận đặt. |
| Luồng sự kiện chính | 1. Khách bấm "Chọn ngày" để cuộn tới danh sách lịch theo tháng, chọn một lịch để xem phương tiện, giá từng loại khách, ghi chú, số chỗ còn; rồi chọn điểm khởi hành và số người lớn, trẻ em, em bé ở trang chi tiết tour. 2. Khách bấm "Thêm vào giỏ". 3. Hệ thống lưu lịch khởi hành vào giỏ trên trình duyệt của khách; lịch đã có trong giỏ thì cập nhật số khách. 4. Khách mở trang Giỏ hàng. 5. Hệ thống (POST /cart/detail; trình duyệt chỉ gửi mã lịch, điểm khởi hành và số khách) lấy giá bán, số chỗ còn và trạng thái mới nhất của từng lịch khởi hành, hiển thị tạm tính. 6. Khách sửa số khách, bỏ chọn hoặc xóa tour; hệ thống tính lại tạm tính. Ở bước 2, nếu chỉ muốn đặt ngay một lịch, khách bấm "Đặt ngay" thay cho "Thêm vào giỏ" và chuyển sang UC04 (luồng 1a); giỏ hàng không thay đổi. |
| Luồng ngoại lệ | 1a. Chưa chọn người lớn nào: báo "Mỗi tour cần ít nhất 1 người lớn". 5a. Lịch không còn đặt được (tour ngừng bán, lịch bị hủy, đã chốt đoàn, hết chỗ, quá hạn nhận đặt hoặc không còn tồn tại): bỏ lịch đó khỏi giỏ và báo lý do cho khách. 5b. Số người lớn và trẻ em vượt số chỗ còn: bớt trẻ em trước rồi tới người lớn, luôn giữ ít nhất 1 người lớn; em bé không chiếm chỗ nên không bị bớt vì thiếu chỗ (R06); báo số khách mới cho khách. 5c. Điểm khởi hành đã chọn không còn áp dụng cho lịch: đổi sang điểm đầu tiên của lịch và báo cho khách. |
| Kết quả sau xử lý | Giỏ chứa các lịch khởi hành hợp lệ với giá mới nhất; chưa có chỗ nào bị giữ. |
| Quy tắc nghiệp vụ | R07, R10, R11 |

### 5.4. UC04 – Đặt tour

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC04 |
| Tên use case | Đặt tour |
| Tác nhân | Khách hàng; Hệ thống email |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là khách hàng, tôi muốn đặt các lịch khởi hành đã chọn trong giỏ bằng thông tin liên hệ của mình, để được giữ chỗ trước khi thanh toán. |
| Sự kiện kích hoạt | Khách bấm "Đặt tour" ở trang Giỏ hàng, hoặc bấm "Đặt ngay" ở một lịch khởi hành trên trang chi tiết tour. |
| Điều kiện tiên quyết | Đặt từ giỏ: giỏ có ít nhất 1 lịch khởi hành được chọn, mỗi lịch có ít nhất 1 người lớn. Đặt ngay: lịch khởi hành đang mở bán và còn hạn nhận đặt. |
| Luồng sự kiện chính | 1. Khách nhập họ tên, SĐT, email, địa chỉ (tùy chọn), yêu cầu thêm (tùy chọn). Ở phần Thông tin hành khách, khách nhập họ tên, giới tính, ngày sinh từng người, hoặc tích ô "Nhân viên liên hệ lấy thông tin" để bỏ qua. 2. Khách chọn phương thức thanh toán (VNPay, ZaloPay, chuyển khoản, tiền mặt) và hình thức trả (trả đủ hoặc cọc 70%; lịch đi trong 10 ngày tới chỉ cho trả đủ). 3. Khách tích đồng ý điều khoản, chính sách hủy và bấm "Đặt tour". 4. Hệ thống kiểm tra dữ liệu nhập và tổng số khách không quá 10; nếu khách đã nhập hành khách thì số người từng loại phải khớp và ngày sinh đúng độ tuổi. 5. Với từng lịch khởi hành, hệ thống kiểm tra lịch còn mở bán, còn hạn nhận đặt và lấy giá bán hiện tại. 6. Hệ thống giữ chỗ trên tất cả lịch khởi hành trong đơn: chỉ trừ số chỗ (người lớn + trẻ em) nếu còn đủ. 7. Hệ thống tính tổng tiền và số tiền trả lần đầu (100% hoặc 70%). 8. Hệ thống tạo đơn với mã đơn mới, trạng thái "Chờ thanh toán" và hạn giữ chỗ (15 phút hoặc 24 giờ); hành khách đã nhập (nếu có) được lưu kèm đơn. 9. Hệ thống gửi email xác nhận giữ chỗ (UC10) và xóa các lịch đã đặt khỏi giỏ (nếu đặt từ giỏ). 10. Chọn VNPay/ZaloPay: chuyển sang UC05. Chọn chuyển khoản/tiền mặt: hiển thị trang đặt thành công kèm thông tin chuyển khoản, mã VietQR có sẵn số tiền và nội dung, và hạn thanh toán; nhân viên bán hàng gọi khách ngay (UC17 luồng 1a). |
| Luồng ngoại lệ | 1a. Luồng thay thế – Đặt ngay: hệ thống mở trang đặt tour chỉ với lịch khách vừa chọn; khách chọn điểm khởi hành và số người lớn, trẻ em, em bé ngay trên trang (ít nhất 1 người lớn), hiển thị tạm tính, rồi tiếp tục bước 1. Giỏ hàng không thay đổi. 4a. Thiếu hoặc sai thông tin, chưa tích đồng ý, quá 10 khách: báo lỗi tại ô nhập, chưa tạo đơn. 5a. Có lịch ngừng bán, đã hủy hoặc quá hạn nhận đặt: từ chối đơn, yêu cầu khách cập nhật lại giỏ. 6a. Một lịch khởi hành không còn đủ chỗ (ví dụ khách khác vừa đặt mất chỗ cuối): trả lại các chỗ vừa giữ của đơn này, báo "Lịch 17/10 chỉ còn N chỗ", gợi ý lịch khác của cùng tour, không tạo đơn. |
| Kết quả sau xử lý | Đơn được tạo và chỗ được giữ đến hạn; hoặc không có thay đổi nào nếu đơn bị từ chối. |
| Quy tắc nghiệp vụ | R09, R11–R15 |

### 5.5. UC05 – Thanh toán trực tuyến

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC05 |
| Tên use case | Thanh toán trực tuyến |
| Tác nhân | Khách hàng; Cổng thanh toán (VNPay, ZaloPay) |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là khách hàng, tôi muốn trả tiền cọc, trả đủ hoặc trả phần còn lại qua VNPay hoặc ZaloPay, để đơn được ghi nhận mà không phải đến văn phòng. |
| Sự kiện kích hoạt | Ngay sau UC04 khi chọn thanh toán online, hoặc khách bấm "Thanh toán" trong trang tra cứu đơn (UC06). |
| Điều kiện tiên quyết | Đơn "Chờ thanh toán" còn hạn giữ chỗ, hoặc đơn "Đã cọc" chưa quá hạn chót trả phần còn lại (hết ngày đi −9, R15). |
| Luồng sự kiện chính | 1. Hệ thống xác định số tiền cần trả: 70% hoặc 100% với lần đầu, phần còn lại với đơn đã cọc. 2. Hệ thống tạo yêu cầu thanh toán có chữ ký bảo mật và chuyển khách sang trang của cổng thanh toán. 3. Khách quét mã QR hoặc nhập thẻ trên cổng thanh toán. 4. Cổng thanh toán gửi kết quả giao dịch về hệ thống kèm chữ ký. 5. Hệ thống kiểm tra chữ ký và số tiền khớp với yêu cầu đã tạo. 6. Hệ thống lưu giao dịch, cập nhật trạng thái thanh toán ("Đã cọc" hoặc "Đã thanh toán"); với lần trả đầu, đơn chuyển sang "Chờ xác nhận" và không còn hạn giữ chỗ. 7. Hệ thống gửi email biên nhận (UC10) và hiển thị trang thanh toán thành công. |
| Luồng ngoại lệ | 3a. Khách hủy hoặc giao dịch thất bại: đơn giữ nguyên, khách có thể thanh toán lại trong hạn giữ chỗ. 5a. Chữ ký hoặc số tiền không khớp: từ chối kết quả, ghi cảnh báo, không đổi trạng thái đơn. 5b. Kết quả về khi đơn đã "Hết hạn": hệ thống thử giữ lại chỗ; còn chỗ thì tiếp tục bước 6, hết chỗ thì tạo yêu cầu hoàn tiền cho kế toán. 5c. Cổng thanh toán gửi lại cùng một kết quả nhiều lần: chỉ ghi nhận lần đầu. |
| Kết quả sau xử lý | Giao dịch được lưu; trạng thái thanh toán và trạng thái đơn được cập nhật. |
| Quy tắc nghiệp vụ | R13, R15, R16 |

### 5.6. UC06 – Tra cứu đơn đặt tour

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC06 |
| Tên use case | Tra cứu đơn đặt tour |
| Tác nhân | Khách hàng |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là khách hàng không có tài khoản, tôi muốn xem lại đơn bằng mã đơn và số điện thoại, để biết trạng thái, số tiền còn phải trả và thanh toán hoặc hủy đơn. |
| Sự kiện kích hoạt | Khách mở trang "Tra cứu đơn" hoặc bấm liên kết trong email xác nhận. |
| Điều kiện tiên quyết | Khách có mã đơn. |
| Luồng sự kiện chính | 1. Khách nhập mã đơn và số điện thoại đã dùng khi đặt. 2. Hệ thống tìm đơn khớp cả hai thông tin. 3. Hệ thống hiển thị các tour, số khách, tổng tiền, số đã trả, số còn lại, hạn thanh toán, trạng thái đơn và thanh toán. Với đơn chuyển khoản đang "Chờ thanh toán" và mọi đơn "Đã cọc" chưa quá hạn chót, hệ thống hiện thêm thông tin chuyển khoản lấy từ cài đặt website: ngân hàng, số tài khoản, chủ tài khoản, nội dung chuyển khoản là mã đơn, số tiền cần trả và mã VietQR (ví dụ nội dung OD2611250012, phần còn lại 2.760.000 ₫). 4. Khách có thể chuyển khoản theo thông tin ở bước 3 (kế toán ghi nhận ở UC21), hoặc dùng nút phù hợp trạng thái hệ thống hiển thị: "Thanh toán" (UC05), "Hủy đơn" hoặc "Gửi yêu cầu hủy" (UC07). |
| Luồng ngoại lệ | 2a. Không tìm thấy đơn: báo "Mã đơn hoặc số điện thoại không đúng", không nói rõ thông tin nào sai. |
| Kết quả sau xử lý | Khách xem được đơn của mình; dữ liệu không thay đổi. |
| Quy tắc nghiệp vụ | R15, R19; số CCCD, hộ chiếu được che bớt (L6) |

### 5.7. UC07 – Hủy đơn hoặc gửi yêu cầu hủy

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC07 |
| Tên use case | Hủy đơn hoặc gửi yêu cầu hủy |
| Tác nhân | Khách hàng; Hệ thống email |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là khách hàng, tôi muốn hủy đơn không còn nhu cầu, để chỗ được trả lại và biết mình được hoàn bao nhiêu. |
| Sự kiện kích hoạt | Khách bấm "Hủy đơn" trong trang tra cứu đơn. |
| Điều kiện tiên quyết | Đơn đang "Chờ thanh toán", "Chờ xác nhận" hoặc "Đã xác nhận" và chưa đến ngày khởi hành. |
| Luồng sự kiện chính | 1. Khách bấm "Hủy đơn" và nhập lý do. 2. Hệ thống kiểm tra trạng thái đơn và trạng thái thanh toán. 3. Đơn chưa thanh toán: hệ thống hủy ngay, trả lại chỗ cho từng lịch khởi hành, gửi email xác nhận hủy. Kết thúc. 4. Đơn đã cọc hoặc đã thanh toán: hệ thống tính phí hủy theo số ngày còn lại đến ngày đi và hiển thị số tiền dự kiến được hoàn. 5. Khách xác nhận gửi yêu cầu hủy. 6. Hệ thống lưu yêu cầu ở trạng thái "Chờ duyệt", báo cho nhân viên bán hàng (UC19) và gửi email cho khách. |
| Luồng ngoại lệ | 2a. Đơn đã hủy, đã hết hạn hoặc tour đã khởi hành: không cho hủy, hiển thị lý do. 5a. Khách không đồng ý mức phí: dừng lại, đơn giữ nguyên. |
| Kết quả sau xử lý | Đơn chưa thanh toán bị hủy và trả chỗ; đơn đã thanh toán có yêu cầu hủy chờ duyệt. |
| Quy tắc nghiệp vụ | R17, R18 |

### 5.8. UC08 – Đăng ký nhận tin

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC08 |
| Tên use case | Đăng ký nhận tin |
| Tác nhân | Khách hàng |
| Mức độ ưu tiên | Có thể có |
| Mô tả | Là khách hàng, tôi muốn để lại email, để nhận tin tour mới và chương trình khuyến mãi của công ty. |
| Sự kiện kích hoạt | Khách nhập email ở khung "Đăng ký ngay để không bỏ lỡ các chương trình" cuối mọi trang khách và bấm "Đăng ký ngay". |
| Điều kiện tiên quyết | Không cần đăng nhập. |
| Luồng sự kiện chính | 1. Khách nhập email và bấm "Đăng ký ngay". 2. Hệ thống (POST /contact/create) kiểm tra định dạng email. 3. Hệ thống kiểm tra email chưa có trong danh sách nhận tin. 4. Hệ thống lưu email (chữ thường) kèm thời điểm đăng ký và báo "Đăng ký nhận tin thành công". |
| Luồng ngoại lệ | 2a. Email sai định dạng: báo "Email chưa đúng định dạng", không lưu. 3a. Email đã đăng ký: báo "Email này đã đăng ký nhận tin", không lưu trùng. 3b. Email từng bị quản trị xóa khỏi danh sách (UC27): hệ thống khôi phục email đó với thời điểm đăng ký mới (không tạo bản ghi thứ hai) và báo thành công. |
| Kết quả sau xử lý | Email nằm trong danh sách nhận tin; quản trị xem và xuất danh sách ở UC27. |
| Quy tắc nghiệp vụ | R02 (không cần tài khoản); việc gửi bản tin hàng loạt chưa thuộc phạm vi (R01) |

### 5.9. UC09 – Hủy đơn quá hạn giữ chỗ

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC09 |
| Tên use case | Hủy đơn quá hạn giữ chỗ |
| Tác nhân | Bộ hẹn giờ; Hệ thống email |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là công ty, tôi muốn hệ thống tự hủy đơn giữ chỗ mà không được thanh toán đúng hạn, để chỗ được mở bán lại cho khách khác. |
| Sự kiện kích hoạt | Bộ hẹn giờ chạy định kỳ mỗi phút. |
| Điều kiện tiên quyết | Có đơn "Chờ thanh toán" đã qua hạn giữ chỗ. |
| Luồng sự kiện chính | 1. Hệ thống tìm các đơn "Chờ thanh toán" có hạn giữ chỗ trước thời điểm hiện tại. 2. Với từng đơn, hệ thống chuyển sang "Hết hạn" với điều kiện đơn vẫn đang "Chờ thanh toán". 3. Hệ thống cộng trả số chỗ cho từng lịch khởi hành trong đơn. 4. Hệ thống ghi lịch sử trạng thái và gửi email báo đơn hết hạn (UC10). |
| Luồng ngoại lệ | 2a. Đơn vừa được thanh toán trước khi bước 2 chạy (không còn "Chờ thanh toán"): bỏ qua đơn đó, không trả chỗ. 2b. Đơn đã được kế toán ghi nhận một phần tiền nhưng chưa đủ mức cọc (UC21 luồng 2a): vẫn chuyển "Hết hạn" và trả chỗ; hệ thống tạo yêu cầu hoàn số đã nhận cho kế toán (UC22, R16). |
| Kết quả sau xử lý | Đơn quá hạn chuyển "Hết hạn" và số chỗ được trả lại. |
| Quy tắc nghiệp vụ | R13, R16 |

### 5.10. UC10 – Gửi email thông báo

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC10 |
| Tên use case | Gửi email thông báo |
| Tác nhân | Hệ thống email; Bộ hẹn giờ (với email nhắc) |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là công ty, tôi muốn hệ thống tự gửi email ở mỗi mốc của đơn, để khách luôn biết trạng thái đơn, số tiền và hạn phải làm gì mà nhân viên không phải gửi tay. |
| Sự kiện kích hoạt | Được gọi (include) từ UC04, UC05, UC07, UC09, UC12, UC17, UC19, UC21, UC22, UC29; hoặc job hằng ngày của Bộ hẹn giờ gửi email nhắc trả phần còn lại (ngày đi −13) và nhắc lịch (ngày đi −2). |
| Điều kiện tiên quyết | Đơn có email người liên hệ (bắt buộc khi đặt, R12); cấu hình Gmail API hợp lệ. |
| Luồng sự kiện chính | 1. Use Case gọi truyền loại email và dữ liệu: mã đơn, tour, ngày đi, số khách, số tiền, hạn. 2. Hệ thống chọn mẫu theo loại: xác nhận giữ chỗ (UC04, kèm hạn giữ chỗ), biên nhận thanh toán (UC05, UC21), xác nhận đơn chính thức (UC17), đơn hết hạn (UC09), đã nhận yêu cầu hủy và kết quả duyệt hoặc từ chối (UC07, UC19), đã hoàn tiền (UC22), đổi lịch hoặc bớt khách (UC29), mã OTP (UC12), nhắc trả phần còn lại, nhắc lịch (giờ tập trung, điểm đón, phương tiện chiều đi lấy từ lịch khởi hành và đơn). 3. Với đơn chuyển khoản (email giữ chỗ) và email nhắc trả phần còn lại, hệ thống lấy từ cài đặt website (UC26) và ghi thêm: ngân hàng, số tài khoản, chủ tài khoản, nội dung chuyển khoản là mã đơn, số tiền cần trả và mã VietQR có sẵn số tiền, nội dung. Email nhắc còn ghi hạn trả (ngày đi −10) và liên kết thanh toán online. Ví dụ: "OD2611250012 – còn 2.760.000 ₫, hạn 03/12/2026, nội dung chuyển khoản OD2611250012". 4. Hệ thống gửi qua Gmail API (HTTPS), tên người gửi là tên website, và ghi một dòng vào lịch sử đơn (loại email); với email nhắc trả phần còn lại, lưu thời điểm gửi (remindEmailAt) để không gửi trùng. |
| Luồng ngoại lệ | 4a. Gửi lỗi (Gmail API không phản hồi, địa chỉ không tồn tại): ghi lỗi; nghiệp vụ đã lưu không bị hoàn tác (đơn vẫn tạo, tiền vẫn ghi nhận). Email nhắc chưa gửi được thì chưa lưu remindEmailAt, job hôm sau gửi lại. |
| Kết quả sau xử lý | Khách nhận email đúng mốc; lịch sử đơn ghi lại email đã gửi. |
| Quy tắc nghiệp vụ | R13, R15, R17, R19 |

### 5.11. UC11 – Đăng nhập, đăng xuất

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC11 |
| Tên use case | Đăng nhập, đăng xuất |
| Tác nhân | Nhân viên (điều hành, bán hàng, kế toán, quản trị, giám đốc) |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là nhân viên, tôi muốn đăng nhập bằng email và mật khẩu, để dùng các chức năng quản trị theo quyền của mình. |
| Sự kiện kích hoạt | Nhân viên mở trang đăng nhập quản trị, hoặc vào trang quản trị khi chưa đăng nhập. |
| Điều kiện tiên quyết | Tài khoản do quản trị tạo và đang "Hoạt động". |
| Luồng sự kiện chính | 1. Nhân viên nhập email, mật khẩu, có thể tích "Ghi nhớ đăng nhập". 2. Hệ thống kiểm tra tài khoản tồn tại, đang hoạt động và mật khẩu khớp với mật khẩu đã băm. 3. Hệ thống tạo phiên đăng nhập 1 ngày, hoặc 30 ngày nếu chọn ghi nhớ. 4. Hệ thống tải nhóm quyền của tài khoản, hiển thị menu theo quyền và mở mục menu đầu tiên nhóm được xem: Kế toán, Quản trị, Giám đốc vào Tổng quan; Điều hành vào Danh mục; Bán hàng vào Lịch khởi hành. Nếu trước đó nhân viên mở một trang quản trị khi chưa đăng nhập, hệ thống quay lại trang đó. 5. Khi nhân viên bấm "Đăng xuất", hệ thống hủy phiên và quay về trang đăng nhập. |
| Luồng ngoại lệ | 2a. Sai email hoặc mật khẩu: báo chung "Email hoặc mật khẩu không đúng", không nói rõ thông tin nào sai. 2b. Tài khoản bị khóa hoặc chưa kích hoạt: báo "Tài khoản không hoạt động". |
| Kết quả sau xử lý | Nhân viên đăng nhập và chỉ thấy, chỉ thao tác được các chức năng trong nhóm quyền của mình. |
| Quy tắc nghiệp vụ | R03; mọi thao tác phía server đều kiểm tra quyền (L3) |

### 5.12. UC12 – Quên mật khẩu bằng mã OTP

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC12 |
| Tên use case | Quên mật khẩu bằng mã OTP |
| Tác nhân | Nhân viên; Hệ thống email |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là nhân viên quên mật khẩu, tôi muốn nhận mã OTP qua email để tự đặt mật khẩu mới, không phải nhờ quản trị. |
| Sự kiện kích hoạt | Nhân viên bấm "Quên mật khẩu?" ở trang đăng nhập quản trị. |
| Điều kiện tiên quyết | Tài khoản tồn tại và đang "Hoạt động". |
| Luồng sự kiện chính | 1. Nhân viên nhập email tài khoản và bấm "Gửi mã OTP". 2. Hệ thống (POST /admin/account/forgot-password) kiểm tra email thuộc một tài khoản đang hoạt động, sinh mã 6 số, lưu chuỗi băm của mã kèm hạn 5 phút và số lần nhập sai bằng 0, gửi mã qua email (UC10). 3. Nhân viên nhập mã OTP và bấm "Xác nhận". 4. Hệ thống (POST /admin/account/otp-password) kiểm tra mã đúng và còn hạn, xóa mã và mở phiên tạm 10 phút, dùng một lần, để đổi mật khẩu. 5. Nhân viên nhập mật khẩu mới hai lần và bấm "Đổi mật khẩu". 6. Hệ thống (POST /admin/account/reset-password) băm và lưu mật khẩu mới, đăng nhập và mở mục menu đầu tiên mà nhóm quyền được xem. |
| Luồng ngoại lệ | 1a. Email sai định dạng: báo "Email chưa đúng định dạng". 2a. Không có tài khoản đang hoạt động với email này (sai email hoặc tài khoản đã khóa): báo lỗi, không gửi mã. 2b. Vừa gửi mã chưa quá 60 giây: báo số giây còn phải chờ, chưa gửi mã mới. 4a. Mã sai hoặc quá 5 phút: báo "Mã OTP không đúng hoặc đã hết hạn" và tăng số lần sai; sai quá số lần cho phép thì hủy mã, nhân viên phải gửi mã mới. 5a. Mật khẩu dưới 6 ký tự hoặc hai lần nhập không khớp: báo lỗi, chưa đổi. |
| Kết quả sau xử lý | Mật khẩu mới có hiệu lực; mã OTP đã dùng không dùng lại được. |
| Quy tắc nghiệp vụ | R03; mật khẩu lưu dạng băm (bcrypt) |

### 5.13. UC13 – Cập nhật hồ sơ, đổi mật khẩu

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC13 |
| Tên use case | Cập nhật hồ sơ, đổi mật khẩu |
| Tác nhân | Nhân viên (mọi vai trò) |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là nhân viên, tôi muốn sửa họ tên, số điện thoại, ảnh đại diện và đổi mật khẩu, để thông tin của mình luôn đúng và tài khoản an toàn. |
| Sự kiện kích hoạt | Nhân viên bấm tên mình ở header hoặc mục "Thông tin cá nhân". |
| Điều kiện tiên quyết | Đã đăng nhập (UC11). |
| Luồng sự kiện chính | 1. Hệ thống hiển thị hồ sơ: họ tên, email đăng nhập, số điện thoại, ảnh đại diện; nhóm quyền chỉ để xem. 2. Nhân viên sửa họ tên, số điện thoại, tải ảnh đại diện và bấm "Lưu". 3. Hệ thống (PATCH /admin/profile/edit) chỉ nhận các trường được phép sửa, lưu ảnh lên Cloudinary, lưu hồ sơ và báo "Đã lưu hồ sơ". 4. Để đổi mật khẩu, nhân viên nhập mật khẩu hiện tại, mật khẩu mới hai lần và bấm "Đổi mật khẩu". 5. Hệ thống (PATCH /admin/profile/change-password) kiểm tra mật khẩu hiện tại, băm và lưu mật khẩu mới, báo "Đã đổi mật khẩu". |
| Luồng ngoại lệ | 3a. Họ tên trống: báo "Nhập họ tên", chưa lưu. 3b. Yêu cầu gửi kèm nhóm quyền hoặc trạng thái (sửa trực tiếp request): server bỏ qua các trường này. 5a. Mật khẩu hiện tại sai: báo "Mật khẩu hiện tại không đúng". 5b. Mật khẩu mới dưới 6 ký tự hoặc hai lần nhập không khớp: báo lỗi, chưa đổi. |
| Kết quả sau xử lý | Hồ sơ hoặc mật khẩu được cập nhật; nhóm quyền và trạng thái tài khoản không đổi. |
| Quy tắc nghiệp vụ | R03, R20 |

### 5.14. UC14 – Quản lý danh mục tour

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC14 |
| Tên use case | Quản lý danh mục tour |
| Tác nhân | Nhân viên điều hành |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là nhân viên điều hành, tôi muốn tạo cây danh mục (ví dụ Tour trong nước → Tour miền Bắc) có ảnh và mô tả, để khách lọc tour theo vùng. |
| Sự kiện kích hoạt | Nhân viên mở mục "Danh mục". |
| Điều kiện tiên quyết | Đã đăng nhập, có quyền category-view; thêm, sửa, xóa cần category-create, category-edit, category-delete; thùng rác danh mục cũng cần category-delete. |
| Luồng sự kiện chính | 1. Hệ thống (GET /admin/category/list) hiển thị danh mục dạng cây: ảnh, tên, danh mục cha, số tour, vị trí, trạng thái, người sửa; có ô tìm kiếm và lọc trạng thái. 2. Nhân viên bấm "Thêm danh mục" hoặc "Sửa". 3. Nhân viên nhập tên, chọn danh mục cha (hoặc không có), trạng thái, vị trí hiển thị, ảnh đại diện và mô tả. 4. Hệ thống kiểm tra tên bắt buộc, sinh đường dẫn (slug) từ tên và kiểm tra không trùng với danh mục khác chưa xóa. 5. Hệ thống (POST /admin/category/create hoặc PATCH /admin/category/edit/{id}) làm sạch HTML của mô tả, lưu ảnh lên Cloudinary, lưu danh mục kèm người tạo, sửa và quay về danh sách. 6. Khi cần, nhân viên bấm "Xóa" (PATCH /admin/category/delete/{id}): hệ thống xóa mềm, chuyển danh mục vào thùng rác, lưu người xóa và thời điểm; hoặc chọn nhiều danh mục để đổi trạng thái, xóa (PATCH /admin/category/change-multi). 7. Trong thùng rác danh mục (GET /admin/category/trash), nhân viên chọn khôi phục (PATCH /admin/category/undo/{id}) hoặc xóa vĩnh viễn (PATCH /admin/category/delete-destroy/{id}). |
| Luồng ngoại lệ | 3a. Danh mục đang sửa và các danh mục con của nó không có trong danh sách chọn danh mục cha, để cây không bị vòng. 4a. Tên trống: báo "Nhập tên danh mục". 4b. Trùng đường dẫn: báo "Tên này trùng đường dẫn với danh mục khác". 6a. Danh mục đang có tour: hệ thống báo số tour trước khi xóa; tour vẫn giữ nguyên. 6b. Danh mục còn danh mục con: hệ thống từ chối xóa và báo số danh mục con. 7a. Khôi phục khi đã có danh mục khác trùng tên, hoặc danh mục cha còn trong thùng rác: hệ thống từ chối và nói rõ lý do. 7b. Xóa vĩnh viễn khi còn tour thuộc danh mục, kể cả tour trong thùng rác: hệ thống từ chối và báo số tour. \*a. Nhân viên không có quyền với thao tác đó: hệ thống từ chối và báo "Bạn không có quyền". |
| Kết quả sau xử lý | Danh mục được tạo, sửa, dừng hoạt động, vào thùng rác, khôi phục hoặc xóa vĩnh viễn; trang khách dùng các danh mục "Hoạt động" để lọc tour (UC01). |
| Quy tắc nghiệp vụ | R05, R20 |

### 5.15. UC15 – Quản lý tour

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC15 |
| Tên use case | Quản lý tour |
| Tác nhân | Nhân viên điều hành |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là nhân viên điều hành, tôi muốn thêm, sửa, ngừng bán và xóa tour, để thông tin trên website luôn đúng với tour thực tế. |
| Sự kiện kích hoạt | Nhân viên mở mục "Quản lý tour". |
| Điều kiện tiên quyết | Đã đăng nhập và có quyền tương ứng (xem, tạo, sửa, xóa, thùng rác tour). |
| Luồng sự kiện chính | Thêm hoặc sửa tour: 1. Nhân viên nhập mã tour, tên, danh mục, loại tour (trong nước hoặc nước ngoài), ảnh, điểm khởi hành, điểm đến, thời gian, phương tiện, thông tin tour và lịch trình từng ngày. Ngày đi, giá và số chỗ nhập ở từng lịch khởi hành (UC15.1). 2. Hệ thống kiểm tra dữ liệu: mã tour, tên, danh mục, ít nhất một điểm khởi hành và một ngày lịch trình là bắt buộc; mã tour gồm 3–10 chữ in hoa hoặc số, không trùng và không đổi sau khi tạo. 3. Hệ thống lưu ảnh (không chọn ảnh đại diện thì lấy ảnh đầu của album) và lưu tour kèm người tạo/sửa, thời điểm. 4. Hệ thống báo thành công và quay về danh sách tour. Xóa và thùng rác: 5. Nhân viên chọn xóa một hoặc nhiều tour. 6. Hệ thống chuyển tour vào thùng rác (xóa mềm), lưu người xóa và thời điểm xóa. 7. Trong thùng rác, nhân viên chọn khôi phục (có thể kèm "Dừng hoạt động") hoặc xóa vĩnh viễn (xóa cả các lịch khởi hành của tour). |
| Luồng ngoại lệ | 2a. Dữ liệu sai: báo lỗi tại ô nhập, chưa lưu. 7a. Xóa vĩnh viễn tour đã có đơn: hệ thống từ chối (tính cả đơn đã hủy, đã hết hạn) và gợi ý khôi phục rồi chuyển tour sang "Dừng hoạt động" (R08). \*a. Nhân viên không có quyền với thao tác đó: hệ thống từ chối và báo "Bạn không có quyền". |
| Kết quả sau xử lý | Tour được tạo, cập nhật, ngừng bán, vào thùng rác hoặc bị xóa; đơn cũ giữ nguyên giá đã đặt. |
| Quy tắc nghiệp vụ | R04–R09 |

### 5.15.1. UC15.1 – Quản lý lịch khởi hành của tour

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC15.1 |
| Tên use case | Quản lý lịch khởi hành của tour |
| Tác nhân | Nhân viên điều hành |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là nhân viên điều hành, tôi muốn mở nhiều ngày khởi hành cho cùng một tour, mỗi ngày có giá và số chỗ riêng, để khách chọn được ngày phù hợp mà không phải tạo tour trùng nội dung. Trước khi mở lịch, Điều hành đã giữ chỗ với nhà cung cấp ở ngoài hệ thống (ví dụ khối 20 ghế máy bay, 10 phòng khách sạn), nên tổng số chỗ của lịch bằng số chỗ đã giữ; khách cọc chỉ trừ vào số chỗ này, chưa đặt vé riêng cho từng khách. |
| Sự kiện kích hoạt | Nhân viên mở mục "Lịch khởi hành" trong trang chi tiết một tour, hoặc mục "Lịch khởi hành" trên menu (lịch của mọi tour). |
| Điều kiện tiên quyết | Tour đã được tạo (UC15); nhân viên có quyền departure-view để xem, departure-edit để thêm, sửa, xóa, chốt lịch và dùng thùng rác lịch. |
| Luồng sự kiện chính | 1. Hệ thống hiển thị các lịch của tour theo tháng: mã lịch, ngày đi, giá bán, số chỗ đã đặt / tổng số chỗ, trạng thái; lịch đang mở bán mà đã qua hạn nhận đặt hiện nhãn "Hết hạn đặt" (xám). 2. Nhân viên bấm "Thêm lịch" và nhập ngày đi, ngày về, giá gốc và giá bán 3 loại khách (bỏ trống giá bán là không giảm), tổng số chỗ (bằng số chỗ đã giữ với nhà cung cấp), các điểm khởi hành áp dụng, phương tiện chiều đi và về (loại xe hoặc số hiệu chuyến bay, giờ đi, giờ đến), điểm và giờ tập trung (in vào email nhắc lịch và tin Zalo mẫu, chốt 27/11/2026), ghi chú riêng của lịch. 3. Nhân viên có thể tạo nhiều ngày một lần (ví dụ mọi thứ Bảy trong tháng) với cùng giá và số chỗ: chọn lặp lại mỗi tuần đến ngày nào, hệ thống tự sinh các ngày, tối đa 30 lịch mỗi lần. 4. Hệ thống kiểm tra: ngày đi từ hôm nay + 3 ngày (trong nước) hoặc + 15 ngày (nước ngoài), tức hạn nhận đặt còn ở tương lai (R07), ngày về sau ngày đi, giá và số chỗ là số không âm, không trùng ngày với lịch khác của cùng tour. 5. Hệ thống sinh mã lịch (mã tour + ngày đi), tính hạn nhận đặt đến 23:59 của ngày đi −3 (trong nước) hoặc −15 (nước ngoài) (R07) và lưu lịch ở trạng thái "Mở bán". 6. Khi cần, nhân viên sửa giá, thêm hoặc bớt số chỗ, hoặc chuyển lịch sang "Đã chốt đoàn" để ngừng nhận khách; chốt đoàn thường làm khoảng ngày đi −7, lúc công ty quyết định lịch đi hay hủy (đủ 10 khách, R07); đơn chưa trả đủ đã bị hủy từ ngày đi −8 (R15) nên danh sách lúc này chỉ còn đơn đã trả đủ. Chốt xong, nhân viên bấm "Danh sách đoàn" để tự xuất file (UC20) rồi gửi hãng bay điền tên xuất vé, gửi khách sạn danh sách phòng, mua bảo hiểm, giao hướng dẫn viên. Ví dụ tour Đà Nẵng đi 20/12 giữ 20 ghế, đến 13/12 có 14 khách thì chốt đoàn và gửi 14 tên cho hãng xuất vé; chưa đủ 10 khách thì hủy lịch (UC19) và trả khối ghế cho hãng. 7. Khi số chỗ còn lại bằng 0, hệ thống tự hiển thị lịch là "Hết chỗ"; có chỗ được trả lại thì quay về "Mở bán". 8. Lịch tạo nhầm, chưa ai đặt: nhân viên bấm "Xóa" (PATCH /admin/departure/{id}/delete); hệ thống chuyển lịch vào thùng rác, lưu người xóa và thời điểm. Trong thùng rác lịch khởi hành (GET /admin/departure/trash), nhân viên chọn khôi phục hoặc xóa vĩnh viễn. |
| Luồng ngoại lệ | 4a. Dữ liệu sai hoặc trùng ngày với lịch khác: báo lỗi tại ô nhập, chưa lưu. 4b. Ngày đi sớm hơn mốc ở bước 4 (kể cả một ngày trong lần tạo nhiều ngày): hệ thống từ chối, không lưu lịch nào và báo ngày đi sớm nhất; ô ngày đi không cho chọn sớm hơn mốc này. 6a. Bớt số chỗ xuống thấp hơn số chỗ đã được đặt: hệ thống từ chối. 6b. Xóa lịch (bước 8) đã có đơn hoặc đang có người giữ chỗ: hệ thống từ chối, gợi ý chốt đoàn hoặc hủy lịch qua UC19 để khách được hoàn tiền. 6c. Sửa giá lịch đã có đơn: được phép; giá mới chỉ áp dụng cho đơn đặt sau đó (R09). 8a. Xóa lịch đã hủy: hệ thống từ chối, lịch đã hủy được giữ lại để đối soát. 8b. Khôi phục lịch khi ngày đó tour đã có lịch khác, hoặc tour còn trong thùng rác: hệ thống từ chối và nói rõ lý do. |
| Kết quả sau xử lý | Tour có danh sách lịch khởi hành với giá và số chỗ riêng; khách thấy các lịch "Mở bán" ở trang chi tiết tour, xếp theo tháng. |
| Quy tắc nghiệp vụ | R04, R06–R09 |

### 5.16. UC16 – Xem và lọc đơn hàng

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC16 |
| Tên use case | Xem và lọc đơn hàng (gồm danh sách đơn đã cọc cần thu phần còn lại) |
| Tác nhân | Nhân viên bán hàng; Giám đốc (chỉ xem). Kế toán cũng có quyền xem đơn để ghi nhận tiền (UC21). |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là nhân viên bán hàng, tôi muốn xem và lọc đơn theo trạng thái, thanh toán, ngày đặt, lịch khởi hành và biết đơn đã cọc nào sắp đến hạn trả phần còn lại, để xử lý đúng đơn cần làm trước. Giám đốc dùng cùng màn hình để theo dõi, không thao tác. |
| Sự kiện kích hoạt | Nhân viên mở mục "Đơn hàng" hoặc "Thu phần còn lại", hoặc bấm một ô số liệu ở trang Tổng quan. |
| Điều kiện tiên quyết | Có quyền order-view. Trang "Thu phần còn lại" cần thêm order-confirm (Bán hàng) hoặc payment-record (Kế toán). |
| Luồng sự kiện chính | 1. Hệ thống (GET /admin/order/list) hiển thị đơn mới nhất trước: mã đơn, người liên hệ, tour và lịch, số khách, tổng tiền và số đã thu, trạng thái đơn và thanh toán, ngày đặt; 10 đơn một trang. 2. Các thẻ trạng thái (Tất cả, Chờ thanh toán, Chờ xác nhận, Đã xác nhận, Hoàn thành, Hết hạn, Đã hủy) ghi số đơn từng loại. 3. Nhân viên lọc theo phương thức thanh toán, trạng thái thanh toán, khoảng ngày đặt, lịch khởi hành và tìm theo mã đơn, SĐT, tên khách. 4. Mỗi dòng có nhãn nhắc việc: đếm ngược giữ chỗ, "Cần nhập hành khách", "Có yêu cầu hủy", "NV tạo hộ". Đơn chuyển khoản, tiền mặt đang "Chờ thanh toán" là việc của bán hàng: gọi ngay sau khi đặt (UC17 luồng 1a). 5. Ở trang "Thu phần còn lại" (GET /admin/order/list?due=overdue\|soon\|later), hệ thống liệt kê đơn "Đã cọc" còn hiệu lực theo hạn trả (ngày đi −10): Quá hạn, Đến hạn trong 3 ngày, Còn xa; mỗi dòng ghi số đã thu, còn lại, hạn trả, hạn chót (ngày đi −9) và lần nhắc gần nhất. 6. Nhân viên bấm một đơn để mở chi tiết (GET /admin/order/edit/{id}): Bán hàng chuyển sang UC17, UC19 hoặc UC29, ghi nhận đã nhắc trả tiền (POST /admin/order/{id}/remind), bấm "Tin Zalo" để sao chép một trong 5 tin mẫu rồi dán vào Zalo công ty (POST /admin/order/{id}/zalo-message, hệ thống ghi lịch sử); Kế toán sang UC21; Giám đốc chỉ xem, không có nút thao tác. |
| Luồng ngoại lệ | 3a. Không có đơn khớp: bảng báo "Không có đơn phù hợp". \*a. Tài khoản không có order-view (ví dụ Điều hành), hoặc Giám đốc mở thẳng trang "Thu phần còn lại": chuyển sang trang "Bạn không có quyền". |
| Kết quả sau xử lý | Nhân viên thấy đúng danh sách đơn cần xử lý; dữ liệu không thay đổi (trừ khi chuyển sang các Use Case mở rộng). |
| Quy tắc nghiệp vụ | R03, R13, R15, R19; chỉ người có quyền mới xem CCCD, hộ chiếu (L6) |

### 5.17. UC17 – Xác nhận đơn và cập nhật hành khách

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC17 |
| Tên use case | Xác nhận đơn và cập nhật hành khách |
| Tác nhân | Nhân viên bán hàng; Hệ thống email |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là nhân viên bán hàng, tôi muốn gọi xác nhận từng đơn và nhập danh sách hành khách, để công ty có đúng thông tin đoàn trước ngày đi. |
| Sự kiện kích hoạt | Nhân viên chọn một đơn "Chờ xác nhận" trong danh sách đơn (UC16), hoặc một đơn chuyển khoản, tiền mặt vừa đặt còn "Chờ thanh toán" (luồng 1a). |
| Điều kiện tiên quyết | Đơn đã có thanh toán lần đầu (đã cọc hoặc đã thanh toán). Riêng đơn chuyển khoản, tiền mặt được gọi ngay khi còn "Chờ thanh toán" (luồng 1a), nhưng chỉ bấm "Xác nhận đơn" khi đã có tiền. |
| Luồng sự kiện chính | 1. Hệ thống hiển thị chi tiết đơn và thông tin liên hệ của khách. 2. Nhân viên gọi điện hoặc gửi email cho khách để xác nhận tour, số khách và yêu cầu thêm. Tour đi máy bay: xin thêm ảnh CCCD của người lớn qua Zalo công ty để đối chiếu, kể cả khi khách đã nhập; hệ thống chỉ lưu số CCCD, không lưu ảnh. 3. Nhân viên nhập hoặc kiểm tra lại thông tin từng hành khách (khách có thể đã nhập khi đặt): họ tên, giới tính, ngày sinh, CCCD (tùy chọn); hộ chiếu, ngày hết hạn, quốc tịch với tour nước ngoài. 4. Hệ thống kiểm tra số hành khách từng loại khớp số khách đã đặt và ngày sinh đúng độ tuổi của loại vé. 5. Nhân viên bấm "Xác nhận đơn". 6. Hệ thống chuyển đơn sang "Đã xác nhận", lưu lịch sử và gửi email xác nhận chính thức cho khách (UC10). |
| Luồng ngoại lệ | 1a. Đơn chuyển khoản, tiền mặt vừa đặt ("Chờ thanh toán"): trong giờ làm việc nhân viên gọi ngay, xác nhận thông tin, hỏi khách chắc chắn đi, nhắc chuyển khoản (số tiền, nội dung mã đơn, hạn giữ chỗ; có thể gửi tin Zalo mẫu "Gửi số tài khoản"), làm bước 3–4 và ghi chú cuộc gọi. Còn khoảng 5 giờ giữ chỗ mà chưa có tiền thì nhắc lần cuối. Khi kế toán ghi nhận tiền (UC21), đơn sang "Chờ xác nhận" và nhân viên bấm "Xác nhận đơn" luôn, không gọi lại. 2a. Không liên lạc được khách: nhân viên ghi chú, đơn vẫn "Chờ xác nhận". 2b. Khách muốn hủy: chuyển sang UC19. 2c. Khách muốn đổi ngày đi hoặc bớt khách: chuyển sang UC29. Khách muốn thêm người: tạo thêm một đơn hộ cho người đi thêm (UC18). 4a. Số hành khách hoặc độ tuổi không khớp: báo lỗi, chưa cho xác nhận. 4b. Tour nước ngoài thiếu thông tin hộ chiếu: báo thiếu, chưa cho xác nhận. |
| Kết quả sau xử lý | Đơn "Đã xác nhận" và có đủ danh sách hành khách. |
| Quy tắc nghiệp vụ | R06, R12; chỉ người có quyền mới xem CCCD, hộ chiếu (L6) |

### 5.18. UC18 – Tạo đơn hộ khách

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC18 |
| Tên use case | Tạo đơn hộ khách |
| Tác nhân | Nhân viên bán hàng; Hệ thống email |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là nhân viên bán hàng, tôi muốn tạo đơn thay cho khách gọi điện hoặc đến văn phòng, để khách được giữ chỗ như khi tự đặt trên website. |
| Sự kiện kích hoạt | Nhân viên bấm "Tạo đơn hộ khách" ở danh sách đơn (UC16). |
| Điều kiện tiên quyết | Có quyền order-create; lịch khởi hành đang mở bán và còn hạn nhận đặt. |
| Luồng sự kiện chính | 1. Nhân viên chọn lịch khởi hành, điểm khởi hành, số người lớn, trẻ em, em bé; hệ thống hiển thị giá và tạm tính. 2. Nhân viên nhập họ tên, SĐT, email, yêu cầu thêm của khách; tích "Nhân viên liên hệ lấy thông tin" nếu chưa có danh sách hành khách. 3. Nhân viên chọn phương thức (thường chuyển khoản hoặc tiền mặt) và hình thức trả (trả đủ hoặc cọc 70%); hệ thống hiển thị số thu lần đầu. 4. Nhân viên bấm "Tạo đơn". 5. Hệ thống (POST /admin/order/create) kiểm tra dữ liệu như UC04 bước 4–5, giữ chỗ bằng lệnh trừ có điều kiện, tạo đơn "Chờ thanh toán" với hạn giữ chỗ (15 phút online, 24 giờ chuyển khoản, tiền mặt) và ghi nhân viên tạo hộ (createdBy). 6. Hệ thống gửi email xác nhận giữ chỗ cho khách (UC10) và mở chi tiết đơn; khi khách trả tiền, kế toán ghi nhận ở UC21. |
| Luồng ngoại lệ | 1a. Chưa chọn lịch hoặc không có người lớn: báo "Chọn lịch khởi hành", "Ít nhất 1 người lớn". 1b. Quá 10 khách: báo "Tối đa 10 khách mỗi đơn". 2a. Thiếu họ tên, SĐT không đủ 10 số, email sai định dạng: báo lỗi tại ô nhập. 5a. Lịch không còn đủ chỗ hoặc đã ngừng nhận đặt: báo lý do, không tạo đơn (như UC04 luồng 6a). |
| Kết quả sau xử lý | Đơn được tạo và giữ chỗ như đơn khách tự đặt, ghi rõ nhân viên tạo hộ. |
| Quy tắc nghiệp vụ | R09, R11–R15, R20 |

### 5.19. UC19 – Duyệt hủy đơn

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC19 |
| Tên use case | Duyệt hủy đơn |
| Tác nhân | Nhân viên bán hàng; Hệ thống email |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là nhân viên bán hàng, tôi muốn duyệt yêu cầu hủy của khách hoặc hủy các đơn khi công ty hủy một lịch khởi hành, để chỗ được trả lại và kế toán biết số tiền phải hoàn. |
| Sự kiện kích hoạt | Có yêu cầu hủy "Chờ duyệt" (từ UC07), hoặc công ty quyết định hủy một lịch khởi hành (không đủ 10 khách, thiên tai), hoặc đơn đã cọc quá hạn chót trả phần còn lại (R15). |
| Điều kiện tiên quyết | Đơn chưa "Hoàn thành" và chưa bị hủy. |
| Luồng sự kiện chính | Khách yêu cầu hủy: 1. Nhân viên mở yêu cầu hủy, xem số ngày còn lại đến ngày đi, số đã trả và phí hủy hệ thống tính theo R17. 2. Nhân viên bấm "Duyệt". 3. Hệ thống chuyển đơn sang "Đã hủy" và cộng trả số chỗ cho từng lịch khởi hành. 4. Nếu số tiền được hoàn lớn hơn 0, hệ thống tạo yêu cầu hoàn tiền "Chờ hoàn" cho kế toán (UC22). 5. Hệ thống gửi email báo kết quả cho khách (UC10). Công ty hủy lịch khởi hành: 6. Nhân viên chọn lịch khởi hành cần hủy, nhập lý do; hệ thống chuyển lịch sang "Đã hủy". 7. Hệ thống liệt kê các đơn còn hiệu lực của lịch đó. 8. Với từng đơn, hệ thống hủy với phí 0%, tạo yêu cầu hoàn 100% số đã trả (khách muốn đi ngày khác thì trước đó nhân viên đổi lịch đơn của khách bằng UC29, nếu lịch mới còn chỗ) và gửi email cho khách. Đơn đã cọc quá hạn chót trả phần còn lại (R15): 9. Nhân viên mở đơn trong danh sách "Cần thu phần còn lại" (UC16), xem lần nhắc đã ghi nhận và phí hủy theo R17, bấm "Hủy đơn". 10. Hệ thống chuyển đơn sang "Đã hủy", trả chỗ cho lịch khởi hành, tạo yêu cầu hoàn tiền nếu số đã trả lớn hơn phí (thường có: khách đã cọc 70%, hủy từ ngày đi −8 chịu phí 30% nên còn phần dư cho kế toán hoàn; ví dụ đơn 17.850.000 ₫ đã cọc 12.495.000 ₫: phí 5.355.000 ₫, hoàn 7.140.000 ₫) và gửi email cho khách (UC10). |
| Luồng ngoại lệ | 2a. Nhân viên từ chối yêu cầu: nhập lý do, đơn giữ trạng thái cũ, gửi email báo khách. |
| Kết quả sau xử lý | Đơn "Đã hủy", chỗ được trả lại, yêu cầu hoàn tiền (nếu có) chuyển cho kế toán. |
| Quy tắc nghiệp vụ | R15, R17, R18 |

### 5.20. UC20 – Xuất danh sách đoàn theo lịch khởi hành

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC20 |
| Tên use case | Xuất danh sách đoàn theo lịch khởi hành |
| Tác nhân | Nhân viên điều hành; Nhân viên bán hàng |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là nhân viên điều hành (hoặc bán hàng), tôi muốn xuất danh sách hành khách của một lịch khởi hành ra Excel, để gửi hãng bay điền tên xuất vé, gửi khách sạn danh sách phòng, gửi nhà xe, hướng dẫn viên và mua bảo hiểm (các việc này làm ngoài hệ thống). |
| Sự kiện kích hoạt | Ở mục "Lịch khởi hành", nhân viên bấm "Danh sách đoàn" trên một lịch, thường ngay sau khi Điều hành chốt đoàn (UC15.1). Nhân viên xuất được cả trước khi chốt để xem trước. |
| Điều kiện tiên quyết | Có quyền departure-view (Điều hành, Bán hàng; đổi từ order-view ngày 26/11/2026). Giám đốc không có quyền này. |
| Luồng sự kiện chính | 1. Hệ thống lấy các đơn đã có tiền và còn hiệu lực của lịch (Chờ xác nhận, Đã xác nhận); không tính đơn chờ thanh toán, hết hạn, đã hủy. Xuất sau ngày đi −8 thì các đơn này đều đã trả đủ (R15). 2. Hệ thống (GET /admin/departure/{id}/group-list) hiển thị bảng: STT, họ tên, loại khách, giới tính, ngày sinh, CCCD (tour trong nước) hoặc hộ chiếu (tour nước ngoài), mã đơn, SĐT liên hệ, điểm đón; kèm tổng số hành khách và số đơn. 3. Hệ thống cảnh báo các đơn chưa đủ thông tin hành khách, ví dụ "OD2611250012 (0/3)". 4. Nhân viên bấm "Tải Excel"; hệ thống (GET /admin/departure/{id}/group-list?format=xlsx) tạo file danh sách đoàn và tải về. |
| Luồng ngoại lệ | 1a. Lịch chưa có đơn nào đã có tiền: hiển thị "Chưa có hành khách". 3a. Có đơn thiếu hành khách: vẫn cho tải; nhân viên quay lại UC17 để gọi khách và nhập bổ sung. |
| Kết quả sau xử lý | File danh sách đoàn gồm đúng các hành khách đã nhập; dữ liệu không thay đổi. |
| Quy tắc nghiệp vụ | R06, R12; chỉ người có quyền mới xem CCCD, hộ chiếu (L6) |

### 5.21. UC21 – Xác nhận thanh toán chuyển khoản, tiền mặt

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC21 |
| Tên use case | Xác nhận thanh toán chuyển khoản, tiền mặt |
| Tác nhân | Kế toán |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là kế toán, tôi muốn ghi nhận các khoản khách chuyển khoản hoặc trả tiền mặt, để đơn không bị hủy và doanh thu được tính đúng. |
| Sự kiện kích hoạt | Tiền về tài khoản công ty hoặc khách trả tiền mặt tại văn phòng. |
| Điều kiện tiên quyết | Đơn chọn chuyển khoản hoặc tiền mặt, đang "Chờ thanh toán" (còn hạn 24 giờ) hoặc "Đã cọc"; hoặc đơn đã hết hạn, đã hủy mà tiền vẫn về (luồng 1a, 1b). |
| Luồng sự kiện chính | 1. Kế toán đối chiếu sao kê ngân hàng theo khung giờ cố định (ví dụ 9:00, 14:00, 17:00, cả thứ Bảy, Chủ nhật; thêm một lần cuối ngày hạn chót trả phần còn lại) và tìm đơn theo mã đơn ghi trong nội dung chuyển khoản. Căn cứ ghi nhận là sao kê; ảnh chuyển khoản khách gửi qua Zalo hoặc email chỉ khuyến khích để đối chiếu nhanh, không bắt buộc. 2. Kế toán nhập số tiền, hình thức, ngày nhận và mã giao dịch ngân hàng (nếu có). 3. Hệ thống lưu giao dịch và cập nhật trạng thái thanh toán ("Đã cọc" hoặc "Đã thanh toán"); với lần đầu, đơn chuyển sang "Chờ xác nhận". 4. Hệ thống gửi email biên nhận cho khách (UC10). |
| Luồng ngoại lệ | 1a. Đơn đã "Hết hạn": còn chỗ thì giữ lại cho khách và tiếp tục bước 2; hết chỗ thì tạo yêu cầu hoàn tiền (R16). 1b. Đơn đã "Đã hủy" (ví dụ khách tự hủy trước khi kế toán thấy tiền): hệ thống vẫn lưu khoản tiền và tạo yêu cầu hoàn toàn bộ số đó (UC22, R16); nhân viên bán hàng xin số tài khoản của khách. 2a. Số tiền nhỏ hơn mức cọc 70% (ví dụ đơn 25.980.000 ₫ cần cọc 18.186.000 ₫, khách chuyển 10.000.000 ₫): hệ thống cảnh báo, kế toán chọn ghi nhận một phần hoặc hủy thao tác. Ghi nhận một phần thì đơn vẫn "Chờ thanh toán"; hết hạn giữ chỗ mà chưa đủ cọc thì khoản đã nhận thành yêu cầu hoàn (UC09 luồng 2b). |
| Kết quả sau xử lý | Khoản tiền được ghi nhận; đơn chuyển trạng thái tương ứng. |
| Quy tắc nghiệp vụ | R15, R16, R20 |

### 5.22. UC22 – Hoàn tiền

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC22 |
| Tên use case | Hoàn tiền |
| Tác nhân | Kế toán; Hệ thống email |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là kế toán, tôi muốn xử lý các yêu cầu hoàn tiền đã được duyệt, để khách nhận lại tiền và sổ sách khớp. |
| Sự kiện kích hoạt | Có yêu cầu hoàn tiền "Chờ hoàn" (tạo từ UC19, UC05, UC09, UC21 hoặc UC29). |
| Điều kiện tiên quyết | Đã đăng nhập với quyền hoàn tiền. |
| Luồng sự kiện chính | 1. Kế toán mở danh sách yêu cầu hoàn tiền. 2. Hệ thống hiển thị số đã thu, phí hủy, số phải hoàn và thông tin liên hệ của khách. 3. Kế toán chuyển tiền cho khách bên ngoài hệ thống (ngân hàng hoặc tiền mặt). Với chuyển khoản, kế toán lập lệnh chuyển tiền hoàn trên internet banking của công ty, giám đốc duyệt lệnh; việc này nằm ngoài hệ thống. 4. Kế toán nhập ngày hoàn, mã giao dịch và bấm "Đã hoàn". 5. Hệ thống chuyển trạng thái thanh toán sang "Đã hoàn tiền", trừ khoản hoàn khỏi doanh thu và gửi email cho khách (UC10). |
| Luồng ngoại lệ | 3a. Chưa có số tài khoản của khách: kế toán ghi chú vào đơn và nhờ nhân viên bán hàng hỏi khách qua Zalo công ty (bán hàng là đầu mối duy nhất liên hệ khách), yêu cầu vẫn "Chờ hoàn". |
| Kết quả sau xử lý | Khoản hoàn được ghi nhận; doanh thu phản ánh đúng số tiền thực thu. |
| Quy tắc nghiệp vụ | R17, R20 |

### 5.23. UC23 – Thống kê doanh thu

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC23 |
| Tên use case | Thống kê doanh thu |
| Tác nhân | Kế toán; Giám đốc (chỉ xem) |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là kế toán hoặc giám đốc, tôi muốn xem doanh thu thực thu theo ngày và các việc đang chờ, để theo dõi tình hình kinh doanh. |
| Sự kiện kích hoạt | Người dùng mở mục "Tổng quan" (trang mở đầu tiên sau đăng nhập của Kế toán và Giám đốc). |
| Điều kiện tiên quyết | Có quyền dashboard-view. |
| Luồng sự kiện chính | 1. Hệ thống (GET /admin/dashboard) hiển thị các ô số liệu: doanh thu đã thu trong tháng (đã trừ khoản đã hoàn), đơn mới hôm nay, đơn chờ xác nhận, yêu cầu hủy chờ duyệt, khoản chờ hoàn. 2. Hệ thống (POST /admin/dashboard/revenue-chart) vẽ biểu đồ doanh thu theo ngày của 30 ngày gần nhất: cộng các giao dịch thành công theo ngày thu, trừ khoản đã hoàn theo ngày hoàn. 3. Người dùng đổi khoảng ngày; hệ thống vẽ lại và ghi tổng doanh thu của khoảng đó. 4. Hệ thống liệt kê các lịch sắp đi trong 10 ngày (số chỗ đã đặt, cảnh báo lịch chưa đủ 10 khách theo R07) và các đơn mới nhất. 5. Người dùng bấm một ô số liệu hoặc một đơn để mở danh sách tương ứng (UC16); ô dẫn tới trang mà nhóm quyền không được mở thì chỉ hiển thị số, không bấm được (ví dụ Giám đốc bấm "Khoản chờ hoàn"). |
| Luồng ngoại lệ | 3a. Khoảng ngày không có giao dịch: biểu đồ bằng 0, tổng 0 ₫. \*a. Tài khoản không có dashboard-view (ví dụ Bán hàng, Điều hành) không thấy mục "Tổng quan"; mở thẳng đường dẫn thì hệ thống từ chối. |
| Kết quả sau xử lý | Người dùng thấy doanh thu thực thu và việc đang chờ; dữ liệu không thay đổi. |
| Quy tắc nghiệp vụ | R07, R20 (doanh thu chỉ tính tiền đã thu, trừ khoản đã hoàn) |

### 5.24. UC24 – Quản lý tài khoản nhân viên

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC24 |
| Tên use case | Quản lý tài khoản nhân viên |
| Tác nhân | Quản trị hệ thống |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là quản trị hệ thống, tôi muốn tạo tài khoản cho nhân viên mới, gán nhóm quyền và khóa tài khoản người nghỉ việc, để chỉ đúng người vào được trang quản trị. |
| Sự kiện kích hoạt | Quản trị mở "Cài đặt chung → Tài khoản nhân viên". |
| Điều kiện tiên quyết | Có quyền account-manage; nhóm quyền cần gán đã có (UC25). |
| Luồng sự kiện chính | 1. Hệ thống (GET /admin/setting/account-admin/list) hiển thị tài khoản: ảnh, họ tên, email, SĐT, nhóm quyền, trạng thái; có ô tìm kiếm và lọc theo nhóm quyền, trạng thái. 2. Quản trị bấm "Thêm tài khoản", nhập họ tên, email đăng nhập, SĐT, mật khẩu ban đầu, chọn nhóm quyền (ví dụ Giám đốc), trạng thái và ảnh đại diện. 3. Hệ thống (POST /admin/setting/account-admin/create) kiểm tra dữ liệu, lưu ảnh đại diện lên Cloudinary, băm mật khẩu và lưu tài khoản kèm người tạo. 4. Quản trị bấm "Sửa" để đổi thông tin, nhóm quyền; hoặc "Khóa", "Mở khóa" (PATCH /admin/setting/account-admin/edit/{id}). 5. Tài khoản bị khóa không đăng nhập được nữa (UC11, luồng 2b); nhóm quyền mới có hiệu lực từ lần thao tác tiếp theo. |
| Luồng ngoại lệ | 3a. Thiếu họ tên, email sai định dạng hoặc đã được dùng, mật khẩu dưới 6 ký tự: báo lỗi tại ô nhập, chưa lưu. 4a. Quản trị sửa chính tài khoản của mình: không có nút "Khóa", ô nhóm quyền bị khóa, để không tự khóa mình khỏi hệ thống; gọi thẳng API thì hệ thống cũng từ chối. \*a. Người không có account-manage gọi chức năng này (kể cả gọi trực tiếp): hệ thống từ chối. |
| Kết quả sau xử lý | Tài khoản được tạo, cập nhật, khóa hoặc mở khóa; tài khoản không bao giờ bị xóa để giữ dấu người đã thao tác. |
| Quy tắc nghiệp vụ | R03, R20 |

### 5.25. UC25 – Quản lý nhóm quyền

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC25 |
| Tên use case | Quản lý nhóm quyền |
| Tác nhân | Quản trị hệ thống |
| Mức độ ưu tiên | Bắt buộc |
| Mô tả | Là quản trị hệ thống, tôi muốn tạo các nhóm quyền (điều hành, bán hàng, kế toán, giám đốc) và chọn quyền cho từng nhóm, để mỗi nhân viên chỉ làm được đúng phần việc của mình. |
| Sự kiện kích hoạt | Quản trị mở "Cài đặt → Nhóm quyền". |
| Điều kiện tiên quyết | Đã đăng nhập với quyền quản trị. |
| Luồng sự kiện chính | 1. Quản trị tạo nhóm mới hoặc chọn một nhóm có sẵn. 2. Quản trị nhập tên, mô tả và tích các quyền trong danh sách (ví dụ: xem tour, tạo tour, xác nhận đơn, hoàn tiền). 3. Hệ thống lưu nhóm quyền. 4. Quản trị gán nhóm cho tài khoản nhân viên trong UC24. |
| Luồng ngoại lệ | 2a. Tên nhóm trống hoặc trùng: báo lỗi. 2b. Quản trị bỏ quyền quản trị khỏi nhóm của chính mình: hệ thống từ chối để không ai bị khóa ngoài hệ thống. \*a. Người không có quyền quản trị gọi chức năng này (kể cả gọi trực tiếp, không qua menu): hệ thống từ chối. |
| Kết quả sau xử lý | Nhóm quyền được tạo hoặc cập nhật; tài khoản trong nhóm nhận quyền mới từ lần thao tác tiếp theo. |
| Quy tắc nghiệp vụ | R03 |

### 5.26. UC26 – Cấu hình thông tin website

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC26 |
| Tên use case | Cấu hình thông tin website |
| Tác nhân | Quản trị hệ thống |
| Mức độ ưu tiên | Có thể có |
| Mô tả | Là quản trị hệ thống, tôi muốn sửa tên, logo, thông tin liên hệ và tài khoản nhận tiền của công ty, để trang khách, email và trang tra cứu đơn luôn hiện đúng. |
| Sự kiện kích hoạt | Quản trị mở "Cài đặt chung → Thông tin website". |
| Điều kiện tiên quyết | Có quyền setting-view để xem, setting-edit để sửa. |
| Luồng sự kiện chính | 1. Hệ thống hiển thị: tên website, SĐT, email, giờ làm việc, địa chỉ văn phòng, logo, favicon và thông tin chuyển khoản (ngân hàng, số tài khoản, chủ tài khoản). 2. Quản trị sửa thông tin, chọn ngân hàng trong danh sách có sẵn, tải logo, favicon và bấm "Lưu thông tin". 3. Hệ thống (PATCH /admin/setting/website-info) kiểm tra tên website bắt buộc, lưu ảnh lên Cloudinary, lưu thông tin kèm người sửa (chủ tài khoản lưu chữ in hoa không dấu) và báo "Đã lưu thông tin website". 4. Từ lần mở tiếp theo, trang khách, trang Đặt tour thành công, trang Tra cứu đơn (UC06) và email (UC10) dùng thông tin mới, kể cả số tài khoản nhận tiền. |
| Luồng ngoại lệ | 1a. Tài khoản chỉ có setting-view: form ở chế độ chỉ xem, không có nút lưu. 3a. Tên website trống: báo "Nhập tên website", chưa lưu. 3b. Đã chọn ngân hàng mà thiếu số tài khoản hoặc chủ tài khoản: báo lỗi tại ô nhập, chưa lưu. |
| Kết quả sau xử lý | Thông tin website và tài khoản nhận tiền được cập nhật, lưu người sửa. |
| Quy tắc nghiệp vụ | R15, R19 (thông tin chuyển khoản), R20 |

### 5.27. UC27 – Xem danh sách đăng ký nhận tin

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC27 |
| Tên use case | Xem danh sách đăng ký nhận tin |
| Tác nhân | Quản trị hệ thống |
| Mức độ ưu tiên | Có thể có |
| Mô tả | Là quản trị hệ thống, tôi muốn xem, xuất danh sách email đăng ký nhận tin và xóa email của khách xin ngừng nhận tin, để gửi bản tin bằng công cụ email marketing bên ngoài. |
| Sự kiện kích hoạt | Quản trị mở mục "Đăng ký nhận tin". |
| Điều kiện tiên quyết | Có quyền contact-view; xóa email cần thêm contact-delete. |
| Luồng sự kiện chính | 1. Hệ thống (GET /admin/contact/list) hiển thị email và thời điểm đăng ký, mới nhất trước, có phân trang. 2. Quản trị tìm theo email. 3. Quản trị bấm "Xuất CSV"; trình duyệt tải file gồm email và ngày đăng ký (mở được bằng Excel). 4. Khi khách xin ngừng nhận tin, quản trị bấm "Xóa" ở dòng email và xác nhận; hệ thống (PATCH /admin/contact/delete/{id}) xóa mềm email đó, lưu người xóa và thời điểm, bỏ khỏi danh sách và file CSV. |
| Luồng ngoại lệ | 1a. Chưa có email nào: bảng báo "Chưa có đăng ký". 4a. Tài khoản không có contact-delete: không thấy nút "Xóa"; gọi thẳng API thì hệ thống từ chối. \*a. Người không có contact-view mở trang: hệ thống từ chối. |
| Kết quả sau xử lý | Quản trị có danh sách email nhận tin; email bị xóa (nếu có) được đánh dấu xóa mềm kèm người xóa, không xóa hẳn khỏi CSDL. |
| Quy tắc nghiệp vụ | R01 (gửi bản tin hàng loạt nằm ngoài hệ thống), R20 (xóa mềm, lưu người xóa) |

### 5.28. UC28 – Tự chuyển đơn đã qua ngày về sang "Hoàn thành"

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC28 |
| Tên use case | Tự chuyển đơn đã qua ngày về sang "Hoàn thành" |
| Tác nhân | Bộ hẹn giờ |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là công ty, tôi muốn đơn đã đi tour xong tự chuyển sang "Hoàn thành", để danh sách đơn đang xử lý gọn và không ai phải bấm tay (chốt 26/11/2026). |
| Sự kiện kích hoạt | Job hằng ngày của Bộ hẹn giờ chạy lúc đầu ngày, cùng lượt với email nhắc lịch và email nhắc trả phần còn lại. |
| Điều kiện tiên quyết | Có đơn đang "Đã xác nhận". |
| Luồng sự kiện chính | 1. Hệ thống tìm các đơn đang "Đã xác nhận". 2. Với từng đơn, hệ thống lấy ngày về của mọi lịch khởi hành trong đơn và chọn ngày về muộn nhất. 3. Nếu ngày về muộn nhất trước hôm nay, hệ thống chuyển đơn sang "Hoàn thành" với điều kiện đơn vẫn đang "Đã xác nhận". 4. Hệ thống ghi lịch sử trạng thái, người thực hiện là Bộ hẹn giờ. Ví dụ đơn OD2611140019 đi Mù Cang Chải về ngày 19/11/2026 thì lượt chạy ngày 20/11 chuyển đơn sang "Hoàn thành", ghi "Tự chuyển Hoàn thành: đã qua ngày về 19/11/2026". |
| Luồng ngoại lệ | 1a. Đơn ở trạng thái khác (ví dụ còn "Chờ xác nhận") dù đã qua ngày về: không đổi, để nhân viên bán hàng kiểm tra và xử lý. 3a. Đơn nhiều lịch, còn ít nhất một lịch chưa về: chưa chuyển, chờ lượt chạy sau. 3b. Đơn vừa đổi trạng thái trước bước 3 (ví dụ nhân viên hủy): bỏ qua đơn đó. |
| Kết quả sau xử lý | Đơn đã đi về chuyển "Hoàn thành"; trang quản trị không còn nút chuyển tay. |
| Quy tắc nghiệp vụ | R20 (lưu lịch sử đổi trạng thái); vòng đời trạng thái đơn ở cuối mục 1 |

### 5.29. UC29 – Đổi lịch hoặc bớt khách của đơn

| Thuộc tính | Nội dung |
| --- | --- |
| Mã use case | UC29 |
| Tên use case | Đổi lịch hoặc bớt khách của đơn |
| Tác nhân | Nhân viên bán hàng; Hệ thống email |
| Mức độ ưu tiên | Nên có |
| Mô tả | Là nhân viên bán hàng, tôi muốn chuyển đơn của khách sang lịch khác của cùng tour, hoặc bớt người khi khách vẫn đi ngày cũ, để khách không phải hủy đơn và đặt lại từ đầu (chốt 26/11/2026). |
| Sự kiện kích hoạt | Khách gọi điện hoặc nhắn Zalo xin đổi ngày đi hoặc bớt người (thường lộ ra khi gọi xác nhận, UC17 luồng 2c); hoặc công ty sắp hủy một lịch và khách chọn đi ngày khác (UC19 bước 8). |
| Điều kiện tiên quyết | Có quyền order-cancel; đơn đang "Chờ thanh toán", "Chờ xác nhận" hoặc "Đã xác nhận", chưa đến ngày khởi hành và không có yêu cầu hủy đang chờ duyệt. |
| Luồng sự kiện chính | Đổi lịch: 1. Nhân viên mở chi tiết đơn (UC16) và bấm "Đổi lịch". 2. Hệ thống liệt kê các lịch khác của cùng tour đang mở bán, còn hạn nhận đặt, kèm số chỗ còn và giá bán. 3. Nhân viên chọn lịch mới và điểm khởi hành; hệ thống hiển thị tổng tiền mới theo giá lịch mới, số đã trả, số còn lại hoặc số dư được hoàn, hạn trả phần còn lại theo ngày đi mới (R15). 4. Nhân viên bấm "Xác nhận đổi lịch". 5. Trong cùng một thao tác, hệ thống trừ chỗ trên lịch mới bằng lệnh trừ có điều kiện và trả chỗ cho lịch cũ; giữ mã đơn, trạng thái đơn, hành khách và các khoản đã trả; phí 0%. 6. Hệ thống cập nhật giá, tổng tiền, mức cọc, hạn trả theo lịch mới, ghi lịch sử "Đổi lịch 20/12 → 27/12" kèm người thực hiện và gửi email cho khách (UC10). |
| Luồng ngoại lệ | 1a. Bớt khách, vẫn đi lịch cũ: nhân viên bấm "Bớt khách" và chọn số người còn lại (ít nhất 1 người lớn). Hệ thống tính phí R17 chỉ trên phần tiền của người bớt theo số ngày còn lại, hủy đơn cũ, tạo đơn mới cho số người còn lại với giá của đơn cũ, chuyển sang đơn mới số đã trả trừ phí (không qua ngân hàng), giữ hành khách còn lại, trả chỗ của người bớt và gửi email cho khách. Ví dụ đơn 2 người lớn + 1 trẻ em đã cọc 12.495.000 ₫, giá người lớn 6.500.000 ₫, bớt 1 người lớn khi còn 23 ngày: phí 10% = 650.000 ₫; đơn mới 11.350.000 ₫ nhận 11.845.000 ₫ nên đã trả đủ, dư 495.000 ₫ được hoàn. 1b. Khách muốn thêm người: không làm ở đây; tạo thêm một đơn hộ cho người đi thêm (UC18). 2a. Không còn lịch nào khác còn chỗ: báo "Không còn lịch phù hợp", đơn giữ nguyên. 5a. Lịch mới vừa hết chỗ vì khách khác đặt trước: báo lỗi, không trả chỗ lịch cũ, đơn giữ nguyên (R14). 6a. Lịch mới đắt hơn: số còn lại tăng, khách trả thêm như phần còn lại (UC05, UC21); trạng thái thanh toán tính lại theo số đã trả so với tổng mới. Lịch mới đi trong 10 ngày tới thì số còn lại phải trả ngay, hạn là hết ngày đổi lịch. 6b. Lịch mới rẻ hơn và số đã trả vượt tổng mới: hệ thống tạo yêu cầu hoàn phần dư cho kế toán (UC22). 6c. Lịch cũ đã chốt đoàn và đã gửi danh sách cho nhà cung cấp: nhân viên bán hàng báo điều hành bớt tên ở lịch cũ (ngoài hệ thống). |
| Kết quả sau xử lý | Đơn nằm ở lịch mới (hoặc đơn mới thay đơn cũ khi bớt khách); số chỗ của các lịch đúng; tiền khách đã trả được giữ, khoản dư (nếu có) chuyển cho kế toán hoàn. |
| Quy tắc nghiệp vụ | R09, R14, R15, R17, R18, R20 |

## 6. Activity diagram

Năm sơ đồ hoạt động cho các luồng nghiệp vụ chính, chia làn theo tác nhân. File nguồn nằm ở `UML/activity/*.puml`.

**Hình 6.1. ACT-01 – Đặt tour (UC04)**

![ACT-01 Đặt tour](uml/activity/ACT-01-dat-tour.png)

Vòng lặp giữ chỗ chạy qua từng lịch khởi hành trong đơn; chỉ cần một lịch thiếu chỗ là toàn bộ chỗ vừa giữ được trả lại và đơn không được tạo (R14).

**Hình 6.2. ACT-02 – Thanh toán trực tuyến (UC05)**

![ACT-02 Thanh toán trực tuyến](uml/activity/ACT-02-thanh-toan.png)

Hệ thống chỉ tin kết quả có chữ ký hợp lệ, ghi nhận mỗi giao dịch một lần, và xử lý trường hợp tiền về sau khi đơn đã hết hạn (R16).

**Hình 6.3. ACT-03 – Hủy đơn quá hạn giữ chỗ (UC09)**

![ACT-03 Hủy đơn quá hạn giữ chỗ](uml/activity/ACT-03-huy-don-qua-han.png)

Bước "chuyển sang Hết hạn chỉ khi vẫn Chờ thanh toán" tránh hủy nhầm đơn vừa được thanh toán đúng lúc hẹn giờ chạy.

**Hình 6.4. ACT-04 – Xác nhận đơn và cập nhật hành khách (UC17)**

![ACT-04 Xác nhận đơn](uml/activity/ACT-04-xac-nhan-don.png)

**Hình 6.5. ACT-05 – Hủy đơn và hoàn tiền (UC07, UC19, UC22)**

![ACT-05 Hủy đơn và hoàn tiền](uml/activity/ACT-05-huy-don-hoan-tien.png)

## 7. Sequence diagram

Tám sơ đồ tuần tự, mỗi sơ đồ ứng với một Use Case (riêng SEQ-02 là tình huống hai khách tranh chỗ cuối của UC04). Tên mỗi đối tượng viết theo dạng `:TênLớp`, đúng tên lớp trong class diagram: giao diện (boundary) lấy từ CLS-03, Controller và Service từ CLS-04, CLS-05, thực thể (entity) từ CLS-01, CLS-02. Mỗi thông điệp giữa hai đối tượng là tên một phương thức của lớp nhận, kèm tham số như trong class diagram; mũi tên nét đứt là giá trị trả về. File nguồn nằm ở `UML/sequence/*.puml`.

**Hình 7.1. SEQ-01 – Đặt tour (UC04)**

![SEQ-01 Đặt tour](uml/sequence/SEQ-01-dat-tour.png)

**Hình 7.2. SEQ-02 – Hai khách cùng đặt chỗ cuối cùng của một lịch khởi hành**

![SEQ-02 Hai khách cùng đặt chỗ cuối của một lịch khởi hành](uml/sequence/SEQ-02-tranh-cho-cuoi.png)

Trả lời câu thầy hỏi: việc "kiểm tra còn chỗ" và "trừ chỗ" được gộp thành một lệnh duy nhất trong CSDL, nên hai yêu cầu đến cùng lúc vẫn được xử lý lần lượt. Người được ghi nhận trước giữ chỗ trong 15 phút; người sau nhận "Hết chỗ". Nếu người trước không thanh toán, chỗ được trả lại (SEQ-04).

**Hình 7.3. SEQ-03 – Thanh toán trực tuyến (UC05)**

![SEQ-03 Thanh toán trực tuyến](uml/sequence/SEQ-03-thanh-toan.png)

**Hình 7.4. SEQ-04 – Hủy đơn quá hạn giữ chỗ (UC09)**

![SEQ-04 Hủy đơn quá hạn](uml/sequence/SEQ-04-huy-don-qua-han.png)

**Hình 7.5. SEQ-05 – Xác nhận đơn và cập nhật hành khách (UC17)**

![SEQ-05 Xác nhận đơn](uml/sequence/SEQ-05-xac-nhan-don.png)

**Hình 7.6. SEQ-06 – Hủy đơn hoặc gửi yêu cầu hủy (UC07)**

![SEQ-06 Hủy đơn hoặc gửi yêu cầu hủy](uml/sequence/SEQ-06-huy-don.png)

**Hình 7.7. SEQ-07 – Duyệt hủy đơn (UC19)**

![SEQ-07 Duyệt hủy đơn](uml/sequence/SEQ-07-duyet-huy-don.png)

**Hình 7.8. SEQ-08 – Hoàn tiền (UC22)**

![SEQ-08 Hoàn tiền](uml/sequence/SEQ-08-hoan-tien.png)
