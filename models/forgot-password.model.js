// Mã OTP quên mật khẩu (lớp ForgotPassword trong CLS-02, collection forgot-password).
// Vá lỗi Y6 của code mẫu: mã sinh bằng crypto.randomInt (không đoán trước được), chỉ lưu
// chuỗi băm, đếm số lần nhập sai (attempts), xóa ngay sau khi dùng.
const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, index: true },
  // Chuỗi băm bcrypt của mã 6 số, không lưu mã thô: ai xem được CSDL cũng không lấy được mã.
  otp: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  // Index TTL (expires: 0): MongoDB tự xóa bản ghi khi tới thời điểm expireAt
  // (tiến trình dọn chạy mỗi 60 giây, nên code vẫn tự so expireAt khi kiểm tra mã).
  expireAt: { type: Date, required: true, expires: 0 }
}, { timestamps: true }); // createdAt dùng để chặn gửi lại mã quá nhanh

module.exports = mongoose.model("ForgotPassword", schema, "forgot-password");
