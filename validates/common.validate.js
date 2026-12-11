// Quy tắc Joi dùng chung cho nhiều form quản trị.
const Joi = require("joi");

// Id tham chiếu (danh mục cha, danh mục của tour, thành phố...): chuỗi 24 ký tự hex (ObjectId).
// Bắt buộc là chuỗi để không ai gửi object như { "$ne": null } vào câu truy vấn (Y4).
module.exports.objectId = (message) => Joi.string().hex().length(24)
  .messages({
    "string.base": message,
    "string.empty": message,
    "string.hex": message,
    "string.length": message,
    "any.required": message
  });

// Nội dung soạn bằng TinyMCE (HTML). Service làm sạch bằng cleanHtml trước khi lưu.
module.exports.html = (max = 50000) => Joi.string().allow("").max(max)
  .messages({ "string.max": "Nội dung quá dài!", "string.base": "Nội dung không hợp lệ!" });

// Đường dẫn ảnh đang giữ khi sửa ("" là bỏ ảnh); file ảnh mới gửi riêng qua multer.
module.exports.keptImage = Joi.string().trim().allow("").max(500);

// Vị trí hiển thị (số nhỏ đứng trước). Ô trống coi như 0.
module.exports.position = Joi.number().integer().min(0).max(100000).empty("").default(0)
  .messages({
    "number.base": "Vị trí phải là số nguyên không âm!",
    "number.integer": "Vị trí phải là số nguyên không âm!",
    "number.min": "Vị trí phải là số nguyên không âm!",
    "number.max": "Vị trí quá lớn!"
  });
