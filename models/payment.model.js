// Giao dịch thanh toán (lớp Payment trong CLS-01, collection payments – bản Thiết kế mục 2.2, 2.3). Chỉ kế thừa
// BaseEntity ({ timestamps: true }). Mỗi lần khách trả tiền là MỘT Payment (cọc, trả đủ, phần còn lại), kể cả giao
// dịch thất bại, để kế toán đối soát với cổng thanh toán (code mẫu chỉ đổi paymentStatus, không lưu gì – lỗi Y5).
const mongoose = require("mongoose");
const { PAYMENT_METHOD, PAYMENT_KIND, TRANSACTION_STATUS } = require("../config/enum");

const { ObjectId } = mongoose.Schema.Types;

const schema = new mongoose.Schema({
  orderId: { type: ObjectId, ref: "Order", required: true },
  gateway: { type: String, enum: PAYMENT_METHOD, required: true },   // VNPay, ZaloPay; chuyển khoản, tiền mặt ở GĐ7 (UC21)
  // Mã giao dịch của cổng thanh toán (VNPay: vnp_TxnRef, ZaloPay: app_trans_id): cổng gửi lại cùng một kết quả nhiều
  // lần thì trùng mã, index unique bên dưới chặn ghi lần hai (UC05 luồng 5c). Tiền mặt không có mã: null.
  transactionCode: { type: String, trim: true, default: null },
  kind: { type: String, enum: PAYMENT_KIND, required: true },
  amount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: "Phải là số nguyên" } },
  status: { type: String, enum: TRANSACTION_STATUS, required: true },
  paidAt: { type: Date, default: null },                                  // lúc cổng báo đã trừ tiền; thất bại: null
  recordedBy: { type: ObjectId, ref: "AccountAdmin", default: null }    // kế toán ghi nhận (UC21); online: null
}, { timestamps: true });

// Bản Thiết kế mục 2.4: transactionCode unique. partialFilterExpression: chỉ tính các giao dịch CÓ mã, để nhiều khoản
// tiền mặt (transactionCode null) không bị coi là trùng nhau.
schema.index({ transactionCode: 1 }, { unique: true, partialFilterExpression: { transactionCode: { $type: "string" } } });
schema.index({ orderId: 1, createdAt: 1 }); // các lần trả tiền của một đơn (trang chi tiết đơn, GĐ7)

module.exports = mongoose.model("Payment", schema, "payments");
