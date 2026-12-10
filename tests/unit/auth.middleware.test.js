// Unit test cho middleware verifyToken: req/res giả, model AccountAdmin giả.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));

const AccountAdmin = require("../../models/account-admin.model");
const { verifyToken } = require("../../middlewares/auth.middleware");
const { TEST_SECRET, makeAccount, mockFindOne, tokenCookie } = require("../helpers/admin-fixtures");

const makeReq = (overrides = {}) => ({ method: "GET", originalUrl: "/admin/tour/list", cookies: {}, ...overrides });
const makeRes = () => {
  const res = { locals: {} };
  res.redirect = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};
const tokenOf = (account) => tokenCookie(account).replace("token=", "");

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
});

describe("verifyToken", () => {
  test("verifyToken_TokenHopLe_GanTaiKhoanQuyenMenuRoiNext", async () => {
    // Arrange
    const account = makeAccount("Điều hành");
    mockFindOne(AccountAdmin, account);
    const req = makeReq({ cookies: { token: tokenOf(account) } });
    const res = makeRes();
    const next = jest.fn();

    // Act
    await verifyToken(req, res, next);

    // Assert
    expect(next).toHaveBeenCalledWith();
    expect(req.account).toBe(account);
    expect(res.locals.account.fullName).toBe("Nhân viên Điều hành");
    expect(res.locals.role).toEqual({ name: "Điều hành" });
    expect(res.locals.adminMenu.main.map((m) => m.key)).toEqual(["category", "tour", "departure"]);
  });

  test("verifyToken_KhongCoCookieKhiMoTrang_ChuyenVeDangNhapKemNext", async () => {
    // Arrange
    const res = makeRes();
    const next = jest.fn();

    // Act
    await verifyToken(makeReq(), res, next);

    // Assert
    expect(res.redirect).toHaveBeenCalledWith("/admin/account/login?next=%2Fadmin%2Ftour%2Flist");
    expect(next).not.toHaveBeenCalled();
  });

  test("verifyToken_KhongCoCookieKhiGoiApi_Tra401Json", async () => {
    // Arrange
    const res = makeRes();

    // Act
    await verifyToken(makeReq({ method: "PATCH" }), res, jest.fn());

    // Assert
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: "error" }));
  });

  test("verifyToken_TokenKyBangKhoaKhac_CoiNhuChuaDangNhapVaXoaCookie", async () => {
    // Arrange: kẻ xấu tự ký token bằng khóa đoán
    const account = makeAccount("Quản trị");
    const forged = tokenCookie(account, "khoa-doan-bua").replace("token=", "");
    const res = makeRes();

    // Act
    await verifyToken(makeReq({ cookies: { token: forged } }), res, jest.fn());

    // Assert
    expect(AccountAdmin.findOne).not.toHaveBeenCalled();
    expect(res.clearCookie).toHaveBeenCalledWith("token", { path: "/admin" });
    expect(res.redirect).toHaveBeenCalled();
  });

  test("verifyToken_TaiKhoanVuaBiKhoa_ChuyenVeDangNhapNgay", async () => {
    // Arrange: token còn hạn nhưng quản trị vừa khóa tài khoản (UC24 bước 5)
    const account = makeAccount("Bán hàng", { status: "inactive" });
    mockFindOne(AccountAdmin, account);
    const res = makeRes();
    const next = jest.fn();

    // Act
    await verifyToken(makeReq({ cookies: { token: tokenOf(account) } }), res, next);

    // Assert
    expect(res.redirect).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  test("verifyToken_TokenHetHan_ChuyenVeDangNhap", async () => {
    // Arrange: token hết hạn từ 1 giây trước
    const account = makeAccount("Bán hàng");
    const expired = tokenCookie(account, TEST_SECRET, { expiresIn: -1 }).replace("token=", "");
    const res = makeRes();

    // Act
    await verifyToken(makeReq({ cookies: { token: expired } }), res, jest.fn());

    // Assert
    expect(res.redirect).toHaveBeenCalled();
  });

  test("verifyToken_ThieuJwtSecret_ChuyenLoiChoErrorHandler", async () => {
    // Arrange
    const account = makeAccount("Bán hàng");
    const token = tokenOf(account);
    delete process.env.JWT_SECRET;
    const next = jest.fn();

    // Act
    await verifyToken(makeReq({ cookies: { token } }), makeRes(), next);

    // Assert
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining("JWT_SECRET") }));
  });
});
