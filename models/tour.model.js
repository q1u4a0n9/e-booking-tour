// Tour (lớp Tour trong CLS-01): chỉ còn NỘI DUNG chung của tour (tên, ảnh, điểm khởi hành,
// lịch trình). Giá, số chỗ, ngày đi đã tách sang Departure (R04, R05): một tour nhiều lịch khởi hành.
// Kế thừa AuditableEntity (plugin audit): người tạo, sửa, xóa mềm, thùng rác.
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");
const { RECORD_STATUS } = require("../config/enum"); // enum RecordStatus (CLS-06)
const Order = require("./order.model");
// Nạp model được tham chiếu để populate tìm thấy.
require("./category.model");
require("./city.model");

// Một ngày trong lịch trình (lớp ScheduleDay, CLS-01): nhúng trong tour vì luôn đọc cùng tour
// (bản Thiết kế mục 2.2). Code mẫu khai báo schedules: Array nên không kiểm tra gì bên trong.
const scheduleDaySchema = new mongoose.Schema({
  day: { type: Number, required: true, min: 1 },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" }
}, { _id: false });

const schema = new mongoose.Schema({
  // Mã tour, ví dụ HG001; mã lịch khởi hành = mã tour + ngày đi (bản Thiết kế mục 2.3).
  code: { type: String, required: true, trim: true, uppercase: true, unique: true },
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  position: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: RECORD_STATUS, default: "active" },
  avatar: { type: String, default: "" },
  images: { type: [String], default: [] },
  // Điểm khởi hành (City); lịch khởi hành chọn trong các điểm này (Departure.locations).
  locations: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: "City" }],
    validate: { validator: (list) => list.length > 0, message: "Chọn ít nhất một điểm khởi hành" }
  },
  destination: { type: String, trim: true, default: "" },
  time: { type: String, trim: true, default: "" },     // "3 ngày 2 đêm"
  vehicle: { type: String, trim: true, default: "" },  // phương tiện chính
  // Trong nước: nhận đặt đến trước ngày đi 3 ngày; nước ngoài: 15 ngày và cần hộ chiếu (R07, R12).
  domestic: { type: Boolean, default: true },
  information: { type: String, default: "" },
  schedules: {
    type: [scheduleDaySchema],
    validate: { validator: (list) => list.length > 0, message: "Cần ít nhất một ngày lịch trình" }
  }
});

schema.plugin(auditPlugin);

// Tour đang mở bán trên trang khách: hoạt động và chưa vào thùng rác (CLS-01: isActive()).
schema.methods.isActive = function () {
  return this.status === "active" && !this.deleted;
};

// Tour đã có đơn chưa (CLS-01: hasOrders()). R08: tour đã có đơn không được xóa vĩnh viễn, chỉ chuyển
// "Dừng hoạt động". Có đơn = có Order chứa một lịch khởi hành của tour, TÍNH CẢ đơn đã hủy, đã hết hạn
// (đơn không bao giờ bị xóa, R20; xóa tour thì đơn cũ mất tên lịch để đối soát). Đề xuất #13: GĐ3 tạm dùng
// "lịch có stock < seats", GĐ5 thay bằng truy vấn này (dùng index items.departureId của orders).
schema.methods.hasOrders = async function () {
  // Departure lấy qua mongoose (không require ở đầu file vì departure.model cũng nạp tour.model).
  const departureIds = await this.model("Departure").find({ tourId: this._id }).distinct("_id");
  if (departureIds.length === 0) {
    return false;
  }
  return Boolean(await Order.exists({ "items.departureId": { $in: departureIds } }));
};

module.exports = mongoose.model("Tour", schema, "tours");
