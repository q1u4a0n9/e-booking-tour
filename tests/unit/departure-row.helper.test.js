// Unit test helpers/departure-row.helper.js: nhãn và giá của một lịch khởi hành hiện cho khách (UC02).
const { toDepartureRow, groupByMonth } = require("../../helpers/departure-row.helper");

const NOW = new Date("2026-12-12T03:00:00Z");
const day = (text) => new Date(`${text}T00:00:00+07:00`);
const departure = (fields = {}, bookable = true) => ({
  _id: "d1", code: "SP001-221226", departureDate: day("2026-12-22"), returnDate: day("2026-12-25"), bookingDeadline: day("2026-12-19"),
  stock: 16, status: "open", priceAdult: 3900000, priceNewAdult: 3500000, priceChildren: 2200000, priceBaby: 1800000,
  locations: [{ _id: "hn", name: "Hà Nội" }], isBookable: () => bookable, ...fields
});

describe("toDepartureRow", () => {
  test("toDepartureRow_ConNhanDat_CoGiaBaLoaiKhachVaThang", () => {
    // Act
    const row = toDepartureRow(departure(), NOW);

    // Assert
    expect(row).toMatchObject({
      id: "d1", month: "2026-12", bookable: true, stock: 16,
      prices: { adult: { price: 3500000, oldPrice: 3900000 }, children: { price: 2200000, oldPrice: null }, baby: { price: 1800000, oldPrice: null } },
      locations: [{ id: "hn", name: "Hà Nội" }]
    });
  });

  test.each([
    ["ConNhieuCho", { stock: 16 }, true, "Còn 16 chỗ", "green"],
    ["ConItCho", { stock: 3 }, true, "Còn 3 chỗ", "orange"],
    ["HetCho", { status: "full", stock: 0 }, false, "Hết chỗ", "red"],
    ["DaChotDoan", { status: "closed" }, false, "Đã chốt đoàn", "blue"],
    ["DaHuy", { status: "cancelled" }, false, "Đã hủy", "gray"],
    ["QuaHanNhanDat", { status: "open", stock: 5 }, false, "Hết hạn đặt", "gray"]
  ])("toDepartureRow_%s_NhanDung", (name, fields, bookable, text, color) => {
    // Act + Assert
    expect(toDepartureRow(departure(fields, bookable), NOW).badge).toEqual({ text, color });
  });

  test("toDepartureRow_DauThangGioVietNam_TinhDungThang", () => {
    // Arrange: 00:00 ngày 1/1 giờ Việt Nam vẫn là 31/12 theo UTC
    const row = toDepartureRow(departure({ departureDate: day("2027-01-01") }), NOW);

    // Assert
    expect(row.month).toBe("2027-01");
  });
});

describe("groupByMonth", () => {
  test("groupByMonth_NhieuLich_DemTheoThangGiuThuTu", () => {
    // Act
    const months = groupByMonth([{ month: "2026-12" }, { month: "2026-12" }, { month: "2027-01" }]);

    // Assert
    expect(months).toEqual([{ key: "2026-12", label: "12/2026", count: 2 }, { key: "2027-01", label: "01/2027", count: 1 }]);
  });
});
