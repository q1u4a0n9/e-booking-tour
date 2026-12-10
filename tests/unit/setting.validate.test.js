// Unit test Joi schema thông tin website (validates/setting.validate.js, UC26).
const settingValidate = require("../../validates/setting.validate");

const OPTIONS = { abortEarly: true, stripUnknown: true, convert: true };
const check = (body) => settingValidate.websiteInfo.validate(body, OPTIONS);

describe("setting.validate.websiteInfo", () => {
  test("websiteInfo_DuThongTinChuyenKhoan_ChuTaiKhoanVietHoa", () => {
    // Act
    const { error, value } = check({
      websiteName: " TravelxHunter ", phone: "1900 1234", email: "HoTro@TravelxHunter.test",
      bankName: "Vietcombank", bankAccount: "0123456789", bankOwner: "cong ty travelxhunter", sakuraEffect: true
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ websiteName: "TravelxHunter", email: "hotro@travelxhunter.test", bankOwner: "CONG TY TRAVELXHUNTER", address: "" });
    expect(value).not.toHaveProperty("sakuraEffect");
  });

  test.each([
    [{ websiteName: "" }, "Vui lòng nhập tên website!"],
    [{ websiteName: "TX", phone: "1900-abc" }, "Số điện thoại chỉ gồm chữ số, dấu cách, dấu chấm!"],
    [{ websiteName: "TX", email: "khong-phai-email" }, "Email không đúng định dạng!"],
    [{ websiteName: "TX", bankName: "Ngân hàng X", bankAccount: "0123456789", bankOwner: "A" }, "Vui lòng chọn ngân hàng trong danh sách!"],
    [{ websiteName: "TX", bankName: "Vietcombank", bankAccount: "0123 456", bankOwner: "A" }, "Số tài khoản gồm 6–20 chữ số!"],
    [{ websiteName: "TX", bankName: "Vietcombank", bankAccount: "0123456789", bankOwner: "Công ty" }, "Chủ tài khoản viết chữ in hoa không dấu, ví dụ CONG TY TRAVELXHUNTER!"],
    [{ websiteName: "TX", bankName: "Vietcombank" }, "Vui lòng nhập đủ ngân hàng, số tài khoản và chủ tài khoản (hoặc để trống cả ba)!"]
  ])("websiteInfo_DuLieuSai %#_BaoDungCau", (body, message) => {
    // Act
    const { error } = check(body);

    // Assert
    expect(error.details[0].message).toBe(message);
  });

  test("websiteInfo_DeTrongCaBaTruongNganHang_HopLe", () => {
    // Act + Assert
    expect(check({ websiteName: "TravelxHunter" }).error).toBeUndefined();
  });
});
