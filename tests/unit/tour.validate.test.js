// Unit test Joi schema tour (validates/tour.validate.js).
const tourValidate = require("../../validates/tour.validate");

const OPTIONS = { abortEarly: true, stripUnknown: true, convert: true };
const CAT = "64b7f0a1c2d3e4f5a6b7c801";
const CITY = "64b7f0a1c2d3e4f5a6b7c901";
const body = (extra = {}) => ({
  code: "hg001", name: "Hà Giang 3N2Đ", categoryId: CAT, locations: [CITY],
  schedules: [{ title: "Ngày 1", description: "<p>Đi</p>" }], ...extra
});

describe("tour.validate.create", () => {
  test("create_DuLieuDung_MaVietHoaGanMacDinh", () => {
    // Act
    const { error, value } = tourValidate.create.validate(body({ position: "", priceAdult: 5000000 }), OPTIONS);

    // Assert: giá gửi kèm bị bỏ (tour không còn giá)
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ code: "HG001", position: 0, status: "active", domestic: true, destination: "", information: "" });
    expect(value).not.toHaveProperty("priceAdult");
  });

  test.each([
    [{ code: "h" }, "Mã tour gồm 3–10 chữ in hoa hoặc số!"],
    [{ code: "HG-001" }, "Mã tour gồm 3–10 chữ in hoa hoặc số!"],
    [{ code: "" }, "Vui lòng nhập mã tour!"],
    [{ name: " " }, "Vui lòng nhập tên tour!"],
    [{ categoryId: "" }, "Vui lòng chọn danh mục!"],
    [{ locations: [] }, "Chọn ít nhất một điểm khởi hành!"],
    [{ locations: [{ $ne: null }] }, "Điểm khởi hành không hợp lệ!"],
    [{ schedules: [] }, "Cần ít nhất một ngày lịch trình!"],
    [{ schedules: [{ title: "" }] }, "Mỗi ngày lịch trình cần có tiêu đề!"]
  ])("create_DuLieuSai %#_BaoDungCau", (extra, message) => {
    // Act
    const { error } = tourValidate.create.validate(body(extra), OPTIONS);

    // Assert
    expect(error.details[0].message).toBe(message);
  });

  test("create_QuaMuoiAnh_BaoLoi", () => {
    // Act
    const { error } = tourValidate.create.validate(body({ images: Array(11).fill("new") }), OPTIONS);

    // Assert
    expect(error.details[0].message).toBe("Tối đa 10 ảnh!");
  });
});

describe("tour.validate.update", () => {
  test("update_GuiKemMaTour_BiBoKhongDoiMa", () => {
    // Act
    const { error, value } = tourValidate.update.validate(body({ code: "KHAC01" }), OPTIONS);

    // Assert
    expect(error).toBeUndefined();
    expect(value).not.toHaveProperty("code");
  });
});
