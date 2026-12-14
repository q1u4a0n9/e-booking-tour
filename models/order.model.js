// Đơn đặt tour (lớp Order trong CLS-01, collection orders – bản Thiết kế mục 2.3, 2.4). Kế thừa AuditableEntity.
// Dòng đơn (OrderItem) và lịch sử trạng thái (StatusHistory) NHÚNG trong đơn vì luôn đọc cùng đơn (mục 2.2);
// hành khách tách sang collection passengers (models/passenger.model.js).
// Tiền là số nguyên VND; công thức nằm ở helpers/booking.helper.js, phương thức ở đây chỉ gọi lại.
const mongoose = require("mongoose");
const auditPlugin = require("./plugins/audit.plugin");
const { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD, PAYMENT_TYPE, HISTORY_KIND, REMIND_CHANNEL, REMIND_RESULT } = require("../config/enum");
const { lineTotal, orderTotal, amountDue, finalDueDateOf, paymentStatusOf } = require("../helpers/booking.helper");

const { ObjectId } = mongoose.Schema.Types;

// Số nguyên không âm (số khách, tiền VND).
const wholeNumber = (min = 0) => ({
  type: Number,
  min,
  validate: { validator: Number.isInteger, message: "Phải là số nguyên" }
});

// Một dòng đơn = một lịch khởi hành (lớp OrderItem, CLS-01). Lưu BẢN SAO tên tour, ngày đi và giá lúc đặt
// (R09): sau này lịch đổi giá thì đơn cũ vẫn giữ giá cũ.
const itemSchema = new mongoose.Schema({
  departureId: { type: ObjectId, ref: "Departure", required: true },
  tourName: { type: String, required: true, trim: true },
  departureDate: { type: Date, required: true },
  locationFromId: { type: ObjectId, ref: "City", required: true }, // điểm khởi hành khách chọn (R04)
  quantityAdult: { ...wholeNumber(1), required: true },             // R11: mỗi dòng ít nhất 1 người lớn
  quantityChildren: { ...wholeNumber(), default: 0 },
  quantityBaby: { ...wholeNumber(), default: 0 },
  priceAdult: { ...wholeNumber(), required: true },
  priceChildren: { ...wholeNumber(), required: true },
  priceBaby: { ...wholeNumber(), required: true }
}, { _id: false });

// Thành tiền của dòng (CLS-01: OrderItem.subTotal()).
itemSchema.methods.subTotal = function () {
  return lineTotal(this);
};

// Một dòng lịch sử (lớp StatusHistory, CLS-01): ai đổi trạng thái lúc nào, email đã gửi, lần nhắc trả tiền (R20).
// fromStatus rỗng (null) ở dòng đầu tiên lúc tạo đơn. actorId rỗng: khách hàng hoặc hệ thống (Bộ hẹn giờ).
const historySchema = new mongoose.Schema({
  kind: { type: String, enum: HISTORY_KIND, default: "status" },
  fromStatus: { type: String, enum: ORDER_STATUS, default: null },
  toStatus: { type: String, enum: ORDER_STATUS, default: null },
  channel: { type: String, enum: REMIND_CHANNEL, default: undefined },
  result: { type: String, enum: REMIND_RESULT, default: undefined },
  note: { type: String, trim: true, default: "" },
  actorId: { type: ObjectId, ref: "AccountAdmin", default: null },
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const schema = new mongoose.Schema({
  code: { type: String, required: true, trim: true },               // mã đơn, unique (index bên dưới)
  // Người liên hệ (R12): họ tên, SĐT, email bắt buộc; địa chỉ, yêu cầu thêm (kể cả phòng đơn) tùy chọn.
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  address: { type: String, trim: true, default: "" },
  note: { type: String, trim: true, default: "" },
  items: {
    type: [itemSchema],
    validate: { validator: (list) => list.length > 0, message: "Đơn phải có ít nhất một lịch khởi hành" }
  },
  // Tiền tính ở server từ giá lúc đặt (calcTotal), không nhận từ trình duyệt.
  subTotal: { ...wholeNumber(), required: true },
  total: { ...wholeNumber(), required: true },
  paymentMethod: { type: String, enum: PAYMENT_METHOD, required: true },
  paymentType: { type: String, enum: PAYMENT_TYPE, required: true },
  depositAmount: { ...wholeNumber(), default: 0 },                  // 70% tổng tiền khi đặt cọc (R15), trả đủ thì 0
  paidAmount: { ...wholeNumber(), default: 0 },                     // số đã thu (GĐ6 cập nhật)
  paymentStatus: { type: String, enum: PAYMENT_STATUS, default: "unpaid" },
  status: { type: String, enum: ORDER_STATUS, default: "pending_payment" },
  holdExpiresAt: { type: Date, default: null },                     // hạn giữ chỗ 15 phút / 24 giờ (R13)
  remainingDueDate: { type: Date, default: null },                  // hạn trả phần còn lại: hết ngày (đi − 10) (R15)
  remindEmailAt: { type: Date, default: null },                     // lúc gửi email nhắc trả phần còn lại (GĐ7)
  agreedTerms: { type: Boolean, required: true, validate: { validator: (value) => value === true, message: "Cần đồng ý điều khoản" } },
  passengerInfoLater: { type: Boolean, default: false },            // "Nhân viên liên hệ lấy thông tin" (R12)
  history: { type: [historySchema], default: [] }
});

schema.plugin(auditPlugin); // kế thừa AuditableEntity: createdBy = nhân viên tạo hộ (UC18), rỗng khi khách tự đặt

// Hành khách của đơn (quan hệ Order 1 – 0..* Passenger trong CLS-01): populate("passengers") đọc collection passengers
// theo orderId, không lưu thêm gì trong đơn.
schema.virtual("passengers", { ref: "Passenger", localField: "_id", foreignField: "orderId" });
// Các khoản hoàn của đơn (Order 1 – 0..* Refund trong CLS-01), đọc collection refunds theo orderId.
schema.virtual("refunds", { ref: "Refund", localField: "_id", foreignField: "orderId" });

// Bản Thiết kế mục 2.4.
schema.index({ code: 1 }, { unique: true });                       // tra cứu đơn, không trùng mã
schema.index({ status: 1, holdExpiresAt: 1 });                     // Bộ hẹn giờ tìm đơn quá hạn mỗi phút (UC09)
schema.index({ "items.departureId": 1 });                          // đơn của một lịch (xóa lịch, hủy lịch, danh sách đoàn)

// Tổng tiền của đơn = tổng thành tiền các dòng (CLS-01: calcTotal(), SEQ-01). Ghi vào subTotal, total và trả về
// total. Chưa có mã giảm giá nên hai số bằng nhau.
schema.methods.calcTotal = function () {
  const total = orderTotal(this.items);
  this.subTotal = total;
  this.total = total;
  return total;
};

// Số tiền khách cần trả lần tới (CLS-01: amountDue(); SEQ-03 dùng để so với số tiền cổng thanh toán báo về).
schema.methods.amountDue = function () {
  return amountDue(this);
};

// Hạn chót trả phần còn lại: hết ngày (đi − 9) (CLS-01: finalDueDate(); R15). Đơn trả đủ: null.
schema.methods.finalDueDate = function () {
  return finalDueDateOf(this.remainingDueDate);
};

// Chuyển đơn quá hạn giữ chỗ sang "Hết hạn" (CLS-01: expire(): Boolean; SEQ-04, UC09 bước 2). Lệnh CÓ ĐIỀU KIỆN: chỉ
// đổi khi đơn VẪN "Chờ thanh toán" và đã qua hạn giữ chỗ, nên đơn vừa được thanh toán (GĐ6 đổi sang "Chờ xác nhận"
// cùng lúc) thì không bị hủy nhầm (luồng 2a). Ghi lịch sử trạng thái trong cùng lệnh. session: transaction của
// BookingService.expireHolds (trả chỗ cùng transaction). Trả true nếu đã chuyển "Hết hạn".
schema.methods.expire = async function (session = null, now = new Date()) {
  const result = await this.constructor.updateOne(
    { _id: this._id, status: "pending_payment", holdExpiresAt: { $lte: now } },
    {
      $set: { status: "expired" },
      $push: { history: { kind: "status", fromStatus: "pending_payment", toStatus: "expired", note: "Quá hạn giữ chỗ mà chưa thanh toán: hệ thống tự hủy và trả chỗ", actorId: null, createdAt: now } }
    },
    { session }
  );
  if (result.modifiedCount === 0) {
    return false;
  }
  this.status = "expired";
  return true;
};

// Ghi nhận một khoản tiền đã thu (CLS-01: markPaid(amount); SEQ-03 bước "markPaid(amount)", UC05 bước 6).
// - Cộng paidAmount, tính lại trạng thái thanh toán: đủ 70% là "Đã cọc", đủ tổng tiền là "Đã thanh toán" (R15).
// - Lần trả ĐẦU (đơn "Chờ thanh toán", hoặc "Hết hạn" đã giữ lại được chỗ theo R16): đơn sang "Chờ xác nhận" và bỏ
//   hạn giữ chỗ, nên Bộ hẹn giờ không còn chọn đơn này nữa.
// Lệnh CÓ ĐIỀU KIỆN như expire(): chỉ ghi khi đơn VẪN đúng trạng thái, trạng thái thanh toán và số đã trả lúc đọc. Nếu
// ExpireHoldJob vừa chuyển đơn sang "Hết hạn", hay một giao dịch khác vừa được ghi, điều kiện không khớp, không ghi
// gì và trả false (người gọi đọc lại đơn rồi xử lý theo trạng thái mới), không bao giờ cộng tiền hai lần.
// session: transaction của PaymentService (lưu Payment và đổi đơn cùng lúc). note: dòng lịch sử, ví dụ "Thanh toán
// 9.800.000 ₫ qua VNPay (cọc 70%)". Trả true nếu đã ghi.
schema.methods.markPaid = async function (amount, session = null, now = new Date(), note = "") {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Số tiền ghi nhận phải là số nguyên dương");
  }
  const paidAmount = this.paidAmount + amount;
  const paymentStatus = paymentStatusOf(this, paidAmount);
  const firstPayment = ["pending_payment", "expired"].includes(this.status) && paymentStatus !== "unpaid";
  const set = { paymentStatus, paidAmount };
  const history = { kind: "note", note, actorId: null, createdAt: now };
  if (firstPayment) {
    Object.assign(set, { status: "pending_confirm", holdExpiresAt: null });
    Object.assign(history, { kind: "status", fromStatus: this.status, toStatus: "pending_confirm" });
  }
  const result = await this.constructor.updateOne(
    { _id: this._id, status: this.status, paymentStatus: this.paymentStatus, paidAmount: this.paidAmount },
    { $set: set, $push: { history } },
    { session }
  );
  if (result.modifiedCount === 0) {
    return false;
  }
  Object.assign(this, set);
  return true;
};

module.exports = mongoose.model("Order", schema, "orders");
