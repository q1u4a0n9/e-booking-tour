// DepartureController (CLS-05): lịch khởi hành của tour (UC15.1, màn hình A8).
// listByTour/create/createBulk/update/close theo sơ đồ lớp, softDelete theo đề xuất số 16; list là trang "Lịch khởi hành" của mọi tour
// (GET /admin/departure/list, đề xuất số 5), dùng chung giao diện với listByTour.
const departureService = require("../../services/departure.service");
const catalogService = require("../../services/catalog.service");
const { toInputDate } = require("../../helpers/date.helper");
const { queryString } = require("../../helpers/pagination.helper");

const str = (value) => (typeof value === "string" ? value : "");
const isObjectId = (value) => /^[a-f\d]{24}$/i.test(value);

// Điểm khởi hành của tour [{ id, name }]: form chỉ cho chọn điểm đón trong các điểm này.
const tourLocations = (tour, cityNames) => tour.locations.map((id) => ({ id: String(id), name: cityNames[String(id)] || "?" }));

// Dữ liệu một lịch cho form sửa (JS đọc từ data-edit trên dòng của bảng).
const formData = (d, cityNames) => ({
  id: String(d._id),
  code: d.code,
  departureDate: toInputDate(d.departureDate),
  returnDate: toInputDate(d.returnDate),
  priceAdult: d.priceAdult,
  priceChildren: d.priceChildren,
  priceBaby: d.priceBaby,
  priceNewAdult: d.priceNewAdult,
  priceNewChildren: d.priceNewChildren,
  priceNewBaby: d.priceNewBaby,
  seats: d.seats,
  booked: d.seats - d.stock,
  locations: d.locations.map(String),
  outbound: d.outbound,
  inbound: d.inbound,
  meetingPoint: d.meetingPoint,
  meetingTime: d.meetingTime,
  note: d.note,
  tourLocations: tourLocations(d.tourId, cityNames)
});

const render = async (req, res, tourId) => {
  const filter = { tourId, status: str(req.query.status), keyword: str(req.query.keyword), month: str(req.query.month) };
  const [{ months, month, departures }, tours, cities] = await Promise.all([
    departureService.list(filter),
    catalogService.tourOptions(),
    catalogService.cityOptions()
  ]);
  const cityNames = Object.fromEntries(cities.map((c) => [String(c._id), c.name]));
  // Đang xem lịch của một tour: form "Thêm lịch" điền sẵn theo lịch gần nhất của tour (như FE-preview).
  const tour = tourId ? await catalogService.getTour(tourId) : null;
  const template = tour
    ? { ...(await departureService.templateFor(tour)), tourLocations: tourLocations(tour, cityNames) }
    : null;

  res.render("admin/pages/departure-list", {
    pageTitle: tour ? `Lịch khởi hành ${tour.code}` : "Lịch khởi hành",
    activeMenu: "departure",
    filter,
    months,
    month,
    rows: departures.map((d) => ({ departure: d, form: formData(d, cityNames), daysLeft: departureService.daysLeft(d) })),
    rule: { min: departureService.MIN_GROUP, warn: departureService.WARN_DAYS, cancel: departureService.CANCEL_DAYS },
    tours,
    tour,
    template,
    openAdd: req.query.add === "1",
    can: { edit: req.account.can("departure-edit"), view: req.account.can("departure-view") }
  });
};

// GET /admin/tour/:tourId/departures
module.exports.listByTour = (req, res) => render(req, res, req.params.tourId);

// GET /admin/departure/list?tourId=&status=&keyword=&month=
module.exports.list = (req, res) => {
  const tourId = str(req.query.tourId);
  return render(req, res, isObjectId(tourId) ? tourId : "");
};

// POST /admin/tour/:tourId/departures: thêm một lịch.
module.exports.create = async (req, res) => {
  const departure = await departureService.create(req.params.tourId, req.body, req.account);
  res.json({ code: "success", message: `Đã tạo lịch ${departure.code}, trạng thái Mở bán.` });
};

// POST /admin/tour/:tourId/departures có repeatUntil: thêm nhiều lịch lặp lại mỗi tuần.
module.exports.createBulk = async (req, res) => {
  const departures = await departureService.createBulk(req.params.tourId, req.body, req.account);
  res.json({ code: "success", message: `Đã tạo ${departures.length} lịch, trạng thái Mở bán.` });
};

// PATCH /admin/departure/:id: sửa giá, số chỗ...
module.exports.update = async (req, res) => {
  const departure = await departureService.update(req.params.id, req.body, req.account);
  res.json({ code: "success", message: `Đã lưu lịch ${departure.code}.` });
};

// PATCH /admin/departure/:id/delete: xóa mềm lịch chưa có ai giữ chỗ.
module.exports.softDelete = async (req, res) => {
  const departure = await departureService.softDelete(req.params.id, req.account);
  res.json({ code: "success", message: `Đã chuyển lịch ${departure.code} vào thùng rác.` });
};

// PATCH /admin/departure/:id/close: chốt đoàn, ngừng nhận khách.
module.exports.close = async (req, res) => {
  const departure = await departureService.close(req.params.id, req.account);
  res.json({ code: "success", message: `Đã chốt đoàn ${departure.code}. Bấm "Danh sách đoàn" để xem và tải danh sách gửi hãng bay, khách sạn.` });
};

// GET /admin/departure/trash?keyword=&page=: thùng rác lịch khởi hành.
module.exports.trash = async (req, res) => {
  const keyword = str(req.query.keyword);
  const { departures, pagination } = await departureService.listTrash({ keyword, page: str(req.query.page) });
  res.render("admin/pages/departure-trash", {
    pageTitle: "Thùng rác lịch khởi hành",
    activeMenu: "departure",
    departures,
    pagination,
    keyword,
    baseQuery: queryString({ keyword })
  });
};

// PATCH /admin/departure/:id/undo: khôi phục.
module.exports.restore = async (req, res) => {
  const departure = await departureService.restore(req.params.id, req.account);
  res.json({ code: "success", message: `Đã khôi phục lịch ${departure.code}.` });
};

// PATCH /admin/departure/:id/delete-destroy: xóa vĩnh viễn.
module.exports.destroy = async (req, res) => {
  const departure = await departureService.destroy(req.params.id);
  res.json({ code: "success", message: `Đã xóa vĩnh viễn lịch ${departure.code}.` });
};
