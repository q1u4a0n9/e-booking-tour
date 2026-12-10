// Joi schema cho đăng nhập (chép khuôn loginPost của code mẫu, câu báo lỗi tiếng Việt)
// và quên mật khẩu bằng OTP (UC12).
const Joi = require("joi");

// Đường dẫn quay lại sau đăng nhập (UC11 bước 4): chỉ nhận đường dẫn trong /admin của chính
// website. Chặn "//evil.com" hay "https://..." để không bị lợi dụng chuyển sang trang lạ.
const ADMIN_PATH = /^\/admin(\/[^/\\\s][^\\\s]*)?$/;

module.exports.ADMIN_PATH = ADMIN_PATH;

// tlds: false vì email nội bộ có thể dùng đuôi .test, .local (Joi mặc định chỉ nhận đuôi IANA).
const emailRule = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(100).required()
  .messages({
    "string.base": "Email không đúng định dạng!",
    "string.empty": "Vui lòng nhập email!",
    "string.email": "Email không đúng định dạng!",
    "string.max": "Email quá dài!",
    "any.required": "Vui lòng nhập email!"
  });

module.exports.login = Joi.object({
  email: emailRule,
  password: Joi.string().max(100).required()
    .messages({
      "string.base": "Vui lòng nhập mật khẩu!",
      "string.empty": "Vui lòng nhập mật khẩu!",
      "string.max": "Mật khẩu quá dài!",
      "any.required": "Vui lòng nhập mật khẩu!"
    }),
  rememberPassword: Joi.boolean().default(false),
  // Đường dẫn sai mẫu thì bỏ qua (không báo lỗi), đăng nhập xong về trang mặc định.
  next: Joi.string().pattern(ADMIN_PATH).max(300).empty("").failover("")
});

// UC12 bước 1: email nhận mã OTP.
module.exports.forgotPassword = Joi.object({
  email: emailRule
});

// UC12 bước 3: email (trình duyệt gửi lại email đã nhập ở bước 1) + mã 6 số.
module.exports.otpPassword = Joi.object({
  email: emailRule,
  otp: Joi.string().trim().pattern(/^\d{6}$/).required()
    .messages({
      "string.base": "Mã OTP gồm 6 chữ số!",
      "string.empty": "Vui lòng nhập mã OTP!",
      "string.pattern.base": "Mã OTP gồm 6 chữ số!",
      "any.required": "Vui lòng nhập mã OTP!"
    })
});

// Mật khẩu mới nhập hai lần (UC12 bước 5, luồng 5a; dùng lại cho đổi mật khẩu UC13).
const newPasswordRule = Joi.string().min(6).max(100).required()
  .messages({
    "string.base": "Vui lòng nhập mật khẩu mới!",
    "string.empty": "Vui lòng nhập mật khẩu mới!",
    "string.min": "Mật khẩu ít nhất 6 ký tự!",
    "string.max": "Mật khẩu quá dài!",
    "any.required": "Vui lòng nhập mật khẩu mới!"
  });
const confirmRule = (field) => Joi.any().valid(Joi.ref(field)).required()
  .messages({
    "any.only": "Hai mật khẩu chưa khớp!",
    "any.required": "Vui lòng nhập lại mật khẩu!"
  });

module.exports.newPasswordRule = newPasswordRule;
module.exports.confirmRule = confirmRule;

module.exports.resetPassword = Joi.object({
  password: newPasswordRule,
  confirmPassword: confirmRule("password")
});
