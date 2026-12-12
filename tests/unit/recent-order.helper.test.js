// Unit test cookie "đơn vừa đặt" (helpers/recent-order.helper.js): trang Đặt tour thành công mở được đơn mà không
// để SĐT trên đường dẫn (Y20).
const jwt = require("jsonwebtoken");
const recentOrder = require("../../helpers/recent-order.helper");

const SECRET = "test-secret-recent-order";
const response = () => ({ cookie: jest.fn() });

beforeEach(() => {
  process.env.JWT_SECRET = SECRET;
});

describe("recentOrder", () => {
  test("remember_DonMoi_CookieHttpOnlyChiChoDuongDanOrder", () => {
    // Arrange
    const res = response();

    // Act
    recentOrder.remember({ cookies: {}, secure: true }, res, { code: "OD2612120417", phone: "0912345678" });

    // Assert
    const [name, token, options] = res.cookie.mock.calls[0];
    expect(name).toBe("recentOrders");
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", secure: true, path: "/order" });
    expect(jwt.verify(token, SECRET).orders).toEqual([{ code: "OD2612120417", phone: "0912345678" }]);
  });

  test("remember_DaCo5Don_GiuNamDonMoiNhat", () => {
    // Arrange
    const old = Array.from({ length: 5 }, (_, i) => ({ code: `OD000000000${i}`, phone: "0900000000" }));
    const req = { cookies: { recentOrders: jwt.sign({ orders: old }, SECRET) } };
    const res = response();

    // Act
    recentOrder.remember(req, res, { code: "OD2612120417", phone: "0912345678" });

    // Assert
    const orders = jwt.verify(res.cookie.mock.calls[0][1], SECRET).orders;
    expect(orders).toHaveLength(5);
    expect(orders[0].code).toBe("OD2612120417");
  });

  test("phoneOf_CookieDungChuKy_TraSdtCuaDungMaDon", () => {
    // Arrange
    const req = { cookies: { recentOrders: jwt.sign({ orders: [{ code: "OD2612120417", phone: "0912345678" }] }, SECRET) } };

    // Act + Assert
    expect(recentOrder.phoneOf(req, "OD2612120417")).toBe("0912345678");
    expect(recentOrder.phoneOf(req, "OD2612129999")).toBeNull();
  });

  test("phoneOf_CookieBiSuaTay_Null", () => {
    // Arrange: ký bằng khóa khác (kẻ xấu tự tạo cookie để xem đơn người khác)
    const req = { cookies: { recentOrders: jwt.sign({ orders: [{ code: "OD2612120417", phone: "0912345678" }] }, "khoa-khac") } };

    // Act + Assert
    expect(recentOrder.phoneOf(req, "OD2612120417")).toBeNull();
  });

  test("remember_ThieuJwtSecret_KhongGhiCookieChiGhiLog", () => {
    // Arrange
    delete process.env.JWT_SECRET;
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const res = response();

    // Act
    recentOrder.remember({ cookies: {} }, res, { code: "OD2612120417", phone: "0912345678" });

    // Assert
    expect(res.cookie).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
