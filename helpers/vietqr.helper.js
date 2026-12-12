// Mã VietQR chuyển khoản (chốt 26/11/2026; Thiết kế 2.3): khách quét bằng ứng dụng ngân hàng là có sẵn tài khoản nhận,
// số tiền và nội dung = mã đơn. VietQR là chuỗi theo chuẩn EMVCo QR của NAPAS: các trường "mã 2 số + độ dài 2 số + giá
// trị", cuối là mã kiểm tra CRC16. Tạo NGAY TRÊN SERVER (thư viện qrcode vẽ ảnh SVG), không gửi số tài khoản, số tiền,
// mã đơn sang dịch vụ tạo ảnh bên ngoài.
const QRCode = require("qrcode");
const { BANKS } = require("../config/banks");

// Một trường EMVCo: "38" + "57" + giá trị dài 57 ký tự.
const field = (id, value) => `${id}${String(value.length).padStart(2, "0")}${value}`;

// CRC-16/CCITT-FALSE (đa thức 0x1021, giá trị đầu 0xFFFF), 4 chữ số hex in hoa, như chuẩn EMVCo quy định.
const crc16 = (text) => {
  let crc = 0xFFFF;
  for (const byte of Buffer.from(text, "utf8")) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
};

// Chuỗi VietQR. bin: mã ngân hàng NAPAS (config/banks.js), account: số tài khoản, amount: số tiền VND (số nguyên),
// content: nội dung chuyển khoản (mã đơn, chỉ chữ và số). Trả null khi thiếu thông tin.
const payload = ({ bin, account, amount, content }) => {
  if (!/^\d{6}$/.test(bin || "") || !/^[0-9A-Za-z]{1,19}$/.test(account || "")) {
    return null;
  }
  const merchant = field("00", "A000000727")            // định danh VietQR của NAPAS
    + field("01", field("00", bin) + field("01", account)) // ngân hàng + số tài khoản nhận
    + field("02", "QRIBFTTA");                             // dịch vụ: chuyển nhanh tới tài khoản
  const body = field("00", "01")                          // phiên bản định dạng
    + field("01", amount > 0 ? "12" : "11")               // 12: mã dùng một lần có số tiền
    + field("38", merchant)
    + field("53", "704")                                  // tiền Việt Nam (ISO 4217)
    + (amount > 0 ? field("54", String(amount)) : "")
    + field("58", "VN")
    + (content ? field("62", field("08", content)) : "") // nội dung chuyển khoản
    + "6304";                                             // trường CRC, giá trị tính trên toàn bộ chuỗi phía trước
  return body + crc16(body);
};

// Thông tin chuyển khoản cho một khoản cần trả (trang Đặt tour thành công, Tra cứu đơn): website lấy từ
// SettingWebsiteInfo.current(). Trả null khi quản trị chưa nhập tài khoản ngân hàng (UC26). qr: ảnh SVG (chuỗi),
// null nếu không tạo được (trang vẫn hiện số tài khoản, nội dung để khách chuyển tay).
const bankTransfer = async (website, amount, content) => {
  const bank = BANKS.find((item) => item.name === website.bankName);
  if (!bank || !website.bankAccount) {
    return null;
  }
  const text = payload({ bin: bank.bin, account: website.bankAccount.replace(/\s/g, ""), amount, content });
  let qr = null;
  if (text) {
    try {
      qr = await QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    } catch (error) {
      console.error("Không tạo được mã VietQR:", error.message);
    }
  }
  return { bankName: bank.name, bankAccount: website.bankAccount, bankOwner: website.bankOwner, amount, content, qr };
};

module.exports = { crc16, payload, bankTransfer };
