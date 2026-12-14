// PaymentService (CLS-04, CLS-05): thanh toán trực tuyến (UC05, SEQ-03). Đây là chỗ trả lời câu "tiền về đúng lúc Bộ
// hẹn giờ hủy đơn thì sao": giao dịch được lưu (Payment) và đơn được đổi (Order.markPaid) trong MỘT transaction; markPaid
// là lệnh có điều kiện theo trạng thái cũ giống Order.expire, nên với cùng một đơn chỉ một trong hai việc "ghi nhận
// tiền" và "hủy vì quá hạn" được CSDL ghi trước, việc kia thấy điều kiện không còn đúng và không ghi gì.
const mongoose = require("mongoose");
const Order = require("../models/order.model");
const Payment = require("../models/payment.model");
const SettingWebsiteInfo = require("../models/setting-website-info.model");
const emailService = require("./email.service");
const departureService = require("./departure.service");
const refundService = require("./refund.service");
const AppError = require("../helpers/app-error.helper");
const { renderEmail, siteUrl } = require("../helpers/email-template.helper");
const fmt = require("../helpers/format.helper");
const labels = require("../helpers/order-label.helper");
const { paymentKindOf, canPayOf, amountDue } = require("../helpers/booking.helper");
const { gatewayOf } = require("./payment-gateway");

const DUPLICATE_KEY = 11000;
const CODE_PATTERN = /^OD\d{10}$/;

// Kết quả cổng thanh toán gửi về không được chấp nhận (SEQ-03: InvalidPaymentError; UC05 luồng 5a). reason cho
// controller biết trả mã nào cho cổng: "signature" chữ ký sai, "order" không có đơn, "amount" số tiền khác số cần
// trả, "state" đơn không còn nhận tiền.
class InvalidPaymentError extends AppError {
  constructor(message, reason) {
    super(message, 400);
    this.name = "InvalidPaymentError";
    this.reason = reason;
  }
}

const isDuplicate = (error) => error.code === DUPLICATE_KEY && error.keyPattern && error.keyPattern.transactionCode;

// Chạy work(session) trong một transaction. withTransaction tự chạy lại khi MongoDB báo xung đột ghi tạm thời
// (ví dụ ExpireHoldJob đang sửa cùng đơn): lần chạy lại đọc đơn mới nhất và kiểm lại từ đầu.
const inTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let value;
    await session.withTransaction(async () => {
      value = await work(session);
    });
    return value;
  } finally {
    await session.endSession();
  }
};

// ---------- Tạo yêu cầu thanh toán (CLS-04: createPaymentUrl(code, gateway); SEQ-03 giai đoạn 1, UC05 bước 1–2) ----------

const PHONE_PATTERN = /^0\d{9}$/;

// Vì sao đơn không thanh toán online được (điều kiện tiên quyết của UC05 không đúng).
const cannotPayReason = (order, now) => {
  if (order.status === "pending_payment" || order.status === "expired") {
    return "Đơn đã hết hạn giữ chỗ nên không thanh toán được nữa. Bạn có thể đặt lại.";
  }
  if (order.paymentStatus === "paid") {
    return "Đơn đã được thanh toán đủ.";
  }
  if (order.paymentStatus === "deposit" && ["pending_confirm", "confirmed"].includes(order.status) && order.finalDueDate() < now) {
    return `Đã quá hạn chót trả phần còn lại (${fmt.date(order.finalDueDate())}). Vui lòng liên hệ nhân viên.`;
  }
  return `Đơn đang ở trạng thái ${labels.ORDER_STATUS[order.status].text.toLowerCase()}, không thanh toán online được.`;
};

// Trả URL trang thanh toán của cổng để controller chuyển hướng khách sang. Đơn lấy bằng mã đơn + SĐT (SĐT controller đọc
// từ cookie recentOrders, không bao giờ trên URL – Y20) nên người chỉ biết mã đơn không tạo được yêu cầu cho đơn của
// người khác. Số tiền luôn là order.amountDue() tính ở server (70%, 100% hoặc phần còn lại), không nhận từ trình duyệt.
// context: { phone, ipAddr }. Lỗi nghiệp vụ (chưa cấu hình cổng, không có đơn, hết hạn...) ném AppError.
module.exports.createPaymentUrl = async (code, gateway, { phone, ipAddr } = {}, now = new Date()) => {
  const gw = gatewayOf(gateway);
  if (!gw) {
    throw new AppError("Cổng thanh toán không hợp lệ.", 400);
  }
  if (!gw.isConfigured()) {
    throw new AppError(`Chưa cấu hình cổng ${labels.PAYMENT_METHOD[gateway]}. Vui lòng chọn cổng khác, hoặc gọi hotline để chuyển sang chuyển khoản.`, 503);
  }
  const cleanCode = typeof code === "string" ? code.trim().toUpperCase() : "";
  const cleanPhone = typeof phone === "string" ? phone.replace(/\s/g, "") : "";
  const order = CODE_PATTERN.test(cleanCode) && PHONE_PATTERN.test(cleanPhone)
    ? await Order.findOne({ code: cleanCode, phone: cleanPhone })
    : null;
  if (!order) {
    throw new AppError("Không tìm thấy đơn hàng.", 404);
  }
  if (!canPayOf(order, now)) {
    throw new AppError(cannotPayReason(order, now), 409);
  }
  return gw.createUrl(order, order.amountDue(), { ipAddr, now }); // SEQ-03: amountDue() rồi createUrl(order, amount)
};

// ---------- Nhận kết quả từ cổng (CLS-04: handleResult(gateway, data); SEQ-03 giai đoạn 2) ----------

// Cổng gọi máy chủ (VNPay IPN, ZaloPay callback): kiểm chữ ký (verify) rồi ghi nhận (recordResult). Chữ ký sai: ghi
// cảnh báo, ném InvalidPaymentError "signature", không đọc gì trong CSDL.
module.exports.handleResult = async (gateway, data, now = new Date()) => {
  const gw = gatewayOf(gateway);
  if (!gw || !gw.verify(data)) {
    console.warn(`Từ chối kết quả ${gateway}: chữ ký không hợp lệ`);
    throw new InvalidPaymentError("Chữ ký không hợp lệ", "signature");
  }
  return module.exports.recordResult(gw.parseResult(data), now);
};

// Trang kết quả sau khi khách quay về từ cổng (Return URL; PaymentPage.showResult()). CHỈ ĐỌC: tiền chỉ được ghi nhận
// khi cổng gọi máy chủ (IPN/callback), vì trình duyệt khách có thể đóng giữa chừng hoặc tự gõ URL. Trả
// { valid: false } nếu chữ ký sai; ngược lại { valid, result, order, payment } – payment là giao dịch đã ghi (nếu IPN
// đã tới), để trang biết "đã ghi nhận" hay "đang chờ cổng xác nhận".
module.exports.readReturn = async (gateway, data) => {
  const gw = gatewayOf(gateway);
  if (!gw || !gw.verifyReturn(data)) {
    return { valid: false };
  }
  const result = gw.parseReturn(data);
  const order = CODE_PATTERN.test(result.orderCode) ? await Order.findOne({ code: result.orderCode }) : null;
  const payment = result.transactionCode ? await Payment.findOne({ transactionCode: result.transactionCode }) : null;
  return { valid: true, result, order, payment };
};

// ---------- Ghi nhận kết quả giao dịch (bước 5–7 của handleResult; SEQ-03 giai đoạn 2) ----------

// result: kết quả ĐÃ kiểm chữ ký, đã đổi về dạng chung cho mọi cổng:
//   { gateway: "vnpay" | "zalopay", orderCode, transactionCode, amount, success, paidAt }
// Trả { outcome, order, payment }: outcome "paid" (đã ghi nhận), "refund" (tiền về khi đơn đã hết hạn mà hết chỗ, hoặc
// đơn đã hủy: lưu giao dịch và tạo yêu cầu hoàn, R16), "duplicate" (cổng gửi lại kết quả đã ghi, luồng 5c), "failed"
// (giao dịch thất bại / khách hủy: lưu lại, đơn giữ nguyên, luồng 3a). Không nhận: ném InvalidPaymentError.
module.exports.recordResult = async (result, now = new Date()) => {
  const code = typeof result.orderCode === "string" ? result.orderCode.trim().toUpperCase() : "";
  const order = CODE_PATTERN.test(code) ? await Order.findOne({ code }) : null;
  if (!order) {
    throw reject(result, "Không có đơn hàng này", "order");
  }
  // Luồng 5c: cổng gửi lại cùng kết quả (IPN gửi lại khi chưa nhận được trả lời) thì chỉ xác nhận, không ghi lần hai.
  if (await Payment.exists({ transactionCode: result.transactionCode })) {
    return { outcome: "duplicate", order };
  }
  if (!result.success) {
    return saveFailed(order, result);
  }

  let recorded;
  try {
    try {
      recorded = await inTransaction((session) => recordPaid(order._id, result, session, now));
    } catch (error) {
      if (!(error instanceof RefundNeededError)) {
        throw error;
      }
      // R16, UC05 luồng 5b: lịch không còn đủ chỗ. Transaction trên đã bị hủy nên các dòng vừa giữ lại được cũng được
      // trả; transaction mới chỉ lưu giao dịch (tiền đã về thật) và tạo yêu cầu hoàn cho kế toán.
      recorded = await inTransaction((session) => recordRefund(order._id, result, session, now, error.message));
    }
  } catch (error) {
    if (isDuplicate(error)) {
      return { outcome: "duplicate", order }; // hai lần gửi lặp tới cùng lúc: index unique chặn lần sau
    }
    throw error;
  }
  if (!recorded) {
    return { outcome: "duplicate", order };
  }

  // UC05 bước 7: gửi SAU khi transaction xong, lỗi gửi thư không hủy giao dịch.
  await (recorded.outcome === "paid" ? notifyPaid(recorded.order, recorded.payment) : notifyRefund(recorded.order, recorded.payment));
  return recorded;
};

// Tiền về mà đơn không nhận được nữa (R16): đơn đã hết hạn và lịch không còn đủ chỗ, hoặc đơn đã hủy. Lỗi nội bộ:
// recordResult bắt rồi lưu giao dịch kèm yêu cầu hoàn tiền.
class RefundNeededError extends Error {}

// Số tiền đơn cần trả lúc còn "Chờ thanh toán": đơn đã hết hạn thì amountDue() là 0, nhưng tiền về trễ (R16) vẫn phải
// đúng số khách được yêu cầu trả trước khi hết hạn (cọc 70% hoặc 100%, trừ phần đã ghi nhận).
const dueBeforeExpiry = (order) => amountDue({
  status: "pending_payment", paymentStatus: order.paymentStatus, paymentType: order.paymentType,
  total: order.total, depositAmount: order.depositAmount, paidAmount: order.paidAmount
});

const savePayment = async (order, result, session, now) => {
  const [payment] = await Payment.create([{
    orderId: order._id, gateway: result.gateway, transactionCode: result.transactionCode, kind: paymentKindOf(order),
    amount: result.amount, status: "success", paidAt: result.paidAt || now
  }], { session });
  return payment;
};

const paidNote = (result, payment) => `Thanh toán ${fmt.money(result.amount)} qua ${labels.PAYMENT_METHOD[result.gateway]} (${labels.PAYMENT_KIND[payment.kind].toLowerCase()}), mã giao dịch ${result.transactionCode}`;

// Một lần chạy transaction ghi nhận tiền. null: giao dịch đã được lưu (gửi lặp).
const recordPaid = async (orderId, result, session, now) => {
  // Kiểm trùng lại TRONG transaction: lần gửi lặp tới cùng lúc đã qua bước exists ở recordResult, nhưng khi MongoDB cho
  // chạy lại sau xung đột ghi thì lần này thấy giao dịch đã được lần kia lưu (không bị báo sai số tiền).
  if (await Payment.exists({ transactionCode: result.transactionCode }).session(session)) {
    return null;
  }
  // Đọc lại đơn TRONG transaction: số cần trả, trạng thái là của lúc ghi, không phải lúc nhận request.
  const fresh = await Order.findOne({ _id: orderId }).session(session);
  if (fresh.status === "cancelled") {
    throw new RefundNeededError("Tiền về khi đơn đã hủy"); // R16: hoàn số đã nhận
  }
  if (!["pending_payment", "pending_confirm", "confirmed", "expired"].includes(fresh.status)) {
    throw reject(result, `Đơn đang ở trạng thái ${labels.ORDER_STATUS[fresh.status].text}, không nhận thanh toán`, "state");
  }
  const due = fresh.status === "expired" ? dueBeforeExpiry(fresh) : fresh.amountDue();
  if (result.amount !== due) {
    throw reject(result, `Số tiền ${fmt.money(result.amount)} khác số cần trả ${fmt.money(due)}`, "amount");
  }
  let lateNote = "";
  if (fresh.status === "expired") {
    // R16, UC05 luồng 5b (SEQ-03 "reserve(item, session)"): đơn đã hết hạn và đã trả chỗ, thử giữ lại từng dòng bằng
    // lệnh trừ có điều kiện như lúc đặt. Thiếu chỗ một dòng thì ném lỗi: MongoDB hủy cả transaction, các dòng đã giữ
    // lại được trả về như cũ (không giữ một phần).
    for (const item of fresh.items) {
      if (!(await departureService.reserve(item, session, now))) {
        throw new RefundNeededError(`Tiền về khi đơn đã hết hạn, lịch ${fmt.date(item.departureDate)} của tour "${item.tourName}" không còn đủ chỗ`);
      }
    }
    lateNote = ". Tiền về sau khi đơn hết hạn: đã giữ lại được chỗ (R16)";
  }
  const payment = await savePayment(fresh, result, session, now);
  if (!(await fresh.markPaid(result.amount, session, now, paidNote(result, payment) + lateNote))) {
    // Không xảy ra khi đọc và ghi cùng một transaction; nếu có thì báo lỗi để cổng gửi lại sau.
    throw new Error(`Đơn ${fresh.code} vừa đổi trạng thái, chưa ghi nhận được tiền`);
  }
  return { outcome: "paid", order: fresh, payment };
};

// Transaction lưu giao dịch và tạo yêu cầu hoàn toàn bộ số tiền vừa về (R16; RefundService.create(order, amount)).
// Đơn giữ nguyên trạng thái ("Hết hạn" / "Đã hủy"); kế toán hoàn ở UC22 (GĐ7). null: giao dịch đã được lưu.
const recordRefund = async (orderId, result, session, now, reason) => {
  if (await Payment.exists({ transactionCode: result.transactionCode }).session(session)) {
    return null;
  }
  const fresh = await Order.findOne({ _id: orderId }).session(session);
  const payment = await savePayment(fresh, result, session, now);
  const refund = await refundService.create(fresh, result.amount, session, `${paidNote(result, payment)}. ${reason}: tạo yêu cầu hoàn ${fmt.money(result.amount)} (R16)`, now);
  console.warn(`Đơn ${fresh.code}: ${reason}, tạo yêu cầu hoàn ${result.amount}`);
  return { outcome: "refund", order: fresh, payment, refund };
};

// Luồng 5a: ghi cảnh báo vào log máy chủ (mã giao dịch, đơn, lý do) rồi trả lỗi để controller từ chối, đơn không đổi.
const reject = (result, message, reason) => {
  console.warn(`Từ chối kết quả ${result.gateway} giao dịch ${result.transactionCode} đơn ${result.orderCode}: ${message}`);
  return new InvalidPaymentError(message, reason);
};

// Giao dịch thất bại hoặc khách bấm hủy trên cổng (luồng 3a): lưu lại để đối soát, đơn giữ nguyên, khách thanh toán lại
// được trong hạn giữ chỗ.
const saveFailed = async (order, result) => {
  try {
    const payment = await Payment.create({
      orderId: order._id, gateway: result.gateway, transactionCode: result.transactionCode,
      kind: paymentKindOf(order), amount: result.amount, status: "failed"
    });
    return { outcome: "failed", order, payment };
  } catch (error) {
    if (isDuplicate(error)) {
      return { outcome: "duplicate", order };
    }
    throw error;
  }
};

// Email biên nhận thanh toán (UC05 bước 7, UC10). Gửi lỗi thì chỉ ghi log: tiền đã ghi nhận. Gửi được thì ghi một dòng
// lịch sử loại "email".
const notifyPaid = async (order, payment) => {
  try {
    const website = await SettingWebsiteInfo.current();
    const subject = `Biên nhận thanh toán đơn ${order.code}`;
    const html = renderEmail("payment-receipt", { title: subject, order, payment, website, labels, fmt, lookupUrl: `${siteUrl()}/order/lookup?code=${order.code}` });
    await emailService.send(order.email, subject, html);
    await Order.updateOne({ _id: order._id }, { $push: { history: { kind: "email", note: "Đã gửi email biên nhận thanh toán", createdAt: new Date() } } });
  } catch (error) {
    console.error(`Không gửi được email biên nhận đơn ${order.code}:`, error.message);
  }
};

// Email báo đã nhận tiền nhưng sẽ hoàn lại (R16, UC10). Lỗi gửi chỉ ghi log.
const notifyRefund = async (order, payment) => {
  try {
    const website = await SettingWebsiteInfo.current();
    const subject = `Đơn ${order.code}: đã nhận tiền, sẽ hoàn lại`;
    const html = renderEmail("payment-refund", { title: subject, order, payment, website, labels, fmt });
    await emailService.send(order.email, subject, html);
    await Order.updateOne({ _id: order._id }, { $push: { history: { kind: "email", note: "Đã gửi email báo sẽ hoàn tiền", createdAt: new Date() } } });
  } catch (error) {
    console.error(`Không gửi được email hoàn tiền đơn ${order.code}:`, error.message);
  }
};

module.exports.InvalidPaymentError = InvalidPaymentError;
