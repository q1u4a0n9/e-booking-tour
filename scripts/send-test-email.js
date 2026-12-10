// Gửi một thư thử để kiểm tra 4 biến GMAIL_* (EmailService qua Gmail API).
// Dùng: yarn email:test <email người nhận>
//   Docker: docker compose exec app node scripts/send-test-email.js <email người nhận>
// Chỉ in "đã gửi" hoặc câu lỗi, không in giá trị biến môi trường.
require("dotenv").config();
const emailService = require("../services/email.service");
const { renderEmail } = require("../helpers/email-template.helper");

const main = async () => {
  const to = process.argv[2];
  if (!to) {
    console.error("Thiếu email người nhận. Ví dụ: yarn email:test ban@gmail.com");
    process.exitCode = 1;
    return;
  }
  const sentAt = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  await emailService.send(to, "Thư thử – kiểm tra gửi email", renderEmail("test", { sentAt }));
  console.log(`Đã gửi thư thử tới ${to}. Mở hộp thư (xem cả mục Spam) để kiểm tra.`);
};

main().catch((error) => {
  console.error("Gửi thất bại:", error.message);
  process.exitCode = 1;
});
