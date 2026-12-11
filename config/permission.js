// 24 mã quyền của trang quản trị (bản Thiết kế mục 4.3), chia nhóm như form
// "Nhóm quyền" của FE-preview (A16). Đây là nguồn duy nhất của danh sách mã quyền:
//   - form tạo/sửa nhóm quyền vẽ ô tích từ PERMISSION_GROUPS;
//   - model Role chỉ nhận mã có trong PERMISSION_CODES (mã tự bịa bị từ chối);
//   - route quản trị gọi requirePermission("tour-edit") với các mã này.
// So với code mẫu: bỏ order-edit, user-view, upload, profile-edit; đổi account-admin-manage
// thành account-manage; thêm departure-*, order-create/confirm/cancel, payment-record,
// refund-process, contact-delete (docs/danh-gia-code-mau.md mục 4.3).
const PERMISSION_GROUPS = [
  {
    group: "Tổng quan",
    items: [
      { code: "dashboard-view", label: "Xem tổng quan, doanh thu" }
    ]
  },
  {
    group: "Danh mục",
    items: [
      { code: "category-view", label: "Xem" },
      { code: "category-create", label: "Tạo" },
      { code: "category-edit", label: "Sửa" },
      { code: "category-delete", label: "Xóa" }
    ]
  },
  {
    group: "Tour",
    items: [
      { code: "tour-view", label: "Xem" },
      { code: "tour-create", label: "Tạo" },
      { code: "tour-edit", label: "Sửa" },
      { code: "tour-delete", label: "Xóa" },
      { code: "tour-trash", label: "Thùng rác" }
    ]
  },
  {
    group: "Lịch khởi hành",
    items: [
      { code: "departure-view", label: "Xem, xuất danh sách đoàn" },
      { code: "departure-edit", label: "Thêm, sửa, xóa, chốt đoàn" }
    ]
  },
  {
    group: "Đơn hàng",
    items: [
      { code: "order-view", label: "Xem" },
      { code: "order-create", label: "Tạo đơn hộ khách" },
      { code: "order-confirm", label: "Nhập hành khách, xác nhận" },
      { code: "order-cancel", label: "Duyệt hủy, hủy lịch, đổi lịch" }
    ]
  },
  {
    group: "Thanh toán",
    items: [
      { code: "payment-record", label: "Ghi nhận tiền chuyển khoản, tiền mặt" },
      { code: "refund-process", label: "Xử lý hoàn tiền" }
    ]
  },
  {
    group: "Hệ thống",
    items: [
      { code: "account-manage", label: "Tài khoản nhân viên" },
      { code: "role-manage", label: "Nhóm quyền" },
      { code: "setting-view", label: "Xem cài đặt" },
      { code: "setting-edit", label: "Sửa cài đặt" },
      { code: "contact-view", label: "Xem đăng ký nhận tin" },
      { code: "contact-delete", label: "Xóa email nhận tin" }
    ]
  }
];

// Danh sách phẳng 24 mã, dùng để kiểm tra mã hợp lệ (enum của Role.permissions, Joi).
const PERMISSION_CODES = PERMISSION_GROUPS.flatMap((g) => g.items.map((item) => item.code));

// 5 nhóm quyền mặc định (R03, bản Thiết kế mục 4.3 cột "Vai trò thường được gán"),
// được scripts/seed.js nạp lần đầu. Sau đó quản trị sửa trên trang Nhóm quyền (UC25).
const DEFAULT_ROLES = [
  {
    name: "Điều hành",
    description: "Quản lý danh mục, tour và lịch khởi hành",
    permissions: [
      "category-view", "category-create", "category-edit", "category-delete",
      "tour-view", "tour-create", "tour-edit", "tour-delete", "tour-trash",
      "departure-view", "departure-edit"
    ]
  },
  {
    name: "Bán hàng",
    description: "Gọi xác nhận đơn, nhập hành khách, tạo đơn hộ, duyệt hủy",
    permissions: ["departure-view", "order-view", "order-create", "order-confirm", "order-cancel"]
  },
  {
    name: "Kế toán",
    description: "Ghi nhận tiền, hoàn tiền, xem doanh thu",
    permissions: ["dashboard-view", "order-view", "payment-record", "refund-process"]
  },
  {
    name: "Quản trị",
    description: "Tài khoản nhân viên, nhóm quyền, cấu hình website",
    permissions: [
      "dashboard-view", "account-manage", "role-manage",
      "setting-view", "setting-edit", "contact-view", "contact-delete"
    ]
  },
  {
    name: "Giám đốc",
    description: "Chỉ xem: tổng quan, doanh thu, đơn hàng",
    permissions: ["dashboard-view", "order-view"]
  }
];

// Tên nhóm của tài khoản quản trị đầu tiên (seed gán nhóm này).
const ADMIN_ROLE_NAME = "Quản trị";

module.exports = { PERMISSION_GROUPS, PERMISSION_CODES, DEFAULT_ROLES, ADMIN_ROLE_NAME };
