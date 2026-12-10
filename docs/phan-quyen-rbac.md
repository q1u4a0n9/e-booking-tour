# Phân quyền RBAC trong E-Booking Tour

Tài liệu ngắn để trình bày phần phân quyền, đối chiếu với "Tài liệu hướng dẫn phân quyền RBAC" của thầy (ví dụ ASP.NET Core). Nguồn thiết kế: bản Thiết kế mục 4.2 (API, quyền từng endpoint), mục 4.3 (24 mã quyền), sơ đồ lớp CLS-02.

## 1. Xác thực trước, phân quyền sau

| Bước | Câu hỏi | Ở đâu trong code |
|---|---|---|
| Authentication (xác thực) | "Bạn là ai?" | Đăng nhập: `services/auth.service.js` `login` kiểm tra email + mật khẩu băm bcrypt, ký JWT, lưu vào cookie `token` (httpOnly). Mỗi request: `middlewares/auth.middleware.js` `verifyToken` đọc JWT, nạp tài khoản. |
| Authorization (phân quyền) | "Bạn được làm gì?" | `middlewares/permission.middleware.js` `requirePermission(...mã)` gọi `account.can(mã)`. |

`routes/admin/index.route.js`: `router.use(verifyToken)` đứng trước mọi route quản trị, rồi từng route khai báo `requirePermission(...)` (hoặc `allowAnyStaff` cho chức năng mọi nhân viên đều dùng, như hồ sơ cá nhân).

## 2. Ba thành phần

| Tài liệu của thầy | E-Booking Tour |
|---|---|
| User | `AccountAdmin` (collection `accounts-admin`) |
| Role | `Role` (collection `roles`): 5 nhóm Điều hành, Bán hàng, Kế toán, Quản trị, Giám đốc (R03) |
| Permission | 24 mã quyền dạng `tainguyen-hanhdong` (`tour-edit`, `order-confirm`...) trong `config/permission.js` |

### Khác với ví dụ của thầy và vì sao

| Ví dụ của thầy (SQL Server) | Ở đây (MongoDB) | Lý do |
|---|---|---|
| Bảng `Permissions` | Danh sách cố định trong `config/permission.js` | Mỗi mã quyền gắn với code route cụ thể: thêm mã mới thì cũng phải viết route mới, nên để cùng chỗ với code. Model `Role` chỉ nhận mã có trong danh sách (`enum`), gõ sai mã trong route thì app báo lỗi ngay khi khởi động. |
| Bảng trung gian `RolePermissions` | Mảng `Role.permissions: [String]` | MongoDB lưu mảng nhỏ ngay trong document (nhúng), đọc một lần là đủ, không cần JOIN. |
| `UserRoles` nhiều-nhiều | `AccountAdmin.role` (một nhóm) | Sơ đồ CLS-02: mỗi nhân viên thuộc đúng một nhóm. Nhân viên cần thêm quyền thì tạo nhóm mới gộp quyền. |
| Đưa Role vào JWT (mục 4.2) | JWT chỉ có `id`, `email`; quyền đọc lại từ DB mỗi request | Giống "Custom Authorization Handler kiểm tra Permission động từ Database" (mục 4.4): đổi quyền của nhóm hay khóa tài khoản có hiệu lực ngay request sau, không chờ token hết hạn. |
| `[Authorize(Policy = "CanEditCourse")]` | `requirePermission("tour-edit")` | Cùng ý: kiểm theo **permission**, không gắn cứng tên role trong code. Nhận nhiều mã, có một mã là qua (trang "Thu phần còn lại" cần `order-confirm` hoặc `payment-record`). |

## 3. Luồng một request

```
Trình duyệt ──cookie token──▶ verifyToken
   ├─ không có / sai / hết hạn / tài khoản bị khóa ─▶ GET: về /admin/account/login?next=...  | API: 401
   └─ hợp lệ: req.account (đã populate role), menu theo quyền
        ▶ requirePermission("account-manage")
             ├─ account.can(...) = false ─▶ GET: trang 403  | API: 403 JSON
             └─ true ─▶ controller
```

`AccountAdmin.can(permission)` là điểm kiểm tra duy nhất (CLS-02): tài khoản bị khóa luôn `false`, còn lại hỏi `Role.hasPermission(permission)`.

## 4. Nguyên tắc trong tài liệu của thầy đã áp dụng

- **Kiểm ở server, không chỉ ẩn menu**: menu (`helpers/admin-menu.helper.js`) và route dùng cùng mã quyền; gõ thẳng đường dẫn hay gọi API bằng Postman vẫn bị 403.
- **Least Privilege**: Giám đốc chỉ có `dashboard-view`, `order-view`; Bán hàng không thấy tiền, Kế toán không sửa tour.
- **Phân tách nhiệm vụ**: Bán hàng xác nhận đơn (`order-confirm`), Kế toán ghi nhận tiền (`payment-record`) và hoàn tiền (`refund-process`).
- **Không tự khóa mình ra ngoài** (trang Tài khoản UC24, Nhóm quyền UC25): không tự đổi nhóm quyền, không tự khóa tài khoản của mình, không bỏ `role-manage` khỏi nhóm của mình.
- **Ghi dấu người thao tác**: plugin audit lưu `createdBy`, `updatedBy`, thời gian trên `Role`, `AccountAdmin`, `Category`, `Tour`, `Departure`; xóa mềm lưu `deletedBy`, `deletedAt`.
- **Kiểm quyền trước khi đọc file** (GĐ3): route có ảnh xếp `requirePermission` → multer (`middlewares/upload.middleware.js`, 5 MB, chỉ ảnh) → Joi → controller, nên người không có quyền bị 403 trước khi server phải nhận file (`tests/api/category.api.test.js`, `tour.api.test.js`: "Tra403TruocKhiDocFile").
- **Một đường dẫn nhiều hành động** (GĐ3, `PATCH .../change-multi`): route cho qua khi có `category-edit` HOẶC `category-delete`, controller kiểm đúng mã của hành động được chọn (đổi trạng thái cần `-edit`, xóa cần `-delete`).
- **Xem và sửa tách mã** (GĐ3): Lịch khởi hành: Bán hàng có `departure-view` (xem, danh sách đoàn) nhưng chỉ Điều hành có `departure-edit` (thêm, sửa, chốt đoàn); Thông tin website: `setting-view` chỉ xem (form khóa), `setting-edit` mới lưu.
- **Kiểm thử phân quyền là bắt buộc**, cả "được phép" và "bị từ chối":
  - `tests/unit/permission.middleware.test.js`, `account-admin.model.test.js`, `role.model.test.js`;
  - `tests/api/rbac.api.test.js`: ma trận 5 nhóm × mọi trang quản trị (200 hoặc 403), đổi quyền trong DB có hiệu lực ngay, và một test **duyệt toàn bộ route `/admin`**: route nào quên `requirePermission`/`allowAnyStaff` thì CI đỏ, không merge được.

## 5. Ma trận quyền mặc định (seed)

| Trang | Điều hành | Bán hàng | Kế toán | Quản trị | Giám đốc |
|---|:-:|:-:|:-:|:-:|:-:|
| Tổng quan | | | ✓ | ✓ | ✓ |
| Danh mục, Tour | ✓ | | | | |
| Lịch khởi hành | ✓ | ✓ | | | |
| Đơn hàng | | ✓ | ✓ | | ✓ |
| Thu phần còn lại | | ✓ | ✓ | | |
| Thanh toán offline, Hoàn tiền | | | ✓ | | |
| Yêu cầu hủy | | ✓ | | | |
| Đăng ký nhận tin, Cài đặt (tài khoản, nhóm quyền, website) | | | | ✓ | |
| Thông tin cá nhân | ✓ | ✓ | ✓ | ✓ | ✓ |

Quản trị sửa được ma trận này trên trang Nhóm quyền (UC25) mà không phải sửa code.

## 6. Giới hạn đã biết

- JWT không thu hồi được trước hạn: đăng xuất xóa cookie trên trình duyệt; nhưng khóa tài khoản thì chặn ngay vì mỗi request đều kiểm `status` trong DB.
- Chưa giới hạn số lần đăng nhập sai (có thể thêm `express-rate-limit`).
- Chưa có kiểm tra theo từng bản ghi (row-level), ví dụ hành khách chứa CCCD chỉ người có quyền mới xem (bản Thiết kế mục 2.2): làm ở GĐ5, GĐ7.
