// Băm và sinh mật khẩu. Mọi chỗ lưu mật khẩu (seed, tạo tài khoản, đặt lại mật khẩu)
// đều gọi hashPassword để không chỗ nào lỡ lưu mật khẩu thật.
const crypto = require("crypto");
const bcrypt = require("bcryptjs");

// 10 vòng: mỗi lần băm mất khoảng vài chục ms, đủ chậm để dò mật khẩu rất tốn thời gian.
const SALT_ROUNDS = 10;

module.exports.hashPassword = (raw) => bcrypt.hash(raw, SALT_ROUNDS);

// Sinh mật khẩu ngẫu nhiên (dùng cho seed khi không đặt SEED_ADMIN_PASSWORD).
// crypto.randomInt là bộ sinh số ngẫu nhiên an toàn, khác Math.random đoán được (Y6).
// Bỏ các ký tự dễ nhầm (0/O, 1/l/I) để đọc trên màn hình rồi gõ lại không sai.
const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

module.exports.generatePassword = (length = 12) => {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return result;
};
