// Tour (lớp Tour trong CLS-01): chỉ còn NỘI DUNG chung của tour (tên, ảnh, điểm khởi hành,
// lịch trình). Giá, số chỗ, ngày đi đã tách sang Departure (R04, R05): một tour nhiều lịch khởi hành.
// Kế thừa AuditableEntity (plugin audit): người tạo, sửa, xóa mềm, thùng rác.
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");
const { RECORD_STATUS } = require("../config/enum"); // enum RecordStatus (CLS-06)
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

// Tour đã có đơn chưa (CLS-01: hasOrders()). R08: tour đã có đơn không được xóa vĩnh viễn.
// TẠM THỜI (GĐ3, chưa có Order – làm ở GĐ5): coi là "đã có đơn" khi một lịch khởi hành của tour
// đã có người giữ chỗ (stock < seats). GĐ5 thay bằng truy vấn Order theo items.departureId để tính
// cả đơn đã hủy, đã hết hạn (xem docs/de-xuat-sua-thiet-ke.md, đề xuất #13).
schema.methods.hasOrders = async function () {
  // Lấy model Departure qua mongoose (không require ở đầu file vì departure.model cũng require tour.model).
  const Departure = this.model("Departure");
  const found = await Departure.exists({ tourId: this._id, $expr: { $lt: ["$stock", "$seats"] } });
  return Boolean(found);
};

module.exports = mongoose.model("Tour", schema, "tours");
