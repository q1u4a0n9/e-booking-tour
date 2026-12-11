// Joi schema đăng ký nhận tin (UC08 bước 2, luồng 2a).
const Joi = require("joi");

const INVALID = "Email chưa đúng định dạng";

module.exports.subscribe = Joi.object({
  // tlds: false: nhận cả đuôi tên miền mới hoặc nội bộ (.test), chỉ cần đúng dạng ten@mien.duoi.
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(100).required()
    .messages({
      "string.base": INVALID,
      "string.empty": "Vui lòng nhập email",
      "string.email": INVALID,
      "string.max": "Email quá dài",
      "any.required": "Vui lòng nhập email"
    })
});
