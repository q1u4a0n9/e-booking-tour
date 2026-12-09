// Điểm khởi động server: nạp biến môi trường, kết nối CSDL rồi mới mở cổng.
// Phần cấu hình Express nằm riêng ở app.js để kiểm thử API (Supertest)
// gọi thẳng vào app mà không cần mở cổng thật.
require("dotenv").config();

const app = require("./app");
const database = require("./config/database");

const port = process.env.PORT || 3000;

const start = async () => {
  try {
    await database.connect();
  } catch (error) {
    // Không kết nối được CSDL thì dừng hẳn (mã thoát 1). Chạy trong Docker
    // với restart: unless-stopped thì container tự khởi động lại và thử tiếp.
    console.error("Kết nối DB thất bại:", error.message);
    process.exit(1);
  }

  app.listen(port, () => {
    console.log(`Website đang chạy trên cổng ${port}`);
  });
};

start();
