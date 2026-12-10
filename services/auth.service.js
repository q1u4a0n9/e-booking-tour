// AuthService (CLS-05): nghiệp vụ đăng nhập trang quản trị.
// Controller chỉ nhận request và đặt cookie; kiểm tra tài khoản, mật khẩu, ký JWT nằm ở đây.
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const AccountAdmin = require("../models/account-admin.model");
const AppError = require("../helpers/app-error.helper");
const { SESSION_DAYS, REMEMBER_DAYS } = require("../config/auth");

const LOGIN_FAILED = "Email hoặc mật khẩu không đúng";
const ACCOUNT_INACTIVE = "Tài khoản không hoạt động";

// Chuỗi băm của một mật khẩu ngẫu nhiên không ai biết. Email không tồn tại vẫn so
// mật khẩu với chuỗi này, để thời gian trả lời giống hệt email có thật: kẻ xấu
// không đo thời gian để dò email nào có trong hệ thống.
const DUMMY_HASH = "$2b$10$QG/EOhzQciibu56tiJNCFOxT8UjqQ5OrEGXsp8GFRC1E/Ov4y1m1e";

// Khóa ký JWT lấy từ biến môi trường. Thiếu thì báo lỗi rõ để người vận hành biết sửa
// (errorHandler ghi log, người dùng chỉ thấy câu chung).
const secret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error("Thiếu biến môi trường JWT_SECRET");
  }
  return process.env.JWT_SECRET;
};

module.exports.secret = secret;

// Đăng nhập (CLS-05: login(email, pass, remember)). Trả về JWT và tài khoản
// (đã nạp nhóm quyền) để controller chọn trang mở đầu theo quyền (UC11 bước 4).
// Sai email hay sai mật khẩu đều báo CHUNG một câu (UC11 luồng 2a, sửa Y14 của code mẫu).
module.exports.login = async (email, pass, remember) => {
  const account = await AccountAdmin.findOne({ email: email, deleted: false }).populate("role");

  const passwordOk = account
    ? await account.checkPassword(pass)
    : await bcrypt.compare(String(pass), DUMMY_HASH);
  if (!passwordOk) {
    throw new AppError(LOGIN_FAILED, 401);
  }

  // Chỉ báo "không hoạt động" sau khi mật khẩu đúng, nên không lộ trạng thái cho người lạ.
  if (account.status !== "active" || !account.role) {
    throw new AppError(ACCOUNT_INACTIVE, 403);
  }

  // JWT chỉ chứa id, email; KHÔNG chứa quyền. Quyền được nạp lại từ DB mỗi request
  // (middleware verifyToken), nên khóa tài khoản hay đổi quyền có hiệu lực ngay.
  const days = remember ? REMEMBER_DAYS : SESSION_DAYS;
  const token = jwt.sign({ id: account.id, email: account.email }, secret(), { expiresIn: `${days}d` });

  return { token, account };
};

module.exports.LOGIN_FAILED = LOGIN_FAILED;
module.exports.ACCOUNT_INACTIVE = ACCOUNT_INACTIVE;
