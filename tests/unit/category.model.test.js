// Unit test model Category (CLS-01): getChildren, enum trạng thái, index slug. Không cần MongoDB.
const Category = require("../../models/category.model");

describe("Category", () => {
  test("getChildren_GoiTrenDanhMuc_TimConChuaXoaXepTheoViTri", () => {
    // Arrange
    const parent = new Category({ name: "Tour trong nước", slug: "tour-trong-nuoc" });
    const sort = jest.fn().mockReturnValue("ket-qua");
    const find = jest.spyOn(Category, "find").mockReturnValue({ sort });

    // Act
    const result = parent.getChildren();

    // Assert
    expect(find).toHaveBeenCalledWith({ parentId: parent._id, deleted: false });
    expect(sort).toHaveBeenCalledWith({ position: 1, createdAt: 1 });
    expect(result).toBe("ket-qua");
    find.mockRestore();
  });

  test("validate_TrangThaiLa_BaoLoi", () => {
    // Arrange
    const category = new Category({ name: "A", slug: "a", status: "an" });

    // Act + Assert
    expect(category.validateSync().errors.status).toBeDefined();
  });

  test("schema_MacDinh_DanhMucGocHoatDongChuaXoa", () => {
    // Act
    const category = new Category({ name: "A", slug: "a" });

    // Assert: kế thừa AuditableEntity (plugin audit)
    expect(category.parentId).toBeNull();
    expect(category.status).toBe("active");
    expect(category.deleted).toBe(false);
    expect(typeof category.softDelete).toBe("function");
  });

  test("schema_IndexSlug_UniqueChiVoiDanhMucChuaXoa", () => {
    // Act
    const slugIndex = Category.schema.indexes().find(([fields]) => fields.slug === 1);

    // Assert
    expect(slugIndex[1]).toMatchObject({ unique: true, partialFilterExpression: { deleted: false } });
  });
});

describe("Category.activeTree – cây danh mục cho menu trang khách", () => {
  const rows = [
    { _id: "c1", name: "Tour trong nước", slug: "tour-trong-nuoc", parentId: null, position: 1 },
    { _id: "c2", name: "Tour miền Bắc", slug: "tour-mien-bac", parentId: "c1", position: 2 },
    { _id: "c9", name: "Con của danh mục đã ẩn", slug: "an", parentId: "c8", position: 3 }
  ];
  let find;
  const findReturns = (lean) => {
    find = jest.spyOn(Category, "find").mockReturnValue({ select: jest.fn().mockReturnValue({ lean }) });
  };

  beforeEach(() => Category.clearTreeCache());
  afterEach(() => find.mockRestore());

  test("activeTree_LanDau_LayDanhMucHoatDongVaDungCay", async () => {
    // Arrange
    findReturns(jest.fn().mockResolvedValue(rows));

    // Act
    const tree = await Category.activeTree();

    // Assert: danh mục con có cha dừng hoạt động (không nằm trong kết quả) thì không hiện
    expect(find).toHaveBeenCalledWith({ deleted: false, status: "active" });
    expect(tree).toEqual([{
      id: "c1", name: "Tour trong nước", slug: "tour-trong-nuoc",
      children: [{ id: "c2", name: "Tour miền Bắc", slug: "tour-mien-bac", children: [] }]
    }]);
  });

  test("activeTree_GoiHaiLanTrong60Giay_ChiHoiCsdlMotLan", async () => {
    // Arrange
    findReturns(jest.fn().mockResolvedValue(rows));

    // Act
    await Category.activeTree();
    await Category.activeTree();

    // Assert
    expect(find).toHaveBeenCalledTimes(1);
  });

  test("activeTree_CsdlLoi_TraCayRongKhongNemLoi", async () => {
    // Arrange
    findReturns(jest.fn().mockRejectedValue(new Error("mất kết nối")));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    // Act + Assert
    await expect(Category.activeTree()).resolves.toEqual([]);
    log.mockRestore();
  });

  test("hook_LuuHoacCapNhatDanhMuc_XoaBoNhoTamCuaMenu", async () => {
    // Arrange: gọi đúng hàm hook "post" mà schema đăng ký cho save và updateMany
    findReturns(jest.fn().mockResolvedValue(rows));
    const hooks = Category.schema.s.hooks;
    const runPost = (name) => new Promise((resolve) => {
      hooks.execPost(name, new Category({ name: "A", slug: "a" }), [null], {}, resolve);
    });

    for (const name of ["save", "updateMany"]) {
      await Category.activeTree();
      find.mockClear();

      // Act
      await runPost(name);
      await Category.activeTree();

      // Assert: phải hỏi lại CSDL
      expect(find).toHaveBeenCalledTimes(1);
    }
  });
});
