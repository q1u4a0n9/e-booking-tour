// Test API quên mật khẩu bằng OTP (UC12) bằng Supertest gọi thẳng app.js, đi qua đủ route → Joi
// → controller → AuthService. Giống phần Integration Test trong tài liệu của thầy: collection
// forgot-password thay bằng một "CSDL trong bộ nhớ" nhỏ (mảng records), tài khoản thay bằng bản giả,
// EmailService thay bằng hàm giả để đọc mã OTP trong thư.
jest.mock("../../models/account-admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../models/forgot-password.model", () => ({
  findOne: jest.fn(), deleteMany: jest.fn(), create: jest.fn(), findOneAndUpdate: jest.fn(), deleteOne: jest.fn()
}));
jest.mock("../../services/email.service", () => ({ send: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const AccountAdmin = require("../../models/account-admin.model");
const ForgotPassword = require("../../models/forgot-password.model");
const emailService = require("../../services/email.service");
const { TEST_SECRET, makeAccount, tokenCookie } = require("../helpers/admin-fixtures");

const NEW_PASSWORD = "MatKhauMoi1";
let account;
let records;

// CSDL giả cho collection forgot-password: đủ các lệnh AuthService dùng.
const useMemoryOtpStore = () => {
  records = [];
  let nextId = 1;
  ForgotPassword.findOne.mockImplementation(({ email }) => ({
    sort: async () => records.filter((r) => r.email === email).at(-1) || null
  }));
  ForgotPassword.deleteMany.mockImplementation(async ({ email }) => {
    records = records.filter((r) => r.email !== email);
  });
  ForgotPassword.create.mockImplementation(async (data) => {
    const record = { _id: `otp-${nextId++}`, createdAt: new Date(), ...data };
    records.push(record);
    return record;
  });
  ForgotPassword.findOneAndUpdate.mockImplementation(async (filter) => {
    const record = records.find((r) => r.email === filter.email && r.expireAt > filter.expireAt.$gt && r.attempts < filter.attempts.$lt);
    if (record) {
      record.attempts += 1;
    }
    return record || null;
  });
  ForgotPassword.deleteOne.mockImplementation(async ({ _id }) => {
    const before = records.length;
    records = records.filter((r) => r._id !== _id);
    return { deletedCount: before - records.length };
  });
};

// Tài khoản giả: findOne trả về theo email/_id; findOne(...).populate(...) dùng khi đăng nhập.
const useAccount = () => {
  account = makeAccount("Kế toán");
  account.save = jest.fn().mockResolvedValue(account);
  AccountAdmin.findOne.mockImplementation((filter) => {
    const match = (filter.email === account.email || filter._id === account.id) && account.status === "active" ? account : null;
    const result = Promise.resolve(match);
    result.populate = async () => match;
    return result;
  });
};

const otpInLastEmail = () => emailService.send.mock.calls.at(-1)[2].match(/>(\d{6})</)[1];
const cookieNamed = (res, name) => (res.headers["set-cookie"] || []).find((c) => c.startsWith(`${name}=`)) || "";

// Đi hết bước 1 và 2, trả cookie phiên tạm resetToken.
const passOtp = async () => {
  await request(app).post("/admin/account/forgot-password").send({ email: account.email });
  const res = await request(app).post("/admin/account/otp-password").send({ email: account.email, otp: otpInLastEmail() });
  return cookieNamed(res, "resetToken").split(";")[0];
};

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = TEST_SECRET;
  emailService.send.mockResolvedValue();
  useMemoryOtpStore();
  useAccount();
});

describe("GET /admin/account/forgot-password", () => {
  test("GET_ChuaDangNhap_HienForm3Buoc", async () => {
    // Act
    const res = await request(app).get("/admin/account/forgot-password");

    // Assert: 3 form như code mẫu, chỉ form bước 1 hiện; form đặt mật khẩu gửi POST nếu JS không chạy.
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/id="forgot-password-form"[^>]*data-step="1">/);
    expect(res.text).toMatch(/id="otp-password-form"[^>]*data-step="2" hidden>/);
    expect(res.text).toMatch(/id="reset-password-form" novalidate method="post" data-step="3" hidden>/);
    expect(res.text).toContain("just-validate@4.3.0");
    expect(res.text).toContain("hết hạn sau 5 phút");
    expect(res.text).toContain("/assets/js/admin/forgot-password.js");
  });

  test("GET_DaDangNhap_VaoThangTrangCuaMinh", async () => {
    // Act
    const res = await request(app).get("/admin/account/forgot-password").set("Cookie", tokenCookie(account));

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("/admin/dashboard");
  });
});

describe("POST /admin/account/forgot-password", () => {
  test("POST_EmailDung_GuiThuChuaMa6SoVaLuuBanBam", async () => {
    // Act
    const res = await request(app).post("/admin/account/forgot-password").send({ email: account.email });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.code).toBe("success");
    expect(emailService.send).toHaveBeenCalledWith(account.email, "Mã OTP đặt lại mật khẩu", expect.any(String));
    const otp = otpInLastEmail();
    expect(records).toHaveLength(1);
    expect(records[0].otp).not.toContain(otp);
  });

  test("POST_EmailSaiDinhDang_Tra400KhongGuiThu", async () => {
    // Act
    const res = await request(app).post("/admin/account/forgot-password").send({ email: "khong-phai-email" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Email không đúng định dạng!");
    expect(emailService.send).not.toHaveBeenCalled();
  });

  test("POST_TaiKhoanBiKhoa_Tra404KhongGuiThu", async () => {
    // Arrange
    account.status = "inactive";

    // Act
    const res = await request(app).post("/admin/account/forgot-password").send({ email: account.email });

    // Assert
    expect(res.status).toBe(404);
    expect(emailService.send).not.toHaveBeenCalled();
  });

  test("POST_GuiLaiNgay_Tra429", async () => {
    // Arrange
    await request(app).post("/admin/account/forgot-password").send({ email: account.email });

    // Act
    const res = await request(app).post("/admin/account/forgot-password").send({ email: account.email });

    // Assert
    expect(res.status).toBe(429);
    expect(res.body.message).toMatch(/^Vui lòng chờ \d+ giây rồi gửi lại mã$/);
    expect(emailService.send).toHaveBeenCalledTimes(1);
  });

  test("POST_GmailLoi_Tra503CauDeHieuVaChoGuiLaiNgay", async () => {
    // Arrange
    jest.spyOn(console, "error").mockImplementation(() => {});
    emailService.send.mockRejectedValueOnce(new Error("Gmail từ chối refresh token (invalid_grant)"));

    // Act
    const res = await request(app).post("/admin/account/forgot-password").send({ email: account.email });

    // Assert
    expect(res.status).toBe(503);
    expect(res.body.message).toBe("Không gửi được email, vui lòng thử lại sau");
    expect(res.body.message).not.toContain("invalid_grant");
    expect(records).toHaveLength(0);
    console.error.mockRestore();
  });
});

describe("POST /admin/account/otp-password", () => {
  test("POST_DungMa_DatCookiePhienTamHttpOnlyChoAccount", async () => {
    // Arrange
    await request(app).post("/admin/account/forgot-password").send({ email: account.email });

    // Act
    const res = await request(app).post("/admin/account/otp-password").send({ email: account.email, otp: otpInLastEmail() });

    // Assert
    expect(res.status).toBe(200);
    const cookie = cookieNamed(res, "resetToken");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Path=/admin/account");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Max-Age=600");
    expect(records).toHaveLength(0); // mã đã dùng bị xóa
  });

  test("POST_DungMaLanThuHai_Tra400MaChiDungMotLan", async () => {
    // Arrange
    await request(app).post("/admin/account/forgot-password").send({ email: account.email });
    const otp = otpInLastEmail();
    await request(app).post("/admin/account/otp-password").send({ email: account.email, otp });

    // Act
    const res = await request(app).post("/admin/account/otp-password").send({ email: account.email, otp });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Mã OTP không đúng hoặc đã hết hạn");
  });

  test("POST_Sai5Lan_HuyMaNhapDungCungKhongQua", async () => {
    // Arrange
    await request(app).post("/admin/account/forgot-password").send({ email: account.email });
    const otp = otpInLastEmail();
    const wrong = otp === "000000" ? "111111" : "000000";
    const messages = [];
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post("/admin/account/otp-password").send({ email: account.email, otp: wrong });
      messages.push(res.body.message);
    }

    // Act
    const res = await request(app).post("/admin/account/otp-password").send({ email: account.email, otp });

    // Assert
    expect(messages.slice(0, 4)).toEqual(Array(4).fill("Mã OTP không đúng hoặc đã hết hạn"));
    expect(messages[4]).toBe("Bạn đã nhập sai 5 lần, vui lòng gửi mã mới");
    expect(res.status).toBe(400);
    expect(cookieNamed(res, "resetToken")).toBe("");
  });

  test("POST_MaHetHan_Tra400", async () => {
    // Arrange
    await request(app).post("/admin/account/forgot-password").send({ email: account.email });
    records[0].expireAt = new Date(Date.now() - 1000);

    // Act
    const res = await request(app).post("/admin/account/otp-password").send({ email: account.email, otp: otpInLastEmail() });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Mã OTP không đúng hoặc đã hết hạn");
  });

  test("POST_MaKhongPhai6So_Tra400TuJoi", async () => {
    // Act
    const res = await request(app).post("/admin/account/otp-password").send({ email: account.email, otp: { $ne: "" } });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Mã OTP gồm 6 chữ số!");
    expect(ForgotPassword.findOneAndUpdate).not.toHaveBeenCalled();
  });
});

describe("POST /admin/account/reset-password", () => {
  test("POST_CoPhienTam_DoiMatKhauDangNhapLuonVaXoaPhienTam", async () => {
    // Arrange
    const resetCookie = await passOtp();

    // Act
    const res = await request(app).post("/admin/account/reset-password").set("Cookie", resetCookie)
      .send({ password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.redirect).toBe("/admin/dashboard");
    expect(account.save).toHaveBeenCalled();
    expect(await account.checkPassword(NEW_PASSWORD)).toBe(true);
    expect(cookieNamed(res, "token")).toContain("HttpOnly");
    expect(cookieNamed(res, "resetToken")).toMatch(/^resetToken=;/); // đã xóa
  });

  test("POST_DungLaiPhienTamSauKhiDoi_Tra401", async () => {
    // Arrange
    const resetCookie = await passOtp();
    await request(app).post("/admin/account/reset-password").set("Cookie", resetCookie)
      .send({ password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });

    // Act: kẻ xấu chép được cookie cũ, thử đổi lần nữa
    const res = await request(app).post("/admin/account/reset-password").set("Cookie", resetCookie)
      .send({ password: "KeXau123", confirmPassword: "KeXau123" });

    // Assert
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Phiên đặt lại mật khẩu đã hết hạn, vui lòng gửi lại mã OTP");
    expect(await account.checkPassword(NEW_PASSWORD)).toBe(true);
  });

  test("POST_KhongCoPhienTam_Tra401", async () => {
    // Act
    const res = await request(app).post("/admin/account/reset-password").send({ password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });

    // Assert
    expect(res.status).toBe(401);
    expect(account.save).not.toHaveBeenCalled();
  });

  test("POST_HaiMatKhauKhongKhop_Tra400ChuaDoi", async () => {
    // Arrange
    const resetCookie = await passOtp();

    // Act
    const res = await request(app).post("/admin/account/reset-password").set("Cookie", resetCookie)
      .send({ password: NEW_PASSWORD, confirmPassword: "KhacNhau1" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Hai mật khẩu chưa khớp!");
    expect(account.save).not.toHaveBeenCalled();
  });

  test("GET_DungPhienTamLamCookieDangNhap_VanBiChuyenVeDangNhap", async () => {
    // Arrange
    const resetCookie = await passOtp();
    const asLoginCookie = resetCookie.replace(/^resetToken=/, "token=");

    // Act
    const res = await request(app).get("/admin/dashboard").set("Cookie", asLoginCookie);

    // Assert
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^\/admin\/account\/login/);
  });
});
