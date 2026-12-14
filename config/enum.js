// Giá trị enum dùng chung (sơ đồ CLS-06). Để ở config (không để trong model) để Joi,
// service và test dùng được mà không phải nạp model Mongoose.
module.exports = {
  // AccountStatus: tài khoản nhân viên đang hoạt động hoặc đã khóa.
  ACCOUNT_STATUS: ["active", "inactive"],
  // RecordStatus: danh mục, tour đang hoạt động (hiện ở trang khách) hoặc dừng hoạt động.
  RECORD_STATUS: ["active", "inactive"],
  // DepartureStatus: Mở bán, Hết chỗ, Đã chốt đoàn, Đã hủy (bản Thiết kế mục 1.6).
  DEPARTURE_STATUS: ["open", "full", "closed", "cancelled"],

  // ---------- Đơn đặt tour (GĐ5, bản Thiết kế mục 1.6, 2.3) ----------
  // OrderStatus: Chờ thanh toán, Chờ xác nhận, Đã xác nhận, Hoàn thành, Hết hạn, Đã hủy.
  ORDER_STATUS: ["pending_payment", "pending_confirm", "confirmed", "completed", "expired", "cancelled"],
  // PaymentStatus: Chưa thanh toán, Đã cọc, Đã thanh toán, Đã hoàn tiền.
  PAYMENT_STATUS: ["unpaid", "deposit", "paid", "refunded"],
  // PaymentMethod: VNPay, ZaloPay (online, giữ chỗ 15 phút), chuyển khoản, tiền mặt (giữ 24 giờ, R13).
  PAYMENT_METHOD: ["vnpay", "zalopay", "bank", "cash"],
  // PaymentType: trả đủ hoặc đặt cọc 70% (R15).
  PAYMENT_TYPE: ["full", "deposit"],
  // PassengerType: người lớn từ 12 tuổi, trẻ em 2–11 tuổi, em bé dưới 2 tuổi (R06).
  PASSENGER_TYPE: ["adult", "child", "baby"],
  // Gender: giới tính hành khách.
  GENDER: ["male", "female"],
  // HistoryKind: một dòng lịch sử đơn là đổi trạng thái, ghi chú, email đã gửi, lần nhắc trả tiền, tin Zalo mẫu.
  HISTORY_KIND: ["status", "note", "email", "remind", "zalo"],
  // RemindChannel, RemindResult: nhân viên nhắc trả tiền qua kênh nào, khách trả lời ra sao (GĐ7).
  REMIND_CHANNEL: ["call", "zalo", "email", "sms"],
  REMIND_RESULT: ["promise", "noanswer", "cancel", "other"],

  // ---------- Thanh toán (GĐ6, bản Thiết kế mục 1.6, 2.3) ----------
  // PaymentKind: khoản tiền là cọc 70%, trả đủ, phần còn lại sau khi cọc, hoặc số chuyển từ đơn cũ sang đơn mới khi
  // bớt khách (UC29, không qua ngân hàng; quyết định 12/12).
  PAYMENT_KIND: ["deposit", "full", "remaining", "transfer"],
  // TransactionStatus: giao dịch thành công hoặc thất bại (khách hủy, thẻ bị từ chối...).
  TRANSACTION_STATUS: ["success", "failed"],
  // RefundStatus: yêu cầu hoàn tiền chờ kế toán hoàn, hoặc đã hoàn (UC22, GĐ7).
  REFUND_STATUS: ["pending", "done"]
};
