// Unit test thùng rác danh mục (CatalogService) và lịch khởi hành (DepartureService), đề xuất số 17. Model giả.
jest.mock("../../models/category.model", () => ({
  find: jest.fn(), findOne: jest.fn(), countDocuments: jest.fn(), updateMany: jest.fn(), deleteOne: jest.fn()
}));
jest.mock("../../models/tour.model", () => ({ find: jest.fn(), aggregate: jest.fn(), countDocuments: jest.fn() }));
jest.mock("../../models/departure.model", () => ({
  find: jest.fn(), findOne: jest.fn(), countDocuments: jest.fn(), findOneAndDelete: jest.fn()
}));
jest.mock("../../models/order.model", () => ({ exists: jest.fn() }));
jest.mock("../../models/city.model", () => ({}));
jest.mock("../../models/account-admin.model", () => ({}));

const Category = require("../../models/category.model");
const Tour = require("../../models/tour.model");
const Departure = require("../../models/departure.model");
const Order = require("../../models/order.model");
const catalogService = require("../../services/catalog.service");
const departureService = require("../../services/departure.service");
const { parseDateVN } = require("../../helpers/date.helper");
const { chain, doc } = require("../helpers/model-mocks");

const actor = { _id: "acc-dieuhanh" };
const duplicate = Object.assign(new Error("E11000"), { code: 11000 });

beforeEach(() => jest.resetAllMocks());

describe("Thùng rác danh mục", () => {
  const trashed = (extra = {}) => doc({ _id: "c1", name: "Sa Pa", slug: "sa-pa", parentId: "cha", deleted: true, ...extra });

  test("listCategoryTrash_TuKhoa_ChiMucDaXoaKemSoTourConDung", async () => {
    // Arrange
    Category.countDocuments.mockResolvedValue(1);
    Category.find.mockImplementation(() => chain([trashed()]));
    Tour.aggregate.mockResolvedValue([{ _id: "c1", count: 3 }]);

    // Act
    const { rows } = await catalogService.listCategoryTrash({ keyword: "sa (" });

    // Assert: số tour tính cả tour trong thùng rác (không lọc deleted)
    const filter = Category.countDocuments.mock.calls[0][0];
    expect(filter.deleted).toBe(true);
    expect(filter.name.source).toBe("sa \\(");
    expect(Tour.aggregate.mock.calls[0][0][0].$match).toEqual({ categoryId: { $in: ["c1"] } });
    expect(rows[0].tourCount).toBe(3);
  });

  test("restoreCategory_ChaConHoatDong_KhoiPhucDungChoCu", async () => {
    // Arrange: tìm trong thùng rác, không trùng đường dẫn, cha chưa xóa
    const category = trashed();
    Category.findOne.mockResolvedValueOnce(category).mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: "cha", deleted: false });

    // Act
    await catalogService.restoreCategory("c1", actor);

    // Assert
    expect(Category.findOne.mock.calls[0][0]).toEqual({ _id: "c1", deleted: true });
    expect(category.restore).toHaveBeenCalled();
    expect(category.parentId).toBe("cha");
    expect(category.updatedBy).toBe("acc-dieuhanh");
  });

  test("restoreCategory_ChaCungTrongThungRac_Bao409NeuTenCha", async () => {
    // Arrange
    const category = trashed();
    Category.findOne.mockResolvedValueOnce(category).mockResolvedValueOnce(null).mockResolvedValueOnce({ name: "Miền Bắc", deleted: true });

    // Act
    const error = await catalogService.restoreCategory("c1", actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain('Danh mục cha "Miền Bắc" cũng đang trong thùng rác');
    expect(category.restore).not.toHaveBeenCalled();
  });

  test("restoreCategory_ChaDaXoaVinhVien_ThanhDanhMucGoc", async () => {
    // Arrange
    const category = trashed();
    Category.findOne.mockResolvedValueOnce(category).mockResolvedValueOnce(null).mockResolvedValueOnce(null);

    // Act
    await catalogService.restoreCategory("c1", actor);

    // Assert
    expect(category.parentId).toBeNull();
    expect(category.restore).toHaveBeenCalled();
  });

  test.each([["KiemTruoc", false], ["HaiNguoiCungLuc", true]])("restoreCategory_TenDaCoDanhMucKhacDung_%s_Bao409", async (name, race) => {
    // Arrange: thấy trùng khi kiểm trước, hoặc index unique chặn lúc lưu
    const category = trashed({ parentId: null });
    category.restore.mockRejectedValue(duplicate);
    Category.findOne.mockResolvedValueOnce(category).mockResolvedValueOnce(race ? null : { _id: "khac" });

    // Act
    const error = await catalogService.restoreCategory("c1", actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain('trùng tên "Sa Pa"');
  });

  test("destroyCategory_ConTour_Bao409KhongXoa", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(trashed());
    Tour.countDocuments.mockResolvedValue(2);

    // Act
    const error = await catalogService.destroyCategory("c1").catch((e) => e);

    // Assert: đếm mọi tour, kể cả tour trong thùng rác
    expect(Tour.countDocuments).toHaveBeenCalledWith({ categoryId: "c1" });
    expect(error.status).toBe(409);
    expect(error.message).toContain("còn 2 tour");
    expect(Category.deleteOne).not.toHaveBeenCalled();
  });

  test("destroyCategory_KhongConTour_GoLienKetConRoiXoa", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(trashed());
    Tour.countDocuments.mockResolvedValue(0);

    // Act
    await catalogService.destroyCategory("c1");

    // Assert
    expect(Category.updateMany).toHaveBeenCalledWith({ parentId: "c1" }, { parentId: null });
    expect(Category.deleteOne).toHaveBeenCalledWith({ _id: "c1", deleted: true });
  });

  test("destroy_LichDaCoDon_Bao409KhongXoa", async () => {
    // Arrange: đề xuất #17 – xóa vĩnh viễn lịch kiểm thêm Order (mọi trạng thái)
    Order.exists.mockResolvedValue({ _id: "o1" });
    Departure.findOne.mockReturnValue(chain({ code: "HG001-201226" }));

    // Act
    const error = await departureService.destroy("d1").catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain("không xóa vĩnh viễn được");
    expect(Departure.findOneAndDelete).not.toHaveBeenCalled();
  });

  test("restoreVaDestroy_KhongCoTrongThungRac_Bao404", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(catalogService.restoreCategory("c1", actor)).rejects.toMatchObject({ status: 404 });
    await expect(catalogService.destroyCategory("c1")).rejects.toMatchObject({ status: 404 });
  });
});

describe("Thùng rác lịch khởi hành", () => {
  const trashed = (extra = {}) => doc({ _id: "d1", code: "HG001-201226", departureDate: parseDateVN("2026-12-20"), tourId: { deleted: false }, deleted: true, ...extra });

  test("listTrash_TuKhoa_TimMaLichVaTour", async () => {
    // Arrange
    Tour.find.mockImplementation(() => chain([{ _id: "t1" }]));
    Departure.countDocuments.mockResolvedValue(1);
    Departure.find.mockImplementation(() => chain([trashed()]));

    // Act
    const { departures, pagination } = await departureService.listTrash({ keyword: "hg" });

    // Assert
    const filter = Departure.countDocuments.mock.calls[0][0];
    expect(filter.deleted).toBe(true);
    expect(filter.$or[1]).toEqual({ tourId: { $in: ["t1"] } });
    expect(departures).toHaveLength(1);
    expect(pagination.total).toBe(1);
  });

  test("restore_TourConHoatDong_KhoiPhucGhiNguoiSua", async () => {
    // Arrange
    const departure = trashed();
    Departure.findOne.mockReturnValue(chain(departure));

    // Act
    await departureService.restore("d1", actor);

    // Assert
    expect(Departure.findOne).toHaveBeenCalledWith({ _id: "d1", deleted: true });
    expect(departure.restore).toHaveBeenCalled();
    expect(departure.updatedBy).toBe("acc-dieuhanh");
  });

  test("restore_TourTrongThungRac_Bao409", async () => {
    // Arrange
    const departure = trashed({ tourId: { deleted: true } });
    Departure.findOne.mockReturnValue(chain(departure));

    // Act
    const error = await departureService.restore("d1", actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain("hãy khôi phục tour trước");
    expect(departure.restore).not.toHaveBeenCalled();
  });

  test("restore_NgayDoDaCoLichKhac_IndexChanBao409NeuNgay", async () => {
    // Arrange
    const departure = trashed();
    departure.restore.mockRejectedValue(duplicate);
    Departure.findOne.mockReturnValue(chain(departure));

    // Act
    const error = await departureService.restore("d1", actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain("đã có lịch khác đi ngày 20/12/2026");
  });

  test("destroy_LichTrongThungRacChuaAiDat_XoaBangMotLenh", async () => {
    // Arrange
    Departure.findOneAndDelete.mockResolvedValue(trashed());

    // Act
    const departure = await departureService.destroy("d1");

    // Assert
    expect(Departure.findOneAndDelete).toHaveBeenCalledWith({ _id: "d1", deleted: true, $expr: { $eq: ["$stock", "$seats"] } });
    expect(departure.code).toBe("HG001-201226");
  });

  test("restoreVaDestroy_KhongCoTrongThungRac_Bao404", async () => {
    // Arrange
    Departure.findOne.mockReturnValue(chain(null));
    Departure.findOneAndDelete.mockResolvedValue(null);

    // Act + Assert
    await expect(departureService.restore("d1", actor)).rejects.toMatchObject({ status: 404 });
    await expect(departureService.destroy("d1")).rejects.toMatchObject({ status: 404 });
  });
});
