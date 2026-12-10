// Unit test cho pick: chỉ giữ các trường được phép (chống gán thừa trường).
const { pick } = require("../../helpers/object.helper");

describe("pick", () => {
  test("pick_BodyCoTruongLa_ChiGiuTruongDuocPhep", () => {
    // Arrange: kẻ gian tự thêm total và deleted vào dữ liệu gửi lên
    const body = { fullName: "Nguyễn Văn A", phone: "0912345678", total: 1, deleted: true };

    // Act
    const result = pick(body, ["fullName", "phone", "email"]);

    // Assert
    expect(result).toEqual({ fullName: "Nguyễn Văn A", phone: "0912345678" });
  });

  test("pick_GiaTriFalseHoacSo0_VanGiuLai", () => {
    // Arrange: chỉ bỏ trường undefined, không bỏ giá trị "falsy" hợp lệ
    const body = { passengerInfoLater: false, quantityBaby: 0 };

    // Act
    const result = pick(body, ["passengerInfoLater", "quantityBaby"]);

    // Assert
    expect(result).toEqual({ passengerInfoLater: false, quantityBaby: 0 });
  });

  test("pick_NguonUndefined_TraVeObjectRong", () => {
    // Act + Assert
    expect(pick(undefined, ["fullName"])).toEqual({});
  });
});
