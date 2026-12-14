// Khoản hoàn tiền (lớp Refund trong CLS-01, collection refunds – bản Thiết kế mục 2.2, 2.3). Chỉ kế thừa BaseEntity
// ({ timestamps: true }). GĐ6 tạo TỐI THIỂU để ghi lại tiền phải trả lại khách (R16: tiền về khi đơn đã hết hạn mà lịch
// hết chỗ, đơn đã hủy, hoặc đơn hết hạn khi mới nhận một phần chưa đủ cọc). Danh sách, đánh dấu "Đã hoàn" (UC22) và
// yêu cầu hoàn sinh từ duyệt hủy (UC19, cancelRequestId) làm ở GĐ7.
const mongoose = require("mongoose");
const { REFUND_STATUS } = require("../config/enum");

const { ObjectId } = mongoose.Schema.Types;

const schema = new mongoose.Schema({
  orderId: { type: ObjectId, ref: "Order", required: true },
  cancelRequestId: { type: ObjectId, ref: "CancelRequest", default: null }, // sinh từ yêu cầu hủy (GĐ7); R16: null
  amount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: "Phải là số nguyên" } },
  status: { type: String, enum: REFUND_STATUS, default: "pending" },
  transactionCode: { type: String, trim: true, default: null }, // mã giao dịch chuyển tiền hoàn, kế toán nhập (UC22)
  refundedAt: { type: Date, default: null },
  handledBy: { type: ObjectId, ref: "AccountAdmin", default: null }
}, { timestamps: true });

schema.index({ status: 1, createdAt: 1 }); // danh sách "Chờ hoàn" cho kế toán (GĐ7)
schema.index({ orderId: 1 });               // các khoản hoàn của một đơn

module.exports = mongoose.model("Refund", schema, "refunds");
