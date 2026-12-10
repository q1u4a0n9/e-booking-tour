// AuthController (CLS-05): đăng nhập, đăng xuất (UC11), quên mật khẩu bằng OTP (UC12).
// Không có đăng ký: nhân viên không tự tạo tài khoản, chỉ quản trị tạo (R03).
// Tên phương thức theo sơ đồ lớp: login(), forgotPassword(), verifyOtp(), resetPassword() là POST;
// trang form GET đặt tên loginPage(), forgotPasswordPage().
const authService = require("../../services/auth.service");
const { findAccountByToken } = require("../../middlewares/auth.middleware");
const { firstMenuHref } = require("../../helpers/admin-menu.helper");
const { ADMIN_PATH } = require("../../validates/auth.validate");
const {
  TOKEN_COOKIE, COOKIE_PATH, SESSION_DAYS, REMEMBER_DAYS, RESET_COOKIE, RESET_COOKIE_PATH, RESET_MINUTES, OTP_TTL_MINUTES
} = require("../../config/auth");

const DAY_MS = 24 * 60 * 60 * 1000;

// Thuộc tính cookie chứa JWT.
// - httpOnly: JavaScript trên trình duyệt không đọc được cookie (chống lấy trộm qua XSS).
// - sameSite "strict": trình duyệt không gửi cookie khi request đến từ website khác (chống CSRF).
// - secure: chỉ gửi qua HTTPS. req.secure đúng khi chạy trên Render (HTTPS, có trust proxy
//   trong app.js), sai khi chạy http://localhost ở máy để vẫn đăng nhập được.
// - path "/admin": trang khách không nhận cookie này.
const cookieOptions = (req, remember) => ({
  httpOnly: true,
  sameSite: "strict",
  secure: req.secure,
  path: COOKIE_PATH,
  maxAge: (remember ? REMEMBER_DAYS : SESSION_DAYS) * DAY_MS
});

// GET /admin/account/login: trang đăng nhập (màn hình A1). Đã đăng nhập thì vào thẳng trang của mình.
module.exports.loginPage = async (req, res) => {
  const account = await findAccountByToken(req.cookies && req.cookies[TOKEN_COOKIE]);
  if (account) {
    return res.redirect(firstMenuHref(account.role.permissions));
  }

  const next = typeof req.query.next === "string" && ADMIN_PATH.test(req.query.next) ? req.query.next : "";
  res.render("admin/pages/login", { pageTitle: "Đăng nhập", next });
};

// POST /admin/account/login: body đã qua Joi (validates/auth.validate.js).
// Đúng thì đặt cookie JWT và trả đường dẫn để trình duyệt chuyển tới:
// trang đang mở dở trước khi đăng nhập (next), hoặc mục menu đầu tiên có quyền.
module.exports.login = async (req, res) => {
  const { email, password, rememberPassword, next } = req.body;
  const { token, account } = await authService.login(email, password, rememberPassword);

  res.cookie(TOKEN_COOKIE, token, cookieOptions(req, rememberPassword));
  res.json({
    code: "success",
    message: "Đăng nhập thành công!",
    redirect: next || firstMenuHref(account.role.permissions)
  });
};

// POST /admin/account/logout: xóa cookie (cùng path lúc đặt thì trình duyệt mới xóa).
module.exports.logout = (req, res) => {
  res.clearCookie(TOKEN_COOKIE, { path: COOKIE_PATH });
  res.json({ code: "success", message: "Đã đăng xuất!", redirect: "/admin/account/login" });
};

// ---------------- Quên mật khẩu bằng OTP (UC12) ----------------

// GET /admin/account/forgot-password: trang 3 bước (màn hình A2). Đã đăng nhập thì vào trang của mình.
module.exports.forgotPasswordPage = async (req, res) => {
  const account = await findAccountByToken(req.cookies && req.cookies[TOKEN_COOKIE]);
  if (account) {
    return res.redirect(firstMenuHref(account.role.permissions));
  }
  res.render("admin/pages/forgot-password", { pageTitle: "Quên mật khẩu", otpMinutes: OTP_TTL_MINUTES });
};

// POST /admin/account/forgot-password: gửi mã OTP tới email (bước 1–2).
module.exports.forgotPassword = async (req, res) => {
  await authService.sendOtp(req.body.email);
  res.json({ code: "success", message: `Đã gửi mã OTP tới ${req.body.email}, mã hết hạn sau ${OTP_TTL_MINUTES} phút.` });
};

// POST /admin/account/otp-password: mã đúng thì mở phiên tạm bằng cookie resetToken (bước 3–4).
// Cookie httpOnly nên JavaScript trên trang không đọc được; path /admin/account nên chỉ đi
// kèm request đặt lại mật khẩu.
module.exports.verifyOtp = async (req, res) => {
  const { email, otp } = req.body;
  await authService.verifyOtp(email, otp);
  const resetToken = await authService.createResetToken(email);

  res.cookie(RESET_COOKIE, resetToken, {
    httpOnly: true,
    sameSite: "strict",
    secure: req.secure,
    path: RESET_COOKIE_PATH,
    maxAge: RESET_MINUTES * 60 * 1000
  });
  res.json({ code: "success", message: "Mã OTP đúng, vui lòng đặt mật khẩu mới." });
};

// POST /admin/account/reset-password: đã qua verifyResetToken (req.resetAccount).
// Lưu mật khẩu mới, xóa phiên tạm, đăng nhập luôn và mở mục menu đầu tiên có quyền (bước 5–6).
module.exports.resetPassword = async (req, res) => {
  const { password } = req.body;
  const saved = await authService.resetPassword(req.resetAccount.id, password);
  const { token, account } = await authService.login(saved.email, password, false);

  res.clearCookie(RESET_COOKIE, { path: RESET_COOKIE_PATH });
  res.cookie(TOKEN_COOKIE, token, cookieOptions(req, false));
  res.json({
    code: "success",
    message: "Đã đổi mật khẩu, đang vào trang quản trị!",
    redirect: firstMenuHref(account.role.permissions)
  });
};

// GET /admin: vào mục menu đầu tiên nhóm quyền được xem.
module.exports.home = (req, res) => {
  res.redirect(firstMenuHref(req.role.permissions));
};
