// TourController (CLS-04): danh sách tour theo danh mục, tìm kiếm (UC01), chi tiết tour (UC02).
const tourService = require("../../services/tour.service");
const departureService = require("../../services/departure.service");
const AppError = require("../../helpers/app-error.helper");
const { queryString } = require("../../helpers/pagination.helper");
const { toInputDate } = require("../../helpers/date.helper");
const { toDepartureRow, groupByMonth } = require("../../helpers/departure-row.helper");
const { toTourCard } = require("../../helpers/tour-card.helper");
const { PRICE_RANGES, MAX_GUESTS } = require("../../helpers/tour-filter.helper");

// Ảnh nền breadcrumb: như code mẫu, trang danh mục dùng ảnh đại diện của danh mục, trang chi tiết dùng ảnh đại diện
// của tour; chưa có ảnh (hoặc trang tìm kiếm không theo danh mục) thì dùng ảnh mặc định.
const LIST_BANNER = "/assets/images/banner-7.jpg";

// Trang danh sách dùng chung cho hai đường dẫn. Link phân trang, sắp xếp giữ nguyên bộ lọc đang chọn;
// khi đang ở /category/:slug thì danh mục đã nằm trong đường dẫn nên không lặp lại trong query.
const renderList = (res, result, { title, heading, crumbs, inCategory }) => {
  const { category, sort, ...filters } = result.values;
  const base = inCategory ? filters : { category, ...filters };
  res.render("client/pages/tour-list", {
    ...result,
    pageTitle: title,
    activeMenu: result.category ? result.category.slug : "",
    title,
    heading,
    breadcrumb: [{ title: "Trang chủ", link: "/" }, ...crumbs],
    breadcrumbImage: (result.category && result.category.avatar) || LIST_BANNER,
    filterQuery: queryString(base),            // cho nút sắp xếp
    pageQuery: queryString({ ...base, sort }), // cho phân trang
    hasFilter: Object.values({ ...base }).some(Boolean),
    priceRanges: PRICE_RANGES,
    maxGuests: MAX_GUESTS,
    today: toInputDate(new Date())
  });
};

const categoryCrumbs = (path) => path.map((item) => ({ title: item.name, link: `/category/${item.slug}` }));

// GET /category/:slug – danh mục và các danh mục con của nó.
module.exports.listByCategory = async (req, res) => {
  const result = await tourService.search({ ...req.query, category: req.params.slug });
  if (!result.category) {
    throw new AppError("Không tìm thấy danh mục tour, có thể danh mục đã ngừng hoạt động.", 404);
  }
  renderList(res, result, {
    title: result.category.name,
    heading: result.category.name,
    crumbs: categoryCrumbs(result.path),
    inCategory: true
  });
};

// GET /search – ô tìm kiếm ở trang chủ và bộ lọc (category là tùy chọn).
module.exports.search = async (req, res) => {
  const result = await tourService.search(req.query);
  const searching = Object.values(result.values).some(Boolean);
  renderList(res, result, {
    title: result.category ? result.category.name : "Tìm kiếm tour",
    heading: searching ? "Kết quả tìm kiếm" : "Tất cả tour",
    crumbs: result.category ? categoryCrumbs(result.path) : [{ title: "Tìm kiếm tour", link: "/search" }],
    inCategory: false
  });
};

// GET /tour/detail/:slug – nội dung tour và các lịch khởi hành theo tháng (UC02).
// ?departureId=: mở sẵn dòng lịch đó (link từ giỏ hàng).
module.exports.detail = async (req, res) => {
  const now = new Date();
  const { tour, path } = await tourService.getDetail(req.params.slug);
  const departures = await departureService.listOpen(tour._id, now);
  const rows = departures.map((departure) => toDepartureRow(departure, now));
  const bookable = departures.filter((departure) => departure.isBookable(now));

  // Tháng mở sẵn: tháng của lịch được chỉ định, không có thì tháng có lịch gần nhất còn nhận đặt.
  const selected = rows.find((row) => row.bookable && row.id === req.query.departureId) || null;
  const first = selected || rows.find((row) => row.bookable) || rows[0];

  res.render("client/pages/tour-detail", {
    pageTitle: tour.name,
    tour,
    images: tour.images.length ? tour.images : [tour.avatar].filter(Boolean),
    rows,
    months: groupByMonth(rows),
    month: first ? first.month : "",
    selectedId: selected ? selected.id : "",
    from: toTourCard(tour, bookable), // giá "từ" ở khung bên phải
    breadcrumb: [{ title: "Trang chủ", link: "/" }, ...categoryCrumbs(path), { title: tour.name }]
  });
};
