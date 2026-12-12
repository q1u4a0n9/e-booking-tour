// Unit test TourService (CLS-04, UC01): dữ liệu trang chủ. Model và DepartureService giả.
jest.mock("../../models/tour.model", () => ({ find: jest.fn(), findOne: jest.fn(), distinct: jest.fn() }));
jest.mock("../../models/category.model", () => ({ find: jest.fn() }));
jest.mock("../../models/city.model", () => ({ find: jest.fn() }));
jest.mock("../../services/departure.service", () => ({ openByTours: jest.fn() }));

const Tour = require("../../models/tour.model");
const Category = require("../../models/category.model");
const City = require("../../models/city.model");
const departureService = require("../../services/departure.service");
const tourService = require("../../services/tour.service");
const { chain } = require("../helpers/model-mocks");

const NOW = new Date("2026-12-12T03:00:00Z");
const day = (text) => new Date(`${text}T00:00:00+07:00`);
const CATEGORIES = [
  { _id: "c1", name: "Tour trong nước", slug: "tour-trong-nuoc", parentId: null, position: 1, status: "active" },
  { _id: "c2", name: "Tour miền Bắc", slug: "tour-mien-bac", parentId: "c1", position: 2, status: "active" },
  { _id: "c5", name: "Tour nước ngoài", slug: "tour-nuoc-ngoai", parentId: null, position: 5, status: "active" },
  { _id: "c9", name: "Tour cũ", slug: "tour-cu", parentId: null, position: 9, status: "inactive" }
];
const tour = (id, categoryId, extra = {}) => ({ _id: id, name: `Tour ${id}`, slug: id, categoryId, locations: ["hn"], destination: "Sa Pa", time: "", avatar: "", ...extra });
const departure = (date, priceAdult, priceNewAdult = null) => ({ departureDate: day(date), priceAdult, priceNewAdult, stock: 5 });

beforeEach(() => {
  jest.clearAllMocks();
  Category.find.mockImplementation(() => chain(CATEGORIES));
  City.find.mockImplementation(() => chain([{ _id: "hn", name: "Hà Nội" }]));
  Tour.find.mockImplementation(() => chain([
    tour("sapa", "c2"), tour("halong", "c1", { destination: "Hạ Long" }), tour("phap", "c5", { destination: "Pháp" }), tour("chua-lich", "c2")
  ]));
  Tour.distinct.mockImplementation(async (field) => (field === "locations" ? ["hn"] : ["Sa Pa", "Hạ Long", "", "Pháp"]));
  departureService.openByTours.mockResolvedValue(new Map([
    ["sapa", [departure("2026-12-29", 3900000, 3500000)]],
    ["halong", [departure("2026-12-24", 3800000)]],
    ["phap", [departure("2027-01-11", 69900000, 64900000)]]
  ]));
});

describe("TourService.home", () => {
  test("home_ChiLayTourHoatDongChuaXoa", async () => {
    // Act
    await tourService.home(NOW);

    // Assert
    expect(Tour.find).toHaveBeenCalledWith({ status: "active", deleted: false });
    expect(departureService.openByTours).toHaveBeenCalledWith(["sapa", "halong", "phap", "chua-lich"], NOW);
  });

  test("home_MoiDanhMucGocMotKhoi_GomTourCuaDanhMucConXepTheoNgayDi", async () => {
    // Act
    const { sections } = await tourService.home(NOW);

    // Assert: danh mục gốc dừng hoạt động không có khối; tour chưa có lịch nằm cuối
    expect(sections.map((section) => section.name)).toEqual(["Tour trong nước", "Tour nước ngoài"]);
    expect(sections[0].tours.map((card) => card.slug)).toEqual(["halong", "sapa", "chua-lich"]);
  });

  test("home_UuDaiGioChot_TourGiamNhieuTienNhatDungDau", async () => {
    // Act
    const { deals, dealMax, dealEndsAt } = await tourService.home(NOW);

    // Assert: tour không giảm giá không vào ưu đãi
    expect(deals.map((card) => card.slug)).toEqual(["phap", "sapa"]);
    expect(dealMax).toBe(5000000);
    expect(dealEndsAt).toEqual(new Date("2026-12-31T23:59:59.999+07:00"));
  });

  test("home_OTimKiem_DiemDenKhongTrungXepTheoTen", async () => {
    // Act
    const { destinations, cities } = await tourService.home(NOW);

    // Assert
    expect(destinations).toEqual(["Hạ Long", "Pháp", "Sa Pa"]);
    expect(cities).toEqual([{ _id: "hn", name: "Hà Nội" }]);
  });

  test("home_ChuaCoTour_TraDanhSachRong", async () => {
    // Arrange
    Tour.find.mockImplementation(() => chain([]));
    Tour.distinct.mockResolvedValue([]);
    City.find.mockImplementation(() => chain([]));
    departureService.openByTours.mockResolvedValue(new Map());

    // Act
    const data = await tourService.home(NOW);

    // Assert
    expect(data).toMatchObject({ sections: [], deals: [], dealMax: 0, cities: [], destinations: [] });
  });
});

describe("TourService.search (UC01)", () => {
  const slugs = (result) => result.tours.map((card) => card.slug);

  test("search_KhongLoc_HienCaTourChuaCoLichNamCuoi", async () => {
    // Act
    const result = await tourService.search({}, NOW);

    // Assert
    expect(slugs(result)).toEqual(["halong", "sapa", "phap", "chua-lich"]);
    expect(result.pagination.total).toBe(4);
  });

  test("search_DanhMucCha_LocCaDanhMucConVaCoDuongDan", async () => {
    // Act
    const result = await tourService.search({ category: "tour-trong-nuoc" }, NOW);

    // Assert
    expect(Tour.find).toHaveBeenCalledWith({ status: "active", deleted: false, categoryId: { $in: ["c1", "c2"] } });
    expect(result.path.map((item) => item.slug)).toEqual(["tour-trong-nuoc"]);
  });

  test("search_DanhMucDungHoatDong_CategoryNull", async () => {
    // Act
    const result = await tourService.search({ category: "tour-cu" }, NOW);

    // Assert
    expect(result.category).toBeNull();
    expect(result.values.category).toBe("");
  });

  test("search_LocSoKhach_LoaiTourKhongConLichThoa", async () => {
    // Act (luồng 3a)
    const result = await tourService.search({ guests: "4" }, NOW);

    // Assert
    expect(departureService.openByTours).toHaveBeenCalledWith(expect.any(Array), NOW, { guests: 4 });
    expect(slugs(result)).not.toContain("chua-lich");
  });

  test.each([["price-asc", ["sapa", "halong", "phap", "chua-lich"]], ["price-desc", ["phap", "halong", "sapa", "chua-lich"]]])(
    "search_SapXep %s_TourChuaCoGiaLuonCuoi", async (sort, expected) => {
      // Act + Assert
      expect(slugs(await tourService.search({ sort }, NOW))).toEqual(expected);
    }
  );

  test("search_HonSauTour_CatTrangSauTour", async () => {
    // Arrange
    Tour.find.mockImplementation(() => chain(Array.from({ length: 8 }, (item, index) => tour(`t${index}`, "c1"))));

    // Act
    const result = await tourService.search({ page: "2" }, NOW);

    // Assert
    expect(result.tours).toHaveLength(2);
    expect(result.pagination).toMatchObject({ page: 2, totalPage: 2, total: 8 });
  });
});

describe("TourService.getDetail (UC02)", () => {
  test("getDetail_TourHoatDong_TraTourVaDuongDanDanhMuc", async () => {
    // Arrange
    Tour.findOne.mockReturnValue(chain({ _id: "sapa", name: "Sa Pa", categoryId: "c2" }));

    // Act
    const { tour: found, path } = await tourService.getDetail("sa-pa-sp001");

    // Assert: chỉ tìm tour đang hoạt động, chưa xóa
    expect(Tour.findOne).toHaveBeenCalledWith({ status: "active", deleted: false, slug: "sa-pa-sp001" });
    expect(found.name).toBe("Sa Pa");
    expect(path.map((item) => item.slug)).toEqual(["tour-trong-nuoc", "tour-mien-bac"]);
  });

  test("getDetail_KhongCoHoacNgungBan_Bao404", async () => {
    // Arrange (luồng 1a)
    Tour.findOne.mockReturnValue(chain(null));

    // Act + Assert
    await expect(tourService.getDetail("khong-co")).rejects.toMatchObject({ status: 404 });
  });
});
