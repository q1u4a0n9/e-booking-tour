// Unit test cho requirePermission, allowAnyStaff (req/res giả, tài khoản thật có nhóm quyền).
const { requirePermission, allowAnyStaff, FORBIDDEN_MESSAGE } = require("../../middlewares/permission.middleware");
const { makeAccount } = require("../helpers/admin-fixtures");

const makeReq = (account, method = "GET") => ({ method, account, role: account ? account.role : undefined });
const makeRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.render = jest.fn().mockReturnValue(res);
  return res;
};

describe("requirePermission", () => {
  test("requirePermission_CoMaQuyen_ChoQua", () => {
    // Arrange
    const next = jest.fn();

    // Act
    requirePermission("order-view")(makeReq(makeAccount("Giám đốc")), makeRes(), next);

    // Assert
    expect(next).toHaveBeenCalledWith();
  });

  test("requirePermission_NhieuMaCoMotMa_ChoQua", () => {
    // Arrange: Kế toán không có order-confirm nhưng có payment-record
    const next = jest.fn();

    // Act
    requirePermission("order-confirm", "payment-record")(makeReq(makeAccount("Kế toán")), makeRes(), next);

    // Assert
    expect(next).toHaveBeenCalled();
  });

  test("requirePermission_KhongCoMaKhiMoTrang_Render403VaVeTrangCuaMinh", () => {
    // Arrange
    const res = makeRes();
    const next = jest.fn();

    // Act: Bán hàng mở trang quản lý tài khoản
    requirePermission("account-manage")(makeReq(makeAccount("Bán hàng")), res, next);

    // Assert
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.render).toHaveBeenCalledWith("admin/pages/403", {
      pageTitle: "Không có quyền",
      homeHref: "/admin/departure/list"
    });
  });

  test("requirePermission_KhongCoMaKhiGoiApi_TraJson403", () => {
    // Arrange: gọi thẳng API bằng Postman, không qua giao diện
    const res = makeRes();

    // Act
    requirePermission("role-manage")(makeReq(makeAccount("Giám đốc"), "PATCH"), res, jest.fn());

    // Assert
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ code: "error", message: FORBIDDEN_MESSAGE });
  });

  test("requirePermission_TaiKhoanBiKhoa_TuChoiDuNhomCoQuyen", () => {
    // Arrange
    const res = makeRes();
    const next = jest.fn();

    // Act
    requirePermission("account-manage")(makeReq(makeAccount("Quản trị", { status: "inactive" }), "POST"), res, next);

    // Assert
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test("requirePermission_ChuaQuaVerifyToken_TuChoi", () => {
    // Arrange: quên đặt verifyToken trước → không có req.account
    const res = makeRes();
    const next = jest.fn();

    // Act
    requirePermission("tour-view")(makeReq(undefined, "POST"), res, next);

    // Assert
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test("requirePermission_MaGoSai_BaoLoiNgayLucKhoiDong", () => {
    // Act + Assert
    expect(() => requirePermission("tour-edt")).toThrow("tour-edt");
  });

  test("requirePermission_KhongTruyenMa_BaoLoi", () => {
    // Act + Assert
    expect(() => requirePermission()).toThrow();
  });

  test("requirePermission_Middleware_GhiLaiDanhSachMaDeKiemTraRoute", () => {
    // Act
    const middleware = requirePermission("order-confirm", "payment-record");

    // Assert
    expect(middleware.permissions).toEqual(["order-confirm", "payment-record"]);
  });
});

describe("allowAnyStaff", () => {
  test("allowAnyStaff_NhanVienBatKy_ChoQuaVaDanhDauKhongCanMa", () => {
    // Arrange
    const next = jest.fn();

    // Act
    allowAnyStaff(makeReq(makeAccount("Giám đốc")), makeRes(), next);

    // Assert
    expect(next).toHaveBeenCalled();
    expect(allowAnyStaff.permissions).toEqual([]);
  });
});
