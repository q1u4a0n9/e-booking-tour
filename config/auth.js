// Cấu hình phiên đăng nhập trang quản trị (UC11).
module.exports = {
  // Tên cookie chứa JWT.
  TOKEN_COOKIE: "token",
  // Cookie chỉ gửi kèm request tới /admin..., trang khách không nhận được.
  COOKIE_PATH: "/admin",
  // Phiên đăng nhập 1 ngày, hoặc 30 ngày nếu tích "Ghi nhớ" (UC11 bước 3).
  SESSION_DAYS: 1,
  REMEMBER_DAYS: 30
};
