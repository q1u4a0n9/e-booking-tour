// RefundService (CLS-05): yêu cầu hoàn tiền. GĐ6 chỉ có create (R16, UC05 luồng 5b, UC09 luồng 2b); danh sách và
// markRefunded(id, txCode, refundedAt) cho kế toán (UC22) làm ở GĐ7.
const Order = require("../models/order.model");
const Refund = require("../models/refund.model");

// Tạo yêu cầu hoàn `amount` đồng cho đơn (CLS-05: create(order, amount): Refund), trạng thái "Chờ hoàn", và ghi một dòng
// lịch sử đơn (note: lý do). session: transaction của nơi gọi, để yêu cầu hoàn được tạo CÙNG lúc với việc lưu giao dịch
// hay đổi trạng thái đơn (không có tiền về mà thiếu yêu cầu hoàn, hay ngược lại).
module.exports.create = async (order, amount, session = null, note = "", now = new Date()) => {
  const [refund] = await Refund.create([{ orderId: order._id, amount, status: "pending" }], { session });
  await Order.updateOne(
    { _id: order._id },
    { $push: { history: { kind: "note", note, actorId: null, createdAt: now } } },
    { session }
  );
  return refund;
};
