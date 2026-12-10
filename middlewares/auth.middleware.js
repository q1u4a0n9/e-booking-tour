// Middleware xác thực trang quản trị (chép ý verifyToken của code mẫu, sửa theo thiết kế):
// đọc JWT trong cookie → nạp tài khoản + nhóm quyền từ DB MỖI request → gắn cho route và layout.
// Nạp lại mỗi request nên khóa tài khoản hay đổi quyền có hiệu lực ngay ở lần thao tác
// tiếp theo (UC24 bước 5, UC25), không phải chờ JWT hết hạn.
const jwt = require("jsonwebtoken");
const AccountAdmin = require("../models/account-admin.model");
const authService = require("../services/auth.service");
const { asyncHandler } = require("../helpers/async-handler.helper");
const { visibleMenu } = require("../helpers/admin-menu.helper");
const AppError = require("../helpers/app-error.helper");
const { TOKEN_COOKIE, COOKIE_PATH, RESET_COOKIE, RESET_COOKIE_PATH } = require("../config/auth");

const LOGIN_URL = "/admin/account/login";

// Tài khoản đang đăng nhập từ cookie, hoặc null nếu không có, token sai/hết hạn,
// tài khoản bị khóa, bị xóa hoặc mất nhóm quyền.
const findAccountByToken = async (token) => {
  if (typeof token !== "string" || !token) {
    return null;
  }

  let payload;
  try {
    payload = jwt.verify(token, authService.secret());
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return null; // token giả mạo hoặc hết hạn: coi như chưa đăng nhập
    }
    throw error; // lỗi khác (ví dụ thiếu JWT_SECRET) để errorHandler ghi log
  }

  const account = await AccountAdmin
    .findOne({ _id: payload.id, email: payload.email, deleted: false })
    .populate("role");

  if (!account || account.status !== "active" || !account.role) {
    return null;
  }
  return account;
};

module.exports.findAccountByToken = findAccountByToken;

// Chưa đăng nhập: trang (GET) thì chuyển về trang đăng nhập, kèm ?next= để đăng nhập xong
// quay lại đúng trang (UC11 bước 4); API (POST, PATCH...) thì trả 401 JSON cho fetch().
const rejectUnauthenticated = (req, res) => {
  res.clearCookie(TOKEN_COOKIE, { path: COOKIE_PATH });

  if (req.method === "GET") {
    const next = req.originalUrl !== "/admin" && req.originalUrl !== "/admin/"
      ? `?next=${encodeURIComponent(req.originalUrl)}`
      : "";
    return res.redirect(LOGIN_URL + next);
  }

  return res.status(401).json({
    code: "error",
    message: "Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.",
    redirect: LOGIN_URL
  });
};

// Bảo vệ mọi route quản trị đứng sau nó ("đường dẫn bảo mật").
module.exports.verifyToken = asyncHandler(async (req, res, next) => {
  const account = await findAccountByToken(req.cookies && req.cookies[TOKEN_COOKIE]);
  if (!account) {
    return rejectUnauthenticated(req, res);
  }

  // Cho route, controller, requirePermission dùng.
  req.account = account;
  req.role = account.role;

  // Cho layout quản trị: tài khoản trên header, menu chỉ hiện mục có quyền.
  res.locals.account = { id: account.id, fullName: account.fullName, email: account.email, avatar: account.avatar };
  res.locals.role = { name: account.role.name };
  res.locals.permissions = account.role.permissions;
  res.locals.adminMenu = visibleMenu(account.role.permissions);

  next();
});

// Phiên đặt lại mật khẩu (UC12 bước 5–6, "Nhân viên (phiên sau OTP)" trong bản Thiết kế 4.2):
// chỉ qua khi cookie resetToken còn hiệu lực; gắn tài khoản vào req.resetAccount.
module.exports.verifyResetToken = asyncHandler(async (req, res, next) => {
  const account = await authService.findAccountByResetToken(req.cookies && req.cookies[RESET_COOKIE]);
  if (!account) {
    res.clearCookie(RESET_COOKIE, { path: RESET_COOKIE_PATH });
    throw new AppError("Phiên đặt lại mật khẩu đã hết hạn, vui lòng gửi lại mã OTP", 401);
  }
  req.resetAccount = account;
  next();
});
