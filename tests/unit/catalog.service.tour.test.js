// Unit test CatalogService phần tour (UC15). Model và UploadService giả.
jest.mock("../../models/tour.model", () => ({
  find: jest.fn(), findOne: jest.fn(), create: jest.fn(), countDocuments: jest.fn(),
  updateMany: jest.fn(), distinct: jest.fn(), aggregate: jest.fn()
}));
jest.mock("../../models/category.model", () => ({ find: jest.fn(), findOne: jest.fn() }));
jest.mock("../../models/city.model", () => ({ find: jest.fn(), countDocuments: jest.fn() }));
jest.mock("../../models/account-admin.model", () => ({ find: jest.fn() }));
jest.mock("../../services/upload.service", () => ({ resolveImage: jest.fn(), resolveImages: jest.fn() }));

const Tour = require("../../models/tour.model");
const Category = require("../../models/category.model");
const City = require("../../models/city.model");
const uploadService = require("../../services/upload.service");
const catalogService = require("../../services/catalog.service");
const { chain, doc } = require("../helpers/model-mocks");

const actor = { _id: "acc-dieuhanh" };
const CAT = "64b7f0a1c2d3e4f5a6b7c801";
const CITY = "64b7f0a1c2d3e4f5a6b7c901";
const data = () => ({
  code: "HG001", name: "Hà Giang – Đồng Văn 3N2Đ", categoryId: CAT, position: 1, status: "active",
  locations: [CITY], destination: "Hà Giang", time: "3 ngày 2 đêm", vehicle: "Xe giường nằm", domestic: true,
  information: "<p>Hay</p><script>x()</script>",
  schedules: [{ title: "Hà Nội – Hà Giang", description: "<p onclick='x'>Đi</p>" }, { title: "Đồng Văn", description: "" }],
  avatar: "", images: ["new"]
});
const files = { avatar: [{ originalname: "a.jpg" }], images: [{ originalname: "1.jpg" }] };

beforeEach(() => {
  jest.clearAllMocks();
  Tour.findOne.mockResolvedValue(null);
  Category.findOne.mockResolvedValue({ _id: CAT });
  City.countDocuments.mockResolvedValue(1);
  Tour.create.mockImplementation(async (fields) => fields);
  uploadService.resolveImages.mockResolvedValue(["https://res.cloudinary.com/demo/1.jpg"]);
  uploadService.resolveImage.mockResolvedValue("https://res.cloudinary.com/demo/a.jpg");
});

describe("CatalogService.saveTour – tạo mới", () => {
  test("saveTour_DuLieuDung_TaoTourKhongGiaVaLamSachHtml", async () => {
    // Act
    const tour = await catalogService.saveTour(data(), actor, null, files);

    // Assert
    expect(Tour.findOne).toHaveBeenCalledWith({ code: "HG001" });
    expect(tour).toMatchObject({
      code: "HG001",
      slug: "ha-giang-dong-van-3n2d-hg001",
      avatar: "https://res.cloudinary.com/demo/a.jpg",
      images: ["https://res.cloudinary.com/demo/1.jpg"],
      information: "<p>Hay</p>",
      createdBy: "acc-dieuhanh",
      updatedBy: "acc-dieuhanh"
    });
    // Ngày lịch trình đánh số lại theo thứ tự, nội dung đã làm sạch
    expect(tour.schedules).toEqual([
      { day: 1, title: "Hà Nội – Hà Giang", description: "<p>Đi</p>" },
      { day: 2, title: "Đồng Văn", description: "" }
    ]);
    expect(tour).not.toHaveProperty("priceAdult");
    expect(uploadService.resolveImages).toHaveBeenCalledWith(files.images, ["new"], [], "tours");
  });

  test("saveTour_TrungMaTour_Bao409KhongTaiAnh", async () => {
    // Arrange
    Tour.findOne.mockResolvedValue({ code: "HG001" });

    // Act
    const error = await catalogService.saveTour(data(), actor, null, files).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toBe("Mã tour đã tồn tại!");
    expect(uploadService.resolveImages).not.toHaveBeenCalled();
    expect(uploadService.resolveImage).not.toHaveBeenCalled();
  });

  test("saveTour_DanhMucDaXoaHoacKhongCo_Bao400", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act
    const error = await catalogService.saveTour(data(), actor).catch((e) => e);

    // Assert
    expect(Category.findOne).toHaveBeenCalledWith({ _id: CAT, deleted: false });
    expect(error.message).toBe("Danh mục không tồn tại!");
  });

  test("saveTour_DiemKhoiHanhKhongCo_Bao400", async () => {
    // Arrange
    City.countDocuments.mockResolvedValue(0);

    // Act
    const error = await catalogService.saveTour(data(), actor).catch((e) => e);

    // Assert
    expect(error.message).toBe("Điểm khởi hành không tồn tại!");
  });

  test("saveTour_KhongChonAnhDaiDien_LayAnhDauAlbum", async () => {
    // Arrange
    uploadService.resolveImage.mockResolvedValue("");

    // Act
    const tour = await catalogService.saveTour(data(), actor, null, { images: files.images });

    // Assert
    expect(tour.avatar).toBe("https://res.cloudinary.com/demo/1.jpg");
  });

  test("saveTour_HaiNguoiTaoCungMa_LoiUniqueBao409", async () => {
    // Arrange
    Tour.create.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000 }));

    // Act + Assert
    await expect(catalogService.saveTour(data(), actor)).rejects.toMatchObject({ status: 409 });
  });
});

describe("CatalogService.saveTour – sửa", () => {
  test("saveTour_Sua_GiuMaCuGiuAnhCuGhiNguoiSua", async () => {
    // Arrange
    const current = doc({
      _id: "t1", code: "HG001", avatar: "https://res.cloudinary.com/demo/cu.jpg",
      images: ["https://res.cloudinary.com/demo/x.jpg"], createdBy: "nguoi-tao"
    });
    Tour.findOne.mockResolvedValue(current);
    uploadService.resolveImages.mockResolvedValue(current.images);
    uploadService.resolveImage.mockResolvedValue(current.avatar);

    // Act
    const saved = await catalogService.saveTour({ ...data(), code: "KHAC99", name: "Hà Giang mới" }, actor, "t1", {});

    // Assert
    expect(Tour.findOne).toHaveBeenCalledWith({ _id: "t1", deleted: false });
    expect(saved.slug).toBe("ha-giang-moi-hg001"); // mã cũ, không nhận mã gửi lên
    expect(saved.updatedBy).toBe("acc-dieuhanh");
    expect(saved.createdBy).toBe("nguoi-tao");
    expect(uploadService.resolveImages).toHaveBeenCalledWith([], ["new"], current.images, "tours");
    expect(current.save).toHaveBeenCalled();
  });

  test("saveTour_TourKhongCoHoacDaVaoThungRac_Bao404", async () => {
    // Act + Assert
    await expect(catalogService.saveTour(data(), actor, "t1")).rejects.toMatchObject({ status: 404 });
  });
});

describe("CatalogService.listTours", () => {
  beforeEach(() => {
    Tour.countDocuments.mockResolvedValue(12);
    Tour.find.mockImplementation(() => chain([{ code: "HG001" }]));
  });

  test("listTours_LocDanhMuc_GomCaDanhMucConVaTimTheoTenHoacMa", async () => {
    // Arrange: danh mục CAT có con c2
    Category.find.mockImplementation(() => chain([{ _id: CAT, parentId: null }, { _id: "c2", parentId: CAT }, { _id: "c3", parentId: null }]));

    // Act
    const { pagination } = await catalogService.listTours({ categoryId: CAT, keyword: "hg0", page: "2" });

    // Assert
    const filter = Tour.countDocuments.mock.calls[0][0];
    expect(filter.categoryId.$in.sort()).toEqual([CAT, "c2"].sort());
    expect(filter.$or.map((c) => Object.keys(c)[0])).toEqual(["name", "code"]);
    expect(filter.deleted).toBe(false);
    expect(pagination).toMatchObject({ page: 2, totalPage: 2, skip: 10, from: 11, to: 12 });
    const query = Tour.find.mock.results[0].value;
    expect(query.skip).toHaveBeenCalledWith(10);
    expect(query.limit).toHaveBeenCalledWith(10);
  });

  test("listTours_DanhMucKhongPhaiObjectId_BoQua", async () => {
    // Act
    await catalogService.listTours({ categoryId: { $ne: null } });

    // Assert
    expect(Tour.countDocuments.mock.calls[0][0]).toEqual({ deleted: false });
  });
});

describe("CatalogService.softDelete, changeMultiTour", () => {
  test("softDelete_TourCo_ChuyenVaoThungRacLuuNguoiXoa", async () => {
    // Arrange
    const tour = doc({ _id: "t1", code: "HG001" });
    Tour.findOne.mockResolvedValue(tour);

    // Act
    await catalogService.softDelete("t1", actor);

    // Assert
    expect(tour.softDelete).toHaveBeenCalledWith("acc-dieuhanh");
  });

  test("changeMultiTour_Xoa_UpdateManyDanhDauXoaMem", async () => {
    // Arrange
    Tour.updateMany.mockResolvedValue({ matchedCount: 2 });

    // Act
    const count = await catalogService.changeMultiTour("delete", ["t1", "t2"], actor);

    // Assert
    expect(count).toBe(2);
    const [filter, update] = Tour.updateMany.mock.calls[0];
    expect(filter).toEqual({ _id: { $in: ["t1", "t2"] }, deleted: false });
    expect(update).toMatchObject({ deleted: true, deletedBy: "acc-dieuhanh" });
  });

  test("changeMultiTour_DoiTrangThai_GhiNguoiSua", async () => {
    // Arrange
    Tour.updateMany.mockResolvedValue({ matchedCount: 1 });

    // Act
    await catalogService.changeMultiTour("inactive", ["t1"], actor);

    // Assert
    expect(Tour.updateMany.mock.calls[0][1]).toEqual({ status: "inactive", updatedBy: "acc-dieuhanh" });
  });

  test("changeMultiTour_KhongKhopTourNao_Bao404", async () => {
    // Arrange
    Tour.updateMany.mockResolvedValue({ matchedCount: 0 });

    // Act + Assert
    await expect(catalogService.changeMultiTour("active", ["t1"], actor)).rejects.toMatchObject({ status: 404 });
  });
});
