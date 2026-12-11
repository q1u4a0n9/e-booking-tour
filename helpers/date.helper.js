// Ngày theo giờ Việt Nam (UTC+7) cho bộ lọc và lịch khởi hành. Hàm thuần, có test.
// Ô <input type="date"> gửi chuỗi "2026-12-20" không có múi giờ; server Render chạy giờ UTC,
// nên phải tự gắn +07:00, không thì "ngày 20" bị hiểu thành 07:00 sáng ngày 20 giờ Việt Nam.
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

// "2026-12-20" → Date lúc 00:00 ngày 20/12/2026 giờ Việt Nam; chuỗi sai → null.
const parseDateVN = (text) => {
  const match = DATE_PATTERN.exec(typeof text === "string" ? text.trim() : "");
  if (!match) {
    return null;
  }
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00+07:00`);
  // Loại ngày không có thật như 2026-02-31 (Date tự lùi sang tháng 3).
  return toInputDate(date) === `${match[1]}-${match[2]}-${match[3]}` ? date : null;
};

// Date → "2026-12-20" theo giờ Việt Nam (giá trị cho ô <input type="date">).
const toInputDate = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
};

// Cuối ngày (23:59:59.999) giờ Việt Nam của ngày chứa date.
const endOfDayVN = (date) => new Date(parseDateVN(toInputDate(date)).getTime() + DAY_MS - 1);

// Đầu ngày hôm nay giờ Việt Nam.
const todayVN = (now = new Date()) => parseDateVN(toInputDate(now));

// Cộng (trừ) số ngày.
const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);

// Số ngày từ ngày a tới ngày b (cả hai là đầu ngày giờ Việt Nam).
const daysBetween = (a, b) => Math.round((b.getTime() - a.getTime()) / DAY_MS);

// Giây cuối cùng của tháng (giờ Việt Nam) chứa now: mốc kết thúc "Ưu đãi giờ chót" ở trang chủ.
const endOfMonthVN = (now = new Date()) => {
  const [year, month] = toInputDate(now).split("-").map(Number);
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  return new Date(parseDateVN(nextMonth).getTime() - 1);
};

module.exports = { parseDateVN, toInputDate, endOfDayVN, endOfMonthVN, todayVN, addDays, daysBetween, DAY_MS };
