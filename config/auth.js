// Cấu hình phiên đăng nhập (UC11) và quên mật khẩu bằng OTP (UC12) của trang quản trị.
module.exports = {
  // Tên cookie chứa JWT.
  TOKEN_COOKIE: "token",
  // Cookie chỉ gửi kèm request tới /admin..., trang khách không nhận được.
  COOKIE_PATH: "/admin",
  // Phiên đăng nhập 1 ngày, hoặc 30 ngày nếu tích "Ghi nhớ" (UC11 bước 3).
  SESSION_DAYS: 1,
  REMEMBER_DAYS: 30,

  // Mã OTP hết hạn sau 5 phút (UC12 bước 2), sai quá 5 lần thì hủy mã (UC12 luồng 4a).
  OTP_TTL_MINUTES: 5,
  OTP_MAX_ATTEMPTS: 5,
  // Phải chờ 60 giây mới gửi lại mã cho cùng email: chống bấm liên tục làm ngập hộp thư.
  OTP_RESEND_SECONDS: 60,
  // Phiên tạm sau khi nhập đúng OTP (UC12 bước 4): cookie riêng, sống 10 phút, chỉ gửi
  // kèm request tới /admin/account/... (trang đặt lại mật khẩu).
  RESET_COOKIE: "resetToken",
  RESET_COOKIE_PATH: "/admin/account",
  RESET_MINUTES: 10
};
