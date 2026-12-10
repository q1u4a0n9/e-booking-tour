// Unit test cho script seed: thay model City bằng bản giả, kiểm tra lệnh gửi xuống CSDL.
jest.mock("../../models/city.model", () => ({
  bulkWrite: jest.fn()
}));

const City = require("../../models/city.model");
const { CITIES, seedCities } = require("../../scripts/seed");

describe("seedCities", () => {
  test("seedCities_ChayLanDau_UpsertTheoTenChoMoiThanhPho", async () => {
    // Arrange
    City.bulkWrite.mockResolvedValue({ upsertedCount: CITIES.length });

    // Act
    const added = await seedCities();

    // Assert: mỗi thành phố một lệnh upsert, chỉ ghi khi chưa có ($setOnInsert)
    const operations = City.bulkWrite.mock.calls[0][0];
    expect(operations).toHaveLength(CITIES.length);
    expect(operations[0]).toEqual({
      updateOne: {
        filter: { name: "Hà Nội" },
        update: { $setOnInsert: { name: "Hà Nội" } },
        upsert: true
      }
    });
    expect(added).toBe(CITIES.length);
  });

  test("seedCities_ChayLanHai_KhongThemBanGhiNao", async () => {
    // Arrange: mọi thành phố đã có sẵn
    City.bulkWrite.mockResolvedValue({ upsertedCount: 0 });

    // Act
    const added = await seedCities();

    // Assert
    expect(added).toBe(0);
  });

  test("CITIES_DanhSachThanhPho_KhongTrungTen", () => {
    // Assert: tên trùng sẽ vi phạm index unique của City
    expect(new Set(CITIES).size).toBe(CITIES.length);
  });
});
