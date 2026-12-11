// Lịch khởi hành (lớp Departure trong CLS-01, collection departures – bản Thiết kế mục 2.3, 2.6).
// Một tour có nhiều lịch; mỗi lịch có ngày đi/về, giá 3 loại khách, số chỗ CHUNG cho người lớn +
// trẻ em (em bé không chiếm chỗ, R06), phương tiện chiều đi/về, điểm đón. Kế thừa AuditableEntity.
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");
const { DEPARTURE_STATUS } = require("../config/enum"); // enum DepartureStatus (CLS-06)
require("./tour.model");
require("./city.model");

// Chặng phương tiện (lớp TransportLeg, CLS-01): chiều đi hoặc chiều về.
const legSchema = new mongoose.Schema({
  type: { type: String, trim: true, default: "" },       // "Xe giường nằm", "Máy bay"...
  code: { type: String, trim: true, default: "" },       // số hiệu chuyến, ví dụ VJ1831
  departTime: { type: String, trim: true, default: "" }, // "05:30"
  arriveTime: { type: String, trim: true, default: "" }, // "08:00"
  from: { type: String, trim: true, default: "" },
  to: { type: String, trim: true, default: "" }
}, { _id: false });

const price = { type: Number, required: true, min: 0 };
const newPrice = { type: Number, min: 0, default: null }; // null: không giảm giá

const schema = new mongoose.Schema({
  code: { type: String, required: true },  // mã tour + ngày đi, ví dụ HG001-201226
  tourId: { type: mongoose.Schema.Types.ObjectId, ref: "Tour", required: true },
  departureDate: { type: Date, required: true },
  returnDate: { type: Date, required: true },
  bookingDeadline: { type: Date, required: true },        // hạn nhận đặt (R07)
  priceAdult: price,
  priceChildren: price,
  priceBaby: price,
  priceNewAdult: newPrice,
  priceNewChildren: newPrice,
  priceNewBaby: newPrice,
  // seats: tổng số chỗ = số chỗ công ty đã giữ với hãng bay, khách sạn, nhà xe (UC15.1).
  // stock: số chỗ còn lại, không bao giờ âm (min: 0, và lệnh trừ chỗ có điều kiện stock >= qty).
  seats: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 0 },
  outbound: { type: legSchema, default: () => ({}) },
  inbound: { type: legSchema, default: () => ({}) },
  meetingPoint: { type: String, trim: true, default: "" },
  meetingTime: { type: String, trim: true, default: "" }, // "HH:mm"
  note: { type: String, trim: true, default: "" },
  locations: [{ type: mongoose.Schema.Types.ObjectId, ref: "City" }], // điểm đón áp dụng
  status: { type: String, enum: DEPARTURE_STATUS, default: "open" }
});

schema.plugin(auditPlugin); // kế thừa AuditableEntity
// Một tour không có hai lịch trùng ngày, mã lịch không trùng (bản Thiết kế mục 2.4). Chỉ tính lịch CHƯA xóa
// (partial index, như slug của Category): xóa lịch tạo nhầm rồi vẫn mở lại được đúng ngày đó.
const uniqueNotDeleted = () => ({ unique: true, partialFilterExpression: { deleted: false } });
schema.index({ code: 1 }, uniqueNotDeleted());
schema.index({ tourId: 1, departureDate: 1 }, uniqueNotDeleted());

// Số chỗ đã có người giữ (đơn đã đặt).
schema.virtual("booked").get(function () {
  return this.seats - this.stock;
});

// Còn nhận đặt không (CLS-01: isBookable(now)): đang Mở bán, còn chỗ, chưa qua hạn đặt (R07).
schema.methods.isBookable = function (now = new Date()) {
  return this.status === "open" && !this.deleted && this.stock > 0 && now.getTime() <= this.bookingDeadline.getTime();
};

// Cùng điều kiện với isBookable nhưng viết thành bộ lọc Mongo, để lấy danh sách lịch còn nhận đặt
// mà không phải nạp mọi lịch rồi mới loại. Sửa một chỗ thì sửa cả hai.
schema.statics.bookableFilter = (now = new Date()) => ({
  status: "open", deleted: false, stock: { $gt: 0 }, bookingDeadline: { $gte: now }
});

const checkQty = (qty) => {
  if (!Number.isInteger(qty) || qty < 0) {
    throw new Error("Số chỗ phải là số nguyên không âm");
  }
};

// Giữ qty chỗ (CLS-01: reserve(qty): Boolean). Đây là lệnh trừ CÓ ĐIỀU KIỆN, nguyên tử
// (bản Thiết kế mục 2.5, SEQ-01, SEQ-02): MongoDB chỉ trừ khi lịch đang Mở bán VÀ stock >= qty,
// điều kiện và phép trừ chạy trong cùng một lệnh trên một document nên hai người cùng đặt chỗ
// cuối không thể cùng trừ được. Trả false khi không đủ chỗ (người gọi báo "Hết chỗ").
// session: GĐ5 truyền session của transaction (đơn nhiều dòng thiếu chỗ một dòng thì hủy cả đơn).
schema.methods.reserve = async function (qty, session = null) {
  checkQty(qty);
  if (qty === 0) {
    return true; // chỉ có em bé: không chiếm chỗ
  }
  const result = await this.constructor.updateOne(
    { _id: this._id, status: "open", deleted: false, stock: { $gte: qty } },
    { $inc: { stock: -qty } },
    { session }
  );
  if (result.modifiedCount === 0) {
    return false;
  }
  this.stock -= qty;
  // Hết chỗ thì tự chuyển "Hết chỗ" (UC15.1 bước 7). Điều kiện stock: 0 nên chạy sau cũng không sai.
  await this.constructor.updateOne({ _id: this._id, status: "open", stock: 0 }, { $set: { status: "full" } }, { session });
  if (this.stock === 0) {
    this.status = "full";
  }
  return true;
};

// Trả qty chỗ (CLS-01: release(qty)): đơn hết hạn, bị hủy (R13, R17). Cũng có điều kiện:
// không cộng quá tổng số chỗ. Lịch đang "Hết chỗ" có chỗ trả lại thì về "Mở bán" (UC15.1 bước 7).
schema.methods.release = async function (qty, session = null) {
  checkQty(qty);
  if (qty === 0) {
    return;
  }
  const result = await this.constructor.updateOne(
    { _id: this._id, $expr: { $lte: [{ $add: ["$stock", qty] }, "$seats"] } },
    { $inc: { stock: qty } },
    { session }
  );
  if (result.modifiedCount === 0) {
    throw new Error(`Trả ${qty} chỗ vượt tổng số chỗ của lịch ${this.code}`);
  }
  this.stock += qty;
  await this.constructor.updateOne({ _id: this._id, status: "full", stock: { $gt: 0 } }, { $set: { status: "open" } }, { session });
  if (this.status === "full") {
    this.status = "open";
  }
};

// Sau khi sửa số chỗ: 0 chỗ thì "Hết chỗ", có chỗ lại thì "Mở bán" (không đụng lịch đã chốt, đã hủy).
schema.statics.syncFullStatus = async function (id, session = null) {
  await this.updateOne({ _id: id, status: "open", stock: 0 }, { $set: { status: "full" } }, { session });
  await this.updateOne({ _id: id, status: "full", stock: { $gt: 0 } }, { $set: { status: "open" } }, { session });
};

module.exports = mongoose.model("Departure", schema, "departures");
