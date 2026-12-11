// Joi schema tạo/sửa danh mục (UC14). Ảnh đại diện đi riêng qua multer (ô "avatar").
const Joi = require("joi");
const { RECORD_STATUS } = require("../config/enum");
const { objectId, html, keptImage, position } = require("./common.validate");

module.exports.save = Joi.object({
  // UC14 luồng 4a: tên trống thì báo, chưa lưu.
  name: Joi.string().trim().min(2).max(100).required()
    .messages({
      "string.base": "Vui lòng nhập tên danh mục!",
      "string.empty": "Vui lòng nhập tên danh mục!",
      "string.min": "Tên danh mục phải có ít nhất 2 ký tự!",
      "string.max": "Tên danh mục không quá 100 ký tự!",
      "any.required": "Vui lòng nhập tên danh mục!"
    }),
  // "" hoặc null: danh mục gốc.
  parentId: objectId("Danh mục cha không hợp lệ!").empty(["", null]).default(null),
  position: position,
  status: Joi.string().valid(...RECORD_STATUS).default("active")
    .messages({ "any.only": "Trạng thái không hợp lệ!", "string.base": "Trạng thái không hợp lệ!" }),
  description: html(20000).default(""),
  avatar: keptImage
});
