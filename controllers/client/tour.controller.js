// TourController (CLS-04): danh sách tour theo danh mục, tìm kiếm (UC01), chi tiết tour (UC02).
const tourService = require("../../services/tour.service");
const AppError = require("../../helpers/app-error.helper");
const { queryString } = require("../../helpers/pagination.helper");
const { toInputDate } = require("../../helpers/date.helper");
const { PRICE_RANGES, MAX_GUESTS } = require("../../helpers/tour-filter.helper");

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
