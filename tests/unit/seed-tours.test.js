// Unit test scripts/seed-tours.js: nạp tour mẫu không tạo trùng, không đụng tour của người khác,
// không tạo tài khoản. Model giả; phần chạy thật hai lần với MongoDB ghi trong mô tả PR.
jest.mock("../../models/category.model", () => ({ findOne: jest.fn(), create: jest.fn() }));
jest.mock("../../models/tour.model", () => ({ findOne: jest.fn(), create: jest.fn() }));
jest.mock("../../models/departure.model", () => ({ exists: jest.fn(), find: jest.fn(), insertMany: jest.fn(), bookableFilter: jest.fn(() => ({})) }));
jest.mock("../../models/city.model", () => ({ find: jest.fn(), bulkWrite: jest.fn() }));

const fs = require("fs");
const path = require("path");
const Category = require("../../models/category.model");
const Tour = require("../../models/tour.model");
const Departure = require("../../models/departure.model");
const City = require("../../models/city.model");
const { CITIES } = require("../../scripts/seed");
const { CATEGORIES, TOURS } = require("../../scripts/sample-tours.data");
const { seedCategories, seedTours, departureDocs, tourFields } = require("../../scripts/seed-tours");
const { toInputDate } = require("../../helpers/date.helper");
const { chain } = require("../helpers/model-mocks");

const NOW = new Date("2026-12-12T03:00:00Z");
const categoryIds = new Map(CATEGORIES.map(([name]) => [name, `id-${name}`]));
const cityIds = new Map(CITIES.map((name) => [name, `city-${name}`]));
const total = TOURS.reduce((sum, sample) => sum + sample.departures.length, 0);

beforeEach(() => {
  jest.clearAllMocks();
  City.find.mockResolvedValue(CITIES.map((name) => ({ _id: `city-${name}`, name })));
  Category.create.mockImplementation(async (fields) => ({ _id: `id-${fields.name}`, ...fields }));
  Tour.create.mockImplementation(async (fields) => ({ _id: `tour-${fields.code}`, ...fields }));
  Departure.exists.mockResolvedValue(null);
  Departure.find.mockImplementation(() => chain([]));
});

describe("Dữ liệu mẫu", () => {
  test("TOURS_DanhMucDiemKhoiHanhAnh_DeuCoThat", () => {
    const images = fs.readdirSync(path.join(__dirname, "../../public/assets/images"));
    TOURS.forEach((sample) => {
      // Assert
      expect(categoryIds.has(sample.category)).toBe(true);
      expect(sample.from.every((name) => CITIES.includes(name))).toBe(true);
      expect(sample.images.every((file) => images.includes(file))).toBe(true);
      expect(sample.departures.every(([, stock]) => stock <= sample.seats)).toBe(true);
    });
    expect(new Set(TOURS.map((sample) => sample.code)).size).toBe(TOURS.length);
  });

  test("TOURS_SoTour_DuHaiTrangDeThuPhanTrang", () => {
    // Assert: danh sách 6 tour một trang (UC01)
    expect(TOURS.length).toBeGreaterThan(6);
  });
});

describe("departureDocs", () => {
  const sample = TOURS.find((item) => item.code === "SP001");
  const tour = { _id: "t1", locations: ["city-Hà Nội"] };

  test("departureDocs_NgayDiTinhTuHomNay_MaLichVaHanDatDungQuyTac", () => {
    // Act
    const docs = departureDocs(sample, tour, NOW);
    const doc = docs.find((item) => item.code === "SP001-221226");

    // Assert: 10 ngày nữa; hạn đặt trước ngày đi 3 ngày (trong nước, R07); tour 4 ngày
    expect(toInputDate(doc.departureDate)).toBe("2026-12-22");
    expect(toInputDate(doc.returnDate)).toBe("2026-12-25");
    expect(toInputDate(doc.bookingDeadline)).toBe("2026-12-19");
    expect(docs.every((item) => item.departureDate > NOW)).toBe(true);
  });

  test("departureDocs_CacTrangThai_CoHetChoChotDoanQuaHan", () => {
    // Act
    const docs = departureDocs(sample, tour, NOW);

    // Assert: đủ trường hợp để thử trang chi tiết (UC02 luồng 4a)
    expect(docs.some((doc) => doc.status === "full" && doc.stock === 0)).toBe(true);
    expect(docs.some((doc) => doc.status === "closed")).toBe(true);
    expect(docs.some((doc) => doc.status === "open" && doc.bookingDeadline < NOW)).toBe(true);
  });
});

describe("seedCategories, seedTours", () => {
  test("seedCategories_ChuaCo_TaoDu8DanhMucConTroToiCha", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act
    const { added } = await seedCategories();

    // Assert
    expect(added).toBe(CATEGORIES.length);
    expect(Category.create).toHaveBeenCalledWith(expect.objectContaining({ slug: "tour-mien-bac", parentId: "id-Tour trong nước" }));
  });

  test("seedCategories_DaCo_DungLaiKhongGhiDe", async () => {
    // Arrange
    Category.findOne.mockImplementation(async ({ slug }) => ({ _id: slug }));

    // Act
    const { added, ids } = await seedCategories();

    // Assert
    expect(added).toBe(0);
    expect(Category.create).not.toHaveBeenCalled();
    expect(ids.get("Tour miền Bắc")).toBe("tour-mien-bac");
  });

  test("seedTours_LanDau_ThemTourVaLich", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue(null);

    // Act
    const result = await seedTours(categoryIds, NOW);

    // Assert
    expect(result).toEqual({ tours: TOURS.length, departures: total, skipped: [] });
  });

  test("seedTours_ChayLai_TourConLichNhanDatKhongThemGi", async () => {
    // Arrange: tour mẫu đã có, còn lịch mở bán
    Tour.findOne.mockImplementation(async ({ code }) => {
      const index = TOURS.findIndex((sample) => sample.code === code);
      return { _id: code, ...tourFields(TOURS[index], index, categoryIds, cityIds) };
    });
    Departure.exists.mockResolvedValue({ _id: "con-lich" });

    // Act
    const result = await seedTours(categoryIds, NOW);

    // Assert
    expect(result).toEqual({ tours: 0, departures: 0, skipped: [] });
    expect(Tour.create).not.toHaveBeenCalled();
    expect(Departure.insertMany).not.toHaveBeenCalled();
  });

  test("seedTours_MaDaDungChoTourKhac_BoQuaKhongThemLich", async () => {
    // Arrange: Quân tự tạo tour mã SP001 với tên khác
    Tour.findOne.mockImplementation(async ({ code }) => (code === "SP001" ? { _id: "x", code, slug: "tour-thu-sp001" } : null));

    // Act
    const result = await seedTours(categoryIds, NOW);

    // Assert
    expect(result.skipped).toEqual(["SP001"]);
    expect(Departure.insertMany).not.toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ tourId: "x" })]));
  });
});
