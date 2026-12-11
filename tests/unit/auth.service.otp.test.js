// Unit test quên mật khẩu bằng OTP trong AuthService (UC12, vá Y6).
// Thay model, EmailService và mẫu thư bằng bản giả (jest.mock, giống Moq): không cần MongoDB, không gửi thư thật.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../models/forgot-password.model", () => ({
  findOne: jest.fn(), deleteMany: jest.fn(), create: jest.fn(), findOneAndUpdate: jest.fn(), deleteOne: jest.fn()
}));
jest.mock("../../services/email.service", () => ({ send: jest.fn() }));
jest.mock("../../helpers/email-template.helper", () => ({ renderEmail: jest.fn(() => "<p>thư OTP</p>") }));

const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const AccountAdmin = require("../../models/account-admin.model");
const ForgotPassword = require("../../models/forgot-password.model");
const emailService = require("../../services/email.service");
const { renderEmail } = require("../../helpers/email-template.helper");
const authService = require("../../services/auth.service");
const AppError = require("../../helpers/app-error.helper");
const { TEST_SECRET, makeAccount } = require("../helpers/admin-fixtures");

const EMAIL = "ketoan@travelxhunter.test";
const ACTIVE = { deleted: false, status: "active" };

// ForgotPassword.findOne(...).sort(...) trả về bản ghi gần nhất (hoặc null).
const mockLastOtp = (record) => {
  ForgotPassword.findOne.mockReturnValue({ sort: jest.fn().mockResolvedValue(record) });
};
const otpRecord = (otp, attempts) => ({ _id: "otp-1", otp: bcrypt.hashSync(otp, 4), attempts });

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
});

describe("AuthService.sendOtp", () => {
  test("sendOtp_EmailKhongCoTaiKhoanHoatDong_Bao404KhongGuiThu", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);

    // Act
    const error = await authService.sendOtp(EMAIL).catch((e) => e);

    // Assert
    expect(AccountAdmin.findOne).toHaveBeenCalledWith({ email: EMAIL, ...ACTIVE });
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 404, message: authService.NO_ACTIVE_ACCOUNT });
    expect(ForgotPassword.create).not.toHaveBeenCalled();
    expect(emailService.send).not.toHaveBeenCalled();
  });

  test("sendOtp_VuaGuiCach20Giay_Bao429ConCho40Giay", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(makeAccount("Kế toán"));
    mockLastOtp({ createdAt: new Date(Date.now() - 20 * 1000) });

    // Act + Assert
    await expect(authService.sendOtp(EMAIL)).rejects.toMatchObject({ status: 429, message: "Vui lòng chờ 40 giây rồi gửi lại mã" });
    expect(emailService.send).not.toHaveBeenCalled();
  });

  test("sendOtp_HopLe_XoaMaCuLuuMaDaBamHetHan5PhutVaGuiThu", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    AccountAdmin.findOne.mockResolvedValue(account);
    mockLastOtp(null);
    ForgotPassword.create.mockResolvedValue({ _id: "otp-1" });

    // Act
    await authService.sendOtp(EMAIL);

    // Assert: mã gửi trong thư là 6 chữ số, CSDL chỉ lưu chuỗi băm của mã
    const { otp, fullName, minutes, website } = renderEmail.mock.calls[0][1];
    expect(renderEmail.mock.calls[0][0]).toBe("otp");
    expect(otp).toMatch(/^\d{6}$/);
    expect(fullName).toBe(account.fullName);
    expect(minutes).toBe(5);
    expect(website.websiteName).toBe("TravelxHunter"); // tên, hotline trong thư theo Thông tin website (UC26)
    expect(ForgotPassword.deleteMany).toHaveBeenCalledWith({ email: EMAIL });
    const saved = ForgotPassword.create.mock.calls[0][0];
    expect(saved.otp).not.toBe(otp);
    expect(await bcrypt.compare(otp, saved.otp)).toBe(true);
    expect(saved.attempts).toBe(0);
    expect(saved.expireAt.getTime() - Date.now()).toBeGreaterThan(4.9 * 60 * 1000);
    expect(saved.expireAt.getTime() - Date.now()).toBeLessThanOrEqual(5 * 60 * 1000);
    expect(emailService.send).toHaveBeenCalledWith(EMAIL, "Mã OTP đặt lại mật khẩu", "<p>thư OTP</p>");
  });

  test("sendOtp_SoNgauNhienNho_GiuSo0DauDu6ChuSo", async () => {
    // Arrange: mã sinh bằng crypto.randomInt (không phải Math.random như code mẫu, Y6)
    jest.spyOn(crypto, "randomInt").mockReturnValue(42);
    AccountAdmin.findOne.mockResolvedValue(makeAccount("Kế toán"));
    mockLastOtp(null);
    ForgotPassword.create.mockResolvedValue({ _id: "otp-1" });

    // Act
    await authService.sendOtp(EMAIL);

    // Assert
    expect(crypto.randomInt).toHaveBeenCalledWith(0, 1000000);
    expect(renderEmail.mock.calls[0][1].otp).toBe("000042");
  });

  test("sendOtp_GuiThuLoi_XoaMaVaBao503KemLoiGoc", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(makeAccount("Kế toán"));
    mockLastOtp(null);
    ForgotPassword.create.mockResolvedValue({ _id: "otp-1" });
    emailService.send.mockRejectedValue(new Error("Gmail từ chối refresh token (invalid_grant)"));

    // Act
    const error = await authService.sendOtp(EMAIL).catch((e) => e);

    // Assert
    expect(error).toMatchObject({ status: 503, message: authService.EMAIL_FAILED });
    expect(error.cause.message).toContain("invalid_grant"); // để errorHandler ghi log
    expect(ForgotPassword.deleteOne).toHaveBeenCalledWith({ _id: "otp-1" });
  });
});

describe("AuthService.verifyOtp", () => {
  test("verifyOtp_DungMa_TangSoLanThuXoaMaVaTraTrue", async () => {
    // Arrange
    ForgotPassword.findOneAndUpdate.mockResolvedValue(otpRecord("123456", 1));
    ForgotPassword.deleteOne.mockResolvedValue({ deletedCount: 1 });

    // Act
    const result = await authService.verifyOtp(EMAIL, "123456");

    // Assert: chỉ lấy mã còn hạn, chưa quá 5 lần; tăng lần thử trong cùng lệnh
    expect(result).toBe(true);
    const [filter, update] = ForgotPassword.findOneAndUpdate.mock.calls[0];
    expect(filter.email).toBe(EMAIL);
    expect(filter.attempts).toEqual({ $lt: 5 });
    expect(filter.expireAt.$gt).toBeInstanceOf(Date);
    expect(update).toEqual({ $inc: { attempts: 1 } });
    expect(ForgotPassword.deleteOne).toHaveBeenCalledWith({ _id: "otp-1" });
  });

  test("verifyOtp_KhongCoMaHetHanHoacDaQua5Lan_Bao400", async () => {
    // Arrange
    ForgotPassword.findOneAndUpdate.mockResolvedValue(null);

    // Act + Assert
    await expect(authService.verifyOtp(EMAIL, "123456")).rejects.toMatchObject({ status: 400, message: authService.OTP_INVALID });
  });

  test("verifyOtp_SaiMaLanThu2_Bao400ChuaXoaMa", async () => {
    // Arrange
    ForgotPassword.findOneAndUpdate.mockResolvedValue(otpRecord("123456", 2));

    // Act + Assert
    await expect(authService.verifyOtp(EMAIL, "654321")).rejects.toMatchObject({ status: 400, message: authService.OTP_INVALID });
    expect(ForgotPassword.deleteOne).not.toHaveBeenCalled();
  });

  test("verifyOtp_SaiMaLanThu5_HuyMaVaBaoGuiMaMoi", async () => {
    // Arrange
    ForgotPassword.findOneAndUpdate.mockResolvedValue(otpRecord("123456", 5));

    // Act + Assert
    await expect(authService.verifyOtp(EMAIL, "654321")).rejects.toMatchObject({ status: 400, message: authService.OTP_TOO_MANY });
    expect(ForgotPassword.deleteOne).toHaveBeenCalledWith({ _id: "otp-1" });
  });

  test("verifyOtp_RequestKhacVuaDungMa_Bao400", async () => {
    // Arrange: hai request cùng gửi đúng mã, request này xóa sau nên deletedCount = 0
    ForgotPassword.findOneAndUpdate.mockResolvedValue(otpRecord("123456", 1));
    ForgotPassword.deleteOne.mockResolvedValue({ deletedCount: 0 });

    // Act + Assert
    await expect(authService.verifyOtp(EMAIL, "123456")).rejects.toMatchObject({ status: 400, message: authService.OTP_INVALID });
  });
});

describe("Phiên đặt lại mật khẩu", () => {
  test("createResetToken_TaiKhoanHoatDong_TokenHan10PhutChiChuaId", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    AccountAdmin.findOne.mockResolvedValue(account);

    // Act
    const token = await authService.createResetToken(EMAIL);

    // Assert: ký bằng JWT_SECRET + chuỗi băm mật khẩu hiện tại
    const payload = jwt.verify(token, TEST_SECRET + account.password);
    expect(payload.id).toBe(account.id);
    expect(payload.email).toBeUndefined();
    expect(payload.exp - payload.iat).toBe(10 * 60);
    expect(() => jwt.verify(token, TEST_SECRET)).toThrow(); // không dùng thay cookie đăng nhập được
  });

  test("createResetToken_TaiKhoanVuaBiKhoa_Bao403", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(authService.createResetToken(EMAIL)).rejects.toMatchObject({ status: 403 });
  });

  test("findAccountByResetToken_TokenHopLe_TraTaiKhoan", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    AccountAdmin.findOne.mockResolvedValue(account);
    const token = await authService.createResetToken(EMAIL);

    // Act
    const result = await authService.findAccountByResetToken(token);

    // Assert
    expect(result).toBe(account);
    expect(AccountAdmin.findOne).toHaveBeenLastCalledWith({ _id: account.id, ...ACTIVE });
  });

  test("findAccountByResetToken_DaDoiMatKhau_TraNullDungMotLan", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    AccountAdmin.findOne.mockResolvedValue(account);
    const token = await authService.createResetToken(EMAIL);
    account.password = bcrypt.hashSync("MatKhauMoi1", 4); // vừa đặt lại mật khẩu

    // Act + Assert
    expect(await authService.findAccountByResetToken(token)).toBeNull();
  });

  test("findAccountByResetToken_CookieDangNhap_TraNull", async () => {
    // Arrange: token đăng nhập ký bằng JWT_SECRET, không phải phiên đặt lại
    const account = makeAccount("Kế toán");
    AccountAdmin.findOne.mockResolvedValue(account);
    const loginToken = jwt.sign({ id: account.id, email: account.email }, TEST_SECRET);

    // Act + Assert
    expect(await authService.findAccountByResetToken(loginToken)).toBeNull();
  });

  test("findAccountByResetToken_HetHan_TraNull", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    AccountAdmin.findOne.mockResolvedValue(account);
    const expired = jwt.sign({ id: account.id, exp: Math.floor(Date.now() / 1000) - 10 }, TEST_SECRET + account.password);

    // Act + Assert
    expect(await authService.findAccountByResetToken(expired)).toBeNull();
  });

  test.each([
    [undefined],
    ["chuoi-rac"],
    [jwt.sign({ id: { $ne: null } }, "x")],
    [jwt.sign({ id: "1 OR 1=1" }, "x")]
  ])("findAccountByResetToken_TokenRacHoacIdSai_TraNullKhongTruyVan (%#)", async (token) => {
    // Act + Assert
    expect(await authService.findAccountByResetToken(token)).toBeNull();
    expect(AccountAdmin.findOne).not.toHaveBeenCalled();
  });
});

describe("AuthService.resetPassword", () => {
  test("resetPassword_TaiKhoanHoatDong_LuuMatKhauDaBamVaNguoiSua", async () => {
    // Arrange
    const account = makeAccount("Kế toán");
    account.save = jest.fn().mockResolvedValue(account);
    AccountAdmin.findOne.mockResolvedValue(account);

    // Act
    const result = await authService.resetPassword(account.id, "MatKhauMoi1");

    // Assert
    expect(result).toBe(account);
    expect(account.password).toMatch(/^\$2[ab]\$10\$/);
    expect(await bcrypt.compare("MatKhauMoi1", account.password)).toBe(true);
    expect(account.updatedBy).toEqual(account._id);
    expect(account.save).toHaveBeenCalled();
  });

  test("resetPassword_TaiKhoanBiKhoa_Bao403", async () => {
    // Arrange
    AccountAdmin.findOne.mockResolvedValue(null);

    // Act + Assert
    await expect(authService.resetPassword("64b7f0a1c2d3e4f5a6b7c8d9", "MatKhauMoi1")).rejects.toMatchObject({ status: 403 });
  });
});
