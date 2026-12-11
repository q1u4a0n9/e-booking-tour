// Joi schema lịch khởi hành (UC15.1). Kiểm tra cần CSDL (ngày ở tương lai theo giờ Việt Nam,
// trùng ngày, điểm đón thuộc tour, số chỗ không thấp hơn số đã đặt) nằm ở DepartureService.
const Joi = require("joi");
const { objectId } = require("./common.validate");

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const date = (label) => Joi.string().trim().pattern(DATE)
  .messages({
    "string.base": `Vui lòng chọn ${label}!`,
    "string.empty": `Vui lòng chọn ${label}!`,
    "string.pattern.base": `${label[0].toUpperCase()}${label.slice(1)} không hợp lệ!`,
    "any.required": `Vui lòng chọn ${label}!`
  });

// Giá: số nguyên VND không âm (tiền là số nguyên, CLAUDE.md).
const money = (label) => Joi.number().integer().min(0).max(1000000000)
  .messages({
    "number.base": `${label} phải là số nguyên không âm!`,
    "number.integer": `${label} phải là số nguyên không âm!`,
    "number.min": `${label} phải là số nguyên không âm!`,
    "number.max": `${label} quá lớn!`,
    "any.required": `Vui lòng nhập ${label.toLowerCase()}!`
  });

// Giá bán khi giảm: để trống là không giảm (lưu null).
const newMoney = (label) => money(label).empty("").allow(null).default(null);

const text = (max) => Joi.string().trim().allow("").max(max).default("");
const time = Joi.string().trim().allow("").pattern(TIME).default("")
  .messages({ "string.pattern.base": "Giờ phải có dạng HH:mm, ví dụ 07:30!" });

const leg = Joi.object({
  type: text(100),
  code: text(50),
  departTime: time,
  arriveTime: time,
  from: text(100),
  to: text(100)
}).default(); // không gửi: tạo object từ giá trị mặc định của từng trường

const common = {
  priceAdult: money("Giá người lớn").min(1).required().messages({ "number.min": "Giá người lớn phải lớn hơn 0!" }),
  priceChildren: money("Giá trẻ em").default(0),
  priceBaby: money("Giá em bé").default(0),
  priceNewAdult: newMoney("Giá bán người lớn"),
  priceNewChildren: newMoney("Giá bán trẻ em"),
  priceNewBaby: newMoney("Giá bán em bé"),
  seats: Joi.number().integer().min(1).max(1000).required()
    .messages({
      "number.base": "Số chỗ phải là số nguyên lớn hơn 0!",
      "number.integer": "Số chỗ phải là số nguyên lớn hơn 0!",
      "number.min": "Số chỗ phải lớn hơn 0!",
      "number.max": "Số chỗ tối đa 1000!",
      "any.required": "Vui lòng nhập tổng số chỗ!"
    }),
  locations: Joi.array().items(objectId("Điểm khởi hành không hợp lệ!")).min(1).max(30).unique().required()
    .messages({
      "array.base": "Chọn ít nhất một điểm khởi hành!",
      "array.min": "Chọn ít nhất một điểm khởi hành!",
      "any.required": "Chọn ít nhất một điểm khởi hành!",
      "array.unique": "Điểm khởi hành bị trùng!"
    }),
  outbound: leg,
  inbound: leg,
  meetingPoint: text(200),
  meetingTime: time,
  note: text(1000)
};

// Thêm lịch: một ngày, hoặc lặp lại mỗi tuần (cùng thứ với ngày đi) đến ngày repeatUntil (UC15.1 bước 3).
module.exports.create = Joi.object({
  departureDate: date("ngày đi").required(),
  returnDate: date("ngày về").required(),
  repeatUntil: date("ngày kết thúc lặp lại").empty(""),
  ...common
});

// Sửa: giá, số chỗ, điểm đón, phương tiện, ghi chú; không đổi ngày đi (mã lịch sinh theo ngày đi).
module.exports.update = Joi.object(common);
