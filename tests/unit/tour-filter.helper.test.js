// Unit test helpers/tour-filter.helper.js: đọc bộ lọc từ địa chỉ trang, chống NoSQL injection (Y4) và RegExp lỗi (Y1).
const { parseTourFilter, destinationFilter } = require("../../helpers/tour-filter.helper");
const { parseDateVN } = require("../../helpers/date.helper");

const NOW = new Date("2026-12-12T03:00:00Z");
const CITY = "64b7f0a1c2d3e4f5a6b7c901";

describe("parseTourFilter", () => {
  test("parseTourFilter_DuTieuChi_EpDungKieu", () => {
    // Act
    const { criteria, values, sort } = parseTourFilter({ from: CITY, to: " Sa Pa ", date: "2026-12-20", guests: "4", price: "3000000-5999999", sort: "price-asc" }, NOW);

    // Assert
    expect(criteria).toEqual({ locationId: CITY, date: parseDateVN("2026-12-20"), guests: 4, price: [3000000, 5999999] });
    expect(values).toMatchObject({ to: "Sa Pa", date: "2026-12-20", guests: "4", sort: "price-asc" });
    expect(sort).toBe("price-asc");
  });

  test("parseTourFilter_GiaTriLaObject_BoQuaKhongChenToanTuMongo", () => {
    // Arrange: Express đọc ?guests[$gt]=0&from[$ne]=x thành object
    const query = { guests: { $gt: "0" }, from: { $ne: "x" }, to: { $regex: ".*" }, price: ["1", "2"], date: {}, category: { $ne: "" }, sort: { a: 1 } };

    // Act
    const { criteria, to, values, sort } = parseTourFilter(query, NOW);

    // Assert
    expect(criteria).toEqual({});
    expect(to).toBe("");
    expect(values.category).toBe("");
    expect(sort).toBe("date");
  });

  test.each([
    ["NgayDaQua", { date: "2026-12-01" }], ["NgayKhongCoThat", { date: "2027-02-31" }], ["SoKhachAm", { guests: "-1" }],
    ["GiaNguoc", { price: "5-1" }], ["DiemDiSaiDang", { from: "abc" }]
  ])("parseTourFilter_%s_BoQua", (name, query) => {
    // Act + Assert
    expect(parseTourFilter(query, NOW).criteria).toEqual({});
  });

  test("parseTourFilter_QuaMuoiKhach_LayToiDa10", () => {
    // Act + Assert: R11
    expect(parseTourFilter({ guests: "50" }, NOW).criteria.guests).toBe(10);
  });
});

describe("destinationFilter", () => {
  const matches = (text, tour) => destinationFilter(text).$or.some((c) => Object.entries(c).some(([field, regex]) => regex.test(tour[field])));
  const DA_NANG = { name: "Đà Nẵng – Hội An", destination: "Đà Nẵng", slug: "da-nang-hoi-an-dn001" };
  const SA_PA = { name: "Sa Pa – Chinh phục nóc nhà", destination: "Sa Pa", slug: "sa-pa-chinh-phuc-noc-nha-sp001" };

  test("destinationFilter_KyTuDacBiet_KhongLamLoiRegExp", () => {
    // Act + Assert: gõ "(" (Y1)
    expect(() => destinationFilter("(")).not.toThrow();
    expect(matches(".*", SA_PA)).toBe(false);
  });

  test("destinationFilter_GoKhongDau_VanTimThay", () => {
    // Act + Assert
    expect(matches("da nang", DA_NANG)).toBe(true);
    expect(matches("đà nẵng", DA_NANG)).toBe(true);
    expect(matches("uc", SA_PA)).toBe(false); // không khớp giữa chữ "phuc"
  });

  test("destinationFilter_DeTrong_KhongLoc", () => {
    // Act + Assert
    expect(destinationFilter("")).toEqual({});
  });
});
