// Unit test thùng rác tour (UC15 bước 7, R08): listTrash, restore, destroy (Tour.hasOrders là model giả).
jest.mock("../../models/tour.model", () => ({ find: jest.fn(), findOne: jest.fn(), countDocuments: jest.fn(), deleteOne: jest.fn() }));
jest.mock("../../models/departure.model", () => ({ deleteMany: jest.fn() }));
jest.mock("../../models/category.model", () => ({}));
jest.mock("../../models/city.model", () => ({}));
jest.mock("../../models/account-admin.model", () => ({}));

const Tour = require("../../models/tour.model");
const Departure = require("../../models/departure.model");
const catalogService = require("../../services/catalog.service");
const { chain, doc } = require("../helpers/model-mocks");

const actor = { _id: "acc-dieuhanh" };
const trashed = (extra = {}) => ({
  ...doc({ _id: "t1", code: "HG001", deleted: true, status: "active", ...extra }),
  hasOrders: jest.fn().mockResolvedValue(false)
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe("CatalogService.listTrash", () => {
  test("listTrash_TuKhoa_ChiTourDaXoaTimTenHoacMaMoiXoaTruoc", async () => {
    // Arrange
    Tour.countDocuments.mockResolvedValue(1);
    Tour.find.mockImplementation(() => chain([{ code: "HG001" }]));

    // Act
    const { tours } = await catalogService.listTrash({ keyword: "hg" });

    // Assert
    const filter = Tour.countDocuments.mock.calls[0][0];
    expect(filter.deleted).toBe(true);
    expect(filter.$or.map((c) => Object.keys(c)[0])).toEqual(["name", "code"]);
    expect(Tour.find.mock.results[0].value.sort).toHaveBeenCalledWith({ deletedAt: -1 });
    expect(tours).toHaveLength(1);
  });
});

describe("CatalogService.restore", () => {
  test("restore_TourTrongThungRac_KhoiPhucGhiNguoiSua", async () => {
    // Arrange
    const tour = trashed();
    Tour.findOne.mockResolvedValue(tour);

    // Act
    await catalogService.restore("t1", actor);

    // Assert
    expect(Tour.findOne).toHaveBeenCalledWith({ _id: "t1", deleted: true });
    expect(tour.restore).toHaveBeenCalled();
    expect(tour.updatedBy).toBe("acc-dieuhanh");
    expect(tour.status).toBe("active");
  });

  test("restore_ChonDungHoatDong_KhoiPhucVaChuyenInactive", async () => {
    // Arrange
    const tour = trashed();
    Tour.findOne.mockResolvedValue(tour);

    // Act
    await catalogService.restore("t1", actor, "inactive");

    // Assert: gợi ý của R08 cho tour đã có đơn
    expect(tour.status).toBe("inactive");
  });

  test("restore_KhongCoTrongThungRac_Bao404", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(catalogService.restore("t1", actor)).rejects.toMatchObject({ status: 404 });
  });
});

describe("CatalogService.destroy", () => {
  test("destroy_TourDaCoDon_Bao409VaKhongXoaGi", async () => {
    // Arrange
    const tour = trashed();
    tour.hasOrders.mockResolvedValue(true);
    Tour.findOne.mockResolvedValue(tour);

    // Act
    const error = await catalogService.destroy("t1").catch((e) => e);

    // Assert: R08, UC15 luồng 7a
    expect(error.status).toBe(409);
    expect(error.message).toContain("R08");
    expect(error.message).toContain("Dừng hoạt động");
    expect(Departure.deleteMany).not.toHaveBeenCalled();
    expect(Tour.deleteOne).not.toHaveBeenCalled();
  });

  test("destroy_TourChuaCoDon_XoaLichRoiXoaTour", async () => {
    // Arrange
    const tour = trashed();
    Tour.findOne.mockResolvedValue(tour);

    // Act
    await catalogService.destroy("t1");

    // Assert
    expect(Departure.deleteMany).toHaveBeenCalledWith({ tourId: "t1" });
    expect(Tour.deleteOne).toHaveBeenCalledWith({ _id: "t1" });
    expect(Departure.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(Tour.deleteOne.mock.invocationCallOrder[0]);
  });

  test("destroy_TourChuaVaoThungRac_Bao404", async () => {
    // Arrange: chỉ tìm tour có deleted: true
    Tour.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(catalogService.destroy("t1")).rejects.toMatchObject({ status: 404 });
    expect(Tour.findOne).toHaveBeenCalledWith({ _id: "t1", deleted: true });
  });
});
