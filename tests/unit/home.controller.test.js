// Unit test cho controller /health, dùng MOCK để không cần MongoDB thật.
// Mock = đối tượng giả thay cho phụ thuộc bên ngoài (ở đây là module database),
// giúp test chạy nhanh, độc lập và chủ động chọn tình huống "có/mất kết nối".

// jest.mock thay module config/database bằng bản giả có hàm isConnected giả.
jest.mock("../../config/database", () => ({
  isConnected: jest.fn()
}));

const database = require("../../config/database");
const homeController = require("../../controllers/home.controller");

// Tạo đối tượng res giả của Express: status() và json() đều là hàm theo dõi được.
const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("homeController.health", () => {
  test("health_DaKetNoiDB_TraVe200VaStatusOk", () => {
    // Arrange: giả lập CSDL đang kết nối
    database.isConnected.mockReturnValue(true);
    const res = createResponse();

    // Act
    homeController.health({}, res);

    // Assert: kiểm tra controller đã gọi đúng hàm với đúng tham số
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ status: "ok", db: "connected" });
  });

  test("health_MatKetNoiDB_TraVe503", () => {
    // Arrange: giả lập mất kết nối CSDL
    database.isConnected.mockReturnValue(false);
    const res = createResponse();

    // Act
    homeController.health({}, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ status: "error", db: "disconnected" });
  });
});
