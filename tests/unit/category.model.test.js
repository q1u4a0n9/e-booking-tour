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
