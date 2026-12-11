// Joi schema tạo/sửa tài khoản nhân viên (UC24).
const Joi = require("joi");
const { ACCOUNT_STATUS } = require("../config/enum");
const { keptImage } = require("./common.validate");

const fullName = Joi.string().trim().min(2).max(50)
  .messages({
    "string.base": "Vui lòng nhập họ tên!",
    "string.empty": "Vui lòng nhập họ tên!",
    "string.min": "Họ tên phải có ít nhất 2 ký tự!",
    "string.max": "Họ tên không quá 50 ký tự!",
    "any.required": "Vui lòng nhập họ tên!"
  });

const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(100)
  .messages({
    "string.base": "Email không đúng định dạng!",
    "string.empty": "Vui lòng nhập email!",
    "string.email": "Email không đúng định dạng!",
    "string.max": "Email quá dài!",
    "any.required": "Vui lòng nhập email!"
  });

// Số điện thoại Việt Nam: 10 số bắt đầu bằng 0, cho phép để trống.
const phone = Joi.string().trim().pattern(/^0\d{9}$/).allow("")
  .messages({ "string.pattern.base": "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0!" });

// Mật khẩu ít nhất 6 ký tự (UC24 luồng 3a).
const password = Joi.string().min(6).max(100)
  .messages({
    "string.base": "Vui lòng nhập mật khẩu!",
    "string.empty": "Vui lòng nhập mật khẩu!",
    "string.min": "Mật khẩu phải có ít nhất 6 ký tự!",
    "string.max": "Mật khẩu quá dài!",
    "any.required": "Vui lòng nhập mật khẩu ban đầu!"
  });

// Id nhóm quyền: chuỗi 24 ký tự hex (ObjectId), tránh gửi object vào truy vấn.
const role = Joi.string().hex().length(24)
  .messages({
    "string.base": "Vui lòng chọn nhóm quyền!",
    "string.empty": "Vui lòng chọn nhóm quyền!",
    "string.hex": "Nhóm quyền không hợp lệ!",
    "string.length": "Nhóm quyền không hợp lệ!",
    "any.required": "Vui lòng chọn nhóm quyền!"
  });

const status = Joi.string().valid(...ACCOUNT_STATUS)
  .messages({ "any.only": "Trạng thái không hợp lệ!", "string.base": "Trạng thái không hợp lệ!" });

module.exports.create = Joi.object({
  fullName: fullName.required(),
  email: email.required(),
  phone: phone.default(""),
  password: password.required(),
  role: role.required(),
  status: status.default("active"),
  avatar: keptImage
});

// Sửa: chỉ gửi trường cần đổi (nút Khóa/Mở khóa chỉ gửi status). Không đổi mật khẩu ở đây:
// nhân viên tự đổi (UC13) hoặc dùng quên mật khẩu (UC12).
module.exports.update = Joi.object({
  fullName: fullName,
  email: email,
  phone: phone,
  role: role,
  status: status,
  // Đường dẫn ảnh đang giữ ("" là bỏ ảnh); file ảnh mới đi riêng ở ô "avatar". Nút Khóa không gửi: giữ ảnh cũ.
  avatar: keptImage
}).min(1).messages({ "object.min": "Không có thông tin nào để lưu!" });

// Quy tắc họ tên, số điện thoại dùng lại cho hồ sơ cá nhân (validates/profile.validate.js).
module.exports.rules = { fullName, phone };
