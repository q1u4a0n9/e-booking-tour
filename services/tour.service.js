// TourService (CLS-04): tour cho trang khách (UC01, UC02). Chỉ lấy tour đang hoạt động, chưa xóa;
// giá "từ", ngày đi, số chỗ còn lấy từ các lịch khởi hành còn nhận đặt (R04, R07).
// Phần quản trị tour nằm ở CatalogService (CLS-05).
const Tour = require("../models/tour.model");
const Category = require("../models/category.model");
const City = require("../models/city.model");
const departureService = require("./departure.service");
const { descendantIds } = require("../helpers/category.helper");
const { toTourCard, byFirstDate } = require("../helpers/tour-card.helper");
const { endOfMonthVN } = require("../helpers/date.helper");

// Cùng điều kiện với Tour.isActive(), viết thành bộ lọc Mongo.
const ACTIVE_TOUR = { status: "active", deleted: false };
// Trường cần cho thẻ tour; không lấy lịch trình, thông tin tour (HTML dài) cho đỡ nặng.
const CARD_FIELDS = "name slug avatar time destination categoryId locations position";

const HOME_SECTIONS = 4; // trang chủ: tối đa 4 danh mục gốc
const HOME_TOURS = 8;    // mỗi danh mục 8 tour
const HOME_DEALS = 3;    // ưu đãi giờ chót: 3 tour giảm nhiều nhất

// Danh mục chưa xóa, đủ trường để dựng cây và tìm con cháu.
const loadCategories = () => Category.find({ deleted: false }).select("name slug parentId position status").sort({ position: 1 }).lean();

// Trang chủ (HomeController.index, UC01): điểm khởi hành và điểm đến cho ô tìm kiếm, ưu đãi giờ chót,
// và mỗi danh mục gốc (Tour trong nước, Tour nước ngoài...) một khối tour gồm cả tour của danh mục con.
module.exports.home = async (now = new Date()) => {
  const [tours, categories] = await Promise.all([
    Tour.find(ACTIVE_TOUR).select(CARD_FIELDS).sort({ position: 1, createdAt: -1 }).lean(),
    loadCategories()
  ]);
  const [openByTour, cities] = await Promise.all([
    departureService.openByTours(tours.map((tour) => tour._id), now),
    City.find({ _id: { $in: tours.flatMap((tour) => tour.locations || []) } }).sort({ name: 1 }).lean()
  ]);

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
    cities,
    destinations: [...new Set(tours.map((tour) => tour.destination).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi")),
    sections,
    deals,
    dealMax: deals.length ? deals[0].saving : 0,
    dealEndsAt: endOfMonthVN(now)
  };
};
