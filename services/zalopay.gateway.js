// ZaloPayGateway (CLS-04, hiện thực interface PaymentGateway – xem services/payment-gateway.js): tạo đơn thanh toán
// trên ZaloPay (API v2/create), kiểm MAC của callback và của trang quay về. Phần dựng tham số và ký chép từ code mẫu
// (controllers/client/order.controller.js:141-222), sửa theo docs/danh-gia-code-mau.md lỗi Y5: không gửi SĐT khách
// sang ZaloPay (code mẫu ghép SĐT vào app_user), mã giao dịch theo thời điểm thay cho Math.random() (có thể trùng),
// bỏ axios (dùng fetch có sẵn của Node 22) và có giới hạn thời gian, báo lỗi khi ZaloPay từ chối thay vì để request treo.
//
// Hai khóa của ZaloPay: key1 để website KÝ yêu cầu tạo đơn gửi đi; key2 để website KIỂM dữ liệu ZaloPay gửi về
// (callback, trang quay về). Cả hai đều là HMAC-SHA256: ghép các trường bằng "|" rồi băm cùng khóa.
const crypto = require("crypto");
const AppError = require("../helpers/app-error.helper");
const { siteUrl } = require("../helpers/email-template.helper");
const { toInputDate } = require("../helpers/date.helper");

const SANDBOX_DOMAIN = "https://sb-openapi.zalopay.vn";
const TIMEOUT_MS = 15000;      // ZaloPay không trả lời trong 15 giây thì báo lỗi, không để khách chờ mãi
const PAY_SECONDS = 15 * 60;   // trang ZaloPay hết hạn sau 15 phút, không quá hạn giữ chỗ (R13)
const MIN_PAY_SECONDS = 300;   // ZaloPay chỉ nhận hạn từ 300 giây trở lên

const config = () => ({
  appId: process.env.ZALOPAY_APPID,
  key1: process.env.ZALOPAY_KEY1,
  key2: process.env.ZALOPAY_KEY2,
  domain: (process.env.ZALOPAY_DOMAIN || SANDBOX_DOMAIN).replace(/\/$/, "")
});

// Đủ biến môi trường để dùng ZaloPay chưa.
module.exports.isConfigured = () => Boolean(process.env.ZALOPAY_APPID && process.env.ZALOPAY_KEY1 && process.env.ZALOPAY_KEY2);

const hmac = (key, data) => crypto.createHmac("sha256", key).update(data, "utf8").digest("hex");

// So chữ ký hex, không phân biệt hoa thường, so hết mọi byte (timingSafeEqual).
const sameMac = (expected, given) => {
  if (typeof given !== "string") {
    return false;
  }
  const a = Buffer.from(expected);
  const b = Buffer.from(given.toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Mã giao dịch app_trans_id: "yymmdd_<mã đơn>_<thời điểm ms>" (ZaloPay bắt đầu bằng ngày giờ Việt Nam, tối đa 40 ký
// tự). Mỗi lần bấm thanh toán một mã mới; về sau là Payment.transactionCode.
const transId = (order, now) => `${toInputDate(now).slice(2).replace(/-/g, "")}_${order.code}_${now.getTime()}`;
const orderCodeOf = (appTransId) => (typeof appTransId === "string" ? appTransId.split("_")[1] || "" : "");

// Tạo đơn trên ZaloPay rồi trả order_url (PaymentGateway.createUrl(order, amount); SEQ-03 "createUrl(order, amount)").
module.exports.createUrl = async (order, amount, { now = new Date() } = {}) => {
  const { appId, key1, domain } = config();
  const holdLeft = order.status === "pending_payment" && order.holdExpiresAt ? Math.floor((order.holdExpiresAt - now) / 1000) : PAY_SECONDS;
  const params = {
    app_id: appId,
    app_trans_id: transId(order, now),
    app_user: order.code,                           // không gửi SĐT, email của khách sang ZaloPay
    app_time: String(now.getTime()),
    amount: String(amount),
    item: "[]",
    embed_data: JSON.stringify({ redirecturl: `${siteUrl()}/order/payment-zalopay-result` }),
    description: `Thanh toán đơn ${order.code}`,
    bank_code: "",
    callback_url: `${siteUrl()}/order/payment-zalopay-result`,
    expire_duration_seconds: String(Math.max(MIN_PAY_SECONDS, Math.min(PAY_SECONDS, holdLeft)))
  };
  // MAC tạo đơn = HMAC-SHA256(key1, "app_id|app_trans_id|app_user|amount|app_time|embed_data|item").
  params.mac = hmac(key1, [params.app_id, params.app_trans_id, params.app_user, params.amount, params.app_time, params.embed_data, params.item].join("|"));

  let body;
  try {
    const response = await fetch(`${domain}/v2/create`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    body = await response.json();
  } catch (error) {
    console.error("Không gọi được ZaloPay v2/create:", error.message);
    throw new AppError("Không kết nối được ZaloPay, vui lòng thử lại sau hoặc chọn VNPay.", 502);
  }
  if (body.return_code !== 1 || !body.order_url) {
    console.error(`ZaloPay từ chối tạo đơn ${order.code}: ${body.return_code} ${body.sub_return_message || body.return_message}`);
    throw new AppError(`ZaloPay từ chối tạo giao dịch: ${body.sub_return_message || body.return_message || "không rõ lý do"}.`, 502);
  }
  return body.order_url;
};

// ---------- Callback: ZaloPay (máy chủ) báo giao dịch thành công ----------

// Kiểm MAC callback (PaymentGateway.verify(data)): data là body JSON { data: "<chuỗi JSON>", mac, type };
// mac = HMAC-SHA256(key2, data). ZaloPay chỉ gọi callback khi giao dịch thành công.
module.exports.verify = (body) => {
  const { key2 } = config();
  if (!key2 || !body || typeof body.data !== "string") {
    return false;
  }
  return sameMac(hmac(key2, body.data), body.mac);
};

// Đổi dữ liệu callback (đã kiểm MAC) về dạng chung cho PaymentService.recordResult.
module.exports.parseResult = (body) => {
  let data;
  try {
    data = JSON.parse(body.data);
  } catch {
    data = {}; // không đọc được thì không có mã đơn: recordResult từ chối "không có đơn"
  }
  return {
    gateway: "zalopay",
    orderCode: orderCodeOf(data.app_trans_id),
    transactionCode: String(data.app_trans_id || ""),
    amount: Number(data.amount),
    success: true,
    paidAt: Number.isFinite(data.server_time) ? new Date(data.server_time) : null,
    message: ""
  };
};

// ---------- Trang quay về: ZaloPay chuyển trình duyệt khách về redirecturl ----------

// ZaloPay thêm vào URL: appid, apptransid, pmcid, bankcode, amount, discountamount, status, checksum với
// checksum = HMAC-SHA256(key2, "appid|apptransid|pmcid|bankcode|amount|discountamount|status").
const RETURN_FIELDS = ["appid", "apptransid", "pmcid", "bankcode", "amount", "discountamount", "status"];

module.exports.verifyReturn = (query) => {
  const { key2 } = config();
  if (!key2 || !query || !RETURN_FIELDS.every((field) => typeof query[field] === "string")) {
    return false;
  }
  return sameMac(hmac(key2, RETURN_FIELDS.map((field) => query[field]).join("|")), query.checksum);
};

module.exports.parseReturn = (query) => {
  const success = query.status === "1";
  return {
    gateway: "zalopay",
    orderCode: orderCodeOf(query.apptransid),
    transactionCode: query.apptransid,
    amount: Number(query.amount),
    success,
    paidAt: null,
    message: success ? "" : "Giao dịch ZaloPay chưa thành công hoặc bạn đã hủy"
  };
};

module.exports.SANDBOX_DOMAIN = SANDBOX_DOMAIN;
module.exports.hmac = hmac;
