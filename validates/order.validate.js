// Joi schema đặt tour (UC04 bước 4; R11, R12, R15). Trình duyệt chỉ gửi người liên hệ, lựa chọn thanh toán, mã lịch,
// điểm đón, số khách và hành khách; giá, tổng tiền, trạng thái... có gửi kèm cũng bị validate() bỏ (stripUnknown).
// Quy tắc cần dữ liệu trong CSDL (lịch còn nhận đặt, độ tuổi theo ngày đi, hộ chiếu tour nước ngoài, được cọc
// không) kiểm ở BookingService.createOrder.
const Joi = require("joi");
const { objectId } = require("./common.validate");
const { MAX_GUESTS } = require("../helpers/booking.helper");
const { PAYMENT_METHOD, PAYMENT_TYPE, PASSENGER_TYPE, GENDER } = require("../config/enum");

const MAX_LINES = 30;
const INVALID = "Dữ liệu đặt tour không hợp lệ, vui lòng tải lại trang!";
const DATE = /^\d{4}-\d{2}-\d{2}$/; // "2026-12-20" từ ô <input type="date">, đổi sang Date giờ Việt Nam ở service

const text = (max, label) => Joi.string().trim().allow("").max(max).default("")
  .messages({ "string.base": `${label} không hợp lệ`, "string.max": `${label} quá dài` });

const guests = (min, minMessage = INVALID) => Joi.number().integer().min(min).max(MAX_GUESTS).default(min)
  .messages({ "number.base": INVALID, "number.integer": INVALID, "number.min": minMessage, "number.max": `Mỗi đơn tối đa ${MAX_GUESTS} khách` });

const passenger = Joi.object({
  departureId: objectId(INVALID).required(),
  type: Joi.string().valid(...PASSENGER_TYPE).required().messages({ "any.only": INVALID, "any.required": INVALID, "string.base": INVALID }),
  fullName: Joi.string().trim().min(1).max(100).required()
    .messages({ "string.empty": "Nhập họ tên từng hành khách", "any.required": "Nhập họ tên từng hành khách", "string.max": "Họ tên hành khách quá dài", "string.base": INVALID }),
  gender: Joi.string().valid(...GENDER).required()
    .messages({ "any.only": "Chọn giới tính từng hành khách", "any.required": "Chọn giới tính từng hành khách", "string.base": INVALID }),
  birthday: Joi.string().pattern(DATE).required()
    .messages({ "string.pattern.base": "Ngày sinh hành khách không hợp lệ", "string.empty": "Nhập ngày sinh từng hành khách", "any.required": "Nhập ngày sinh từng hành khách", "string.base": INVALID }),
  idNumber: Joi.string().trim().allow("").pattern(/^(\d{9}|\d{12})$/).default("")
    .messages({ "string.pattern.base": "CCCD gồm 12 chữ số", "string.base": INVALID }),
  passportNumber: text(20, "Số hộ chiếu"),
  passportExpiry: Joi.string().allow("").pattern(DATE).default("")
    .messages({ "string.pattern.base": "Ngày hết hạn hộ chiếu không hợp lệ", "string.base": INVALID })
});

module.exports.create = Joi.object({
  // Người liên hệ (R12): họ tên, SĐT, email bắt buộc.
  fullName: Joi.string().trim().min(1).max(100).required()
    .messages({ "string.empty": "Nhập họ và tên người liên hệ", "any.required": "Nhập họ và tên người liên hệ", "string.max": "Họ tên quá dài", "string.base": INVALID }),
  // Bỏ dấu cách khách gõ ("0912 345 678") rồi mới kiểm tra.
  phone: Joi.string().replace(/\s/g, "").pattern(/^0\d{9}$/).required()
    .messages({ "string.pattern.base": "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0", "string.empty": "Nhập số điện thoại", "any.required": "Nhập số điện thoại", "string.base": INVALID }),
  email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(100).required()
    .messages({ "string.email": "Email chưa đúng định dạng", "string.empty": "Nhập email để nhận xác nhận và mã đơn", "any.required": "Nhập email để nhận xác nhận và mã đơn", "string.max": "Email quá dài", "string.base": INVALID }),
  address: text(200, "Địa chỉ"),
  note: text(1000, "Yêu cầu thêm"),
  paymentMethod: Joi.string().valid(...PAYMENT_METHOD).required()
    .messages({ "any.only": "Chọn phương thức thanh toán", "any.required": "Chọn phương thức thanh toán", "string.base": INVALID }),
  paymentType: Joi.string().valid(...PAYMENT_TYPE).required()
    .messages({ "any.only": "Chọn trả đủ hoặc đặt cọc", "any.required": "Chọn trả đủ hoặc đặt cọc", "string.base": INVALID }),
  agreedTerms: Joi.boolean().valid(true).required()
    .messages({ "any.only": "Cần đồng ý Điều khoản và Chính sách hủy tour", "any.required": "Cần đồng ý Điều khoản và Chính sách hủy tour", "boolean.base": INVALID }),
  passengerInfoLater: Joi.boolean().default(false).messages({ "boolean.base": INVALID }),
  items: Joi.array().items(Joi.object({
    departureId: objectId(INVALID).required(),
    locationFrom: objectId(INVALID).allow("").default(""),
    adult: guests(1, "Mỗi tour cần ít nhất 1 người lớn"), // R11
    children: guests(0),
    baby: guests(0)
  })).min(1).max(MAX_LINES).unique((a, b) => a.departureId.toLowerCase() === b.departureId.toLowerCase()).required()
    .messages({
      "array.base": INVALID,
      "array.min": "Chưa có lịch nào được chọn để đặt",
      "array.max": `Mỗi đơn tối đa ${MAX_LINES} lịch khởi hành`,
      "array.unique": INVALID,
      "any.required": "Chưa có lịch nào được chọn để đặt",
      "object.base": INVALID
    }),
  passengers: Joi.array().items(passenger).max(MAX_GUESTS).default([])
    .messages({ "array.base": INVALID, "array.max": INVALID, "object.base": INVALID })
});

// Tra cứu đơn (UC06 bước 1): mã đơn + SĐT đã dùng khi đặt. Chỉ kiểm dạng; sai mã hay sai SĐT thì service báo chung
// một câu (luồng 2a). Chuỗi bắt buộc (không nhận object như { "$ne": "" }, Y4).
module.exports.lookup = Joi.object({
  code: Joi.string().trim().uppercase().pattern(/^OD\d{10}$/).required()
    .messages({ "string.pattern.base": "Mã đơn gồm OD và 10 chữ số, ví dụ OD2612120417", "string.empty": "Nhập mã đơn", "any.required": "Nhập mã đơn", "string.base": INVALID }),
  phone: Joi.string().replace(/\s/g, "").pattern(/^0\d{9}$/).required()
    .messages({ "string.pattern.base": "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0", "string.empty": "Nhập số điện thoại đặt tour", "any.required": "Nhập số điện thoại đặt tour", "string.base": INVALID })
});
