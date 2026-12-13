// Unit test Joi đặt tour (validates/order.validate.js, UC04 bước 4; R11, R12). Chỉ lấy trường cho phép (Y4, mass assignment).
const { create } = require("../../validates/order.validate");

const ID = "64b7f0a1c2d3e4f5a6b7ca01";
const valid = (extra = {}) => ({
  fullName: " Nguyễn Văn An ", phone: "0912 345 678", email: "An@Example.com",
  paymentMethod: "bank", paymentType: "deposit", agreedTerms: true,
  items: [{ departureId: ID, locationFrom: ID, adult: 2 }],
  ...extra
});
const check = (data) => create.validate(data, { abortEarly: true, stripUnknown: true, convert: true });

describe("order.validate.create", () => {
  test("create_HopLe_LamSachVaGiaTriMacDinh", () => {
    // Act
    const { error, value } = check(valid({ total: 1, status: "paid", items: [{ departureId: ID, adult: "2", priceAdult: 1 }] }));

    // Assert: bỏ khoảng trắng SĐT, email chữ thường; giá, tổng tiền, trạng thái gửi kèm bị bỏ
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ fullName: "Nguyễn Văn An", phone: "0912345678", email: "an@example.com", passengerInfoLater: false, passengers: [], address: "", note: "" });
    expect(value.items).toEqual([{ departureId: ID, locationFrom: "", adult: 2, children: 0, baby: 0 }]);
    expect(value.total).toBeUndefined();
    expect(value.status).toBeUndefined();
  });

  test.each([
    ["SdtSai", { phone: "123" }, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"],
    ["EmailSai", { email: "abc" }, "Email chưa đúng định dạng"],
    ["ChuaDongY", { agreedTerms: false }, "Cần đồng ý Điều khoản và Chính sách hủy tour"],
    ["PhuongThucLa", { paymentMethod: "momo" }, "Chọn phương thức thanh toán"],
    ["KhongCoDong", { items: [] }, "Chưa có lịch nào được chọn để đặt"],
    ["KhongCoNguoiLon", { items: [{ departureId: ID, adult: 0 }] }, "Mỗi tour cần ít nhất 1 người lớn"],
    ["MaLichLaObject", { items: [{ departureId: { $ne: null }, adult: 1 }] }, "Dữ liệu đặt tour không hợp lệ"],
    ["TrungLich", { items: [{ departureId: ID, adult: 1 }, { departureId: ID.toUpperCase(), adult: 1 }] }, "Dữ liệu đặt tour không hợp lệ"],
    ["HoTenTrong", { fullName: "  " }, "Nhập họ và tên người liên hệ"],
    ["CccdSai", { passengers: [{ departureId: ID, type: "adult", fullName: "A", gender: "male", birthday: "1990-01-01", idNumber: "12345" }] }, "CCCD gồm 12 chữ số"],
    ["NgaySinhSai", { passengers: [{ departureId: ID, type: "adult", fullName: "A", gender: "male", birthday: "01/01/1990" }] }, "Ngày sinh hành khách không hợp lệ"],
    ["LoaiKhachLa", { passengers: [{ departureId: ID, type: "children", fullName: "A", gender: "male", birthday: "2018-01-01" }] }, "Dữ liệu đặt tour không hợp lệ"]
  ])("create_%s_BaoLoiTiengViet", (name, extra, message) => {
    // Act
    const { error } = check(valid(extra));

    // Assert
    expect(error.details[0].message).toContain(message);
  });
});
