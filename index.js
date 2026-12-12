// Điểm khởi động server: nạp biến môi trường, kết nối CSDL rồi mới mở cổng.
// Phần cấu hình Express nằm riêng ở app.js để kiểm thử API (Supertest)
// gọi thẳng vào app mà không cần mở cổng thật.
require("dotenv").config();

const app = require("./app");
const database = require("./config/database");
const Departure = require("./models/departure.model");
const expireHoldJob = require("./jobs/expire-hold.job");

const port = process.env.PORT || 3000;

// Lưới an toàn cuối cùng: Promise bị từ chối mà không ai bắt (ví dụ trong job chạy nền)
// thì chỉ ghi log, không để Node mặc định thoát tiến trình. Lỗi trong request
// đã được asyncHandler + errorHandler xử lý trước đó.
process.on("unhandledRejection", (reason) => {
  console.error("Promise bị từ chối mà không được xử lý:", reason);
});

const start = async () => {
  try {
    await database.connect();
  } catch (error) {
    // Không kết nối được CSDL thì dừng hẳn (mã thoát 1). Chạy trong Docker
    // với restart: unless-stopped thì container tự khởi động lại và thử tiếp.
    console.error("Kết nối DB thất bại:", error.message);
    process.exit(1);
  }

  // Index của lịch khởi hành đổi ở GĐ3 (chỉ cấm trùng với lịch chưa xóa).
  await database.syncIndexes([Departure]);

  app.listen(port, () => {
    console.log(`Website đang chạy trên cổng ${port}`);
  });

  // Bộ hẹn giờ (Thiết kế 3.1, tầng Jobs): mỗi phút hủy đơn quá hạn giữ chỗ và trả chỗ (UC09). Chạy ngay một lần lúc
  // khởi động (đề xuất #31 a): Render Free vừa đánh thức hoặc vừa deploy thì các đơn quá hạn trong lúc ngủ được hủy luôn.
  expireHoldJob.start();
  expireHoldJob.run();

  keepAwakeOnRender();
};

// Gói Free của Render cho service ngủ sau 15 phút không có truy cập, và lúc ngủ
// thì các job chạy nền cũng dừng. Render tự đặt biến RENDER_EXTERNAL_URL (địa chỉ
// https://...onrender.com của service) nên đoạn này chỉ chạy trên Render:
// cứ 10 phút app tự gọi /health của chính nó để không bị coi là "không có truy cập".
const keepAwakeOnRender = () => {
  const url = process.env.RENDER_EXTERNAL_URL;
  if (!url) {
    return;
  }

  const TEN_MINUTES = 10 * 60 * 1000;
  setInterval(() => {
    fetch(`${url}/health`).catch((error) => {
      console.error("Tự gọi /health thất bại:", error.message);
    });
  }, TEN_MINUTES);
};

start();
