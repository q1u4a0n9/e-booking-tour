// Unit test scripts/seed-tours.js: nạp tour mẫu (dữ liệu CSDL code mẫu) không tạo trùng, không đụng tour của
// người khác, không tạo tài khoản. Model giả; phần chạy thật hai lần với MongoDB ghi trong mô tả PR.
jest.mock("../../models/category.model", () => ({ findOne: jest.fn(), create: jest.fn() }));
jest.mock("../../models/tour.model", () => ({ findOne: jest.fn(), create: jest.fn(), find: jest.fn(), deleteMany: jest.fn() }));
jest.mock("../../models/departure.model", () => ({
  exists: jest.fn(), find: jest.fn(), insertMany: jest.fn(), deleteMany: jest.fn(), bookableFilter: jest.fn(() => ({}))
}));
jest.mock("../../models/city.model", () => ({ find: jest.fn(), bulkWrite: jest.fn() }));

const Category = require("../../models/category.model");
const Tour = require("../../models/tour.model");
const Departure = require("../../models/departure.model");
const City = require("../../models/city.model");
const { CATEGORIES, TOURS } = require("../../scripts/sample-tours.data");
const {
  OLD_SAMPLE_SLUGS, seedCityNames, seedCategories, seedTours, departureDocs, tourFields, removeOldSamples
} = require("../../scripts/seed-tours");
const { toInputDate } = require("../../helpers/date.helper");
const { chain } = require("../helpers/model-mocks");

const NOW = new Date("2026-12-12T03:00:00Z");
const categoryIds = new Map(CATEGORIES.map((category) => [category.name, `id-${category.name}`]));
const cityNames = [...new Set(TOURS.flatMap((sample) => sample.from))];
const cityIds = new Map(cityNames.map((name) => [name, `city-${name}`]));
const total = TOURS.reduce((sum, sample, index) => sum + departureDocs(sample, { _id: "t", locations: [] }, NOW, index).length, 0);

beforeEach(() => {
  jest.clearAllMocks();
  City.bulkWrite.mockResolvedValue({});
  City.find.mockResolvedValue(cityNames.map((name) => ({ _id: `city-${name}`, name })));
  Category.create.mockImplementation(async (fields) => ({ _id: `id-${fields.name}`, ...fields }));
  Tour.create.mockImplementation(async (fields) => ({ _id: `tour-${fields.code}`, ...fields }));
  Departure.exists.mockResolvedValue(null);
  Departure.find.mockImplementation(() => chain([]));
});

describe("Dữ liệu mẫu (từ CSDL code mẫu)", () => {
  test("TOURS_DanhMucAnhGiaLichTrinh_DuVaHopLe", () => {
    TOURS.forEach((sample) => {
      // Assert: danh mục có thật, ảnh là link https, giá người lớn > 0, giá bán thấp hơn giá gốc, có lịch trình
      expect(categoryIds.has(sample.category)).toBe(true);
      expect([sample.avatar, ...sample.images].filter(Boolean).every((url) => url.startsWith("https://"))).toBe(true);
      expect(sample.price.adult).toBeGreaterThan(0);
      ["Adult", "Children", "Baby"].forEach((type) => {
        const sale = sample.price[`new${type}`];
        expect(sale === null || sale < sample.price[type.toLowerCase()]).toBe(true);
      });
      expect(sample.schedules.length).toBeGreaterThan(0);
      expect(sample.from.length).toBeGreaterThan(0);
      expect(sample.code).toMatch(/^[A-Z0-9]{3,10}$/);
    });
    expect(new Set(TOURS.map((sample) => sample.code)).size).toBe(TOURS.length);
  });

  test("TOURS_SoTour_DuHaiTrangCoCaTrongNuocVaNuocNgoai", () => {
    // Assert: danh sách 6 tour một trang (UC01); có tour nước ngoài để thử hạn đặt 15 ngày (R07)
    expect(TOURS.length).toBeGreaterThan(6);
    expect(TOURS.some((sample) => !sample.domestic)).toBe(true);
  });

  test("CATEGORIES_ChaDungTruocCon", () => {
    CATEGORIES.forEach((category, index) => {
      // Assert
      if (category.parent) {
        expect(CATEGORIES.slice(0, index).some((item) => item.name === category.parent)).toBe(true);
      }
    });
  });
});

describe("departureDocs", () => {
  const demo = TOURS.find((item) => item.code === "TM006");
  const tour = { _id: "t1", locations: ["city-Hà Nội"] };

  test("departureDocs_TourThuong_SauLichMoBanSauHanDat", () => {
    // Arrange
    const sample = TOURS.find((item) => item.domestic && item.code !== "TM006");

    // Act
    const docs = departureDocs(sample, tour, NOW, 0);

    // Assert: 6 lịch, mỗi lịch còn nhận đặt, ngày về theo số ngày của tour, giá lấy từ CSDL mẫu
    expect(docs).toHaveLength(6);
    expect(docs.every((doc) => doc.status === "open" && doc.bookingDeadline > NOW && doc.stock === doc.seats)).toBe(true);
    expect(docs[0].priceAdult).toBe(sample.price.adult);
    expect(Math.round((docs[0].returnDate - docs[0].departureDate) / 86400000)).toBe(sample.days - 1);
  });

  test("departureDocs_TourNuocNgoai_LichDauSauHan15Ngay", () => {
    // Arrange
    const sample = TOURS.find((item) => !item.domestic);

    // Act
    const docs = departureDocs(sample, tour, NOW, 0);

    // Assert (R07)
    expect(docs[0].bookingDeadline > NOW).toBe(true);
  });

  test("departureDocs_TourDemo_CoHetChoChotDoanQuaHanItCho", () => {
    // Act
    const docs = departureDocs(demo, tour, NOW, 5);

    // Assert: đủ trường hợp để thử trang chi tiết (UC02 luồng 4a)
    expect(docs.some((doc) => doc.status === "full" && doc.stock === 0)).toBe(true);
    expect(docs.some((doc) => doc.status === "closed")).toBe(true);
    expect(docs.some((doc) => doc.status === "open" && doc.bookingDeadline < NOW)).toBe(true);
    expect(docs.some((doc) => doc.status === "open" && doc.stock > 0 && doc.stock <= 3)).toBe(true);
    expect(toInputDate(docs[0].departureDate)).toBe("2026-12-14");
  });
});

describe("seedCityNames, seedCategories, seedTours", () => {
  test("seedCityNames_ThanhPhoCuaTourMau_UpsertTheoTen", async () => {
    // Act
    const ids = await seedCityNames();

    // Assert
    expect(City.bulkWrite.mock.calls[0][0]).toHaveLength(cityNames.length);
    expect(ids.get("Hà Nội")).toBe("city-Hà Nội");
  });

  test("seedCategories_ChuaCo_TaoDuDanhMucConTroToiCha", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act
    const { added } = await seedCategories();

    // Assert
    expect(added).toBe(CATEGORIES.length);
    expect(Category.create).toHaveBeenCalledWith(expect.objectContaining({ slug: "tour-mien-bac", parentId: "id-Tour Trong nước" }));
  });

  test("seedCategories_DaCo_DungLaiKhongGhiDe", async () => {
    // Arrange
    Category.findOne.mockImplementation(async ({ slug }) => ({ _id: slug }));

    // Act
    const { added, ids } = await seedCategories();

    // Assert
    expect(added).toBe(0);
    expect(Category.create).not.toHaveBeenCalled();
    expect(ids.get("Tour Miền Bắc")).toBe("tour-mien-bac");
  });

  test("seedTours_LanDau_ThemTourVaLichAnhDaiDienRieng", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue(null);

    // Act
    const result = await seedTours(categoryIds, cityIds, NOW);

    // Assert: ảnh đại diện riêng, danh sách ảnh giữ nguyên như CSDL mẫu
    expect(result).toEqual({ tours: TOURS.length, departures: total, skipped: [] });
    const first = Tour.create.mock.calls[0][0];
    expect(first.avatar).toBe(TOURS[0].avatar);
    expect(first.images).toEqual(TOURS[0].images);
  });

  test("seedTours_ChayLai_TourConLichNhanDatKhongThemGi", async () => {
    // Arrange: tour mẫu đã có, còn lịch mở bán
    Tour.findOne.mockImplementation(async ({ code }) => {
      const index = TOURS.findIndex((sample) => sample.code === code);
      return { _id: code, ...tourFields(TOURS[index], index, categoryIds, cityIds) };
    });
    Departure.exists.mockResolvedValue({ _id: "con-lich" });

    // Act
    const result = await seedTours(categoryIds, cityIds, NOW);

    // Assert
    expect(result).toEqual({ tours: 0, departures: 0, skipped: [] });
    expect(Tour.create).not.toHaveBeenCalled();
    expect(Departure.insertMany).not.toHaveBeenCalled();
  });

  test("seedTours_MaDaDungChoTourKhac_BoQuaKhongThemLich", async () => {
    // Arrange: Quân tự tạo tour mã TM001 với tên khác
    Tour.findOne.mockImplementation(async ({ code }) => (code === "TM001" ? { _id: "x", code, slug: "tour-thu-tm001" } : null));

    // Act
    const result = await seedTours(categoryIds, cityIds, NOW);

    // Assert
    expect(result.skipped).toEqual(["TM001"]);
    expect(Departure.insertMany).not.toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ tourId: "x" })]));
  });
});

describe("removeOldSamples (--xoa-tour-mau-cu)", () => {
  test("removeOldSamples_ChiXoaTourMauCuTheoDuongDan", async () => {
    // Arrange
    Tour.find.mockReturnValue({ select: jest.fn().mockResolvedValue([{ _id: "cu1" }, { _id: "cu2" }]) });
    Departure.deleteMany.mockResolvedValue({ deletedCount: 7 });

    // Act
    const result = await removeOldSamples();

    // Assert: tìm theo đường dẫn (tên + mã) nên tour Quân tự tạo trùng mã không bị xóa
    expect(Tour.find).toHaveBeenCalledWith({ slug: { $in: OLD_SAMPLE_SLUGS } });
    expect(Departure.deleteMany).toHaveBeenCalledWith({ tourId: { $in: ["cu1", "cu2"] } });
    expect(Tour.deleteMany).toHaveBeenCalledWith({ _id: { $in: ["cu1", "cu2"] } });
    expect(result).toEqual({ tours: 2, departures: 7 });
  });
});
