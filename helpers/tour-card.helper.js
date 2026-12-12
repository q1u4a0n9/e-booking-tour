// Dữ liệu một thẻ tour (mixin product-item) ghép từ tour và các lịch khởi hành còn nhận đặt của nó.
// Tour không còn giá, số chỗ, ngày đi (R04): tất cả lấy từ lịch. Hàm thuần, có test.
const { priceOf } = require("./booking.helper");

const MAX_DATES = 3; // thẻ hiện tối đa 3 ngày đi gần nhất, còn lại ghi "+n ngày"

// Lịch có giá người lớn thấp nhất; bằng giá thì giữ lịch đi sớm hơn (departures đã xếp theo ngày đi).
const cheapest = (departures) => departures.reduce((best, departure) => {
  const current = priceOf(departure, "Adult");
  return !best || current.price < best.price ? current : best;
}, null);

// departures: các lịch còn nhận đặt của tour, xếp theo ngày đi tăng dần (DepartureService.openByTours).
const toTourCard = (tour, departures = []) => {
  const from = cheapest(departures);
  return {
    id: String(tour._id),
    name: tour.name,
    slug: tour.slug,
    avatar: tour.avatar,
    time: tour.time,
    destination: tour.destination,
    // Giá "từ": thấp nhất trong các lịch còn nhận đặt; null khi tour chưa có lịch.
    price: from ? from.price : null,
    oldPrice: from ? from.oldPrice : null,
    saving: from && from.oldPrice ? from.oldPrice - from.price : 0,
    discount: from && from.oldPrice ? Math.round((from.oldPrice - from.price) / from.oldPrice * 100) : 0,
    // Ngày đi và số chỗ còn: của lịch gần nhất.
    firstDate: departures.length ? departures[0].departureDate : null,
    stock: departures.length ? departures[0].stock : 0,
    dates: departures.slice(0, MAX_DATES).map((d) => d.departureDate),
    moreDates: Math.max(0, departures.length - MAX_DATES)
  };
};

// Xếp thẻ theo ngày đi gần nhất; tour chưa có lịch nằm cuối (giữ thứ tự vị trí sẵn có).
const byFirstDate = (a, b) => {
  if (!a.firstDate || !b.firstDate) {
    return (a.firstDate ? 0 : 1) - (b.firstDate ? 0 : 1);
  }
  return a.firstDate.getTime() - b.firstDate.getTime();
};

// Xếp theo giá "từ"; tour chưa có lịch (không có giá) luôn nằm cuối, dù xếp tăng hay giảm.
const byPrice = (descending = false) => (a, b) => {
  if (a.price === null || b.price === null) {
    return (a.price === null ? 1 : 0) - (b.price === null ? 1 : 0);
  }
  return descending ? b.price - a.price : a.price - b.price;
};

module.exports = { toTourCard, byFirstDate, byPrice };
