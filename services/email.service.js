// EmailService (CLS-04, CLS-05): gửi email qua Gmail API bằng HTTPS (đề xuất #2, UC10).
// Vì sao không dùng nodemailer + SMTP như code mẫu: Render Free chặn cổng ra 465/587,
// còn Gmail API đi qua cổng 443 giống truy cập web bình thường.
//
// Gửi một thư gồm 2 bước:
// 1. Đổi refresh token (lấy một lần khi cấp quyền OAuth) lấy access token sống khoảng 1 giờ.
// 2. Ghép thư theo chuẩn MIME, mã hóa base64url, POST lên users/me/messages/send.
// Lỗi thì ném ra để nơi gọi quyết định (OTP: báo người dùng gửi lại; email đơn hàng: ghi log).
const SettingWebsiteInfo = require("../models/setting-website-info.model");

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const ENV_NAMES = ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN", "GMAIL_SENDER"];
// Google không trả lời trong 15 giây thì bỏ, không để request của người dùng treo mãi.
const TIMEOUT_MS = 15000;
// Đổi token mới sớm 1 phút trước khi hết hạn, tránh token hết hạn đúng lúc đang gửi.
const EARLY_REFRESH_MS = 60 * 1000;
// Một địa chỉ email đơn giản, không có khoảng trắng, dấu phẩy, <>, để không ghép thêm người nhận.
const ADDRESS = /^[^\s@<>,;"]+@[^\s@<>,;"]+$/;

// Access token dùng lại cho các thư sau tới khi gần hết hạn: { value, expiresAt }.
let cachedToken = null;

const readConfig = () => {
  const missing = ENV_NAMES.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Thiếu biến môi trường ${missing.join(", ")}`);
  }
  return {
    clientId: process.env.GMAIL_CLIENT_ID,
    clientSecret: process.env.GMAIL_CLIENT_SECRET,
    refreshToken: process.env.GMAIL_REFRESH_TOKEN,
    sender: process.env.GMAIL_SENDER
  };
};

// Dòng tiêu đề thư (From, Subject) chỉ cho phép ký tự ASCII. Tiếng Việt phải mã hóa
// theo RFC 2047: =?UTF-8?B?<base64>?=. Mỗi đoạn mã hóa tối đa 75 ký tự nên cắt chữ
// thành từng khúc ≤ 45 byte (không cắt đôi một chữ có dấu), các khúc nối bằng xuống dòng + dấu cách.
const encodeHeader = (text) => {
  if (/^[\x20-\x7E]*$/.test(text)) {
    return text;
  }
  const chunks = [];
  let current = "";
  for (const char of text) {
    if (Buffer.byteLength(current + char) > 45) {
      chunks.push(current);
      current = "";
    }
    current += char;
  }
  chunks.push(current);
  return chunks.map((chunk) => `=?UTF-8?B?${Buffer.from(chunk).toString("base64")}?=`).join("\r\n ");
};

// Tên người gửi trong dòng From. Quản trị tự đặt tên website (UC26) nên có thể chứa dấu phẩy, ngoặc...
// vốn có nghĩa riêng trong địa chỉ email ("ABC, Tour" bị hiểu thành hai người gửi): đặt trong ngoặc kép.
const senderName = (text) => {
  const encoded = encodeHeader(text);
  return encoded === text && !/^[\w .-]*$/.test(text) ? `"${text.replace(/["\\]/g, "\\$&")}"` : encoded;
};

// Ghép thư MIME: phần đầu (tiêu đề), một dòng trống, rồi nội dung HTML mã base64
// (xuống dòng mỗi 76 ký tự theo chuẩn). Dòng kết thúc bằng \r\n.
const buildMessage = ({ name, from, to, subject, html }) => {
  const body = Buffer.from(html).toString("base64").replace(/.{76}/g, "$&\r\n");
  return [
    `From: ${senderName(name)} <${from}>`,
    `To: ${to}`,
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    body
  ].join("\r\n");
};

// Đọc JSON trả về; Google trả trang lỗi không phải JSON thì coi như rỗng.
const readJson = async (response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

// Bước 1: refresh token → access token. Câu lỗi không chứa client secret hay token.
const getAccessToken = async (config) => {
  if (cachedToken && cachedToken.expiresAt - EARLY_REFRESH_MS > Date.now()) {
    return cachedToken.value;
  }

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: "refresh_token"
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  const data = await readJson(response);

  if (!response.ok || !data.access_token) {
    // invalid_grant thường gặp nhất: màn hình đồng ý OAuth còn ở chế độ Testing nên
    // refresh token hết hạn sau 7 ngày, hoặc đã thu hồi quyền trong tài khoản Google.
    if (data.error === "invalid_grant") {
      throw new Error("Gmail từ chối refresh token (invalid_grant): token đã hết hạn hoặc bị thu hồi, cần lấy GMAIL_REFRESH_TOKEN mới");
    }
    throw new Error(`Không lấy được access token Gmail (HTTP ${response.status}): ${data.error_description || data.error || "không rõ lý do"}`);
  }

  cachedToken = { value: data.access_token, expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000 };
  return cachedToken.value;
};

// Gửi một email HTML (CLS-04: send(to, subject, html)). Gửi xong không trả gì; lỗi thì ném Error.
module.exports.send = async (to, subject, html) => {
  // Chặn xuống dòng trong người nhận, tiêu đề: nếu không, kẻ xấu chèn thêm dòng "Bcc: ..."
  // vào phần đầu thư (lỗi header injection).
  if (typeof to !== "string" || !ADDRESS.test(to)) {
    throw new Error("Địa chỉ email người nhận không hợp lệ");
  }
  if (typeof subject !== "string" || /[\r\n]/.test(subject)) {
    throw new Error("Tiêu đề email không hợp lệ");
  }

  const config = readConfig();
  const { websiteName } = await SettingWebsiteInfo.current();
  const raw = Buffer.from(buildMessage({ name: websiteName, from: config.sender, to, subject, html: String(html) })).toString("base64url");
  const accessToken = await getAccessToken(config);

  const response = await fetch(SEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });

  if (!response.ok) {
    // 401: access token bị thu hồi giữa chừng → bỏ token đã nhớ, lần sau lấy token mới.
    if (response.status === 401) {
      cachedToken = null;
    }
    const data = await readJson(response);
    throw new Error(`Gmail API không gửi được thư (HTTP ${response.status}): ${(data.error && data.error.message) || "không rõ lý do"}`);
  }
};

// Xuất thêm để unit test kiểm tra phần ghép thư và xóa token đã nhớ giữa các test.
module.exports.encodeHeader = encodeHeader;
module.exports.buildMessage = buildMessage;
module.exports.resetTokenCache = () => {
  cachedToken = null;
};
