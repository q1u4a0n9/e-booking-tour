// Unit test helpers/tour-card.helper.js: thẻ tour lấy giá "từ", ngày đi, số chỗ từ lịch khởi hành (R04).
const { toTourCard, byFirstDate } = require("../../helpers/tour-card.helper");

const day = (text) => new Date(`${text}T00:00:00+07:00`);
const TOUR = { _id: "t1", name: "Sa Pa", slug: "sa-pa-sp001", avatar: "/a.jpg", time: "4 ngày 3 đêm", destination: "Sa Pa" };
const departure = (date, priceAdult, priceNewAdult = null, stock = 10) => ({ departureDate: day(date), priceAdult, priceNewAdult, stock });

describe("toTourCard", () => {
  test("toTourCard_NhieuLich_GiaTuLaThapNhatConChoCuaLichGanNhat", () => {
    // Arrange: lịch gần nhất đắt hơn lịch sau
    const departures = [
      departure("2026-12-22", 4090000, 3690000, 16),
      departure("2026-12-29", 3900000, 3500000, 12)
    ];

    // Act
    const card = toTourCard(TOUR, departures);

    // Assert
    expect(card).toMatchObject({ price: 3500000, oldPrice: 3900000, saving: 400000, discount: 10, stock: 16, slug: "sa-pa-sp001" });
    expect(card.firstDate).toEqual(day("2026-12-22"));
  });

  test("toTourCard_KhongGiamGia_OldPriceNullVaGiam0", () => {
    // Act
    const card = toTourCard(TOUR, [departure("2026-12-22", 2700000)]);

    // Assert
    expect(card).toMatchObject({ price: 2700000, oldPrice: null, saving: 0, discount: 0 });
  });

  test("toTourCard_5Lich_HienToiDa3NgayVaDemPhanConLai", () => {
    // Arrange
    const departures = ["2026-12-22", "2026-12-29", "2027-01-05", "2027-01-12", "2027-01-19"].map((date) => departure(date, 1000));

    // Act
    const card = toTourCard(TOUR, departures);

    // Assert
    expect(card.dates).toHaveLength(3);
    expect(card.moreDates).toBe(2);
  });

  test("toTourCard_ChuaCoLich_GiaNullKhongLoi", () => {
    // Act
    const card = toTourCard(TOUR);

    // Assert
    expect(card).toMatchObject({ price: null, oldPrice: null, stock: 0, firstDate: null, dates: [], moreDates: 0 });
  });
});

describe("byFirstDate", () => {
  test("byFirstDate_CoTourChuaCoLich_DiSomTruocChuaCoLichNamCuoi", () => {
    // Arrange
    const cards = [{ id: "khong-lich", firstDate: null }, { id: "muon", firstDate: day("2027-01-05") }, { id: "som", firstDate: day("2026-12-22") }];

    // Act
    const result = cards.sort(byFirstDate).map((card) => card.id);

    // Assert
    expect(result).toEqual(["som", "muon", "khong-lich"]);
  });
});
