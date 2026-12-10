// Unit test Joi schema lịch khởi hành (validates/departure.validate.js).
const departureValidate = require("../../validates/departure.validate");

const OPTIONS = { abortEarly: true, stripUnknown: true, convert: true };
const CITY = "64b7f0a1c2d3e4f5a6b7c901";
const body = (extra = {}) => ({
  departureDate: "2026-12-20", returnDate: "2026-12-22",
  priceAdult: "3990000", priceChildren: 2990000, priceBaby: 500000, seats: "20", locations: [CITY], ...extra
});

describe("departure.validate.create", () => {
  test("create_DuLieuDung_DoiKieuGanMacDinh", () => {
    // Act
    const { error, value } = departureValidate.create.validate(body({ priceNewAdult: "", stock: 999 }), OPTIONS);

    // Assert: stock gửi lên bị bỏ (server tự đặt stock = seats)
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ priceAdult: 3990000, seats: 20, priceNewAdult: null, meetingTime: "", note: "" });
    expect(value).not.toHaveProperty("stock");
    expect(value.outbound).toEqual({ type: "", code: "", departTime: "", arriveTime: "", from: "", to: "" });
  });

  test.each([
    [{ departureDate: "" }, "Vui lòng chọn ngày đi!"],
    [{ departureDate: "20/12/2026" }, "Ngày đi không hợp lệ!"],
    [{ priceAdult: 0 }, "Giá người lớn phải lớn hơn 0!"],
    [{ priceChildren: -1 }, "Giá trẻ em phải là số nguyên không âm!"],
    [{ priceAdult: 1500.5 }, "Giá người lớn phải là số nguyên không âm!"],
    [{ seats: 0 }, "Số chỗ phải lớn hơn 0!"],
    [{ seats: undefined }, "Vui lòng nhập tổng số chỗ!"],
    [{ locations: [] }, "Chọn ít nhất một điểm khởi hành!"],
    [{ meetingTime: "7h" }, "Giờ phải có dạng HH:mm, ví dụ 07:30!"],
    [{ outbound: { departTime: "25:00" } }, "Giờ phải có dạng HH:mm, ví dụ 07:30!"]
  ])("create_DuLieuSai %#_BaoDungCau", (extra, message) => {
    // Act
    const { error } = departureValidate.create.validate(body(extra), OPTIONS);

    // Assert
    expect(error.details[0].message).toBe(message);
  });

  test("create_RepeatUntilRong_BoQua", () => {
    // Act
    const { value } = departureValidate.create.validate(body({ repeatUntil: "" }), OPTIONS);

    // Assert
    expect(value).not.toHaveProperty("repeatUntil");
  });
});

describe("departure.validate.update", () => {
  test("update_GuiKemNgayDi_BiBoKhongDoiNgay", () => {
    // Act
    const { error, value } = departureValidate.update.validate(body({ status: "closed" }), OPTIONS);

    // Assert: không đổi ngày đi, không tự đổi trạng thái qua form sửa
    expect(error).toBeUndefined();
    expect(value).not.toHaveProperty("departureDate");
    expect(value).not.toHaveProperty("status");
  });
});
