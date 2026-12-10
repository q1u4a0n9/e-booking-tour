// Menu bên trái (sider) của trang quản trị, chuyển từ MENU trong FE-preview/assets/js/admin/layout.js.
// Mỗi mục ghi các mã quyền được thấy mục đó (bản Thiết kế mục 4.3): có ÍT NHẤT MỘT mã là thấy;
// permissions rỗng = nhân viên nào đã đăng nhập cũng thấy.
// Ẩn menu chỉ để giao diện gọn: server vẫn phải kiểm quyền ở từng route (requirePermission, GĐ2).
//
// Đường dẫn theo bản Thiết kế mục 4.2. Ba trang chưa có đường dẫn GET trong mục 4.2
// (Lịch khởi hành, Thanh toán offline, Cài đặt chung) tạm đặt theo đề xuất số 5
// trong docs/de-xuat-sua-thiet-ke.md.
const MAIN_MENU = [
  { key: "dashboard", label: "Tổng quan", icon: "fa-gauge-high", href: "/admin/dashboard", permissions: ["dashboard-view"] },
  { key: "category", label: "Danh mục", icon: "fa-table-list", href: "/admin/category/list", permissions: ["category-view"] },
  { key: "tour", label: "Tour", icon: "fa-map-location-dot", href: "/admin/tour/list", permissions: ["tour-view"] },
  { key: "departure", label: "Lịch khởi hành", icon: "fa-calendar-days", href: "/admin/departure/list", permissions: ["departure-view"] },
  { key: "order", label: "Đơn hàng", icon: "fa-list-check", href: "/admin/order/list", permissions: ["order-view"] },
  { key: "receivable", label: "Thu phần còn lại", icon: "fa-hand-holding-dollar", href: "/admin/order/list?due=overdue", permissions: ["order-confirm", "payment-record"] },
  { key: "payment", label: "Thanh toán offline", icon: "fa-money-bill-wave", href: "/admin/payment/offline", permissions: ["payment-record"] },
  { key: "cancel", label: "Yêu cầu hủy", icon: "fa-ban", href: "/admin/cancel-request/list", permissions: ["order-cancel"] },
  { key: "refund", label: "Hoàn tiền", icon: "fa-rotate-left", href: "/admin/refund/list", permissions: ["refund-process"] },
  { key: "contact", label: "Đăng ký nhận tin", icon: "fa-envelope-open-text", href: "/admin/contact/list", permissions: ["contact-view"] }
];

const SUB_MENU = [
  { key: "setting", label: "Cài đặt chung", icon: "fa-gear", href: "/admin/setting/list", permissions: ["setting-view", "account-manage", "role-manage"] },
  { key: "profile", label: "Thông tin cá nhân", icon: "fa-user-gear", href: "/admin/profile/edit", permissions: [] }
];

// Mục có được hiện với danh sách mã quyền của nhân viên không.
const canSee = (item, permissions) => {
  return item.permissions.length === 0
    || item.permissions.some((code) => permissions.includes(code));
};

// Trả về hai nhóm menu đã lọc theo quyền, dùng trong views/admin/partials/sider.pug.
module.exports.visibleMenu = (permissions = []) => ({
  main: MAIN_MENU.filter((item) => canSee(item, permissions)),
  sub: SUB_MENU.filter((item) => canSee(item, permissions))
});

// Trang mở đầu sau đăng nhập: mục menu đầu tiên nhóm được xem (UC11 bước 4).
// Thứ tự MAIN_MENU cho đúng kết quả của bản Phân tích: Kế toán, Quản trị, Giám đốc vào
// Tổng quan; Điều hành vào Danh mục; Bán hàng vào Lịch khởi hành. Nhóm không có mục nào
// thì vào Thông tin cá nhân (ai đăng nhập cũng xem được).
module.exports.firstMenuHref = (permissions = []) => {
  const menu = module.exports.visibleMenu(permissions);
  return [...menu.main, ...menu.sub][0].href;
};

module.exports.MAIN_MENU = MAIN_MENU;
module.exports.SUB_MENU = SUB_MENU;
