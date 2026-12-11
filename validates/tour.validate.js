// Joi schema tạo/sửa tour (UC15). Tour không còn giá, số chỗ, ngày đi (nhập ở lịch khởi hành).
// Ảnh đi riêng qua multer: ô "avatar" (1 ảnh), ô "images" (tối đa 10 ảnh).
const Joi = require("joi");
const { RECORD_STATUS } = require("../config/enum");
const { objectId, html, keptImage, position } = require("./common.validate");

const MAX_IMAGES = 10;

const text = (max, label) => Joi.string().trim().allow("").max(max).default("")
  .messages({ "string.max": `${label} không quá ${max} ký tự!`, "string.base": `${label} không hợp lệ!` });

// Một ngày lịch trình: tiêu đề bắt buộc, nội dung soạn bằng TinyMCE.
const scheduleDay = Joi.object({
  title: Joi.string().trim().min(1).max(200).required()
    .messages({
      "string.empty": "Mỗi ngày lịch trình cần có tiêu đề!",
      "any.required": "Mỗi ngày lịch trình cần có tiêu đề!",
      "string.max": "Tiêu đề ngày lịch trình không quá 200 ký tự!",
      "string.base": "Tiêu đề ngày lịch trình không hợp lệ!"
    }),
  description: html(50000).default("")
});

const fields = {
  name: Joi.string().trim().min(2).max(200).required()
    .messages({
      "string.base": "Vui lòng nhập tên tour!",
      "string.empty": "Vui lòng nhập tên tour!",
      "string.min": "Tên tour phải có ít nhất 2 ký tự!",
      "string.max": "Tên tour không quá 200 ký tự!",
      "any.required": "Vui lòng nhập tên tour!"
    }),
  categoryId: objectId("Vui lòng chọn danh mục!").required(),
  status: Joi.string().valid(...RECORD_STATUS).default("active")
    .messages({ "any.only": "Trạng thái không hợp lệ!", "string.base": "Trạng thái không hợp lệ!" }),
  position: position,
  locations: Joi.array().items(objectId("Điểm khởi hành không hợp lệ!")).min(1).max(30).unique().required()
    .messages({
      "array.base": "Chọn ít nhất một điểm khởi hành!",
      "array.min": "Chọn ít nhất một điểm khởi hành!",
      "any.required": "Chọn ít nhất một điểm khởi hành!",
      "array.unique": "Điểm khởi hành bị trùng!"
    }),
  destination: text(200, "Điểm đến"),
  time: text(100, "Thời gian"),
  vehicle: text(100, "Phương tiện"),
  domestic: Joi.boolean().default(true).messages({ "boolean.base": "Loại tour không hợp lệ!" }),
  information: html(100000).default(""),
  // UC15 bước 2: ít nhất một ngày lịch trình.
  schedules: Joi.array().items(scheduleDay).min(1).max(60).required()
    .messages({
      "array.base": "Cần ít nhất một ngày lịch trình!",
      "array.min": "Cần ít nhất một ngày lịch trình!",
      "array.max": "Lịch trình tối đa 60 ngày!",
      "any.required": "Cần ít nhất một ngày lịch trình!"
    }),
  avatar: keptImage,
  // Album theo thứ tự đang hiện: đường dẫn ảnh cũ hoặc "new" thay cho file mới (UploadService.resolveImages).
  images: Joi.array().items(Joi.string().trim().max(500)).max(MAX_IMAGES)
    .messages({ "array.max": `Tối đa ${MAX_IMAGES} ảnh!` })
};

// Tạo: phải có mã tour, 3–10 chữ in hoa hoặc số (FE-preview), ví dụ HG001.
module.exports.create = Joi.object({
  code: Joi.string().trim().uppercase().pattern(/^[A-Z0-9]{3,10}$/).required()
    .messages({
      "string.base": "Vui lòng nhập mã tour!",
      "string.empty": "Vui lòng nhập mã tour!",
      "string.pattern.base": "Mã tour gồm 3–10 chữ in hoa hoặc số!",
      "any.required": "Vui lòng nhập mã tour!"
    }),
  ...fields
});

// Sửa: không đổi mã tour (mã lịch khởi hành đã sinh theo mã này); gửi kèm code thì bị bỏ.
module.exports.update = Joi.object(fields);

// Khôi phục từ thùng rác; status "inactive" là khôi phục và dừng hoạt động luôn (R08).
module.exports.restore = Joi.object({
  status: Joi.string().valid("inactive").messages({ "any.only": "Trạng thái không hợp lệ!", "string.base": "Trạng thái không hợp lệ!" })
});

module.exports.MAX_IMAGES = MAX_IMAGES;
