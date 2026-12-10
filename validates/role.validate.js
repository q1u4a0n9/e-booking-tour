// Joi schema tạo/sửa nhóm quyền (UC25).
const Joi = require("joi");
const { PERMISSION_CODES } = require("../config/permission");

module.exports.save = Joi.object({
  name: Joi.string().trim().min(2).max(50).required()
    .messages({
      "string.base": "Vui lòng nhập tên nhóm!",
      "string.empty": "Vui lòng nhập tên nhóm!",
      "string.min": "Tên nhóm phải có ít nhất 2 ký tự!",
      "string.max": "Tên nhóm không quá 50 ký tự!",
      "any.required": "Vui lòng nhập tên nhóm!"
    }),
  description: Joi.string().trim().max(200).allow("").default("")
    .messages({ "string.max": "Mô tả không quá 200 ký tự!" }),
  // Chỉ nhận mã có trong config/permission.js, không trùng (lọc mã tự bịa như getRoleData của code mẫu).
  permissions: Joi.array().items(Joi.string().valid(...PERMISSION_CODES)).unique().default([])
    .messages({
      "array.base": "Danh sách quyền không hợp lệ!",
      "any.only": "Có mã quyền không hợp lệ!",
      "array.unique": "Có mã quyền bị lặp!"
    })
});
