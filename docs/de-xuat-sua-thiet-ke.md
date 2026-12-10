# Đề xuất sửa thiết kế

Nơi các phiên viết code ghi lại chỗ bản Phân tích, bản Thiết kế (Claude Docs) hoặc sơ đồ UML thiếu, sai hay mâu thuẫn với nhau. Phiên code **không** tự sửa tài liệu gốc: ghi vào đây, hỏi Quân, Quân (hoặc phiên sửa tài liệu) quyết định rồi cập nhật trạng thái.

Trạng thái: **Mở** (chưa quyết), **Đã chốt** (ghi quyết định), **Đã sửa tài liệu**.

| # | Ngày, GĐ | Chỗ trong tài liệu | Vấn đề | Đề xuất | Code đang làm theo | Trạng thái |
|---|---|---|---|---|---|---|
| 1 | 10/12, GĐ1 | Thiết kế mục 3.1, bảng tầng, dòng Services | Ví dụ ghi `BookingService.datTour()`, `PaymentService.xuLyKetQua()`; sơ đồ CLS-04 và SEQ-01, SEQ-03 dùng `createOrder()`, `handleResult()` | Sửa ví dụ trong bảng thành `BookingService.createOrder()`, `PaymentService.handleResult()` | Theo CLS-04 | Mở |
| 2 | 10/12, GĐ1 | Thiết kế mục 3.2, 3.4; sơ đồ ARC-02 | Ghi gửi email bằng Gmail SMTP cổng 587. Render gói Free chặn cổng ra 465 và 587 nên không gửi được trên server | Đổi thành "dịch vụ gửi email qua HTTPS API" (Quân chọn dịch vụ). **Cần chốt trước GĐ2** vì quên mật khẩu bằng OTP gửi email | Chưa có code email | Mở |
| 3 | 10/12, GĐ1 | Thiết kế mục 3.3; sơ đồ ARC-03 | Mô tả "git push lên nhánh main", chưa có Docker Hub, repo `e-booking-tour`; thực tế: nhánh feature → PR → CI → merge → CD (Docker Hub) → Deploy Hook Render (`docs/ci-cd.md`) | Cập nhật theo `docs/ci-cd.md` | – | Mở (phiên sửa ARC-03 đang làm) |
| 4 | 10/12, GĐ1 | CLS-01 so với Thiết kế mục 2.3 | Tên trường lệch: `Category.parentId` (CLS-01) và `parent` (code mẫu, "giữ cấu trúc như code hiện tại"); `OrderItem.locationFromId` và `items.locationFrom`; `StatusHistory.fromStatus`, `toStatus`, `createdAt` và `history.from`, `to`, `at` | Thống nhất theo CLS-01, sửa bảng mục 2.3 | Sẽ theo CLS-01 (GĐ3, GĐ5) | Mở |
