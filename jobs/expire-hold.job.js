// ExpireHoldJob (CLS-04, Bộ hẹn giờ của UC09; SEQ-04): mỗi phút gọi BookingService.expireHolds() để đơn "Chờ thanh toán"
// quá hạn giữ chỗ (15 phút online, 24 giờ chuyển khoản/tiền mặt, R13) chuyển "Hết hạn" và trả chỗ cho khách khác đặt.
// Chạy trong cùng tiến trình với web (node-cron), index.js bật sau khi kết nối CSDL; test gọi run() trực tiếp.
const cron = require("node-cron");
const bookingService = require("../services/booking.service");

const EVERY_MINUTE = "* * * * *";
let task = null;
let running = false;

// Một lần chạy (CLS-04: run()). Lần trước chưa xong (nhiều đơn, CSDL chậm) thì bỏ lượt này, không chạy chồng.
module.exports.run = async (now = new Date()) => {
  if (running) {
    return 0;
  }
  running = true;
  try {
    const count = await bookingService.expireHolds(now);
    if (count > 0) {
      console.log(`ExpireHoldJob: đã chuyển ${count} đơn quá hạn giữ chỗ sang "Hết hạn" và trả chỗ`);
    }
    return count;
  } catch (error) {
    console.error("ExpireHoldJob lỗi:", error.message); // lỗi một lần không làm dừng bộ hẹn giờ, phút sau chạy lại
    return 0;
  } finally {
    running = false;
  }
};

// Bật bộ hẹn giờ mỗi phút (gọi một lần ở index.js).
module.exports.start = () => {
  if (!task) {
    task = cron.schedule(EVERY_MINUTE, () => module.exports.run(), { name: "expire-hold" });
  }
  return task;
};

module.exports.stop = () => {
  if (task) {
    task.stop();
    task = null;
  }
};
