// Unit test cho Joi schema nhóm quyền.
const roleValidate = require("../../validates/role.validate");

const check = (body) => roleValidate.save.validate(body, { stripUnknown: true });

describe("roleValidate.save", () => {
  test("save_DuLieuDung_CatKhoangTrangVaMacDinh", () => {
    // Act
    const { error, value } = check({ name: "  Hướng dẫn viên ", permissions: ["departure-view"], createdBy: "x" });

    // Assert: bỏ trường thừa (createdBy không được gửi từ trình duyệt)
    expect(error).toBeUndefined();
    expect(value).toEqual({ name: "Hướng dẫn viên", description: "", permissions: ["departure-view"] });
  });

  test("save_ThieuTen_BaoLoi", () => {
    // Act
    const { error } = check({ name: "  ", permissions: [] });

    // Assert
    expect(error.details[0].message).toBe("Vui lòng nhập tên nhóm!");
  });

  test("save_MaQuyenTuBia_BaoLoi", () => {
    // Act
    const { error } = check({ name: "Thử", permissions: ["order-view", "super-admin"] });

    // Assert
    expect(error.details[0].message).toBe("Có mã quyền không hợp lệ!");
  });

  test("save_MaQuyenLap_BaoLoi", () => {
    // Act
    const { error } = check({ name: "Thử", permissions: ["order-view", "order-view"] });

    // Assert
    expect(error.details[0].message).toBe("Có mã quyền bị lặp!");
  });

  test("save_PermissionsKhongPhaiMang_BaoLoi", () => {
    // Act
    const { error } = check({ name: "Thử", permissions: "order-view" });

    // Assert
    expect(error.details[0].message).toBe("Danh sách quyền không hợp lệ!");
  });
});
