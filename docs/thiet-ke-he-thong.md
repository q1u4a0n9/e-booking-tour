# Thiết kế hệ thống – E-Booking Tour

> **Bản chụp ngày 12/12/2026** (bản sửa số 147) xuất từ Claude Docs để nộp kèm mã nguồn. Bản gốc, luôn mới nhất: https://claude.ai/code/artifact/3e5c62fc-6bfd-412a-a1ca-dfae1fc0993e . Khi hai bản khác nhau thì theo bản gốc. Ảnh sơ đồ chép từ thư mục `UML/` của báo cáo vào `docs/uml/`.

Tài liệu thiết kế cho tiến độ lần 2, xây dựng từ Doc. Hình vẽ bằng PlantUML, file nguồn nằm trong UML/class, UML/database, UML/architecture.

## 1. Class diagram

Hệ thống có 18 lớp thực thể và 2 lớp cha trừu tượng (BaseEntity, AuditableEntity). Sơ đồ tổng quát (mục 1.1) cho thấy toàn bộ thực thể và quan hệ; chi tiết vẽ thành hai sơ đồ (nghiệp vụ tour – đơn hàng và tài khoản – hệ thống), cộng một sơ đồ lớp giao diện (Boundary) dùng trong sequence diagram, hai sơ đồ lớp thiết kế Controller – Service – Entity theo mẫu của thầy và một sơ đồ Enum. Bản gộp toàn bộ lớp trong một hình nằm ở Phụ lục. Tên lớp và thuộc tính viết bằng tiếng Anh để khớp với tên model trong code.

### 1.1. Sơ đồ lớp tổng quát

Sơ đồ gồm 18 lớp thực thể chia ba nhóm và toàn bộ quan hệ giữa chúng; thuộc tính được ẩn để dễ nhìn, xem đầy đủ ở mục 1.2 và 1.3. Hình có thêm quan hệ giữa tài khoản nhân viên và các bản ghi họ xử lý: tạo, sửa tour; ghi nhận thanh toán; duyệt hủy; hoàn tiền.

**Hình 1.1. CLS-00 – Sơ đồ lớp tổng quát**

![CLS-00](uml/class/CLS-00-tong-quat.png)

### 1.2. Sơ đồ lớp thực thể nghiệp vụ

**Hình 1.2. CLS-01 – Tour, lịch khởi hành, đơn đặt tour**

![CLS-01](uml/class/CLS-01-thuc-the-nghiep-vu.png)

- **Tour – Departure (1 – nhiều):** mỗi tour có nhiều lịch khởi hành; giá và số chỗ nằm ở Departure (R04). `seats` là tổng số chỗ, `stock` là số chỗ còn lại, tính chung cho người lớn và trẻ em (em bé không chiếm chỗ). Mỗi lịch có phương tiện chiều đi, chiều về (TransportLeg) và ghi chú riêng.
- **Order ◆ OrderItem, Order ◆ StatusHistory (hợp thành):** dòng đơn và lịch sử trạng thái chỉ tồn tại cùng đơn. OrderItem lưu bản sao tên tour, ngày đi và giá lúc đặt (R09).
- **Order – Passenger, Payment, CancelRequest (1 – nhiều):** hành khách được nhập sau khi gọi xác nhận (R12); mỗi lần trả tiền là một Payment (cọc, trả đủ, phần còn lại); một yêu cầu hủy được duyệt sinh ra tối đa một Refund; Refund cũng có thể sinh ra không qua yêu cầu hủy, khi tiền về sau lúc đơn đã hết hạn mà hết chỗ (R16).

Mỗi hành khách gắn với lịch khởi hành mình đi (Passenger – Departure), vì một đơn có thể gồm nhiều lịch và danh sách đoàn xuất theo từng lịch. Mỗi lịch có danh sách điểm đón áp dụng (Departure – City), là tập con các điểm khởi hành của tour. Các thuộc tính trạng thái dùng kiểu Enum ở Hình 1.7.

### 1.3. Sơ đồ lớp tài khoản và hệ thống

**Hình 1.3. CLS-02 – Tài khoản, phân quyền, cấu hình**

![CLS-02](uml/class/CLS-02-tai-khoan-he-thong.png)

Mỗi tài khoản nhân viên thuộc đúng một nhóm quyền; `can(permission)` là điểm kiểm tra quyền duy nhất cho mọi thao tác phía server. Hai lớp cha trừu tượng gom các trường dùng chung: BaseEntity (id, createdAt, updatedAt – sinh từ timestamps: true) và AuditableEntity (thêm người tạo, sửa, xóa và xóa mềm). Category, Tour, Departure, Order, AccountAdmin, Role, Contact kế thừa AuditableEntity; Passenger, Payment, CancelRequest, Refund, ForgotPassword, SettingWebsiteInfo kế thừa BaseEntity (R20). Các hàm findById, findOne, find, create, save của BaseEntity là hàm có sẵn của Mongoose Model, được ghi ra để sequence diagram gọi đúng tên.

`ForgotPassword.otp` chỉ lưu chuỗi băm bcrypt của mã 6 số, không lưu mã thô; `createdAt` dùng để chặn gửi lại mã trong 60 giây. `SettingWebsiteInfo` chỉ có một bản ghi: `current()` đọc qua bộ nhớ tạm 60 giây, dùng chung cho trang web và email; `clearCache()` được gọi ngay khi quản trị lưu thông tin mới (UC26).

### 1.4. Sơ đồ lớp giao diện (Boundary) và Controller

**Hình 1.4. CLS-03 – Giao diện (Boundary) và Controller**

![CLS-03](uml/class/CLS-03-boundary-controller.png)

Mỗi đối tượng trong sequence diagram mang đúng tên một lớp: giao diện lấy từ sơ đồ này, Controller và Service từ CLS-04, CLS-05, thực thể từ CLS-01, CLS-02. Phương thức của lớp giao diện là thao tác của người dùng (ví dụ `bookNow`, `submit`), còn nhãn trên mũi tên cho biết giao diện gọi hàm nào của Controller. Phương thức của Controller và Service xem ở mục 1.7.

### 1.5. Mô tả các lớp thực thể

| Lớp | Tên tiếng Việt | Vai trò | Use Case |
| --- | --- | --- | --- |
| Category | Danh mục tour | Phân loại tour theo cây cha – con | UC01, UC14 |
| Tour | Tour | Nội dung chung: danh mục, lịch trình, ảnh, điểm khởi hành, điểm đến, trong nước hay nước ngoài | UC01, UC02, UC15 |
| ScheduleDay | Ngày lịch trình | Một ngày trong lịch trình tour | UC02, UC15 |
| Departure | Lịch khởi hành | Ngày đi, giá theo 3 loại khách, số chỗ tính chung, phương tiện; giữ và trả chỗ | UC04, UC09, UC15.1 |
| City | Thành phố | Điểm khởi hành | UC01, UC03 |
| Order | Đơn đặt tour | Thông tin liên hệ, tiền, trạng thái, hạn giữ chỗ | UC04–UC07, UC16–UC19, UC29 |
| OrderItem | Dòng đơn | Một lịch khởi hành trong đơn, kèm số khách và giá chốt | UC04 |
| StatusHistory | Lịch sử trạng thái | Ai đổi trạng thái đơn, lúc nào | UC09, UC17, UC19, UC28, UC29 |
| Passenger | Hành khách | Thông tin từng người đi tour | UC17, UC20 |
| Payment | Giao dịch thanh toán | Mỗi lần thu tiền online hoặc tại văn phòng | UC05, UC21 |
| CancelRequest | Yêu cầu hủy | Yêu cầu của khách hoặc công ty hủy lịch, kèm phí | UC07, UC19 |
| Refund | Khoản hoàn tiền | Số tiền phải hoàn và kết quả hoàn | UC22 |
| AccountAdmin | Tài khoản nhân viên | Đăng nhập, thuộc một nhóm quyền | UC11–UC13, UC24 |
| Role | Nhóm quyền | Danh sách quyền của một vai trò | UC25 |
| ForgotPassword | Mã OTP | OTP 6 số lưu dạng băm, tự hết hạn sau 5 phút | UC12 |
| SettingWebsiteInfo | Thông tin website | Tên, logo, liên hệ, giờ làm việc và tài khoản nhận chuyển khoản hiển thị trên web, email | UC06, UC10, UC26 |
| Contact | Đăng ký nhận tin | Email khách đăng ký | UC08, UC27 |
| TransportLeg | Chặng phương tiện | Phương tiện chiều đi hoặc về của một lịch: loại, số hiệu, giờ đi, giờ đến | UC02, UC15.1 |
| BaseEntity | Thực thể cơ sở (lớp trừu tượng) | id, createdAt, updatedAt cho mọi tài liệu lưu trong collection | – |
| AuditableEntity | Thực thể có kiểm soát (lớp trừu tượng) | Thêm người tạo, sửa, xóa và xóa mềm, khôi phục | UC14, UC15, UC24, R20 |

### 1.6. Các giá trị trạng thái

| Kiểu | Giá trị trong code | Ý nghĩa |
| --- | --- | --- |
| OrderStatus | pending\_payment, pending\_confirm, confirmed, completed, expired, cancelled | Chờ thanh toán, Chờ xác nhận, Đã xác nhận, Hoàn thành, Hết hạn, Đã hủy |
| PaymentStatus | unpaid, deposit, paid, refunded | Chưa thanh toán, Đã cọc, Đã thanh toán, Đã hoàn tiền |
| DepartureStatus | open, full, closed, cancelled | Mở bán, Hết chỗ, Đã chốt đoàn, Đã hủy. Nhãn "Hết hạn đặt" (lịch mở bán đã qua hạn nhận đặt) được tính từ ngày, không phải giá trị lưu trong CSDL |
| CancelRequest.status | pending, approved, rejected | Chờ duyệt, Đã duyệt, Từ chối |
| Refund.status | pending, done | Chờ hoàn, Đã hoàn |
| Payment.status (TransactionStatus) | success, failed | Giao dịch thành công, Thất bại |

### 1.7. Sơ đồ lớp thiết kế Controller – Service – Entity

Theo mẫu thầy gửi, mỗi chức năng có một Controller (màu tím) gọi Service (màu xanh lá), Service đọc ghi Entity (màu vàng); mũi tên nét đứt là quan hệ phụ thuộc. Entity ở đây chỉ ghi tên, thuộc tính đầy đủ xem Hình 1.2 và 1.3. Tách thành hai sơ đồ cho dễ đọc.

**Hình 1.5. CLS-04 – Phân hệ khách hàng**

![CLS-04](uml/class/CLS-04-controller-service-khach-hang.png)

**Hình 1.6. CLS-05 – Phân hệ quản trị**

![CLS-05](uml/class/CLS-05-controller-service-quan-tri.png)

Một số Service dùng chung cho cả hai phân hệ: `DepartureService` (khách giữ chỗ, nhân viên mở lịch), `PaymentService` (khách trả online, kế toán ghi nhận tiền mặt), `CancelService` (khách gửi yêu cầu, nhân viên duyệt) và `EmailService`. Mỗi sơ đồ chỉ vẽ các phương thức phân hệ đó dùng. Bộ hẹn giờ có hai lớp Job: ExpireHoldJob (CLS-04, mỗi phút, UC09) và DailyOrderJob (CLS-05, đổi tên từ DailyReminderJob ngày 26/11/2026, chạy mỗi ngày): sendReminders() gọi OrderService.sendRemainingReminders() và sendTripReminders(), completeFinishedOrders() gọi OrderService.completeFinishedOrders() để chuyển đơn đã qua ngày về sang "Hoàn thành" (UC28).

Cách đọc tên và tham số trong CLS-05:

- **Tham số chung:** `actor` là tài khoản đang thao tác (để ghi người tạo, sửa, xóa); `id` bỏ trống là tạo mới, có `id` là sửa. `createPage()`, `editPage()` chỉ mở trang form (GET). Hàm phụ nạp dữ liệu cho ô chọn không vẽ.
- **CatalogService** phục vụ cả danh mục và tour: hàm có chữ Category (`softDeleteCategory`, `restoreCategory`, `destroyCategory`) là của danh mục; `softDelete`, `restore`, `destroy` là của tour.
- **Tạo lịch khởi hành:** `DepartureController` gọi `create` khi thêm một lịch, gọi `createBulk` khi có `repeatUntil`: hệ thống tự sinh các ngày lặp lại mỗi tuần từ `departureDate` đến `repeatUntil`, tối đa 30 lịch. Ngày đi sớm nhất là hôm nay + 3 ngày (trong nước) hoặc + 15 ngày (nước ngoài), tính bằng earliestDepartureDate(domestic), để hạn nhận đặt còn ở tương lai (R07).
- **Đăng nhập và quên mật khẩu:** `login` trả cả token và tài khoản để controller mở mục menu đầu tiên nhóm được xem (UC11). Sau khi nhập đúng OTP, `createResetToken` mở phiên tạm: JWT 10 phút trong cookie httpOnly `resetToken`, ký bằng `JWT_SECRET` cộng chuỗi băm mật khẩu hiện tại nên chỉ dùng được một lần; middleware `verifyResetToken` dùng `findAccountByResetToken` để biết tài khoản nào đang đặt lại mật khẩu (UC12).
- **Ảnh:** kiểm tra dữ liệu và nghiệp vụ xong mới gọi `UploadService`, nên form sai không để lại ảnh rác. `resolveImage` (một ảnh) và `resolveImages` (album có thứ tự) quyết định giữ ảnh cũ, bỏ hay tải ảnh mới.
- **Tour.hasOrders():** đúng khi có đơn chứa một lịch khởi hành của tour, tính cả đơn đã hủy, đã hết hạn (R08).

Phía khách (CLS-04):

- **Trang chủ:** `TourService.home()` trả điểm khởi hành, điểm đến cho ô tìm kiếm, ưu đãi giờ chót và mỗi danh mục gốc một khối tour. Giá "từ", ngày đi, số chỗ của thẻ tour lấy bằng `DepartureService.openByTours`, một truy vấn cho mọi tour, với điều kiện `Departure.bookableFilter(now)` (giống `isBookable(now)`).
- **Tìm kiếm:** `TourService.search(query)` trả `{ tours, pagination, category, path, values, sort, cities, destinations }`. Khách gõ không dấu ("da nang") thì tìm thêm trong `slug`, khớp từ đầu mỗi tiếng.
- **Menu, footer:** middleware gọi `Category.activeTree()` cho mọi trang khách; cây danh mục nhớ tạm 60 giây và được xóa ngay khi quản trị sửa danh mục.
- **Chi tiết tour:** `listOpen(tourId)` trả các lịch từ hôm nay, trừ lịch đã hủy; chỉ lịch `isBookable(now)` có nút đặt. "Đặt ngay" gửi kèm điểm khởi hành và số khách để trang đặt tour điền sẵn.
- **Giỏ hàng:** `DepartureService.cartDetail(items)` chỉ nhận `departureId`, `locationFrom`, `adult`, `children`, `baby` (tối đa 30 dòng), giá luôn lấy từ CSDL; trả `{ items, notices }` để báo khách những gì đã đổi. Lý do không đặt được viết ở một chỗ (`unavailableReason`, gồm tour ngừng bán) để bước tạo đơn dùng lại.
- **Đăng ký nhận tin:** `ContactService.subscribe(email)` trả `{ contact, restored }`; `restored` đúng khi khôi phục email từng bị xóa.

**Hình 1.7. CLS-06 – Các kiểu liệt kê (Enum)**

![CLS-06](uml/class/CLS-06-enum.png)

17 Enum này là giá trị hợp lệ của các trường trạng thái; trong Mongoose chúng được khai báo bằng thuộc tính `enum` của schema (mục 2.6), nên CSDL tự từ chối giá trị lạ.

## 2. Thiết kế cơ sở dữ liệu

Cơ sở dữ liệu là MongoDB (MongoDB Atlas), truy cập qua Mongoose theo cách tiếp cận Code First (mục 2.6), gồm 14 collection. Dòng đơn và lịch sử trạng thái được nhúng trong đơn; hành khách, giao dịch, yêu cầu hủy và hoàn tiền tách thành collection riêng.

### 2.1. Sơ đồ quan hệ các collection

**Hình 2.1. DB-01 – Sơ đồ quan hệ các collection**

![DB-01](uml/database/DB-01-so-do-collection.png)

Ba collection không liên kết với collection khác nên không vẽ trong hình: `forgot-password`, `setting-website-info`, `contacts`.

### 2.2. Nhúng hay tham chiếu

| Dữ liệu | Cách lưu | Lý do |
| --- | --- | --- |
| Dòng đơn (`orders.items`) | Nhúng | Luôn đọc cùng đơn, không sửa riêng; lưu bản sao giá lúc đặt (R09) |
| Lịch sử trạng thái (`orders.history`) | Nhúng | Chỉ thêm vào, vài chục bản ghi mỗi đơn |
| Lịch trình từng ngày (`tours.schedules`) | Nhúng | Thuộc về tour, hiển thị cùng tour |
| Lịch khởi hành (`departures`) | Collection riêng | Số chỗ bị nhiều đơn cùng trừ; cần cập nhật nguyên tử trên một document nhỏ |
| Hành khách (`passengers`) | Collection riêng | Chứa CCCD, hộ chiếu; tách ra để phân quyền xem riêng (L6) và xuất danh sách đoàn theo lịch |
| Giao dịch, yêu cầu hủy, hoàn tiền | Collection riêng | Kế toán lọc và thống kê độc lập với đơn; mã giao dịch cần index unique |
|  |  |  |

### 2.3. Mô tả các collection chính

**departures** – lịch khởi hành

| Trường | Kiểu | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| code | String | Có | Mã lịch = mã tour + ngày đi (ví dụ HG001-201226), unique trong các lịch chưa xóa |
| tourId | ObjectId | Có | Tham chiếu `tours` |
| departureDate, returnDate | Date | Có | Ngày đi, ngày về |
| bookingDeadline | Date | Có | Hạn nhận đặt: 23:59 giờ Việt Nam của ngày đi trừ 3 ngày (trong nước) hoặc 15 ngày (nước ngoài) (R07) |
| priceAdult, priceChildren, priceBaby | Number | Có | Giá gốc (VND) |
| priceNewAdult, priceNewChildren, priceNewBaby | Number | Không | Giá bán khi giảm giá, thấp hơn giá gốc; null là không giảm |
| seats | Number | Có | Tổng số chỗ (người lớn + trẻ em; em bé không chiếm chỗ), bằng số chỗ công ty đã giữ với hãng bay, khách sạn, nhà xe trước khi mở bán (việc giữ chỗ và xuất vé làm ngoài hệ thống) |
| stock | Number | Có | Số chỗ còn lại, không bao giờ âm. Sửa số chỗ thì cộng hoặc trừ seats và stock cùng một lượng, với điều kiện stock ≥ số chỗ bớt, nên không bao giờ thấp hơn số đã đặt |
| locations | ObjectId\[\] | Có | Điểm khởi hành áp dụng (`cities`) |
| status | String | Có | open, full, closed, cancelled |
| createdBy, updatedBy | ObjectId | Có | Nhân viên tạo, sửa |
| deleted, deletedBy, deletedAt | Boolean, ObjectId, Date | Khi đã xóa | Xóa mềm lịch tạo nhầm (thùng rác), chỉ khi chưa ai giữ chỗ và chưa có đơn |
| outbound, inbound | Object | Không | Phương tiện chiều đi, chiều về: type (xe khách, máy bay…), code (số hiệu chuyến), departTime, arriveTime, from, to |
| meetingPoint | String | Không | Điểm tập trung, ví dụ sân bay Nội Bài, ga quốc nội T1; in vào email nhắc lịch D−2 và tin Zalo mẫu (chốt 27/11/2026) |
| meetingTime | String | Không | Giờ tập trung dạng HH:mm, thường trước giờ đi chiều đi 30 phút (xe, tàu) hoặc 90 phút (máy bay) |
| note | String | Không | Ghi chú riêng của lịch (ví dụ tự túc bữa ăn chiều ngày 3) |

**orders** – đơn đặt tour

| Trường | Kiểu | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| code | String | Có | Mã đơn, unique |
| fullName, phone, email | String | Có | Người liên hệ (R12) |
| address, note | String | Không | Địa chỉ, yêu cầu thêm (kể cả phòng đơn) |
| items | Array | Có | departureId, tourName, departureDate, locationFromId, quantityAdult/Children/Baby, priceAdult/Children/Baby |
| subTotal, total | Number | Có | Tổng tiền tính ở server |
| paymentMethod | String | Có | vnpay, zalopay, bank, cash |
| paymentType | String | Có | full, deposit |
| depositAmount, paidAmount | Number | Có | Tiền cọc 70% tổng tiền (nếu có; chốt 26/11/2026, trước đó 30%), số đã thu |
| paymentStatus | String | Có | unpaid, deposit, paid, refunded |
| status | String | Có | pending\_payment, pending\_confirm, confirmed, completed, expired, cancelled |
| holdExpiresAt | Date | Khi chờ thanh toán | Hạn giữ chỗ 15 phút / 24 giờ |
| remainingDueDate | Date | Khi đã cọc | Hạn trả phần còn lại (ngày đi trừ 10 ngày, đổi ngày 26/11/2026 để thu đủ trước chốt đoàn); quá hạn được trả đến hết ngày hôm sau (ngày đi −9), sau đó nhân viên hủy đơn (R15); đổi lịch (UC29) thì tính lại theo ngày đi mới |
| remindEmailAt | Date | Không | Lúc Bộ hẹn giờ gửi email nhắc trả phần còn lại (ngày đi −13), để không gửi trùng; email ghi số còn lại, hạn trả, liên kết thanh toán online và thông tin chuyển khoản (ngân hàng, số tài khoản, chủ tài khoản lấy từ setting-website-info, nội dung là mã đơn) (R15, R19) |
| agreedTerms | Boolean | Có | Đã đồng ý điều khoản |
| history | Array | Có | fromStatus, toStatus, note, actorId, createdAt; kind (status, note, email, remind, zalo; zalo khi nhân viên sao chép tin Zalo mẫu), channel (call, zalo, email, sms) và result (promise, noanswer, cancel, other) khi nhân viên ghi nhận đã nhắc trả tiền |
| createdBy | ObjectId | Không | Nhân viên tạo hộ (UC18) |
| passengerInfoLater | Boolean | Có | true khi khách tích "Nhân viên liên hệ lấy thông tin"; nhân viên nhập hành khách ở UC17 |

**passengers, payments, cancel-requests, refunds**

| Collection | Trường chính | Ghi chú |
| --- | --- | --- |
| passengers | orderId, departureId, fullName, gender, birthday, type, idNumber, passportNumber, passportExpiry, nationality | type tính từ ngày sinh và ngày đi (R06) |
| payments | orderId, gateway, transactionCode, kind (deposit/full/remaining/transfer), amount, status, paidAt, recordedBy | recordedBy có giá trị khi kế toán ghi nhận tiền mặt, chuyển khoản; kind transfer là số chuyển từ đơn cũ sang đơn mới khi bớt khách (UC29), không qua ngân hàng |
| cancel-requests | orderId, source (customer/company), reason, feePercent, feeAmount, refundAmount, status, handledBy, handledAt | Phí tính theo R17 |
| refunds | orderId, cancelRequestId, amount, status, transactionCode, refundedAt, handledBy | Tạo từ UC19, UC05 (hết chỗ khi tiền về trễ), UC09 (đã nhận một phần rồi hết hạn), UC21 (tiền về khi đơn hết chỗ hoặc đã hủy) hoặc UC29 (dư sau đổi lịch, bớt khách) |

Các collection còn lại giữ cấu trúc như code hiện tại, trừ các chỗ sau (tên trường theo CLS-01, CLS-02):

- `categories`: đổi `parent` thành `parentId` (null là danh mục gốc).
- `tours`: bỏ giá, số chỗ, ngày khởi hành; đổi `category` thành `categoryId`; thêm `code` (3–10 chữ in hoa hoặc số, không đổi sau khi tạo), `destination` (điểm đến), `domestic` (trong nước hay nước ngoài, dùng tính hạn đặt R07 và yêu cầu hộ chiếu R12). `slug` = tên không dấu + mã tour nên luôn khác nhau. Không chọn ảnh đại diện thì lấy ảnh đầu của album.
- `accounts-admin`: đổi `role` từ chuỗi sang ObjectId tham chiếu `roles`.
- `forgot-password`: thêm `attempts`, `createdAt`; `otp` lưu chuỗi băm bcrypt.
- `cities`, `roles`: giữ nguyên các trường. `contacts`: `email` lưu chữ thường; thời điểm đăng ký là `createdAt`. Đăng ký lại email đã bị xóa thì khôi phục bằng một lệnh có điều kiện `deleted: true` và ghi lại `createdAt` (Mongoose cần `overwriteImmutable`).

Mô tả, lịch trình nhập bằng TinyMCE được làm sạch HTML bằng thư viện `xss` trước khi lưu, để trang khách không chạy mã lạ.

Collection `setting-website-info` thêm các trường `bankName`, `bankAccount`, `bankOwner` (chốt 26/11/2026), giờ làm việc (officeHours), người sửa (updatedBy) và thời điểm tạo, sửa. Đã chọn ngân hàng thì phải đủ số tài khoản và chủ tài khoản (lưu chữ in hoa không dấu). Thông tin chuyển khoản hiện ở trang Đặt tour thành công, trang Tra cứu đơn và email nhắc trả phần còn lại (CLS-02). Từ bankName (chọn trong 18 ngân hàng kèm mã BIN NAPAS ở config/banks.js), bankAccount, số tiền cần trả và nội dung mã đơn, hệ thống tạo mã VietQR để khách quét là đúng số tiền và nội dung (chốt 26/11/2026).

### 2.4. Index

| Collection | Index | Mục đích |
| --- | --- | --- |
| orders | `code` unique | Tra cứu đơn, không trùng mã |
| orders | `{ status: 1, holdExpiresAt: 1 }` | Bộ hẹn giờ tìm đơn quá hạn mỗi phút (UC09) |
| orders | `{ "items.departureId": 1 }` | Lấy các đơn của một lịch khi công ty hủy lịch |
| departures | `code` unique; `{ tourId: 1, departureDate: 1 }` unique; cả hai chỉ tính lịch chưa xóa (`partialFilterExpression: { deleted: false }`) | Một tour không có hai lịch trùng ngày; lịch đã xóa mềm không chiếm ngày đó |
| payments | `transactionCode` unique | Cổng thanh toán gửi lại kết quả nhiều lần vẫn chỉ ghi một lần |
| passengers | `{ departureId: 1 }`, `{ orderId: 1 }` | Xuất danh sách đoàn, xem hành khách của đơn |
| tours | code unique; slug unique | Mã tour không trùng, đường dẫn thân thiện |
| categories | `slug` unique, chỉ tính danh mục chưa xóa (partial index) | Đường dẫn thân thiện; danh mục đã xóa mềm không giữ đường dẫn mãi |
| accounts-admin | `email` unique | Đăng nhập |
| contacts | email unique, tính cả email đã xóa mềm | Không lưu trùng; đăng ký lại email đã xóa thì khôi phục bản ghi cũ (UC08) |
| forgot-password | `expireAt` TTL | OTP tự xóa sau 5 phút |

Lúc khởi động, ứng dụng gọi `syncIndexes()` để cơ sở dữ liệu đã có tự đổi sang index mới khi schema thay đổi.

### 2.5. Giữ chỗ nguyên tử và đơn nhiều dòng (R13, R14)

Mỗi dòng đơn trừ chỗ bằng **một lệnh** có điều kiện. MongoDB cập nhật một document là nguyên tử, nên hai yêu cầu đến cùng lúc không thể cùng trừ chỗ cuối:

```javascript
// models/departure.model.js: Departure.reserve(qty, session)
// qty = số người lớn + trẻ em của dòng đơn (em bé không chiếm chỗ)
const result = await Departure.updateOne(
  { _id: this._id, status: "open", deleted: false, stock: { $gte: qty } },
  { $inc: { stock: -qty } },
  { session }
);
if (result.modifiedCount === 0) return false;   // không đủ chỗ

// Vừa hết chỗ thì chuyển "Hết chỗ", cùng transaction
await Departure.updateOne(
  { _id: this._id, status: "open", stock: 0 },
  { $set: { status: "full" } },
  { session }
);
return true;
```

Đơn nhiều dòng chạy trong một transaction (MongoDB Atlas hỗ trợ): một dòng hết chỗ thì hủy transaction, mọi dòng đã trừ được hoàn lại và đơn không được tạo. Bộ hẹn giờ hủy đơn quá hạn cũng dùng lệnh có điều kiện `updateOne({ _id, status: "pending_payment" }, { status: "expired" })` rồi mới cộng trả chỗ, để không hủy nhầm đơn vừa được thanh toán.

Trả chỗ dùng `Departure.release(qty, session)` trong cùng transaction với việc đổi trạng thái đơn: cộng lại đúng số chỗ, không vượt tổng số chỗ; lịch đang "Hết chỗ" có chỗ lại thì về "Mở bán" (SEQ-04, SEQ-06, SEQ-07).

### 2.6. Cách tiếp cận Code First với Mongoose

Đề tài dùng cách tiếp cận **Code First**: cấu trúc dữ liệu được viết bằng code trong các file `models/*.model.js`, MongoDB tự tạo collection và index theo code đó. Mongoose đóng vai trò giống Entity Framework (C#) hay JPA (Java) trong sơ đồ của thầy.

|  | Code First (đề tài chọn) | Database First |
| --- | --- | --- |
| Làm gì trước | Viết class / schema trong code | Thiết kế bảng trong hệ quản trị CSDL |
| Công cụ tương ứng | Mongoose (Node.js), Entity Framework Code First, JPA | SQL Server + EF Database First, sinh code từ bảng có sẵn |
| Khi đổi cấu trúc | Sửa schema trong code, lưu lịch sử bằng Git, chạy script chuyển dữ liệu nếu cần | Sửa bảng rồi sinh lại code |
| Lý do chọn | Code đã dùng Mongoose; MongoDB không có bước tạo bảng riêng; schema vừa là tài liệu vừa kiểm tra dữ liệu | – |

Ví dụ schema lịch khởi hành, thể hiện ràng buộc bắt buộc, Enum, giá trị không âm và index trong mục 2.4:

```javascript
// models/departure.model.js
const auditPlugin = require("./plugins/audit.plugin");
const { DEPARTURE_STATUS } = require("../config/enum"); // open, full, closed, cancelled

const legSchema = new mongoose.Schema({
  type: String,          // "Xe khách", "Máy bay"...
  code: String,          // số hiệu chuyến, ví dụ VJ1831
  departTime: String,    // "05:30"
  arriveTime: String,    // "08:00"
  from: String,
  to: String
}, { _id: false });

const schema = new mongoose.Schema({
  code: { type: String, required: true },
  tourId: { type: mongoose.Schema.Types.ObjectId, ref: "Tour", required: true },
  departureDate: { type: Date, required: true },
  returnDate: { type: Date, required: true },
  bookingDeadline: { type: Date, required: true },
  priceAdult: { type: Number, required: true, min: 0 },
  priceNewAdult: { type: Number, min: 0, default: null },  // null: không giảm giá
  // ... tương tự cho Children, Baby
  seats: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 0 },
  outbound: legSchema,
  inbound: legSchema,
  meetingPoint: String,
  meetingTime: String,   // "HH:mm"
  note: String,
  locations: [{ type: mongoose.Schema.Types.ObjectId, ref: "City" }],
  status: { type: String, enum: DEPARTURE_STATUS, default: "open" }
});

schema.plugin(auditPlugin);   // kế thừa AuditableEntity

// unique chỉ với lịch chưa xóa: xóa lịch tạo nhầm rồi vẫn mở lại được ngày đó
const notDeleted = { unique: true, partialFilterExpression: { deleted: false } };
schema.index({ code: 1 }, { ...notDeleted });
schema.index({ tourId: 1, departureDate: 1 }, { ...notDeleted });

module.exports = mongoose.model("Departure", schema, "departures");
```

Hai lớp cha BaseEntity và AuditableEntity được hiện thực bằng một plugin dùng chung, thay cho việc khai báo lại `createdBy`, `updatedBy`, `deleted`… trong từng model như code hiện tại:

```javascript
// models/plugins/audit.plugin.js
const mongoose = require("mongoose");
const ref = { type: mongoose.Schema.Types.ObjectId, ref: "AccountAdmin" };

module.exports = function auditPlugin(schema) {
  schema.set("timestamps", true);          // BaseEntity: createdAt, updatedAt
  schema.add({                              // AuditableEntity
    createdBy: ref,
    updatedBy: ref,
    deleted: { type: Boolean, default: false },
    deletedBy: ref,
    deletedAt: Date
  });
  schema.methods.softDelete = function (by) {
    this.deleted = true; this.deletedBy = by; this.deletedAt = new Date();
    return this.save();
  };
  schema.methods.restore = function () {
    this.deleted = false; this.deletedBy = undefined; this.deletedAt = undefined;
    return this.save();
  };
};
```

Các model chỉ kế thừa BaseEntity (Passenger, Payment, CancelRequest, Refund, ForgotPassword, SettingWebsiteInfo) chỉ cần `{ timestamps: true }`.

Vì dữ liệu cũ đang lưu giá và số chỗ trong `tours`, khi chuyển sang thiết kế mới cần một script chạy một lần: với mỗi tour cũ, tạo một `departure` từ `departureDate`, giá và số chỗ hiện có, rồi xóa các trường đó khỏi tour.

## 3. Kiến trúc tổng thể

Hệ thống là một ứng dụng web Node.js/Express kiến trúc MVC, render giao diện phía server bằng Pug. Thiết kế thêm tầng Service giữa Controller và Model để gom nghiệp vụ giữ chỗ, thanh toán, hoàn tiền vào một chỗ. Toàn bộ ứng dụng chạy trong một Docker container trên Render, dữ liệu nằm trên MongoDB Atlas.

### 3.1. Kiến trúc phân tầng

**Hình 3.1. ARC-01 – Kiến trúc phân tầng**

![ARC-01](uml/architecture/ARC-01-phan-tang.png)

| Tầng | Nhiệm vụ | Ví dụ |
| --- | --- | --- |
| Trình bày | Hiển thị trang, giỏ hàng trong localStorage, gọi API bằng fetch | `views/client`, `views/admin`, `public/assets/js` |
| Routes | Ánh xạ đường dẫn sang controller | `routes/client/order.route.js` |
| Middlewares | Xác thực JWT trong cookie, kiểm tra quyền theo nhóm, kiểm tra dữ liệu bằng Joi, nhận ảnh bằng Multer (giữ trong bộ nhớ, tối đa 5 MB mỗi ảnh, đứng sau bước kiểm tra quyền) | `auth.middleware.js`, `requirePermission("tour-edit")` |
| Controllers | Nhận request, gọi service, trả view hoặc JSON; không chứa nghiệp vụ phức tạp | `order.controller.js` |
| Services | Nghiệp vụ: giữ chỗ trong transaction, tính tiền, cọc, phí hủy, gọi cổng thanh toán, gửi email | `BookingService.createOrder()`, `PaymentService.handleResult()` |
| Jobs | Chạy định kỳ trong cùng tiến trình | Hủy đơn quá hạn mỗi phút (ExpireHoldJob; đơn đã nhận một phần tiền thì tạo yêu cầu hoàn); mỗi ngày lúc 00:30 (DailyOrderJob): email nhắc lịch ngày đi −2 kèm giờ tập trung, điểm đón, email nhắc trả phần còn lại ngày đi −13 kèm số tài khoản và mã VietQR, tự chuyển đơn "Đã xác nhận" có ngày về của mọi lịch đã qua sang "Hoàn thành" (UC28) |
| Models | Định nghĩa schema, index, truy vấn | `models/departure.model.js` |

### 3.2. Sơ đồ thành phần và hệ thống bên ngoài

**Hình 3.2. ARC-02 – Thành phần và hệ thống bên ngoài**

![ARC-02](uml/architecture/ARC-02-thanh-phan.png)

| Hệ thống ngoài | Dùng cho | Cách kết nối |
| --- | --- | --- |
| VNPay (sandbox) | Thanh toán cọc, trả đủ, phần còn lại | Chuyển hướng có chữ ký HMAC-SHA512; nhận kết quả qua IPN (máy chủ gọi máy chủ) và Return URL |
| ZaloPay (sandbox) | Như trên | Tạo đơn qua API có MAC HMAC-SHA256; nhận callback |
| Gmail API | Email xác nhận, OTP, nhắc lịch, nhắc trả phần còn lại (ngày đi −13, kèm số tài khoản, nội dung chuyển khoản là mã đơn và mã VietQR), đổi lịch, hủy, hoàn tiền | HTTPS cổng 443, OAuth2 (refresh token, quyền gmail.send), gửi từ tài khoản Gmail của website qua EmailService.send(to, subject, html). Không dùng SMTP vì Render gói Free chặn cổng ra 465 và 587 |
| Cloudinary | Lưu ảnh tour, danh mục, avatar, ảnh trong TinyMCE | Dữ liệu hợp lệ rồi UploadService.upload(file, folder) mới tải ảnh lên, lưu URL vào MongoDB |
| MongoDB Atlas | Lưu toàn bộ dữ liệu | Mongoose qua TLS; replica set để dùng được transaction |

### 3.3. Sơ đồ triển khai và CI/CD

**Hình 3.3. ARC-03 – Triển khai và CI/CD**

![ARC-03](uml/architecture/ARC-03-trien-khai.png)

1. Lập trình viên chạy thử bằng `docker compose up` trên máy (app và MongoDB 8.0 chạy replica set `rs0`), rồi `git push` nhánh `feature/...` lên repo `q1u4a0n9/e-booking-tour` và mở Pull Request vào `main`.
2. CI (`ci.yml`, GitHub Actions) chạy trên mọi push và mọi Pull Request: cài thư viện, kiểm tra code bằng ESLint, chạy unit test Jest. Nhánh `main` có branch protection: CI chưa xanh thì không merge được, không ai push thẳng vào `main`.
3. Merge vào `main` kích hoạt CD (`cd.yml`): chạy lại CI, xanh mới build Docker image và đẩy lên Docker Hub (`ngph0809/e-booking-tour`) với hai tag `latest` và mã commit.
4. CD gọi Deploy Hook của Render kèm image đúng mã commit. Render (vùng Singapore, gói Free) kéo image về và chỉ chuyển truy cập sang container mới khi `/health` trả 200. CD chờ tới khi `/health` của [e-booking-tour.onrender.com](https://e-booking-tour.onrender.com/health) trả `version` bằng mã commit mới báo xanh.
5. Biến môi trường bí mật (chuỗi kết nối MongoDB Atlas, khóa cổng thanh toán, JWT, Gmail API, Cloudinary) nhập trên Render; tài khoản Docker Hub và Deploy Hook lưu trong GitHub Secrets; không bí mật nào nằm trong mã nguồn hay image.
6. Người dùng truy cập qua HTTPS; cổng thanh toán gọi IPN/callback về cùng tên miền.

Render gói Free chặn kết nối ra cổng SMTP 465 và 587, nên ứng dụng gửi thư qua Gmail API bằng HTTPS (cổng 443), ở máy và trên server đều như nhau. Gói Free cũng cho service ngủ sau 15 phút không có truy cập, nên ứng dụng tự gọi `/health` 10 phút một lần để bộ hẹn giờ chạy liên tục.

### 3.4. Công nghệ sử dụng

| Thành phần | Công nghệ |
| --- | --- |
| Giao diện | Pug, HTML/CSS/JS. Trang khách dùng lại Swiper, AOS, Viewer.js, JustValidate như code mẫu (ghim phiên bản, có integrity); trang quản trị dùng JustValidate, TinyMCE, FilePond, SortableJS, Chart.js |
| Máy chủ | Node.js 22, Express 4, JWT, bcryptjs, Joi, Multer, xss (làm sạch HTML), node-cron (bộ hẹn giờ) |
| Cơ sở dữ liệu | MongoDB Atlas, Mongoose 8 |
| Dịch vụ ngoài | VNPay, ZaloPay (sandbox), Cloudinary, Gmail API (gửi email) |
| Triển khai | Docker, Docker Compose, GitHub Actions (CI: ESLint, Jest; CD), Docker Hub, Render (gói Free) |
| Quản lý dự án, thiết kế | Jira, PlantUML, Figma |

## 4. Đặc tả API

Hệ thống có 81 endpoint: 17 cho khách hàng và 64 cho trang quản trị. Endpoint `GET` trả về trang HTML (render bằng Pug); endpoint `POST`, `PUT`, `PATCH` trả JSON `{ code, message }` cho JavaScript phía trình duyệt gọi bằng `fetch`, trừ các endpoint chuyển hướng sang cổng thanh toán.

Quyền hạn: **Công khai** = không cần đăng nhập; **Cổng thanh toán** = chỉ chấp nhận khi chữ ký hợp lệ; **Nhân viên** = cần đăng nhập; mã như `tour-edit` = cần đăng nhập và nhóm quyền có mã đó (mục 4.3). Cột Code: **Có sẵn** = đã có trong code, **Sửa** = có nhưng phải sửa theo thiết kế, **Mới** = chưa có.

### 4.1. API phía khách hàng

| Endpoint | Method | Tên API (chức năng) | Quyền hạn | Code |
| --- | --- | --- | --- | --- |
| / | GET | Trang chủ | Công khai | Có sẵn |
| /category/{slug} | GET | Danh sách tour theo danh mục | Công khai | Có sẵn |
| /search | GET | Tìm kiếm, lọc tour theo điểm khởi hành, điểm đến, ngày đi, giá, số khách; gõ không dấu vẫn tìm được; sắp xếp, 6 tour một trang | Công khai | Sửa |
| /tour/detail/{slug} | GET | Chi tiết tour, các lịch khởi hành theo tháng (cả lịch chỉ xem: hết chỗ, đã chốt đoàn, hết hạn đặt) và khối chính sách hủy | Công khai | Sửa |
| /cart | GET | Trang giỏ hàng | Công khai | Có sẵn |
| /cart/detail | POST | Lấy giá, số chỗ, trạng thái mới nhất của các lịch trong giỏ; bỏ lịch không đặt được, giảm số khách khi vượt chỗ (chỉ nhận mã lịch, điểm đón, số khách; tối đa 30 dòng) | Công khai | Sửa |
| /checkout | GET | Trang đặt tour: từ giỏ hàng, hoặc "Đặt ngay" với ?departureId= (khách chọn số khách trên trang) | Công khai | Mới |
| /order/create | POST | Tạo đơn và giữ chỗ | Công khai | Sửa |
| /order/success | GET | Trang đặt thành công (mã đơn + SĐT) | Công khai | Có sẵn |
| /order/lookup | GET | Tra cứu đơn bằng mã đơn + SĐT; với đơn chuyển khoản đang chờ thanh toán và đơn đã cọc chưa quá hạn chót, trả thêm thông tin chuyển khoản: ngân hàng, số tài khoản, chủ tài khoản (lấy từ setting-website-info), nội dung = mã đơn, số tiền cần trả | Công khai | Mới |
| /order/{code}/cancel | POST | Hủy đơn chưa thanh toán hoặc gửi yêu cầu hủy | Công khai (kèm SĐT đặt tour) | Mới |
| /order/payment-vnpay | GET | Tạo yêu cầu VNPay (cọc, trả đủ, phần còn lại) và chuyển hướng | Công khai | Sửa |
| /order/payment-vnpay-return | GET | Trang kết quả sau khi khách thanh toán VNPay | Công khai | Sửa |
| /order/payment-vnpay-ipn | GET | VNPay báo kết quả giao dịch (máy chủ gọi máy chủ) | Cổng thanh toán | Mới |
| /order/payment-zalopay | GET | Tạo đơn ZaloPay và chuyển hướng | Công khai | Sửa |
| /order/payment-zalopay-result | POST | ZaloPay báo kết quả giao dịch | Cổng thanh toán | Sửa |
| /contact/create | POST | Đăng ký nhận tin; email đã bị quản trị xóa thì khôi phục | Công khai | Sửa |

### 4.2. API trang quản trị

Mọi endpoint dưới đây có tiền tố `/admin`.

Quy ước: gửi `GET` tới cùng đường dẫn thì mở trang form (đăng nhập, quên mật khẩu, tạo và sửa danh mục, tour, tài khoản, nhóm quyền, thông tin website, hồ sơ), cùng quyền với thao tác lưu. Riêng `GET /setting/website-info` chỉ cần `setting-view`. Bảng không ghi lại các trang form và không tính vào số endpoint.

| Endpoint | Method | Tên API (chức năng) | Quyền hạn | Code |
| --- | --- | --- | --- | --- |
| /account/login | POST | Đăng nhập | Công khai | Có sẵn |
| /account/logout | POST | Đăng xuất | Nhân viên | Có sẵn |
| /account/forgot-password | POST | Gửi mã OTP qua email | Công khai | Có sẵn |
| /account/otp-password | POST | Xác thực OTP, mở phiên tạm để đặt mật khẩu mới | Công khai | Sửa |
| /account/reset-password | POST | Đặt mật khẩu mới | Phiên tạm sau OTP (cookie resetToken, 10 phút, dùng một lần) | Sửa |
| /dashboard | GET | Trang tổng quan | dashboard-view | Có sẵn |
| /dashboard/revenue-chart | POST | Doanh thu theo ngày, chỉ tính tiền đã thu | dashboard-view | Sửa |
| /category/list | GET | Danh sách danh mục | category-view | Có sẵn |
| /category/create | POST | Tạo danh mục | category-create | Có sẵn |
| /category/edit/{id} | PATCH | Sửa danh mục | category-edit | Có sẵn |
| /category/delete/{id} | PATCH | Xóa mềm danh mục; còn danh mục con thì từ chối và báo số danh mục con | category-delete | Sửa |
| /category/change-multi | PATCH | Đổi trạng thái hoặc xóa nhiều danh mục | category-edit, category-delete | Sửa |
| /category/trash | GET | Thùng rác danh mục | category-delete | Mới |
| /category/undo/{id} | PATCH | Khôi phục danh mục; từ chối khi trùng tên hoặc danh mục cha còn trong thùng rác | category-delete | Mới |
| /category/delete-destroy/{id} | PATCH | Xóa vĩnh viễn danh mục; từ chối khi còn tour, kể cả tour trong thùng rác | category-delete | Mới |
| /tour/list | GET | Danh sách tour, lọc, phân trang | tour-view | Có sẵn |
| /tour/create | POST | Tạo tour (không còn giá, số chỗ) | tour-create | Sửa |
| /tour/edit/{id} | PATCH | Sửa tour | tour-edit | Sửa |
| /tour/delete/{id} | PATCH | Xóa mềm tour | tour-delete | Có sẵn |
| /tour/change-multi | PATCH | Đổi trạng thái hoặc xóa nhiều tour | tour-edit, tour-delete | Có sẵn |
| /tour/trash | GET | Thùng rác tour | tour-trash | Có sẵn |
| /tour/undo/{id} | PATCH | Khôi phục tour; nhận thêm { status: "inactive" } để khôi phục và dừng hoạt động luôn (R08) | tour-trash | Sửa |
| /tour/delete-destroy/{id} | PATCH | Xóa vĩnh viễn tour cùng các lịch khởi hành của tour; từ chối nếu tour đã có đơn, kể cả đơn đã hủy, đã hết hạn (R08) | tour-trash | Sửa |
| /tour/{tourId}/departures | GET | Danh sách lịch khởi hành của tour | departure-view | Mới |
| /tour/{tourId}/departures | POST | Thêm một lịch khởi hành; có repeatUntil thì thêm nhiều lịch lặp lại mỗi tuần đến ngày đó (tối đa 30 lịch). Ngày đi từ hôm nay + 3 ngày (trong nước) hoặc + 15 ngày (nước ngoài) (R07) | departure-edit | Mới |
| /departure/list | GET | Lịch khởi hành của mọi tour theo tháng; lọc theo tour, trạng thái, tìm theo mã | departure-view | Mới |
| /departure/{id} | PATCH | Sửa giá, số chỗ, điểm đón, phương tiện, ghi chú của lịch; không bớt số chỗ thấp hơn số đã đặt | departure-edit | Mới |
| /departure/{id}/close | PATCH | Chốt đoàn, ngừng nhận khách | departure-edit | Mới |
| /departure/{id}/delete | PATCH | Xóa mềm lịch tạo nhầm, chỉ khi chưa ai giữ chỗ và chưa có đơn; lịch đã hủy thì giữ lại (UC15.1) | departure-edit | Mới |
| /departure/trash | GET | Thùng rác lịch khởi hành | departure-edit | Mới |
| /departure/{id}/undo | PATCH | Khôi phục lịch; từ chối khi ngày đó đã có lịch khác hoặc tour còn trong thùng rác | departure-edit | Mới |
| /departure/{id}/delete-destroy | PATCH | Xóa vĩnh viễn lịch trong thùng rác; từ chối nếu lịch đã có đơn | departure-edit | Mới |
| /departure/{id}/cancel | POST | Công ty hủy lịch, hủy các đơn và tạo yêu cầu hoàn tiền | order-cancel | Mới |
| /departure/{id}/group-list | GET | Trang danh sách đoàn: bảng hành khách, cảnh báo đơn thiếu hành khách; thêm ?format=xlsx để tải file Excel (UC20; Điều hành, Bán hàng; đổi từ order-view ngày 26/11/2026) | departure-view | Mới |
| /order/list | GET | Danh sách đơn, lọc theo trạng thái; tham số due=overdue\|soon\|later lọc đơn đã cọc theo hạn trả phần còn lại (trang Cần thu phần còn lại) | order-view | Sửa |
| /order/edit/{id} | GET | Chi tiết đơn | order-view | Có sẵn |
| /order/create | POST | Tạo đơn hộ khách | order-create | Mới |
| /order/{id}/passengers | PUT | Lưu danh sách hành khách | order-confirm | Mới |
| /order/{id}/confirm | PATCH | Xác nhận đơn (thay cho PATCH /order/edit/{id} hiện tại) | order-confirm | Mới |
| /order/{id}/remind | POST | Ghi nhận đã nhắc khách trả phần còn lại (kênh, kết quả, ghi chú), lưu vào history (R15) | order-confirm | Mới |
| /order/{id}/zalo-message | POST | Soạn tin Zalo mẫu từ dữ liệu đơn và lịch khởi hành (type: bank gửi số tài khoản, paid đã nhận tiền, confirm xác nhận đơn, remind nhắc trả, trip nhắc lịch), trả nội dung để Bán hàng sao chép sang Zalo công ty, ghi history kind zalo | order-confirm | Mới |
| /order/{id}/change-departure | PATCH | Đổi lịch của đơn sang lịch khác cùng tour: trừ chỗ lịch mới và trả chỗ lịch cũ trong một transaction, phí 0%, giữ mã đơn và số đã trả, tính lại tiền theo giá lịch mới (UC29, R18) | order-cancel | Mới |
| /order/{id}/reduce-guests | POST | Bớt khách, vẫn đi lịch cũ: hủy đơn cũ, tạo đơn mới cho số người còn lại, phí R17 chỉ tính trên phần người bớt, chuyển số đã trả sang đơn mới (payment kind transfer), dư thì tạo yêu cầu hoàn (UC29) | order-cancel | Mới |
| /order/{id}/payments | POST | Ghi nhận tiền chuyển khoản, tiền mặt; đơn đã hết hạn mà hết chỗ, đơn đã hủy, hoặc đơn hết hạn khi chưa đủ cọc thì tạo yêu cầu hoàn (R16) | payment-record | Mới |
| /payment/offline | GET | Trang Thanh toán offline: tìm đơn theo mã để ghi nhận tiền chuyển khoản, tiền mặt (UC21) | payment-record | Mới |
| /cancel-request/list | GET | Danh sách yêu cầu hủy | order-cancel | Mới |
| /cancel-request/{id}/approve | PATCH | Duyệt yêu cầu hủy | order-cancel | Mới |
| /cancel-request/{id}/reject | PATCH | Từ chối yêu cầu hủy | order-cancel | Mới |
| /cancel-request/overdue/{orderId} | POST | Hủy đơn đã cọc quá hạn chót trả phần còn lại: tạo yêu cầu hủy và duyệt ngay, phí theo R17 (R15, UC19) | order-cancel | Mới |
| /refund/list | GET | Danh sách khoản cần hoàn | refund-process | Mới |
| /refund/{id}/done | PATCH | Ghi nhận đã hoàn tiền | refund-process | Mới |
| /setting/list | GET | Trang Cài đặt chung: chỉ hiện thẻ đúng quyền (thông tin website, tài khoản nhân viên, nhóm quyền) | Một trong setting-view, account-manage, role-manage | Mới |
| /setting/account-admin/list | GET | Danh sách tài khoản nhân viên | account-manage | Sửa |
| /setting/account-admin/create | POST | Tạo tài khoản nhân viên, kèm ảnh đại diện | account-manage | Sửa |
| /setting/account-admin/edit/{id} | PATCH | Sửa, khóa hoặc mở tài khoản | account-manage | Sửa |
| /setting/role/list | GET | Danh sách nhóm quyền | role-manage | Sửa |
| /setting/role/create | POST | Tạo nhóm quyền | role-manage | Sửa |
| /setting/role/edit/{id} | PATCH | Sửa quyền của nhóm | role-manage | Sửa |
| /setting/website-info | PATCH | Cập nhật thông tin website (tên, liên hệ, giờ làm việc, logo, favicon, tài khoản nhận tiền), lưu người sửa | setting-edit | Sửa |
| /contact/list | GET | Danh sách đăng ký nhận tin | contact-view | Có sẵn |
| /contact/delete/{id} | PATCH | Xóa mềm email đăng ký nhận tin khi khách yêu cầu ngừng nhận tin, lưu người xóa (UC27) | contact-delete | Mới |
| /profile/edit | PATCH | Sửa hồ sơ cá nhân (không được sửa nhóm quyền, trạng thái) | Nhân viên | Sửa |
| /profile/change-password | PATCH | Đổi mật khẩu, phải nhập mật khẩu cũ | Nhân viên | Sửa |
| /upload/image | POST | Upload ảnh cho trình soạn thảo TinyMCE, trả { location } (UploadController.image) | Nhân viên | Có sẵn |

Hai endpoint hiện có bị bỏ theo bản phân tích: `/admin/account/register` (nhân viên không tự đăng ký, R03) và trang `/admin/user/list` (chưa có tài khoản khách hàng).

### 4.3. Danh sách mã quyền

| Mã quyền | Cho phép | Vai trò thường được gán | Code |
| --- | --- | --- | --- |
| dashboard-view | Xem tổng quan, doanh thu | Kế toán, Quản trị, Giám đốc | Có sẵn |
| category-view, category-create, category-edit, category-delete | Quản lý danh mục; category-delete gồm cả thùng rác danh mục (xem, khôi phục, xóa vĩnh viễn) | Điều hành | Có sẵn |
| tour-view, tour-create, tour-edit, tour-delete, tour-trash | Quản lý tour, thùng rác | Điều hành | Có sẵn |
| departure-view | Xem lịch khởi hành, xuất danh sách đoàn (UC20); Bán hàng cần quyền này để hủy lịch (UC19) | Điều hành, Bán hàng | Mới |
| departure-edit | Thêm, sửa, xóa, chốt lịch khởi hành; thùng rác lịch khởi hành | Điều hành | Mới |
| order-view | Xem danh sách và chi tiết đơn | Bán hàng, Kế toán, Giám đốc | Có sẵn |
| order-create, order-confirm | Tạo đơn hộ, nhập hành khách, xác nhận đơn, ghi nhận đã nhắc trả phần còn lại, sao chép tin Zalo mẫu | Bán hàng | Mới |
| order-cancel | Duyệt hủy đơn, hủy lịch khởi hành, hủy đơn quá hạn chót trả phần còn lại, đổi lịch hoặc bớt khách (UC29) | Bán hàng | Mới |
| payment-record | Ghi nhận tiền chuyển khoản, tiền mặt | Kế toán | Mới |
| refund-process | Xử lý hoàn tiền | Kế toán | Mới |
| account-manage, role-manage | Quản lý tài khoản nhân viên, nhóm quyền | Quản trị | Mới |
| setting-view, setting-edit | Xem, sửa thông tin website | Quản trị | Sửa (thêm setting-edit) |
| contact-view, contact-delete | Xem danh sách đăng ký nhận tin; xóa mềm email khi khách yêu cầu ngừng nhận tin | Quản trị | Có sẵn (thêm contact-delete) |

Quyền `user-view` trong code hiện tại bỏ đi cùng với trang người dùng. Nhóm Giám đốc (thêm ngày 26/11/2026) chỉ có dashboard-view và order-view: xem tổng quan, doanh thu, danh sách và chi tiết đơn, không thao tác. Trang "Cần thu phần còn lại" yêu cầu order-confirm hoặc payment-record nên chỉ Bán hàng và Kế toán thấy.

## 5. So sánh với code hiện tại và giả định

Code hiện tại giữ được khung MVC, đăng nhập, nhóm quyền, danh mục, upload ảnh và hai cổng thanh toán; phần đặt tour và đơn hàng phải làm lại theo thiết kế. Thứ tự trong bảng là thứ tự nên làm.

| # | Thành phần | Code hiện tại | Theo thiết kế |
| --- | --- | --- | --- |
| 1 | Tour và lịch khởi hành | Giá, số chỗ, ngày đi nằm trong `tours` | Tách collection `departures`; tour chỉ giữ nội dung |
| 2 | Đơn đặt tour | Chỉ có họ tên, SĐT, ghi chú; trạng thái initial/done/cancel | Thêm email, hình thức trả, cọc, số đã thu, hạn giữ chỗ, lịch sử; 6 trạng thái mới |
| 3 | Giữ chỗ | Trừ chỗ không kiểm tra, có thể âm, không trả lại khi đơn bỏ | Trừ có điều kiện trong transaction (mục 2.5) |
| 4 | Hủy đơn quá hạn | Chưa có | ExpireHoldJob chạy mỗi phút; DailyOrderJob chạy hằng ngày (email nhắc, tự chuyển đơn đã đi về sang Hoàn thành) |
| 5 | Thanh toán | VNPay chỉ dùng Return URL; không lưu giao dịch | Thêm IPN, collection `payments`, mã giao dịch unique, hỗ trợ cọc và phần còn lại |
| 6 | Phân quyền | Route đã dùng `checkPermission` (API) và `checkPagePermission` (trang); hồ sơ cá nhân chỉ nhận trường được phép (`pick`). Còn 6 route xóa, đổi nhiều của danh mục và tour chỉ kiểm quyền trong controller; mỗi lần chỉ kiểm một mã; thiếu 8 mã quyền mới | Mỗi route admin, kể cả xóa và đổi nhiều, đi qua `requirePermission` (chấp nhận một trong nhiều mã); đủ mã quyền ở mục 4.3 |
| 7 | Xử lý lỗi | Lỗi trong hàm async có thể làm sập server | Middleware bắt lỗi chung, trả trang lỗi hoặc JSON |
| 8 | Nghiệp vụ mới | Chưa có | Hành khách, xác nhận đơn, yêu cầu hủy, hoàn tiền, danh sách đoàn, tra cứu đơn |
| 9 | Triển khai | Chưa có Dockerfile, docker-compose, CI | Thêm cả ba theo mục 3.3 |
| 10 | Trường người tạo, sửa, xóa | createdBy, updatedBy kiểu String, khai báo lặp lại trong từng model | Kiểu ObjectId tham chiếu AccountAdmin, gom vào auditPlugin (BaseEntity, AuditableEntity) |

Giả định đã đặt khi thiết kế:

- MongoDB chạy dạng replica set (Atlas có sẵn) để dùng được transaction; nếu chạy MongoDB trong Docker trên máy thì phải bật replica set một nút.
- Ứng dụng chạy một phiên bản (một container), nên bộ hẹn giờ đặt ngay trong tiến trình; chạy nhiều container thì phải tách job ra riêng.
- Tên lớp, collection và giá trị trạng thái dùng tiếng Anh để viết code trực tiếp; bảng 1.5 và 1.6 cho tên tiếng Việt tương ứng.
- Mã lịch khởi hành ghép từ mã tour và ngày đi, giống cách Vietravel đặt mã trong phần khảo sát.

## Phụ lục. Sơ đồ lớp đầy đủ

Theo mẫu thầy gửi, hình dưới đây gộp toàn bộ 75 lớp vào một sơ đồ: Entity (vàng), Controller (tím), Service (xanh lá), Enum (xanh dương). Hình được ghép tự động từ CLS-01, 02, 04, 05, 06 (script ghep-cls-pl.cjs trong UML/class) nên luôn khớp với các sơ đồ chi tiết. Khi đưa vào Word nên đặt trên một trang xoay ngang; file `UML/class/CLS-PL-day-du.svg` phóng to không bị vỡ chữ.

**Hình PL.1. Sơ đồ lớp đầy đủ**

![CLS-PL](uml/class/CLS-PL-day-du.png)
