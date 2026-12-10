// Unit test cho model Role (CLS-02): hasPermission và kiểm tra mã quyền hợp lệ.
// Không cần MongoDB: tạo document trong bộ nhớ và gọi validateSync().
const Role = require("../../models/role.model");

describe("Role", () => {
  test("hasPermission_MaCoTrongNhom_TraVeTrue", () => {
    // Arrange
    const role = new Role({ name: "Bán hàng", permissions: ["order-view", "order-confirm"] });

    // Act + Assert
    expect(role.hasPermission("order-confirm")).toBe(true);
  });

  test("hasPermission_MaKhongCoTrongNhom_TraVeFalse", () => {
    // Arrange
    const role = new Role({ name: "Bán hàng", permissions: ["order-view"] });

    // Act + Assert
    expect(role.hasPermission("account-manage")).toBe(false);
  });

  test("validate_MaQuyenTuBia_BaoLoi", () => {
    // Arrange: mã không có trong config/permission.js
    const role = new Role({ name: "Thử", permissions: ["order-view", "xoa-het"] });

    // Act
    const error = role.validateSync();

    // Assert
    expect(error).toBeDefined();
    expect(error.errors["permissions.1"]).toBeDefined();
  });

  test("validate_ThieuTen_BaoLoi", () => {
    // Arrange
    const role = new Role({ permissions: [] });

    // Act
    const error = role.validateSync();

    // Assert
    expect(error.errors.name).toBeDefined();
  });

  test("schema_KeThuaAuditableEntity_CoCreatedByVaSoftDelete", () => {
    // Arrange
    const role = new Role({ name: "Thử" });

    // Assert: plugin audit đã gắn
    expect(Role.schema.path("createdBy")).toBeDefined();
    expect(role.deleted).toBe(false);
    expect(typeof role.softDelete).toBe("function");
  });
});
