// DepartureService (CLS-05, dùng chung với phân hệ khách ở GĐ4–GĐ5): mở và sửa lịch khởi hành
// của tour (UC15.1). Ngày theo giờ Việt Nam (helpers/date.helper.js).
const Departure = require("../models/departure.model");
const Tour = require("../models/tour.model");
const Order = require("../models/order.model");
const AppError = require("../helpers/app-error.helper");
const { parseDateVN, toInputDate, endOfDayVN, todayVN, addDays, daysBetween } = require("../helpers/date.helper");
const { escapeRegex } = require("../helpers/string.helper");
const { paginate } = require("../helpers/pagination.helper");
const { priceOf, fitQuantity, seatsOf, canDeposit, daysLeft, remainingDueDateOf } = require("../helpers/booking.helper");
const { toDepartureRow, unavailableReason, legText } = require("../helpers/departure-row.helper");
const fmt = require("../helpers/format.helper");
const { DEPARTURE_STATUS } = require("../config/enum");

const DUPLICATE_KEY = 11000;
const MAX_BULK = 30;            // tạo nhiều ngày: tối đa 30 lịch một lần
const DEADLINE_DOMESTIC = 3;    // R07: trong nước nhận đặt đến trước ngày đi 3 ngày
const DEADLINE_ABROAD = 15;     //      nước ngoài 15 ngày
const HISTORY_DAYS = 45;        // danh sách hiện cả lịch đã đi trong 45 ngày gần nhất (như FE-preview)

const isObjectId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

// Mã lịch = mã tour + ngày đi dạng ddmmyy (bản Thiết kế mục 2.3), ví dụ HG001-201226.
const departureCode = (tourCode, departureDate) => {
  const [y, m, d] = toInputDate(departureDate).split("-");
  return `${tourCode}-${d}${m}${y.slice(2)}`;
};

// Hạn nhận đặt: cuối ngày (ngày đi − 3) với tour trong nước, (ngày đi − 15) với tour nước ngoài (R07).
const bookingDeadlineOf = (departureDate, domestic) => endOfDayVN(addDays(departureDate, -(domestic ? DEADLINE_DOMESTIC : DEADLINE_ABROAD)));

// Ngày đi sớm nhất còn bán được (R07): hạn đặt là 23:59 ngày (đi − 3) trong nước, (đi − 15) nước ngoài, nên ngày đi
// phải từ hôm nay + 3 / + 15 ngày (giờ Việt Nam). Sớm hơn thì lịch vừa tạo đã quá hạn, khách không đặt được.
const earliestDepartureDate = (domestic, now = new Date()) => addDays(todayVN(now), domestic ? DEADLINE_DOMESTIC : DEADLINE_ABROAD);

// Các ngày lặp lại mỗi tuần từ ngày đi đến hết ngày "until" (UC15.1 bước 3, "mọi thứ Bảy trong tháng").
const weeklyDates = (from, until) => {
  const dates = [];
  for (let date = from; date.getTime() <= until.getTime(); date = addDays(date, 7)) {
    dates.push(date);
  }
  return dates;
};

// Tour còn hoạt động trong hệ thống (chưa vào thùng rác).
const getTour = async (tourId) => {
  const tour = await Tour.findOne({ _id: tourId, deleted: false });
  if (!tour) {
    throw new AppError("Không tìm thấy tour!", 404);
  }
  return tour;
};

// Kiểm tra dùng chung cho thêm và sửa: giá bán khi giảm phải thấp hơn giá gốc, điểm đón thuộc tour.
const checkCommon = (data, tour) => {
  [["Adult", "người lớn"], ["Children", "trẻ em"], ["Baby", "em bé"]].forEach(([key, label]) => {
    const sale = data[`priceNew${key}`];
    if (sale !== null && sale !== undefined && sale >= data[`price${key}`]) {
      throw new AppError(`Giá bán ${label} phải thấp hơn giá gốc!`, 400);
    }
  });
  const allowed = tour.locations.map(String);
  if (data.locations.some((id) => !allowed.includes(String(id)))) {
    throw new AppError("Điểm khởi hành phải là điểm khởi hành của tour!", 400);
  }
};

// Các trường lấy từ form (đã qua Joi), giống nhau khi thêm và sửa.
const commonFields = (data) => ({
  priceAdult: data.priceAdult,
  priceChildren: data.priceChildren,
  priceBaby: data.priceBaby,
  priceNewAdult: data.priceNewAdult,
  priceNewChildren: data.priceNewChildren,
  priceNewBaby: data.priceNewBaby,
  locations: data.locations,
  outbound: data.outbound,
  inbound: data.inbound,
  meetingPoint: data.meetingPoint,
  meetingTime: data.meetingTime,
  note: data.note
});

// Tạo các lịch cho danh sách ngày đi (dùng cho create và createBulk).
const createForDates = async (tour, dates, data, actor) => {
  const departureDate = parseDateVN(data.departureDate);
  const returnDate = parseDateVN(data.returnDate);
  if (!departureDate || !returnDate) {
    throw new AppError("Ngày đi hoặc ngày về không hợp lệ!", 400);
  }
  // UC15.1 bước 4: ngày đi ở tương lai, ngày về không trước ngày đi.
  if (departureDate.getTime() <= todayVN().getTime()) {
    throw new AppError("Ngày đi phải ở tương lai!", 400);
  }
  if (returnDate.getTime() < departureDate.getTime()) {
    throw new AppError("Ngày về phải từ ngày đi trở đi!", 400);
  }
  // Đề xuất #25 (bổ sung UC15.1 bước 4): hạn nhận đặt của lịch phải còn ở tương lai. Kiểm ngày sớm nhất trong
  // danh sách (tạo nhiều ngày thì các ngày sau đều muộn hơn).
  const earliest = earliestDepartureDate(tour.domestic);
  const first = dates.reduce((min, date) => (date.getTime() < min.getTime() ? date : min), dates[0]);
  if (first.getTime() < earliest.getTime()) {
    const rule = tour.domestic ? "trong nước nhận đặt đến trước ngày đi 3 ngày" : "nước ngoài nhận đặt đến trước ngày đi 15 ngày";
    throw new AppError(`Tour ${rule} (R07), ngày đi sớm nhất là ${fmt.date(earliest)}!`, 400);
  }
  checkCommon(data, tour);

  // Luồng 4a: trùng ngày với lịch khác của cùng tour thì báo, chưa lưu lịch nào.
  const existing = await Departure.find({ tourId: tour._id, deleted: false, departureDate: { $in: dates } }).select("departureDate");
  if (existing.length) {
    throw new AppError(`Trùng ngày với lịch khác của tour: ${existing.map((d) => fmt.date(d.departureDate)).join(", ")}!`, 409);
  }

  const span = daysBetween(departureDate, returnDate); // số ngày giữa ngày đi và ngày về, giữ nguyên cho mọi lịch
  const docs = dates.map((date) => ({
    ...commonFields(data),
    code: departureCode(tour.code, date),
    tourId: tour._id,
    departureDate: date,
    returnDate: addDays(date, span),
    bookingDeadline: bookingDeadlineOf(date, tour.domestic),
    seats: data.seats,
    stock: data.seats, // lịch mới: chưa ai đặt
    status: "open",    // UC15.1 bước 5: lưu ở trạng thái "Mở bán"
    createdBy: actor._id,
    updatedBy: actor._id
  }));

  try {
    return await Departure.insertMany(docs, { ordered: true });
  } catch (error) {
    // Hai người thêm cùng ngày đúng một lúc: index unique { tourId, departureDate } chặn.
    if (error.code === DUPLICATE_KEY) {
      throw new AppError("Trùng ngày với lịch khác của tour, vui lòng tải lại trang!", 409);
    }
    throw error;
  }
};

// Thêm một lịch (CLS-05: create(data)).
module.exports.create = async (tourId, data, actor) => {
  const tour = await getTour(tourId);
  const [departure] = await createForDates(tour, [parseDateVN(data.departureDate)], data, actor);
  return departure;
};

// Thêm nhiều lịch một lần, lặp lại mỗi tuần đến ngày repeatUntil, cùng giá và số chỗ
// (CLS-05: createBulk(dates); UC15.1 bước 3).
module.exports.createBulk = async (tourId, data, actor) => {
  const tour = await getTour(tourId);
  const from = parseDateVN(data.departureDate);
  const until = parseDateVN(data.repeatUntil);
  if (!from || !until || until.getTime() < from.getTime()) {
    throw new AppError("Ngày kết thúc lặp lại phải từ ngày đi trở đi!", 400);
  }
  const dates = weeklyDates(from, until);
  if (dates.length > MAX_BULK) {
    throw new AppError(`Mỗi lần tạo tối đa ${MAX_BULK} lịch!`, 400);
  }
  return createForDates(tour, dates, data, actor);
};

// Lịch theo id (chưa xóa), không có thì báo 404.
module.exports.getDeparture = async (id) => {
  const departure = await Departure.findOne({ _id: id, deleted: false });
  if (!departure) {
    throw new AppError("Không tìm thấy lịch khởi hành!", 404);
  }
  return departure;
};

// Sửa giá, số chỗ, điểm đón, phương tiện, ghi chú (CLS-05: update(id, data); UC15.1 bước 6).
// Giá mới chỉ áp dụng cho đơn đặt sau (R09: đơn lưu bản sao giá lúc đặt).
module.exports.update = async (id, data, actor) => {
  const departure = await module.exports.getDeparture(id);
  if (departure.status === "cancelled") {
    throw new AppError("Lịch đã hủy, không sửa được!", 409);
  }
  const tour = await Tour.findOne({ _id: departure.tourId });
  checkCommon(data, tour);

  // Đổi số chỗ: cộng (trừ) seats và stock CÙNG một lượng nên số chỗ đã đặt (seats − stock) giữ nguyên.
  // Điều kiện stock >= số chỗ bớt đi: không bao giờ bớt xuống thấp hơn số đã đặt (luồng 6a).
  // Điều kiện seats chưa đổi: có người khác vừa sửa thì không ghi đè. Tất cả trong một lệnh nguyên tử,
  // nên khách đặt đúng lúc nhân viên bớt chỗ cũng không làm stock âm.
  const delta = data.seats - departure.seats;
  if (delta !== 0) {
    const result = await Departure.updateOne(
      { _id: departure._id, seats: departure.seats, stock: { $gte: -delta } },
      { $inc: { seats: delta, stock: delta } }
    );
    if (result.modifiedCount === 0) {
      const fresh = await module.exports.getDeparture(id);
      if (fresh.seats !== departure.seats) {
        throw new AppError("Lịch vừa được người khác sửa số chỗ, vui lòng tải lại trang!", 409);
      }
      throw new AppError(`Đã có ${fresh.seats - fresh.stock} chỗ được đặt, không bớt số chỗ thấp hơn số này!`, 409);
    }
  }

  await Departure.updateOne({ _id: departure._id }, { $set: { ...commonFields(data), updatedBy: actor._id } });
  await Departure.syncFullStatus(departure._id); // 0 chỗ → Hết chỗ, có chỗ lại → Mở bán (bước 7)
  return module.exports.getDeparture(id);
};

// Danh sách lịch (trang "Lịch khởi hành" mọi tour, hoặc của một tour), nhóm theo tháng như FE-preview:
// trả các tháng có lịch (kèm số lịch) và các lịch của tháng đang chọn.
// query: { tourId, status, keyword, month: "2026-12" }
module.exports.list = async (query = {}, now = new Date()) => {
  const filter = { deleted: false, departureDate: { $gte: addDays(todayVN(now), -HISTORY_DAYS) } };
  if (isObjectId(query.tourId)) {
    filter.tourId = query.tourId;
  }
  if (DEPARTURE_STATUS.includes(query.status)) {
    filter.status = query.status;
  }
  // Tìm theo mã lịch hoặc tên, mã tour (tour chưa vào thùng rác).
  const q = typeof query.keyword === "string" ? query.keyword.trim() : "";
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    const tours = await Tour.find({ deleted: false, $or: [{ name: regex }, { code: regex }] }).select("_id");
    filter.$or = [{ code: regex }, { tourId: { $in: tours.map((t) => t._id) } }];
  } else {
    const tours = await Tour.find({ deleted: false }).select("_id");
    filter.tourId = filter.tourId || { $in: tours.map((t) => t._id) };
  }

  const departures = await Departure.find(filter)
    .populate("tourId", "code name domestic locations vehicle destination schedules deleted")
    .sort({ departureDate: 1 });
  const visible = departures.filter((d) => d.tourId && !d.tourId.deleted); // bỏ lịch của tour đã vào thùng rác

  // Nhóm theo tháng "2026-12"; tháng mặc định: tháng gần nhất từ tháng hiện tại trở đi.
  const monthOf = (d) => toInputDate(d.departureDate).slice(0, 7);
  const months = [];
  visible.forEach((d) => {
    const key = monthOf(d);
    const last = months[months.length - 1];
    if (last && last.key === key) {
      last.count += 1;
    } else {
      months.push({ key, count: 1 });
    }
  });
  const current = toInputDate(now).slice(0, 7);
  const asked = typeof query.month === "string" ? query.month : "";
  const month = months.some((m) => m.key === asked)
    ? asked
    : ((months.find((m) => m.key >= current) || months[0] || {}).key || "");

  return { months, month, departures: visible.filter((d) => monthOf(d) === month) };
};

// Tóm tắt lịch của các tour (cột "Lịch khởi hành" ở danh sách tour): số lịch đang mở bán,
// tổng số lịch chưa hủy, ngày đi gần nhất còn mở bán.
module.exports.summaryByTours = async (tourIds, now = new Date()) => {
  const rows = await Departure.aggregate([
    { $match: { tourId: { $in: tourIds }, deleted: false, status: { $ne: "cancelled" } } },
    {
      $group: {
        _id: "$tourId",
        total: { $sum: 1 },
        open: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "open"] }, { $gte: ["$bookingDeadline", now] }] }, 1, 0] } },
        next: { $min: { $cond: [{ $and: [{ $eq: ["$status", "open"] }, { $gte: ["$bookingDeadline", now] }] }, "$departureDate", null] } }
      }
    }
  ]);
  return new Map(rows.map((row) => [String(row._id), row]));
};

// ---------- Trang khách (CLS-04, GĐ4) ----------

// Các lịch còn nhận đặt (Departure.isBookable: mở bán, còn chỗ, chưa quá hạn đặt R07) của nhiều tour,
// xếp theo ngày đi. Trả Map tourId → [lịch]: thẻ tour lấy giá "từ", ngày đi, số chỗ còn từ đây (R04).
// Một truy vấn cho cả trang thay vì mỗi tour một truy vấn.
// criteria (bộ lọc của khách, UC01 bước 3, parseTourFilter): date – đi từ ngày này; guests – còn đủ chỗ;
// locationId – đón khách ở điểm này; price [từ, đến] – giá người lớn đang bán.
module.exports.openByTours = async (tourIds, now = new Date(), { date, guests, locationId, price } = {}) => {
  const filter = { ...Departure.bookableFilter(now), tourId: { $in: tourIds } };
  if (date) {
    filter.departureDate = { $gte: date };
  }
  if (guests) {
    filter.stock = { $gte: guests };
  }
  if (locationId) {
    filter.locations = locationId;
  }
  const departures = await Departure.find(filter)
    .select("tourId departureDate stock priceAdult priceNewAdult")
    .sort({ departureDate: 1 })
    .lean();
  const byTour = new Map();
  departures.forEach((departure) => {
    // Giá đang bán = giá giảm nếu có, không thì giá gốc: tính bằng priceOf cho thống nhất với thẻ tour.
    const current = priceOf(departure, "Adult").price;
    if (price && (current < price[0] || current > price[1])) {
      return;
    }
    const key = String(departure.tourId);
    if (!byTour.has(key)) {
      byTour.set(key, []);
    }
    byTour.get(key).push(departure);
  });
  return byTour;
};

// Các lịch của một tour cho trang chi tiết (CLS-04: listOpen(tourId), UC02 bước 2): đi từ hôm nay trở đi,
// gồm cả lịch hết chỗ, đã chốt đoàn, quá hạn đặt để khách biết (R08) nhưng chỉ xem; không gồm lịch công ty đã hủy.
module.exports.listOpen = (tourId, now = new Date()) => Departure
  .find({ tourId: tourId, deleted: false, status: { $ne: "cancelled" }, departureDate: { $gte: todayVN(now) } })
  .populate("locations", "name")
  .sort({ departureDate: 1 });

// Giá, số chỗ, trạng thái MỚI NHẤT của các lịch trong giỏ (UC03 bước 5, POST /cart/detail). Giỏ nằm ở
// localStorage nên có thể cũ hoặc bị sửa tay: trình duyệt chỉ gửi mã lịch, điểm đón, số khách; mọi con số
// khác lấy từ CSDL. Lịch không đặt được nữa thì bỏ khỏi giỏ (5a), vượt số chỗ còn thì giảm số khách (5b),
// đổi điểm đón nếu điểm cũ không còn áp dụng; mỗi lần như vậy thêm một câu vào notices để báo khách.
// items: [{ departureId, locationFrom, adult, children, baby }] (đã qua Joi). Chưa giữ chỗ nào ở bước này.
// GĐ5: trang Đặt tour (/checkout) cũng gọi API này (cả "Đặt ngay"), nên mỗi dòng có thêm ngày đi, ngày về,
// tour trong nước hay không (hộ chiếu R12), được cọc không và hạn trả phần còn lại (R15), phương tiện;
// lịch bị bỏ ghi thêm vào unavailable [{ departureId, reason, slug }] để trang "Đặt ngay" báo đúng lý do.
module.exports.cartDetail = async (items, now = new Date()) => {
  const departures = await Departure.find({ _id: { $in: items.map((item) => item.departureId) }, deleted: false })
    .populate("tourId", "name slug avatar destination domestic status deleted")
    .populate("locations", "name");
  const byId = new Map(departures.map((departure) => [String(departure._id), departure]));

  const result = { items: [], notices: [], unavailable: [] };
  items.forEach((item) => {
    const departure = byId.get(item.departureId.toLowerCase());
    const tour = departure && departure.tourId;
    const name = tour ? `"${tour.name}" ngày ${fmt.date(departure.departureDate)}` : "một lịch khởi hành";

    const reason = unavailableReason(departure, now);
    if (reason) {
      result.notices.push(`Đã bỏ ${name} khỏi giỏ: ${reason}.`);
      result.unavailable.push({ departureId: item.departureId, reason, slug: tour ? tour.slug : "" });
      return;
    }

    const quantity = fitQuantity(item, departure.stock);
    const guests = (q) => seatsOf({ quantityAdult: q.adult, quantityChildren: q.children }) + q.baby;
    if (guests(quantity) < guests(item)) {
      result.notices.push(`${name} chỉ còn ${departure.stock} chỗ, số khách đã giảm còn ${guests(quantity)}.`);
    }

    // Điểm đón không còn áp dụng thì đổi sang điểm đầu tiên của lịch. Lịch không còn điểm đón nào (dữ liệu
    // lỗi) thì để trống, khách chọn lại ở trang đặt tour, chứ không làm hỏng cả trang giỏ.
    const row = toDepartureRow(departure, now);
    const location = row.locations.find((city) => city.id === item.locationFrom) || row.locations[0] || null;
    if (item.locationFrom && location && location.id !== item.locationFrom) {
      result.notices.push(`${name} không còn đón ở điểm bạn chọn, đã đổi thành ${location.name}.`);
    }

    result.items.push({
      departureId: row.id,
      code: row.code,
      tour: { name: tour.name, slug: tour.slug, avatar: tour.avatar, destination: tour.destination },
      dates: `${fmt.weekday(row.departureDate)} ${fmt.date(row.departureDate)} → ${fmt.weekday(row.returnDate)} ${fmt.date(row.returnDate)}`,
      shortDate: fmt.dayMonth(row.departureDate),
      stock: row.stock,
      badge: row.badge,
      prices: { adult: row.prices.adult.price, children: row.prices.children.price, baby: row.prices.baby.price },
      locations: row.locations,
      locationFrom: location ? location.id : "",
      departureDate: toInputDate(row.departureDate),
      returnDate: toInputDate(row.returnDate),
      domestic: tour.domestic !== false,
      canDeposit: canDeposit(daysLeft(departure.departureDate, now)),
      remainingDue: fmt.date(remainingDueDateOf(departure.departureDate)),
      legs: [["Chiều đi", row.outbound, row.departureDate], ["Chiều về", row.inbound, row.returnDate]]
        .map(([label, leg, date]) => ({ label, text: legText(leg, date) }))
        .filter((leg) => leg.text),
      ...quantity
    });
  });
  return result;
};

// ---------- Giữ chỗ, trả chỗ khi đặt tour (CLS-04, GĐ5) ----------

// Giữ chỗ cho một dòng đơn trong transaction của BookingService.createOrder (CLS-04: reserve(item, session); SEQ-01
// bước "reserve(item, session)"). item: dòng đơn (OrderItem) có departureId, quantityAdult, quantityChildren.
// Đọc lại lịch BẰNG session, kiểm isBookable(now) rồi gọi Departure.reserve(qty, session): lệnh trừ có điều kiện
// stock >= qty nên hai đơn cùng tranh chỗ cuối thì chỉ một đơn trừ được (SEQ-02). Em bé không chiếm chỗ (seatsOf).
// Trả true nếu giữ được chỗ, false nếu lịch không còn nhận đặt hoặc không đủ chỗ.
module.exports.reserve = async (item, session, now = new Date()) => {
  const departure = await Departure.findOne({ _id: item.departureId, deleted: false }).session(session);
  if (!departure || !departure.isBookable(now)) {
    return false;
  }
  return departure.reserve(seatsOf(item), session);
};

// Trả chỗ của một dòng đơn trong cùng transaction với việc đổi trạng thái đơn (CLS-04: release(item, session);
// SEQ-04 đơn quá hạn, SEQ-06, SEQ-07 hủy đơn). Lịch "Hết chỗ" có chỗ lại thì về "Mở bán" (Departure.release).
module.exports.release = async (item, session) => {
  const departure = await Departure.findOne({ _id: item.departureId }).session(session);
  if (!departure) {
    return; // lịch đã bị xóa vĩnh viễn: không còn chỗ nào để trả
  }
  await departure.release(seatsOf(item), session);
};

module.exports.departureCode = departureCode;
module.exports.bookingDeadlineOf = bookingDeadlineOf;
module.exports.earliestDepartureDate = earliestDepartureDate;
module.exports.weeklyDates = weeklyDates;

// Giá trị điền sẵn cho form "Thêm lịch": lấy theo lịch gần nhất của tour (đỡ nhập lại giá, phương tiện),
// chưa có lịch nào thì lấy theo tour (phương tiện chính, điểm khởi hành, điểm đến).
module.exports.templateFor = async (tour, now = new Date()) => {
  const last = await Departure.findOne({ tourId: tour._id, deleted: false }).sort({ departureDate: -1 });
  const days = Math.max(1, (tour.schedules || []).length);
  // Ô ngày đi không cho chọn sớm hơn ngày này (R07, đề xuất #25).
  const earliestDate = toInputDate(earliestDepartureDate(tour.domestic, now));
  if (last) {
    return {
      days,
      earliestDate,
      priceAdult: last.priceAdult, priceChildren: last.priceChildren, priceBaby: last.priceBaby,
      priceNewAdult: last.priceNewAdult, priceNewChildren: last.priceNewChildren, priceNewBaby: last.priceNewBaby,
      seats: last.seats, locations: last.locations.map(String),
      outbound: last.outbound, inbound: last.inbound,
      meetingPoint: last.meetingPoint, meetingTime: last.meetingTime, note: last.note
    };
  }
  return {
    days,
    earliestDate,
    priceAdult: "", priceChildren: "", priceBaby: "", priceNewAdult: null, priceNewChildren: null, priceNewBaby: null,
    seats: 20, locations: tour.locations.map(String),
    outbound: { type: tour.vehicle, code: "", departTime: "", arriveTime: "", from: "", to: tour.destination },
    inbound: { type: tour.vehicle, code: "", departTime: "", arriveTime: "", from: tour.destination, to: "" },
    meetingPoint: "", meetingTime: "", note: ""
  };
};

// Chốt đoàn: ngừng nhận khách (CLS-05: close(id); UC15.1 bước 6, UC20). Thường làm ở ngày đi −7,
// lúc công ty quyết định lịch đi hay hủy (đủ 10 khách, R07). Lệnh có điều kiện: chỉ chốt lịch đang
// Mở bán hoặc Hết chỗ, nên bấm hai lần hay hai người cùng bấm cũng chỉ ghi một lần.
module.exports.close = async (id, actor) => {
  const result = await Departure.updateOne(
    { _id: id, deleted: false, status: { $in: ["open", "full"] } },
    { $set: { status: "closed", updatedBy: actor._id } }
  );
  const departure = await module.exports.getDeparture(id);
  if (result.modifiedCount === 0) {
    const label = { closed: "Đã chốt đoàn", cancelled: "Đã hủy" }[departure.status] || departure.status;
    throw new AppError(`Lịch ${departure.code} đang ở trạng thái "${label}", không chốt đoàn được!`, 409);
  }
  return departure;
};

// Lịch đã có đơn (mọi trạng thái, theo index items.departureId của orders) thì từ chối xóa (R08, UC15.1 luồng 6b).
const refuseIfHasOrders = async (id, action) => {
  if (await Order.exists({ "items.departureId": id })) {
    const departure = await Departure.findOne({ _id: id }).select("code");
    const code = departure ? departure.code : "này";
    throw new AppError(`Lịch ${code} đã có đơn đặt (kể cả đơn đã hủy, hết hạn) nên không ${action} được. Hãy chốt đoàn để ngừng bán, hoặc hủy lịch để khách được hoàn tiền!`, 409);
  }
};

// Xóa mềm lịch tạo nhầm (UC15.1 luồng 6b, R08): chỉ khi CHƯA ai giữ chỗ (stock = seats). Một lệnh có
// điều kiện: khách đặt đúng lúc nhân viên bấm xóa thì hoặc khách giữ được chỗ và lịch không bị xóa, hoặc
// lịch đã xóa và reserve() trả false (reserve chỉ nhận lịch deleted: false). Lưu người xóa, thời điểm (R20).
// Đề xuất #16 (GĐ5): lịch đã có đơn thì cũng không xóa, kể cả đơn đã hết hạn hay đã hủy (chỗ đã trả lại đủ nên
// stock = seats, nhưng đơn vẫn trỏ tới lịch này để đối soát, R08, R20).
module.exports.softDelete = async (id, actor) => {
  await refuseIfHasOrders(id, "xóa");
  const result = await Departure.updateOne(
    { _id: id, deleted: false, status: { $ne: "cancelled" }, $expr: { $eq: ["$stock", "$seats"] } },
    { $set: { deleted: true, deletedBy: actor._id, deletedAt: new Date() } }
  );
  if (result.modifiedCount === 0) {
    const departure = await module.exports.getDeparture(id);
    if (departure.status === "cancelled") {
      throw new AppError(`Lịch ${departure.code} đã hủy, phải giữ lại để đối soát!`, 409);
    }
    throw new AppError(`Lịch ${departure.code} đã có ${departure.seats - departure.stock} chỗ được đặt nên không xóa được. Hãy chốt đoàn để ngừng bán, hoặc hủy lịch để khách được hoàn tiền!`, 409);
  }
  return Departure.findOne({ _id: id });
};

// Số ngày còn lại đến ngày đi (theo ngày giờ Việt Nam), dùng cho cảnh báo R07 ở danh sách lịch.
module.exports.daysLeft = (departure, now = new Date()) => daysBetween(todayVN(now), parseDateVN(toInputDate(departure.departureDate)));

// R07: lịch chưa đủ 10 khách trước ngày đi 7 ngày thì công ty hủy lịch đó. Danh sách lịch cảnh báo
// từ 10 ngày trước để Điều hành, Bán hàng kịp xử lý.
module.exports.MIN_GROUP = 10;
module.exports.WARN_DAYS = 10;
module.exports.CANCEL_DAYS = 7;

// ---------- Thùng rác lịch khởi hành (đề xuất số 17) ----------

const TRASH_PAGE_SIZE = 10;

// Lịch đã xóa mềm, tìm theo mã lịch, tên hoặc mã tour, mới xóa đứng trước.
module.exports.listTrash = async (query = {}) => {
  const filter = { deleted: true };
  const q = typeof query.keyword === "string" ? query.keyword.trim() : "";
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    const tours = await Tour.find({ $or: [{ name: regex }, { code: regex }] }).select("_id");
    filter.$or = [{ code: regex }, { tourId: { $in: tours.map((t) => t._id) } }];
  }
  const pagination = paginate(await Departure.countDocuments(filter), query.page, TRASH_PAGE_SIZE);
  const departures = await Departure.find(filter)
    .populate("tourId", "code name deleted")
    .populate("deletedBy", "fullName")
    .sort({ deletedAt: -1 })
    .skip(pagination.skip)
    .limit(pagination.limit);
  return { departures, pagination };
};

// Khôi phục lịch. Từ chối khi tour đang trong thùng rác, hoặc ngày đó tour đã có lịch khác (index unique
// { tourId, departureDate } của lịch chưa xóa chặn ở CSDL, nên hai người cùng bấm cũng không tạo lịch trùng).
module.exports.restore = async (id, actor) => {
  const departure = await Departure.findOne({ _id: id, deleted: true }).populate("tourId", "code name deleted");
  if (!departure) {
    throw new AppError("Không tìm thấy lịch khởi hành trong thùng rác!", 404);
  }
  if (!departure.tourId || departure.tourId.deleted) {
    throw new AppError(`Tour của lịch ${departure.code} đang trong thùng rác, hãy khôi phục tour trước!`, 409);
  }
  departure.updatedBy = actor._id;
  try {
    return await departure.restore();
  } catch (error) {
    if (error.code === DUPLICATE_KEY) {
      throw new AppError(`Tour đã có lịch khác đi ngày ${fmt.date(departure.departureDate)}, không khôi phục được lịch ${departure.code}!`, 409);
    }
    throw error;
  }
};

// Xóa vĩnh viễn lịch trong thùng rác. Lịch vào thùng rác khi chưa ai giữ chỗ và chưa có đơn nên không mất dữ
// liệu đơn; điều kiện stock = seats và kiểm Order (đề xuất #17, GĐ5) làm lại cho chắc.
module.exports.destroy = async (id) => {
  await refuseIfHasOrders(id, "xóa vĩnh viễn");
  const departure = await Departure.findOneAndDelete({ _id: id, deleted: true, $expr: { $eq: ["$stock", "$seats"] } });
  if (!departure) {
    throw new AppError("Không tìm thấy lịch khởi hành trong thùng rác!", 404);
  }
  return departure;
};
