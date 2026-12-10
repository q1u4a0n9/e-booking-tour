// Unit test cho Joi schema tài khoản nhân viên (UC24).
const accountValidate = require("../../validates/account.validate");

const ROLE_ID = "6b1a7005b4c6817fe7c85a01";
const valid = { fullName: "Lê Thu Hà", email: "Ha@X.Test", phone: "0901000002", password: "abc123", role: ROLE_ID };

describe("accountValidate.create", () => {
  test("create_DuLieuDung_ChuanHoaVaMacDinhHoatDong", () => {
    // Act
    const { error, value } = accountValidate.create.validate({ ...valid, createdBy: "x" }, { stripUnknown: true });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ ...valid, email: "ha@x.test", status: "active" });
  });

  test.each([
    [{ fullName: "" }, "Vui lòng nhập họ tên!"],
    [{ email: "abc" }, "Email không đúng định dạng!"],
    [{ phone: "12345" }, "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0!"],
    [{ password: "12345" }, "Mật khẩu phải có ít nhất 6 ký tự!"],
    [{ role: "" }, "Vui lòng chọn nhóm quyền!"],
    [{ role: { $ne: null } }, "Vui lòng chọn nhóm quyền!"],
    [{ status: "initial" }, "Trạng thái không hợp lệ!"]
  ])("create_Sai %j_BaoLoiTiengViet", (change, message) => {
    // Act
    const { error } = accountValidate.create.validate({ ...valid, ...change });

    // Assert (UC24 luồng 3a)
    expect(error.details[0].message).toBe(message);
  });
});

describe("accountValidate.update", () => {
  test("update_ChiGuiTrangThai_HopLe", () => {
    // Act: nút Khóa chỉ gửi status
    const { error, value } = accountValidate.update.validate({ status: "inactive" });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ status: "inactive" });
  });

  test("update_GuiMatKhau_BiBoQua", () => {
    // Act: không đổi mật khẩu người khác qua form sửa
    const { value } = accountValidate.update.validate({ fullName: "Hà", password: "moi123" }, { stripUnknown: true });

    // Assert
    expect(value).toEqual({ fullName: "Hà" });
  });

  test("update_RongTrong_BaoLoi", () => {
    // Act
    const { error } = accountValidate.update.validate({});

    // Assert
    expect(error.details[0].message).toBe("Không có thông tin nào để lưu!");
  });
});
