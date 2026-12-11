// Unit test model Tour + ScheduleDay (CLS-01). Không cần MongoDB.
const mongoose = require("mongoose");
const Tour = require("../../models/tour.model");

const valid = () => ({
  code: "hg001",
  name: "Hà Giang 3N2Đ",
  slug: "ha-giang-3n2d-hg001",
  categoryId: new mongoose.Types.ObjectId(),
  locations: [new mongoose.Types.ObjectId()],
  schedules: [{ day: 1, title: "Ngày 1: Hà Nội – Hà Giang" }]
});

describe("Tour", () => {
  test("validate_DuTruongBatBuoc_KhongLoiVaMaVietHoa", () => {
    // Arrange
    const tour = new Tour(valid());

    // Act + Assert
    expect(tour.validateSync()).toBeUndefined();
    expect(tour.code).toBe("HG001");
    expect(tour.domestic).toBe(true);
  });

  test("schema_KhongCoTruongGiaSoChoNgayDi_TachSangDeparture", () => {
    // Act
    const paths = Object.keys(Tour.schema.paths);

    // Assert: R04, R05
    ["priceAdult", "stockAdult", "seats", "stock", "departureDate"].forEach((field) => {
      expect(paths).not.toContain(field);
    });
  });

  test("validate_KhongCoNgayLichTrinh_BaoLoi", () => {
    // Arrange
    const tour = new Tour({ ...valid(), schedules: [] });

    // Act + Assert
    expect(tour.validateSync().errors.schedules.message).toBe("Cần ít nhất một ngày lịch trình");
  });

  test("validate_KhongCoDiemKhoiHanh_BaoLoi", () => {
    // Arrange
    const tour = new Tour({ ...valid(), locations: [] });

    // Act + Assert
    expect(tour.validateSync().errors.locations).toBeDefined();
  });

  test("validate_NgayLichTrinhThieuTieuDe_BaoLoi", () => {
    // Arrange
    const tour = new Tour({ ...valid(), schedules: [{ day: 1, title: "" }] });

    // Act + Assert
    expect(tour.validateSync().errors["schedules.0.title"]).toBeDefined();
  });

  test.each([
    ["active", false, true],
    ["inactive", false, false],
    ["active", true, false]
  ])("isActive_TrangThai %s_DaXoa %s_Tra %s", (status, deleted, expected) => {
    // Arrange
    const tour = new Tour({ ...valid(), status, deleted });

    // Act + Assert
    expect(tour.isActive()).toBe(expected);
  });
});
