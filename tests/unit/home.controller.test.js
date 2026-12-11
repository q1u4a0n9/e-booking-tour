// Unit test cho controller /health, dùng MOCK để không cần MongoDB thật.
// Mock = đối tượng giả thay cho phụ thuộc bên ngoài (ở đây là module database),
// giúp test chạy nhanh, độc lập và chủ động chọn tình huống "có/mất kết nối".

// jest.mock thay module config/database bằng bản giả có hàm isConnected giả.
jest.mock("../../config/database", () => ({
  isConnected: jest.fn()
}));
jest.mock("../../services/tour.service", () => ({ home: jest.fn() }));

const database = require("../../config/database");
const tourService = require("../../services/tour.service");
const homeController = require("../../controllers/home.controller");

// Tạo đối tượng res giả của Express: status() và json() đều là hàm theo dõi được.
const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("homeController.index", () => {
  test("index_KhachMoTrangChu_RenderViewHomeVoiDuLieuCuaTourService", async () => {
    // Arrange
    const res = { render: jest.fn() };
    tourService.home.mockResolvedValue({ sections: [{ name: "Tour trong nước" }], deals: [] });

    // Act
    await homeController.index({}, res);

    // Assert
    expect(res.render).toHaveBeenCalledWith(
      "client/pages/home",
      expect.objectContaining({ pageTitle: "Trang chủ", activeMenu: "home", sections: [{ name: "Tour trong nước" }] })
    );
  });
});

describe("homeController.health", () => {
  test("health_DaKetNoiDB_TraVe200VaStatusOk", () => {
    // Arrange: giả lập CSDL đang kết nối
    database.isConnected.mockReturnValue(true);
    const res = createResponse();

    // Act
    homeController.health({}, res);

    // Assert: kiểm tra controller đã gọi đúng hàm với đúng tham số
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: "ok", db: "connected" }));
  });

  test("health_MatKetNoiDB_TraVe503", () => {
    // Arrange: giả lập mất kết nối CSDL
    database.isConnected.mockReturnValue(false);
    const res = createResponse();

    // Act
    homeController.health({}, res);

    // Assert
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: "error", db: "disconnected" }));
  });

  test("health_CoBienGIT_SHA_TraVeMaCommitTrongVersion", () => {
    // Arrange: giả lập image được build từ commit "abc1234"
    const oldValue = process.env.GIT_SHA;
    process.env.GIT_SHA = "abc1234";
    database.isConnected.mockReturnValue(true);
    const res = createResponse();

    // Act
    homeController.health({}, res);

    // Assert
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ version: "abc1234" }));

    // Trả lại biến môi trường như cũ để không ảnh hưởng test khác (Independent)
    if (oldValue === undefined) {
      delete process.env.GIT_SHA;
    } else {
      process.env.GIT_SHA = oldValue;
    }
  });

  test("health_KhongCoBienGIT_SHA_TraVeVersionDev", () => {
    // Arrange: chạy ngoài Docker, không có GIT_SHA
    const oldValue = process.env.GIT_SHA;
    delete process.env.GIT_SHA;
    database.isConnected.mockReturnValue(true);
    const res = createResponse();

    // Act
    homeController.health({}, res);

    // Assert
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ version: "dev" }));

    if (oldValue !== undefined) {
      process.env.GIT_SHA = oldValue;
    }
  });
});
