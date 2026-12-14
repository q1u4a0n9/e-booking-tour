// PaymentController (CLS-04): thanh toán trực tuyến (UC05, SEQ-03). Controller chỉ nhận request, gọi PaymentService và
// trả trang, chuyển hướng hoặc trả lời cổng thanh toán đúng định dạng cổng yêu cầu; nghiệp vụ nằm ở service.
const paymentService = require("../../services/payment.service");
const recentOrder = require("../../helpers/recent-order.helper");
const AppError = require("../../helpers/app-error.helper");
const { toPaymentResultView, toPaymentErrorView } = require("../../helpers/payment-view.helper");

const codeOf = (req) => (typeof req.query.code === "string" ? req.query.code.trim().toUpperCase() : "");

const renderResult = (res, result, status = 200, refreshUrl = null) => res.status(status).render("client/pages/payment-result", {
  pageTitle: "Kết quả thanh toán",
  result,
  refreshUrl
});

// Trang kết quả khi khách quay về từ cổng (PaymentPage.showResult()). Cổng báo thành công mà IPN/callback chưa tới thì
// trang tự tải lại; số lần đã tải lại nằm ở ?wait= (cổng không ký tham số này nên thêm vào không làm sai chữ ký).
const showReturn = (gateway) => async (req, res) => {
  const wait = Math.min(99, Number.parseInt(req.query.wait, 10) || 0);
  const result = toPaymentResultView(await paymentService.readReturn(gateway, req.query), new Date(), wait);
  let refreshUrl = null;
  if (result.refresh) {
    const query = new URLSearchParams(req.originalUrl.split("?")[1] || "");
    query.set("wait", String(wait + 1));
    refreshUrl = `${req.path}?${query}`;
  }
  renderResult(res, result, 200, refreshUrl);
};

// Tạo yêu cầu thanh toán rồi chuyển khách sang cổng (SEQ-03 giai đoạn 1). SĐT lấy từ cookie recentOrders của trình
// duyệt đã đặt hoặc đã tra cứu đúng đơn; không có thì sang Tra cứu đơn để khách nhập SĐT (Y20). Không tạo được
// (đơn hết hạn, chưa cấu hình cổng...) thì hiện trang kết quả với lý do, không để request treo như code mẫu (Y5).
const createPayment = (gateway) => async (req, res) => {
  const code = codeOf(req);
  const phone = recentOrder.phoneOf(req, code);
  if (!phone) {
    return res.redirect(/^OD\d{10}$/.test(code) ? `/order/lookup?code=${code}` : "/order/lookup");
  }
  try {
    const url = await paymentService.createPaymentUrl(code, gateway, { phone, ipAddr: req.ip });
    return res.redirect(url);
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error; // lỗi hệ thống: errorHandler ghi log, báo trang lỗi chung
    }
    return renderResult(res, toPaymentErrorView(code, error.message), error.status);
  }
};

// GET /order/payment-vnpay?code= (CLS-04: createVNPay(code)).
module.exports.createVNPay = createPayment("vnpay");

// GET /order/payment-vnpay-return – VNPay chuyển trình duyệt khách về đây (CLS-04: vnpayReturn()). CHỈ hiện kết quả,
// không ghi nhận tiền: tiền chỉ được ghi khi VNPay gọi IPN.
module.exports.vnpayReturn = showReturn("vnpay");

// Mã trả lời IPN theo tài liệu VNPay: 00 đã nhận (kể cả giao dịch thất bại đã lưu), 02 đã ghi nhận trước đó (gửi lặp),
// 01 không có đơn, 04 sai số tiền, 97 sai chữ ký, 99 lỗi khác (VNPay sẽ gửi lại sau).
const VNPAY_REPLY = {
  ok: { RspCode: "00", Message: "Confirm Success" },
  duplicate: { RspCode: "02", Message: "Order already confirmed" },
  order: { RspCode: "01", Message: "Order not found" },
  amount: { RspCode: "04", Message: "Invalid amount" },
  state: { RspCode: "02", Message: "Order already confirmed" },
  signature: { RspCode: "97", Message: "Invalid Checksum" },
  unknown: { RspCode: "99", Message: "Unknown error" }
};

// GET /order/payment-vnpay-ipn – VNPay (máy chủ) báo kết quả giao dịch (CLS-04: vnpayIpn(); SEQ-03 giai đoạn 2).
// Luôn trả HTTP 200 với JSON { RspCode, Message } như VNPay yêu cầu, kể cả khi từ chối.
module.exports.vnpayIpn = async (req, res) => {
  try {
    const { outcome } = await paymentService.handleResult("vnpay", req.query);
    res.json(outcome === "duplicate" ? VNPAY_REPLY.duplicate : VNPAY_REPLY.ok);
  } catch (error) {
    if (error instanceof paymentService.InvalidPaymentError) {
      return res.json(VNPAY_REPLY[error.reason] || VNPAY_REPLY.unknown);
    }
    console.error("Lỗi xử lý IPN VNPay:", error);
    res.json(VNPAY_REPLY.unknown);
  }
};

// ---------- ZaloPay ----------

// GET /order/payment-zalopay?code= (CLS-04: createZaloPay(code)): tạo đơn trên ZaloPay rồi chuyển sang order_url.
module.exports.createZaloPay = createPayment("zalopay");

// GET /order/payment-zalopay-result – ZaloPay chuyển trình duyệt khách về đây (chỉ hiện kết quả, như vnpayReturn).
module.exports.zaloPayReturn = showReturn("zalopay");

// Mã trả lời callback theo tài liệu ZaloPay: 1 đã nhận, 2 đã nhận trước đó (gửi lặp), -1 từ chối (không gọi lại),
// 0 lỗi tạm thời (ZaloPay gọi lại tối đa 3 lần).
const ZALOPAY_REPLY = {
  ok: { return_code: 1, return_message: "success" },
  duplicate: { return_code: 2, return_message: "duplicate" },
  signature: { return_code: -1, return_message: "mac not equal" },
  order: { return_code: -1, return_message: "order not found" },
  amount: { return_code: -1, return_message: "invalid amount" },
  state: { return_code: 2, return_message: "order already confirmed" },
  unknown: { return_code: 0, return_message: "internal error" }
};

// POST /order/payment-zalopay-result – ZaloPay (máy chủ) báo giao dịch thành công (CLS-04: zaloPayCallback(); SEQ-03
// giai đoạn 2). Body JSON { data, mac, type }; kiểm MAC bằng key2 rồi ghi nhận như IPN VNPay.
module.exports.zaloPayCallback = async (req, res) => {
  try {
    const { outcome } = await paymentService.handleResult("zalopay", req.body);
    res.json(outcome === "duplicate" ? ZALOPAY_REPLY.duplicate : ZALOPAY_REPLY.ok);
  } catch (error) {
    if (error instanceof paymentService.InvalidPaymentError) {
      return res.json(ZALOPAY_REPLY[error.reason] || ZALOPAY_REPLY.unknown);
    }
    console.error("Lỗi xử lý callback ZaloPay:", error);
    res.json(ZALOPAY_REPLY.unknown);
  }
};
