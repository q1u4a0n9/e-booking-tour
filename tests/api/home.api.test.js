// Test API: trang chủ render qua layout Pug và file tĩnh được phục vụ từ public/.
jest.mock("../../config/database", () => ({
  isConnected: jest.fn().mockReturnValue(false)
}));
jest.mock("../../services/tour.service", () => ({ home: jest.fn() }));

const request = require("supertest");
const app = require("../../app");
const database = require("../../config/database");
const Category = require("../../models/category.model");
const tourService = require("../../services/tour.service");

beforeEach(() => {
  tourService.home.mockResolvedValue({ cities: [], destinations: [], sections: [], deals: [], dealMax: 0, dealEndsAt: new Date() });
});

describe("Trang chủ và file tĩnh", () => {
  test("GET_TrangChu_TraHtml200CoHeaderFooter", async () => {
    // Act
    const res = await request(app).get("/");

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/html/);
    expect(res.text).toContain("Trang chủ - TravelxHunter");
    expect(res.text).toContain('class="footer"');
  });

  test("GET_FileCss_TraVe200", async () => {
    // Act
    const res = await request(app).get("/assets/css/client.css");

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/css/);
  });
});

describe("Dữ liệu chung của trang khách (GĐ4)", () => {
  test("GET_TrangChu_MenuCoCayDanhMucDangHoatDong", async () => {
    // Arrange
    database.isConnected.mockReturnValue(true);
    const activeTree = jest.spyOn(Category, "activeTree").mockResolvedValue([
      { id: "c1", name: "Tour trong nước", slug: "tour-trong-nuoc", children: [{ id: "c2", name: "Tour miền Bắc", slug: "tour-mien-bac", children: [] }] }
    ]);
    const SettingWebsiteInfo = require("../../models/setting-website-info.model");
    const current = jest.spyOn(SettingWebsiteInfo, "current").mockResolvedValue({ websiteName: "Du lịch ABC", phone: "0123" });

    // Act
    const res = await request(app).get("/");

    // Assert: tên, hotline lấy từ Thông tin website (UC26), menu từ danh mục (UC14)
    expect(res.text).toContain('href="/category/tour-mien-bac"');
    expect(res.text).toContain("Du lịch ABC");

    activeTree.mockRestore();
    current.mockRestore();
    database.isConnected.mockReturnValue(false);
  });

  test("GET_TrangChu_DichVuLoi_Tra500KhongSapServer", async () => {
    // Arrange
    tourService.home.mockRejectedValue(new Error("mất kết nối"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    // Act
    const res = await request(app).get("/");

    // Assert
    expect(res.status).toBe(500);
    expect(res.text).not.toContain("mất kết nối");
    log.mockRestore();
  });

  test.each(["/cart", "/checkout?departureId=abc", "/order/lookup"])("GET_ChucNangChuaLam %s_HienTrangTamKhong404", async (url) => {
    // Act
    const res = await request(app).get(url);

    // Assert
    expect(res.status).toBe(200);
    expect(res.text).toContain("đang được xây dựng");
  });
});
