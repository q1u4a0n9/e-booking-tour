// OrderController (CLS-04): đặt tour (UC04), trang đặt thành công, tra cứu đơn (UC06). Controller chỉ nhận
// request, gọi BookingService và trả trang hoặc JSON; nghiệp vụ giữ chỗ, tính tiền nằm ở service.
const bookingService = require("../../services/booking.service");
const recentOrder = require("../../helpers/recent-order.helper");
const { toOrderView } = require("../../helpers/order-view.helper");
const { DEPOSIT_PERCENT, REMAINING_DUE_DAYS, HOLD_MINUTES_ONLINE, HOLD_MINUTES_OFFLINE } = require("../../helpers/booking.helper");

// "15 phút", "24 giờ" để trang Đặt tour ghi đúng hạn giữ chỗ đang dùng ở server (R13).
const holdText = (minutes) => (minutes < 60 ? `${minutes} phút` : `${minutes / 60} giờ`);

// GET /checkout – trang Đặt tour (CLS-04: checkout(departureId?)). Các lịch cần đặt (giỏ hoặc ?departureId= của
// "Đặt ngay") do checkout.js đọc ở trình duyệt rồi hỏi giá, chỗ mới nhất qua POST /cart/detail.
module.exports.checkout = (req, res) => {
  res.render("client/pages/checkout", {
    pageTitle: "Đặt tour",
    activeMenu: "cart",
    rules: {
      depositPercent: DEPOSIT_PERCENT,
      dueDays: REMAINING_DUE_DAYS,
      holdOnline: holdText(HOLD_MINUTES_ONLINE),
      holdOffline: holdText(HOLD_MINUTES_OFFLINE)
    }
  });
};

// Trang tiếp theo sau khi đặt (UC04 bước 10): VNPay/ZaloPay sang trang thanh toán (GĐ6 nối cổng thanh toán), chuyển
// khoản/tiền mặt sang trang đặt thành công. Chỉ có mã đơn trên đường dẫn, không có SĐT (Y20).
const nextUrl = (order) => ({
  vnpay: `/order/payment-vnpay?code=${order.code}`,
  zalopay: `/order/payment-zalopay?code=${order.code}`
}[order.paymentMethod] || `/order/success?code=${order.code}`);

// POST /order/create – tạo đơn và giữ chỗ (CLS-04: create(); SEQ-01). req.body đã qua Joi (validates/order.validate.js).
// Thiếu chỗ: BookingService ném SeatNotEnoughError (409) kèm gợi ý lịch khác, errorHandler trả JSON.
module.exports.create = async (req, res) => {
  const order = await bookingService.createOrder(req.body);
  recentOrder.remember(req, res, order); // cookie httpOnly: trang đặt thành công biết SĐT mà không cần đặt lên URL
  res.json({
    code: "success",
    message: `Đặt tour thành công, mã đơn ${order.code}`,
    order: { code: order.code, paymentMethod: order.paymentMethod },
    redirect: nextUrl(order)
  });
};

// Đơn vừa đặt trên trình duyệt này (mã đơn trên URL + SĐT trong cookie). Không có thì sang Tra cứu đơn để khách nhập SĐT.
const recentOrderOf = async (req) => {
  const code = typeof req.query.code === "string" ? req.query.code.trim().toUpperCase() : "";
  const phone = recentOrder.phoneOf(req, code);
  return { code, order: phone ? await bookingService.lookup(code, phone) : null };
};
const toLookup = (res, code) => res.redirect(/^OD\d{10}$/.test(code) ? `/order/lookup?code=${code}` : "/order/lookup");

// GET /order/success?code= – trang đặt thành công (CLS-04: success(code, phone); màn hình C9, UC04 bước 10):
// mã đơn, hạn giữ chỗ, thông tin chuyển khoản + VietQR hoặc địa chỉ văn phòng, các tour đã đặt.
module.exports.success = async (req, res) => {
  const { code, order } = await recentOrderOf(req);
  if (!order) {
    return toLookup(res, code);
  }
  const now = new Date();
  res.render("client/pages/order-success", {
    pageTitle: "Đặt tour thành công",
    mode: "success",
    order,
    view: toOrderView(order, now),
    transfer: await bookingService.transferInfo(order, now)
  });
};

// GET /order/payment-vnpay, /order/payment-zalopay – TẠM (GĐ5): trang "thanh toán đang xây dựng" kèm mã đơn, số tiền,
// hạn giữ chỗ. GĐ6 thay bằng PaymentController.createVNPay / createZaloPay (tạo yêu cầu thanh toán, chuyển sang cổng).
module.exports.paymentPending = (gateway) => async (req, res) => {
  const { code, order } = await recentOrderOf(req);
  if (!order) {
    return toLookup(res, code);
  }
  res.render("client/pages/order-success", {
    pageTitle: `Thanh toán ${gateway}`,
    mode: "payment",
    gateway,
    order,
    view: toOrderView(order, new Date()),
    transfer: null
  });
};

// ---------- Tra cứu đơn (UC06; màn hình C10, lớp OrderLookupPage trong CLS-03) ----------

// GET /order/lookup?code= – form tra cứu (điền sẵn mã đơn từ email, trang đặt thành công). Trình duyệt này vừa đặt
// hoặc vừa tra đúng đơn đó (cookie recentOrders có SĐT) thì hiện luôn đơn, không phải nhập lại SĐT.
module.exports.lookupPage = async (req, res) => {
  const { code, order } = await recentOrderOf(req);
  const now = new Date();
  res.render("client/pages/order-lookup", {
    pageTitle: "Tra cứu đơn",
    activeMenu: "lookup",
    code: /^OD\d{10}$/.test(code) ? code : "",
    order,
    view: order ? toOrderView(order, now) : null,
    transfer: order ? await bookingService.transferInfo(order, now) : null,
    now
  });
};

// POST /order/lookup – tìm đơn theo mã đơn + SĐT (CLS-04: lookup(code, phone); UC06 bước 2). SĐT gửi trong body, không
// lên URL (Y20). Đúng thì nhớ vào cookie recentOrders rồi chuyển sang GET /order/lookup?code= để hiện đơn.
module.exports.lookup = async (req, res) => {
  const order = await bookingService.lookup(req.body.code, req.body.phone);
  if (!order) {
    // Luồng 2a: không nói rõ mã đơn hay SĐT sai, để người khác không dò được.
    return res.status(404).json({ code: "error", message: "Mã đơn hoặc số điện thoại không đúng." });
  }
  recentOrder.remember(req, res, order);
  res.json({ code: "success", message: "Đã tìm thấy đơn", redirect: `/order/lookup?code=${order.code}` });
};
