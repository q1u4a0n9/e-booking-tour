// Joi schema giỏ hàng (UC03). Giỏ lưu ở trình duyệt nên chỉ nhận mã lịch, điểm đón, số khách; trường khác
// (kể cả giá do ai đó tự thêm) bị validate() bỏ đi (stripUnknown), giá luôn lấy từ CSDL.
const Joi = require("joi");
const { objectId } = require("./common.validate");
const { MAX_GUESTS } = require("../helpers/booking.helper");

const MAX_LINES = 30;
const INVALID = "Giỏ hàng không hợp lệ, vui lòng tải lại trang!";

const guests = Joi.number().integer().min(0).max(MAX_GUESTS).default(0)
  .messages({ "number.base": INVALID, "number.integer": INVALID, "number.min": INVALID, "number.max": INVALID });

module.exports.detail = Joi.object({
  items: Joi.array().items(Joi.object({
    departureId: objectId(INVALID).required(),
    locationFrom: objectId(INVALID).allow("").default(""),
    adult: guests,
    children: guests,
    baby: guests
  })).max(MAX_LINES).unique("departureId").required()
    .messages({
      "array.base": INVALID,
      "array.max": `Giỏ hàng tối đa ${MAX_LINES} lịch khởi hành!`,
      "array.unique": INVALID,
      "any.required": INVALID,
      "object.base": INVALID
    })
});
