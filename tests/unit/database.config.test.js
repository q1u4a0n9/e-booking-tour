// Unit test config/database.js: syncIndexes cập nhật index lúc khởi động. Model giả.
const database = require("../../config/database");

const model = (syncIndexes) => ({ modelName: "Departure", syncIndexes });

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  console.log.mockRestore();
  console.error.mockRestore();
});

describe("database.syncIndexes", () => {
  test("syncIndexes_CoIndexCu_CapNhatVaGhiLog", async () => {
    // Arrange
    const syncIndexes = jest.fn().mockResolvedValue(["code_1"]);

    // Act
    await database.syncIndexes([model(syncIndexes)]);

    // Assert
    expect(syncIndexes).toHaveBeenCalledTimes(1);
    expect(console.log).toHaveBeenCalledWith("Đã cập nhật index của Departure: code_1");
  });

  test("syncIndexes_CsdlBaoLoi_KhongLamDungWeb", async () => {
    // Arrange
    const failing = model(jest.fn().mockRejectedValue(new Error("không có quyền")));
    const next = jest.fn().mockResolvedValue([]);

    // Act
    await database.syncIndexes([failing, model(next)]);

    // Assert: ghi log rồi làm tiếp model sau, không ném lỗi ra ngoài
    expect(console.error).toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });
});
