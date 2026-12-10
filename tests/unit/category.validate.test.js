// Unit test Joi schema danh mục (validates/category.validate.js).
const categoryValidate = require("../../validates/category.validate");

const check = (body) => categoryValidate.save.validate(body, { abortEarly: true, stripUnknown: true, convert: true });

describe("category.validate.save", () => {
  test("save_DuLieuDung_DoiKieuVaGanMacDinh", () => {
    // Act
    const { error, value } = check({ name: "  Tour miền Bắc ", parentId: "", position: "3" });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ name: "Tour miền Bắc", parentId: null, position: 3, status: "active", description: "" });
  });

  test.each([[undefined], [""], ["   "]])("save_TenTrong %p_BaoNhapTenDanhMuc", (name) => {
    // Act
    const { error } = check({ name });

    // Assert: UC14 luồng 4a
    expect(error.details[0].message).toBe("Vui lòng nhập tên danh mục!");
  });

  test.each([["abc"], [{ $ne: null }], ["64b7f0a1c2d3e4f5a6b7c8dz"]])("save_DanhMucChaSai %p_Bao400", (parentId) => {
    // Act
    const { error } = check({ name: "Miền Bắc", parentId });

    // Assert: không để object lọt vào truy vấn Mongo (Y4)
    expect(error.details[0].message).toBe("Danh mục cha không hợp lệ!");
  });

  test.each([["-1"], ["1.5"], ["abc"]])("save_ViTriSai %p_BaoViTri", (position) => {
    // Act
    const { error } = check({ name: "Miền Bắc", position });

    // Assert
    expect(error.details[0].message).toBe("Vị trí phải là số nguyên không âm!");
  });

  test("save_GuiKemTruongLa_BiBo", () => {
    // Act
    const { value } = check({ name: "Miền Bắc", deleted: true, createdBy: "x", slug: "khac" });

    // Assert
    expect(value).not.toHaveProperty("deleted");
    expect(value).not.toHaveProperty("createdBy");
    expect(value).not.toHaveProperty("slug");
  });

  test("save_TrangThaiLa_BaoKhongHopLe", () => {
    // Act
    const { error } = check({ name: "Miền Bắc", status: "deleted" });

    // Assert
    expect(error.details[0].message).toBe("Trạng thái không hợp lệ!");
  });
});
