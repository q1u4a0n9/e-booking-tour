// Joi schema thông tin website (UC26). Logo, favicon đi riêng qua multer (ô "logo", "favicon").
const Joi = require("joi");
const { BANK_NAMES } = require("../config/banks");
const { keptImage } = require("./common.validate");

const text = (max, label) => Joi.string().trim().allow("").max(max).default("")
  .messages({ "string.max": `${label} không quá ${max} ký tự!`, "string.base": `${label} không hợp lệ!` });

module.exports.websiteInfo = Joi.object({
  // UC26 luồng 3a: tên website trống thì báo, chưa lưu.
  websiteName: Joi.string().trim().min(2).max(100).required()
    .messages({
      "string.base": "Vui lòng nhập tên website!",
      "string.empty": "Vui lòng nhập tên website!",
      "string.min": "Tên website phải có ít nhất 2 ký tự!",
      "string.max": "Tên website không quá 100 ký tự!",
      "any.required": "Vui lòng nhập tên website!"
    }),
  // Hotline có thể có dấu cách, dấu chấm: "1900 1234".
  phone: text(30, "Số điện thoại").pattern(/^[0-9 .+()-]*$/)
    .messages({ "string.pattern.base": "Số điện thoại chỉ gồm chữ số, dấu cách, dấu chấm!" }),
  email: Joi.string().trim().lowercase().allow("").email({ tlds: { allow: false } }).max(100).default("")
    .messages({ "string.email": "Email không đúng định dạng!", "string.max": "Email quá dài!" }),
  address: text(200, "Địa chỉ"),
  officeHours: text(100, "Giờ làm việc"),
  bankName: Joi.string().trim().allow("").valid("", ...BANK_NAMES).default("")
    .messages({ "any.only": "Vui lòng chọn ngân hàng trong danh sách!" }),
  bankAccount: Joi.string().trim().allow("").pattern(/^\d{6,20}$/).default("")
    .messages({ "string.pattern.base": "Số tài khoản gồm 6–20 chữ số!" }),
  // Chủ tài khoản viết hoa không dấu như trên thẻ, để mã VietQR hiện đúng tên.
  bankOwner: Joi.string().trim().uppercase().allow("").pattern(/^[A-Z ]*$/).max(100).default("")
    .messages({ "string.pattern.base": "Chủ tài khoản viết chữ in hoa không dấu, ví dụ CONG TY TRAVELXHUNTER!", "string.max": "Chủ tài khoản quá dài!" }),
  logo: keptImage,
  favicon: keptImage
})
  // Đã chọn ngân hàng thì phải có số tài khoản và chủ tài khoản (khách mới chuyển khoản được).
  .custom((value, helpers) => {
    const filled = [value.bankName, value.bankAccount, value.bankOwner].filter(Boolean).length;
    if (filled > 0 && filled < 3) {
      return helpers.message("Vui lòng nhập đủ ngân hàng, số tài khoản và chủ tài khoản (hoặc để trống cả ba)!");
    }
    return value;
  });
