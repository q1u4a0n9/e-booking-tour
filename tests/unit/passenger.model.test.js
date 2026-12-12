// Unit test model Passenger (CLS-01, bản Thiết kế mục 2.3, 2.4). Không cần MongoDB.
const mongoose = require("mongoose");
const Passenger = require("../../models/passenger.model");

const vn = (text) => new Date(`${text}T00:00:00+07:00`);
const valid = (extra = {}) => ({
  orderId: new mongoose.Types.ObjectId(),
  departureId: new mongoose.Types.ObjectId(),
  fullName: "Nguyễn Văn An",
  gender: "male",
  birthday: vn("1990-05-01"),
  type: "adult",
  ...extra
});

describe("Passenger", () => {
  test("validate_DuTruong_KhongLoiQuocTichMacDinh", () => {
    // Arrange
    const passenger = new Passenger(valid());

    // Act + Assert
    expect(passenger.validateSync()).toBeUndefined();
    expect(passenger.nationality).toBe("Việt Nam");
    expect(passenger.idNumber).toBe("");
  });

  test.each([
    ["GioiTinhLa", { gender: "x" }, "gender"],
    ["LoaiKhachLa", { type: "children" }, "type"],
    ["ThieuHoTen", { fullName: "" }, "fullName"],
    ["ThieuNgaySinh", { birthday: null }, "birthday"]
  ])("validate_%s_BaoLoi", (name, extra, path) => {
    // Act + Assert
    expect(new Passenger(valid(extra)).validateSync().errors[path]).toBeDefined();
  });

  test("ageGroup_TinhTheoNgayDi_R06", () => {
    // Arrange: sinh 21/12/2014, đi 20/12/2026 → còn 11 tuổi (trẻ em); đi 21/12/2026 → đủ 12 (người lớn)
    const passenger = new Passenger(valid({ birthday: vn("2014-12-21") }));

    // Act + Assert
    expect(passenger.ageGroup(vn("2026-12-20"))).toBe("child");
    expect(passenger.ageGroup(vn("2026-12-21"))).toBe("adult");
  });

  test("index_TheoLichVaTheoDon", () => {
    // Act + Assert: xuất danh sách đoàn theo lịch, xem hành khách của đơn (bản Thiết kế 2.4)
    expect(Passenger.schema.indexes().map(([fields]) => fields)).toEqual(expect.arrayContaining([{ departureId: 1 }, { orderId: 1 }]));
  });
});
