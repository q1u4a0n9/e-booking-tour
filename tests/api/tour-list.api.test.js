// Test API danh sách tour (UC01): GET /category/:slug, GET /search. TourService giả.
jest.mock("../../services/tour.service", () => ({ home: jest.fn(), search: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const tourService = require("../../services/tour.service");

const CARD = { name: "Sa Pa", slug: "sa-pa-sp001", avatar: "", time: "", price: 3500000, oldPrice: null, discount: 0, stock: 5, dates: [], moreDates: 0 };
const CATEGORY = { _id: "c2", name: "Tour miền Bắc", slug: "tour-mien-bac", avatar: "/assets/images/banner-13.jpg" };
const breadcrumbImage = (html) => /<div class="box-breadcrumb"><div class="inner-image"><img alt="" src="([^"]+)"/.exec(html)[1];
const result = (extra = {}) => ({
  tours: [CARD], pagination: { page: 1, totalPage: 2, total: 8 }, sort: "date", category: null, path: [], cities: [], destinations: ["Sa Pa"],
  values: { category: "", from: "", to: "", date: "", guests: "", price: "", sort: "" }, ...extra
});

beforeEach(() => jest.clearAllMocks());

describe("GET /category/:slug", () => {
  test("GET_DanhMucCoThat_HienTourBreadcrumbVaPhanTrang", async () => {
    // Arrange
    tourService.search.mockResolvedValue(result({
      category: CATEGORY, path: [{ name: "Tour trong nước", slug: "tour-trong-nuoc" }, CATEGORY],
      values: { ...result().values, category: "tour-mien-bac", guests: "2" }
    }));

    // Act
    const res = await request(app).get("/category/tour-mien-bac?guests=2");

    // Assert
    expect(res.status).toBe(200);
    expect(tourService.search).toHaveBeenCalledWith({ guests: "2", category: "tour-mien-bac" });
    expect(res.text).toContain('href="/category/tour-trong-nuoc"');
    expect(res.text).toContain('href="/tour/detail/sa-pa-sp001"');
    expect(res.text).toContain('href="?guests=2&amp;page=2"'); // phân trang giữ bộ lọc
    expect(breadcrumbImage(res.text)).toBe("/assets/images/banner-13.jpg"); // ảnh đại diện danh mục, như code mẫu
  });

  test("GET_DanhMucKhongCo_Tra404", async () => {
    // Arrange
    tourService.search.mockResolvedValue(result());

    // Act
    const res = await request(app).get("/category/khong-co");

    // Assert
    expect(res.status).toBe(404);
    expect(res.text).toContain("Không tìm thấy danh mục tour");
    expect(res.text).toContain('href="/search"');
  });
});

describe("GET /search", () => {
  test("GET_KhongCoTourKhop_BaoVaCoNutXoaBoLoc", async () => {
    // Arrange (UC01 luồng 2a); từ khách gõ phải được escape
    const values = { ...result().values, to: "<script>x</script>" };
    tourService.search.mockResolvedValue(result({ tours: [], pagination: { page: 1, totalPage: 1, total: 0 }, values }));

    // Act
    const res = await request(app).get("/search?to=x");

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("Không tìm thấy tour phù hợp");
    expect(res.text).toContain(">Xóa bộ lọc</a>");
    expect(res.text).not.toContain("<script>x</script>");
    expect(breadcrumbImage(res.text)).toBe("/assets/images/banner-7.jpg"); // tìm kiếm không theo danh mục: ảnh mặc định
  });
});
