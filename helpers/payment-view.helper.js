// Dữ liệu trang kết quả thanh toán (màn hình C8, PaymentPage.showResult() trong CLS-03) từ PaymentService.readReturn.
// Hàm thuần, có test. Trang này mở được bằng URL cổng trả về (không cần SĐT), nên chỉ hiện mã đơn, số tiền, trạng
// thái; không hiện họ tên, SĐT, email (Y20).
const labels = require("./order-label.helper");
const { canPayOf } = require("./booking.helper");

// Cổng báo thành công mà chưa nhận được IPN/callback: trang tự tải lại 5 giây một lần, tối đa 24 lần (2 phút).
const MAX_WAIT = 24;

// Phần chung: mã đơn, trạng thái đơn và thanh toán hiện tại, còn thanh toán lại được không.
const orderPart = (code, order, now) => ({
  code,
  orderStatus: order ? labels.ORDER_STATUS[order.status] : null,
  paymentStatus: order ? labels.PAYMENT_STATUS[order.paymentStatus] : null,
  paid: order ? order.paidAmount : 0,
  total: order ? order.total : 0,
  holdExpiresAt: order && order.status === "pending_payment" ? order.holdExpiresAt : null,
  remainingDueDate: order && order.paymentStatus === "deposit" ? order.remainingDueDate : null,
  canPay: Boolean(order) && canPayOf(order, now)
});

// state: "success" đã ghi nhận tiền; "refund" tiền về khi đơn đã hết hạn mà hết chỗ hoặc đã hủy (R16), sẽ hoàn lại;
// "waiting" cổng báo thành công, đang chờ IPN; "failed" thất bại hoặc khách hủy;
// "invalid" chữ ký sai (URL bị sửa). wait: số lần trang đã tự tải lại (tham số ?wait= trên URL).
module.exports.toPaymentResultView = ({ valid, result, order, payment }, now = new Date(), wait = 0) => {
  if (!valid) {
    return { state: "invalid", code: "", canPay: false };
  }
  const view = {
    ...orderPart(result.orderCode, order, now),
    gateway: labels.PAYMENT_METHOD[result.gateway],
    payUrl: `/order/payment-${result.gateway}?code=${result.orderCode}`, // "Thanh toán lại" cùng cổng (cookie có SĐT)
    amount: result.amount,
    transactionCode: result.transactionCode
  };
  if (payment && payment.status === "success" && order && ["expired", "cancelled"].includes(order.status)) {
    return { ...view, state: "refund", canPay: false }; // R16: tiền đã về nhưng đơn không giữ được, sẽ hoàn lại
  }
  if (payment && payment.status === "success") {
    return { ...view, state: "success", kind: labels.PAYMENT_KIND[payment.kind], firstPayment: payment.kind !== "remaining" };
  }
  if (!result.success) {
    return { ...view, state: "failed", message: result.message };
  }
  return { ...view, state: "waiting", refresh: wait < MAX_WAIT };
};

// Không tạo được yêu cầu thanh toán (chưa cấu hình cổng, đơn hết hạn...): trang kết quả báo lỗi.
module.exports.toPaymentErrorView = (code, message) => ({ state: "error", code: /^OD\d{10}$/.test(code) ? code : "", message, canPay: false });
