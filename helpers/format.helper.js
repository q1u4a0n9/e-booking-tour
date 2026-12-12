// Định dạng hiển thị dùng trong view Pug (app.locals.fmt): ngày giờ theo giờ Việt Nam, tiền VND.
// Server Render chạy giờ UTC nên luôn ghi rõ múi giờ Asia/Ho_Chi_Minh, không dựa vào giờ máy.
const TIME_ZONE = "Asia/Ho_Chi_Minh";

const dateFormat = new Intl.DateTimeFormat("vi-VN", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("vi-VN", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false });
const weekdayFormat = new Intl.DateTimeFormat("vi-VN", { timeZone: TIME_ZONE, weekday: "short" });

const valid = (value) => value && !Number.isNaN(new Date(value).getTime());

// 20/12/2026
module.exports.date = (value) => (valid(value) ? dateFormat.format(new Date(value)) : "");

// 20/12 (thẻ tour, dòng lịch khởi hành)
module.exports.dayMonth = (value) => module.exports.date(value).slice(0, 5);

// 20/12/2026 08:30
module.exports.dateTime = (value) => (valid(value)
  ? `${dateFormat.format(new Date(value))} ${timeFormat.format(new Date(value))}`
  : "");

// T7, CN... (Node trả "Th 7", viết gọn như FE-preview để không xuống dòng trong bảng lịch)
module.exports.weekday = (value) => (valid(value) ? weekdayFormat.format(new Date(value)).replace(/^Th /, "T") : "");

// 17.850.000 (số nguyên VND, dấu chấm ngăn cách hàng nghìn)
module.exports.num = (value) => Number(value || 0).toLocaleString("vi-VN");

// 17.850.000 ₫
module.exports.money = (value) => `${module.exports.num(value)} ₫`;

module.exports.TIME_ZONE = TIME_ZONE;
