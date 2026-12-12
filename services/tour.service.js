// TourService (CLS-04): tour cho trang khách (UC01, UC02). Chỉ lấy tour đang hoạt động, chưa xóa;
// giá "từ", ngày đi, số chỗ còn lấy từ các lịch khởi hành còn nhận đặt (R04, R07).
// Phần quản trị tour nằm ở CatalogService (CLS-05).
const Tour = require("../models/tour.model");
const Category = require("../models/category.model");
const City = require("../models/city.model");
const departureService = require("./departure.service");
const AppError = require("../helpers/app-error.helper");
const { descendantIds, pathTo } = require("../helpers/category.helper");
const { toTourCard, byFirstDate, byPrice } = require("../helpers/tour-card.helper");
const { parseTourFilter, destinationFilter } = require("../helpers/tour-filter.helper");
const { paginate } = require("../helpers/pagination.helper");
const { endOfMonthVN } = require("../helpers/date.helper");

// Cùng điều kiện với Tour.isActive(), viết thành bộ lọc Mongo.
const ACTIVE_TOUR = { status: "active", deleted: false };
// Trường cần cho thẻ tour; không lấy lịch trình, thông tin tour (HTML dài) cho đỡ nặng.
const CARD_FIELDS = "name slug avatar time destination categoryId locations position";

const HOME_SECTIONS = 4; // trang chủ: tối đa 4 danh mục gốc
const HOME_TOURS = 8;    // mỗi danh mục 8 tour
const HOME_DEALS = 6;    // ưu đãi giờ chót: 6 tour giảm nhiều nhất, trượt bằng Swiper
const LIST_PAGE_SIZE = 6; // danh sách: 6 tour một trang (UC01 bước 4)

// Danh mục chưa xóa, đủ trường để dựng cây và tìm con cháu.
const loadCategories = () => Category.find({ deleted: false }).select("name slug parentId position status avatar").sort({ position: 1 }).lean();

// Lựa chọn cho ô tìm kiếm và bộ lọc: điểm khởi hành, điểm đến có trong các tour đang hoạt động.
const searchOptions = async () => {
  const [cityIds, destinations] = await Promise.all([
    Tour.distinct("locations", ACTIVE_TOUR),
    Tour.distinct("destination", ACTIVE_TOUR)
  ]);
  return {
    cities: await City.find({ _id: { $in: cityIds } }).sort({ name: 1 }).lean(),
    destinations: destinations.filter(Boolean).sort((a, b) => a.localeCompare(b, "vi"))
  };
};

// Trang chủ (HomeController.index, UC01): điểm khởi hành và điểm đến cho ô tìm kiếm, ưu đãi giờ chót,
// và mỗi danh mục gốc (Tour trong nước, Tour nước ngoài...) một khối tour gồm cả tour của danh mục con.
module.exports.home = async (now = new Date()) => {
  const [tours, categories, options] = await Promise.all([
    Tour.find(ACTIVE_TOUR).select(CARD_FIELDS).sort({ position: 1, createdAt: -1 }).lean(),
    loadCategories(),
    searchOptions()
  ]);
  const openByTour = await departureService.openByTours(tours.map((tour) => tour._id), now);

  const cards = tours
    .map((tour) => ({ ...toTourCard(tour, openByTour.get(String(tour._id))), categoryId: String(tour.categoryId) }))
    .sort(byFirstDate);

  const sections = categories
    .filter((category) => !category.parentId && category.status === "active")
    .map((category) => {
      const ids = descendantIds(categories, category._id);
      return { name: category.name, slug: category.slug, tours: cards.filter((card) => ids.has(card.categoryId)).slice(0, HOME_TOURS) };
    })
    .filter((section) => section.tours.length)
    .slice(0, HOME_SECTIONS);

  const deals = cards.filter((card) => card.saving > 0).sort((a, b) => b.saving - a.saving).slice(0, HOME_DEALS);

  return {
    ...options,
    sections,
    deals,
    dealMax: deals.length ? deals[0].saving : 0,
    dealEndsAt: endOfMonthVN(now)
  };
};

// Danh sách, tìm kiếm, lọc tour (CLS-04: search(filter), UC01). query: req.query, kèm category = slug khi
// mở từ /category/:slug. Giá, ngày đi, số chỗ nằm ở lịch khởi hành nên làm theo hai bước:
//   1. Mongo lọc tour theo danh mục (gồm danh mục con), điểm đến hoặc tên;
//   2. DepartureService lấy các lịch còn nhận đặt thỏa ngày, số khách, điểm khởi hành, giá.
// Sắp xếp theo giá thấp nhất hay ngày gần nhất phải so mọi tour với nhau, nên ghép thẻ, sắp xếp rồi cắt
// trang trong bộ nhớ (số tour của một công ty chỉ vài trăm, đã bỏ các trường HTML dài).
module.exports.search = async (query = {}, now = new Date()) => {
  const { values, criteria, to, sort } = parseTourFilter(query, now);
  const [categories, options] = await Promise.all([loadCategories(), searchOptions()]);

  const category = categories.find((item) => item.slug === values.category && item.status === "active") || null;
  const tourFilter = { ...ACTIVE_TOUR, ...destinationFilter(to) };
  if (category) {
    tourFilter.categoryId = { $in: [...descendantIds(categories, category._id)] };
  }

  const tours = await Tour.find(tourFilter).select(CARD_FIELDS).sort({ position: 1, createdAt: -1 }).lean();
  const openByTour = await departureService.openByTours(tours.map((tour) => tour._id), now, criteria);

  // UC01 luồng 3a: khách có lọc ngày, số khách, giá, điểm khởi hành thì bỏ tour không còn lịch nào thỏa.
  // Không lọc thì tour chưa có lịch vẫn hiện ("Chưa có lịch"), nằm cuối danh sách.
  const needDeparture = Object.keys(criteria).length > 0;
  const cards = tours
    .filter((tour) => !needDeparture || openByTour.has(String(tour._id)))
    .map((tour) => toTourCard(tour, openByTour.get(String(tour._id))))
    .sort(sort === "date" ? byFirstDate : byPrice(sort === "price-desc"));

  const pagination = paginate(cards.length, query.page, LIST_PAGE_SIZE);
  return {
    tours: cards.slice(pagination.skip, pagination.skip + pagination.limit),
    pagination,
    values: { ...values, category: category ? category.slug : "" },
    sort,
    category,
    // Breadcrumb: chỉ gồm danh mục đang hoạt động (danh mục cha đã ẩn thì link tới nó sẽ 404).
    path: category ? pathTo(categories, category._id).filter((item) => item.status === "active") : [],
    ...options
  };
};

// Nội dung một tour theo đường dẫn (CLS-04: getDetail(slug), UC02 bước 1), kèm đường dẫn danh mục cho
// breadcrumb. Lịch khởi hành lấy riêng bằng DepartureService.listOpen.
module.exports.getDetail = async (slug) => {
  const tour = await Tour.findOne({ ...ACTIVE_TOUR, slug: String(slug) }).populate("locations", "name");
  if (!tour) {
    // Luồng 1a: không tồn tại, ngừng bán hay đã xóa đều báo như nhau.
    throw new AppError("Không tìm thấy tour, có thể tour đã ngừng bán.", 404);
  }
  const path = pathTo(await loadCategories(), tour.categoryId).filter((item) => item.status === "active");
  return { tour, path };
};
