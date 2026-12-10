// Unit test cho Joi schema đăng nhập và middleware validate.
const authValidate = require("../../validates/auth.validate");
const { validate } = require("../../middlewares/validate.middleware");

const run = (body) => {
  const req = { body };
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  const next = jest.fn();
  validate(authValidate.login)(req, res, next);
  return { req, res, next };
};

describe("validate(authValidate.login)", () => {
  test("login_DuLieuDung_LamSachRoiNext", () => {
    // Act
    const { req, next } = run({ email: "  BanHang@X.Test ", password: "abc123", isAdmin: true });

    // Assert: email chữ thường, bỏ khoảng trắng, bỏ trường thừa, rememberPassword mặc định false
    expect(next).toHaveBeenCalled();
    expect(req.body).toEqual({ email: "banhang@x.test", password: "abc123", rememberPassword: false });
  });

  test("login_EmailSaiDinhDang_Tra400CauTiengViet", () => {
    // Act
    const { res, next } = run({ email: "abc", password: "abc123" });

    // Assert
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ code: "error", message: "Email không đúng định dạng!" });
  });

  test("login_MatKhauLaObjectNoSql_BiChan", () => {
    // Act: kiểu tấn công { "$ne": "" } để khớp mọi bản ghi (Y4)
    const { res, next } = run({ email: "a@b.vn", password: { $ne: "" } });

    // Assert
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test("login_ThieuMatKhau_BaoVuiLongNhap", () => {
    // Act
    const { res } = run({ email: "a@b.vn" });

    // Assert
    expect(res.json).toHaveBeenCalledWith({ code: "error", message: "Vui lòng nhập mật khẩu!" });
  });

  test.each([
    ["/admin/tour/list", "/admin/tour/list"],
    ["/admin/order/list?due=overdue", "/admin/order/list?due=overdue"],
    ["//evil.com", ""],
    ["https://evil.com/admin", ""],
    ["/admin//evil.com", ""],
    ["/admin/\\evil", ""]
  ])("login_Next%s_ChiGiuDuongDanTrongAdmin", (input, expected) => {
    // Act
    const { req, next } = run({ email: "a@b.vn", password: "x", next: input });

    // Assert: đường dẫn lạ bị bỏ, không báo lỗi (chống chuyển hướng sang trang lạ)
    expect(next).toHaveBeenCalled();
    expect(req.body.next || "").toBe(expected);
  });
});

describe("forgotPassword, otpPassword, resetPassword (UC12)", () => {
  const { forgotPassword, otpPassword, resetPassword } = require("../../validates/auth.validate");

  test("forgotPassword_EmailHoaCoKhoangTrang_ChuanHoaChuThuong", () => {
    // Act
    const { error, value } = forgotPassword.validate({ email: "  KeToan@TravelxHunter.test " });

    // Assert
    expect(error).toBeUndefined();
    expect(value.email).toBe("ketoan@travelxhunter.test");
  });

  test.each([
    ["12345", "Mã OTP gồm 6 chữ số!"],
    ["12a456", "Mã OTP gồm 6 chữ số!"],
    ["", "Vui lòng nhập mã OTP!"],
    [{ $ne: "" }, "Mã OTP gồm 6 chữ số!"]
  ])("otpPassword_MaSai %p_BaoLoi", (otp, message) => {
    // Act
    const { error } = otpPassword.validate({ email: "a@b.vn", otp });

    // Assert
    expect(error.message).toBe(message);
  });

  test("otpPassword_Ma6SoCoKhoangTrang_BoKhoangTrang", () => {
    // Act
    const { error, value } = otpPassword.validate({ email: "a@b.vn", otp: " 012345 " });

    // Assert
    expect(error).toBeUndefined();
    expect(value.otp).toBe("012345");
  });

  test.each([
    [{ password: "12345", confirmPassword: "12345" }, "Mật khẩu ít nhất 6 ký tự!"],
    [{ password: "123456", confirmPassword: "1234567" }, "Hai mật khẩu chưa khớp!"],
    [{ password: "123456" }, "Vui lòng nhập lại mật khẩu!"],
    [{ confirmPassword: "123456" }, "Vui lòng nhập mật khẩu mới!"]
  ])("resetPassword_DuLieuSai_BaoLoi (%#)", (body, message) => {
    // Act
    const { error } = resetPassword.validate(body);

    // Assert
    expect(error.message).toBe(message);
  });

  test("resetPassword_HaiMatKhauKhop_HopLe", () => {
    // Act
    const { error } = resetPassword.validate({ password: "MatKhau1", confirmPassword: "MatKhau1" });

    // Assert
    expect(error).toBeUndefined();
  });
});
