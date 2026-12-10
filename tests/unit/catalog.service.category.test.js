// Unit test CatalogService phần danh mục (UC14). Model và UploadService giả.
jest.mock("../../models/category.model", () => ({
  find: jest.fn(), findOne: jest.fn(), create: jest.fn(), countDocuments: jest.fn()
}));
jest.mock("../../services/upload.service", () => ({ resolveImage: jest.fn() }));

const Category = require("../../models/category.model");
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

  test("listCategories_ChuaXoa_TheoThuTuCayKemNguoiSua", async () => {
    // Act
    const rows = await catalogService.listCategories();

    // Assert
    expect(Category.find).toHaveBeenCalledWith({ deleted: false });
    expect(rows.map((r) => r.depth)).toEqual([0, 1, 2]);
  });
});
