// AuthService (CLS-05): nghiệp vụ đăng nhập (UC11) và quên mật khẩu bằng OTP (UC12) trang quản trị.
// Controller chỉ nhận request và đặt cookie; kiểm tra tài khoản, mật khẩu, mã OTP, ký JWT nằm ở đây.
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const AccountAdmin = require("../models/account-admin.model");
const ForgotPassword = require("../models/forgot-password.model");
const emailService = require("./email.service");
const AppError = require("../helpers/app-error.helper");
const { hashPassword } = require("../helpers/password.helper");
const SettingWebsiteInfo = require("../models/setting-website-info.model");
const { renderEmail } = require("../helpers/email-template.helper");
const {
  SESSION_DAYS, REMEMBER_DAYS, OTP_TTL_MINUTES, OTP_MAX_ATTEMPTS, OTP_RESEND_SECONDS, RESET_MINUTES
} = require("../config/auth");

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

// ---------------- Quên mật khẩu bằng OTP (UC12) ----------------

const NO_ACTIVE_ACCOUNT = "Không tìm thấy tài khoản đang hoạt động với email này";
const OTP_INVALID = "Mã OTP không đúng hoặc đã hết hạn";
const OTP_TOO_MANY = `Bạn đã nhập sai ${OTP_MAX_ATTEMPTS} lần, vui lòng gửi mã mới`;
const EMAIL_FAILED = "Không gửi được email, vui lòng thử lại sau";

const activeAccount = (filter) => AccountAdmin.findOne({ ...filter, deleted: false, status: "active" });

// Mã 6 số từ crypto.randomInt: không đoán trước được (code mẫu dùng Math.random, lỗi Y6).
// padStart giữ số 0 ở đầu, ví dụ 7 → "000007".
const generateOtp = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");

// Gửi mã OTP (CLS-05: sendOtp(email)), UC12 bước 2.
module.exports.sendOtp = async (email) => {
  const account = await activeAccount({ email });
  if (!account) {
    throw new AppError(NO_ACTIVE_ACCOUNT, 404); // UC12 luồng 2a: sai email hoặc tài khoản đã khóa
  }

  const last = await ForgotPassword.findOne({ email }).sort({ createdAt: -1 });
  const waitMs = last ? last.createdAt.getTime() + OTP_RESEND_SECONDS * 1000 - Date.now() : 0;
  if (waitMs > 0) {
    throw new AppError(`Vui lòng chờ ${Math.ceil(waitMs / 1000)} giây rồi gửi lại mã`, 429);
  }

  // Mỗi email chỉ giữ một mã: gửi mã mới thì mã cũ hết hiệu lực.
  const otp = generateOtp();
  await ForgotPassword.deleteMany({ email });
  const record = await ForgotPassword.create({
    email,
    otp: await bcrypt.hash(otp, 10),
    attempts: 0,
    expireAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000)
  });

  try {
    const website = await SettingWebsiteInfo.current();
    const html = renderEmail("otp", { fullName: account.fullName, otp, minutes: OTP_TTL_MINUTES, website });
    await emailService.send(email, "Mã OTP đặt lại mật khẩu", html);
  } catch (error) {
    // Thư không đi được thì mã vô dụng: xóa để lần sau gửi lại ngay, không phải chờ 60 giây.
    // Lỗi gốc gắn vào cause để errorHandler ghi log (người dùng chỉ thấy câu chung).
    await ForgotPassword.deleteOne({ _id: record._id });
    const appError = new AppError(EMAIL_FAILED, 503);
    appError.cause = error;
    throw appError;
  }
};

// Kiểm tra mã OTP (CLS-05: verifyOtp(email, otp)), UC12 bước 4. Đúng thì trả true, sai thì ném AppError.
module.exports.verifyOtp = async (email, otp) => {
  // Tăng số lần thử TRƯỚC khi so mã, trong một lệnh nguyên tử: gửi nhiều request cùng lúc
  // cũng không thử được quá OTP_MAX_ATTEMPTS lần.
  const record = await ForgotPassword.findOneAndUpdate(
    { email, expireAt: { $gt: new Date() }, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { new: true }
  );
  if (!record) {
    throw new AppError(OTP_INVALID, 400);
  }

  if (!(await bcrypt.compare(String(otp), record.otp))) {
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await ForgotPassword.deleteOne({ _id: record._id }); // UC12 luồng 4a: hủy mã
      throw new AppError(OTP_TOO_MANY, 400);
    }
    throw new AppError(OTP_INVALID, 400);
  }

  // Xóa mã ngay: mỗi mã chỉ dùng được một lần. deletedCount khác 1 nghĩa là một request
  // khác vừa dùng mã này trước.
  const { deletedCount } = await ForgotPassword.deleteOne({ _id: record._id });
  if (deletedCount !== 1) {
    throw new AppError(OTP_INVALID, 400);
  }
  return true;
};

// Khóa ký phiên đặt lại mật khẩu = JWT_SECRET + chuỗi băm mật khẩu hiện tại. Nhờ vậy:
// - đổi mật khẩu xong, phiên tự mất hiệu lực (dùng một lần);
// - khác khóa với cookie đăng nhập, nên không lấy phiên này thay cookie đăng nhập được.
const resetSecret = (account) => secret() + account.password;

// Mở phiên tạm sau khi nhập đúng OTP (UC12 bước 4): JWT sống RESET_MINUTES phút.
module.exports.createResetToken = async (email) => {
  const account = await activeAccount({ email });
  if (!account) {
    throw new AppError(ACCOUNT_INACTIVE, 403);
  }
  return jwt.sign({ id: account.id }, resetSecret(account), { expiresIn: `${RESET_MINUTES}m` });
};

// Tài khoản của phiên đặt lại mật khẩu, hoặc null nếu phiên sai, hết hạn hoặc đã dùng.
// Phải đọc id trong token (chưa tin) để nạp tài khoản, rồi mới kiểm chữ ký bằng mật khẩu hiện tại.
module.exports.findAccountByResetToken = async (token) => {
  const decoded = typeof token === "string" ? jwt.decode(token) : null;
  if (!decoded || typeof decoded.id !== "string" || !/^[a-f0-9]{24}$/.test(decoded.id)) {
    return null;
  }

  const account = await activeAccount({ _id: decoded.id });
  if (!account) {
    return null;
  }
  try {
    jwt.verify(token, resetSecret(account));
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return null;
    }
    throw error;
  }
  return account;
};

// Đặt mật khẩu mới (CLS-05: resetPassword(id, pass)), UC12 bước 6. Trả tài khoản đã lưu.
module.exports.resetPassword = async (id, pass) => {
  const account = await activeAccount({ _id: id });
  if (!account) {
    throw new AppError(ACCOUNT_INACTIVE, 403);
  }
  account.password = await hashPassword(pass);
  account.updatedBy = account._id; // chính nhân viên tự đổi
  await account.save();
  return account;
};

module.exports.LOGIN_FAILED = LOGIN_FAILED;
module.exports.ACCOUNT_INACTIVE = ACCOUNT_INACTIVE;
module.exports.NO_ACTIVE_ACCOUNT = NO_ACTIVE_ACCOUNT;
module.exports.OTP_INVALID = OTP_INVALID;
module.exports.OTP_TOO_MANY = OTP_TOO_MANY;
module.exports.EMAIL_FAILED = EMAIL_FAILED;
