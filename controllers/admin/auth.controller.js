// AuthController (CLS-05): đăng nhập, đăng xuất trang quản trị (UC11).
// Không có đăng ký: nhân viên không tự tạo tài khoản, chỉ quản trị tạo (R03).
// Tên phương thức theo sơ đồ lớp: login() là POST; trang form GET đặt tên loginPage().
const authService = require("../../services/auth.service");
const { findAccountByToken } = require("../../middlewares/auth.middleware");
const { firstMenuHref } = require("../../helpers/admin-menu.helper");
const { ADMIN_PATH } = require("../../validates/auth.validate");
const { TOKEN_COOKIE, COOKIE_PATH, SESSION_DAYS, REMEMBER_DAYS } = require("../../config/auth");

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

// GET /admin: vào mục menu đầu tiên nhóm quyền được xem.
module.exports.home = (req, res) => {
  res.redirect(firstMenuHref(req.role.permissions));
};
