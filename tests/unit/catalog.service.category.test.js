// Unit test CatalogService phần danh mục (UC14). Model và UploadService giả.
jest.mock("../../models/category.model", () => ({
  find: jest.fn(), findOne: jest.fn(), create: jest.fn(), countDocuments: jest.fn(), distinct: jest.fn(), updateMany: jest.fn()
}));
jest.mock("../../models/account-admin.model", () => ({ find: jest.fn() }));
jest.mock("../../models/tour.model", () => ({ aggregate: jest.fn() }));
jest.mock("../../models/city.model", () => ({}));
jest.mock("../../services/upload.service", () => ({ resolveImage: jest.fn() }));

const Category = require("../../models/category.model");
const AccountAdmin = require("../../models/account-admin.model");
const Tour = require("../../models/tour.model");
const uploadService = require("../../services/upload.service");
const catalogService = require("../../services/catalog.service");
const { chain, doc } = require("../helpers/model-mocks");

const actor = { _id: "acc-dieuhanh" };
const ID = {
  trong: "64b7f0a1c2d3e4f5a6b7c801",
  bac: "64b7f0a1c2d3e4f5a6b7c802",
  sapa: "64b7f0a1c2d3e4f5a6b7c803"
};
// Cây: Trong nước → Miền Bắc → Sa Pa
const TREE = [
  { _id: ID.trong, name: "Tour trong nước", parentId: null, position: 1 },
  { _id: ID.bac, name: "Miền Bắc", parentId: ID.trong, position: 1 },
  { _id: ID.sapa, name: "Sa Pa", parentId: ID.bac, position: 1 }
];
const data = { name: "Miền Bắc", parentId: null, position: 1, status: "active", description: "<p>Hay</p><script>x</script>" };

beforeEach(() => {
  jest.clearAllMocks();
  uploadService.resolveImage.mockResolvedValue("https://res.cloudinary.com/demo/bac.jpg");
  Category.create.mockImplementation(async (fields) => fields);
  Category.find.mockImplementation(() => chain(TREE));
  Tour.aggregate.mockResolvedValue([{ _id: ID.bac, count: 4 }]);
});

describe("CatalogService.saveCategory – tạo mới", () => {
  test("saveCategory_DuLieuDung_SinhSlugLamSachMoTaLuuNguoiTao", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act
    const category = await catalogService.saveCategory(data, actor, null, { originalname: "a.jpg" });

    // Assert
    expect(Category.findOne).toHaveBeenCalledWith({ slug: "mien-bac", deleted: false });
    expect(category).toEqual({
      name: "Miền Bắc", slug: "mien-bac", parentId: null, position: 1, status: "active",
      description: "<p>Hay</p>", avatar: "https://res.cloudinary.com/demo/bac.jpg",
      createdBy: "acc-dieuhanh", updatedBy: "acc-dieuhanh"
    });
    expect(uploadService.resolveImage).toHaveBeenCalledWith({ originalname: "a.jpg" }, undefined, "", "categories");
  });

  test("saveCategory_TrungDuongDan_Bao409VaKhongTaiAnh", async () => {
    // Arrange: đã có danh mục "Miền bắc" (slug mien-bac)
    Category.findOne.mockResolvedValue({ _id: "khac", slug: "mien-bac" });

    // Act
    const error = await catalogService.saveCategory(data, actor, null, { originalname: "a.jpg" }).catch((e) => e);

    // Assert: UC14 luồng 4b; ảnh chưa được tải nên không có ảnh rác trên Cloudinary
    expect(error.status).toBe(409);
    expect(error.message).toBe("Tên này trùng đường dẫn với danh mục khác!");
    expect(uploadService.resolveImage).not.toHaveBeenCalled();
    expect(Category.create).not.toHaveBeenCalled();
  });

  test("saveCategory_TenChiCoKyHieu_Bao400", async () => {
    // Act
    const error = await catalogService.saveCategory({ ...data, name: "!!" }, actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(400);
  });

  test("saveCategory_DanhMucChaKhongTonTai_Bao400", async () => {
    // Arrange: lần 1 kiểm trùng slug (không trùng), lần 2 tìm danh mục cha (không có)
    Category.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

    // Act
    const error = await catalogService.saveCategory({ ...data, parentId: ID.trong }, actor).catch((e) => e);

    // Assert
    expect(error.message).toBe("Danh mục cha không tồn tại!");
  });

  test("saveCategory_HaiNguoiLuuCungLuc_LoiUniqueBao409", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);
    Category.create.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000 }));

    // Act
    const error = await catalogService.saveCategory(data, actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
  });
});

describe("CatalogService.saveCategory – sửa", () => {
  test("saveCategory_ChonChaLaChinhNo_Bao400", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act
    const error = await catalogService.saveCategory({ ...data, parentId: ID.bac }, actor, ID.bac).catch((e) => e);

    // Assert
    expect(error.status).toBe(400);
    expect(error.message).toBe("Danh mục cha không được là chính nó!");
  });

  test("saveCategory_ChonChaLaConChau_Bao400", async () => {
    // Arrange: sửa "Tour trong nước", chọn cha là "Sa Pa" (cháu của nó) → cây bị vòng (Y8)
    Category.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(TREE[2]);

    // Act
    const error = await catalogService.saveCategory({ ...data, name: "Tour trong nước", parentId: ID.sapa }, actor, ID.trong)
      .catch((e) => e);

    // Assert
    expect(error.message).toBe("Danh mục cha không được là danh mục con của nó!");
  });

  test("saveCategory_SuaHopLe_GiuAnhCuGhiNguoiSua", async () => {
    // Arrange
    const current = doc({ _id: ID.sapa, name: "Sa Pa", avatar: "https://res.cloudinary.com/demo/cu.jpg", createdBy: "nguoi-tao" });
    Category.findOne
      .mockResolvedValueOnce(null)         // không trùng slug
      .mockResolvedValueOnce(TREE[1])      // cha Miền Bắc tồn tại
      .mockResolvedValueOnce(current);     // getCategory
    uploadService.resolveImage.mockResolvedValue(current.avatar);

    // Act
    const saved = await catalogService.saveCategory(
      { ...data, name: "Sa Pa – Fansipan", parentId: ID.bac, avatar: current.avatar }, actor, ID.sapa
    );

    // Assert
    expect(Category.findOne.mock.calls[0][0]).toEqual({ slug: "sa-pa-fansipan", deleted: false, _id: { $ne: ID.sapa } });
    expect(uploadService.resolveImage).toHaveBeenCalledWith(undefined, current.avatar, current.avatar, "categories");
    expect(saved.slug).toBe("sa-pa-fansipan");
    expect(saved.updatedBy).toBe("acc-dieuhanh");
    expect(saved.createdBy).toBe("nguoi-tao");
    expect(current.save).toHaveBeenCalled();
  });
});

describe("CatalogService.softDeleteCategory", () => {
  test("softDeleteCategory_ConDanhMucCon_Bao409", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(doc({ _id: ID.trong, name: "Tour trong nước" }));
    Category.countDocuments.mockResolvedValue(2);

    // Act
    const error = await catalogService.softDeleteCategory(ID.trong, actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain("2 danh mục con");
  });

  test("softDeleteCategory_KhongCoCon_XoaMemLuuNguoiXoa", async () => {
    // Arrange
    const category = doc({ _id: ID.sapa, name: "Sa Pa" });
    Category.findOne.mockResolvedValue(category);
    Category.countDocuments.mockResolvedValue(0);

    // Act
    await catalogService.softDeleteCategory(ID.sapa, actor);

    // Assert
    expect(category.softDelete).toHaveBeenCalledWith("acc-dieuhanh");
  });

  test("softDeleteCategory_KhongTimThay_Bao404", async () => {
    // Arrange
    Category.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(catalogService.softDeleteCategory(ID.sapa, actor)).rejects.toMatchObject({ status: 404 });
  });
});

describe("CatalogService.categoryOptions, listCategories", () => {
  test("categoryOptions_KhiSua_BoChinhNoVaConChau", async () => {
    // Act
    const rows = await catalogService.categoryOptions(ID.bac);

    // Assert: UC14 luồng 3a
    expect(rows.map((r) => r.category.name)).toEqual(["Tour trong nước"]);
  });

  test("listCategories_KhongLoc_TheoThuTuCayKemPhanTrang", async () => {
    // Act
    const { rows, pagination } = await catalogService.listCategories();

    // Assert
    expect(Category.find).toHaveBeenCalledWith({ deleted: false });
    expect(rows.map((r) => r.depth)).toEqual([0, 1, 2]);
    expect(rows.map((r) => r.tourCount)).toEqual([0, 4, 0]); // số tour của từng danh mục (UC14 luồng 6a)
    expect(pagination).toMatchObject({ page: 1, totalPage: 1, total: 3, from: 1, to: 3 });
  });
});

describe("CatalogService.listCategories – lọc, tìm kiếm", () => {
  test("listCategories_DuBoLoc_DungDieuKienMongo", async () => {
    // Act
    await catalogService.listCategories({
      keyword: " sa (pa ", status: "inactive", createdBy: "64b7f0a1c2d3e4f5a6b7c8d9",
      dateFrom: "2026-12-01", dateTo: "2026-12-10"
    });

    // Assert
    const filter = Category.find.mock.calls[0][0];
    expect(filter.status).toBe("inactive");
    expect(filter.createdBy).toBe("64b7f0a1c2d3e4f5a6b7c8d9");
    expect(filter.createdAt.$gte.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(filter.createdAt.$lte.toISOString()).toBe("2026-12-10T16:59:59.999Z");
    // Từ khóa đã thoát ký tự đặc biệt: "(" không làm RegExp lỗi (Y1)
    expect(filter.$or[0].name.source).toBe("sa \\(pa");
    expect(filter.$or[0].name.flags).toBe("i");
  });

  test("listCategories_GiaTriLa_BoQuaKhongDuaVaoTruyVan", async () => {
    // Act: kiểu ?status[$ne]=x, người tạo không phải ObjectId, ngày sai
    await catalogService.listCategories({ status: { $ne: "x" }, createdBy: "abc", dateFrom: "hom-qua" });

    // Assert
    expect(Category.find.mock.calls[0][0]).toEqual({ deleted: false });
  });

  test("listCategories_Trang2_CatDungTrang", async () => {
    // Arrange: 25 danh mục gốc
    const many = Array.from({ length: 25 }, (_, i) => ({ _id: `c${i}`, name: `Danh mục ${i}`, parentId: null, position: i }));
    Category.find.mockImplementation(() => chain(many));

    // Act
    const { rows, pagination } = await catalogService.listCategories({ page: "2" });

    // Assert: 20 mỗi trang
    expect(rows.map((r) => r.category.name)).toEqual(["Danh mục 20", "Danh mục 21", "Danh mục 22", "Danh mục 23", "Danh mục 24"]);
    expect(pagination).toMatchObject({ page: 2, totalPage: 2, from: 21, to: 25 });
  });

  test("categoryCreators_CoNguoiTao_TraTenNguoiTao", async () => {
    // Arrange
    Category.distinct.mockResolvedValue(["a1"]);
    AccountAdmin.find.mockImplementation(() => chain([{ _id: "a1", fullName: "Nguyễn Hoàng Nam" }]));

    // Act
    const people = await catalogService.categoryCreators();

    // Assert
    expect(AccountAdmin.find).toHaveBeenCalledWith({ _id: { $in: ["a1"] } });
    expect(people[0].fullName).toBe("Nguyễn Hoàng Nam");
  });

  test("categoryCreators_ChuaCoDanhMuc_KhongHoiBangTaiKhoan", async () => {
    // Arrange
    Category.distinct.mockResolvedValue([]);

    // Act + Assert
    expect(await catalogService.categoryCreators()).toEqual([]);
    expect(AccountAdmin.find).not.toHaveBeenCalled();
  });
});

describe("CatalogService.changeMultiCategory", () => {
  test("changeMultiCategory_DoiTrangThai_UpdateManyGhiNguoiSua", async () => {
    // Arrange
    Category.find.mockImplementation(() => chain([TREE[1], TREE[2]]));

    // Act
    const count = await catalogService.changeMultiCategory("inactive", [ID.bac, ID.sapa], actor);

    // Assert
    expect(count).toBe(2);
    expect(Category.updateMany).toHaveBeenCalledWith(
      { _id: { $in: [ID.bac, ID.sapa] }, deleted: false }, { status: "inactive", updatedBy: "acc-dieuhanh" }
    );
  });

  test("changeMultiCategory_XoaChaMaConKhongDuocChon_Bao409", async () => {
    // Arrange: chọn "Miền Bắc", con "Sa Pa" không được chọn
    Category.find
      .mockImplementationOnce(() => chain([TREE[1]]))
      .mockImplementationOnce(() => chain([TREE[2]]));

    // Act
    const error = await catalogService.changeMultiCategory("delete", [ID.bac], actor).catch((e) => e);

    // Assert
    expect(error.status).toBe(409);
    expect(error.message).toContain("Miền Bắc");
    expect(Category.updateMany).not.toHaveBeenCalled();
  });

  test("changeMultiCategory_XoaCaChaVaCon_XoaMemTatCa", async () => {
    // Arrange
    Category.find
      .mockImplementationOnce(() => chain([TREE[1], TREE[2]]))
      .mockImplementationOnce(() => chain([TREE[2]]));

    // Act
    await catalogService.changeMultiCategory("delete", [ID.bac, ID.sapa], actor);

    // Assert
    const [filter, update] = Category.updateMany.mock.calls[0];
    expect(filter).toEqual({ _id: { $in: [ID.bac, ID.sapa] }, deleted: false });
    expect(update).toMatchObject({ deleted: true, deletedBy: "acc-dieuhanh" });
    expect(update.deletedAt).toBeInstanceOf(Date);
  });

  test("changeMultiCategory_KhongTimThayMucNao_Bao404", async () => {
    // Arrange
    Category.find.mockImplementation(() => chain([]));

    // Act + Assert
    await expect(catalogService.changeMultiCategory("active", [ID.bac], actor)).rejects.toMatchObject({ status: 404 });
  });
});
