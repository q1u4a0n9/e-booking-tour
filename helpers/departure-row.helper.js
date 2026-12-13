// Một lịch khởi hành để hiện cho khách (trang chi tiết tour, giỏ hàng): giá bán 3 loại khách, nhãn số chỗ,
// còn nhận đặt hay chỉ xem. Hàm thuần, có test.
const { priceOf } = require("./booking.helper");
const { toInputDate } = require("./date.helper");
const fmt = require("./format.helper");

const FEW_SEATS = 5; // còn từ 5 chỗ trở xuống: nhãn cam cho khách chú ý

// Nhãn trạng thái (UC02 bước 2, luồng 4a). color: lớp CSS badge-<color>.
const badgeOf = (departure, bookable) => {
  if (bookable) {
    return { text: `Còn ${departure.stock} chỗ`, color: departure.stock <= FEW_SEATS ? "orange" : "green" };
  }
  if (departure.status === "closed") {
    return { text: "Đã chốt đoàn", color: "blue" };
  }
  if (departure.status === "cancelled") {
    return { text: "Đã hủy", color: "gray" };
  }
  if (departure.status === "full" || departure.stock <= 0) {
    return { text: "Hết chỗ", color: "red" };
  }
  return { text: "Hết hạn đặt", color: "gray" };
};

// Vì sao không đặt được lịch này (giỏ hàng UC03 luồng 5a; GĐ5 dùng lại khi tạo đơn). null: đặt được.
// departure.tourId đã populate: tour ngừng bán hoặc bị xóa thì mọi lịch của nó cũng không đặt được.
const unavailableReason = (departure, now = new Date()) => {
  if (!departure) {
    return "lịch khởi hành không còn tồn tại";
  }
  if (!departure.tourId || !departure.tourId.isActive()) {
    return "tour đã ngừng bán";
  }
  if (departure.isBookable(now)) {
    return null;
  }
  return {
    cancelled: "lịch đã bị hủy",
    closed: "lịch đã chốt đoàn",
    full: "lịch đã hết chỗ"
  }[departure.status === "open" && departure.stock <= 0 ? "full" : departure.status]
    || `đã quá hạn nhận đặt (${fmt.date(departure.bookingDeadline)})`;
};

// Một chiều phương tiện viết gọn cho tóm tắt đơn (trang Đặt tour, Tra cứu đơn), cùng cách với mixin leg ở chi tiết
// tour: "Máy bay VJ1831 · Hà Nội 05:30 (20/12) → Đà Nẵng 06:50". Chưa nhập phương tiện thì chuỗi rỗng.
const legText = (leg, date) => {
  if (!leg || !leg.type) {
    return "";
  }
  const vehicle = [leg.type, leg.code].filter(Boolean).join(" ");
  if (!leg.from && !leg.to) {
    return leg.departTime ? `${vehicle} · đi ${leg.departTime}` : vehicle;
  }
  const from = [leg.from, leg.departTime, date ? `(${fmt.dayMonth(date)})` : ""].filter(Boolean).join(" ");
  const to = [leg.to, leg.arriveTime].filter(Boolean).join(" ");
  return `${vehicle} · ${from} → ${to}`;
};

// departure: document Mongoose (cần isBookable), locations đã populate tên thành phố.
const toDepartureRow = (departure, now = new Date()) => {
  const bookable = departure.isBookable(now);
  return {
    id: String(departure._id),
    code: departure.code,
    month: toInputDate(departure.departureDate).slice(0, 7), // "2026-12"
    departureDate: departure.departureDate,
    returnDate: departure.returnDate,
    bookingDeadline: departure.bookingDeadline,
    bookable,
    badge: badgeOf(departure, bookable),
    stock: departure.stock,
    prices: {
      adult: priceOf(departure, "Adult"),
      children: priceOf(departure, "Children"),
      baby: priceOf(departure, "Baby")
    },
    outbound: departure.outbound,
    inbound: departure.inbound,
    note: departure.note,
    locations: (departure.locations || []).map((city) => ({ id: String(city._id), name: city.name }))
  };
};

// Các tháng có lịch, theo thứ tự: [{ key: "2026-12", label: "12/2026", count: 3 }].
const groupByMonth = (rows) => {
  const months = new Map();
  rows.forEach((row) => months.set(row.month, (months.get(row.month) || 0) + 1));
  return [...months].map(([key, count]) => ({ key, label: key.split("-").reverse().join("/"), count }));
};

module.exports = { toDepartureRow, groupByMonth, unavailableReason, legText };
