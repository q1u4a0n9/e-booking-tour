// Đọc bộ lọc tour từ địa chỉ trang (req.query) của GET /search, GET /category/:slug (UC01). Hàm thuần, có test.
// Ai cũng gõ được địa chỉ nên mọi giá trị đều bị ép về đúng kiểu, sai thì coi như không lọc:
//   ?guests[$gt]=0 (Express đọc thành object, dùng để chèn toán tử Mongo, lỗi Y4) → bỏ;
//   ?to=( (ký tự đặc biệt của RegExp, lỗi Y1) → thoát bằng escapeRegex trước khi tìm.
const { parseDateVN, toInputDate, todayVN } = require("./date.helper");
const { escapeRegex, slugify } = require("./string.helper");
const { MAX_GUESTS } = require("./booking.helper"); // R11: tối đa 10 khách mỗi đơn

const SORTS = ["date", "price-asc", "price-desc"];

// Khoảng giá người lớn ở bộ lọc (như FE-preview), dạng "từ-đến".
const PRICE_RANGES = [
  { value: "0-2999999", label: "Dưới 3 triệu" },
  { value: "3000000-5999999", label: "Từ 3 đến 6 triệu" },
  { value: "6000000-19999999", label: "Từ 6 đến 20 triệu" },
  { value: "20000000-999999999", label: "Trên 20 triệu" }
];

const textOf = (value, max = 100) => (typeof value === "string" ? value.trim().normalize("NFC").slice(0, max) : "");

// values: chuỗi đã làm sạch, dùng điền lại form và ghép link phân trang, sắp xếp.
// criteria: điều kiện của lịch khởi hành (đã đổi kiểu) cho DepartureService.openByTours; chỉ có mặt khi
// khách thật sự lọc, nên Object.keys(criteria).length > 0 nghĩa là tour phải còn lịch thỏa (UC01 luồng 3a).
const parseTourFilter = (query = {}, now = new Date()) => {
  const criteria = {};

  const from = textOf(query.from);
  if (/^[a-f\d]{24}$/i.test(from)) {
    criteria.locationId = from;
  }
  const date = parseDateVN(textOf(query.date));
  if (date && date.getTime() >= todayVN(now).getTime()) {
    criteria.date = date;
  }
  const guests = /^\d{1,3}$/.test(textOf(query.guests)) ? Number(textOf(query.guests)) : 0;
  if (guests > 0) {
    criteria.guests = Math.min(guests, MAX_GUESTS);
  }
  const range = /^(\d{1,9})-(\d{1,9})$/.exec(textOf(query.price));
  if (range && Number(range[1]) <= Number(range[2])) {
    criteria.price = [Number(range[1]), Number(range[2])];
  }

  const sort = SORTS.includes(query.sort) ? query.sort : SORTS[0];
  return {
    criteria,
    to: textOf(query.to),
    values: {
      category: textOf(query.category),
      from: criteria.locationId || "",
      to: textOf(query.to),
      date: criteria.date ? toInputDate(criteria.date) : "",
      guests: criteria.guests ? String(criteria.guests) : "",
      price: criteria.price ? criteria.price.join("-") : "",
      sort: sort === SORTS[0] ? "" : sort
    },
    sort
  };
};

// Điều kiện "điểm đến hoặc tên tour chứa từ khách nhập" (UC01 bước 2), không phân biệt hoa thường.
// Khách gõ không dấu ("da nang", "ha long") thì tìm thêm trong slug (tên không dấu), chỉ khớp từ đầu một
// tiếng để "uc" ra tour Úc mà không ra "chinh phuc".
const destinationFilter = (text) => {
  if (!text) {
    return {};
  }
  const regex = new RegExp(escapeRegex(text), "i");
  const conditions = [{ destination: regex }, { name: regex }];
  const slug = slugify(text);
  if (slug && /^[ -~]+$/.test(text)) {
    conditions.push({ slug: new RegExp(`(^|-)${slug}`) });
  }
  return { $or: conditions };
};

module.exports = { MAX_GUESTS, PRICE_RANGES, parseTourFilter, destinationFilter };
