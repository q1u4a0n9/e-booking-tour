// Joi schema cho đăng nhập (chép khuôn loginPost của code mẫu, câu báo lỗi tiếng Việt).
const Joi = require("joi");

// Đường dẫn quay lại sau đăng nhập (UC11 bước 4): chỉ nhận đường dẫn trong /admin của chính
// website. Chặn "//evil.com" hay "https://..." để không bị lợi dụng chuyển sang trang lạ.
const ADMIN_PATH = /^\/admin(\/[^/\\\s][^\\\s]*)?$/;

module.exports.ADMIN_PATH = ADMIN_PATH;

module.exports.login = Joi.object({
  // tlds: false vì email nội bộ có thể dùng đuôi .test, .local (Joi mặc định chỉ nhận đuôi IANA).
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(100).required()
    .messages({
      "string.base": "Email không đúng định dạng!",
      "string.empty": "Vui lòng nhập email!",
      "string.email": "Email không đúng định dạng!",
      "string.max": "Email quá dài!",
      "any.required": "Vui lòng nhập email!"
    }),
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
