// VNPayGateway (CLS-04, hiện thực interface PaymentGateway – xem services/payment-gateway.js): tạo URL thanh toán VNPay
// có chữ ký và kiểm chữ ký kết quả VNPay gửi về (Return URL, IPN). Phần dựng tham số và ký chép từ code mẫu
// (controllers/client/order.controller.js:224-281, helpers/sort.helper.js), sửa theo docs/danh-gia-code-mau.md lỗi Y5:
// bỏ `new Buffer` (khai tử), bỏ thư viện qs, so chữ ký bằng timingSafeEqual, thêm hạn thanh toán = hạn giữ chỗ.
//
// Chữ ký HMAC-SHA512, nói ngắn: VNPay và website cùng biết một chuỗi bí mật (VNPAY_SECRET). Bên gửi ghép mọi tham số
// vnp_* theo thứ tự tên A→Z thành chuỗi "vnp_Amount=...&vnp_Command=...", băm chuỗi đó cùng chuỗi bí mật bằng
// HMAC-SHA512 rồi gửi kèm (vnp_SecureHash). Bên nhận ghép lại, băm lại, so: sửa một ký tự (ví dụ số tiền) là chữ ký
// khác hẳn; không biết chuỗi bí mật thì không tạo được chữ ký đúng. Nên kết quả có chữ ký đúng chắc chắn do VNPay gửi.
const crypto = require("crypto");
const { siteUrl } = require("../helpers/email-template.helper");

const SANDBOX_URL = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
const PAY_MINUTES = 15;              // trang VNPay hết hạn sau 15 phút, và không quá hạn giữ chỗ của đơn (R13)
const VN_OFFSET_MS = 7 * 3600 * 1000; // VNPay dùng giờ Việt Nam (GMT+7) cho ngày giờ

// Mã phản hồi VNPay (vnp_ResponseCode) hay gặp → câu cho khách (trang kết quả).
const RESPONSE_TEXT = {
  "07": "Giao dịch bị nghi ngờ gian lận, đã bị trừ tiền",
  "09": "Thẻ/tài khoản chưa đăng ký dịch vụ Internet Banking",
  "10": "Xác thực thông tin thẻ/tài khoản sai quá 3 lần",
  "11": "Đã hết thời gian chờ thanh toán",
  "12": "Thẻ/tài khoản bị khóa",
  "13": "Nhập sai mật khẩu xác thực giao dịch (OTP)",
  "24": "Bạn đã hủy giao dịch",
  "51": "Tài khoản không đủ số dư",
  "65": "Tài khoản vượt quá hạn mức giao dịch trong ngày",
  "75": "Ngân hàng thanh toán đang bảo trì",
  "79": "Nhập sai mật khẩu thanh toán quá số lần quy định"
};

const config = () => ({
  tmnCode: process.env.VNPAY_TMN_CODE,
  secret: process.env.VNPAY_SECRET,
  url: process.env.VNPAY_URL || SANDBOX_URL
});

// Đủ biến môi trường để dùng VNPay chưa (thiếu thì PaymentService báo "Chưa cấu hình VNPay", không tạo URL sai).
module.exports.isConfigured = () => Boolean(process.env.VNPAY_TMN_CODE && process.env.VNPAY_SECRET);

// Chuỗi đem ký theo quy ước VNPay: tên tham số A→Z, giá trị mã hóa URL (khoảng trắng thành "+").
const encode = (value) => encodeURIComponent(value).replace(/%20/g, "+");
const signData = (params) => Object.keys(params).sort().map((key) => `${key}=${encode(params[key])}`).join("&");
const sign = (secret, params) => crypto.createHmac("sha512", secret).update(signData(params), "utf8").digest("hex");

// Ngày giờ VNPay "yyyyMMddHHmmss" theo giờ Việt Nam, và đổi ngược lại.
const vnTime = (date) => new Date(date.getTime() + VN_OFFSET_MS).toISOString().replace(/[-:T]/g, "").slice(0, 14);
const parseVnTime = (text) => {
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(typeof text === "string" ? text : "");
  if (!match) {
    return null;
  }
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second) - VN_OFFSET_MS);
};

// IP của khách (VNPay bắt buộc vnp_IpAddr). req.ip đã tính header X-Forwarded-For của Render (app.set("trust proxy")).
const ipv4 = (ip) => {
  const text = typeof ip === "string" ? ip.replace(/^::ffff:/, "") : "";
  return !text || text === "::1" ? "127.0.0.1" : text;
};

// Tạo URL thanh toán (PaymentGateway.createUrl(order, amount); SEQ-03 "createUrl(order, amount)"). Mỗi lần bấm thanh
// toán là một mã giao dịch mới vnp_TxnRef = "<mã đơn>-<thời điểm>" (VNPay không cho trùng mã trong ngày, khách có thể
// thanh toán lại sau khi hủy); mã này về sau là Payment.transactionCode.
module.exports.createUrl = async (order, amount, { ipAddr, now = new Date() } = {}) => {
  const { tmnCode, secret, url } = config();
  const limit = new Date(now.getTime() + PAY_MINUTES * 60 * 1000);
  const expire = order.status === "pending_payment" && order.holdExpiresAt && order.holdExpiresAt < limit ? order.holdExpiresAt : limit;
  const params = {
    vnp_Version: "2.1.0",
    vnp_Command: "pay",
    vnp_TmnCode: tmnCode,
    vnp_Locale: "vn",
    vnp_CurrCode: "VND",
    vnp_TxnRef: `${order.code}-${now.getTime()}`,
    vnp_OrderInfo: `Thanh toan don ${order.code}`, // VNPay chỉ nhận chữ không dấu
    vnp_OrderType: "other",
    vnp_Amount: String(amount * 100),               // VNPay tính theo đơn vị 1/100 đồng
    vnp_ReturnUrl: `${siteUrl()}/order/payment-vnpay-return`,
    vnp_IpAddr: ipv4(ipAddr),
    vnp_CreateDate: vnTime(now),
    vnp_ExpireDate: vnTime(expire)
  };
  return `${url}?${signData(params)}&vnp_SecureHash=${sign(secret, params)}`;
};

// Kiểm chữ ký kết quả VNPay gửi về (PaymentGateway.verify(data); SEQ-03 "verify(data)"): ký lại mọi tham số vnp_*
// (trừ chính chữ ký) rồi so với vnp_SecureHash. Tham số không phải chuỗi (ví dụ ?vnp_Amount[]=1) là giả: false.
module.exports.verify = (data) => {
  const { secret } = config();
  const hash = data && data.vnp_SecureHash;
  if (!secret || typeof hash !== "string") {
    return false;
  }
  const params = {};
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith("vnp_") || key === "vnp_SecureHash" || key === "vnp_SecureHashType") {
      continue;
    }
    if (typeof value !== "string") {
      return false;
    }
    params[key] = value;
  }
  const expected = Buffer.from(sign(secret, params));
  const given = Buffer.from(hash.toLowerCase());
  // timingSafeEqual: so hết mọi byte dù sai ngay byte đầu, để không đoán dần chữ ký qua thời gian phản hồi.
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};

// Đổi kết quả VNPay (đã kiểm chữ ký) về dạng chung PaymentService.recordResult dùng. Thành công khi cả mã phản hồi và
// trạng thái giao dịch là "00".
module.exports.parseResult = (data) => {
  const transactionCode = String(data.vnp_TxnRef || "");
  const success = data.vnp_ResponseCode === "00" && data.vnp_TransactionStatus === "00";
  return {
    gateway: "vnpay",
    orderCode: transactionCode.split("-")[0],
    transactionCode,
    amount: Number(data.vnp_Amount) / 100,
    success,
    paidAt: success ? parseVnTime(data.vnp_PayDate) : null,
    message: success ? "" : (RESPONSE_TEXT[data.vnp_ResponseCode] || `Giao dịch không thành công (mã ${data.vnp_ResponseCode})`)
  };
};

// Trang quay về (Return URL) có cùng tham số và cùng cách ký như IPN.
module.exports.verifyReturn = module.exports.verify;
module.exports.parseReturn = module.exports.parseResult;

module.exports.SANDBOX_URL = SANDBOX_URL;
module.exports.sign = sign;
module.exports.vnTime = vnTime;
