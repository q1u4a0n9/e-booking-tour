// Unit test cho AuthService.login (CLS-05): mock model AccountAdmin, JWT ký thật bằng khóa test.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));

const jwt = require("jsonwebtoken");
const AccountAdmin = require("../../models/account-admin.model");
const authService = require("../../services/auth.service");
const AppError = require("../../helpers/app-error.helper");
const { TEST_SECRET, PASSWORD, makeAccount, mockFindOne } = require("../helpers/admin-fixtures");

const DAY = 24 * 60 * 60;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
});

describe("AuthService.login", () => {
  test("login_DungEmailMatKhau_TraTokenChuaIdEmailHan1Ngay", async () => {
    // Arrange
    const account = makeAccount("Bán hàng");
    mockFindOne(AccountAdmin, account);

    // Act
    const result = await authService.login(account.email, PASSWORD, false);

    // Assert
    expect(AccountAdmin.findOne).toHaveBeenCalledWith({ email: account.email, deleted: false });
    const payload = jwt.verify(result.token, TEST_SECRET);
    expect(payload.id).toBe(account.id);
    expect(payload.email).toBe(account.email);
    expect(payload.permissions).toBeUndefined(); // quyền không nằm trong JWT
    expect(payload.exp - payload.iat).toBe(1 * DAY);
    expect(result.account).toBe(account);
  });

  test("login_TichGhiNho_TokenHan30Ngay", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    mockFindOne(AccountAdmin, account);

    // Act
    const { token } = await authService.login(account.email, PASSWORD, true);

    // Assert
    const payload = jwt.verify(token, TEST_SECRET);
    expect(payload.exp - payload.iat).toBe(30 * DAY);
  });

  test("login_SaiMatKhau_BaoLoiChung401", async () => {
    // Arrange
    mockFindOne(AccountAdmin, makeAccount("Bán hàng"));

    // Act + Assert
    await expect(authService.login("banhang@travelxhunter.test", "sai-roi", false))
      .rejects.toMatchObject({ status: 401, message: "Email hoặc mật khẩu không đúng" });
  });

  test("login_EmailKhongTonTai_BaoCungMotCauNhuSaiMatKhau", async () => {
    // Arrange
    mockFindOne(AccountAdmin, null);

    // Act
    const error = await authService.login("ai@do.vn", PASSWORD, false).catch((e) => e);

    // Assert: không để lộ email nào có trong hệ thống (UC11 luồng 2a)
    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(401);
    expect(error.message).toBe(authService.LOGIN_FAILED);
  });

  test("login_TaiKhoanBiKhoaNhungDungMatKhau_BaoKhongHoatDong403", async () => {
    // Arrange
    mockFindOne(AccountAdmin, makeAccount("Bán hàng", { status: "inactive" }));

    // Act + Assert
    await expect(authService.login("banhang@travelxhunter.test", PASSWORD, false))
      .rejects.toMatchObject({ status: 403, message: "Tài khoản không hoạt động" });
  });

  test("login_ThieuJwtSecret_BaoLoiCauHinhKhongPhaiAppError", async () => {
    // Arrange
    delete process.env.JWT_SECRET;
    mockFindOne(AccountAdmin, makeAccount("Bán hàng"));

    // Act
    const error = await authService.login("banhang@travelxhunter.test", PASSWORD, false).catch((e) => e);

    // Assert: lỗi cấu hình là lỗi 500, người dùng chỉ thấy câu chung
    expect(error).not.toBeInstanceOf(AppError);
    expect(error.message).toContain("JWT_SECRET");
  });
});
