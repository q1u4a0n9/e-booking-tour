// Unit test Joi schema hồ sơ cá nhân, đổi mật khẩu (UC13), chạy với cùng tùy chọn của middleware validate.
const profileValidate = require("../../validates/profile.validate");

const OPTIONS = { abortEarly: true, stripUnknown: true, convert: true };

describe("profileValidate.edit", () => {
  test("edit_GuiKemRoleStatusEmail_BiBoDi", () => {
    // Act
    const { error, value } = profileValidate.edit.validate(
      { fullName: "  Lê Thu Hà ", phone: "0912345678", role: "64b7f0a1c2d3e4f5a6b7c8d9", status: "inactive", email: "x@y.vn" }, OPTIONS);

    // Assert: UC13 luồng 3b
    expect(error).toBeUndefined();
    expect(value).toEqual({ fullName: "Lê Thu Hà", phone: "0912345678" });
  });

  test.each([
    [{ phone: "0912345678" }, "Vui lòng nhập họ tên!"],
    [{ fullName: "   " }, "Vui lòng nhập họ tên!"],
    [{ fullName: "Lê Thu Hà", phone: "12345" }, "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0!"]
  ])("edit_DuLieuSai_BaoLoi (%#)", (body, message) => {
    // Act
    const { error } = profileValidate.edit.validate(body, OPTIONS);

    // Assert
    expect(error.message).toBe(message);
  });

  test("edit_KhongGuiSoDienThoai_MacDinhRong", () => {
    // Act
    const { value } = profileValidate.edit.validate({ fullName: "Lê Thu Hà" }, OPTIONS);

    // Assert
    expect(value.phone).toBe("");
  });
});

describe("profileValidate.changePassword", () => {
  test.each([
    [{ newPassword: "123456", confirmPassword: "123456" }, "Vui lòng nhập mật khẩu hiện tại!"],
    [{ currentPassword: "cu", newPassword: "12345", confirmPassword: "12345" }, "Mật khẩu ít nhất 6 ký tự!"],
    [{ currentPassword: "cu", newPassword: "123456", confirmPassword: "654321" }, "Hai mật khẩu chưa khớp!"],
    [{ currentPassword: { $ne: "" }, newPassword: "123456", confirmPassword: "123456" }, "Vui lòng nhập mật khẩu hiện tại!"]
  ])("changePassword_DuLieuSai_BaoLoi (%#)", (body, message) => {
    // Act
    const { error } = profileValidate.changePassword.validate(body, OPTIONS);

    // Assert
    expect(error.message).toBe(message);
  });

  test("changePassword_HopLe_GiuDuBaTruong", () => {
    // Act
    const { error, value } = profileValidate.changePassword.validate({ currentPassword: "cu", newPassword: "MatKhau1", confirmPassword: "MatKhau1" }, OPTIONS);

    // Assert
    expect(error).toBeUndefined();
    expect(Object.keys(value)).toEqual(["currentPassword", "newPassword", "confirmPassword"]);
  });
});
