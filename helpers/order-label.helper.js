// Tên tiếng Việt của các giá trị enum đơn hàng (bản Thiết kế mục 1.6) để hiện trên trang, trong email.
// Màu nhãn (lớp CSS badge-<màu>) theo FE-preview.
module.exports.ORDER_STATUS = {
  pending_payment: { text: "Chờ thanh toán", color: "orange" },
  pending_confirm: { text: "Chờ xác nhận", color: "blue" },
  confirmed: { text: "Đã xác nhận", color: "green" },
  completed: { text: "Hoàn thành", color: "purple" },
  expired: { text: "Hết hạn", color: "gray" },
  cancelled: { text: "Đã hủy", color: "red" }
};

module.exports.PAYMENT_STATUS = {
  unpaid: { text: "Chưa thanh toán", color: "gray" },
  deposit: { text: "Đã cọc", color: "orange" },
  paid: { text: "Đã thanh toán", color: "green" },
  refunded: { text: "Đã hoàn tiền", color: "purple" }
};

module.exports.PAYMENT_METHOD = { vnpay: "VNPay", zalopay: "ZaloPay", bank: "Chuyển khoản", cash: "Tiền mặt tại văn phòng" };

module.exports.PAYMENT_TYPE = { full: "Trả đủ", deposit: "Đặt cọc 70%" };

// Khoản tiền của một giao dịch (PaymentKind).
module.exports.PAYMENT_KIND = { deposit: "Cọc 70%", full: "Trả đủ", remaining: "Phần còn lại", transfer: "Chuyển từ đơn cũ" };

module.exports.PASSENGER_TYPE = { adult: "Người lớn", child: "Trẻ em", baby: "Em bé" };

module.exports.GENDER = { male: "Nam", female: "Nữ" };

// "2 người lớn, 1 em bé" từ một dòng đơn (OrderItem).
module.exports.guestText = (item) => [
  [item.quantityAdult, "người lớn"], [item.quantityChildren, "trẻ em"], [item.quantityBaby, "em bé"]
].filter(([count]) => count > 0).map(([count, label]) => `${count} ${label}`).join(", ");
